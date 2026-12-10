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

const COLORES_ESTADO = {
  confirmado: "#dc2626",
  pendiente: "#f59e0b",
  resuelto: "#16a34a",
  descartado: "#64748b",
};

let estadoFiltro = "";
let tipoFiltro = "";
let vistaActual = "lista"; // "lista" | "mapa"
let tiposCache = [];
let sectoresCache = [];

function toRelativeEndpoint(fullUrl) {
  if (!fullUrl) return null;
  const idx = fullUrl.indexOf("/api/");
  return idx >= 0 ? fullUrl.slice(idx + 4) : fullUrl;
}

function formatApiErrorExact(err) {
  if (err?.data && typeof err.data === "object") {
    const msgs = [];
    for (const val of Object.values(err.data)) {
      msgs.push(Array.isArray(val) ? val.join(" ") : String(val));
    }
    if (msgs.length > 0) return msgs.join(" ");
  }
  return err?.message || "No se pudo completar la operación.";
}

async function asegurarCatalogos() {
  if (tiposCache.length === 0 || sectoresCache.length === 0) {
    const [tiposRes, secRes] = await Promise.all([
      api.get("/tipos-riesgo/?activo=true", { auth: false }),
      api.get("/sectores/?activo=true", { auth: false }),
    ]);
    tiposCache = tiposRes.results ?? tiposRes;
    sectoresCache = secRes.results ?? secRes;
  }
}

