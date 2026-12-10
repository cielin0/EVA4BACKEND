export function setTopbar(titulo, actionHtml = "") {
  const titleEl = document.getElementById("topbar-title");
  const actionEl = document.getElementById("topbar-action");
  if (titleEl) titleEl.textContent = titulo;
  if (actionEl) actionEl.innerHTML = actionHtml;
}

export function setActiveTab(tabId) {
  document.querySelectorAll(".bottom-nav a").forEach((a) => {
    a.classList.toggle("active", a.dataset.tab === tabId);
  });
}

export function setChromeVisible(visible) {
  const nav = document.querySelector(".bottom-nav");
  const fab = document.getElementById("fab-reportar");
  if (nav) nav.hidden = !visible;
  if (fab) fab.hidden = !visible;
}

export function mostrarToast(mensaje) {
  const toast = document.getElementById("app-toast");
  if (!toast) return;
  toast.textContent = mensaje;
  toast.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 3000);
}

export function mostrarErrorConexion(reintentarCallback, mensaje = "No se pudo conectar con el servidor") {
  const banner = document.getElementById("offline-banner");
  if (!banner) return;
  banner.innerHTML = `
    <p style="margin:0 0 0.75rem 0;">${escapeHtml(mensaje)}</p>
    <button type="button" id="btn-reintentar-api" class="btn btn-secondary">Reintentar</button>
  `;
  banner.hidden = false;
  const btn = banner.querySelector("#btn-reintentar-api");
  if (btn && reintentarCallback) {
    btn.addEventListener("click", () => {
      banner.hidden = true;
      reintentarCallback();
    });
  }
}

export function ocultarErrorConexion() {
  const banner = document.getElementById("offline-banner");
  if (banner) banner.hidden = true;
}

export function openBottomSheet(titulo, contentHtml) {
  const backdrop = document.getElementById("sheet-backdrop");
  const titleEl = document.getElementById("sheet-title");
  const bodyEl = document.getElementById("sheet-body");
  if (!backdrop || !titleEl || !bodyEl) return;
  titleEl.textContent = titulo;
  bodyEl.innerHTML = contentHtml;
  backdrop.hidden = false;
}

export function closeBottomSheet() {
  const backdrop = document.getElementById("sheet-backdrop");
  if (backdrop) backdrop.hidden = true;
}

export function mostrarCargando(container, texto = "Cargando...") {
  container.innerHTML = `
    <div class="m-card empty-state" role="status" aria-live="polite">
      <div class="spinner" aria-hidden="true"></div>
      <p class="muted" style="margin:0;">${escapeHtml(texto)}</p>
    </div>
  `;
}

export function mostrarVacio(container, icono, titulo, subtitulo = "") {
  container.innerHTML = `
    <section class="m-card empty-state">
      <div class="empty-icon" aria-hidden="true">${icono}</div>
      <h2>${escapeHtml(titulo)}</h2>
      ${subtitulo ? `<p class="muted">${escapeHtml(subtitulo)}</p>` : ""}
    </section>
  `;
}

export function limpiarErroresFormulario(formEl) {
  if (!formEl) return;
  formEl.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = "";
  });
}

export function mostrarErroresFormulario(formEl, data, alertEl = null) {
  limpiarErroresFormulario(formEl);
  if (!data || typeof data !== "object") return;
  const generales = [];
  for (const [campo, valor] of Object.entries(data)) {
    const msg = Array.isArray(valor) ? valor.join(" ") : String(valor);
    const errEl = formEl?.querySelector(`[data-error-for="${campo}"]`);
    if (errEl) {
      errEl.textContent = msg;
    } else {
      generales.push(msg);
    }
  }
  if (generales.length > 0 && alertEl) {
    alertEl.textContent = generales.join(" ");
    alertEl.className = "alert alert-error";
    alertEl.hidden = false;
  }
}

export function manejarErrorApi(err, { alertEl = null, formEl = null, retryFn = null } = {}) {
  if (err?.isNetworkError) {
    mostrarErrorConexion(retryFn, "No se pudo conectar con el servidor");
    return;
  }
  let mensaje = err?.message || "Ocurrió un error inesperado.";
  if (err?.status === 403) mensaje = "No tienes permisos para realizar esta acción.";
  if (err?.status === 404) mensaje = "No se encontró el registro solicitado.";
  if (err?.status === 409) mensaje = "No se puede eliminar porque existen datos asociados.";

  if (err?.status === 400 && formEl && err.data) {
    mostrarErroresFormulario(formEl, err.data, alertEl);
  }
  if (alertEl) {
    alertEl.textContent = mensaje;
    alertEl.className = "alert alert-error";
    alertEl.hidden = false;
  } else if (retryFn) {
    mostrarErrorConexion(retryFn, mensaje);
  } else {
    mostrarToast(mensaje);
  }
}

export function escapeHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}
