/**
 * Resolves official severe-weather alerts for a coordinate.
 *
 * Providers are tried in order of preference; a provider that does not cover
 * the coordinate (or fails) is skipped. If none can provide data the result
 * is an explicit, honest "unavailable" state — never an invented warning.
 */
export function createAlertsService({ providers = [], cache, ttlMs = 5 * 60 * 1000, logger = console }) {
  const availableProviders = providers.filter(Boolean);

  function keyFor(lat, lon) {
    return `alerts:${providers.map((p) => p.id).join('+')}:${Number(lat).toFixed(3)}:${Number(lon).toFixed(3)}`;
  }

  async function getAlerts({ lat, lon, skip = [] }) {
    const key = keyFor(lat, lon);
    const cached = cache.get(key);
    if (cached) return { ...cached, cached: true };

    let firstUnavailable = null;

    for (const provider of availableProviders) {
      if (skip.includes(provider.id)) continue;
      if (provider.covers && !provider.covers({ lat, lon })) continue;
      try {
        const result = await provider.fetchAlerts({ lat, lon });
        if (result?.available) {
          const stored = { ...result, cached: false };
          cache.set(key, stored);
          return stored;
        }
        firstUnavailable ??= result;
      } catch (err) {
        logger.warn?.(`[alerts] ${provider.id} failed for ${lat},${lon}: ${err?.message}`);
      }
    }

    if (firstUnavailable) {
      // Do not cache hard "unavailable" outcomes for long — a provider may recover.
      return { ...firstUnavailable, cached: false };
    }

    const stale = cache.getStale(key);
    if (stale) return { ...stale, cached: true, stale: true };

    return {
      available: false,
      coverage: availableProviders.length ? 'unavailable' : 'not_configured',
      provider: null,
      items: [],
      note: availableProviders.length
        ? 'No configured alert provider covers this region.'
        : 'No alert provider is configured.',
      cached: false,
    };
  }

  return { getAlerts, providerIds: availableProviders.map((p) => p.id) };
}
