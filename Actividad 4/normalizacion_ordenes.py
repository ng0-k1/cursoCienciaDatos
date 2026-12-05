import re
import unicodedata

import numpy as np
import pandas as pd


ETIQUETAS = {
    "metodo_pago": {
        "efectivo": "Efectivo",
        "pse": "PSE",
        "tarjeta": "Tarjeta de crédito",
        "tarjeta credito": "Tarjeta de crédito",
        "tarjeta de credito": "Tarjeta de crédito",
        "tc": "Tarjeta de crédito",
    },
    "canal_venta": {"mobile": "Mobile", "store": "Store", "web": "Web"},
    "estado": {"cancelada": "Cancelada", "devuelta": "Devuelta", "entregada": "Entregada"},
}


def normalizar_categoria(valor, campo):
    if pd.isna(valor):
        return np.nan
    texto = unicodedata.normalize("NFKD", str(valor).casefold())
    sin_tildes = "".join(letra for letra in texto if not unicodedata.combining(letra))
    clave = re.sub(r"[_\s-]+", " ", sin_tildes).strip()
    if not clave:
        return np.nan
    return ETIQUETAS[campo].get(clave, clave.capitalize())


def normalizar_categorias(ordenes):
    resultado = ordenes.copy()
    for campo in ETIQUETAS:
        if campo in resultado:
            resultado[campo] = resultado[campo].map(
                lambda valor: normalizar_categoria(valor, campo)
            )
    return resultado


def resumen_normalizacion(originales, normalizadas):
    cambios = []
    for campo in ETIQUETAS:
        if campo in originales:
            conteos = pd.DataFrame({
                "original": originales[campo],
                "normalizada": normalizadas[campo],
            })
            conteos = conteos.value_counts(dropna=False, sort=False).rename("órdenes").reset_index()
            cambios.append(conteos.assign(campo=campo))
    return pd.concat(cambios, ignore_index=True)[["campo", "original", "normalizada", "órdenes"]]
