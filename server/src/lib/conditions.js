/**
 * Maps provider-specific condition codes to a small, stable set of semantic
 * icon keys the frontend knows how to draw. Keeps icon logic out of the UI.
 */

const WEATHERAPI_CODE_MAP = new Map([
  [1000, 'clear'],
  [1003, 'partly-cloudy'],
  [1006, 'cloudy'],
  [1009, 'cloudy'],
  [1030, 'fog'],
  [1135, 'fog'],
  [1147, 'fog'],
  [1063, 'drizzle'],
  [1150, 'drizzle'],
  [1153, 'drizzle'],
  [1072, 'sleet'],
  [1168, 'sleet'],
  [1171, 'sleet'],
  [1066, 'snow'],
  [1114, 'snow'],
  [1117, 'snow'],
  [1210, 'snow'],
  [1213, 'snow'],
  [1216, 'snow'],
  [1219, 'snow'],
  [1222, 'snow'],
  [1225, 'snow'],
  [1237, 'snow'],
  [1255, 'snow'],
  [1258, 'snow'],
  [1261, 'snow'],
  [1264, 'snow'],
  [1069, 'sleet'],
  [1204, 'sleet'],
  [1207, 'sleet'],
  [1249, 'sleet'],
  [1252, 'sleet'],
  [1087, 'thunder'],
  [1273, 'thunder'],
  [1276, 'thunder'],
  [1279, 'thunder'],
  [1282, 'thunder'],
  [1180, 'rain'],
  [1183, 'rain'],
  [1186, 'rain'],
  [1189, 'rain'],
  [1192, 'heavy-rain'],
  [1195, 'heavy-rain'],
  [1240, 'rain'],
  [1243, 'rain'],
  [1246, 'heavy-rain'],
]);

export function iconForWeatherApiCode(code) {
  return WEATHERAPI_CODE_MAP.get(code) ?? 'cloudy';
}

const WMO_CODE_MAP = new Map([
  [0, 'clear'],
  [1, 'partly-cloudy'],
  [2, 'partly-cloudy'],
  [3, 'cloudy'],
  [45, 'fog'],
  [48, 'fog'],
  [51, 'drizzle'],
  [53, 'drizzle'],
  [55, 'drizzle'],
  [56, 'sleet'],
  [57, 'sleet'],
  [61, 'rain'],
  [63, 'rain'],
  [65, 'heavy-rain'],
  [66, 'sleet'],
  [67, 'sleet'],
  [71, 'snow'],
  [73, 'snow'],
  [75, 'snow'],
  [77, 'snow'],
  [80, 'rain'],
  [81, 'rain'],
  [82, 'heavy-rain'],
  [85, 'snow'],
  [86, 'snow'],
  [95, 'thunder'],
  [96, 'thunder'],
  [99, 'thunder'],
]);

const WMO_TEXT = new Map([
  [0, 'Clear sky'],
  [1, 'Mainly clear'],
  [2, 'Partly cloudy'],
  [3, 'Overcast'],
  [45, 'Fog'],
  [48, 'Depositing rime fog'],
  [51, 'Light drizzle'],
  [53, 'Moderate drizzle'],
  [55, 'Dense drizzle'],
  [56, 'Light freezing drizzle'],
  [57, 'Dense freezing drizzle'],
  [61, 'Slight rain'],
  [63, 'Moderate rain'],
  [65, 'Heavy rain'],
  [66, 'Light freezing rain'],
  [67, 'Heavy freezing rain'],
  [71, 'Slight snow'],
  [73, 'Moderate snow'],
  [75, 'Heavy snow'],
  [77, 'Snow grains'],
  [80, 'Slight rain showers'],
  [81, 'Moderate rain showers'],
  [82, 'Violent rain showers'],
  [85, 'Slight snow showers'],
  [86, 'Heavy snow showers'],
  [95, 'Thunderstorm'],
  [96, 'Thunderstorm with slight hail'],
  [99, 'Thunderstorm with heavy hail'],
]);

export function iconForWmoCode(code) {
  return WMO_CODE_MAP.get(code) ?? 'cloudy';
}

export function textForWmoCode(code) {
  return WMO_TEXT.get(code) ?? 'Unknown conditions';
}

/** Round to a fixed number of decimals, guarding against null/NaN from providers. */
export function round(value, decimals = 1) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

export function isoFromEpochSeconds(epoch) {
  const n = Number(epoch);
  return Number.isFinite(n) ? new Date(n * 1000).toISOString() : null;
}
