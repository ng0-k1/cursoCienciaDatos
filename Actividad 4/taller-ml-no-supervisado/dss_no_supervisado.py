# Comentarios originales de esta celda
# Abre conexion con timeout de 8 segundos para no colgar la app si hay problemas de red
# Conservamos el _id como texto solo para auditoria visual (no entra al modelo)
# 1. Extraer mes_orden desde fecha_orden (si falla el parseo, queda NaN)
# 2. Calcular cantidad_items desde la longitud de la lista 'items'
# 3. Crear bandera binaria tiene_resena (1 si hay texto valido, 0 si es nulo o vacio)
# 4. Asegurar que las metricas numericas clave sean float/int validas
# Eliminar columnas identificadoras o de estado (aprendizaje no supervisado)
# Garantizar que existan todas las columnas que espera el modelo entrenado
# Ordenar columnas exactamente igual que durante el entrenamiento
# Imputar valores nulos usando las medianas aprendidas en el entrenamiento

"""
Sistema de Soporte a la Toma de Decisiones (DSS) - ML No Supervisado
Conectado a MongoDB Atlas (ecommerce_taller.ordenes) y articulado con
el pipeline entrenado en Taller_ML_no_supervisado..ipynb.
"""

# Librerias estandar y de ciencia de datos
import os
from pathlib import Path

import joblib  # Para cargar el diccionario con los modelos y escaladores serializados
import numpy as np  # Para operaciones numericas y manejo de valores nulos (np.nan)
import pandas as pd  # Para manipulacion tabular de los documentos extraidos de MongoDB
import plotly.express as px  # Para generar graficos interactivos en la interfaz web
import streamlit as st  # Framework principal para construir la aplicacion web del DSS
from pymongo import MongoClient  # Cliente oficial para conectarse a MongoDB Atlas
from pymongo.errors import PyMongoError  # Captura de excepciones especificas de red o base de datos

# ==============================================================================
# CONFIGURACION DE PAGINA Y CONSTANTES
# ==============================================================================
# Configura el titulo de la pestana del navegador, el icono y el ancho completo ("wide")
st.set_page_config(
    page_title="DSS E-Commerce | ML No Supervisado",
    layout="wide",
    initial_sidebar_state="expanded",
)

# Cadena de conexion y nombres de recursos en MongoDB Atlas
MONGO_URI = os.getenv("MONGODB_URI", "mongodb+srv://estudiante_taller:claseIA@cluster0.wrt7oj0.mongodb.net/")
DB_NAME = "ecommerce_taller"
COLLECTION_NAME = "ordenes"
MODEL_PATH = Path(__file__).with_name("modelo_no_supervisado.joblib")  # Archivo generado por el notebook


# ==============================================================================
# CARGA DE MODELO Y DATOS
# ==============================================================================
@st.cache_resource
def cargar_artefactos(path: Path = MODEL_PATH) -> dict | None:
    """
    Carga el pipeline entrenado desde disco usando @st.cache_resource.
    Se usa cache_resource porque los modelos de scikit-learn y escaladores
    son objetos pesados no serializables como tablas; asi se mantienen en memoria
    entre recargas de la app sin volver a leer el archivo .joblib.
    """
    try:
        # Deserializa el diccionario con scaler, kmeans, isolation_forest, pca, columnas y medianas
        return joblib.load(path)
    except FileNotFoundError:
        # Retorna None para mostrar un mensaje amigable en la UI si aun no se ejecuto el notebook
        return None


@st.cache_data(ttl=300)
def cargar_datos_mongodb() -> pd.DataFrame:
    """
    Extrae las ordenes actualizadas desde MongoDB Atlas usando @st.cache_data.
    Se usa cache_data con ttl=300 (5 minutos) para evitar consultar la base de datos
    en cada interaccion del usuario (clics, filtros), refrescando automaticamente cada 5 min.
    """
    with MongoClient(MONGO_URI, serverSelectionTimeoutMS=8000) as client:
        client.admin.command("ping")
        return pd.DataFrame(client[DB_NAME][COLLECTION_NAME].find({}))



