const DAY0_START = Date.UTC(2026, 11, 20, 0, 0, 0) / 1000; // 2026-12-20T00:00:00Z
const HOUR = 3600;

function localStamp(hoursFromDayStart) {
  const d = new Date((DAY0_START + hoursFromDayStart * HOUR) * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:00`;
}

function makeHour(index) {
  return {
    time_epoch: DAY0_START + index * HOUR,
    time: localStamp(index),
    temp_c: 20 + (index % 12),
    temp_f: 68,
    is_day: index >= 6 && index < 18 ? 1 : 0,
    condition: { text: 'Partly cloudy', icon: '//cdn.weatherapi.com/weather/64x64/day/116.png', code: 1003 },
    wind_kph: 10.5,
    wind_degree: 90,
    wind_dir: 'E',
    pressure_mb: 1012,
    precip_mm: index % 5 === 0 ? 0.4 : 0,
    humidity: 60,
    cloud: 40,
    feelslike_c: 21,
    chance_of_rain: index % 5 === 0 ? 40 : 5,
    chance_of_snow: 0,
    uv: 3,
  };
}

function makeDay(dayIndex, date) {
  const hours = Array.from({ length: 24 }, (_, i) => makeHour(dayIndex * 24 + i));
  return {
    date,
    date_epoch: DAY0_START + dayIndex * 86400,
    day: {
      maxtemp_c: 27.5,
      mintemp_c: 17.2,
      avgtemp_c: 22.1,
      maxwind_kph: 14.0,
      totalprecip_mm: 1.2,
      avghumidity: 67,
      daily_chance_of_rain: 55,
      daily_chance_of_snow: 10,
      uv: 5.8,
      condition: { text: 'Patchy rain possible', icon: '//cdn.weatherapi.com/weather/64x64/day/176.png', code: 1063 },
    },
    astro: { sunrise: '06:36 AM', sunset: '05:58 PM' },
    hour: hours,
  };
}

/** Shapes mirror the live WeatherAPI forecast.json response (captured 2026-12-20). */
export function makeWeatherApiForecast({ withAlerts = undefined } = {}) {
  const dates = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
  const raw = {
    location: {
      name: 'Bangalore',
      region: 'Karnataka',
      country: 'India',
      lat: 12.98,
      lon: 77.58,
      tz_id: 'Asia/Kolkata',
      localtime_epoch: DAY0_START + 10 * HOUR + 1800,
      localtime: '2026-12-20 10:30',
    },
    current: {
      last_updated_epoch: DAY0_START + 10 * HOUR,
      last_updated: '2026-12-20 10:00',
      temp_c: 25.5,
      temp_f: 77.9,
      is_day: 1,
      condition: { text: 'Smoky haze', icon: '//cdn.weatherapi.com/weather/64x64/day/149.png', code: 1036 },
      wind_kph: 11.5,
      wind_degree: 77,
      wind_dir: 'ENE',
      pressure_mb: 1014,
      precip_mm: 0,
      humidity: 44,
      cloud: 100,
      feelslike_c: 24.5,
      vis_km: 10,
      uv: 1.5,
      gust_kph: 25.8,
    },
    forecast: {
      forecastday: dates.map((date, i) => makeDay(i, date)),
    },
  };
  if (withAlerts !== undefined) raw.forecast.alerts = withAlerts;
  return raw;
}

export const sampleWeatherApiAlert = {
  headline: 'Heat Advisory issued for Karnataka until 20:30 IST',
  severity: 'Moderate',
  urgency: 'Expected',
  areas: 'Bangalore, Mysore',
  category: 'Met',
  event: 'Heat Advisory',
  effective: '2026-12-20T08:00:00+05:30',
  expires: '2099-12-20T20:30:00+05:30',
  desc: 'Heat conditions expected across the region.',
  instruction: 'Stay hydrated and avoid direct sun between 12:00 and 15:00.',
  note: 'India Meteorological Department',
};

/** Shapes mirror Open-Meteo /v1/forecast with hourly arrays. */
export function makeOpenMeteoForecast() {
  const hourlyTime = [];
  for (let i = 0; i < 48; i += 1) {
    const d = new Date(DAY0_START * 1000 + i * HOUR * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    hourlyTime.push(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:00`);
  }
  const dayDates = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
  return {
    latitude: 12.97,
    longitude: 77.56,
    timezone: 'Asia/Kolkata',
    current: {
      time: '2026-12-20T15:30',
      interval: 900,
      temperature_2m: 26.3,
      relative_humidity_2m: 42,
      apparent_temperature: 25.3,
      is_day: 1,
      precipitation: 0,
      weather_code: 3,
      cloud_cover: 100,
      pressure_msl: 1014.5,
      wind_speed_10m: 11.9,
      wind_direction_10m: 72,
      wind_gusts_10m: 34.6,
    },
    hourly: {
      time: hourlyTime,
      temperature_2m: hourlyTime.map((_, i) => 20 + (i % 10)),
      apparent_temperature: hourlyTime.map((_, i) => 19 + (i % 10)),
      precipitation_probability: hourlyTime.map((_, i) => (i % 3 === 0 ? 25 : 0)),
      precipitation: hourlyTime.map(() => 0),
      weather_code: hourlyTime.map((_, i) => (i % 2 === 0 ? 3 : 61)),
      wind_speed_10m: hourlyTime.map(() => 11.9),
      relative_humidity_2m: hourlyTime.map(() => 42),
      is_day: hourlyTime.map((_, i) => (i % 24 >= 6 && i % 24 < 18 ? 1 : 0)),
    },
    daily: {
      time: dayDates,
      weather_code: [3, 61, 0, 2, 80, 95, 1],
      temperature_2m_max: [27.2, 26.1, 28.0, 27.5, 25.9, 24.8, 27.0],
      temperature_2m_min: [17.3, 16.8, 17.9, 18.2, 17.1, 16.5, 17.4],
      precipitation_sum: [0, 3.2, 0, 0, 1.1, 6.4, 0],
      precipitation_probability_max: [0, 70, 5, 10, 55, 85, 15],
      wind_speed_10m_max: [12.4, 15.1, 11.0, 10.2, 18.3, 22.0, 13.0],
      uv_index_max: [4.6, 3.1, 6.0, 5.5, 2.0, 1.0, 5.8],
      sunrise: ['2026-12-20T06:36', '2026-12-21T06:37', '2026-12-22T06:37', '2026-12-23T06:38', '2026-12-24T06:38', '2026-12-25T06:39', '2026-12-26T06:39'],
      sunset: ['2026-12-20T17:58', '2026-12-21T17:59', '2026-12-22T17:59', '2026-12-23T18:00', '2026-12-24T18:00', '2026-12-25T18:01', '2026-12-26T18:01'],
    },
  };
}

