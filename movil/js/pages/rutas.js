import { api } from "../api.js";
import { obtenerMiPerfil } from "../auth.js";
import {
  closeBottomSheet,
  escapeHtml,
  limpiarErroresFormulario,
  manejarErrorApi,
  mostrarCargando,
  mostrarToast,
  mostrarVacio,
  openBottomSheet,
  setActiveTab,
  setTopbar,
} from "../ui.js";

let sectorFiltro = "";
let soloActivas = true;
let sectoresCache = [];

function formatDistancia(metros) {
  if (metros >= 1000) {
    return `${(metros / 1000).toFixed(2)} km`;
  }
  return `${metros} m`;
}

function labelClasificacion(c) {
  if (c === "segura") return "Segura";
  if (c === "precaucion") return "Precaución";
  return "No recomendada";
}

function colorClasificacion(c) {
  if (c === "segura") return "#16a34a";
  if (c === "precaucion") return "#f59e0b";
  return "#dc2626";
}

async function cargarSectores() {
  if (sectoresCache.length === 0) {
    const res = await api.get("/sectores/?activo=true", { auth: false });
    sectoresCache = res.results ?? res;
  }
}

export async function renderRutas(rutaId = null) {
  if (rutaId) {
    return renderDetalleRuta(rutaId);
  }

  setTopbar(
    "Rutas seguras",
    `<a href="#/rutas/nueva" class="topbar-action">Nueva</a>`
  );
  setActiveTab("rutas");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando rutas...");

  let rutas = [];
  try {
    await cargarSectores();
    const params = new URLSearchParams();
    if (sectorFiltro) params.set("sector", sectorFiltro);
    if (soloActivas) params.set("activa", "true");
    const qs = params.toString();
    const res = await api.get(qs ? `/rutas/?${qs}` : "/rutas/", { auth: false });
    rutas = res.results ?? res;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: () => renderRutas() });
    return;
  }

  main.innerHTML = `
    <div class="chips-row" aria-label="Filtrar por estado activo">
      <button type="button" class="chip ${soloActivas ? "active" : ""}" id="chip-activas">Solo activas</button>
      <button type="button" class="chip ${!soloActivas ? "active" : ""}" id="chip-todas">Todas</button>
    </div>

    <div class="chips-row" aria-label="Filtrar por sector">
      <button type="button" class="chip ${sectorFiltro === "" ? "active" : ""}" data-sector="">Todos los sectores</button>
      ${sectoresCache
        .map(
          (s) =>
            `<button type="button" class="chip ${String(sectorFiltro) === String(s.id) ? "active" : ""}" data-sector="${s.id}">${escapeHtml(s.nombre)}</button>`
        )
        .join("")}
    </div>

    <div id="rutas-contenedor"></div>
  `;

  document.getElementById("chip-activas").addEventListener("click", () => {
    soloActivas = true;
    renderRutas();
  });
  document.getElementById("chip-todas").addEventListener("click", () => {
    soloActivas = false;
    renderRutas();
  });
  main.querySelectorAll("[data-sector]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sectorFiltro = btn.dataset.sector;
      renderRutas();
    });
  });

  const cont = document.getElementById("rutas-contenedor");
  if (rutas.length === 0) {
    mostrarVacio(cont, "🛣️", "Sin rutas", "No hay rutas para los filtros seleccionados.");
    return;
  }

  cont.innerHTML = rutas
    .map(
      (r) => `
      <article class="m-card" style="cursor:pointer;" data-ruta-id="${r.id}">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
          <h3 style="margin:0; font-size:1.05rem;">${escapeHtml(r.nombre)}</h3>
          <span class="badge ${r.activa ? "badge-segura" : "badge-descartado"}">${r.activa ? "Activa" : "Inactiva"}</span>
        </div>
        <p class="muted" style="margin:0.45rem 0 0.25rem;">
          ${escapeHtml(r.origen)} → ${escapeHtml(r.destino)}
        </p>
        <p class="muted" style="margin:0; font-size:0.875rem;">
          ${formatDistancia(r.distancia_metros)} · ${r.duracion_min} min · ${escapeHtml(r.sector_nombre)}
        </p>
      </article>
    `
    )
    .join("");

  cont.querySelectorAll("[data-ruta-id]").forEach((card) => {
    card.addEventListener("click", () => {
      window.location.hash = `#/rutas/${card.dataset.rutaId}`;
    });
  });
}

