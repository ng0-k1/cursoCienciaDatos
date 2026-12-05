import streamlit as st


st.set_page_config(page_title="Actividad 4 · Ciencia de Datos", layout="wide")

pagina = st.navigation([
    st.Page(
        "taller-nosql/app.py",
        title="Aprendizaje supervisado",
        default=True,
    ),
    st.Page(
        "taller-ml-no-supervisado/dss_no_supervisado.py",
        title="Aprendizaje no supervisado",
        url_path="no-supervisado",
    ),
])
pagina.run()
