const MAX_COORD_DECIMALS = 3; // ~100 m grid — good enough for a cache key

function cacheKey(providerId, lat, lon) {
  return `bundle:${providerId}:${Number(lat).toFixed(MAX_COORD_DECIMALS)}:${Number(lon).toFixed(MAX_COORD_DECIMALS)}`;
}

function withMeta(meta, patch = {}) {
  const base = { ...meta, ...patch };
  const fetchedAtMs = base.fetched_at ? Date.parse(base.fetched_at) : NaN;
  return {
    ...base,
    age_seconds: Number.isFinite(fetchedAtMs) ? Math.max(0, Math.round((Date.now() - fetchedAtMs) / 1000)) : null,
  };
}

/**
 * Coordinates provider calls, caching and graceful degradation.
 *
 * One normalised bundle (current + hourly + weekly + alerts) per coordinate
 * is cached and shared by the current/hourly/weekly/alerts endpoints, so the
 * weather provider is called once per location per TTL rather than four times.
 */
export function createWeatherService({ provider, alertsService, cache, forecastDays = 7, logger = console }) {
  const providerMeta = { provider: provider.id, provider_label: provider.label, forecast_days: forecastDays };

  async function resolveAlerts(bundle, lat, lon) {
    // Provider already supplied alert data (and has coverage) -> use it.
    if (bundle.alerts?.available) return bundle.alerts;
    if (!alertsService) {
      return bundle.alerts ?? { available: false, coverage: 'not_configured', provider: null, items: [], note: 'No alert provider is configured.' };
    }
    // Ask the dedicated alert service (e.g. WeatherAPI when the weather
    // provider is Open-Meteo, or NWS for US coordinates).
    const skip = provider.supportsAlerts ? [provider.id] : [];
    const fromService = await alertsService.getAlerts({ lat, lon, skip });
    if (fromService.available) return fromService;
    // If no configured provider covers the region, keep the provider-specific
    // reason from the weather bundle (e.g. "WeatherAPI does not publish
    // alerts for this region or plan").
    if (fromService.coverage === 'unavailable' && !fromService.provider && bundle.alerts) {
      return bundle.alerts;
    }
    return fromService;
  }

  async function getBundle({ lat, lon, name }) {
    const key = cacheKey(provider.id, lat, lon);
    const cached = cache.get(key);
    if (cached) {
      return { ...cached, meta: withMeta(cached.meta, { cached: true, stale: false }) };
    }

    try {
      const bundle = await provider.getBundle({ lat, lon, days: forecastDays, name });
      bundle.alerts = await resolveAlerts(bundle, lat, lon);

      const stored = {
        ...bundle,
        meta: withMeta({
          ...providerMeta,
          alerts_provider: bundle.alerts?.provider ?? null,
          alerts_coverage: bundle.alerts?.coverage ?? 'none',
          fetched_at: new Date().toISOString(),
          cached: false,
          stale: false,
        }),
      };
      cache.set(key, stored);
      return stored;
    } catch (err) {
      const stale = cache.getStale(key);
      if (stale) {
        logger.warn?.(`[weather] provider failed, serving stale data for ${key}: ${err?.message}`);
        return { ...stale, meta: withMeta(stale.meta, { cached: true, stale: true }) };
      }
      throw err;
    }
  }

  return { getBundle, providerId: provider.id, providerLabel: provider.label };
}
