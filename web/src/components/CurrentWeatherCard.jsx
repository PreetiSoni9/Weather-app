import { WeatherIcon } from './WeatherIcon.jsx';
import { UiIcon } from './UiIcon.jsx';
import { formatTemp, formatWind, formatLocalDateTime, relativeAge, localHourLabel } from '../lib/format.js';

function uvLabel(value) {
  if (value === null || value === undefined) return '';
  if (value < 3) return 'Low';
  if (value < 6) return 'Moderate';
  if (value < 8) return 'High';
  if (value < 11) return 'Very high';
  return 'Extreme';
}

function Stat({ icon, label, value, hint }) {
  return (
    <div className="group rounded-2xl border border-sky-200/10 bg-[#06142f]/45 px-4 py-3.5 transition hover:border-sky-300/25 hover:bg-sky-400/[0.06]">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
        <UiIcon name={icon} className="h-3.5 w-3.5 text-sky-300/80" />
        {label}
      </dt>
      <dd className="mt-1.5 text-base font-semibold text-white">
        {value}
        {hint && <span className="ml-1.5 text-xs font-normal text-slate-400">{hint}</span>}
      </dd>
    </div>
  );
}

export function CurrentWeatherCard({ current, location, days, meta, unit, displayName, source }) {
  const today = days?.[0];
  const observedTime = current.observed_at_local ? localHourLabel(current.observed_at_local) : null;
  const updatedText = meta?.age_seconds !== null && meta?.age_seconds !== undefined ? relativeAge(meta.age_seconds) : null;

  const placeParts = [];
  if (source === 'geo' && location?.name && !/^(current location|selected location)$/i.test(location.name)) {
    placeParts.push(`Near ${location.name}`);
  }
  if (location?.region) placeParts.push(location.region);
  if (location?.country) placeParts.push(location.country);
  const placeLine = [...new Set(placeParts)].join(', ');

  const conditionTitle = current.condition?.text || 'Current conditions';

  return (
    <section className="card animate-fade-up" aria-labelledby="current-heading">
      <div className="relative p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl"
        />

        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1
                id="current-heading"
                className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 ring-1 ring-sky-300/20">
                  <UiIcon name="mapPin" className="h-5 w-5 text-sky-300" />
                </span>
                <span className="truncate">{displayName || location?.name || 'Weather'}</span>
              </h1>
              {placeLine && <p className="mt-2 pl-[2.9rem] text-sm text-slate-300">{placeLine}</p>}
            </div>
            {location?.localtime && (
              <span className="chip" title="Local time at this location">
                <UiIcon name="clock" className="h-3.5 w-3.5 text-sky-300" />
                {formatLocalDateTime(location.localtime)}
              </span>
            )}
          </div>

          <div className="mt-7 flex items-center justify-between gap-4 sm:mt-9">
            <div className="min-w-0">
              <p className="text-7xl leading-[0.9] font-extralight tracking-[-0.055em] text-white sm:text-[7.5rem]">
                {formatTemp(current.temperature_c, unit)}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <p className="text-lg font-semibold text-sky-50 sm:text-xl">{conditionTitle}</p>
                {today && (
                  <span className="chip tabular-nums">
                    <UiIcon name="thermometer" className="h-3.5 w-3.5 text-sky-300" />H {formatTemp(today.max_c, unit)}
                    <span className="mx-0.5 text-sky-200/40" aria-hidden="true">
                      /
                    </span>
                    L {formatTemp(today.min_c, unit)}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm text-slate-300">Feels like {formatTemp(current.feels_like_c, unit)}</p>
            </div>

            <div className="relative flex shrink-0 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute h-32 w-32 rounded-full bg-sky-400/15 blur-2xl sm:h-44 sm:w-44"
              />
              <WeatherIcon
                icon={current.condition?.icon}
                isDay={current.is_day !== false}
                title={conditionTitle}
                className="relative h-28 w-28 drop-shadow-[0_12px_38px_rgba(56,189,248,0.4)] sm:h-40 sm:w-40"
              />
            </div>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat
              icon="droplet"
              label="Humidity"
              value={current.humidity_percent !== null ? `${current.humidity_percent}%` : '–'}
            />
            <Stat
              icon="wind"
              label="Wind"
              value={formatWind(current.wind_speed_kmh, unit)}
              hint={current.wind_direction || undefined}
            />
            <Stat
              icon="gauge"
              label="Pressure"
              value={current.pressure_mb !== null ? `${Math.round(current.pressure_mb)} hPa` : '–'}
            />
            <Stat
              icon="sun"
              label="UV index"
              value={current.uv_index !== null && current.uv_index !== undefined ? current.uv_index : '–'}
              hint={uvLabel(current.uv_index)}
            />
            <Stat
              icon="eye"
              label="Visibility"
              value={current.visibility_km !== null && current.visibility_km !== undefined ? `${current.visibility_km} km` : '–'}
            />
            <Stat
              icon="umbrella"
              label="Precipitation"
              value={current.precipitation_mm !== null && current.precipitation_mm !== undefined ? `${current.precipitation_mm} mm` : '–'}
            />
          </dl>
        </div>
      </div>

      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-sky-200/10 bg-[#030d24]/55 px-6 py-3.5 text-xs text-slate-400 sm:px-8">
        <span className="inline-flex items-center gap-1.5">
          <UiIcon name="clock" className="h-3.5 w-3.5 text-sky-300/70" />
          Updated {updatedText || 'recently'}
          {observedTime && <span className="text-slate-400">· observed {observedTime} local</span>}
        </span>
        {meta?.provider_label && <span className="text-slate-400">via {meta.provider_label}</span>}
        {meta?.stale && (
          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-medium text-amber-200">
            Showing last saved data — live provider unavailable
          </span>
        )}
        {meta?.cached && !meta?.stale && (
          <span
            className="rounded-full border border-sky-200/15 bg-sky-400/10 px-2 py-0.5 font-medium text-sky-100"
            title="Served from a short-lived cache to reduce provider load"
          >
            Cached
          </span>
        )}
      </div>
    </section>
  );
}
