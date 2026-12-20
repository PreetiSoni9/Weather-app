import { fetchJson } from '../lib/http.js';

const SEVERITY_KEYS = new Set(['minor', 'moderate', 'severe', 'extreme']);

/**
 * Rough bounding box for the United States and its territories (incl. Alaska,
 * Hawaii, Puerto Rico). NWS is the official alert source for this area only;
 * for other regions the adapter declines coverage rather than guessing.
 */
export function isUsCoordinate(lat, lon) {
  return lat >= 17 && lat <= 72 && lon >= -180 && lon <= -64;
}

export function createNwsProvider({ baseUrl = 'https://api.weather.gov', timeoutMs = 8000, fetchImpl = fetch, userAgent } = {}) {
  const headers = {
    accept: 'application/geo+json',
    'user-agent': userAgent || 'WeatherWise/1.0 (weather app; contact: support@weatherwise.example)',
  };

  return {
    id: 'nws',
    label: 'NOAA National Weather Service',
    covers: ({ lat, lon }) => isUsCoordinate(lat, lon),

    async fetchAlerts({ lat, lon }) {
      const url = new URL(`${baseUrl}/alerts/active`);
      url.searchParams.set('point', `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`);
      const raw = await fetchJson(url, { timeoutMs, label: 'nws', headers, fetchImpl, retries: 0 });
      return normaliseNwsAlerts(raw);
    },
  };
}

export function normaliseNwsAlerts(raw) {
  if (!raw || !Array.isArray(raw.features)) {
    return {
      available: false,
      coverage: 'unavailable',
      provider: 'NOAA National Weather Service',
      items: [],
      note: 'The alert provider does not publish alerts for this region.',
    };
  }

  const items = raw.features
    .map((feature) => feature?.properties)
    .filter(Boolean)
    .filter((p) => p.status !== 'Test' && p.messageType !== 'Cancel')
    .map((p) => {
      const severity = String(p.severity || '').toLowerCase();
      const expires = p.expires || p.ends || null;
      const expiresMs = expires ? Date.parse(expires) : NaN;
      return {
        id: p.id || `${p.event}:${p.sent}`,
        event: p.event || p.headline || 'Weather alert',
        headline: p.headline || p.event || 'Weather alert',
        severity: SEVERITY_KEYS.has(severity) ? severity : 'unknown',
        severity_label: p.severity || 'Unknown',
        urgency: p.urgency || null,
        certainty: p.certainty || null,
        category: p.category || null,
        areas: p.areaDesc || null,
        effective: p.onset || p.effective || p.sent || null,
        expires,
        expired: Number.isFinite(expiresMs) ? expiresMs < Date.now() : false,
        description: p.description || null,
        instruction: p.instruction || null,
        source: p.senderName || 'NOAA National Weather Service',
        provider: 'NWS',
      };
    })
    .filter((a) => !a.expired);

  return {
    available: true,
    coverage: 'available',
    provider: 'NOAA National Weather Service',
    items,
    note: null,
  };
}
