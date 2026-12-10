"""Definición de modelos para la app seguridad.
Incluye los 7 modelos del sistema: Sector, Perfil, TipoRiesgo,
PuntoRiesgo, Validacion, Ruta y Recorrido.
"""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Sector(models.Model):
    nombre = models.CharField(max_length=100, unique=True)
    comuna = models.CharField(max_length=100)
    descripcion = models.TextField(blank=True)
    latitud_centro = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[MinValueValidator(-90), MaxValueValidator(90)],
    )
    longitud_centro = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[MinValueValidator(-180), MaxValueValidator(180)],
    )
    activo = models.BooleanField(default=True)

    class Meta:
        ordering = ["nombre"]
        verbose_name = "sector"
        verbose_name_plural = "sectores"

    def __str__(self):
        return f"{self.nombre} ({self.comuna})"


class Perfil(models.Model):
    class TipoUsuario(models.TextChoices):
        ESTUDIANTE = "estudiante", "Estudiante"
        TRABAJADOR = "trabajador", "Trabajador"
        APODERADO = "apoderado", "Apoderado"
        ADULTO_MAYOR = "adulto_mayor", "Adulto Mayor"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="perfil"
    )
    nombre_completo = models.CharField(max_length=150)
    telefono = models.CharField(max_length=20, blank=True)
    tipo_usuario = models.CharField(max_length=20, choices=TipoUsuario.choices)
    sector = models.ForeignKey(
        Sector, on_delete=models.PROTECT, related_name="perfiles"
    )
    fecha_registro = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["nombre_completo"]
        verbose_name = "perfil"
        verbose_name_plural = "perfiles"

    def __str__(self):
        return self.nombre_completo


class TipoRiesgo(models.Model):
    nombre = models.CharField(max_length=100, unique=True)
    descripcion = models.TextField(blank=True)
    nivel_gravedad = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    icono = models.CharField(max_length=50, blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        ordering = ["nombre"]
        verbose_name = "tipo de riesgo"
        verbose_name_plural = "tipos de riesgo"

    def __str__(self):
        return self.nombre


class PuntoRiesgo(models.Model):
    class HorarioCritico(models.TextChoices):
        DIA = "dia", "Día"
        NOCHE = "noche", "Noche"
        TODOS = "todo_el_dia", "Todo el día"

    class Estado(models.TextChoices):
        PENDIENTE = "pendiente", "Pendiente"
        CONFIRMADO = "confirmado", "Confirmado"
        RESUELTO = "resuelto", "Resuelto"
        DESCARTADO = "descartado", "Descartado"

    titulo = models.CharField(max_length=150)
    descripcion = models.TextField()
    latitud = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[MinValueValidator(-90), MaxValueValidator(90)],
    )
    longitud = models.DecimalField(
        max_digits=9,
        decimal_places=6,
        validators=[MinValueValidator(-180), MaxValueValidator(180)],
    )
    horario_critico = models.CharField(max_length=20, choices=HorarioCritico.choices)
    estado = models.CharField(
        max_length=20, choices=Estado.choices, default=Estado.PENDIENTE
    )
    fecha_reporte = models.DateTimeField(auto_now_add=True)
    tipo = models.ForeignKey(
        TipoRiesgo, on_delete=models.PROTECT, related_name="puntos"
    )
    sector = models.ForeignKey(
        Sector, on_delete=models.PROTECT, related_name="puntos_riesgo"
    )
    reportado_por = models.ForeignKey(
        Perfil, on_delete=models.PROTECT, related_name="puntos_reportados"
    )

    class Meta:
        ordering = ["-fecha_reporte"]
        verbose_name = "punto de riesgo"
        verbose_name_plural = "puntos de riesgo"

    def __str__(self):
        return self.titulo


class Validacion(models.Model):
    punto = models.ForeignKey(
        PuntoRiesgo, on_delete=models.CASCADE, related_name="validaciones"
    )
    perfil = models.ForeignKey(
        Perfil, on_delete=models.CASCADE, related_name="validaciones"
    )
    confirma = models.BooleanField()
    comentario = models.CharField(max_length=255, blank=True)
    fecha = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["punto", "perfil"], name="validacion_unica_por_perfil"
            )
        ]
        ordering = ["-fecha"]
        verbose_name = "validación"
        verbose_name_plural = "validaciones"

    def __str__(self):
        return f"Validación de {self.punto.titulo} por {self.perfil.nombre_completo}"


class Ruta(models.Model):
    nombre = models.CharField(max_length=150)
    descripcion = models.TextField(blank=True)
    origen = models.CharField(max_length=150)
    destino = models.CharField(max_length=150)
    distancia_metros = models.PositiveIntegerField()
    duracion_min = models.PositiveIntegerField()
    activa = models.BooleanField(default=True)
    sector = models.ForeignKey(
        Sector, on_delete=models.PROTECT, related_name="rutas"
    )
    creada_por = models.ForeignKey(
        Perfil, on_delete=models.PROTECT, related_name="rutas_creadas"
    )
    puntos_riesgo = models.ManyToManyField(
        PuntoRiesgo, blank=True, related_name="rutas"
    )
    fecha_creacion = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-fecha_creacion"]
        verbose_name = "ruta"
        verbose_name_plural = "rutas"

    def __str__(self):
        return self.nombre


class Recorrido(models.Model):
    class Estado(models.TextChoices):
        EN_CURSO = "en_curso", "En curso"
        FINALIZADO = "finalizado", "Finalizado"
        CANCELADO = "cancelado", "Cancelado"

    ruta = models.ForeignKey(
        Ruta, on_delete=models.CASCADE, related_name="recorridos"
    )
    perfil = models.ForeignKey(
        Perfil, on_delete=models.CASCADE, related_name="recorridos"
    )
    fecha_inicio = models.DateTimeField(default=timezone.now)
    fecha_fin = models.DateTimeField(null=True, blank=True)
    estado = models.CharField(
        max_length=20, choices=Estado.choices, default=Estado.EN_CURSO
    )
    calificacion_seguridad = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comentario = models.TextField(blank=True)

    class Meta:
        ordering = ["-fecha_inicio"]
        verbose_name = "recorrido"
        verbose_name_plural = "recorridos"

    def __str__(self):
        return f"Recorrido de {self.ruta.nombre} ({self.get_estado_display()})"
