const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, { code = 'unknown_error', status = 0, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function getJson(path, params = {}, { signal } = {}) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }

  let res;
  try {
    res = await fetch(url, { signal, headers: { accept: 'application/json' } });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Could not reach the weather service. Check your connection and try again.', {
      code: 'network_error',
    });
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    const err = body?.error;
    throw new ApiError(err?.message || `Request failed (${res.status}).`, {
      code: err?.code || 'request_failed',
      status: res.status,
      details: err?.details,
    });
  }

  return body;
}

// Only forward a place name when the user (or fallback) supplied one. For
// geolocation we intentionally send coordinates only and let the provider name
// the nearest place — it keeps the request free of a made-up label.
const coords = (loc) => ({ lat: loc.lat, lon: loc.lon, ...(loc.source === 'geo' ? {} : { name: loc.name }) });

export const api = {
  current: (loc, opts) => getJson('/api/weather/current', coords(loc), opts),
  hourly: (loc, opts) => getJson('/api/weather/hourly', coords(loc), opts),
  weekly: (loc, opts) => getJson('/api/weather/weekly', coords(loc), opts),
  alerts: (loc, opts) => getJson('/api/alerts', coords(loc), opts),
  search: (q, opts) => getJson('/api/location/search', { q, limit: 7 }, opts),
};