def variables_ordenes(df):
    fechas = df.reindex(columns=["fecha_orden"])["fecha_orden"]
    items = df.reindex(columns=["items"])["items"]
    resenas = df.reindex(columns=["resena"])["resena"]
    return pd.DataFrame({
        "total_orden": pd.to_numeric(df.reindex(columns=["total_orden"])["total_orden"], errors="coerce"),
        "tiempo_entrega_dias": pd.to_numeric(
            df.reindex(columns=["tiempo_entrega_dias"])["tiempo_entrega_dias"], errors="coerce"
        ),
        "cantidad_items": items.map(lambda valor: len(valor) if isinstance(valor, (list, tuple)) else np.nan),
        "mes_orden": pd.to_datetime(fechas, errors="coerce", utc=True).dt.month,
        "tiene_resena": (resenas.notna() & resenas.astype(str).str.strip().ne("")).astype(int),
    }, index=df.index).replace([np.inf, -np.inf], np.nan)


def preprocesar_ordenes(df_raw, columnas_modelo, medianas):
    ids = df_raw["_id"] if "_id" in df_raw else df_raw.index
    referencia = pd.DataFrame({"id_orden_ref": ids.astype(str)}, index=df_raw.index)
    X = variables_ordenes(df_raw)[columnas_modelo].fillna(medianas)
    return referencia, X


def asignar_etiquetas_negocio(resumen_clusters: pd.DataFrame) -> dict[int, str]:
    """
    Asigna automaticamente una etiqueta descriptiva de negocio a cada cluster
    comparando sus promedios contra la mediana global de los clusteres.
    Esto evita hardcodear IDs (0, 1, 2, 3), ya que KMeans puede permutar etiquetas.
    """
    etiquetas = {}
    med_total = resumen_clusters["total_orden"].median()
    med_entrega = resumen_clusters["tiempo_entrega_dias"].median()
    med_items = resumen_clusters["cantidad_items"].median()

    for cluster_id, row in resumen_clusters.iterrows():
        alto_valor = row["total_orden"] >= med_total
        entrega_lenta = row["tiempo_entrega_dias"] > med_entrega
        alto_volumen = row["cantidad_items"] >= med_items

        # Reglas de negocio para nombrar cada perfil operativo/comercial
        if alto_valor and not entrega_lenta:
            etiquetas[cluster_id] = f"Cluster {cluster_id}: VIP / Alto Valor Eficiente"
        elif alto_valor and entrega_lenta:
            etiquetas[cluster_id] = f"Cluster {cluster_id}: Alto Valor con Riesgo Logistico"
        elif not alto_valor and entrega_lenta:
            etiquetas[cluster_id] = f"Cluster {cluster_id}: Logistica Critica / Demora Alta"
        elif alto_volumen:
            etiquetas[cluster_id] = f"Cluster {cluster_id}: Volumen Estandar / Multi-item"
        else:
            etiquetas[cluster_id] = f"Cluster {cluster_id}: Ticket Bajo / Compra Rapida"

    return etiquetas


def explicar_desviacion(row: pd.Series, medias: pd.Series, stds: pd.Series) -> str:
    """
    Calcula el puntaje Z (desviaciones estandar respecto a la media) de cada orden
    anomala para generar una explicacion legible en lenguaje natural.
    """
    motivos = []
    for col, nombre in [
        ("total_orden", "Monto"),
        ("tiempo_entrega_dias", "Dias de entrega"),
        ("cantidad_items", "Cantidad de items"),
    ]:
        std_val = stds[col] if stds[col] > 0 else 1.0  # Evita division por cero
        z = (row[col] - medias[col]) / std_val
        if z > 1.8:
            motivos.append(f"{nombre} muy superior al promedio ({row[col]:.1f} vs {medias[col]:.1f})")
        elif z < -1.8:
            motivos.append(f"{nombre} muy inferior al promedio ({row[col]:.1f} vs {medias[col]:.1f})")
    if not motivos:
        motivos.append("Combinacion inusual de variables respecto al patron general")
    return " | ".join(motivos)


# ==============================================================================
# INTERFAZ PRINCIPAL Y EJECUCION DEL PIPELINE EN VIVO
# ==============================================================================
st.title("Sistema de Soporte a la Toma de Decisiones (DSS)")
st.caption(
    "Segmentacion comercial y deteccion de anomalias operativas con ML No Supervisado "
    "| Fuente: MongoDB Atlas (`ecommerce_taller.ordenes`)"
)

