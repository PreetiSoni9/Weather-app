import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

// Load root .env first; fall back to server/.env for overrides. Existing
// process.env values (e.g. from the hosting platform) always win.
const quiet = { quiet: true };
dotenv.config({ path: path.join(repoRoot, '.env'), ...quiet });
dotenv.config({ path: path.join(repoRoot, 'server/.env'), override: false, ...quiet });

function int(value, fallback) {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

function list(value) {
  return (value ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function loadConfig(env = process.env) {
  const weatherProvider = (env.WEATHER_PROVIDER || 'auto').toLowerCase();
  if (!['auto', 'weatherapi', 'open-meteo'].includes(weatherProvider)) {
    throw new Error(`WEATHER_PROVIDER must be one of: auto, weatherapi, open-meteo (got "${weatherProvider}")`);
  }

  const weatherapiKey = (env.WEATHERAPI_KEY || '').trim();
  if (weatherProvider === 'weatherapi' && !weatherapiKey) {
    throw new Error('WEATHER_PROVIDER=weatherapi requires WEATHERAPI_KEY to be set.');
  }

  return {
    nodeEnv: env.NODE_ENV || 'development',
    port: int(env.PORT, 3001),
    weatherProvider,
    weatherapiKey,
    forecastDays: Math.min(Math.max(int(env.FORECAST_DAYS, 7), 1), 7),
    cacheTtlMs: int(env.CACHE_TTL_SECONDS, 600) * 1000,
    geocodeCacheTtlMs: int(env.GEOCODE_CACHE_TTL_SECONDS, 3600) * 1000,
    requestTimeoutMs: int(env.REQUEST_TIMEOUT_MS, 8000),
    rateLimitPerMinute: int(env.RATE_LIMIT_PER_MINUTE, 60),
    allowedOrigins: list(env.ALLOWED_ORIGINS),
    repoRoot,
    webDist: path.join(repoRoot, 'web/dist'),
    weatherapiBase: env.WEATHERAPI_BASE_URL || 'https://api.weatherapi.com/v1',
    openMeteoBase: env.OPEN_METEO_BASE_URL || 'https://api.open-meteo.com/v1',
    openMeteoGeocodeBase: env.OPEN_METEO_GEOCODE_URL || 'https://geocoding-api.open-meteo.com/v1',
    // NOAA / National Weather Service — official alerts for US coordinates, no key needed.
    nwsAlertsEnabled: env.NWS_ALERTS_ENABLED !== 'false',
    nwsBase: env.NWS_BASE_URL || 'https://api.weather.gov',
    nwsUserAgent: env.NWS_USER_AGENT || 'WeatherWise/1.0 (weather app; contact: support@weatherwise.example)',
  };
}