export async function renderPuntos(puntoId = null) {
  if (puntoId) {
    return renderDetallePunto(puntoId);
  }

  setTopbar(
    "Puntos de riesgo",
    `<button id="btn-refrescar-puntos" type="button" class="topbar-action">Refrescar</button>`
  );
  setActiveTab("puntos");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando puntos de riesgo...");

  try {
    await asegurarCatalogos();
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: () => renderPuntos() });
    return;
  }

  const tiposMap = new Map(tiposCache.map((t) => [t.id, t]));
  let puntos = [];
  let nextUrl = null;

  function buildEndpoint() {
    const params = new URLSearchParams();
    if (estadoFiltro) params.set("estado", estadoFiltro);
    if (tipoFiltro) params.set("tipo", tipoFiltro);
    const qs = params.toString();
    return qs ? `/puntos-riesgo/?${qs}` : "/puntos-riesgo/";
  }

  async function cargarListado(endpoint = buildEndpoint(), append = false) {
    try {
      const data = await api.get(endpoint, { auth: false });
      const nuevos = data.results ?? data;
      puntos = append ? [...puntos, ...nuevos] : nuevos;
      nextUrl = toRelativeEndpoint(data.next);
      dibujarVista();
    } catch (err) {
      main.innerHTML = "";
      manejarErrorApi(err, { retryFn: () => renderPuntos() });
    }
  }

  function dibujarVista() {
    const estados = [
      { val: "", label: "Todos" },
      { val: "confirmado", label: "Confirmado" },
      { val: "pendiente", label: "Pendiente" },
      { val: "resuelto", label: "Resuelto" },
    ];

    main.innerHTML = `
      <div class="btn-row" style="margin-bottom:0.75rem;">
        <button id="tab-vista-lista" type="button" class="btn ${vistaActual === "lista" ? "btn-primary" : "btn-secondary"}">Lista</button>
        <button id="tab-vista-mapa" type="button" class="btn ${vistaActual === "mapa" ? "btn-primary" : "btn-secondary"}">Mapa</button>
      </div>

      <div class="chips-row" aria-label="Filtrar por estado">
        ${estados
          .map(
            (e) =>
              `<button type="button" class="chip ${estadoFiltro === e.val ? "active" : ""}" data-estado="${e.val}">${e.label}</button>`
          )
          .join("")}
      </div>

      <div class="chips-row" aria-label="Filtrar por tipo">
        <button type="button" class="chip ${tipoFiltro === "" ? "active" : ""}" data-tipo="">Todos los tipos</button>
        ${tiposCache
          .map(
            (t) =>
              `<button type="button" class="chip ${String(tipoFiltro) === String(t.id) ? "active" : ""}" data-tipo="${t.id}">${escapeHtml(t.nombre)}</button>`
          )
          .join("")}
      </div>

      <div id="puntos-contenedor"></div>
    `;

    main.querySelectorAll("[data-estado]").forEach((btn) => {
      btn.addEventListener("click", () => {
        estadoFiltro = btn.dataset.estado;
        cargarListado();
      });
    });

    main.querySelectorAll("[data-tipo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        tipoFiltro = btn.dataset.tipo;
        cargarListado();
      });
    });

    document.getElementById("tab-vista-lista").addEventListener("click", () => {
      vistaActual = "lista";
      dibujarVista();
    });
    document.getElementById("tab-vista-mapa").addEventListener("click", () => {
      vistaActual = "mapa";
      dibujarVista();
    });

    const cont = document.getElementById("puntos-contenedor");

    if (puntos.length === 0) {
      mostrarVacio(cont, "📍", "Sin puntos de riesgo", "No hay reportes para los filtros seleccionados.");
      return;
    }

    if (vistaActual === "mapa") {
      if (!window.L) {
        cont.innerHTML = `<div class="m-card"><p class="muted">No se pudo cargar el mapa sin conexión externa.</p></div>`;
        return;
      }
      cont.innerHTML = `<div class="m-card"><div id="puntos-mapa" class="m-map"></div></div>`;
      const map = window.L.map("puntos-mapa").setView(
        [Number(puntos[0].latitud), Number(puntos[0].longitud)],
        13
      );
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);

      for (const p of puntos) {
        const color = COLORES_ESTADO[p.estado] || "#64748b";
        window.L.circleMarker([Number(p.latitud), Number(p.longitud)], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9,
        })
          .bindPopup(`<strong>${escapeHtml(p.titulo)}</strong><br/>${escapeHtml(p.estado)}<br/><a href="#/puntos/${p.id}">Ver detalle</a>`)
          .addTo(map);
      }
      return;
    }

    cont.innerHTML =
      puntos
        .map((p) => {
          const tipoObj = tiposMap.get(p.tipo);
          const gravedad = tipoObj ? tipoObj.nivel_gravedad : 1;
          const fecha = new Date(p.fecha_reporte).toLocaleDateString("es-CL");
          return `
            <article class="m-card" style="cursor:pointer;" data-punto-id="${p.id}">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
                <h3 style="margin:0; font-size:1.05rem;">${escapeHtml(p.titulo)}</h3>
                <span class="badge badge-${escapeHtml(p.estado)}">${escapeHtml(p.estado)}</span>
              </div>
              <p style="margin:0.5rem 0;">
                <span class="badge badge-grav-${gravedad}">Gravedad ${gravedad}/5</span>
                <span class="muted" style="margin-left:0.35rem;">${escapeHtml(p.tipo_nombre)}</span>
              </p>
              <p class="muted" style="margin:0; font-size:0.875rem;">
                ${escapeHtml(p.sector_nombre)} · Horario: ${escapeHtml(p.horario_critico)} · ${fecha}
              </p>
            </article>
          `;
        })
        .join("") +
      (nextUrl
        ? `<button id="btn-cargar-mas" type="button" class="btn btn-secondary">Cargar más</button>`
        : "");

    cont.querySelectorAll("[data-punto-id]").forEach((card) => {
      card.addEventListener("click", () => {
        window.location.hash = `#/puntos/${card.dataset.puntoId}`;
      });
    });

    const btnMas = document.getElementById("btn-cargar-mas");
    if (btnMas) {
      btnMas.addEventListener("click", () => {
        btnMas.disabled = true;
        btnMas.textContent = "Cargando...";
        cargarListado(nextUrl, true);
      });
    }
  }

  document.getElementById("btn-refrescar-puntos")?.addEventListener("click", () => cargarListado());
  await cargarListado();
}