# 1. Cargar artefactos serializados
artefactos = cargar_artefactos()
if artefactos is None:
    st.error(
        f"No se encontro `{MODEL_PATH}`. Ejecuta primero el notebook `Taller_ML_no_supervisado..ipynb`."
    )
    st.stop()

# 2. Cargar datos en vivo desde MongoDB Atlas
try:
    df_raw = cargar_datos_mongodb()
except PyMongoError as e:
    st.error(f"Error de conexion con MongoDB Atlas: {e}")
    st.stop()

if df_raw.empty:
    st.warning("La coleccion `ordenes` esta vacia.")
    st.stop()

# 3. Extraer componentes del pipeline entrenado
scaler = artefactos["scaler"]
kmeans = artefactos["kmeans"]
iso_forest = artefactos["isolation_forest"]
pca = artefactos["pca"]
columnas_modelo = artefactos["columnas_modelo"]
medianas_entrenamiento = artefactos.get("medianas", None)

# 4. Preprocesar datos en vivo y aplicar transformaciones (sin re-entrenar: solo .transform / .predict)
df_ref, X_limpio = preprocesar_ordenes(df_raw, columnas_modelo, medianas_entrenamiento)
X_scaled = scaler.transform(X_limpio)  # Escala usando los parametros aprendidos en el notebook

# 5. Generar predicciones y coordenadas PCA
df_analisis = pd.concat([df_ref, X_limpio], axis=1)
df_analisis["Cluster"] = kmeans.predict(X_scaled)  # Asigna segmento (0..3)
df_analisis["Anomalia"] = np.where(iso_forest.predict(X_scaled) == -1, "Atipica", "Normal")
pca_coords = pca.transform(X_scaled)  # Proyecta a 2 dimensiones para graficar
df_analisis["PCA_1"] = pca_coords[:, 0]
df_analisis["PCA_2"] = pca_coords[:, 1]

# 6. Calcular tabla resumen de perfiles reales por cluster
resumen_clusters = (
    df_analisis.groupby("Cluster")
    .agg(
        Ordenes=("Cluster", "count"),
        total_orden=("total_orden", "mean"),
        tiempo_entrega_dias=("tiempo_entrega_dias", "mean"),
        cantidad_items=("cantidad_items", "mean"),
        tasa_resenas=("tiene_resena", "mean"),
        pct_anomalias=("Anomalia", lambda s: (s == "Atipica").mean() * 100),
    )
    .round(2)
)
etiquetas_negocio = asignar_etiquetas_negocio(resumen_clusters)
df_analisis["Segmento"] = df_analisis["Cluster"].map(etiquetas_negocio)

# 7. Mostrar KPIs ejecutivos en la parte superior
col1, col2, col3, col4 = st.columns(4)
col1.metric("Total Ordenes Analizadas", f"{len(df_analisis):,}")
col2.metric("Ticket Promedio", f"${df_analisis['total_orden'].mean():,.2f}")
col3.metric("Entrega Promedio", f"{df_analisis['tiempo_entrega_dias'].mean():.1f} dias")
n_anomalias = int((df_analisis["Anomalia"] == "Atipica").sum())
col4.metric(
    "Ordenes Atipicas",
    f"{n_anomalias:,}",
    f"{(n_anomalias / len(df_analisis) * 100):.1f}% del total",
    delta_color="inverse",
)

# ==============================================================================
# PESTANAS DEL DSS
# ==============================================================================
tab1, tab2, tab3, tab4 = st.tabs(
    [
        "Mapa de Segmentacion y Perfiles",
        "Motor de Estrategia Prescriptiva",
        "Auditoria de Anomalias Operativas",
        " Clasificador en Tiempo Real",
    ]
)

