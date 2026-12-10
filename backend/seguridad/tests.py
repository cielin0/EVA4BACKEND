"""Tests de integración de la API REST para la app seguridad."""

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Perfil, PuntoRiesgo, Ruta, Sector, TipoRiesgo

User = get_user_model()


class SeguridadAPITests(APITestCase):
    def setUp(self):
        self.sector = Sector.objects.create(
            nombre="Isla Teja Test",
            comuna="Valdivia",
            descripcion="Sector de pruebas",
            latitud_centro=-39.805800,
            longitud_centro=-73.255500,
            activo=True,
        )
        self.tipo = TipoRiesgo.objects.create(
            nombre="Sin iluminación Test",
            descripcion="Poste apagado",
            nivel_gravedad=4,
            icono="lightbulb-off",
            activo=True,
        )
        self.perfiles = []
        for idx in range(1, 5):
            user = User.objects.create_user(
                username=f"usuario_{idx}",
                email=f"usuario_{idx}@test.cl",
                password="Password123",
            )
            perfil = Perfil.objects.create(
                user=user,
                nombre_completo=f"Usuario Prueba {idx}",
                telefono=f"+5698000000{idx}",
                tipo_usuario=Perfil.TipoUsuario.ESTUDIANTE,
                sector=self.sector,
            )
            self.perfiles.append(perfil)

        self.punto = PuntoRiesgo.objects.create(
            titulo="Esquina oscura",
            descripcion="Sin luminaria pública",
            latitud=-39.806000,
            longitud=-73.254000,
            horario_critico=PuntoRiesgo.HorarioCritico.NOCHE,
            estado=PuntoRiesgo.Estado.PENDIENTE,
            tipo=self.tipo,
            sector=self.sector,
            reportado_por=self.perfiles[0],
        )
        self.ruta = Ruta.objects.create(
            nombre="Ruta Campus",
            descripcion="Trayecto universitario",
            origen="Puente Pedro de Valdivia",
            destino="Campus UACh",
            distancia_metros=1200,
            duracion_min=15,
            activa=True,
            sector=self.sector,
            creada_por=self.perfiles[0],
        )
        self.ruta.puntos_riesgo.add(self.punto)

    def test_registro_exitoso_y_usuario_duplicado(self):
        url = reverse("registro")
        payload = {
            "username": "nuevo_vecino",
            "password": "Password123",
            "email": "nuevo@test.cl",
            "nombre_completo": "Nuevo Vecino",
            "telefono": "+56981234567",
            "tipo_usuario": "trabajador",
            "sector": self.sector.id,
        }
        resp = self.client.post(url, payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

        resp_dup = self.client.post(url, payload, format="json")
        self.assertEqual(resp_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_post_sin_token_devuelve_401(self):
        url = "/api/puntos-riesgo/"
        payload = {
            "titulo": "Punto sin auth",
            "descripcion": "Prueba",
            "latitud": "-39.810000",
            "longitud": "-73.250000",
            "horario_critico": "noche",
            "tipo": self.tipo.id,
            "sector": self.sector.id,
        }
        resp = self.client.post(url, payload, format="json")
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_no_puede_validar_propio_punto_ni_dos_veces(self):
        url = "/api/validaciones/"
        # Propio punto -> 400
        self.client.force_authenticate(user=self.perfiles[0].user)
        resp_propio = self.client.post(
            url,
            {"punto": self.punto.id, "confirma": True, "comentario": "Mío"},
            format="json",
        )
        self.assertEqual(resp_propio.status_code, status.HTTP_400_BAD_REQUEST)

        # Otro usuario valida una vez -> 201
        self.client.force_authenticate(user=self.perfiles[1].user)
        resp_ok = self.client.post(
            url,
            {"punto": self.punto.id, "confirma": True, "comentario": "Confirmado"},
            format="json",
        )
        self.assertEqual(resp_ok.status_code, status.HTTP_201_CREATED)

        # Mismo usuario valida por segunda vez -> 400
        resp_dup = self.client.post(
            url,
            {"punto": self.punto.id, "confirma": True, "comentario": "Otra vez"},
            format="json",
        )
        self.assertEqual(resp_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_tercer_voto_positivo_cambia_punto_a_confirmado(self):
        url = "/api/validaciones/"
        for perfil in self.perfiles[1:4]:  # 3 usuarios distintos al reportante
            self.client.force_authenticate(user=perfil.user)
            resp = self.client.post(
                url,
                {"punto": self.punto.id, "confirma": True, "comentario": "Voto +"},
                format="json",
            )
            self.assertEqual(resp.status_code, status.HTTP_201_CREATED)

        self.punto.refresh_from_db()
        self.assertEqual(self.punto.estado, PuntoRiesgo.Estado.CONFIRMADO)

    def test_latitud_invalida_devuelve_400(self):
        self.client.force_authenticate(user=self.perfiles[0].user)
        resp = self.client.post(
            "/api/puntos-riesgo/",
            {
                "titulo": "Latitud mala",
                "descripcion": "Fuera de rango",
                "latitud": "200.000000",
                "longitud": "-73.250000",
                "horario_critico": "dia",
                "tipo": self.tipo.id,
                "sector": self.sector.id,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_get_id_inexistente_devuelve_404(self):
        resp = self.client.get("/api/rutas/99999/")
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_seguridad_ruta_horario_invalido_devuelve_400(self):
        resp = self.client.get(f"/api/rutas/{self.ruta.id}/seguridad/?horario=tarde")
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
