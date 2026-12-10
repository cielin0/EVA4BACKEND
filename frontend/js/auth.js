import { api, clearTokens, getAccessToken, setTokens } from "./api.js";

export function estaAutenticado() {
  return Boolean(getAccessToken());
}

export async function login(username, password) {
  const data = await api.post(
    "/token/",
    { username, password },
    { auth: false, retryOn401: false }
  );
  setTokens({ access: data.access, refresh: data.refresh });
  return data;
}

export async function registrar(payload) {
  return api.post("/registro/", payload, { auth: false, retryOn401: false });
}

export async function obtenerMiPerfil() {
  return api.get("/perfil/me/");
}

export function logout(redirigir = true) {
  clearTokens();
  if (redirigir) {
    window.location.href = "login.html";
  }
}