async function renderDetalleRuta(id) {
  setTopbar("Detalle de ruta", `<a href="#/rutas" class="topbar-action">Volver</a>`);
  setActiveTab("rutas");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando ruta...");

  let ruta = null;
  let miPerfil = null;
  let horarioActual = "noche";

  try {
    await cargarSectores();
    const [r, perfil] = await Promise.all([
      api.get(`/rutas/${id}/`, { auth: false }),
      obtenerMiPerfil().catch(() => null),
    ]);
    ruta = r;
    miPerfil = perfil;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: () => renderDetalleRuta(id) });
    return;
  }

  const esDueno = miPerfil && ruta.creada_por === miPerfil.id;

  main.innerHTML = `
    <article class="m-card">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
        <h2 style="margin:0;">${escapeHtml(ruta.nombre)}</h2>
        <span class="badge ${ruta.activa ? "badge-segura" : "badge-descartado"}">${ruta.activa ? "Activa" : "Inactiva"}</span>
      </div>
      ${ruta.descripcion ? `<p style="margin:0.65rem 0;">${escapeHtml(ruta.descripcion)}</p>` : ""}
      <p class="muted" style="margin:0.25rem 0;"><strong>Origen:</strong> ${escapeHtml(ruta.origen)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Destino:</strong> ${escapeHtml(ruta.destino)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Distancia / Duración:</strong> ${formatDistancia(ruta.distancia_metros)} · ${ruta.duracion_min} min</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Sector:</strong> ${escapeHtml(ruta.sector_nombre)} · Creada por: ${escapeHtml(ruta.creada_por_nombre)}</p>
    </article>

    <section class="m-card">
      <h3>Evaluación de seguridad</h3>
      <div class="btn-row" role="group" aria-label="Horario de evaluación">
        <button id="seg-dia" type="button" class="btn btn-secondary">Día</button>
        <button id="seg-noche" type="button" class="btn btn-primary">Noche</button>
      </div>
      <div id="seg-resultado" style="margin-top:0.75rem;"></div>
    </section>

    ${
      esDueno
        ? `
      <section class="m-card">
        <h3>Gestionar mi ruta</h3>
        <div class="btn-row">
          <button id="btn-editar-ruta" type="button" class="btn btn-secondary">Editar</button>
          <button id="btn-eliminar-ruta" type="button" class="btn btn-danger">Eliminar</button>
        </div>
      </section>`
        : ""
    }
  `;

  async function evaluarSeguridad(horario) {
    horarioActual = horario;
    const btnDia = document.getElementById("seg-dia");
    const btnNoche = document.getElementById("seg-noche");
    btnDia.className = `btn ${horario === "dia" ? "btn-primary" : "btn-secondary"}`;
    btnNoche.className = `btn ${horario === "noche" ? "btn-primary" : "btn-secondary"}`;

    const resEl = document.getElementById("seg-resultado");
    mostrarCargando(resEl, "Calculando puntaje...");

    try {
      const data = await api.get(`/rutas/${id}/seguridad/?horario=${horario}`, { auth: false });
      const color = colorClasificacion(data.clasificacion);
      const puntosHtml = data.puntos.length
        ? `<ul style="padding-left:1.2rem; margin:0.5rem 0 0;">${data.puntos
            .map(
              (pt) =>
                `<li style="margin-bottom:0.35rem;"><strong>${escapeHtml(pt.titulo)}</strong> — ${escapeHtml(pt.tipo)} (gravedad ${pt.nivel_gravedad}/5)</li>`
            )
            .join("")}</ul>`
        : `<p class="muted" style="margin:0.5rem 0 0;">Sin puntos de riesgo confirmados aplicables en este horario.</p>`;

      resEl.innerHTML = `
        <div class="score-box">
          <div class="score-value" style="color:${color};">${data.puntaje}/100</div>
          <div style="margin-top:0.35rem;">
            <span class="badge badge-${escapeHtml(data.clasificacion)}">${labelClasificacion(data.clasificacion)}</span>
          </div>
          <div class="score-bar-track" aria-label="Puntaje ${data.puntaje} de 100">
            <div class="score-bar-fill" style="width:${data.puntaje}%; background-color:${color};"></div>
          </div>
        </div>
        <p style="margin:0.5rem 0 0.25rem;"><strong>Puntos aplicados (${data.cantidad_puntos_aplicados}):</strong></p>
        ${puntosHtml}
      `;
    } catch (err) {
      resEl.innerHTML = "";
      manejarErrorApi(err, { retryFn: () => evaluarSeguridad(horarioActual) });
    }
  }

  document.getElementById("seg-dia").addEventListener("click", () => evaluarSeguridad("dia"));
  document.getElementById("seg-noche").addEventListener("click", () => evaluarSeguridad("noche"));
  evaluarSeguridad("noche");

  if (esDueno) {
    document.getElementById("btn-editar-ruta").addEventListener("click", () => {
      openBottomSheet(
        "Editar ruta",
        `
        <div id="er-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
        <form id="er-form" novalidate>
          <div class="form-group">
            <label for="er-nombre">Nombre</label>
            <input id="er-nombre" name="nombre" type="text" value="${escapeHtml(ruta.nombre)}" required />
            <div class="field-error" data-error-for="nombre"></div>
          </div>
          <div class="form-group">
            <label for="er-desc">Descripción</label>
            <textarea id="er-desc" name="descripcion" rows="2">${escapeHtml(ruta.descripcion || "")}</textarea>
          </div>
          <div class="form-group">
            <label for="er-dist">Distancia (metros)</label>
            <input id="er-dist" name="distancia_metros" type="number" min="1" value="${ruta.distancia_metros}" required />
            <div class="field-error" data-error-for="distancia_metros"></div>
          </div>
          <div class="form-group">
            <label for="er-dur">Duración (minutos)</label>
            <input id="er-dur" name="duracion_min" type="number" min="1" value="${ruta.duracion_min}" required />
            <div class="field-error" data-error-for="duracion_min"></div>
          </div>
          <div class="form-group">
            <label><input id="er-activa" name="activa" type="checkbox" ${ruta.activa ? "checked" : ""} style="width:auto; min-height:auto;" /> Ruta activa</label>
          </div>
          <button id="er-submit" type="submit" class="btn btn-primary">Guardar cambios</button>
        </form>
        `
      );

      const erForm = document.getElementById("er-form");
      const erAlert = document.getElementById("er-alert");
      const erBtn = document.getElementById("er-submit");

      erForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        erAlert.hidden = true;
        limpiarErroresFormulario(erForm);

        const payload = {};
        if (erForm.nombre.value.trim() !== ruta.nombre) payload.nombre = erForm.nombre.value.trim();
        if (erForm.descripcion.value.trim() !== (ruta.descripcion || "")) payload.descripcion = erForm.descripcion.value.trim();
        if (Number(erForm.distancia_metros.value) !== ruta.distancia_metros) payload.distancia_metros = Number(erForm.distancia_metros.value);
        if (Number(erForm.duracion_min.value) !== ruta.duracion_min) payload.duracion_min = Number(erForm.duracion_min.value);
        if (erForm.activa.checked !== ruta.activa) payload.activa = erForm.activa.checked;

        if (Object.keys(payload).length === 0) {
          closeBottomSheet();
          return;
        }

        erBtn.disabled = true;
        erBtn.textContent = "Guardando...";
        try {
          await api.patch(`/rutas/${ruta.id}/`, payload);
          closeBottomSheet();
          mostrarToast("Ruta actualizada");
          renderDetalleRuta(ruta.id);
        } catch (err) {
          manejarErrorApi(err, { alertEl: erAlert, formEl: erForm });
        } finally {
          erBtn.disabled = false;
          erBtn.textContent = "Guardar cambios";
        }
      });
    });

    document.getElementById("btn-eliminar-ruta").addEventListener("click", () => {
      openBottomSheet(
        "Confirmar eliminación",
        `
        <p>¿Seguro que deseas eliminar la ruta <strong>${escapeHtml(ruta.nombre)}</strong>?</p>
        <div id="dr-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
        <div class="btn-row" style="margin-top:1rem;">
          <button id="dr-cancel" type="button" class="btn btn-secondary">Cancelar</button>
          <button id="dr-confirm" type="button" class="btn btn-danger">Sí, eliminar</button>
        </div>
        `
      );
      document.getElementById("dr-cancel").addEventListener("click", closeBottomSheet);
      document.getElementById("dr-confirm").addEventListener("click", async () => {
        try {
          await api.delete(`/rutas/${ruta.id}/`);
          closeBottomSheet();
          mostrarToast("Ruta eliminada");
          window.location.hash = "#/rutas";
        } catch (err) {
          manejarErrorApi(err, { alertEl: document.getElementById("dr-alert") });
        }
      });
    });
  }
}

