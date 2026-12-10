# App Móvil PWA – Ruta Segura

Aplicación web progresiva (PWA) *mobile-first* en HTML, CSS y JavaScript (módulos ES, sin frameworks) que consume la API REST de Django.

## Cómo servirla en red local
1. En una terminal, levanta el backend Django escuchando en todas las interfaces:
   ```cmd
   cd backend
   python manage.py runserver 0.0.0.0:8000
   ```
2. En otra terminal, sirve la carpeta `movil/` en el puerto `5501`:
   ```cmd
   cd movil
   python -m http.server 5501 --bind 0.0.0.0
   ```

## Cómo abrirla en el teléfono
1. Conecta el teléfono a la misma red Wi-Fi que tu PC (red en modo **Privada** en Windows, permitiendo **Python** en el Firewall).
2. Abre Chrome en el teléfono e ingresa a `http://<IP_DE_TU_PC>:5501/` (por ejemplo, `http://192.168.1.2:5501/`).
3. La URL de la API se calcula automáticamente en `js/config.js` usando `window.location.hostname`.

## Cómo añadirla a la pantalla de inicio
1. Abre la app en **Chrome** (Android) o **Safari** (iOS).
2. Toca el menú **`⋮`** (Chrome) o **Compartir** (Safari) y elige **Agregar a la pantalla principal** / **Instalar aplicación**.
3. Se abrirá en modo `standalone` con el icono y colores definidos en `manifest.webmanifest`.

## Aviso sobre GPS en HTTP y truco de Chrome para la demo
- **GPS sobre HTTP**: los navegadores bloquean `navigator.geolocation` en orígenes `http://` que no sean `localhost` (`window.isSecureContext === false`). En ese caso la app muestra un aviso claro y permite fijar la ubicación tocando el mini mapa o escribiendo las coordenadas a mano.
- **Truco del flag de Chrome (Android/PC)**: si deseas habilitar GPS y Service Worker sobre HTTP en red local para una demo:
  1. Abre `chrome://flags/#unsafely-treat-insecure-origin-as-secure` en Chrome.
  2. Activa (**Enabled**) el flag y agrega tu origen local, por ejemplo `http://192.168.1.2:5501`.
  3. Reinicia Chrome con el botón **Relaunch**.
