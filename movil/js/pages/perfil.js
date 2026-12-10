import { api } from "../api.js";
import { logout, obtenerMiPerfil } from "../auth.js";
import {
  closeBottomSheet,
  escapeHtml,
  limpiarErroresFormulario,
  manejarErrorApi,
  mostrarCargando,
  mostrarToast,
  openBottomSheet,
  setActiveTab,
  setTopbar,
} from "../ui.js";

export async function renderPerfil() {
  setTopbar("Mi perfil");
  setActiveTab("perfil");
  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando perfil...");

  let perfil = null;
  let sectores = [];
  let misReportesCount = 0;
  let misRecorridosCount = 0;
  try {
    const [p, secRes, ptsRes, recRes] = await Promise.all([
      obtenerMiPerfil(),
      api.get("/sectores/?activo=true", { auth: false }),
      api.get("/puntos-riesgo/", { auth: false }),
      api.get("/recorridos/"),
    ]);
    perfil = p;
    sectores = secRes.results ?? secRes;
    const puntos = ptsRes.results ?? ptsRes;
    const recorridos = recRes.results ?? recRes;
    misReportesCount = puntos.filter((pt) => pt.reportado_por === perfil.id).length;
    misRecorridosCount = recorridos.filter((rc) => rc.perfil === perfil.id).length;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: renderPerfil });
    return;
  }

  const sectorActual = sectores.find((s) => s.id === perfil.sector);

  main.innerHTML = `
    <section class="m-card">
      <h2>${escapeHtml(perfil.nombre_completo)}</h2>
      <p class="muted" style="margin:0.25rem 0;">@${escapeHtml(perfil.user_username)}</p>

      <div class="stats-row">
        <div class="stat-box">
          <strong>${misReportesCount}</strong>
          <span class="muted">Mis reportes</span>
        </div>
        <div class="stat-box">
          <strong>${misRecorridosCount}</strong>
          <span class="muted">Mis recorridos</span>
        </div>
      </div>

      <p style="margin:0.75rem 0 0.25rem;"><strong>Correo:</strong> ${escapeHtml(perfil.user_email || "Sin correo")}</p>
      <p style="margin:0.25rem 0;"><strong>Teléfono:</strong> ${escapeHtml(perfil.telefono || "No registrado")}</p>
      <p style="margin:0.25rem 0;"><strong>Tipo de usuario:</strong> ${escapeHtml(perfil.tipo_usuario)}</p>
      <p style="margin:0.25rem 0;"><strong>Sector:</strong> ${escapeHtml(sectorActual ? `${sectorActual.nombre} (${sectorActual.comuna})` : String(perfil.sector))}</p>

      <div style="display:grid; gap:0.75rem; margin-top:1.25rem;">
        <button id="btn-editar-perfil" type="button" class="btn btn-primary">Editar perfil</button>
        <button id="btn-cerrar-sesion" type="button" class="btn btn-danger">Cerrar sesión</button>
      </div>
    </section>
  `;

  document.getElementById("btn-cerrar-sesion").addEventListener("click", () => {
    logout();
    mostrarToast("Sesión cerrada");
  });

  document.getElementById("btn-editar-perfil").addEventListener("click", () => {
    openBottomSheet(
      "Editar perfil",
      `
      <div id="mp-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="mp-form" novalidate>
        <div class="form-group">
          <label for="mp-nombre">Nombre completo</label>
          <input id="mp-nombre" name="nombre_completo" type="text" value="${escapeHtml(perfil.nombre_completo)}" required />
          <div class="field-error" data-error-for="nombre_completo"></div>
        </div>
        <div class="form-group">
          <label for="mp-tel">Teléfono</label>
          <input id="mp-tel" name="telefono" type="tel" value="${escapeHtml(perfil.telefono || "")}" />
          <div class="field-error" data-error-for="telefono"></div>
        </div>
        <div class="form-group">
          <label for="mp-tipo">Tipo de usuario</label>
          <select id="mp-tipo" name="tipo_usuario" required>
            <option value="estudiante" ${perfil.tipo_usuario === "estudiante" ? "selected" : ""}>Estudiante</option>
            <option value="trabajador" ${perfil.tipo_usuario === "trabajador" ? "selected" : ""}>Trabajador</option>
            <option value="apoderado" ${perfil.tipo_usuario === "apoderado" ? "selected" : ""}>Apoderado</option>
            <option value="adulto_mayor" ${perfil.tipo_usuario === "adulto_mayor" ? "selected" : ""}>Adulto Mayor</option>
          </select>
          <div class="field-error" data-error-for="tipo_usuario"></div>
        </div>
        <div class="form-group">
          <label for="mp-sector">Sector</label>
          <select id="mp-sector" name="sector" required>
            ${sectores
              .map(
                (s) =>
                  `<option value="${s.id}" ${s.id === perfil.sector ? "selected" : ""}>${escapeHtml(s.nombre)} (${escapeHtml(s.comuna)})</option>`
              )
              .join("")}
          </select>
          <div class="field-error" data-error-for="sector"></div>
        </div>
        <button id="mp-submit" type="submit" class="btn btn-primary">Guardar cambios</button>
      </form>
      `
    );

    const form = document.getElementById("mp-form");
    const alertEl = document.getElementById("mp-alert");
    const btn = document.getElementById("mp-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      alertEl.hidden = true;
      limpiarErroresFormulario(form);

      // PATCH envía únicamente los campos modificados (nombre_completo, telefono, tipo_usuario, sector).
      const payload = {};
      const nombre = form.nombre_completo.value.trim();
      const tel = form.telefono.value.trim();
      const tipo = form.tipo_usuario.value;
      const sector = Number(form.sector.value);

      if (nombre !== perfil.nombre_completo) payload.nombre_completo = nombre;
      if (tel !== (perfil.telefono || "")) payload.telefono = tel;
      if (tipo !== perfil.tipo_usuario) payload.tipo_usuario = tipo;
      if (sector !== perfil.sector) payload.sector = sector;

      if (Object.keys(payload).length === 0) {
        closeBottomSheet();
        return;
      }

      btn.disabled = true;
      btn.textContent = "Guardando...";
      try {
        await api.patch(`/perfiles/${perfil.id}/`, payload);
        closeBottomSheet();
        mostrarToast("Perfil actualizado");
        renderPerfil();
      } catch (err) {
        manejarErrorApi(err, { alertEl, formEl: form });
      } finally {
        btn.disabled = false;
        btn.textContent = "Guardar cambios";
      }
    });
  });
}