export async function renderNuevaRuta() {
  setTopbar("Nueva ruta", `<a href="#/rutas" class="topbar-action">Cancelar</a>`);
  setActiveTab("rutas");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando formulario...");

  let puntos = [];
  try {
    await cargarSectores();
    const ptsRes = await api.get("/puntos-riesgo/", { auth: false });
    puntos = ptsRes.results ?? ptsRes;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: renderNuevaRuta });
    return;
  }

  main.innerHTML = `
    <section class="m-card">
      <h2>Crear ruta</h2>
      <div id="nr-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="nr-form" novalidate>
        <div class="form-group">
          <label for="nr-nombre">Nombre</label>
          <input id="nr-nombre" name="nombre" type="text" required />
          <div class="field-error" data-error-for="nombre"></div>
        </div>
        <div class="form-group">
          <label for="nr-desc">Descripción</label>
          <textarea id="nr-desc" name="descripcion" rows="2"></textarea>
        </div>
        <div class="form-group">
          <label for="nr-origen">Origen</label>
          <input id="nr-origen" name="origen" type="text" required />
          <div class="field-error" data-error-for="origen"></div>
        </div>
        <div class="form-group">
          <label for="nr-destino">Destino</label>
          <input id="nr-destino" name="destino" type="text" required />
          <div class="field-error" data-error-for="destino"></div>
        </div>
        <div class="form-group">
          <label for="nr-dist">Distancia (metros)</label>
          <input id="nr-dist" name="distancia_metros" type="number" inputmode="numeric" min="1" required />
          <div class="field-error" data-error-for="distancia_metros"></div>
        </div>
        <div class="form-group">
          <label for="nr-dur">Duración (minutos)</label>
          <input id="nr-dur" name="duracion_min" type="number" inputmode="numeric" min="1" required />
          <div class="field-error" data-error-for="duracion_min"></div>
        </div>
        <div class="form-group">
          <label for="nr-sector">Sector</label>
          <select id="nr-sector" name="sector" required>
            ${sectoresCache
              .map((s) => `<option value="${s.id}">${escapeHtml(s.nombre)} (${escapeHtml(s.comuna)})</option>`)
              .join("")}
          </select>
          <div class="field-error" data-error-for="sector"></div>
        </div>
        <div class="form-group">
          <label>Puntos de riesgo asociados</label>
          <div class="check-list">
            ${puntos
              .map(
                (p) => `
              <label class="check-item">
                <input type="checkbox" name="puntos_riesgo" value="${p.id}" />
                <span>${escapeHtml(p.titulo)} (${escapeHtml(p.estado)})</span>
              </label>`
              )
              .join("")}
          </div>
        </div>
        <button id="nr-submit" type="submit" class="btn btn-primary">Guardar ruta</button>
      </form>
    </section>
  `;

  const form = document.getElementById("nr-form");
  const alertEl = document.getElementById("nr-alert");
  const btn = document.getElementById("nr-submit");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.hidden = true;
    limpiarErroresFormulario(form);

    const seleccionados = Array.from(
      form.querySelectorAll('input[name="puntos_riesgo"]:checked')
    ).map((cb) => Number(cb.value));

    const payload = {
      nombre: form.nombre.value.trim(),
      descripcion: form.descripcion.value.trim(),
      origen: form.origen.value.trim(),
      destino: form.destino.value.trim(),
      distancia_metros: Number(form.distancia_metros.value),
      duracion_min: Number(form.duracion_min.value),
      sector: form.sector.value ? Number(form.sector.value) : "",
      activa: true,
      puntos_riesgo: seleccionados,
    };

    btn.disabled = true;
    btn.textContent = "Guardando...";
    try {
      const creada = await api.post("/rutas/", payload);
      mostrarToast("Ruta creada correctamente");
      window.location.hash = `#/rutas/${creada.id}`;
    } catch (err) {
      manejarErrorApi(err, { alertEl, formEl: form });
    } finally {
      btn.disabled = false;
      btn.textContent = "Guardar ruta";
    }
  });
}
