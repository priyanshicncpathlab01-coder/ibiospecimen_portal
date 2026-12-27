import axios from 'axios';
import { API_BASE_URL } from '../config';

/**
 * Session-cookie API client for the Spring Boot backend.
 * - The session lives server-side; the browser holds an HttpOnly cookie that JavaScript cannot read.
 * - State-changing requests carry Spring Security's CSRF token: the XSRF-TOKEN cookie echoed as X-XSRF-TOKEN.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  // Required so the browser sends and stores the session and CSRF cookies on cross-origin calls.
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const SAFE_METHODS = ['get', 'head', 'options'];
const CSRF_PATH = '/auth/csrf';

// A 401 from these means "wrong credentials / bad token", not "your session expired".
const NO_SESSION_PATHS = ['/auth/login', '/auth/signup', '/auth/forgot-password', '/auth/reset-password', '/auth/verify-email'];

let csrfPromise = null;
let sessionExpiredHandler = null;

export function setSessionExpiredHandler(handler) {
  sessionExpiredHandler = handler;
}

function hasCsrfCookie() {
  return document.cookie.split(';').some((part) => part.trim().startsWith('XSRF-TOKEN='));
}

/** Makes sure the XSRF-TOKEN cookie exists. Concurrent callers share one request. */
function ensureCsrfToken(force = false) {
  if (!force && hasCsrfCookie()) return Promise.resolve();
  if (!csrfPromise) {
    csrfPromise = apiClient.get(CSRF_PATH).finally(() => {
      csrfPromise = null;
    });
  }
  return csrfPromise;
}

const isUnsafe = (config) => !SAFE_METHODS.includes((config.method || 'get').toLowerCase());

apiClient.interceptors.request.use(async (config) => {
  if (isUnsafe(config) && config.url !== CSRF_PATH) {
    await ensureCsrfToken();
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (!config || !response) return Promise.reject(error);

    // A missing or stale CSRF token yields 403: fetch a fresh one and retry once.
    if (response.status === 403 && isUnsafe(config) && !config._csrfRetry) {
      config._csrfRetry = true;
      try {
        await ensureCsrfToken(true);
        return await apiClient(config);
      } catch (retryError) {
        return Promise.reject(retryError);
      }
    }

    if (response.status === 401 && !NO_SESSION_PATHS.some((path) => config.url?.startsWith(path))) {
      sessionExpiredHandler?.();
    }
    return Promise.reject(error);
  },
);

export default apiClient;
