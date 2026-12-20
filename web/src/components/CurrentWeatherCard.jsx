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
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
        <UiIcon name={icon} className="h-3.5 w-3.5" />
        {label}
      </dt>
      <dd className="mt-1 text-base font-semibold text-slate-100">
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
    <section className="card animate-fade-up overflow-hidden" aria-labelledby="current-heading">
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 id="current-heading" className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              <UiIcon name="mapPin" className="h-6 w-6 shrink-0 text-sky-300" />
              <span className="truncate">{displayName || location?.name || 'Weather'}</span>
            </h1>
            {placeLine && <p className="mt-1 text-sm text-slate-300">{placeLine}</p>}
          </div>
          {location?.localtime && (
            <span className="chip" title="Local time at this location">
              <UiIcon name="clock" className="h-3.5 w-3.5" />
              {formatLocalDateTime(location.localtime)}
            </span>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-4 sm:mt-8">
          <div className="min-w-0">
            <p className="flex items-start text-7xl leading-none font-extralight tracking-tighter text-white sm:text-8xl">
              {formatTemp(current.temperature_c, unit)}
            </p>
            <p className="mt-4 text-lg font-semibold text-slate-100 sm:text-xl">{conditionTitle}</p>
            <p className="mt-1 text-sm text-slate-300">
              Feels like {formatTemp(current.feels_like_c, unit)}
              {today && (
                <>
                  <span className="mx-2 text-slate-400" aria-hidden="true">·</span>
                  H {formatTemp(today.max_c, unit)} <span className="text-slate-400" aria-hidden="true">/</span> L {formatTemp(today.min_c, unit)}
                </>
              )}
            </p>
          </div>
          <WeatherIcon
            icon={current.condition?.icon}
            isDay={current.is_day !== false}
            title={conditionTitle}
            className="h-28 w-28 shrink-0 drop-shadow-[0_8px_24px_rgba(125,211,252,0.25)] sm:h-36 sm:w-36"
          />
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Stat icon="droplet" label="Humidity" value={current.humidity_percent !== null ? `${current.humidity_percent}%` : '–'} />
          <Stat
            icon="wind"
            label="Wind"
            value={formatWind(current.wind_speed_kmh, unit)}
            hint={current.wind_direction || undefined}
          />
          <Stat icon="gauge" label="Pressure" value={current.pressure_mb !== null ? `${Math.round(current.pressure_mb)} hPa` : '–'} />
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

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 bg-black/15 px-6 py-3 text-xs text-slate-400 sm:px-8">
        <span className="inline-flex items-center gap-1.5">
          <UiIcon name="clock" className="h-3.5 w-3.5" />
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
          <span className="rounded-full bg-white/10 px-2 py-0.5 font-medium text-slate-300" title="Served from a short-lived cache to reduce provider load">
            Cached
          </span>
        )}
      </div>
    </section>
  );
}
