import { api } from "../api.js";
import { login, registrar } from "../auth.js";
import {
  escapeHtml,
  limpiarErroresFormulario,
  manejarErrorApi,
  mostrarCargando,
  mostrarToast,
  setChromeVisible,
  setTopbar,
} from "../ui.js";

export async function renderRegistro() {
  setTopbar("Crear cuenta");
  setChromeVisible(false);
  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando sectores...");

  let sectores = [];
  try {
    const res = await api.get("/sectores/?activo=true", { auth: false });
    sectores = res.results ?? res;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: renderRegistro });
    return;
  }

  main.innerHTML = `
    <section class="m-card">
      <h2>Registro de usuario</h2>
      <div id="m-reg-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="m-reg-form" novalidate>
        <div class="form-group">
          <label for="mr-user">Usuario</label>
          <input id="mr-user" name="username" type="text" autocomplete="username" required />
          <div class="field-error" data-error-for="username"></div>
        </div>
        <div class="form-group">
          <label for="mr-pass">Contraseña (mínimo 8 caracteres)</label>
          <input id="mr-pass" name="password" type="password" autocomplete="new-password" required />
          <div class="field-error" data-error-for="password"></div>
        </div>
        <div class="form-group">
          <label for="mr-email">Correo electrónico (opcional)</label>
          <input id="mr-email" name="email" type="email" autocomplete="email" />
          <div class="field-error" data-error-for="email"></div>
        </div>
        <div class="form-group">
          <label for="mr-nombre">Nombre completo</label>
          <input id="mr-nombre" name="nombre_completo" type="text" required />
          <div class="field-error" data-error-for="nombre_completo"></div>
        </div>
        <div class="form-group">
          <label for="mr-tel">Teléfono</label>
          <input id="mr-tel" name="telefono" type="tel" placeholder="+56912345678" />
          <div class="field-error" data-error-for="telefono"></div>
        </div>
        <div class="form-group">
          <label for="mr-tipo">Tipo de usuario</label>
          <select id="mr-tipo" name="tipo_usuario" required>
            <option value="">Selecciona una opción...</option>
            <option value="estudiante">Estudiante</option>
            <option value="trabajador">Trabajador</option>
            <option value="apoderado">Apoderado</option>
            <option value="adulto_mayor">Adulto Mayor</option>
          </select>
          <div class="field-error" data-error-for="tipo_usuario"></div>
        </div>
        <div class="form-group">
          <label for="mr-sector">Sector</label>
          <select id="mr-sector" name="sector" required>
            <option value="">Selecciona un sector...</option>
            ${sectores
              .map((s) => `<option value="${s.id}">${escapeHtml(s.nombre)} (${escapeHtml(s.comuna)})</option>`)
              .join("")}
          </select>
          <div class="field-error" data-error-for="sector"></div>
        </div>
        <button id="mr-submit" type="submit" class="btn btn-primary">Registrarme</button>
      </form>
      <div style="text-align:center;">
        <a href="#/login" class="link-btn">Ya tengo cuenta, iniciar sesión</a>
      </div>
    </section>
  `;

  const form = document.getElementById("m-reg-form");
  const alertEl = document.getElementById("m-reg-alert");
  const btn = document.getElementById("mr-submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.hidden = true;
    limpiarErroresFormulario(form);

    const username = form.username.value.trim();
    const password = form.password.value;
    const payload = {
      username,
      password,
      email: form.email.value.trim(),
      nombre_completo: form.nombre_completo.value.trim(),
      telefono: form.telefono.value.trim(),
      tipo_usuario: form.tipo_usuario.value,
      sector: form.sector.value ? Number(form.sector.value) : "",
    };

    btn.disabled = true;
    btn.textContent = "Creando cuenta...";
    try {
      await registrar(payload);
      await login(username, password);
      mostrarToast("Cuenta creada e inicio de sesión exitoso");
      window.location.hash = "#/puntos";
    } catch (err) {
      manejarErrorApi(err, { alertEl, formEl: form });
    } finally {
      btn.disabled = false;
      btn.textContent = "Registrarme";
    }
  });
}
