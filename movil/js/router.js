import { estaAutenticado } from "./auth.js";
import { renderLogin } from "./pages/login.js";
import { renderRegistro } from "./pages/registro.js";
import { renderPuntos, renderNuevoPunto } from "./pages/puntos.js";
import { renderRutas, renderNuevaRuta } from "./pages/rutas.js";
import { renderRecorridos } from "./pages/recorridos.js";
import { renderPerfil } from "./pages/perfil.js";
import { ocultarErrorConexion, setChromeVisible } from "./ui.js";

const ROUTES = [
  { pattern: /^#\/login$/, publico: true, handler: () => renderLogin() },
  { pattern: /^#\/registro$/, publico: true, handler: () => renderRegistro() },
  { pattern: /^#\/puntos$/, publico: false, handler: () => renderPuntos() },
  { pattern: /^#\/puntos\/nuevo$/, publico: false, handler: () => renderNuevoPunto() },
  { pattern: /^#\/puntos\/(\d+)$/, publico: false, handler: (m) => renderPuntos(Number(m[1])) },
  { pattern: /^#\/rutas$/, publico: false, handler: () => renderRutas() },
  { pattern: /^#\/rutas\/nueva$/, publico: false, handler: () => renderNuevaRuta() },
  { pattern: /^#\/rutas\/(\d+)$/, publico: false, handler: (m) => renderRutas(Number(m[1])) },
  { pattern: /^#\/recorridos$/, publico: false, handler: () => renderRecorridos() },
  { pattern: /^#\/perfil$/, publico: false, handler: () => renderPerfil() },
];

export function initRouter() {
  function resolve() {
    ocultarErrorConexion();
    const hash = window.location.hash || "#/puntos";
    for (const route of ROUTES) {
      const match = hash.match(route.pattern);
      if (match) {
        if (!route.publico && !estaAutenticado()) {
          setChromeVisible(false);
          window.location.hash = "#/login";
          return;
        }
        setChromeVisible(!route.publico);
        route.handler(match);
        return;
      }
    }
    window.location.hash = estaAutenticado() ? "#/puntos" : "#/login";
  }

  window.addEventListener("hashchange", resolve);
  resolve();
}
