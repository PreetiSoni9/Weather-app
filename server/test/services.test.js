import test from 'node:test';
import assert from 'node:assert/strict';
import { TtlCache } from '../src/lib/cache.js';
import { createWeatherService } from '../src/services/weather.service.js';
import { createAlertsService } from '../src/services/alerts.service.js';

const silentLogger = { warn() {}, error() {}, log() {} };

function makeClock(start = 1_000_000) {
  let now = start;
  return { now: () => now, advance: (ms) => { now += ms; } };
}

function makeBundle(overrides = {}) {
  return {
    location: { name: 'Testville', lat: 1, lon: 2, timezone: 'UTC', localtime: '2026-12-20T10:00', region: '', country: '' },
    current: { temperature_c: 20 },
    hourly: { hours: [{ local_time: '2026-12-20T10:00', temperature_c: 20 }] },
    weekly: { days: [{ date: '2026-12-20', min_c: 10, max_c: 22 }] },
    alerts: { available: false, coverage: 'unavailable', provider: 'FakeProvider', items: [], note: null },
    ...overrides,
  };
}

function makeProvider(impl, { supportsAlerts = false } = {}) {
  const state = { calls: 0 };
  return {
    state,
    provider: {
      id: 'fake',
      label: 'FakeProvider',
      supportsAlerts,
      async getBundle(args) {
        state.calls += 1;
        return impl(args);
      },
    },
  };
}

test('caches the bundle per rounded coordinate and marks cache hits', async () => {
  const { provider, state } = makeProvider(async () => makeBundle());
  const service = createWeatherService({ provider, cache: new TtlCache({ ttlMs: 60_000 }), logger: silentLogger });

  const first = await service.getBundle({ lat: 12.97161, lon: 77.59461 });
  assert.equal(first.meta.cached, false);
  assert.equal(first.meta.provider, 'fake');

  // Slightly different decimals -> same cache entry (100 m grid).
  const second = await service.getBundle({ lat: 12.97199, lon: 77.59499 });
  assert.equal(second.meta.cached, true);
  assert.equal(state.calls, 1);
});

test('falls back to stale cached data when the provider later fails', async () => {
  const clock = makeClock();
  let fail = false;
  const { provider } = makeProvider(async () => {
    if (fail) throw Object.assign(new Error('upstream down'), { code: 'provider_error', status: 502 });
    return makeBundle();
  });
  const cache = new TtlCache({ ttlMs: 10_000, staleTtlMs: 600_000, now: clock.now });
  const service = createWeatherService({ provider, cache, logger: silentLogger });

  await service.getBundle({ lat: 1, lon: 2 });
  clock.advance(11_000); // entry is now expired but within the stale window
  fail = true;

  const result = await service.getBundle({ lat: 1, lon: 2 });
  assert.equal(result.meta.stale, true);
  assert.equal(result.meta.cached, true);
  assert.equal(result.current.temperature_c, 20);
});

test('rethrows the provider error when no stale copy exists', async () => {
  const { provider } = makeProvider(async () => {
    throw Object.assign(new Error('upstream down'), { code: 'provider_error', status: 502 });
  });
  const service = createWeatherService({ provider, cache: new TtlCache({ ttlMs: 10_000 }), logger: silentLogger });
  await assert.rejects(() => service.getBundle({ lat: 1, lon: 2 }), (err) => err.code === 'provider_error');
});

test('asks the alerts service when the weather provider has no alert data', async () => {
  const { provider } = makeProvider(async () => makeBundle());
  const alertsService = {
    async getAlerts({ lat, lon }) {
      return { available: true, coverage: 'available', provider: 'FakeAlerts', items: [{ id: 'a1', event: 'Storm' }], note: null };
    },
  };
  const service = createWeatherService({ provider, alertsService, cache: new TtlCache(), logger: silentLogger });
  const bundle = await service.getBundle({ lat: 3, lon: 4 });
  assert.equal(bundle.alerts.provider, 'FakeAlerts');
  assert.equal(bundle.alerts.items.length, 1);
  assert.equal(bundle.meta.alerts_coverage, 'available');
  assert.equal(bundle.meta.alerts_provider, 'FakeAlerts');
});

test('keeps provider-supplied alerts and does not call the alerts service', async () => {
  const { provider } = makeProvider(
    async () => makeBundle({ alerts: { available: true, coverage: 'available', provider: 'FakeProvider', items: [], note: null } }),
    { supportsAlerts: true },
  );
  let called = 0;
  const alertsService = { async getAlerts() { called += 1; return null; } };
  const service = createWeatherService({ provider, alertsService, cache: new TtlCache(), logger: silentLogger });
  const bundle = await service.getBundle({ lat: 3, lon: 4 });
  assert.equal(called, 0);
  assert.equal(bundle.alerts.provider, 'FakeProvider');
});

test('alerts service skips providers that do not cover the coordinate and falls through', async () => {
  const calls = [];
  const regional = {
    id: 'regional',
    label: 'Regional Only',
    covers: ({ lat }) => lat < 0,
    async fetchAlerts() {
      calls.push('regional');
      return { available: true, coverage: 'available', provider: 'Regional Only', items: [], note: null };
    },
  };
  const fallback = {
    id: 'fallback',
    label: 'Fallback',
    covers: ({ lat }) => lat > 0,
    async fetchAlerts() {
      calls.push('fallback');
      return { available: true, coverage: 'available', provider: 'Fallback', items: [{ id: 'x' }], note: null };
    },
  };
  const service = createAlertsService({ providers: [regional, fallback], cache: new TtlCache(), logger: silentLogger });
  const result = await service.getAlerts({ lat: 10, lon: 10 });
  assert.deepEqual(calls, ['fallback']);
  assert.equal(result.provider, 'Fallback');
  assert.equal(result.items.length, 1);
});

test('keeps the provider-specific unavailability reason when no alert provider covers the region', async () => {
  const { provider } = makeProvider(
    async () =>
      makeBundle({
        alerts: { available: false, coverage: 'unavailable', provider: 'FakeProvider', items: [], note: 'FakeProvider does not publish alerts here.' },
      }),
    { supportsAlerts: true },
  );
  const alertsService = {
    async getAlerts() {
      return { available: false, coverage: 'unavailable', provider: null, items: [], note: 'No configured alert provider covers this region.' };
    },
  };
  const service = createWeatherService({ provider, alertsService, cache: new TtlCache(), logger: silentLogger });
  const bundle = await service.getBundle({ lat: 12.9, lon: 77.6 });
  assert.equal(bundle.alerts.provider, 'FakeProvider');
  assert.match(bundle.alerts.note, /does not publish alerts here/);
});

test('uses the alert service result when the weather provider has no alert data', async () => {
  const { provider } = makeProvider(async () => makeBundle());
  const alertsService = {
    async getAlerts() {
      return { available: true, coverage: 'available', provider: 'NWS', items: [], note: null };
    },
  };
  const service = createWeatherService({ provider, alertsService, cache: new TtlCache(), logger: silentLogger });
  const bundle = await service.getBundle({ lat: 35.4, lon: -97.5 });
  assert.equal(bundle.alerts.provider, 'NWS');
  assert.equal(bundle.meta.alerts_coverage, 'available');
});

test('alerts service reports not_configured when there are no alert providers', async () => {
  const service = createAlertsService({ providers: [], cache: new TtlCache(), logger: silentLogger });
  const result = await service.getAlerts({ lat: 10, lon: 10 });
  assert.equal(result.available, false);
  assert.equal(result.coverage, 'not_configured');
  assert.deepEqual(result.items, []);
});
