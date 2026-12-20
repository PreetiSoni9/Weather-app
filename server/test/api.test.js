import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/errors.js';

function makeApp(overrides = {}) {
  const bundle = {
    location: { name: 'Bengaluru', region: 'Karnataka', country: 'India', lat: 12.97, lon: 77.59, timezone: 'Asia/Kolkata', localtime: '2026-12-20T15:30', localtime_epoch: 1 },
    current: { temperature_c: 26.3, feels_like_c: 25.3, humidity_percent: 42, wind_speed_kmh: 11.9, condition: { text: 'Overcast', icon: 'cloudy', code: 3 }, is_day: true, updated_at: '2026-12-20T10:00:00.000Z' },
    hourly: { hours: Array.from({ length: 24 }, (_, i) => ({ local_time: `2026-12-20T${String(i).padStart(2, '0')}:00`, temperature_c: 20 + i })) },
    weekly: { days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-2${i}`, min_c: 17, max_c: 27 })) },
    alerts: { available: true, coverage: 'available', provider: 'FakeAlerts', items: [], note: null },
    meta: { provider: 'fake', cached: false, stale: false, fetched_at: '2026-12-20T00:00:00.000Z' },
  };

  const weatherService = {
    providerId: 'fake',
    async getBundle() {
      return bundle;
    },
  };
  const geocodingService = {
    async search(q) {
      return { query: q, results: [{ id: 'x', name: 'Bengaluru', region: 'Karnataka', country: 'India', lat: 12.97, lon: 77.59 }] };
    },
  };

  const config = { allowedOrigins: [], rateLimitPerMinute: 1000, webDist: '/nonexistent-dist', forecastDays: 7, weatherapiKey: null, nwsAlertsEnabled: true };
  const app = createApp({ config, weatherService, geocodingService, logger: { warn() {}, error() {} }, ...overrides });
  return app;
}

async function withServer(app, fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health reports service status', async () => {
  await withServer(makeApp(), async (base) => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.provider, 'fake');
  });
});

test('GET /api/weather/current returns location, current conditions and meta', async () => {
  await withServer(makeApp(), async (base) => {
    const res = await fetch(`${base}/api/weather/current?lat=12.97&lon=77.59`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.location.name, 'Bengaluru');
    assert.equal(body.current.temperature_c, 26.3);
    assert.equal(body.meta.provider, 'fake');
  });
});

test('GET /api/weather/hourly returns 24 hours and /weekly returns 7 days', async () => {
  await withServer(makeApp(), async (base) => {
    const hourly = await (await fetch(`${base}/api/weather/hourly?lat=12.97&lon=77.59`)).json();
    assert.equal(hourly.hours.length, 24);
    const weekly = await (await fetch(`${base}/api/weather/weekly?lat=12.97&lon=77.59`)).json();
    assert.equal(weekly.days.length, 7);
  });
});

test('GET /api/alerts returns the alerts block', async () => {
  await withServer(makeApp(), async (base) => {
    const res = await fetch(`${base}/api/alerts?lat=12.97&lon=77.59`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.alerts.available, true);
    assert.equal(body.alerts.provider, 'FakeAlerts');
  });
});

test('GET /api/location/search returns matching locations', async () => {
  await withServer(makeApp(), async (base) => {
    const res = await fetch(`${base}/api/location/search?q=Bengaluru`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.count, 1);
    assert.equal(body.results[0].name, 'Bengaluru');
  });
});

test('rejects missing/out-of-range coordinates with a 400 and field details', async () => {
  await withServer(makeApp(), async (base) => {
    const missing = await fetch(`${base}/api/weather/current`);
    assert.equal(missing.status, 400);
    const missingBody = await missing.json();
    assert.equal(missingBody.error.code, 'bad_request');
    assert.ok(missingBody.error.details.some((d) => d.field === 'lat'));

    const outOfRange = await fetch(`${base}/api/weather/current?lat=200&lon=77`);
    assert.equal(outOfRange.status, 400);
    const body = await outOfRange.json();
    assert.match(body.error.details[0].message, /between -90 and 90/);
  });
});

test('rejects non-numeric and search queries that are too short', async () => {
  await withServer(makeApp(), async (base) => {
    const nan = await fetch(`${base}/api/weather/hourly?lat=abc&lon=10`);
    assert.equal(nan.status, 400);
    const short = await fetch(`${base}/api/location/search?q=a`);
    assert.equal(short.status, 400);
    const empty = await fetch(`${base}/api/location/search`);
    assert.equal(empty.status, 400);
  });
});

test('unknown API routes return a JSON 404 (never the SPA shell)', async () => {
  await withServer(makeApp(), async (base) => {
    const res = await fetch(`${base}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error.code, 'not_found');
  });
});

test('provider failures surface as a JSON 502 with a stable error code', async () => {
  const failing = {
    providerId: 'fake',
    async getBundle() {
      throw new AppError('upstream down', { status: 502, code: 'provider_error', details: { provider: 'fake' } });
    },
  };
  await withServer(makeApp({ weatherService: failing }), async (base) => {
    const res = await fetch(`${base}/api/weather/current?lat=1&lon=2`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error.code, 'provider_error');
    assert.equal(body.error.message, 'upstream down');
  });
});

test('unexpected errors return a generic 500 without leaking internals', async () => {
  const crashing = {
    providerId: 'fake',
    async getBundle() {
      throw new Error('database password is hunter2');
    },
  };
  await withServer(makeApp({ weatherService: crashing, logger: { warn() {}, error() {} } }), async (base) => {
    const res = await fetch(`${base}/api/weather/current?lat=1&lon=2`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.equal(body.error.code, 'internal_error');
    assert.doesNotMatch(JSON.stringify(body), /hunter2/);
  });
});
