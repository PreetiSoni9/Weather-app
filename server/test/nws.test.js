import test from 'node:test';
import assert from 'node:assert/strict';
import { isUsCoordinate, normaliseNwsAlerts } from '../src/providers/nws.js';
import { sampleNwsResponse } from './fixtures/index.js';

test('isUsCoordinate covers the US and territories but not other regions', () => {
  assert.equal(isUsCoordinate(35.47, -97.52), true); // Oklahoma
  assert.equal(isUsCoordinate(61.22, -149.9), true); // Anchorage
  assert.equal(isUsCoordinate(21.3, -157.85), true); // Honolulu
  assert.equal(isUsCoordinate(18.47, -66.1), true); // San Juan
  assert.equal(isUsCoordinate(12.97, 77.59), false); // Bengaluru
  assert.equal(isUsCoordinate(51.5, -0.12), false); // London
  assert.equal(isUsCoordinate(48.85, 2.35), false); // Paris
});

test('normaliseNwsAlerts maps official alerts and drops tests and expired warnings', () => {
  const result = normaliseNwsAlerts(sampleNwsResponse);
  assert.equal(result.available, true);
  assert.equal(result.coverage, 'available');
  assert.equal(result.items.length, 1);

  const a = result.items[0];
  assert.equal(a.event, 'Tornado Warning');
  assert.equal(a.severity, 'extreme');
  assert.equal(a.severity_label, 'Extreme');
  assert.equal(a.areas, 'Cleveland, OK; McClain, OK');
  assert.equal(a.source, 'NWS Norman OK');
  assert.equal(a.expires, '2099-12-20T17:00:00-06:00');
  assert.match(a.instruction, /TAKE COVER/);
  assert.equal(a.provider, 'NWS');
});

test('normaliseNwsAlerts handles an empty active-alert list as available with no items', () => {
  const result = normaliseNwsAlerts({ features: [] });
  assert.equal(result.available, true);
  assert.equal(result.coverage, 'available');
  assert.deepEqual(result.items, []);
});

test('normaliseNwsAlerts reports malformed payloads as unavailable', () => {
  const result = normaliseNwsAlerts(null);
  assert.equal(result.available, false);
  assert.equal(result.coverage, 'unavailable');
});
