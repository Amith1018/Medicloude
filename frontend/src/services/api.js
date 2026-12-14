import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

function getCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
});

// In-memory session token store mirrored in sessionStorage (clears on tab close)
export const tokenStore = {
  getAccess: () => sessionStorage.getItem('mc_access_token'),
  getRefresh: () => sessionStorage.getItem('mc_refresh_token'),
  getHospitalId: () => sessionStorage.getItem('mc_hospital_id'),
  isCookieAuth: () => sessionStorage.getItem('mc_cookie_auth') === '1',
  setTokens: (access, refresh, hospitalId, cookieAuth = false) => {
    if (access) sessionStorage.setItem('mc_access_token', access);
    if (refresh) sessionStorage.setItem('mc_refresh_token', refresh);
    if (cookieAuth) sessionStorage.setItem('mc_cookie_auth', '1');
    if (hospitalId !== undefined && hospitalId !== null) {
      sessionStorage.setItem('mc_hospital_id', String(hospitalId));
    } else if (hospitalId === null) {
      sessionStorage.removeItem('mc_hospital_id');
    }
  },
  clear: () => {
    sessionStorage.removeItem('mc_access_token');
    sessionStorage.removeItem('mc_refresh_token');
    sessionStorage.removeItem('mc_hospital_id');
    sessionStorage.removeItem('mc_active_role');
    sessionStorage.removeItem('mc_cookie_auth');
  },
};

api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const hid = tokenStore.getHospitalId();
  if (hid && !config.headers['X-Hospital-Id']) {
    config.headers['X-Hospital-Id'] = hid;
  }
  const csrfToken = getCookie('csrftoken');
  if (csrfToken && !config.headers['X-CSRFToken']) {
    config.headers['X-CSRFToken'] = csrfToken;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/refresh') &&
      !original?.url?.includes('/auth/token/refresh')
    ) {
      const refreshToken = tokenStore.getRefresh();
      const canRefreshViaCookie = tokenStore.isCookieAuth() || Boolean(tokenStore.getAccess());
      if (refreshToken || canRefreshViaCookie) {
        original._retry = true;
        try {
          if (!refreshPromise) {
            const csrfToken = getCookie('csrftoken');
            const headers = {};
            if (refreshToken) headers.Authorization = `Bearer ${refreshToken}`;
            if (csrfToken) headers['X-CSRFToken'] = csrfToken;
            refreshPromise = axios
              .post(
                `${API_BASE_URL}/auth/token/refresh/`,
                refreshToken ? { refresh: refreshToken } : {},
                { headers, withCredentials: true }
              )
              .then((res) => res.data.data)
              .finally(() => {
                refreshPromise = null;
              });
          }
          const refreshed = await refreshPromise;
          tokenStore.setTokens(
            refreshed.access_token,
            refreshed.refresh_token,
            refreshed.active_hospital_id,
            Boolean(refreshed.cookie_auth)
          );
          original.headers.Authorization = `Bearer ${refreshed.access_token}`;
          return api(original);
        } catch {
          tokenStore.clear();
          window.dispatchEvent(new CustomEvent('mc:session-expired'));
        }
      }
    }
    return Promise.reject(error);
  }
);

export function extractErrorMessage(err) {
  return (
    err?.response?.data?.message ||
    (err?.response?.data?.errors ? JSON.stringify(err.response.data.errors) : null) ||
    err?.message ||
    'An unexpected error occurred'
  );
}

export default api;
