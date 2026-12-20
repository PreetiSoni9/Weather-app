import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseForecast, normaliseAlerts, to24Hour } from '../src/providers/weatherapi.js';
import { makeWeatherApiForecast, sampleWeatherApiAlert } from './fixtures/index.js';

test('normaliseForecast maps current conditions to the WeatherWise schema', () => {
  const result = normaliseForecast(makeWeatherApiForecast());
  assert.equal(result.location.name, 'Bangalore');
  assert.equal(result.location.timezone, 'Asia/Kolkata');
  assert.equal(result.location.localtime, '2026-12-20T10:30');

  const c = result.current;
  assert.equal(c.temperature_c, 25.5);
  assert.equal(c.feels_like_c, 24.5);
  assert.equal(c.humidity_percent, 44);
  assert.equal(c.wind_speed_kmh, 11.5);
  assert.equal(c.wind_direction, 'ENE');
  assert.equal(c.condition.text, 'Smoky haze');
  assert.equal(c.condition.icon, 'cloudy');
  assert.equal(c.is_day, true);
  assert.equal(c.observed_at, '2026-12-20T10:00:00.000Z');
});

test('normaliseForecast returns the next 24 hours starting at the current hour', () => {
  const result = normaliseForecast(makeWeatherApiForecast());
  const hours = result.hourly.hours;
  assert.equal(hours.length, 24);
  assert.equal(hours[0].local_time, '2026-12-20T10:00');
  assert.equal(hours.at(-1).local_time, '2026-12-21T09:00');
  // 10:00 has no rain chance bump (index % 5 === 0 is 10 -> 40)
  assert.equal(hours[0].precipitation_probability, 40);
  assert.equal(hours[1].precipitation_probability, 5);
  assert.equal(hours[0].condition.text, 'Partly cloudy');
});

test('normaliseForecast returns seven daily entries with highs, lows and precipitation', () => {
  const result = normaliseForecast(makeWeatherApiForecast());
  const days = result.weekly.days;
  assert.equal(days.length, 7);
  assert.equal(days[0].date, '2026-12-20');
  assert.equal(days[0].min_c, 17.2);
  assert.equal(days[0].max_c, 27.5);
  // max of rain (55) and snow (10) probability
  assert.equal(days[0].precipitation_probability, 55);
  assert.equal(days[0].sunrise, '06:36');
  assert.equal(days[0].sunset, '17:58');
  assert.equal(days[6].date, '2026-12-26');
});

test('alerts: absent key reports coverage unavailable rather than "no alerts"', () => {
  const result = normaliseForecast(makeWeatherApiForecast());
  assert.equal(result.alerts.available, false);
  assert.equal(result.alerts.coverage, 'unavailable');
  assert.deepEqual(result.alerts.items, []);
  assert.match(result.alerts.note, /does not publish alerts/i);
});

test('alerts: empty list reports coverage available with zero items', () => {
  const result = normaliseForecast(makeWeatherApiForecast({ withAlerts: { alert: [] } }));
  assert.equal(result.alerts.available, true);
  assert.equal(result.alerts.coverage, 'available');
  assert.equal(result.alerts.items.length, 0);
});

test('alerts: active alert is normalised with severity, area, source and validity', () => {
  const alerts = normaliseAlerts({ alert: [sampleWeatherApiAlert] });
  assert.equal(alerts.available, true);
  assert.equal(alerts.items.length, 1);
  const a = alerts.items[0];
  assert.equal(a.event, 'Heat Advisory');
  assert.equal(a.severity, 'moderate');
  assert.equal(a.severity_label, 'Moderate');
  assert.equal(a.areas, 'Bangalore, Mysore');
  assert.equal(a.source, 'India Meteorological Department');
  assert.equal(a.effective, '2026-12-20T08:00:00+05:30');
  assert.equal(a.expires, '2099-12-20T20:30:00+05:30');
  assert.match(a.instruction, /Stay hydrated/);
  assert.equal(a.expired, false);
});

test('alerts: expired alerts are dropped and unknown severities are preserved honestly', () => {
  const expired = { ...sampleWeatherApiAlert, expires: '2020-01-01T00:00:00Z' };
  const odd = { ...sampleWeatherApiAlert, expires: '2099-01-01T00:00:00Z', severity: 'Catastrophic' };
  const alerts = normaliseAlerts({ alert: [expired, odd] });
  assert.equal(alerts.items.length, 1);
  assert.equal(alerts.items[0].severity, 'unknown');
  assert.equal(alerts.items[0].severity_label, 'Catastrophic');
});

test('to24Hour converts provider time strings', () => {
  assert.equal(to24Hour('06:36 AM'), '06:36');
  assert.equal(to24Hour('12:00 AM'), '00:00');
  assert.equal(to24Hour('12:30 PM'), '12:30');
  assert.equal(to24Hour('05:58 PM'), '17:58');
  assert.equal(to24Hour(null), null);
});

test('normaliseForecast converts a provider error payload into a 502 AppError', () => {
  assert.throws(
    () => normaliseForecast({ error: { code: 1006, message: 'No matching location found.' } }),
    (err) => err.status === 502 && err.code === 'provider_error',
  );
});
