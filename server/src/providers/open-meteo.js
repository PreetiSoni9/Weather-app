import { providerError } from '../lib/errors.js';
import { fetchJson } from '../lib/http.js';
import { iconForWmoCode, isoFromEpochSeconds, round, textForWmoCode } from '../lib/conditions.js';

const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export function degreesToCompass(deg) {
  if (!Number.isFinite(deg)) return null;
  const index = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS[index];
}

/** Open-Meteo current time is a location-local ISO string without an offset. */
function localToUtcIso(localString, timezone) {
  if (!localString) return null;
  if (!timezone) return null;
  const guess = new Date(`${localString}Z`);
  if (Number.isNaN(guess.getTime())) return null;
  try {
    // Compute the offset between the wall clock in `timezone` and UTC.
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(guess);
    const get = (type) => Number(parts.find((p) => p.type === type)?.value);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
    const offsetMs = asUtc - guess.getTime();
    return new Date(guess.getTime() - offsetMs).toISOString();
  } catch {
    return null;
  }
}

export function createOpenMeteoProvider({ baseUrl, geocodeBaseUrl, timeoutMs = 8000, fetchImpl = fetch }) {
  async function getJson(url, label) {
    return fetchJson(url, { timeoutMs, label, fetchImpl });
  }

  return {
    id: 'open-meteo',
    label: 'Open-Meteo',
    supportsAlerts: false,

    async getBundle({ lat, lon, days = 7, name }) {
      const url = new URL(`${baseUrl}/forecast`);
      url.searchParams.set('latitude', String(lat));
      url.searchParams.set('longitude', String(lon));
      url.searchParams.set(
        'current',
        'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
      );
      url.searchParams.set(
        'hourly',
        'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,relative_humidity_2m,is_day',
      );
      url.searchParams.set(
        'daily',
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,relative_humidity_2m_mean,sunrise,sunset',
      );
      url.searchParams.set('timezone', 'auto');
      url.searchParams.set('forecast_days', String(Math.min(Math.max(days, 1), 16)));
      url.searchParams.set('temperature_unit', 'celsius');
      url.searchParams.set('wind_speed_unit', 'kmh');
      url.searchParams.set('precipitation_unit', 'mm');

      const raw = await getJson(url, 'open-meteo');
      return normaliseOpenMeteo(raw, { days, requested: { lat, lon, name } });
    },

    async search(query) {
      const url = new URL(`${geocodeBaseUrl}/search`);
      url.searchParams.set('name', query);
      url.searchParams.set('count', '8');
      url.searchParams.set('language', 'en');
      url.searchParams.set('format', 'json');
      const raw = await getJson(url, 'open-meteo-geocoding');
      const results = Array.isArray(raw?.results) ? raw.results : [];
      return results.map((r) => ({
        id: `openmeteo:${r.id}`,
        name: r.name,
        region: r.admin1 || '',
        country: r.country || '',
        lat: round(r.latitude, 4),
        lon: round(r.longitude, 4),
      }));
    },
  };
}

function wmoCondition(code) {
  const numeric = Number(code);
  return {
    text: textForWmoCode(numeric),
    icon: iconForWmoCode(numeric),
    icon_url: null,
    code: Number.isFinite(numeric) ? numeric : null,
  };
}

function at(list, index) {
  return Array.isArray(list) ? list[index] : undefined;
}

export function normaliseOpenMeteo(raw, { days = 7, requested = {} } = {}) {
  if (!raw || raw.error) {
    throw providerError('open-meteo', { message: raw?.reason || 'Malformed forecast response' });
  }
  const cur = raw.current || {};
  const timezone = raw.timezone || 'UTC';
  const hourly = raw.hourly || {};
  const daily = raw.daily || {};

  const currentLocal = cur.time || null;
  const currentHourKey = currentLocal ? `${currentLocal.slice(0, 13)}:00` : null;

  const hourTimes = Array.isArray(hourly.time) ? hourly.time : [];
  const startIndex = currentHourKey ? Math.max(0, hourTimes.indexOf(currentHourKey)) : 0;
  const hours = [];
  for (let i = startIndex; i < hourTimes.length && hours.length < 24; i += 1) {
    const localTime = hourTimes[i];
    hours.push({
      time: localToUtcIso(localTime, timezone) || isoFromEpochSeconds(Date.parse(`${localTime}Z`) / 1000),
      local_time: localTime,
      temperature_c: round(at(hourly.temperature_2m, i)),
      feels_like_c: round(at(hourly.apparent_temperature, i)),
      precipitation_probability: round(at(hourly.precipitation_probability, i), 0) ?? 0,
      precipitation_mm: round(at(hourly.precipitation, i)),
      wind_speed_kmh: round(at(hourly.wind_speed_10m, i)),
      humidity_percent: round(at(hourly.relative_humidity_2m, i), 0),
      is_day: at(hourly.is_day, i) === 1,
      condition: wmoCondition(at(hourly.weather_code, i)),
    });
  }

  const dayDates = Array.isArray(daily.time) ? daily.time : [];
  const weeklyDays = dayDates.slice(0, days).map((date, i) => ({
    date,
    min_c: round(at(daily.temperature_2m_min, i)),
    max_c: round(at(daily.temperature_2m_max, i)),
    avg_c: null,
    condition: wmoCondition(at(daily.weather_code, i)),
    precipitation_probability: round(at(daily.precipitation_probability_max, i), 0) ?? 0,
    precipitation_mm: round(at(daily.precipitation_sum, i)),
    max_wind_kmh: round(at(daily.wind_speed_10m_max, i)),
    avg_humidity_percent: round(at(daily.relative_humidity_2m_mean, i), 0),
    uv_index: round(at(daily.uv_index_max, i)),
    sunrise: at(daily.sunrise, i) ? String(at(daily.sunrise, i)).slice(11, 16) : null,
    sunset: at(daily.sunset, i) ? String(at(daily.sunset, i)).slice(11, 16) : null,
  }));

  return {
    location: {
      name: requested.name || 'Current location',
      region: '',
      country: '',
      lat: round(raw.latitude ?? requested.lat, 4),
      lon: round(raw.longitude ?? requested.lon, 4),
      timezone,
      localtime: currentLocal,
      localtime_epoch: currentLocal ? Math.floor((Date.parse(localToUtcIso(currentLocal, timezone) || Date.now()) / 1000)) : null,
    },
    current: {
      temperature_c: round(cur.temperature_2m),
      feels_like_c: round(cur.apparent_temperature),
      humidity_percent: round(cur.relative_humidity_2m, 0),
      wind_speed_kmh: round(cur.wind_speed_10m),
      wind_gust_kmh: round(cur.wind_gusts_10m),
      wind_direction: degreesToCompass(cur.wind_direction_10m),
      wind_degree: round(cur.wind_direction_10m, 0),
      pressure_mb: round(cur.pressure_msl),
      uv_index: round(at(daily.uv_index_max, 0)),
      visibility_km: null,
      precipitation_mm: round(cur.precipitation),
      cloud_percent: round(cur.cloud_cover, 0),
      condition: wmoCondition(cur.weather_code),
      is_day: cur.is_day === 1,
      observed_at: localToUtcIso(currentLocal, timezone),
      observed_at_local: currentLocal,
    },
    hourly: { hours },
    weekly: { days: weeklyDays },
    alerts: {
      available: false,
      coverage: 'unavailable',
      items: [],
      note: 'Open-Meteo does not provide weather alerts.',
    },
  };
}
