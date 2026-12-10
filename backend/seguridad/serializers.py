# c:\proyecto-ruta-segura\backend\seguridad\serializers.py
"""Serializers para la app seguridad.
Todos los mensajes de error están en español y son claros.
"""

from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from .models import (
    Perfil,
    PuntoRiesgo,
    Recorrido,
    Ruta,
    Sector,
    TipoRiesgo,
    Validacion,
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
    # Campos write_only para crear el usuario en el registro
    username = serializers.CharField(write_only=True, required=True)
    password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    email = serializers.EmailField(write_only=True, required=False, allow_blank=True)

    # Campos extra read_only para legibilidad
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
        read_only_fields = (
            "id",
            "user",
            "fecha_registro",
            "user_username",
            "user_email",
        )

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:
            for key in ("username", "password", "email"):
                if key in fields:
                    fields[key].required = False
        return fields

    def validate_username(self, value):
        if self.instance is None and User.objects.filter(username=value).exists():
            raise serializers.ValidationError("El nombre de usuario ya está en uso.")
        return value

    def validate_password(self, value):
        if self.instance is None and len(value) < 8:
            raise serializers.ValidationError(
                "La contraseña debe tener al menos 8 caracteres."
            )
        return value

    def create(self, validated_data):
        username = validated_data.pop("username")
        password = validated_data.pop("password")
        email = validated_data.pop("email", "")
        with transaction.atomic():
            user = User.objects.create_user(
                username=username, email=email, password=password
            )
            perfil = Perfil.objects.create(user=user, **validated_data)
        return perfil

    def update(self, instance, validated_data):
        validated_data.pop("username", None)
        validated_data.pop("password", None)
        validated_data.pop("email", None)
        return super().update(instance, validated_data)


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
    tipo_nombre = serializers.CharField(source="tipo.nombre", read_only=True)
    sector_nombre = serializers.CharField(source="sector.nombre", read_only=True)
    reportado_por_nombre = serializers.CharField(
        source="reportado_por.nombre_completo", read_only=True
    )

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
        read_only_fields = ("id", "fecha_reporte", "reportado_por")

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
        if self.instance is None:
            # Al crear siempre queda en estado pendiente
            attrs["estado"] = PuntoRiesgo.Estado.PENDIENTE
            return attrs

        if "estado" in attrs:
            nuevo_estado = attrs["estado"]
            # Un punto en resuelto nunca puede volver a pendiente (ni staff)
            if (
                self.instance.estado == PuntoRiesgo.Estado.RESUELTO
                and nuevo_estado == PuntoRiesgo.Estado.PENDIENTE
            ):
                raise serializers.ValidationError(
                    {"estado": "No se puede cambiar de 'resuelto' a 'pendiente'."}
                )

            request = self.context.get("request")
            es_staff = bool(request and request.user and request.user.is_staff)
            if not es_staff and nuevo_estado != self.instance.estado:
                if nuevo_estado not in (
                    PuntoRiesgo.Estado.RESUELTO,
                    PuntoRiesgo.Estado.DESCARTADO,
                ):
                    raise serializers.ValidationError(
                        {
                            "estado": (
                                "Solo puedes cambiar el estado a 'resuelto' o 'descartado'."
                            )
                        }
                    )
        return attrs


# ----------------------------------------------------------------------
# ValidacionSerializer
# ----------------------------------------------------------------------
class ValidacionSerializer(serializers.ModelSerializer):
    punto_titulo = serializers.CharField(source="punto.titulo", read_only=True)
    perfil_nombre = serializers.CharField(
        source="perfil.nombre_completo", read_only=True
    )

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
        read_only_fields = ("id", "fecha", "perfil", "punto_titulo", "perfil_nombre")

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None and "punto" in fields:
            fields["punto"].read_only = True
        return fields

    def validate(self, attrs):
        if self.instance is not None:
            # En edición, 'punto' es read_only y no se revalidan reglas de creación
            return attrs

        request = self.context.get("request")
        if not request or not request.user.is_authenticated:
            raise serializers.ValidationError("Debe estar autenticado para validar.")
        perfil_actual = getattr(request.user, "perfil", None)
        if not perfil_actual:
            raise serializers.ValidationError(
                "El usuario autenticado no tiene perfil asociado."
            )

        punto = attrs.get("punto")
        if punto.reportado_por == perfil_actual:
            raise serializers.ValidationError(
                "No puedes validar tu propio punto de riesgo."
            )
        if Validacion.objects.filter(punto=punto, perfil=perfil_actual).exists():
            raise serializers.ValidationError(
                "Ya has validado este punto de riesgo anteriormente."
            )
        if punto.estado in (
            PuntoRiesgo.Estado.RESUELTO,
            PuntoRiesgo.Estado.DESCARTADO,
        ):
            raise serializers.ValidationError(
                "No se pueden validar puntos cuyo estado sea 'resuelto' o 'descartado'."
            )
        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        if "perfil" not in validated_data and request and request.user.is_authenticated:
            validated_data["perfil"] = request.user.perfil
        with transaction.atomic():
            validacion = Validacion.objects.create(**validated_data)
            punto = validacion.punto
            if (
                punto.estado == PuntoRiesgo.Estado.PENDIENTE
                and punto.validaciones.filter(confirma=True).count() >= 3
            ):
                punto.estado = PuntoRiesgo.Estado.CONFIRMADO
                punto.save()
        return validacion


# ----------------------------------------------------------------------
# RutaSerializer y serializers de respuesta de seguridad
# ----------------------------------------------------------------------
class RutaSerializer(serializers.ModelSerializer):
    sector_nombre = serializers.CharField(source="sector.nombre", read_only=True)
    creada_por_nombre = serializers.CharField(
        source="creada_por.nombre_completo", read_only=True
    )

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
            "fecha_creacion",
            "sector_nombre",
            "creada_por_nombre",
        )
        read_only_fields = ("id", "creada_por", "fecha_creacion")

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
        if "creada_por" not in validated_data and request and request.user.is_authenticated:
            validated_data["creada_por"] = request.user.perfil
        return super().create(validated_data)


class PuntoSeguridadItemSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    titulo = serializers.CharField()
    tipo = serializers.CharField()
    nivel_gravedad = serializers.IntegerField()


class RutaSeguridadResponseSerializer(serializers.Serializer):
    ruta_id = serializers.IntegerField()
    ruta_nombre = serializers.CharField()
    horario = serializers.ChoiceField(choices=["dia", "noche"])
    puntaje = serializers.IntegerField()
    clasificacion = serializers.ChoiceField(
        choices=["segura", "precaucion", "no_recomendada"]
    )
    cantidad_puntos_aplicados = serializers.IntegerField()
    puntos = PuntoSeguridadItemSerializer(many=True)


# ----------------------------------------------------------------------
# RecorridoSerializer
# ----------------------------------------------------------------------
class RecorridoSerializer(serializers.ModelSerializer):
    ruta_nombre = serializers.CharField(source="ruta.nombre", read_only=True)
    perfil_nombre = serializers.CharField(
        source="perfil.nombre_completo", read_only=True
    )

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
        if self.instance is None:
            ruta = attrs.get("ruta")
            if ruta and not ruta.activa:
                raise serializers.ValidationError(
                    {"ruta": "No se puede crear un recorrido en una ruta inactiva."}
                )

        fecha_inicio = attrs.get(
            "fecha_inicio", getattr(self.instance, "fecha_inicio", None)
        )
        fecha_fin = attrs.get("fecha_fin", getattr(self.instance, "fecha_fin", None))
        estado = attrs.get(
            "estado",
            getattr(self.instance, "estado", Recorrido.Estado.EN_CURSO),
        )
        calificacion = attrs.get(
            "calificacion_seguridad",
            getattr(self.instance, "calificacion_seguridad", None),
        )

        if fecha_fin and fecha_inicio and fecha_fin <= fecha_inicio:
            raise serializers.ValidationError(
                {"fecha_fin": "La fecha de fin debe ser posterior a la fecha de inicio."}
            )
        if estado == Recorrido.Estado.FINALIZADO and not fecha_fin:
            raise serializers.ValidationError(
                {
                    "fecha_fin": (
                        "Cuando el recorrido está finalizado, la fecha de fin es obligatoria."
                    )
                }
            )
        if calificacion is not None and estado != Recorrido.Estado.FINALIZADO:
            raise serializers.ValidationError(
                {
                    "calificacion_seguridad": (
                        "La calificación de seguridad solo se permite cuando el recorrido está finalizado."
                    )
                }
            )
        return attrs