# --- PESTANA 1: MAPA PCA Y TABLA DE PERFILES ---
with tab1:
    st.subheader("Proyeccion PCA de Segmentos y Anomalias")
    # Grafico interactivo Plotly: color por segmento, forma por estado de anomalia
    fig_pca = px.scatter(
        df_analisis,
        x="PCA_1",
        y="PCA_2",
        color="Segmento",
        symbol="Anomalia",
        symbol_map={"Normal": "circle", "Atipica": "x"},
        hover_data={
            "id_orden_ref": True,
            "total_orden": ":.2f",
            "tiempo_entrega_dias": ":.1f",
            "cantidad_items": True,
            "mes_orden": True,
            "tiene_resena": True,
            "PCA_1": False,
            "PCA_2": False,
        },
        title="Mapa Bidimensional (PCA) de Ordenes por Cluster y Anomalia",
        height=520,
    )
    fig_pca.update_traces(marker=dict(size=8, opacity=0.82))
    st.plotly_chart(fig_pca, use_container_width=True)

    st.subheader("Tabla Comparativa de Perfiles por Cluster (Promedios Reales)")
    tabla_mostrar = resumen_clusters.copy()
    tabla_mostrar.insert(0, "Etiqueta_Negocio", [etiquetas_negocio[c] for c in tabla_mostrar.index])
    tabla_mostrar["tasa_resenas"] = (tabla_mostrar["tasa_resenas"] * 100).round(1).astype(str) + "%"
    tabla_mostrar["pct_anomalias"] = tabla_mostrar["pct_anomalias"].astype(str) + "%"
    st.dataframe(tabla_mostrar, use_container_width=True)

# --- PESTANA 2: MOTOR DE ESTRATEGIA PRESCRIPTIVA ---
with tab2:
    st.subheader("Diagnostico y Recomendaciones Accionables por Segmento")
    cluster_sel = st.selectbox(
        "Selecciona un cluster para analizar:",
        options=list(etiquetas_negocio.keys()),
        format_func=lambda c: etiquetas_negocio[c],
    )
    perfil = resumen_clusters.loc[cluster_sel]
    global_avg = df_analisis[["total_orden", "tiempo_entrega_dias", "cantidad_items", "tiene_resena"]].mean()

    # Metricas comparativas del cluster seleccionado vs promedio global
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Ticket Promedio", f"${perfil['total_orden']:,.2f}", f"{perfil['total_orden'] - global_avg['total_orden']:+.2f} vs global")
    c2.metric("Tiempo de Entrega", f"{perfil['tiempo_entrega_dias']:.1f} dias", f"{perfil['tiempo_entrega_dias'] - global_avg['tiempo_entrega_dias']:+.1f} d vs global", delta_color="inverse")
    c3.metric("Items por Orden", f"{perfil['cantidad_items']:.1f}", f"{perfil['cantidad_items'] - global_avg['cantidad_items']:+.1f} vs global")
    c4.metric("Tasa de Resenas", f"{perfil['tasa_resenas'] * 100:.1f}%", f"{(perfil['tasa_resenas'] - global_avg['tiene_resena']) * 100:+.1f}% vs global")

    # Reglas prescriptivas basadas en el desempeno relativo del segmento
    st.markdown("### Plan de Accion Recomendado")
    if perfil["total_orden"] >= global_avg["total_orden"]:
        st.success("**Estrategia Comercial (Alto Valor):** Programa de fidelizacion VIP, envio prioritario y acceso anticipado a lanzamientos.")
    else:
        st.info("**Estrategia Comercial (Crecimiento de Ticket):** Venta cruzada (cross-selling) y paquetes por volumen (bundles).")

    if perfil["tiempo_entrega_dias"] > global_avg["tiempo_entrega_dias"]:
        st.warning("**Plan de Choque Logistico:** Auditar transportadoras, optimizar ultima milla y activar alertas proactivas al cliente.")
    else:
        st.success("**Desempeno Logistico Optimo:** Mantener acuerdos actuales de despacho y destacar rapidez en campanas.")

