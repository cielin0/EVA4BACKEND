"""Configuración del panel de administración para la app seguridad."""

from django.contrib import admin

from .models import (
    Perfil,
    PuntoRiesgo,
    Recorrido,
    Ruta,
    Sector,
    TipoRiesgo,
    Validacion,
)


@admin.register(Sector)
class SectorAdmin(admin.ModelAdmin):
    list_display = ("id", "nombre", "comuna", "activo")
    list_filter = ("activo", "comuna")
    search_fields = ("nombre", "comuna", "descripcion")


@admin.register(Perfil)
class PerfilAdmin(admin.ModelAdmin):
    list_display = ("id", "nombre_completo", "user", "tipo_usuario", "sector", "fecha_registro")
    list_filter = ("tipo_usuario", "sector")
    search_fields = ("nombre_completo", "user__username", "telefono")


@admin.register(TipoRiesgo)
class TipoRiesgoAdmin(admin.ModelAdmin):
    list_display = ("id", "nombre", "nivel_gravedad", "activo")
    list_filter = ("activo", "nivel_gravedad")
    search_fields = ("nombre", "descripcion")


@admin.register(PuntoRiesgo)
class PuntoRiesgoAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "titulo",
        "tipo",
        "sector",
        "horario_critico",
        "estado",
        "reportado_por",
        "fecha_reporte",
    )
    list_filter = ("estado", "horario_critico", "tipo", "sector")
    search_fields = ("titulo", "descripcion", "reportado_por__nombre_completo")


@admin.register(Validacion)
class ValidacionAdmin(admin.ModelAdmin):
    list_display = ("id", "punto", "perfil", "confirma", "fecha")
    list_filter = ("confirma", "fecha")
    search_fields = ("punto__titulo", "perfil__nombre_completo", "comentario")


@admin.register(Ruta)
class RutaAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "nombre",
        "sector",
        "origen",
        "destino",
        "distancia_metros",
        "duracion_min",
        "activa",
        "creada_por",
    )
    list_filter = ("activa", "sector")
    search_fields = ("nombre", "origen", "destino", "descripcion")
    filter_horizontal = ("puntos_riesgo",)


@admin.register(Recorrido)
class RecorridoAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "ruta",
        "perfil",
        "estado",
        "calificacion_seguridad",
        "fecha_inicio",
        "fecha_fin",
    )
    list_filter = ("estado", "calificacion_seguridad")
    search_fields = ("ruta__nombre", "perfil__nombre_completo", "comentario")
