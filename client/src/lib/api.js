import axios from 'axios';
import { useAuthStore } from '../store/authStore.js';

const isRemoteHost =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';

const isLocalUrl = (u) => !u || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(u);
const envApi = import.meta.env.VITE_API_URL;
const envSocket = import.meta.env.VITE_SOCKET_URL;

// When a guest scans a QR code on their phone over local Wi-Fi, route through the same origin (proxied by Vite to :5000).
export const API_URL = isRemoteHost && isLocalUrl(envApi) ? '/api' : envApi || '/api';
export const SOCKET_URL = isRemoteHost && isLocalUrl(envSocket) ? window.location.origin : envSocket || window.location.origin;

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    // Expired / revoked token on a protected call: sign out (but not for failed login attempts).
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin && useAuthStore.getState().token) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export const errMsg = (error, fallback = 'Something went wrong') =>
  error?.response?.data?.message || (error?.code === 'ERR_NETWORK' ? 'Cannot reach the server' : fallback);

export default api;
