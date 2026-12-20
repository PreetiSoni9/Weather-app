/**
 * City search with its own cache. Queries are normalised so "Bengaluru",
 * "bengaluru " and "BENGALURU" share one cache entry.
 */
export function createGeocodingService({ geocoder, cache, defaultLimit = 6, maxLimit = 10 }) {
  async function search(rawQuery, { limit = defaultLimit } = {}) {
    const query = String(rawQuery ?? '').trim().replace(/\s+/g, ' ');
    if (query.length < 2) return { query, results: [] };

    const key = `geo:${geocoder.id}:${query.toLowerCase()}`;
    let results = cache.get(key);

    if (!results) {
      const raw = await geocoder.search(query);
      const seen = new Set();
      results = raw
        .filter((r) => r && Number.isFinite(r.lat) && Number.isFinite(r.lon))
        .filter((r) => {
          const dedupe = `${r.name}|${r.region}|${r.country}`.toLowerCase();
          if (seen.has(dedupe)) return false;
          seen.add(dedupe);
          return true;
        });
      cache.set(key, results);
    }

    return { query, results: results.slice(0, Math.min(Math.max(limit, 1), maxLimit)) };
  }

  return { search, geocoderId: geocoder.id };
}
