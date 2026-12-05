from pathlib import Path

import joblib
import pandas as pd
import streamlit as st

st.title("Pronostico del estado de una orden")
modelo = Path(__file__).with_name("modelo_taller.joblib")
if not modelo.exists():
    st.error("Ejecuta el notebook para generar modelo_taller.joblib.")
    st.stop()

artefacto = joblib.load(modelo)
pipeline = artefacto["pipeline"]
categorias = artefacto["categorias"]

with st.form("orden"):
    entrada = {
        "total_orden": st.number_input("Total de la orden", min_value=0.0, value=100.0),
        "cantidad_items": st.number_input("Cantidad de items", min_value=1, value=2),
        "mes_orden": st.number_input("Mes de la orden", min_value=1, max_value=12, value=1),
        "canal_venta": st.selectbox("Canal de venta", categorias["canal_venta"]),
        "metodo_pago": st.selectbox("Metodo de pago", categorias["metodo_pago"]),
    }
    enviado = st.form_submit_button("Predecir")

if enviado:
    datos = pd.DataFrame([entrada])
    probabilidades = pd.Series(
        pipeline.predict_proba(datos)[0], index=pipeline.classes_, name="Probabilidad"
    ).sort_values(ascending=False)
    st.success(f"Estado pronosticado: {probabilidades.idxmax()}")
    st.dataframe(probabilidades.to_frame().style.format("{:.1%}"))
