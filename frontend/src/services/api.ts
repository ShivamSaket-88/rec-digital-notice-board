import axios from 'axios';

function resolveApiBase(): string {
  const raw = (import.meta.env.VITE_API_URL || '').trim();
  if (!raw) {
    return '/api';
  }
  const normalized = raw.replace(/\/+$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

export const api = axios.create({
  baseURL: resolveApiBase(),
  timeout: 15000,
});

// Automatically attach Authorization header if token exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rec_admin_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
