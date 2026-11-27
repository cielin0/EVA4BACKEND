# seguridad/urls.py
"""URL routing for the seguridad app."""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'sectores', views.SectorViewSet)
router.register(r'perfiles', views.PerfilViewSet)
router.register(r'tipos-riesgo', views.TipoRiesgoViewSet)
router.register(r'puntos-riesgo', views.PuntoRiesgoViewSet)
router.register(r'validaciones', views.ValidacionViewSet)
router.register(r'rutas', views.RutaViewSet)
router.register(r'recorridos', views.RecorridoViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
