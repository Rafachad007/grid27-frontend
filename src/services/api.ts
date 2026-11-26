import axios from 'axios';
import { getSession } from '../utils/tokenStorage';


export const BASE_URL = 'http://192.168.43.9:8000';

const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 10000,
});

// Adjunta el JWT automáticamente si existe una sesión activa
api.interceptors.request.use(async (config) => {
  const { token } = await getSession();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;