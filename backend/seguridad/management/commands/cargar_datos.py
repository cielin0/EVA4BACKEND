"""Comando de Django para poblar la base de datos con datos realistas
para la app seguridad (temática: rutas seguras en Valdivia, sur de Chile).
"""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from seguridad.models import (
    Perfil,
    PuntoRiesgo,
    Recorrido,
    Ruta,
    Sector,
    TipoRiesgo,
    Validacion,
)

User = get_user_model()


class Command(BaseCommand):
    help = "Carga datos de prueba realistas para los 7 modelos de seguridad."

    @transaction.atomic
    def handle(self, *args, **options):
        # Limpiar datos previos de la app seguridad en orden inverso de dependencias
        Recorrido.objects.all().delete()
        Validacion.objects.all().delete()
        Ruta.objects.all().delete()
        PuntoRiesgo.objects.all().delete()
        TipoRiesgo.objects.all().delete()
        Perfil.objects.all().delete()
        Sector.objects.all().delete()

        usernames_prueba = [
            "admin_valdivia",
            "camila_rojas",
            "matias_soto",
            "elena_munoz",
            "carlos_vera",
        ]
        User.objects.filter(username__in=usernames_prueba).delete()

        # 1. Sectores (Valdivia, Región de Los Ríos)
        sectores_data = [
            {
                "nombre": "Isla Teja",
                "comuna": "Valdivia",
                "descripcion": "Sector universitario y residencial conectado por el puente Pedro de Valdivia.",
                "latitud_centro": -39.805800,
                "longitud_centro": -73.255500,
                "activo": True,
            },
            {
                "nombre": "Centro Valdivia",
                "comuna": "Valdivia",
                "descripcion": "Zona céntrica comercial, colegios y servicios públicos.",
                "latitud_centro": -39.814200,
                "longitud_centro": -73.245900,
                "activo": True,
            },
            {
                "nombre": "Las Ánimas",
                "comuna": "Valdivia",
                "descripcion": "Barrio residencial e industrial al norte del río Calle-Calle.",
                "latitud_centro": -39.799500,
                "longitud_centro": -73.226000,
                "activo": True,
            },
            {
                "nombre": "Regional",
                "comuna": "Valdivia",
                "descripcion": "Entorno del Hospital Base y avenidas de alto flujo hacia el trabajo.",
                "latitud_centro": -39.830500,
                "longitud_centro": -73.237800,
                "activo": True,
            },
            {
                "nombre": "Miraflores",
                "comuna": "Valdivia",
                "descripcion": "Sector universitario sur y vías peatonales hacia campus.",
                "latitud_centro": -39.826100,
                "longitud_centro": -73.251200,
                "activo": True,
            },
        ]
        sectores = [Sector.objects.create(**data) for data in sectores_data]

        # 2. Usuarios y Perfiles (5 usuarios con contraseña conocida: Prueba1234)
        usuarios_data = [
            {
                "username": "admin_valdivia",
                "email": "admin.valdivia@rutasegura.cl",
                "is_staff": True,
                "is_superuser": True,
                "nombre_completo": "Francisca Navarro",
                "telefono": "+56981110001",
                "tipo_usuario": Perfil.TipoUsuario.TRABAJADOR,
                "sector": sectores[1],
            },
            {
                "username": "camila_rojas",
                "email": "camila.rojas@rutasegura.cl",
                "is_staff": False,
                "is_superuser": False,
                "nombre_completo": "Camila Rojas",
                "telefono": "+56981110002",
                "tipo_usuario": Perfil.TipoUsuario.ESTUDIANTE,
                "sector": sectores[0],
            },
            {
                "username": "matias_soto",
                "email": "matias.soto@rutasegura.cl",
                "is_staff": False,
                "is_superuser": False,
                "nombre_completo": "Matías Soto",
                "telefono": "+56981110003",
                "tipo_usuario": Perfil.TipoUsuario.TRABAJADOR,
                "sector": sectores[2],
            },
            {
                "username": "elena_munoz",
                "email": "elena.munoz@rutasegura.cl",
                "is_staff": False,
                "is_superuser": False,
                "nombre_completo": "Elena Muñoz",
                "telefono": "+56981110004",
                "tipo_usuario": Perfil.TipoUsuario.APODERADO,
                "sector": sectores[3],
            },
            {
                "username": "carlos_vera",
                "email": "carlos.vera@rutasegura.cl",
                "is_staff": False,
                "is_superuser": False,
                "nombre_completo": "Carlos Vera",
                "telefono": "+56981110005",
                "tipo_usuario": Perfil.TipoUsuario.ADULTO_MAYOR,
                "sector": sectores[4],
            },
        ]

        perfiles = []
        for udata in usuarios_data:
            user = User.objects.create_user(
                username=udata["username"],
                email=udata["email"],
                password="Prueba1234",
                is_staff=udata["is_staff"],
                is_superuser=udata["is_superuser"],
            )
            perfil = Perfil.objects.create(
                user=user,
                nombre_completo=udata["nombre_completo"],
                telefono=udata["telefono"],
                tipo_usuario=udata["tipo_usuario"],
                sector=udata["sector"],
            )
            perfiles.append(perfil)

        # 3. Tipos de Riesgo (5)
        tipos_data = [
            {
                "nombre": "Sin iluminación",
                "descripcion": "Luminarias apagadas o quebradas en vía peatonal.",
                "nivel_gravedad": 4,
                "icono": "lightbulb-off",
                "activo": True,
            },
            {
                "nombre": "Perros sueltos",
                "descripcion": "Presencia frecuente de perros agresivos sin correa.",
                "nivel_gravedad": 3,
                "icono": "dog",
                "activo": True,
            },
            {
                "nombre": "Vereda en mal estado",
                "descripcion": "Baldosas sueltas, socavones o barro acumulado por lluvia.",
                "nivel_gravedad": 2,
                "icono": "road-hazard",
                "activo": True,
            },
            {
                "nombre": "Poca circulación nocturna",
                "descripcion": "Tramo solitario después de las 20:00 horas.",
                "nivel_gravedad": 4,
                "icono": "moon",
                "activo": True,
            },
            {
                "nombre": "Cruce peligroso",
                "descripcion": "Intersección sin semáforo o poca visibilidad para peatones.",
                "nivel_gravedad": 5,
                "icono": "alert-triangle",
                "activo": True,
            },
        ]
        tipos = [TipoRiesgo.objects.create(**t) for t in tipos_data]

        # 4. Puntos de Riesgo (6: 4 confirmados, 1 pendiente, 1 resuelto)
        puntos_data = [
            {
                "titulo": "Cruce Av. Los Robles sin paso peatonal",
                "descripcion": "Vehículos giran rápido hacia el puente en horario vespertino y nocturno.",
                "latitud": -39.806500,
                "longitud": -73.252800,
                "horario_critico": PuntoRiesgo.HorarioCritico.NOCHE,
                "estado": PuntoRiesgo.Estado.CONFIRMADO,
                "tipo": tipos[4],  # Cruce peligroso (5 -> -20)
                "sector": sectores[0],
                "reportado_por": perfiles[1],
            },
            {
                "titulo": "Postes apagados en Costanera Arturo Prat",
                "descripcion": "Tres luminarias sin funcionamiento frente al paradero.",
                "latitud": -39.813100,
                "longitud": -73.247500,
                "horario_critico": PuntoRiesgo.HorarioCritico.TODOS,
                "estado": PuntoRiesgo.Estado.CONFIRMADO,
                "tipo": tipos[0],  # Sin iluminación (4 -> -16)
                "sector": sectores[1],
                "reportado_por": perfiles[2],
            },
            {
                "titulo": "Pasaje industrial solitario Pedro Aguirre Cerda",
                "descripcion": "Tramo sin locales abiertos ni tránsito peatonal en la noche.",
                "latitud": -39.800800,
                "longitud": -73.228100,
                "horario_critico": PuntoRiesgo.HorarioCritico.NOCHE,
                "estado": PuntoRiesgo.Estado.CONFIRMADO,
                "tipo": tipos[3],  # Poca circulación nocturna (4 -> -16)
                "sector": sectores[2],
                "reportado_por": perfiles[3],
            },
            {
                "titulo": "Jauría cerca de acceso Hospital Base",
                "descripcion": "Perros sueltos en esquina con Bueras durante todo el día.",
                "latitud": -39.829400,
                "longitud": -73.238500,
                "horario_critico": PuntoRiesgo.HorarioCritico.TODOS,
                "estado": PuntoRiesgo.Estado.CONFIRMADO,
                "tipo": tipos[1],  # Perros sueltos (3 -> -12)
                "sector": sectores[3],
                "reportado_por": perfiles[4],
            },
            {
                "titulo": "Vereda inundada frente a Colegio Miraflores",
                "descripcion": "Poza profunda dificulta el paso de escolares en la mañana.",
                "latitud": -39.825400,
                "longitud": -73.250100,
                "horario_critico": PuntoRiesgo.HorarioCritico.DIA,
                "estado": PuntoRiesgo.Estado.PENDIENTE,
                "tipo": tipos[2],  # Vereda en mal estado (2)
                "sector": sectores[4],
                "reportado_por": perfiles[0],
            },
            {
                "titulo": "Luminaria reparada en Plaza de la República",
                "descripcion": "Foco dañado ya fue reemplazado por cuadrilla municipal.",
                "latitud": -39.814700,
                "longitud": -73.245200,
                "horario_critico": PuntoRiesgo.HorarioCritico.NOCHE,
                "estado": PuntoRiesgo.Estado.RESUELTO,
                "tipo": tipos[0],  # Sin iluminación (4)
                "sector": sectores[1],
                "reportado_por": perfiles[1],
            },
        ]
        puntos = [PuntoRiesgo.objects.create(**p) for p in puntos_data]

        # 5. Validaciones (ningún perfil valida su propio reporte ni 2 veces el mismo;
        #    los 4 confirmados tienen >= 3 validaciones positivas)
        for idx_punto in range(4):
            punto = puntos[idx_punto]
            validadores = [p for p in perfiles if p.id != punto.reportado_por_id][:3]
            for validador in validadores:
                Validacion.objects.create(
                    punto=punto,
                    perfil=validador,
                    confirma=True,
                    comentario=f"Confirmado en terreno para '{punto.titulo}'.",
                )

        # Una validación adicional en el punto pendiente (1 < 3, sigue pendiente)
        Validacion.objects.create(
            punto=puntos[4],
            perfil=perfiles[1],
            confirma=True,
            comentario="Sigue con agua acumulada en la mañana.",
        )

        # 6. Rutas (5 rutas con campos completos; para horario='noche': segura=88, precaucion=64, no_recomendada=36)
        ruta_segura = Ruta.objects.create(
            nombre="Ruta Segura Colegio Miraflores",
            descripcion="Trayecto escolar iluminado por Av. Picarte y General Lagos.",
            origen="Paradero Av. Picarte 2400",
            destino="Colegio Miraflores",
            distancia_metros=1150,
            duracion_min=15,
            sector=sectores[4],
            creada_por=perfiles[3],
            activa=True,
        )
        ruta_segura.puntos_riesgo.set([puntos[3], puntos[4], puntos[5]])  # solo p4 aplica: 100-12=88

        ruta_precaucion = Ruta.objects.create(
            nombre="Ruta Precaución Campus Isla Teja - Centro",
            descripcion="Conexión universitaria cruzando el puente Pedro de Valdivia.",
            origen="Campus Isla Teja UACh",
            destino="Plaza de la República",
            distancia_metros=1650,
            duracion_min=22,
            sector=sectores[0],
            creada_por=perfiles[1],
            activa=True,
        )
        ruta_precaucion.puntos_riesgo.set([puntos[0], puntos[1]])  # p1+p2: 100-(20+16)=64

        ruta_no_rec = Ruta.objects.create(
            nombre="Ruta Nocturna Las Ánimas - Hospital",
            descripcion="Tramo largo con sectores poco iluminados en horario nocturno.",
            origen="Av. Pedro Aguirre Cerda 450",
            destino="Hospital Base Valdivia",
            distancia_metros=3400,
            duracion_min=42,
            sector=sectores[2],
            creada_por=perfiles[2],
            activa=True,
        )
        ruta_no_rec.puntos_riesgo.set([puntos[0], puntos[1], puntos[2], puntos[3]])  # 100-(20+16+16+12)=36

        ruta_centro = Ruta.objects.create(
            nombre="Ruta Peatonal Plaza - Costanera",
            descripcion="Paseo peatonal céntrico hacia oficinas y servicios.",
            origen="Plaza de la República",
            destino="Terminal de Buses Valdivia",
            distancia_metros=950,
            duracion_min=12,
            sector=sectores[1],
            creada_por=perfiles[0],
            activa=True,
        )
        ruta_centro.puntos_riesgo.set([puntos[1], puntos[5]])  # 100-16=84

        ruta_inactiva = Ruta.objects.create(
            nombre="Ruta Antigua Puente Calle-Calle (En mantención)",
            descripcion="Ruta temporalmente deshabilitada por obras viales.",
            origen="Las Ánimas Norte",
            destino="Estación de Ferrocarriles",
            distancia_metros=2100,
            duracion_min=28,
            sector=sectores[2],
            creada_por=perfiles[4],
            activa=False,
        )
        ruta_inactiva.puntos_riesgo.set([puntos[2]])

        # 7. Recorridos (5 recorridos en estados: en_curso, finalizado con calificación, cancelado)
        ahora = timezone.now()

        Recorrido.objects.create(
            ruta=ruta_segura,
            perfil=perfiles[1],
            fecha_inicio=ahora - timedelta(hours=3),
            fecha_fin=ahora - timedelta(hours=2, minutes=44),
            estado=Recorrido.Estado.FINALIZADO,
            calificacion_seguridad=5,
            comentario="Trayecto muy tranquilo e iluminado durante todo el camino.",
        )
        Recorrido.objects.create(
            ruta=ruta_precaucion,
            perfil=perfiles[2],
            fecha_inicio=ahora - timedelta(minutes=20),
            fecha_fin=None,
            estado=Recorrido.Estado.EN_CURSO,
            calificacion_seguridad=None,
            comentario="Saliendo del campus hacia el centro.",
        )
        Recorrido.objects.create(
            ruta=ruta_no_rec,
            perfil=perfiles[3],
            fecha_inicio=ahora - timedelta(days=1, hours=2),
            fecha_fin=ahora - timedelta(days=1, hours=1, minutes=50),
            estado=Recorrido.Estado.CANCELADO,
            calificacion_seguridad=None,
            comentario="Se canceló el recorrido por lluvia intensa y poca visibilidad.",
        )
        Recorrido.objects.create(
            ruta=ruta_centro,
            perfil=perfiles[4],
            fecha_inicio=ahora - timedelta(days=2, hours=1),
            fecha_fin=ahora - timedelta(days=2, minutes=47),
            estado=Recorrido.Estado.FINALIZADO,
            calificacion_seguridad=4,
            comentario="Buen flujo peatonal, solo un tramo oscuro en la Costanera.",
        )
        Recorrido.objects.create(
            ruta=ruta_segura,
            perfil=perfiles[0],
            fecha_inicio=ahora - timedelta(minutes=10),
            fecha_fin=None,
            estado=Recorrido.Estado.EN_CURSO,
            calificacion_seguridad=None,
            comentario="Verificando señalética escolar en ruta.",
        )

        self.stdout.write(self.style.SUCCESS("Datos de prueba cargados correctamente."))
