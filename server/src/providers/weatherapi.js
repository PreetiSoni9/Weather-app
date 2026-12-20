import { providerError } from '../lib/errors.js';
import { fetchJson } from '../lib/http.js';
import { iconForWeatherApiCode, isoFromEpochSeconds, round } from '../lib/conditions.js';

/**
 * WeatherAPI.com adapter (https://www.weatherapi.com/docs/).
 *
 * All provider-specific field names, units and quirks are contained here; the
 * rest of the application only ever sees the WeatherWise schema.
 */
export function createWeatherApiProvider({ apiKey, baseUrl, timeoutMs = 8000, fetchImpl = fetch }) {
  if (!apiKey) throw new Error('WeatherAPI provider requires an API key.');

  async function call(path, params) {
    const url = new URL(`${baseUrl}/${path}`);
    url.searchParams.set('key', apiKey);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
    return fetchJson(url, { timeoutMs, label: 'weatherapi', fetchImpl });
  }

  return {
    id: 'weatherapi',
    label: 'WeatherAPI',
    supportsAlerts: true,

    async getBundle({ lat, lon, days = 7 }) {
      const raw = await call('forecast.json', {
        q: `${lat},${lon}`,
        days,
        aqi: 'no',
        alerts: 'yes',
        lang: 'en',
      });
      return normaliseForecast(raw, { days });
    },

    async fetchAlerts({ lat, lon }) {
      const raw = await call('forecast.json', { q: `${lat},${lon}`, days: 1, aqi: 'no', alerts: 'yes' });
      return normaliseAlerts(raw?.forecast?.alerts);
    },

    async search(query) {
      const raw = await call('search.json', { q: query });
      if (!Array.isArray(raw)) return [];
      return raw.map((item) => ({
        id: `weatherapi:${item.id}`,
        name: item.name,
        region: item.region || '',
        country: item.country || '',
        lat: round(item.lat, 4),
        lon: round(item.lon, 4),
      }));
    },
  };
}

/** Convert "06:32 AM" -> "06:32" (24h). Falls back to the original string. */
export function to24Hour(value) {
  if (typeof value !== 'string') return null;
  const m = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!m) return value || null;
  let hour = Number(m[1]);
  const minute = m[2];
  const suffix = (m[3] || '').toUpperCase();
  if (suffix === 'AM' && hour === 12) hour = 0;
  if (suffix === 'PM' && hour !== 12) hour += 12;
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

function normaliseCondition(condition) {
  return {
    text: condition?.text || 'Unknown',
    icon: iconForWeatherApiCode(condition?.code),
    icon_url: condition?.icon ? `https:${condition.icon}` : null,
    code: condition?.code ?? null,
  };
}

function normaliseLocation(loc) {
  return {
    name: loc?.name || 'Unknown location',
    region: loc?.region || '',
    country: loc?.country || '',
    lat: round(loc?.lat, 4),
    lon: round(loc?.lon, 4),
    timezone: loc?.tz_id || null,
    localtime: loc?.localtime ? loc.localtime.replace(' ', 'T') : null,
    localtime_epoch: loc?.localtime_epoch ?? null,
  };
}

function normaliseCurrent(current) {
  return {
    temperature_c: round(current?.temp_c),
    feels_like_c: round(current?.feelslike_c),
    humidity_percent: round(current?.humidity, 0),
    wind_speed_kmh: round(current?.wind_kph),
    wind_gust_kmh: round(current?.gust_kph),
    wind_direction: current?.wind_dir || null,
    wind_degree: round(current?.wind_degree, 0),
    pressure_mb: round(current?.pressure_mb),
    uv_index: round(current?.uv),
    visibility_km: round(current?.vis_km),
    precipitation_mm: round(current?.precip_mm),
    cloud_percent: round(current?.cloud, 0),
    condition: normaliseCondition(current?.condition),
    is_day: current?.is_day === 1,
    observed_at: isoFromEpochSeconds(current?.last_updated_epoch),
    observed_at_local: current?.last_updated ? current.last_updated.replace(' ', 'T') : null,
  };
}

