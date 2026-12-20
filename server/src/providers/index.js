import { createWeatherApiProvider } from './weatherapi.js';
import { createOpenMeteoProvider } from './open-meteo.js';
import { createNwsProvider } from './nws.js';

/**
 * Builds the provider adapters for the configured strategy.
 *
 * - `primary`        supplies current conditions, hourly and daily forecasts
 * - `alertProviders` ordered list of official alert sources (WeatherAPI, NWS)
 * - `geocoder`       resolves city search terms to coordinates
 */
export function createProviders(config, { fetchImpl = fetch } = {}) {
  const weatherapi = config.weatherapiKey
    ? createWeatherApiProvider({
        apiKey: config.weatherapiKey,
        baseUrl: config.weatherapiBase,
        timeoutMs: config.requestTimeoutMs,
        fetchImpl,
      })
    : null;

  const openMeteo = createOpenMeteoProvider({
    baseUrl: config.openMeteoBase,
    geocodeBaseUrl: config.openMeteoGeocodeBase,
    timeoutMs: config.requestTimeoutMs,
    fetchImpl,
  });

  const nws = config.nwsAlertsEnabled
    ? createNwsProvider({
        baseUrl: config.nwsBase,
        timeoutMs: config.requestTimeoutMs,
        fetchImpl,
        userAgent: config.nwsUserAgent,
      })
    : null;

  let primary;
  if (config.weatherProvider === 'weatherapi') primary = weatherapi;
  else if (config.weatherProvider === 'open-meteo') primary = openMeteo;
  else primary = weatherapi ?? openMeteo; // auto

  // Preferred order: WeatherAPI (when a key is configured), then NWS for US.
  const alertProviders = [weatherapi, nws].filter(Boolean);

  // Use the same provider for geocoding when possible so names match.
  const geocoder = primary === weatherapi ? weatherapi : openMeteo;

  return { primary, weatherapi, openMeteo, nws, alertProviders, geocoder };
}
