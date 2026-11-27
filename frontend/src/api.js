// Thin wrapper around fetch() that talks to the PulseBank REST API.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
const TOKEN_KEY = 'pulsebank.token';
const USER_KEY = 'pulsebank.user';

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY);
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  },
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export class ApiError extends Error {
  constructor(status, body) {
    const msg = Array.isArray(body?.message) ? body.message.join('\n') : body?.message || `Request failed (${status})`;
    super(msg);
    this.status = status;
    this.body = body;
  }
}

/** Calls the API. Adds "Authorization: Bearer <token>" automatically. */
export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(API_URL + path);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session.token) headers.Authorization = `Bearer ${session.token}`;

  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (res.status === 401 && session.token && !path.startsWith('/auth/login')) {
    session.clear();
    window.location.assign('/login?expired=1');
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return { status: res.status, data };
}

export const peso = (n) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(n || 0));

export const dateTime = (d) =>
  new Date(d).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });

export const isStaff = (user) => user && (user.role === 'STAFF' || user.role === 'ADMIN');
