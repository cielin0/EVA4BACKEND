import { API_URL } from "./config.js";

const ACCESS_KEY = "rutasegura_movil_access";
const REFRESH_KEY = "rutasegura_movil_refresh";

export class ApiError extends Error {
  constructor(message, { status = 0, data = null, isNetworkError = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.isNetworkError = isNetworkError;
  }
}

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens({ access, refresh }) {
  if (access) localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

function extractMessage(data, status) {
  if (!data) {
    if (status === 401) return "Tu sesión expiró. Inicia sesión nuevamente.";
    if (status === 403) return "No tienes permisos para realizar esta acción.";
    if (status === 404) return "Recurso no encontrado.";
    if (status === 409) return "No se puede eliminar porque tiene registros asociados.";
    return "Ocurrió un error al comunicarse con la API.";
  }
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.non_field_errors)) return data.non_field_errors.join(" ");
  if (typeof data === "object") return "Revisa los campos del formulario.";
  return String(data);
}

async function refreshAccessToken() {
  const refresh = getRefreshToken();
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_URL}/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const data = await parseJsonSafe(res);
    if (data?.access) {
      setTokens({ access: data.access });
      return data.access;
    }
    clearTokens();
    return null;
  } catch {
    return null;
  }
}

export async function request(endpoint, options = {}, { auth = true, retryOn401 = true } = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const token = auth ? getAccessToken() : null;
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor", { isNetworkError: true });
  }

  if (response.status === 401 && auth && retryOn401) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      return request(endpoint, options, { auth, retryOn401: false });
    }
    clearTokens();
    const method = (options.method || "GET").toUpperCase();
    if (method === "GET") {
      return request(endpoint, options, { auth: false, retryOn401: false });
    }
    sessionStorage.setItem("rutasegura_auth_notice", "Tu sesión venció, inicia sesión de nuevo");
    window.location.hash = "#/login";
    const errData = await parseJsonSafe(response);
    throw new ApiError(extractMessage(errData, 401), { status: 401, data: errData });
  }

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiError(extractMessage(data, response.status), {
      status: response.status,
      data,
    });
  }
  return data;
}

export const api = {
  get: (endpoint, config) => request(endpoint, { method: "GET" }, config),
  post: (endpoint, body, config) =>
    request(endpoint, { method: "POST", body: JSON.stringify(body) }, config),
  patch: (endpoint, body, config) =>
    request(endpoint, { method: "PATCH", body: JSON.stringify(body) }, config),
  delete: (endpoint, config) => request(endpoint, { method: "DELETE" }, config),
};
