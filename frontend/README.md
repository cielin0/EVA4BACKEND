# Frontend Web – RutaSegura

Interfaz web en HTML, CSS y JavaScript (módulos ES, sin frameworks) que consume la API REST de Django por HTTP.

## Requisitos
- Backend Django ejecutándose en `http://127.0.0.1:8000` (`python manage.py runserver 0.0.0.0:8000`).
- La URL de la API se configura únicamente en `js/config.js` (`API_URL = "http://127.0.0.1:8000/api"`).

## Cómo abrirlo con Live Server
1. Abre la carpeta `frontend/` (o la raíz del proyecto) en **VS Code**.
2. Instala la extensión **Live Server** (Ritwick Dey) si no la tienes.
3. Haz clic derecho sobre `frontend/index.html` y selecciona **Open with Live Server**.
4. Se abrirá en `http://127.0.0.1:5500/index.html` (origen ya autorizado en `CORS_ALLOWED_ORIGINS` del backend).

## Pantallas incluidas
- `index.html`: inicio con resumen en vivo desde la API.
- `login.html`: inicio de sesión JWT y registro de cuenta.
- `puntos-riesgo.html`: listado paginado, filtros, búsqueda, reporte con geolocalización y validaciones.
- `rutas.html`: gestión de rutas, asociación de puntos de riesgo y cálculo de seguridad (`dia`/`noche`).
- `mapa.html`: mapa interactivo Leaflet + OpenStreetMap con marcadores por estado, filtros, clic para reportar y evaluación de rutas.
- `recorridos.html`: iniciar, finalizar (con calificación) y cancelar recorridos propios.
- `perfil.html`: edición de perfil propio y directorio de solo lectura.
- `admin.html`: administración de sectores y tipos de riesgo (solo usuarios `staff`).