function normaliseHour(hour) {
  return {
    time: isoFromEpochSeconds(hour?.time_epoch),
    local_time: hour?.time ? hour.time.replace(' ', 'T') : null,
    temperature_c: round(hour?.temp_c),
    feels_like_c: round(hour?.feelslike_c),
    precipitation_probability: Math.max(hour?.chance_of_rain ?? 0, hour?.chance_of_snow ?? 0),
    precipitation_mm: round(hour?.precip_mm),
    wind_speed_kmh: round(hour?.wind_kph),
    humidity_percent: round(hour?.humidity, 0),
    cloud_percent: round(hour?.cloud, 0),
    uv_index: round(hour?.uv),
    is_day: hour?.is_day === 1,
    condition: normaliseCondition(hour?.condition),
  };
}

function normaliseDay(day, astro) {
  return {
    date: day?.date || null,
    min_c: round(day?.day?.mintemp_c),
    max_c: round(day?.day?.maxtemp_c),
    avg_c: round(day?.day?.avgtemp_c),
    condition: normaliseCondition(day?.day?.condition),
    precipitation_probability: Math.max(day?.day?.daily_chance_of_rain ?? 0, day?.day?.daily_chance_of_snow ?? 0),
    precipitation_mm: round(day?.day?.totalprecip_mm),
    max_wind_kmh: round(day?.day?.maxwind_kph),
    avg_humidity_percent: round(day?.day?.avghumidity, 0),
    uv_index: round(day?.day?.uv),
    sunrise: to24Hour(astro?.sunrise),
    sunset: to24Hour(astro?.sunset),
  };
}

const SEVERITY_KEYS = new Set(['minor', 'moderate', 'severe', 'extreme']);

function normaliseAlert(alert, index) {
  const severity = String(alert?.severity || '').toLowerCase();
  const expires = alert?.expires || null;
  const expiresMs = expires ? Date.parse(expires.replace(' ', 'T')) : NaN;
  return {
    id: `weatherapi:${index}:${alert?.effective || ''}:${alert?.event || alert?.headline || ''}`,
    event: alert?.event || alert?.headline || 'Weather alert',
    headline: alert?.headline || alert?.event || 'Weather alert',
    severity: SEVERITY_KEYS.has(severity) ? severity : 'unknown',
    severity_label: alert?.severity || 'Unknown',
    urgency: alert?.urgency || null,
    certainty: alert?.certainty || null,
    category: alert?.category || null,
    areas: alert?.areas || null,
    effective: alert?.effective || null,
    expires,
    expired: Number.isFinite(expiresMs) ? expiresMs < Date.now() : false,
    description: alert?.desc || null,
    instruction: alert?.instruction || null,
    source: alert?.note || 'WeatherAPI',
    provider: 'WeatherAPI',
  };
}

export function normaliseAlerts(alerts) {
  // WeatherAPI omits the `alerts` key entirely for countries it does not
  // cover. An empty array means coverage exists but nothing is active.
  if (!alerts || typeof alerts !== 'object') {
    return {
      available: false,
      coverage: 'unavailable',
      provider: 'WeatherAPI',
      items: [],
      note: 'WeatherAPI does not publish alerts for this region or plan.',
    };
  }
  const list = Array.isArray(alerts.alert) ? alerts.alert : [];
  const items = list.map(normaliseAlert).filter((a) => !a.expired);
  return { available: true, coverage: 'available', provider: 'WeatherAPI', items, note: null };
}

export function normaliseForecast(raw, { days = 7 } = {}) {
  if (raw?.error) {
    throw providerError('weatherapi', { status: raw.error.code, message: raw.error.message });
  }
  if (!raw?.location || !raw?.current) {
    throw providerError('weatherapi', { message: 'Malformed forecast response' });
  }

  const forecastDays = Array.isArray(raw?.forecast?.forecastday) ? raw.forecast.forecastday : [];
  const current = normaliseCurrent(raw.current);
  const nowEpoch = raw.current.last_updated_epoch ?? Math.floor(Date.now() / 1000);
  const currentHourStart = nowEpoch - (nowEpoch % 3600);

  const allHours = forecastDays.flatMap((d) => (Array.isArray(d?.hour) ? d.hour : []));
  const hours = allHours
    .filter((h) => Number(h?.time_epoch) >= currentHourStart)
    .slice(0, 24)
    .map(normaliseHour);

  const weekly = forecastDays.slice(0, days).map((d) => normaliseDay(d, d?.astro));

  return {
    location: normaliseLocation(raw.location),
    current,
    hourly: { hours },
    weekly: { days: weekly },
    alerts: normaliseAlerts(raw?.forecast?.alerts),
  };
}
