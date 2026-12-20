import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createProviders } from './providers/index.js';
import { createWeatherService } from './services/weather.service.js';
import { createAlertsService } from './services/alerts.service.js';
import { createGeocodingService } from './services/geocoding.service.js';
import { TtlCache } from './lib/cache.js';

const config = loadConfig();
const providers = createProviders(config);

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

const server = app.listen(config.port, () => {
  console.log(`WeatherWise API listening on http://localhost:${config.port}`);
  console.log(`  weather provider : ${providers.primary.label}`);
  console.log(`  geocoder         : ${providers.geocoder.label}`);
  console.log(`  alert providers  : ${providers.alertProviders.map((p) => p.label).join(', ') || 'none'}`);
  console.log(`  cache TTL        : ${Math.round(config.cacheTtlMs / 1000)}s`);
});

function shutdown(signal) {
  console.log(`\n${signal} received, closing server...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
