"""ViewSets y vistas de autenticación/perfil para la app seguridad.
Incluye CRUD completo para los 7 modelos, permisos personalizados,
manejo de ProtectedError (409) y cálculo de seguridad en Ruta.
"""

from django.db.models import ProtectedError
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import exceptions, generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from . import models, permissions as custom_permissions, serializers, services


class ProtectedDestroyMixin:
    """Captura ProtectedError al eliminar para responder 409 en vez de 500."""

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "No se puede eliminar porque existen registros dependientes."},
                status=status.HTTP_409_CONFLICT,
            )


class PerfilRequiredCreateMixin:
    """Obtiene el perfil del usuario autenticado o responde 400."""

    def _get_user_perfil(self):
        perfil = getattr(self.request.user, "perfil", None)
        if not perfil:
            raise exceptions.ValidationError(
                {"detail": "El usuario autenticado no tiene perfil asociado."}
            )
        return perfil


@extend_schema(tags=["Autenticación"])
class RegistroView(generics.CreateAPIView):
    """Endpoint público para registrar un nuevo usuario y su Perfil."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    serializer_class = serializers.PerfilSerializer


@extend_schema(tags=["Perfiles"])
class MiPerfilView(generics.RetrieveAPIView):
    """Devuelve el Perfil del usuario autenticado."""

    permission_classes = [permissions.IsAuthenticated]
    serializer_class = serializers.PerfilSerializer

    def get_object(self):
        perfil = getattr(self.request.user, "perfil", None)
        if not perfil:
            raise exceptions.NotFound("El usuario autenticado no tiene perfil asociado.")
        return perfil


@extend_schema(tags=["Sectores"])
class SectorViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    queryset = models.Sector.objects.all()
    serializer_class = serializers.SectorSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.StaffOnly,
    ]
    filterset_fields = ["activo", "comuna"]
    search_fields = ["nombre", "descripcion"]
    ordering_fields = ["nombre"]


@extend_schema(tags=["Perfiles"])
class PerfilViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    queryset = models.Perfil.objects.select_related("user", "sector").all()
    serializer_class = serializers.PerfilSerializer
    permission_classes = [custom_permissions.PerfilPermission]
    filterset_fields = ["sector", "tipo_usuario"]
    search_fields = ["nombre_completo", "telefono"]
    ordering_fields = ["nombre_completo"]


@extend_schema(tags=["Tipos de riesgo"])
class TipoRiesgoViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    queryset = models.TipoRiesgo.objects.all()
    serializer_class = serializers.TipoRiesgoSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.StaffOnly,
    ]
    filterset_fields = ["activo", "nivel_gravedad"]
    search_fields = ["nombre", "descripcion"]
    ordering_fields = ["nombre", "nivel_gravedad"]


@extend_schema(tags=["Puntos de riesgo"])
class PuntoRiesgoViewSet(
    ProtectedDestroyMixin, PerfilRequiredCreateMixin, viewsets.ModelViewSet
):
    queryset = models.PuntoRiesgo.objects.select_related(
        "tipo", "sector", "reportado_por"
    ).all()
    serializer_class = serializers.PuntoRiesgoSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.EsDuenioOSoloLectura,
    ]
    filterset_fields = {
        "estado": ["exact"],
        "tipo": ["exact"],
        "sector": ["exact"],
        "horario_critico": ["exact"],
    }
    search_fields = ["titulo", "descripcion"]
    ordering_fields = ["fecha_reporte", "estado"]

    def perform_create(self, serializer):
        serializer.save(reportado_por=self._get_user_perfil())


@extend_schema(tags=["Validaciones"])
class ValidacionViewSet(
    ProtectedDestroyMixin, PerfilRequiredCreateMixin, viewsets.ModelViewSet
):
    queryset = models.Validacion.objects.select_related("punto", "perfil").all()
    serializer_class = serializers.ValidacionSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.EsDuenioOSoloLectura,
    ]
    filterset_fields = {"punto": ["exact"]}
    search_fields = ["punto__titulo"]
    ordering_fields = ["fecha"]

    def perform_create(self, serializer):
        serializer.save(perfil=self._get_user_perfil())


@extend_schema(tags=["Rutas"])
class RutaViewSet(
    ProtectedDestroyMixin, PerfilRequiredCreateMixin, viewsets.ModelViewSet
):
    queryset = (
        models.Ruta.objects.select_related("sector", "creada_por")
        .prefetch_related("puntos_riesgo")
        .all()
    )
    serializer_class = serializers.RutaSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.EsDuenioOSoloLectura,
    ]
    filterset_fields = {"sector": ["exact"], "activa": ["exact"]}
    search_fields = ["nombre", "descripcion"]
    ordering_fields = ["fecha_creacion", "nombre"]

    def perform_create(self, serializer):
        serializer.save(creada_por=self._get_user_perfil())

    @extend_schema(
        parameters=[
            OpenApiParameter(
                name="horario",
                type=str,
                location=OpenApiParameter.QUERY,
                required=True,
                enum=["dia", "noche"],
                description="Horario a evaluar ('dia' o 'noche').",
            )
        ],
        responses={200: serializers.RutaSeguridadResponseSerializer},
    )
    @action(detail=True, methods=["get"], url_path="seguridad")
    def seguridad(self, request, pk=None):
        horario = request.query_params.get("horario")
        if not horario:
            return Response(
                {"detail": "Parámetro 'horario' es obligatorio."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            ruta = self.get_object()
            result = services.calcular_seguridad_ruta(ruta, horario)
            return Response(result)
        except ValueError as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)


@extend_schema(tags=["Recorridos"])
class RecorridoViewSet(
    ProtectedDestroyMixin, PerfilRequiredCreateMixin, viewsets.ModelViewSet
):
    queryset = models.Recorrido.objects.select_related("ruta", "perfil").all()
    serializer_class = serializers.RecorridoSerializer
    permission_classes = [
        permissions.IsAuthenticatedOrReadOnly,
        custom_permissions.EsDuenioOSoloLectura,
    ]
    filterset_fields = {"ruta": ["exact"], "estado": ["exact"]}
    search_fields = ["ruta__nombre"]
    ordering_fields = ["fecha_inicio", "estado"]

    def perform_create(self, serializer):
        serializer.save(perfil=self._get_user_perfil())
