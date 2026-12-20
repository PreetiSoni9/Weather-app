import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createProviders } from './providers/index.js';
import { createWeatherService } from './services/weather.service.js';
import { createAlertsService } from './services/alerts.service.js';
import { createGeocodingService } from './services/geocoding.service.js';
import { TtlCache } from './lib/cache.js';

/**
 * Wires configuration, providers, caches and the Express app together.
 * Shared by the standalone server (src/index.js) and the Vercel serverless
 * entry point (api/index.js).
 */
export function createAppFromConfig(config = loadConfig(), options = {}) {
  const providers = createProviders(config, options);

  const alertsService = createAlertsService({
    providers: providers.alertProviders,
    cache: new TtlCache({ ttlMs: 5 * 60 * 1000, maxEntries: 300 }),
  });

  const weatherService = createWeatherService({
    provider: providers.primary,
    alertsService,
    cache: new TtlCache({ ttlMs: config.cacheTtlMs }),
    forecastDays: config.forecastDays,
  });

  const geocodingService = createGeocodingService({
    geocoder: providers.geocoder,
    cache: new TtlCache({ ttlMs: config.geocodeCacheTtlMs, maxEntries: 1000 }),
  });

  const app = createApp({ config, weatherService, geocodingService });

  return { app, config, providers, alertsService, weatherService, geocodingService };
}
