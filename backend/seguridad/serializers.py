# c:\proyecto-ruta-segura\backend\seguridad\serializers.py
"""Serializers for la app seguridad.
Todos los mensajes de error están en español y son claros.
"""

from django.contrib.auth import get_user_model
from django.db import transaction
from django.core.exceptions import ValidationError
from rest_framework import serializers

from .models import (
    Sector,
    Perfil,
    TipoRiesgo,
    PuntoRiesgo,
    Validacion,
    Ruta,
    Recorrido,
)

User = get_user_model()

# ----------------------------------------------------------------------
# SectorSerializer
# ----------------------------------------------------------------------
class SectorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sector
        fields = (
            "id",
            "nombre",
            "comuna",
            "descripcion",
            "latitud_centro",
            "longitud_centro",
            "activo",
        )
        read_only_fields = ("id",)

    def validate_latitud_centro(self, value):
        if not -90 <= value <= 90:
            raise serializers.ValidationError(
                "La latitud del centro debe estar entre -90 y 90 grados."
            )
        return value

    def validate_longitud_centro(self, value):
        if not -180 <= value <= 180:
            raise serializers.ValidationError(
                "La longitud del centro debe estar entre -180 y 180 grados."
            )
        return value

# ----------------------------------------------------------------------
# PerfilSerializer
# ----------------------------------------------------------------------
class PerfilSerializer(serializers.ModelSerializer):
    # campos write_only para crear el usuario
    username = serializers.CharField(write_only=True, required=True)
    password = serializers.CharField(write_only=True, required=True, style={"input_type": "password"})
    email = serializers.EmailField(write_only=True, required=True)

    # campos extra read_only para legibilidad
    user_username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Perfil
        fields = (
            "id",
            "user",
            "username",
            "password",
            "email",
            "user_username",
            "user_email",
            "nombre_completo",
            "telefono",
            "tipo_usuario",
            "sector",
            "fecha_registro",
        )
        read_only_fields = ("id", "user", "fecha_registro", "user_username", "user_email")

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("El nombre de usuario ya está en uso.")
        return value

    def validate_password(self, value):
        if len(value) < 8:
            raise serializers.ValidationError("La contraseña debe tener al menos 8 caracteres.")
        return value

    def create(self, validated_data):
        username = validated_data.pop("username")
        password = validated_data.pop("password")
        email = validated_data.pop("email")
        with transaction.atomic():
            user = User.objects.create_user(username=username, email=email, password=password)
            perfil = Perfil.objects.create(user=user, **validated_data)
        return perfil

# ----------------------------------------------------------------------
# TipoRiesgoSerializer
# ----------------------------------------------------------------------
class TipoRiesgoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoRiesgo
        fields = (
            "id",
            "nombre",
            "descripcion",
            "nivel_gravedad",
            "icono",
            "activo",
        )
        read_only_fields = ("id",)

# ----------------------------------------------------------------------
# PuntoRiesgoSerializer
# ----------------------------------------------------------------------
class PuntoRiesgoSerializer(serializers.ModelSerializer):
    # campos extra legibles
    tipo_nombre = serializers.CharField(source="tipo.nombre", read_only=True)
    sector_nombre = serializers.CharField(source="sector.nombre", read_only=True)
    reportado_por_nombre = serializers.CharField(source="reportado_por.nombre_completo", read_only=True)

    class Meta:
        model = PuntoRiesgo
        fields = (
            "id",
            "titulo",
            "descripcion",
            "latitud",
            "longitud",
            "horario_critico",
            "estado",
            "fecha_reporte",
            "tipo",
            "sector",
            "reportado_por",
            "tipo_nombre",
            "sector_nombre",
            "reportado_por_nombre",
        )
        read_only_fields = ("id", "fecha_reporte", "estado")

    def validate_latitud(self, value):
        if not -90 <= value <= 90:
            raise serializers.ValidationError(
                "La latitud debe estar entre -90 y 90 grados."
            )
        return value

    def validate_longitud(self, value):
        if not -180 <= value <= 180:
            raise serializers.ValidationError(
                "La longitud debe estar entre -180 y 180 grados."
            )
        return value

    def validate(self, attrs):
        # En creación, siempre forzamos estado pendiente
        if self.instance is None:
            attrs["estado"] = PuntoRiesgo.Estado.PENDIENTE
        else:
            # En actualización, impedir pasar de RESUELTO a PENDIENTE
            if (
                self.instance.estado == PuntoRiesgo.Estado.RESUELTO
                and attrs.get("estado") == PuntoRiesgo.Estado.PENDIENTE
            ):
                raise serializers.ValidationError(
                    {"estado": "No se puede cambiar de 'resuelto' a 'pendiente'."}
                )
        return attrs

