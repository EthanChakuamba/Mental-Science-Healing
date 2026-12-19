import axios from 'axios';

const TOKEN_KEY = 'mucusless_admin_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

const api = axios.create({
  // Vite dev proxy serves /api on :5173; in production set VITE_API_BASE (e.g. https://api.yourdomain.com)
  baseURL: import.meta.env.VITE_API_BASE || '/api',
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      setToken(null);
      if (!window.location.hash.includes('/login') && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(err);
  }
);

export function apiError(err) {
  return err?.response?.data?.error?.message || err?.message || 'Unexpected error';
}

// --- Auth ---
export const login = (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data);
export const fetchMe = () => api.get('/auth/me').then((r) => r.data);

// --- Stats ---
export const fetchStats = () => api.get('/admin/stats').then((r) => r.data);

// --- Users ---
export const fetchUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data);
export const fetchUserDetail = (id) => api.get(`/admin/users/${id}`).then((r) => r.data);
export const setUserTier = (id, accessTier, days) => api.patch(`/admin/users/${id}/tier`, { accessTier: accessTier, days }).then((r) => r.data);

// --- Vouchers ---
export const generateVouchers = (body) => api.post('/admin/vouchers/generate', body).then((r) => r.data);
export const fetchVouchers = (params) => api.get('/admin/vouchers', { params }).then((r) => r.data);
export const fetchHerbsAdmin = () => api.get('/admin/herbs').then((r) => r.data);
export const createHerb = (body) => api.post('/admin/herbs', body).then((r) => r.data);
export const updateHerb = (id, body) => api.put(`/admin/herbs/${id}`, body).then((r) => r.data);
export const deleteHerb = (id, hard = false) => api.delete(`/admin/herbs/${id}${hard ? '?hard=true' : ''}`).then((r) => r.data);

// --- Content CMS ---
export const fetchAudioAdmin = () => api.get('/admin/audio').then((r) => r.data);
export const createAudio = (formData) => api.post('/admin/audio', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
export const updateAudio = (id, formData) => api.put(`/admin/audio/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
export const deleteAudio = (id) => api.delete(`/admin/audio/${id}`).then((r) => r.data);

export const fetchLessonsAdmin = () => api.get('/admin/lessons').then((r) => r.data);
export const createLesson = (body) => api.post('/admin/lessons', body).then((r) => r.data);
export const updateLesson = (id, body) => api.put(`/admin/lessons/${id}`, body).then((r) => r.data);
export const deleteLesson = (id) => api.delete(`/admin/lessons/${id}`).then((r) => r.data);

export const fetchQuotesAdmin = () => api.get('/admin/quotes').then((r) => r.data);
export const createQuote = (body) => api.post('/admin/quotes', body).then((r) => r.data);
export const deleteQuote = (id) => api.delete(`/admin/quotes/${id}`).then((r) => r.data);

// --- Inbox ---
export const fetchMessages = (status) => api.get('/admin/messages', { params: status ? { status } : {} }).then((r) => r.data);
export const replyMessage = (id, reply) => api.post(`/admin/messages/${id}/reply`, { reply }).then((r) => r.data);

// --- Settings ---
export const fetchSettings = () => api.get('/admin/settings').then((r) => r.data);
export const saveSettings = (settings) => api.put('/admin/settings', { settings }).then((r) => r.data);

// --- Payments list (subscriptions table reuse) ---
export const fetchPayments = () => api.get('/admin/export/payments.csv', { responseType: 'text' }).catch(() => null);

export default api;
