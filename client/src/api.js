// One place for every request, like api() in the Assignment 2 app.js.
export class ApiError extends Error {
  constructor(status, message, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-Requested-With'] = 'RampWise'; // CSRF defence header

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method, headers, credentials: 'same-origin',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('rampwise:unauthorized'));
    throw new ApiError(res.status, data?.error?.message || `Request failed (${res.status}).`, data?.error?.fields || {});
  }
  return data;
}

// Builds a query string, dropping empty and false values.
export function qs(params) {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== '' && v !== false && v !== null && v !== undefined)
    .map(([k, v]) => [k, v === true ? '1' : String(v)]);
  return new URLSearchParams(entries).toString();
}

export const DEFAULT_NEEDS = { pace: 'normal', stepFree: false, covered: false, avoidSteep: false, maxDistance: '' };
