# c:\proyecto-ruta-segura\backend\seguridad\services.py
"""Servicios auxiliares para la app Seguridad."""

from typing import Dict
from .models import Ruta, PuntoRiesgo


def calcular_seguridad_ruta(ruta: Ruta, horario: str) -> Dict:
    """Calcula el puntaje de seguridad de una ruta para un horario.
    - horario debe ser "dia" o "noche".
    - Se consideran solo los puntos_riesgo cuyo estado es "confirmado"
      y cuyo horario_critico coincide con el horario solicitado o es
      "todo_el_dia".
    - Puntaje = 100 - sum(4 * tipo.nivel_gravedad) de cada punto.
    - Puntaje mínimo 0.
    - Clasificación: >=80 "segura", 50‑79 "precaucion", <50 "no_recomendada".
    """
    if horario not in ("dia", "noche"):
        raise ValueError("El parámetro horario debe ser 'dia' o 'noche'.")
    puntos = (
        ruta.puntos_riesgo.filter(
            estado=PuntoRiesgo.Estado.CONFIRMADO,
        )
        .filter(horario_critico__in=[horario, PuntoRiesgo.HorarioCritico.TODO_EL_DIA])
        .select_related("tipo")
    )
    total_descuento = sum(4 * p.tipo.nivel_gravedad for p in puntos)
    puntaje = max(0, 100 - total_descuento)
    if puntaje >= 80:
        clasificacion = "segura"
    elif puntaje >= 50:
        clasificacion = "precaucion"
    else:
        clasificacion = "no_recomendada"
    lista_puntos = [
        {
            "id": p.id,
            "titulo": p.titulo,
            "tipo": p.tipo.nombre,
            "nivel_gravedad": p.tipo.nivel_gravedad,
        }
        for p in puntos
    ]
    return {
        "ruta_id": ruta.id,
        "ruta_nombre": ruta.nombre,
        "horario": horario,
        "puntaje": puntaje,
        "clasificacion": clasificacion,
        "cantidad_puntos_aplicados": len(lista_puntos),
        "puntos": lista_puntos,
    }
