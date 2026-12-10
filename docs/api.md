# Documentación de la API REST

## Endpoints disponibles

Base URL local: `/api/` (definida en [config/urls.py](file:///C:/proyecto-ruta-segura/backend/config/urls.py) y [seguridad/urls.py](file:///C:/proyecto-ruta-segura/backend/seguridad/urls.py)).

| Método | Ruta | Descripción | Permiso requerido | Códigos de estado |
|---|---|---|---|---|
| `POST` | `/api/registro/` | Registra `User` + `Perfil` | Público (`AllowAny`) | `201`, `400` |
| `POST` | `/api/token/` | Obtiene par JWT (`access`, `refresh`) | Público | `200`, `400`, `401` |
| `POST` | `/api/token/refresh/` | Renueva token `access` | Público | `200`, `400`, `401` |
| `GET` | `/api/perfil/me/` | Devuelve perfil del usuario autenticado | Autenticado | `200`, `401`, `404` |
| `GET` | `/api/sectores/` | Lista sectores (filtros: `activo`, `comuna`) | Lectura pública | `200` |
| `POST` / `PATCH` / `DELETE` | `/api/sectores/` (`/{id}/`) | Crea, edita o elimina sectores | `StaffOnly` | `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/tipos-riesgo/` | Lista tipos de riesgo | Lectura pública | `200` |
| `POST` / `PATCH` / `DELETE` | `/api/tipos-riesgo/` (`/{id}/`) | Crea, edita o elimina tipos | `StaffOnly` | `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/perfiles/` (`/{id}/`) | Lista o consulta perfiles | Autenticado | `200`, `401`, `404` |
| `POST` | `/api/perfiles/` | Crea perfil manualmente | `Staff` | `201`, `400`, `401`, `403` |
| `PATCH` / `DELETE` | `/api/perfiles/{id}/` | Edita o elimina perfil | Dueño o superusuario | `200`, `204`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/puntos-riesgo/` (`/{id}/`) | Lista/detalle con filtros y búsqueda | Lectura pública | `200`, `404` |
| `POST` / `PATCH` / `DELETE` | `/api/puntos-riesgo/` (`/{id}/`) | Reporta, actualiza o elimina punto | Autenticado / Dueño | `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/validaciones/` (`/{id}/`) | Lista validaciones (`?punto=`) | Lectura pública | `200`, `404` |
| `POST` / `PATCH` / `DELETE` | `/api/validaciones/` (`/{id}/`) | Crea, edita o elimina validación | Autenticado / Dueño | `200`, `201`, `204`, `400`, `401`, `403`, `404` |
| `GET` | `/api/rutas/` (`/{id}/`) | Lista/detalle de rutas | Lectura pública | `200`, `404` |
| `POST` / `PATCH` / `DELETE` | `/api/rutas/` (`/{id}/`) | Crea, edita o elimina ruta | Autenticado / Dueño | `200`, `201`, `204`, `400`, `401`, `403`, `404` |
| `GET` | `/api/rutas/{id}/seguridad/?horario=` | Calcula puntaje (`dia` \| `noche`) | Lectura pública | `200`, `400`, `404` |
| `GET` | `/api/recorridos/` (`/{id}/`) | Lista/detalle de recorridos | Lectura pública | `200`, `404` |
| `POST` / `PATCH` / `DELETE` | `/api/recorridos/` (`/{id}/`) | Inicia, finaliza, cancela o elimina | Autenticado / Dueño | `200`, `201`, `204`, `400`, `401`, `403`, `404` |
| `GET` | `/api/schema/` y `/api/docs/` | Esquema OpenAPI y Swagger UI | Público | `200` |

---

## Reglas de negocio e implementación exacta

| Regla de negocio | Archivo | Clase / Función | Líneas |
|---|---|---|---|
| Asignar dueño desde `request.user.perfil` (400 si falta) | [views.py](file:///C:/proyecto-ruta-segura/backend/seguridad/views.py) | `PerfilRequiredCreateMixin._get_user_perfil` y `perform_create` | L28–L38, L120, L138, L160, L206 |
| Solo el dueño o superusuario modifica/elimina | [permissions.py](file:///C:/proyecto-ruta-segura/backend/seguridad/permissions.py) | `EsDuenioOSoloLectura.has_object_permission` | L22–L40 |
| Solo `staff` crea/edita/elimina `Sector` y `TipoRiesgo` | [permissions.py](file:///C:/proyecto-ruta-segura/backend/seguridad/permissions.py) | `StaffOnly` | L43–L51 |
| Capturar `ProtectedError` y devolver `409 Conflict` | [views.py](file:///C:/proyecto-ruta-segura/backend/seguridad/views.py) | `ProtectedDestroyMixin.destroy` | L15–L25 |
| No autovalidar, no duplicar voto, no votar `resuelto`/`descartado` | [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py) | `ValidacionSerializer.validate` | L256–L286 |
| 3 votos positivos pasan punto `pendiente` a `confirmado` | [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py) | `ValidacionSerializer.create` | L288–L301 |
| `PuntoRiesgo` inicia `pendiente`; `resuelto` no vuelve a `pendiente`; usuario normal solo pasa a `resuelto`/`descartado` | [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py) | `PuntoRiesgoSerializer.validate` | L193–L224 |
| `Recorrido`: no crear en ruta inactiva, `fecha_fin > fecha_inicio`, calificación solo en `finalizado` | [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py) | `RecorridoSerializer.validate` | L398–L436 |
| Cálculo de seguridad de ruta (`100 - sum(4 * gravedad)`) | [services.py](file:///C:/proyecto-ruta-segura/backend/seguridad/services.py) | `calcular_seguridad_ruta` | L8–L52 |
