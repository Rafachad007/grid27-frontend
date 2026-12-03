import axios from 'axios';
import * as tokenStorage from '../utils/tokenStorage';

export const BASE_URL = 'http://192.168.1.71:8000';

const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 10000,
});

// Adjunta el JWT automáticamente si existe una sesión activa (excepto en login/registro o reintentos)
api.interceptors.request.use(async (config: any) => {
  const esRutaAuth =
    config.url?.includes('/token/') || config.url?.includes('/registro/');

  if (!config._retry && !esRutaAuth) {
    const { token } = await tokenStorage.getSession();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Si el token guardado expiró (401), lo omite y reintenta para no bloquear el catálogo público
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const teniaAuth = Boolean(originalRequest?.headers?.Authorization);
    const esRutaAuth =
      originalRequest?.url?.includes('/token/') ||
      originalRequest?.url?.includes('/registro/');

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      teniaAuth &&
      !esRutaAuth
    ) {
      originalRequest._retry = true;
      delete originalRequest.headers.Authorization;

      if (typeof (tokenStorage as any).clearSession === 'function') {
        await (tokenStorage as any).clearSession();
      }

      return api(originalRequest);
    }

    return Promise.reject(error);
  }
);

export default api;