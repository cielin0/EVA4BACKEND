# Preguntas de Defensa – Proyecto Ruta Segura

1. **¿Cómo funciona `on_delete` en tus modelos y por qué devuelve `409` al intentar borrar un Sector con datos?**
   En [models.py](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py#L51) (`Perfil.sector`), [L112–L118](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py#L112-L118) (`PuntoRiesgo`) y [L164–L167](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py#L164-L167) (`Ruta`) se usa `on_delete=models.PROTECT` para no perder trazabilidad ni dejar registros huérfanos, mientras que `Validacion` ([L132–L135](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py#L132-L135)) y `Recorrido` ([L190–L193](file:///C:/proyecto-ruta-segura/backend/seguridad/models.py#L190-L193)) usan `CASCADE`. En [views.py](file:///C:/proyecto-ruta-segura/backend/seguridad/views.py#L15-L25), `ProtectedDestroyMixin.destroy` captura `ProtectedError` y responde `409 Conflict` en lugar de un error `500`.

2. **¿Por qué el frontend web y la PWA no se conectan directamente a MySQL?**
   Porque el código HTML/JS se descarga y ejecuta en el navegador del cliente; poner credenciales de MySQL allí las expondría a cualquiera. Toda operación pasa por la API REST en Django, que valida JWT, permisos y reglas de negocio antes de usar el ORM.

3. **¿Qué hace un Serializer en DRF y qué reglas pusiste ahí?**
   Convierte instancias del ORM a JSON y valida datos entrantes antes de guardar. Por ejemplo, en [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py#L58-L130) `PerfilSerializer` hashea la contraseña con `create_user` dentro de `transaction.atomic()`, y `RecorridoSerializer.validate` ([L398–L436](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py#L398-L436)) valida fechas, ruta activa y calificación.

4. **¿Cuál es la diferencia entre `PUT` y `PATCH` y por qué usaste `PATCH`?**
   `PUT` exige enviar el recurso completo para reemplazarlo, mientras que `PATCH` envía únicamente los campos modificados. En [frontend/js/ui.js](file:///C:/proyecto-ruta-segura/frontend/js/ui.js#L140-L157) (`calcularCambios`) y en las pantallas de `movil/` se usa `PATCH` para evitar reenviar campos sin cambios o de solo lectura.

5. **¿Qué es CORS y por qué la PWA lo necesita pero una app móvil nativa no?**
   CORS (*Cross-Origin Resource Sharing*) es un mecanismo de seguridad del navegador que bloquea peticiones `fetch` hacia otro origen (puerto `5500`/`5501` hacia `8000`) si el servidor no las autoriza en [settings.py](file:///C:/proyecto-ruta-segura/backend/config/settings.py#L138-L150). Una app nativa no corre dentro de un navegador, por lo que no aplica *Same-Origin Policy*.

6. **¿Por qué elegiste una PWA para `movil/`?**
   Permite reutilizar el estándar web (HTML, CSS y JS ES modules sin frameworks) con experiencia *mobile-first*, instalable en pantalla de inicio vía [manifest.webmanifest](file:///C:/proyecto-ruta-segura/movil/manifest.webmanifest) y carga rápida de estáticos con [sw.js](file:///C:/proyecto-ruta-segura/movil/sw.js), consumiendo exactamente la misma API REST que el front web.

7. **¿Por qué `127.0.0.1` no funciona desde el teléfono y cómo lo resolviste?**
   En el teléfono, `127.0.0.1` apunta al propio teléfono y no al PC donde corre Django. En [movil/js/config.js](file:///C:/proyecto-ruta-segura/movil/js/config.js#L3) y [frontend/js/config.js](file:///C:/proyecto-ruta-segura/frontend/js/config.js#L3) la URL se construye dinámicamente con `window.location.hostname`, de modo que al abrir `http://192.168.1.2:5501` llama automáticamente a `http://192.168.1.2:8000/api`.

8. **¿Por qué el Service Worker (`sw.js`) no cachea las respuestas de la API?**
   En [movil/sw.js](file:///C:/proyecto-ruta-segura/movil/sw.js#L48-L50) se excluye explícitamente `/api/` de la caché para no mostrar datos desactualizados ni ocultar fallos de red: si Django está apagado, `fetch()` falla y [movil/js/api.js](file:///C:/proyecto-ruta-segura/movil/js/api.js#L92-L96) muestra `"No se pudo conectar con el servidor"` con botón **Reintentar**.

9. **¿Cómo funciona la regla de negocio de las 3 validaciones?**
   En [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py#L256-L301), `ValidacionSerializer.validate` impide validar reportes propios, votar dos veces el mismo punto o votar puntos resueltos/descartados. Luego `create()` dentro de `transaction.atomic()` cuenta `punto.validaciones.filter(confirma=True).count() >= 3` y cambia el estado del punto de `pendiente` a `confirmado`.

10. **¿Cómo se calcula el puntaje de seguridad de una ruta?**
    En [services.py](file:///C:/proyecto-ruta-segura/backend/seguridad/services.py#L8-L52), `calcular_seguridad_ruta(ruta, horario)` filtra los puntos `confirmado` cuyo `horario_critico` coincida con `dia`/`noche` o `todo_el_dia`, resta `4 * nivel_gravedad` desde `100` (mínimo `0`) y clasifica en `segura` (`>=80`), `precaucion` (`50–79`) o `no_recomendada` (`<50`).

11. **¿Cómo funciona la autenticación JWT y el refresco ante un `401`?**
    En [settings.py](file:///C:/proyecto-ruta-segura/backend/config/settings.py#L179-L182), `SIMPLE_JWT` configura `ACCESS_TOKEN_LIFETIME` en 60 minutos. En el cliente ([frontend/js/api.js](file:///C:/proyecto-ruta-segura/frontend/js/api.js#L112-L127) y [movil/js/api.js](file:///C:/proyecto-ruta-segura/movil/js/api.js#L98-L109)), si un request devuelve `401`, se intenta renovar con `/api/token/refresh/` y se reintenta la petición; si falla, limpia los tokens y redirige al login.

12. **¿Cómo restringes que un usuario normal no borre puntos ajenos ni cree sectores?**
    En [permissions.py](file:///C:/proyecto-ruta-segura/backend/seguridad/permissions.py#L7-L51), `EsDuenioOSoloLectura` verifica en `has_object_permission` que `reportado_por`, `creada_por` o `perfil` coincida con `request.user.perfil` (o sea superusuario), respondiendo `403` si no lo es; y `StaffOnly` exige `request.user.is_staff` en `SectorViewSet` y `TipoRiesgoViewSet`.

13. **¿Por qué `reportado_por`, `creada_por` y `perfil` no se reciben del cliente?**
    Porque un usuario podría suplantar a otro enviando otro ID en el JSON. Están en `read_only_fields` en [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py) y se asignan en el servidor en `perform_create` dentro de [views.py](file:///C:/proyecto-ruta-segura/backend/seguridad/views.py#L120-L207) usando `request.user.perfil`.

14. **¿Qué restricciones tiene el cambio de estado de un `PuntoRiesgo`?**
    En [serializers.py](file:///C:/proyecto-ruta-segura/backend/seguridad/serializers.py#L193-L224), al crear siempre queda `pendiente`; un punto `resuelto` nunca puede volver a `pendiente` (ni por `staff`), y un usuario normal solo puede cambiarlo a `resuelto` o `descartado` (nunca `confirmado` a mano).

15. **¿Por qué `SECRET_KEY`, credenciales de MySQL y `ALLOWED_HOSTS` van en `.env`?**
    Para no subir secretos ni configuraciones locales al repositorio Git (`.env` está en `.gitignore`). En [settings.py](file:///C:/proyecto-ruta-segura/backend/config/settings.py#L22-L42), `load_dotenv(..., override=True)` carga `backend/.env` y lanza `ImproperlyConfigured` si falta `SECRET_KEY`.