export const sampleNwsResponse = {
  features: [
    {
      properties: {
        id: 'urn:oid:2.49.0.1.840.0.abc123',
        areaDesc: 'Cleveland, OK; McClain, OK',
        event: 'Tornado Warning',
        headline: 'Tornado Warning issued December 20 at 4:00PM CST until December 20 at 5:00PM CST by NWS Norman OK',
        severity: 'Extreme',
        certainty: 'Observed',
        urgency: 'Immediate',
        category: 'Met',
        effective: '2026-12-20T16:00:00-06:00',
        onset: '2026-12-20T16:00:00-06:00',
        expires: '2099-12-20T17:00:00-06:00',
        ends: '2099-12-20T17:00:00-06:00',
        status: 'Actual',
        messageType: 'Alert',
        senderName: 'NWS Norman OK',
        description: 'At 4:00 PM CST, a confirmed tornado was located near Noble, moving northeast at 30 mph.',
        instruction: 'TAKE COVER NOW! Move to an interior room on the lowest floor of a sturdy building.',
      },
    },
    {
      properties: {
        id: 'urn:oid:2.49.0.1.840.0.test',
        areaDesc: 'Test County',
        event: 'Test Alert',
        severity: 'Minor',
        expires: '2099-12-20T17:00:00-06:00',
        status: 'Test',
        messageType: 'Alert',
      },
    },
    {
      properties: {
        id: 'urn:oid:2.49.0.1.840.0.expired',
        areaDesc: 'Old County',
        event: 'Expired Flood Advisory',
        severity: 'Minor',
        expires: '2020-01-01T00:00:00Z',
        status: 'Actual',
        messageType: 'Alert',
      },
    },
  ],
};
