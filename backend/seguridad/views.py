# seguridad/views.py
"""ViewSets for the seguridad app.
Includes CRUD for all 7 models, custom permissions, perform_create logic,
and a safety score action on Ruta.
"""

from rest_framework import viewsets, status, permissions, serializers
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction
from django.db.models import ProtectedError
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter

from . import models, serializers, permissions as custom_permissions, services

# Helper mixin for owner checks
class OwnerReadOnlyMixin:
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, custom_permissions.EsDuenioOSoloLectura]

class SectorViewSet(viewsets.ModelViewSet):
    queryset = models.Sector.objects.all()
    serializer_class = serializers.SectorSerializer
    permission_classes = [custom_permissions.StaffOnly]
    filterset_fields = ["activo", "comuna"]
    search_fields = ["nombre", "descripcion"]
    ordering_fields = ["nombre"]

class PerfilViewSet(viewsets.ModelViewSet):
    queryset = models.Perfil.objects.select_related('user', 'sector').all()
    serializer_class = serializers.PerfilSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filterset_fields = ["sector", "tipo_usuario", "activo"]
    search_fields = ["nombre_completo", "telefono"]
    ordering_fields = ["nombre_completo"]

class TipoRiesgoViewSet(viewsets.ModelViewSet):
    queryset = models.TipoRiesgo.objects.all()
    serializer_class = serializers.TipoRiesgoSerializer
    permission_classes = [custom_permissions.StaffOnly]
    filterset_fields = ["activo", "nivel_gravedad"]
    search_fields = ["nombre", "descripcion"]
    ordering_fields = ["nombre"]

class PuntoRiesgoViewSet(viewsets.ModelViewSet):
    queryset = models.PuntoRiesgo.objects.select_related('tipo', 'sector', 'reportado_por').all()
    serializer_class = serializers.PuntoRiesgoSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, custom_permissions.EsDuenioOSoloLectura]
    filterset_fields = {
        "estado": ['exact'],
        "tipo": ['exact'],
        "sector": ['exact'],
        "horario_critico": ['exact'],
    }
    search_fields = ["titulo", "descripcion"]
    ordering_fields = ["fecha_reporte", "estado"]

    def perform_create(self, serializer):
        perfil = getattr(self.request.user, 'perfil', None)
        if not perfil:
            raise serializers.ValidationError({"detail": "El usuario autenticado no tiene perfil asociado."})
        serializer.save(reportado_por=perfil)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"detail": "No se puede eliminar porque existen registros dependientes."}, status=status.HTTP_409_CONFLICT)

class ValidacionViewSet(viewsets.ModelViewSet):
    queryset = models.Validacion.objects.select_related('punto', 'perfil').all()
    serializer_class = serializers.ValidacionSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, custom_permissions.EsDuenioOSoloLectura]
    filterset_fields = {"punto": ['exact']}
    search_fields = ["punto__titulo"]
    ordering_fields = ["fecha"]

    def perform_create(self, serializer):
        perfil = getattr(self.request.user, 'perfil', None)
        if not perfil:
            raise serializers.ValidationError({"detail": "El usuario autenticado no tiene perfil asociado."})
        serializer.save(perfil=perfil)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"detail": "No se puede eliminar porque existen registros dependientes."}, status=status.HTTP_409_CONFLICT)

class RutaViewSet(viewsets.ModelViewSet):
    queryset = models.Ruta.objects.select_related('sector', 'creada_por').prefetch_related('puntos_riesgo').all()
    serializer_class = serializers.RutaSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, custom_permissions.EsDuenioOSoloLectura]
    filterset_fields = {"sector": ['exact'], "activa": ['exact']}
    search_fields = ["nombre"]
    ordering_fields = ["fecha_creacion"]

    def perform_create(self, serializer):
        perfil = getattr(self.request.user, 'perfil', None)
        if not perfil:
            raise serializers.ValidationError({"detail": "El usuario autenticado no tiene perfil asociado."})
        serializer.save(creada_por=perfil)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"detail": "No se puede eliminar porque existen registros dependientes."}, status=status.HTTP_409_CONFLICT)

    @action(detail=True, methods=['get'], url_path='seguridad')
    def seguridad(self, request, pk=None):
        horario = request.query_params.get('horario')
        if not horario:
            return Response({"detail": "Parámetro 'horario' es obligatorio."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            ruta = self.get_object()
            result = services.calcular_seguridad_ruta(ruta, horario)
            return Response(result)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)

class RecorridoViewSet(viewsets.ModelViewSet):
    queryset = models.Recorrido.objects.select_related('ruta', 'perfil').all()
    serializer_class = serializers.RecorridoSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly, custom_permissions.EsDuenioOSoloLectura]
    filterset_fields = {"ruta": ['exact'], "estado": ['exact']}
    search_fields = ["ruta__nombre"]
    ordering_fields = ["fecha"]

    def perform_create(self, serializer):
        perfil = getattr(self.request.user, 'perfil', None)
        if not perfil:
            raise serializers.ValidationError({"detail": "El usuario autenticado no tiene perfil asociado."})
        serializer.save(perfil=perfil)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response({"detail": "No se puede eliminar porque existen registros dependientes."}, status=status.HTTP_409_CONFLICT)
