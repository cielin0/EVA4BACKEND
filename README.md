# proyecto-ruta-segura

Proyecto Django con Django REST Framework para gestionar rutas seguras. Incluye una API completa que permite:

- **Gestión de sectores** (nombre, comuna, descripción, coordenadas del centro).
- **Perfiles de usuarios** con diferentes tipos (estudiante, trabajador, apoderado, adulto mayor).
- **Tipos y puntos de riesgo** con validaciones de latitud/longitud y estados.
- **Rutas y recorridos** con cálculo de puntuación de seguridad (endpoint `/api/rutas/{id}/seguridad/`).
- **Validaciones** de riesgos por usuarios (evita validar su propio reporte, duplicados, etc.).
- **Autenticación JWT** (registro, obtención y refresco de tokens).
- **Documentación automática** con **drf‑spectacular** (`/api/schema/` y `/api/docs/`).

## Estructura del proyecto
```
proyecto-ruta-segura/
├── backend/
│   ├── config/                # settings del proyecto Django
│   ├── seguridad/             # app con los 7 modelos, serializers, viewsets, permisos y services
│   ├── manage.py
│   ├── requirements.txt
│   └── .env (no versionado)
├── frontend/   # (por definir)
├── movil/      # (por definir)
├── coleccion/  # (por definir)
├── docs/       # documentación adicional
├── .gitignore
└── README.md   # este archivo
```

## Cómo levantar el backend
1. **Crear entorno virtual**
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   ```
2. **Instalar dependencias**
   ```powershell
   pip install -r requirements.txt
   ```
3. **Configurar variables de entorno**
   ```powershell
   copy .env.example .env   # editar con tus credenciales de MySQL
   ```
4. **Aplicar migraciones**
   ```powershell
   python manage.py migrate
   ```
5. **Crear super‑usuario** (para gestionar sectores y tipos de riesgo)
   ```powershell
   python manage.py createsuperuser
   ```
6. **Ejecutar el servidor**
   ```powershell
   python manage.py runserver 0.0.0.0:8000
   ```

La API quedará disponible en `http://localhost:8000/api/`.

---
*Este repositorio incluye solo el backend; los directorios `frontend`, `movil`, `coleccion` están reservados para futuras extensiones.*