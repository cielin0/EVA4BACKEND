<<<<<<< HEAD
# Ruta Segura

## 1. Problema de la comunidad y solución
En los trayectos diarios hacia el colegio, la universidad o el trabajo existen tramos con poca iluminación, perros sueltos, veredas rotas, cruces peligrosos o baja circulación nocturna. Esto afecta principalmente a estudiantes, trabajadores, apoderados y adultos mayores que caminan por sectores de la ciudad sin información actualizada sobre el estado de las calles.

**Ruta Segura** permite a la comunidad reportar puntos de riesgo georreferenciados, validarlos entre vecinos y evaluar rutas según el horario (`día` o `noche`). La API REST calcula automáticamente un puntaje de seguridad (`0` a `100`) y clasifica cada ruta como **segura**, **precaución** o **no recomendada**, ayudando a elegir trayectos más confiables.

## 2. Integrante
- **Diguer Casanova** — Trabajo individual (desarrollo completo: backend, base de datos, frontend web, PWA móvil, colección Bruno y documentación).

## 3. Tecnologías y justificación
- **Backend (`backend/`)**: **Django + Django REST Framework** (desarrollo rápido, ORM sólido, serialización y permisos granulares), **MySQL** (motor relacional robusto), **djangorestframework-simplejwt** (autenticación stateless con JWT), **django-filter** (filtros por campo, búsqueda y ordenamiento), **drf-spectacular** (documentación OpenAPI/Swagger automática) y **django-cors-headers** (autorización de orígenes web/PWA).
- **Frontend Web (`frontend/`)**: **HTML, CSS y JavaScript (módulos ES sin frameworks)** con **Leaflet + OpenStreetMap** para visualizar mapas interactivos y consumir la API por HTTP.
- **App Móvil (`movil/`)**: **PWA (HTML, CSS y JavaScript con Service Worker y `manifest.webmanifest`)**. Se eligió PWA porque aprovecha el dominio de HTML/CSS/JS con el mismo stack que el frontend web, no requiere Android Studio ni emulador, y puede instalarse y probarse directamente en el navegador del teléfono.
- **Pruebas de API (`coleccion/`)**: **Bruno** (colección `.bru` versionable en Git con scripts y aserciones automáticas).

## 4. Cómo levantar todo desde cero (CMD en Windows)

### 4.1. Base de datos (MySQL)
1. Asegúrate de tener MySQL Server corriendo en el puerto `3306`.
2. Crea la base de datos y el usuario (ajusta la contraseña según tu entorno):
   ```sql
   CREATE DATABASE ruta_segura CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'ruta_user'@'localhost' IDENTIFIED BY 'tu_password';
   GRANT ALL PRIVILEGES ON ruta_segura.* TO 'ruta_user'@'localhost';
   FLUSH PRIVILEGES;
   ```

### 4.2. Backend Django
1. Consulta la IP local de tu PC en red Wi-Fi (para pruebas desde el teléfono):
   ```cmd
   ipconfig
   ```
   Anota tu dirección IPv4 (por ejemplo `192.168.1.2`).
2. Configura el entorno y las variables en `backend/.env`:
   ```cmd
   cd backend
   python -m venv venv
   venv\Scripts\activate
   pip install -r requirements.txt
   copy .env.example .env
   ```
   Edita `backend/.env` con tus credenciales de MySQL, una `SECRET_KEY` segura, tu IP local en `ALLOWED_HOSTS` (ej. `127.0.0.1,localhost,10.0.2.2,192.168.1.2`) y los orígenes en `CORS_ALLOWED_ORIGINS`.
3. Aplica migraciones, carga los datos iniciales (`-X utf8` en Windows) y levanta el servidor:
   ```cmd
   python manage.py migrate
   python -X utf8 manage.py loaddata fixtures/datos.json
   python manage.py runserver 0.0.0.0:8000
   ```
4. **Firewall de Windows (para acceso desde el teléfono)**:
   - Configura la red Wi-Fi en perfil **"Privada"**.
   - Permite **Python** en el Firewall de Windows Defender (o habilita los puertos TCP `8000`, `5500` y `5501`).

### 4.3. Frontend Web (puerto `5500`)
En otra terminal CMD desde la raíz del proyecto:
```cmd
cd frontend
python -m http.server 5500 --bind 0.0.0.0
```
Abre en el navegador: `http://127.0.0.1:5500/index.html` (o usa *Live Server* en VS Code).

