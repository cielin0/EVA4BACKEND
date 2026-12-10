import { estaAutenticado, logout } from "./auth.js";

export function renderNavbar(activePage = "") {
  const header = document.getElementById("main-navbar");
  if (!header) return;

  const autenticado = estaAutenticado();
  const links = [
    { href: "index.html", label: "Inicio", id: "inicio", publico: true },
    { href: "puntos-riesgo.html", label: "Puntos de riesgo", id: "puntos", publico: true },
    { href: "rutas.html", label: "Rutas", id: "rutas", publico: true },
    { href: "mapa.html", label: "Mapa", id: "mapa", publico: true },
    { href: "recorridos.html", label: "Recorridos", id: "recorridos", publico: false },
    { href: "perfil.html", label: "Mi perfil", id: "perfil", publico: false },
    { href: "admin.html", label: "Administración", id: "admin", publico: false },
  ];

  const visibleLinks = links.filter((link) => link.publico || autenticado);

  header.innerHTML = `
    <div class="nav-container">
      <a class="nav-brand" href="index.html">RutaSegura</a>
      <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="nav-menu" aria-label="Abrir menú">
        ☰
      </button>
      <nav id="nav-menu" class="nav-links" aria-label="Navegación principal">
        ${visibleLinks
          .map(
            (l) =>
              `<a href="${l.href}" class="${l.id === activePage ? "active" : ""}">${l.label}</a>`
          )
          .join("")}
        ${
          autenticado
            ? `<button type="button" id="btn-logout" class="btn-nav-logout">Cerrar sesión</button>`
            : `<a href="login.html" class="${activePage === "login" ? "active" : ""} btn-nav-login">Iniciar sesión</a>`
        }
      </nav>
    </div>
  `;

  const toggleBtn = header.querySelector(".nav-toggle");
  const navMenu = header.querySelector("#nav-menu");
  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener("click", () => {
      const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
      toggleBtn.setAttribute("aria-expanded", String(!expanded));
      navMenu.classList.toggle("open");
    });
  }

  const logoutBtn = header.querySelector("#btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => logout(true));
  }
}

export function mostrarAlerta(containerId, mensaje, tipo = "error") {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.textContent = mensaje;
  el.className = `alert alert-${tipo}`;
  el.hidden = false;
}

export function ocultarAlerta(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.textContent = "";
  el.hidden = true;
}

export function setCargando(buttonEl, cargando, textoNormal, textoCargando = "Cargando...") {
  if (!buttonEl) return;
  buttonEl.disabled = cargando;
  buttonEl.textContent = cargando ? textoCargando : textoNormal;
}

export function limpiarErroresFormulario(formEl) {
  if (!formEl) return;
  formEl.querySelectorAll(".field-error").forEach((el) => {
    el.textContent = "";
  });
  formEl.querySelectorAll("[aria-invalid='true']").forEach((input) => {
    input.removeAttribute("aria-invalid");
  });
}

export function mostrarErroresFormulario(formEl, data, alertContainerId = null) {
  limpiarErroresFormulario(formEl);
  if (!data || typeof data !== "object") return;

  const generales = [];
  for (const [campo, valor] of Object.entries(data)) {
    const mensaje = Array.isArray(valor) ? valor.join(" ") : String(valor);
    const errorEl = formEl.querySelector(`[data-error-for="${campo}"]`);
    const inputEl = formEl.querySelector(`[name="${campo}"]`);
    if (errorEl) {
      errorEl.textContent = mensaje;
      if (inputEl) inputEl.setAttribute("aria-invalid", "true");
    } else {
      generales.push(mensaje);
    }
  }

  if (generales.length > 0 && alertContainerId) {
    mostrarAlerta(alertContainerId, generales.join(" "), "error");
  }
}

export function manejarErrorApi(err, alertContainerId, formEl = null) {
  if (err?.isNetworkError) {
    mostrarAlerta(alertContainerId, "No se pudo conectar con el servidor", "error");
    return;
  }
  if (err?.status === 403) {
    mostrarAlerta(
      alertContainerId,
      err.message || "No tienes permisos para realizar esta acción.",
      "error"
    );
    return;
  }
  if (err?.status === 409) {
    mostrarAlerta(
      alertContainerId,
      "No se puede eliminar este registro porque tiene otros datos asociados.",
      "error"
    );
    return;
  }
  if (err?.status === 400 && formEl && err.data) {
    mostrarErroresFormulario(formEl, err.data, alertContainerId);
  }
  mostrarAlerta(alertContainerId, err?.message || "Ocurrió un error inesperado.", "error");
}

/**
 * Se usa PATCH en lugar de PUT al editar porque PATCH permite enviar únicamente
 * los campos modificados por el usuario, evitando tener que reenviar todo el
 * recurso completo o sobrescribir campos que no cambiaron.
 */
export function calcularCambios(original, actual) {
  const cambios = {};
  for (const [clave, valor] of Object.entries(actual)) {
    const prev = original?.[clave];
    const igual =
      Array.isArray(valor) && Array.isArray(prev)
        ? JSON.stringify([...valor].sort()) === JSON.stringify([...prev].sort())
        : String(valor ?? "") === String(prev ?? "");
    if (!igual) {
      cambios[clave] = valor;
    }
  }
  return cambios;
}

export function escapeHtml(texto) {
  const div = document.createElement("div");
  div.textContent = texto ?? "";
  return div.innerHTML;
}

export async function cargarTodasLasPaginas(api, endpoint, config = { auth: false }) {
  const items = [];
  let nextEndpoint = endpoint;
  while (nextEndpoint) {
    const data = await api.get(nextEndpoint, config);
    if (Array.isArray(data)) {
      items.push(...data);
      break;
    }
    if (Array.isArray(data.results)) {
      items.push(...data.results);
    }
    if (data.next) {
      const idx = data.next.indexOf("/api/");
      nextEndpoint = idx >= 0 ? data.next.slice(idx + 4) : null;
    } else {
      nextEndpoint = null;
    }
  }
  return items;
}