# ----------------------------------------------------------------------
# ValidacionSerializer
# ----------------------------------------------------------------------
class ValidacionSerializer(serializers.ModelSerializer):
    # campos extra legibles
    punto_titulo = serializers.CharField(source="punto.titulo", read_only=True)
    perfil_nombre = serializers.CharField(source="perfil.nombre_completo", read_only=True)

    class Meta:
        model = Validacion
        fields = (
            "id",
            "punto",
            "perfil",
            "confirma",
            "comentario",
            "fecha",
            "punto_titulo",
            "perfil_nombre",
        )
        read_only_fields = ("id", "fecha", "punto_titulo", "perfil_nombre")

    def validate(self, attrs):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError("Debe estar autenticado para validar.")
        perfil_actual = request.user.perfil
        punto = attrs.get("punto")
        # No validar su propio reporte
        if punto.reportado_por == perfil_actual:
            raise serializers.ValidationError(
                "No puedes validar tu propio punto de riesgo."
            )
        # No validar dos veces el mismo punto
        if Validacion.objects.filter(punto=punto, perfil=perfil_actual).exists():
            raise serializers.ValidationError(
                "Ya has validado este punto de riesgo anteriormente."
            )
        # No validar puntos resueltos o descartados
        if punto.estado in [PuntoRiesgo.Estado.RESUELTO, PuntoRiesgo.Estado.DESCARTADO]:
            raise serializers.ValidationError(
                "No se pueden validar puntos cuyo estado sea 'resuelto' o 'descartado'."
            )
        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        perfil_actual = request.user.perfil
        validated_data["perfil"] = perfil_actual
        with transaction.atomic():
            validacion = Validacion.objects.create(**validated_data)
            # Verificar si el punto debe pasar a estado 'confirmado'
            punto = validacion.punto
            if (
                punto.estado == PuntoRiesgo.Estado.PENDIENTE
                and punto.validaciones.filter(confirma=True).count() >= 3
            ):
                punto.estado = PuntoRiesgo.Estado.CONFIRMADO
                punto.save()
        return validacion

# ----------------------------------------------------------------------
# RutaSerializer
# ----------------------------------------------------------------------
class RutaSerializer(serializers.ModelSerializer):
    # campos extra legibles
    sector_nombre = serializers.CharField(source="sector.nombre", read_only=True)
    creada_por_nombre = serializers.CharField(source="creada_por.nombre_completo", read_only=True)

    class Meta:
        model = Ruta
        fields = (
            "id",
            "nombre",
            "descripcion",
            "origen",
            "destino",
            "distancia_metros",
            "duracion_min",
            "activa",
            "sector",
            "creada_por",
            "puntos_riesgo",
            "sector_nombre",
            "creada_por_nombre",
        )
        read_only_fields = ("id", "creada_por")

    def validate_distancia_metros(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "La distancia en metros debe ser mayor que cero."
            )
        return value

    def validate_duracion_min(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "La duración en minutos debe ser mayor que cero."
            )
        return value

    def create(self, validated_data):
        request = self.context.get("request")
        perfil_actual = request.user.perfil
        validated_data["creada_por"] = perfil_actual
        return super().create(validated_data)

# ----------------------------------------------------------------------
# RecorridoSerializer
# ----------------------------------------------------------------------
class RecorridoSerializer(serializers.ModelSerializer):
    # campos extra legibles
    ruta_nombre = serializers.CharField(source="ruta.nombre", read_only=True)
    perfil_nombre = serializers.CharField(source="perfil.nombre_completo", read_only=True)

    class Meta:
        model = Recorrido
        fields = (
            "id",
            "ruta",
            "perfil",
            "fecha_inicio",
            "fecha_fin",
            "estado",
            "calificacion_seguridad",
            "comentario",
            "ruta_nombre",
            "perfil_nombre",
        )
        read_only_fields = ("id", "perfil")

    def validate(self, attrs):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError("Debe estar autenticado para crear un recorrido.")
        perfil_actual = request.user.perfil
        attrs["perfil"] = perfil_actual
        ruta = attrs.get("ruta")
        # No crear recorrido en ruta inactiva
        if not ruta.activa:
            raise serializers.ValidationError("No se puede crear un recorrido en una ruta inactiva.")
        # fecha_fin posterior a fecha_inicio
        fecha_fin = attrs.get("fecha_fin")
        fecha_inicio = attrs.get("fecha_inicio")
        if fecha_fin and fecha_fin <= fecha_inicio:
            raise serializers.ValidationError("La fecha de fin debe ser posterior a la fecha de inicio.")
        # Calificación solo si estado finalizado
        calif = attrs.get("calificacion_seguridad")
        estado = attrs.get("estado")
        if calif is not None and estado != Recorrido.Estado.FINALIZADO:
            raise serializers.ValidationError(
                "La calificación de seguridad solo se permite cuando el recorrido está finalizado."
            )
        # Si estado finalizado, fecha_fin obligatoria
        if estado == Recorrido.Estado.FINALIZADO and not fecha_fin:
            raise serializers.ValidationError(
                "Cuando el recorrido está finalizado, la fecha de fin es obligatoria."
            )
        return attrs

    def create(self, validated_data):
        # perfil ya se asignó en validate
        return super().create(validated_data)
