# Arquitectura del Sistema – Ruta Segura

## Diagrama de arquitectura

```mermaid
flowchart LR
    WEB["Front Web<br/>(frontend/ - HTML, CSS, JS ES)"]
    PWA["PWA Móvil<br/>(movil/ - HTML, CSS, JS ES)"]
    BRUNO["Bruno<br/>(coleccion/RutaSegura/*.bru)"]

    API["API REST<br/>Django + Django REST Framework<br/>(backend/config + backend/seguridad)"]
    ORM["Django ORM"]
    DB[("Base de Datos<br/>MySQL (ruta_segura)")]

    WEB -- "HTTP + JSON (CORS)" --> API
    PWA -- "HTTP + JSON (CORS)" --> API
    BRUNO -- "HTTP + JSON (Pruebas)" --> API

    API --> ORM --> DB

    WEB -. "NO accede directamente" .-> DB
    PWA -. "NO accede directamente" .-> DB
```

## Por qué el Front y la PWA no acceden a la base de datos y por qué necesitan CORS

1. El navegador ejecuta el código del front web y de la PWA en el dispositivo del usuario, por lo que incluir credenciales de MySQL allí expondría la base de datos a cualquiera.
2. Toda lectura y escritura pasa por la API REST en Django, que centraliza la autenticación JWT, los permisos por dueño/staff y las validaciones de negocio.
3. Al ejecutarse dentro del navegador en un puerto distinto (`5500` o `5501`) al de la API (`8000`), el navegador aplica la política del mismo origen (*Same-Origin Policy*) y exige cabeceras **CORS** en Django.
4. Sin `CORS_ALLOWED_ORIGINS` / `CORS_ALLOWED_ORIGIN_REGEXES` configurados en `backend/config/settings.py`, el navegador bloquearía las respuestas de `fetch()`.
5. En cambio, una aplicación móvil nativa (o Bruno/curl) no corre dentro de un navegador web, por lo que no está sujeta a la política CORS del navegador.
