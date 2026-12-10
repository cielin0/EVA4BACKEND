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

function labelEstado(estado) {
  if (estado === "en_curso") return "En curso";
  if (estado === "finalizado") return "Finalizado";
  return "Cancelado";
}

function formatFecha(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CL");
}

function calcularFechaFinPosterior(fechaInicioIso) {
  const inicioMs = new Date(fechaInicioIso).getTime();
  const ahoraMs = Date.now();
  const finMs = Math.max(ahoraMs, inicioMs + 1000);
  return new Date(finMs).toISOString();
}

export async function renderRecorridos() {
  setTopbar(
    "Mis recorridos",
    `<button id="btn-refrescar-rec" type="button" class="topbar-action">Refrescar</button>`
  );
  setActiveTab("recorridos");

  const main = document.getElementById("app-main");
  mostrarCargando(main, "Cargando recorridos...");

  let miPerfil = null;
  let recorridos = [];
  let rutasActivas = [];

  try {
    const [perfil, recRes, rutRes] = await Promise.all([
      obtenerMiPerfil(),
      api.get("/recorridos/"),
      api.get("/rutas/?activa=true", { auth: false }),
    ]);
    miPerfil = perfil;
    const todos = recRes.results ?? recRes;
    recorridos = todos.filter((r) => r.perfil === miPerfil.id);
    rutasActivas = rutRes.results ?? rutRes;
  } catch (err) {
    main.innerHTML = "";
    manejarErrorApi(err, { retryFn: renderRecorridos });
    return;
  }

  main.innerHTML = `
    <section class="m-card">
      <h2>Iniciar recorrido</h2>
      <div id="rec-init-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="rec-init-form" novalidate>
        <div class="form-group">
          <label for="rec-ruta-sel">Elige una ruta activa</label>
          <select id="rec-ruta-sel" name="ruta" required>
            <option value="">Selecciona una ruta...</option>
            ${rutasActivas
              .map(
                (r) =>
                  `<option value="${r.id}">${escapeHtml(r.nombre)} (${escapeHtml(r.origen)} → ${escapeHtml(r.destino)})</option>`
              )
              .join("")}
          </select>
          <div class="field-error" data-error-for="ruta"></div>
        </div>
        <button id="rec-init-btn" type="submit" class="btn btn-primary">Iniciar recorrido</button>
      </form>
    </section>

    <div id="rec-lista"></div>
  `;

  document.getElementById("btn-refrescar-rec")?.addEventListener("click", renderRecorridos);

  const initForm = document.getElementById("rec-init-form");
  const initAlert = document.getElementById("rec-init-alert");
  const initBtn = document.getElementById("rec-init-btn");

  initForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    initAlert.hidden = true;
    limpiarErroresFormulario(initForm);
    initBtn.disabled = true;
    initBtn.textContent = "Iniciando...";
    try {
      await api.post("/recorridos/", {
        ruta: initForm.ruta.value ? Number(initForm.ruta.value) : "",
        fecha_inicio: new Date().toISOString(),
        estado: "en_curso",
      });
      mostrarToast("Recorrido iniciado");
      renderRecorridos();
    } catch (err) {
      manejarErrorApi(err, { alertEl: initAlert, formEl: initForm });
    } finally {
      initBtn.disabled = false;
      initBtn.textContent = "Iniciar recorrido";
    }
  });

  const listaEl = document.getElementById("rec-lista");
  if (recorridos.length === 0) {
    mostrarVacio(listaEl, "🚶", "Aún no tienes recorridos", "Elige una ruta arriba para iniciar tu primer recorrido.");
    return;
  }

  listaEl.innerHTML = recorridos
    .map((rec) => {
      const enCurso = rec.estado === "en_curso";
      return `
        <article class="m-card ${enCurso ? "m-card-highlight" : ""}">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
            <h3 style="margin:0; font-size:1.05rem;">${escapeHtml(rec.ruta_nombre)}</h3>
            <span class="badge badge-${escapeHtml(rec.estado)}">${labelEstado(rec.estado)}</span>
          </div>
          <p class="muted" style="margin:0.45rem 0 0.25rem; font-size:0.875rem;">
            <strong>Inicio:</strong> ${formatFecha(rec.fecha_inicio)}
          </p>
          ${
            rec.fecha_fin
              ? `<p class="muted" style="margin:0.15rem 0; font-size:0.875rem;"><strong>Fin:</strong> ${formatFecha(rec.fecha_fin)}</p>`
              : ""
          }
          ${
            rec.calificacion_seguridad
              ? `<p style="margin:0.35rem 0;"><strong>Calificación:</strong> ${"★".repeat(rec.calificacion_seguridad)}${"☆".repeat(5 - rec.calificacion_seguridad)} (${rec.calificacion_seguridad}/5)</p>`
              : ""
          }
          ${rec.comentario ? `<p style="margin:0.35rem 0 0;">${escapeHtml(rec.comentario)}</p>` : ""}
          ${
            enCurso
              ? `
            <div class="btn-row" style="margin-top:0.9rem;">
              <button type="button" class="btn btn-primary btn-fin" data-id="${rec.id}">Finalizar</button>
              <button type="button" class="btn btn-secondary btn-can" data-id="${rec.id}">Cancelar</button>
            </div>`
              : ""
          }
        </article>
      `;
    })
    .join("");

  listaEl.querySelectorAll(".btn-fin").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rec = recorridos.find((r) => r.id === Number(btn.dataset.id));
      if (!rec) return;
      abrirSheetFinalizar(rec);
    });
  });

  listaEl.querySelectorAll(".btn-can").forEach((btn) => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "Cancelando...";
      try {
        await api.patch(`/recorridos/${btn.dataset.id}/`, { estado: "cancelado" });
        mostrarToast("Recorrido cancelado");
        renderRecorridos();
      } catch (err) {
        manejarErrorApi(err);
      } finally {
        btn.disabled = false;
        btn.textContent = "Cancelar";
      }
    });
  });

  function abrirSheetFinalizar(rec) {
    let califSeleccionada = 5;
    openBottomSheet(
      "Finalizar recorrido",
      `
      <div id="fin-alert" class="alert alert-error" role="alert" aria-live="polite" hidden></div>
      <form id="fin-form" novalidate>
        <div class="form-group">
          <label>Calificación de seguridad</label>
          <div class="stars-row" role="radiogroup" aria-label="Calificación de 1 a 5 estrellas">
            ${[1, 2, 3, 4, 5]
              .map(
                (n) =>
                  `<button type="button" class="star-btn ${n <= califSeleccionada ? "active" : ""}" data-star="${n}" aria-label="${n} estrellas">★</button>`
              )
              .join("")}
          </div>
          <div class="field-error" data-error-for="calificacion_seguridad"></div>
        </div>
        <div class="form-group">
          <label for="fin-com">Comentario opcional</label>
          <textarea id="fin-com" name="comentario" rows="2" placeholder="¿Cómo estuvo el trayecto?"></textarea>
          <div class="field-error" data-error-for="comentario"></div>
        </div>
        <button id="fin-submit" type="submit" class="btn btn-primary">Confirmar finalización</button>
      </form>
      `
    );

    const form = document.getElementById("fin-form");
    const finAlert = document.getElementById("fin-alert");
    const submitBtn = document.getElementById("fin-submit");

    form.querySelectorAll(".star-btn").forEach((starBtn) => {
      starBtn.addEventListener("click", () => {
        califSeleccionada = Number(starBtn.dataset.star);
        form.querySelectorAll(".star-btn").forEach((b) => {
          b.classList.toggle("active", Number(b.dataset.star) <= califSeleccionada);
        });
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      finAlert.hidden = true;
      limpiarErroresFormulario(form);
      submitBtn.disabled = true;
      submitBtn.textContent = "Guardando...";

      try {
        await api.patch(`/recorridos/${rec.id}/`, {
          estado: "finalizado",
          fecha_fin: calcularFechaFinPosterior(rec.fecha_inicio),
          calificacion_seguridad: califSeleccionada,
          comentario: form.comentario.value.trim(),
        });
        closeBottomSheet();
        mostrarToast("Recorrido finalizado");
        renderRecorridos();
      } catch (err) {
        manejarErrorApi(err, { alertEl: finAlert, formEl: form });
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Confirmar finalización";
      }
    });
  }
}
