import { estaAutenticado, login } from "../auth.js";
import {
  limpiarErroresFormulario,
  manejarErrorApi,
  mostrarToast,
  setChromeVisible,
  setTopbar,
} from "../ui.js";

export function renderLogin() {
  if (estaAutenticado()) {
    window.location.hash = "#/puntos";
    return;
  }

  setTopbar("Iniciar sesión");
  setChromeVisible(false);

  const notice = sessionStorage.getItem("rutasegura_auth_notice");
  if (notice) sessionStorage.removeItem("rutasegura_auth_notice");

  const main = document.getElementById("app-main");
  main.innerHTML = `
    <section class="m-card">
      <h2>Bienvenido a Ruta Segura</h2>
      <p class="muted">Ingresa con tu cuenta para reportar puntos y consultar rutas.</p>
      <div id="m-login-alert" class="alert alert-error" role="alert" aria-live="polite" ${notice ? "" : "hidden"}>${notice || ""}</div>
      <form id="m-login-form" novalidate>
        <div class="form-group">
          <label for="ml-user">Usuario</label>
          <input id="ml-user" name="username" type="text" autocomplete="username" required />
          <div class="field-error" data-error-for="username"></div>
        </div>
        <div class="form-group">
          <label for="ml-pass">Contraseña</label>
          <input id="ml-pass" name="password" type="password" autocomplete="current-password" required />
          <div class="field-error" data-error-for="password"></div>
        </div>
        <button id="ml-submit" type="submit" class="btn btn-primary">Ingresar</button>
      </form>
      <div style="text-align:center;">
        <a href="#/registro" class="link-btn">Crear cuenta</a>
      </div>
    </section>
  `;

  const form = document.getElementById("m-login-form");
  const alertEl = document.getElementById("m-login-alert");
  const btn = document.getElementById("ml-submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.hidden = true;
    limpiarErroresFormulario(form);
    btn.disabled = true;
    btn.textContent = "Ingresando...";

    try {
      await login(form.username.value.trim(), form.password.value);
      mostrarToast("Sesión iniciada");
      window.location.hash = "#/puntos";
    } catch (err) {
      manejarErrorApi(err, { alertEl, formEl: form });
    } finally {
      btn.disabled = false;
      btn.textContent = "Ingresar";
    }
  });
}