# --- PESTANA 3: AUDITORIA DE ANOMALIAS OPERATIVAS ---
with tab3:
    st.subheader("Alerta Temprana: Ordenes Atipicas (IsolationForest)")
    df_anom = df_analisis[df_analisis["Anomalia"] == "Atipica"].copy()
    if df_anom.empty:
        st.info("No se detectaron ordenes atipicas.")
    else:
        medias_glob = df_analisis[["total_orden", "tiempo_entrega_dias", "cantidad_items"]].mean()
        stds_glob = df_analisis[["total_orden", "tiempo_entrega_dias", "cantidad_items"]].std()
        df_anom["Motivo_Desviacion"] = df_anom.apply(
            lambda r: explicar_desviacion(r, medias_glob, stds_glob), axis=1
        )

        # Sliders interactivos para filtrar anomalias por monto y dias de entrega
        f1, f2 = st.columns(2)
        min_m, max_m = float(df_anom["total_orden"].min()), float(df_anom["total_orden"].max())
        rango_monto = f1.slider("Filtrar por monto ($):", min_value=min_m, max_value=max_m if max_m > min_m else min_m + 1.0, value=(min_m, max_m if max_m > min_m else min_m + 1.0))
        min_d, max_d = float(df_anom["tiempo_entrega_dias"].min()), float(df_anom["tiempo_entrega_dias"].max())
        rango_dias = f2.slider("Filtrar por dias de entrega:", min_value=min_d, max_value=max_d if max_d > min_d else min_d + 1.0, value=(min_d, max_d if max_d > min_d else min_d + 1.0))

        df_anom_filt = df_anom[
            (df_anom["total_orden"].between(rango_monto[0], rango_monto[1]))
            & (df_anom["tiempo_entrega_dias"].between(rango_dias[0], rango_dias[1]))
        ]
        fig_anom = px.scatter(
            df_analisis, x="tiempo_entrega_dias", y="total_orden", color="Anomalia",
            color_discrete_map={"Normal": "#90A4AE", "Atipica": "#E53935"},
            hover_data=["id_orden_ref", "cantidad_items", "Segmento"],
            title="Distribucion Monto vs. Dias de Entrega (Anomalias en Rojo)", height=420,
        )
        st.plotly_chart(fig_anom, use_container_width=True)
        st.dataframe(df_anom_filt[["id_orden_ref", "Segmento", "total_orden", "tiempo_entrega_dias", "cantidad_items", "mes_orden", "Motivo_Desviacion"]], use_container_width=True)

# --- PESTANA 4: CLASIFICADOR EN TIEMPO REAL ---
with tab4:
    st.subheader("Simulador y Clasificador de Nuevas Ordenes")
    with st.form("form_nueva_orden"):
        fc1, fc2, fc3 = st.columns(3)
        total_in = fc1.number_input("Total de la orden ($)", min_value=0.0, value=150.0, step=10.0)
        entrega_in = fc2.number_input("Tiempo de entrega (dias)", min_value=0.0, value=4.0, step=1.0)
        items_in = fc3.number_input("Cantidad de items", min_value=1, value=2, step=1)
        fc4, fc5 = st.columns(2)
        mes_in = fc4.slider("Mes de la orden", min_value=1, max_value=12, value=6)
        resena_in = fc5.selectbox("Tiene resena?", options=[0, 1], format_func=lambda x: "Si (1)" if x == 1 else "No (0)")
        submitted = st.form_submit_button("Evaluar Orden")

    if submitted:
        # Construir DataFrame de 1 fila respetando el orden exacto de columnas_modelo
        datos_nuevo = pd.DataFrame([{
            "total_orden": total_in, "tiempo_entrega_dias": entrega_in,
            "cantidad_items": items_in, "mes_orden": mes_in, "tiene_resena": resena_in,
        }])[columnas_modelo]
        datos_scaled = scaler.transform(datos_nuevo)  # Escalar con el mismo RobustScaler
        cluster_pred = int(kmeans.predict(datos_scaled)[0])
        anom_pred = int(iso_forest.predict(datos_scaled)[0])

        r1, r2 = st.columns(2)
        r1.success(f"**Segmento Asignado:** {etiquetas_negocio.get(cluster_pred, f'Cluster {cluster_pred}')}")
        if anom_pred == -1:
            r2.error("**Estado de Anomalia:** ATIPICA (Requiere revision)")
            st.warning("**Protocolo Operativo:** Retener despacho automatico, validar facturacion/fraude y confirmar disponibilidad logistica.")
        else:
            r2.info("**Estado de Anomalia:** NORMAL")
            st.success("**Protocolo Operativo:** Procesar por flujo estandar correspondiente al segmento asignado.")
