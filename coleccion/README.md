# Colección Bruno – RutaSegura

Esta carpeta contiene la colección de pruebas de la API REST **RutaSegura** en formato Bruno (`.bru`).

## Cómo importar la colección en Bruno
1. Abre la aplicación de escritorio **Bruno**.
2. Haz clic en **Open Collection** (Abrir colección).
3. Selecciona la carpeta `coleccion/RutaSegura` dentro del repositorio.

## Cómo elegir el entorno `Local`
1. En la esquina superior derecha de Bruno, abre el selector de entornos (**No Environment**).
2. Selecciona **`Local`** (definido en `environments/Local.bru`, apuntando a `http://127.0.0.1:8000/api` con las credenciales de prueba del fixture).

## Cómo ejecutar el Runner desde la interfaz
1. Asegúrate de tener el servidor Django corriendo (`python manage.py runserver 0.0.0.0:8000`) con los datos del fixture cargados (`python -X utf8 manage.py loaddata fixtures/datos.json`).
2. Haz clic en el menú **`...`** junto al nombre de la colección `RutaSegura` y selecciona **Run** (Runner).
3. Verifica que el entorno **`Local`** esté seleccionado y haz clic en **Run Collection**.
   - Las carpetas numeradas (`00_Auth` a `07_Recorridos`) se ejecutan en orden, guardan automáticamente el token JWT y las IDs creadas, y limpian los registros de prueba al final de cada carpeta.

## Cómo ejecutar desde la terminal (`bru run`)
```powershell
cd coleccion\RutaSegura
bru run -r --env Local
```
