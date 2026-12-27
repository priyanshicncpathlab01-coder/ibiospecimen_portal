// Small fetch wrapper: adds the JWT, turns errors into plain-language messages.

const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
export const TOKEN_KEY = 'ibs.token';
export const USER_KEY = 'ibs.user';

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data || {};
  }
  /** Field errors for single-record endpoints: { field: message } */
  get fieldErrors() {
    return this.data.details && !this.data.details.rowErrors ? this.data.details : {};
  }
  /** Row errors for the bulk endpoint: [{ index, row, errors }] */
  get rowErrors() {
    return this.data.details?.rowErrors || [];
  }
}

const DEFAULT_MESSAGES = {
  400: 'Some information is not valid. Please check and try again.',
  401: 'Please log in to continue.',
  403: 'You do not have permission to do this.',
  404: 'We could not find what you were looking for.',
  409: 'This was changed by someone else. Please refresh and try again.',
  413: 'That is too much data at once. Try fewer rows.',
  429: 'Too many attempts. Please wait a few minutes and try again.',
};

async function request(path, { method = 'GET', body, params, signal } = {}) {
  let url = `${BASE_URL}${path}`;
  if (params) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const s = qs.toString();
    if (s) url += `?${s}`;
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('We could not reach the server. Check your internet connection and try again.', 0);
  }

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && token && path !== '/auth/login') {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    const message = data?.message || DEFAULT_MESSAGES[res.status] || 'Something went wrong. Please try again.';
    throw new ApiError(message, res.status, data);
  }
  return data;
}

export const api = {
  // auth
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => request('/auth/me'),

  // requests
  listRequests: (params, signal) => request('/requests', { params, signal }),
  getRequest: (id) => request(`/requests/${encodeURIComponent(id)}`),
  createRequest: (payload) => request('/requests', { method: 'POST', body: payload }),
  bulkCreate: (requests) => request('/requests/bulk', { method: 'POST', body: { requests } }),
  updateRequest: (id, payload) => request(`/requests/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  updateStatus: (id, status) =>
    request(`/requests/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  respond: (id, payload) => request(`/requests/${encodeURIComponent(id)}/respond`, { method: 'POST', body: payload }),
  getResponses: (id) => request(`/requests/${encodeURIComponent(id)}/responses`),
  getAudit: (id) => request(`/requests/${encodeURIComponent(id)}/audit`),
};