async function renderDetallePunto(id) {
  setTopbar("Detalle del punto", `<a href="#/puntos" class="topbar-action">Volver</a>`);
  setActiveTab("puntos");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando detalle...");

  let p = null;
  let validaciones = [];
  let miPerfil = null;
  try {
    await asegurarCatalogos();
    const [puntoRes, valsRes, perfilRes] = await Promise.all([
      api.get(`/puntos-riesgo/${id}/`, { auth: false }),
      api.get(`/validaciones/?punto=${id}`, { auth: false }),
      obtenerMiPerfil().catch(() => null),
    ]);
    p = puntoRes;
    validaciones = valsRes.results ?? valsRes;
    miPerfil = perfilRes;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: () => renderDetallePunto(id) });
    return;
  }

  const tiposMap = new Map(tiposCache.map((t) => [t.id, t]));
  const gravedad = tiposMap.get(p.tipo)?.nivel_gravedad ?? "—";
  const esDueno = miPerfil && p.reportado_por === miPerfil.id;

  main.innerHTML = `
    <article class="m-card">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
        <h2 style="margin:0;">${escapeHtml(p.titulo)}</h2>
        <span class="badge badge-${escapeHtml(p.estado)}">${escapeHtml(p.estado)}</span>
      </div>
      <p style="margin:0.75rem 0;">${escapeHtml(p.descripcion)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Tipo:</strong> ${escapeHtml(p.tipo_nombre)} (gravedad ${gravedad}/5)</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Sector:</strong> ${escapeHtml(p.sector_nombre)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Horario crítico:</strong> ${escapeHtml(p.horario_critico)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Coordenadas:</strong> ${escapeHtml(p.latitud)}, ${escapeHtml(p.longitud)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Reportado por:</strong> ${escapeHtml(p.reportado_por_nombre)}</p>
      <p class="muted" style="margin:0.25rem 0;"><strong>Validaciones:</strong> ${validaciones.length}</p>
    </article>

    <section class="m-card">
      <h3>Validar este reporte</h3>
      <div id="val-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <div class="btn-row">
        <button id="btn-sigue-ahi" type="button" class="btn btn-primary">Sigue ahí</button>
        <button id="btn-ya-no" type="button" class="btn btn-secondary">Ya no está</button>
      </div>
    </section>

    ${
      esDueno
        ? `
      <section class="m-card">
        <h3>Gestionar mi reporte</h3>
        <div class="btn-row">
          <button id="btn-editar-punto" type="button" class="btn btn-secondary">Editar</button>
          <button id="btn-eliminar-punto" type="button" class="btn btn-danger">Eliminar</button>
        </div>
      </section>`
        : ""
    }
  `;

  function abrirSheetValidacion(confirma) {
    openBottomSheet(
      confirma ? "Confirmar: Sigue ahí" : "Reportar: Ya no está",
      `
      <div id="sv-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="sv-form">
        <div class="form-group">
          <label for="sv-com">Comentario opcional</label>
          <input id="sv-com" name="comentario" type="text" maxlength="255" placeholder="Agrega una observación..." />
        </div>
        <button id="sv-submit" type="submit" class="btn btn-primary">Enviar validación</button>
      </form>
      `
    );

    const form = document.getElementById("sv-form");
    const svAlert = document.getElementById("sv-alert");
    const btn = document.getElementById("sv-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      svAlert.hidden = true;
      btn.disabled = true;
      btn.textContent = "Enviando...";
      try {
        await api.post("/validaciones/", {
          punto: p.id,
          confirma,
          comentario: form.comentario.value.trim(),
        });
        closeBottomSheet();
        mostrarToast("Validación registrada");
        renderDetallePunto(p.id);
      } catch (err) {
        if (err?.status === 400) {
          svAlert.textContent = formatApiErrorExact(err);
          svAlert.hidden = false;
        } else {
          manejarErrorApi(err, { alertEl: svAlert });
        }
      } finally {
        btn.disabled = false;
        btn.textContent = "Enviar validación";
      }
    });
  }

  document.getElementById("btn-sigue-ahi").addEventListener("click", () => abrirSheetValidacion(true));
  document.getElementById("btn-ya-no").addEventListener("click", () => abrirSheetValidacion(false));

  if (esDueno) {
    document.getElementById("btn-editar-punto").addEventListener("click", () => {
      openBottomSheet(
        "Editar punto de riesgo",
        `
        <div id="ep-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
        <form id="ep-form" novalidate>
          <div class="form-group">
            <label for="ep-titulo">Título</label>
            <input id="ep-titulo" name="titulo" type="text" value="${escapeHtml(p.titulo)}" required />
            <div class="field-error" data-error-for="titulo"></div>
          </div>
          <div class="form-group">
            <label for="ep-desc">Descripción</label>
            <textarea id="ep-desc" name="descripcion" rows="3" required>${escapeHtml(p.descripcion)}</textarea>
            <div class="field-error" data-error-for="descripcion"></div>
          </div>
          <div class="form-group">
            <label for="ep-estado">Estado</label>
            <select id="ep-estado" name="estado">
              <option value="${escapeHtml(p.estado)}" selected>${escapeHtml(p.estado)} (actual)</option>
              <option value="resuelto">Resuelto</option>
              <option value="descartado">Descartado</option>
            </select>
            <div class="field-error" data-error-for="estado"></div>
          </div>
          <button id="ep-submit" type="submit" class="btn btn-primary">Guardar cambios</button>
        </form>
        `
      );

      const epForm = document.getElementById("ep-form");
      const epAlert = document.getElementById("ep-alert");
      const epBtn = document.getElementById("ep-submit");

      epForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        epAlert.hidden = true;
        limpiarErroresFormulario(epForm);

        const payload = {};
        if (epForm.titulo.value.trim() !== p.titulo) payload.titulo = epForm.titulo.value.trim();
        if (epForm.descripcion.value.trim() !== p.descripcion) payload.descripcion = epForm.descripcion.value.trim();
        if (epForm.estado.value !== p.estado) payload.estado = epForm.estado.value;

        if (Object.keys(payload).length === 0) {
          closeBottomSheet();
          return;
        }

        epBtn.disabled = true;
        epBtn.textContent = "Guardando...";
        try {
          await api.patch(`/puntos-riesgo/${p.id}/`, payload);
          closeBottomSheet();
          mostrarToast("Punto actualizado");
          renderDetallePunto(p.id);
        } catch (err) {
          manejarErrorApi(err, { alertEl: epAlert, formEl: epForm });
        } finally {
          epBtn.disabled = false;
          epBtn.textContent = "Guardar cambios";
        }
      });
    });

    document.getElementById("btn-eliminar-punto").addEventListener("click", () => {
      openBottomSheet(
        "Confirmar eliminación",
        `
        <p>¿Seguro que deseas eliminar el punto <strong>${escapeHtml(p.titulo)}</strong>?</p>
        <div id="del-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
        <div class="btn-row" style="margin-top:1rem;">
          <button id="btn-del-cancel" type="button" class="btn btn-secondary">Cancelar</button>
          <button id="btn-del-confirm" type="button" class="btn btn-danger">Sí, eliminar</button>
        </div>
        `
      );
      document.getElementById("btn-del-cancel").addEventListener("click", closeBottomSheet);
      document.getElementById("btn-del-confirm").addEventListener("click", async () => {
        try {
          await api.delete(`/puntos-riesgo/${p.id}/`);
          closeBottomSheet();
          mostrarToast("Punto eliminado");
          window.location.hash = "#/puntos";
        } catch (err) {
          manejarErrorApi(err, { alertEl: document.getElementById("del-alert") });
        }
      });
    });
  }
}

