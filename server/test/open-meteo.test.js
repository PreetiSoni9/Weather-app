import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseOpenMeteo, degreesToCompass } from '../src/providers/open-meteo.js';
import { makeOpenMeteoForecast } from './fixtures/index.js';

test('normaliseOpenMeteo maps current conditions and converts local time to UTC', () => {
  const result = normaliseOpenMeteo(makeOpenMeteoForecast(), { requested: { lat: 12.97, lon: 77.59, name: 'Bengaluru' } });
  assert.equal(result.location.name, 'Bengaluru');
  assert.equal(result.location.timezone, 'Asia/Kolkata');
  assert.equal(result.current.temperature_c, 26.3);
  assert.equal(result.current.feels_like_c, 25.3);
  assert.equal(result.current.humidity_percent, 42);
  assert.equal(result.current.wind_speed_kmh, 11.9);
  assert.equal(result.current.wind_direction, 'ENE');
  assert.equal(result.current.condition.text, 'Overcast');
  assert.equal(result.current.condition.icon, 'cloudy');
  // 15:30 IST == 10:00 UTC
  assert.equal(result.current.observed_at, '2026-12-20T10:00:00.000Z');
});

test('normaliseOpenMeteo returns 24 upcoming hours from the current hour', () => {
  const result = normaliseOpenMeteo(makeOpenMeteoForecast());
  const hours = result.hourly.hours;
  assert.equal(hours.length, 24);
  assert.equal(hours[0].local_time, '2026-12-20T15:00');
  assert.equal(hours[0].time, '2026-12-20T09:30:00.000Z');
  assert.equal(hours.at(-1).local_time, '2026-12-21T14:00');
  // fixture alternates code 3 (overcast) on even indices and 61 (slight rain) on odd
  assert.equal(hours[0].condition.text, 'Slight rain');
  assert.equal(hours[0].condition.icon, 'rain');
  assert.equal(hours[1].condition.text, 'Overcast');
  assert.equal(hours[1].condition.icon, 'cloudy');
});

test('normaliseOpenMeteo maps seven daily entries and WMO condition codes', () => {
  const result = normaliseOpenMeteo(makeOpenMeteoForecast());
  const days = result.weekly.days;
  assert.equal(days.length, 7);
  assert.equal(days[0].min_c, 17.3);
  assert.equal(days[0].max_c, 27.2);
  assert.equal(days[1].precipitation_probability, 70);
  assert.equal(days[1].condition.icon, 'rain');
  assert.equal(days[5].condition.icon, 'thunder');
  assert.equal(days[0].sunrise, '06:36');
  assert.equal(days[0].sunset, '17:58');
});

test('normaliseOpenMeteo reports alerts as unavailable', () => {
  const result = normaliseOpenMeteo(makeOpenMeteoForecast());
  assert.equal(result.alerts.available, false);
  assert.equal(result.alerts.coverage, 'unavailable');
  assert.deepEqual(result.alerts.items, []);
});

test('degreesToCompass wraps correctly', () => {
  assert.equal(degreesToCompass(0), 'N');
  assert.equal(degreesToCompass(72), 'ENE');
  assert.equal(degreesToCompass(180), 'S');
  assert.equal(degreesToCompass(359), 'N');
  assert.equal(degreesToCompass(270), 'W');
});

test('normaliseOpenMeteo rejects malformed payloads', () => {
  assert.throws(() => normaliseOpenMeteo(null), (err) => err.code === 'provider_error');
});
