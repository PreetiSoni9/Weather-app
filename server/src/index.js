import { createAppFromConfig } from './bootstrap.js';

const { app, config, providers } = createAppFromConfig();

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