### 4.4. PWA Móvil (puerto `5501`)
En otra terminal CMD desde la raíz del proyecto:
```cmd
cd movil
python -m http.server 5501 --bind 0.0.0.0
```
Abre en el teléfono (en la misma red Wi-Fi): `http://<IP_DE_TU_PC>:5501/`.

### 4.5. Colección de Bruno
Abre la carpeta `coleccion/RutaSegura` desde **Bruno**, selecciona el entorno **`Local`** y ejecuta el Runner (o usa `bru run -r --env Local`).

### 4.6. Inicio rápido en Windows (`iniciar_todo.bat` / `detener_todo.bat`)
En la raíz del repositorio dispones de dos scripts para abrir o cerrar los tres servicios en ventanas separadas:
- `iniciar_todo.bat`: verifica que MySQL esté escuchando en el puerto `3306` y levanta Backend (`8000`), Frontend Web (`5500`) y PWA Móvil (`5501`).
- `detener_todo.bat`: detiene las tres ventanas iniciadas.

## 5. Usuarios de prueba (fixture)
Todos los usuarios de prueba comparten la contraseña **`Prueba1234`**:

| Username | Rol / Tipo de usuario | Sector |
|---|---|---|
| `admin_valdivia` | Superusuario + Staff (`trabajador`) | Centro Valdivia |
| `camila_rojas` | Usuario estándar (`estudiante`) | Isla Teja |
| `matias_soto` | Usuario estándar (`trabajador`) | Las Ánimas |
| `elena_munoz` | Usuario estándar (`apoderado`) | Regional |
| `carlos_vera` | Usuario estándar (`adulto_mayor`) | Miraflores |

## 6. Estructura de carpetas y documentación
```text
proyecto-ruta-segura/
├── backend/       # API REST Django + DRF, modelos, serializers, views, fixtures y tests
├── frontend/      # Front web (HTML/CSS/JS ES + Leaflet)
├── movil/         # PWA móvil (HTML/CSS/JS ES + manifest + Service Worker)
├── coleccion/     # Colección Bruno (.bru) con aserciones automatizadas
├── docs/          # Documentación técnica y diagramas Mermaid
├── .gitignore
└── README.md
```

Documentación detallada en `docs/`:
- [Arquitectura del sistema](docs/arquitectura.md)
- [Modelo de datos y políticas on_delete](docs/modelo-datos.md)
- [Referencia de la API y reglas de negocio](docs/api.md)
- [Preguntas de defensa](docs/preguntas-defensa.md)

## 7. Reglas de negocio implementadas
- **Asignación de autoría en el servidor**: `reportado_por`, `creada_por` y `perfil` son `read_only` y se asignan desde `request.user.perfil`.
- **Permisos**: solo el dueño (o superusuario) puede editar/eliminar sus propios reportes, validaciones, rutas y recorridos (`403` si no es dueño); solo `staff` gestiona sectores y tipos de riesgo.
- **Integridad referencial (`409`)**: eliminar un `Sector`, `TipoRiesgo` o `Perfil` con registros protegidos por `PROTECT` responde `409 Conflict`.
- **Ciclo de estado de `PuntoRiesgo`**: al crear siempre inicia `pendiente`; un usuario normal solo puede cambiarlo a `resuelto` o `descartado`; un punto `resuelto` no vuelve a `pendiente`.
- **Validaciones comunitarias**: nadie valida su propio punto ni vota dos veces el mismo punto (`UniqueConstraint`); con **3 o más validaciones positivas** (`confirma=True`), un punto `pendiente` pasa automáticamente a `confirmado`.
- **Seguridad de rutas (`GET /api/rutas/{id}/seguridad/?horario=dia|noche`)**: `100 - sum(4 * nivel_gravedad)` (mínimo `0`) sobre puntos `confirmado` del horario consultado o `todo_el_dia` (`>=80` segura, `50–79` precaución, `<50` no recomendada).
- **Recorridos**: no se pueden crear sobre rutas inactivas; `fecha_fin` debe ser posterior a `fecha_inicio`; `calificacion_seguridad` (1–5) solo se acepta cuando el estado es `finalizado`.

## 8. Cómo ejecutar las pruebas
- **Tests unitarios y de integración de Django**:
  ```cmd
  cd backend
  venv\Scripts\activate
  python manage.py test
  ```
- **Colección completa de Bruno (44 peticiones con aserciones)**:
  ```cmd
  cd coleccion\RutaSegura
  bru run -r --env Local
  ```
=======
# EVA4BACKEND
>>>>>>> 9293450efc9f7fc4cbed8bd9515bf8b6eb4cabe3
