import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true, // Uses HttpOnly cookies for secure session auth
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue = [];

function processQueue(error) {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve();
  });
  failedQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;

    // Attempt silent refresh ONLY on expired/invalid access tokens (not on login/refresh/invalidated)
    if (
      status === 401 &&
      !originalRequest._retry &&
      code !== 'INVALID_CREDENTIALS' &&
      code !== 'SESSION_INVALIDATED' &&
      code !== 'AUTH_REQUIRED' &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/login')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => api(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await api.post('/auth/refresh');
        processQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  return err?.response?.data?.message || err?.message || fallback;
}

export function withStepUp(stepUpPasswordOrToken) {
  if (!stepUpPasswordOrToken) return {};
  if (typeof stepUpPasswordOrToken === 'object' && stepUpPasswordOrToken.stepUpToken) {
    return { headers: { 'X-Step-Up-Token': stepUpPasswordOrToken.stepUpToken } };
  }
  return { headers: { 'X-Step-Up-Password': String(stepUpPasswordOrToken) } };
}

export default api;