export async function renderNuevoPunto() {
  setTopbar("Reportar punto", `<a href="#/puntos" class="topbar-action">Cancelar</a>`);
  setActiveTab("puntos");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando formulario...");

  try {
    await asegurarCatalogos();
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: renderNuevoPunto });
    return;
  }

  const sectorInicial = sectoresCache[0];

  main.innerHTML = `
    <section class="m-card">
      <h2>Nuevo punto de riesgo</h2>
      <div id="np-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <div id="np-gps-info" class="alert" style="background:#fef3c7; color:#92400e;" hidden></div>

      <form id="np-form" novalidate>
        <div class="form-group">
          <label for="np-titulo">Título</label>
          <input id="np-titulo" name="titulo" type="text" required />
          <div class="field-error" data-error-for="titulo"></div>
        </div>
        <div class="form-group">
          <label for="np-desc">Descripción</label>
          <textarea id="np-desc" name="descripcion" rows="3" required></textarea>
          <div class="field-error" data-error-for="descripcion"></div>
        </div>
        <div class="form-group">
          <label for="np-tipo">Tipo de riesgo</label>
          <select id="np-tipo" name="tipo" required>
            <option value="">Selecciona un tipo...</option>
            ${tiposCache
              .map((t) => `<option value="${t.id}">${escapeHtml(t.nombre)} (gravedad ${t.nivel_gravedad})</option>`)
              .join("")}
          </select>
          <div class="field-error" data-error-for="tipo"></div>
        </div>
        <div class="form-group">
          <label for="np-sector">Sector</label>
          <select id="np-sector" name="sector" required>
            ${sectoresCache
              .map((s) => `<option value="${s.id}">${escapeHtml(s.nombre)} (${escapeHtml(s.comuna)})</option>`)
              .join("")}
          </select>
          <div class="field-error" data-error-for="sector"></div>
        </div>
        <div class="form-group">
          <label for="np-horario">Horario crítico</label>
          <select id="np-horario" name="horario_critico" required>
            <option value="dia">Día</option>
            <option value="noche">Noche</option>
            <option value="todo_el_dia">Todo el día</option>
          </select>
          <div class="field-error" data-error-for="horario_critico"></div>
        </div>

        <div class="form-group">
          <button id="np-btn-gps" type="button" class="btn btn-secondary">Usar mi ubicación</button>
        </div>

        <div id="np-map-wrap" class="form-group">
          <div id="np-map" class="m-map"></div>
          <p class="muted" style="font-size:0.82rem; margin:0.35rem 0 0;">Toca el mapa para fijar la ubicación.</p>
        </div>

        <div class="form-group">
          <label for="np-lat">Latitud</label>
          <input id="np-lat" name="latitud" type="number" inputmode="decimal" step="0.000001" required />
          <div class="field-error" data-error-for="latitud"></div>
        </div>
        <div class="form-group">
          <label for="np-lon">Longitud</label>
          <input id="np-lon" name="longitud" type="number" inputmode="decimal" step="0.000001" required />
          <div class="field-error" data-error-for="longitud"></div>
        </div>

        <button id="np-submit" type="submit" class="btn btn-primary">Publicar punto</button>
      </form>
    </section>
  `;

  const form = document.getElementById("np-form");
  const alertEl = document.getElementById("np-alert");
  const gpsInfo = document.getElementById("np-gps-info");
  const sectoresMap = new Map(sectoresCache.map((s) => [s.id, s]));

  let miniMap = null;
  let pinMarker = null;

  if (window.L && sectorInicial) {
    miniMap = window.L.map("np-map").setView(
      [Number(sectorInicial.latitud_centro), Number(sectorInicial.longitud_centro)],
      14
    );
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(miniMap);

    miniMap.on("click", (ev) => {
      const lat = ev.latlng.lat.toFixed(6);
      const lon = ev.latlng.lng.toFixed(6);
      form.latitud.value = lat;
      form.longitud.value = lon;
      if (pinMarker) miniMap.removeLayer(pinMarker);
      pinMarker = window.L.marker([Number(lat), Number(lon)]).addTo(miniMap);
    });
  } else {
    document.getElementById("np-map-wrap").innerHTML =
      `<p class="muted">Mapa no disponible sin conexión; escribe latitud y longitud manualmente.</p>`;
  }

  form.sector.addEventListener("change", () => {
    const sec = sectoresMap.get(Number(form.sector.value));
    if (miniMap && sec) {
      miniMap.setView([Number(sec.latitud_centro), Number(sec.longitud_centro)], 14);
    }
  });

  document.getElementById("np-btn-gps").addEventListener("click", () => {
    if (!window.isSecureContext) {
      gpsInfo.textContent =
        "El GPS requiere conexión segura; elige el punto en el mapa o escribe las coordenadas.";
      gpsInfo.hidden = false;
      return;
    }
    if (!navigator.geolocation) {
      gpsInfo.textContent = "Tu dispositivo no soporta geolocalización; usa el mapa o escribe las coordenadas.";
      gpsInfo.hidden = false;
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lon = pos.coords.longitude.toFixed(6);
        form.latitud.value = lat;
        form.longitud.value = lon;
        if (miniMap) {
          miniMap.setView([Number(lat), Number(lon)], 16);
          if (pinMarker) miniMap.removeLayer(pinMarker);
          pinMarker = window.L.marker([Number(lat), Number(lon)]).addTo(miniMap);
        }
      },
      () => {
        gpsInfo.textContent = "No se pudo obtener el GPS; elige el punto en el mapa o escribe las coordenadas.";
        gpsInfo.hidden = false;
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    alertEl.hidden = true;
    limpiarErroresFormulario(form);
    const btn = document.getElementById("np-submit");
    btn.disabled = true;
    btn.textContent = "Publicando...";

    // No se envía estado ni reportado_por: la API los asigna automáticamente.
    const payload = {
      titulo: form.titulo.value.trim(),
      descripcion: form.descripcion.value.trim(),
      tipo: form.tipo.value ? Number(form.tipo.value) : "",
      sector: form.sector.value ? Number(form.sector.value) : "",
      horario_critico: form.horario_critico.value,
      latitud: form.latitud.value,
      longitud: form.longitud.value,
    };

    try {
      await api.post("/puntos-riesgo/", payload);
      mostrarToast("Punto reportado correctamente");
      window.location.hash = "#/puntos";
    } catch (err) {
      manejarErrorApi(err, { alertEl, formEl: form });
    } finally {
      btn.disabled = false;
      btn.textContent = "Publicar punto";
    }
  });
}
