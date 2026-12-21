import { useRef } from 'react';
import { WeatherIcon } from './WeatherIcon.jsx';
import { UiIcon } from './UiIcon.jsx';
import { formatTemp, localHourLabel } from '../lib/format.js';

function weekdayOf(localIso) {
  const datePart = (localIso || '').split('T')[0];
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

export function HourlyForecast({ hours = [], unit }) {
  const scroller = useRef(null);

  function scrollBy(direction) {
    scroller.current?.scrollBy({ left: direction * 300, behavior: 'smooth' });
  }

  return (
    <section className="card animate-fade-up p-6 sm:p-8" aria-labelledby="hourly-heading">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/15 bg-sky-400/10 text-sky-300">
            <UiIcon name="clock" className="h-5 w-5" />
          </span>
          <div>
            <h2 id="hourly-heading" className="text-lg font-semibold text-white">
              Next 24 hours
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">Hourly forecast · local time at this location</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => scrollBy(-1)} aria-label="Scroll hourly forecast left" className="btn-glass p-2">
            <UiIcon name="chevronLeft" className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => scrollBy(1)} aria-label="Scroll hourly forecast right" className="btn-glass p-2">
            <UiIcon name="chevronRight" className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ul
        ref={scroller}
        tabIndex={0}
        aria-label="Hourly forecast for the next 24 hours, scroll horizontally"
        className="hourly-scroll -mx-2 mt-5 flex snap-x gap-1.5 overflow-x-auto rounded-2xl px-2 pt-1 pb-3"
      >
        {hours.map((hour, index) => {
          const isNow = index === 0;
          const hourLabel = localHourLabel(hour.local_time);
          const isMidnight = hourLabel === '00:00';
          const precip = hour.precipitation_probability;
          return (
            <li
              key={hour.time || hour.local_time || index}
              className={`flex w-[68px] shrink-0 snap-start flex-col items-center rounded-2xl px-2 py-3 text-center transition ${
                isNow
                  ? 'bg-linear-to-b from-sky-400/25 to-blue-500/10 shadow-[0_10px_30px_-16px_rgba(56,189,248,0.9)] ring-1 ring-sky-300/45'
                  : 'hover:bg-sky-300/[0.06]'
              }`}
              title={`${hour.condition?.text || ''}${hour.condition?.text ? ' · ' : ''}${formatTemp(hour.temperature_c, unit)}`}
            >
              <span className="h-4 text-[10px] font-semibold tracking-wide text-sky-300 uppercase">
                {isMidnight ? weekdayOf(hour.local_time) : ''}
              </span>
              <span className={`text-xs font-medium ${isNow ? 'text-sky-100' : 'text-slate-300'}`}>
                {isNow ? 'Now' : hourLabel}
              </span>
              <WeatherIcon icon={hour.condition?.icon} isDay={hour.is_day} className="my-2 h-9 w-9" />
              <span className="text-base font-semibold text-white tabular-nums">{formatTemp(hour.temperature_c, unit)}</span>
              <span
                className={`mt-1.5 flex h-5 items-center gap-0.5 text-[11px] tabular-nums ${precip > 0 ? 'text-sky-300' : 'text-transparent select-none'}`}
              >
                <UiIcon name="droplet" className="h-3 w-3" />
                {precip > 0 ? `${precip}%` : '0%'}
                <span className="sr-only">{precip > 0 ? 'chance of precipitation' : 'no precipitation expected'}</span>
              </span>
            </li>
          );
        })}
      </ul>

      {hours.length === 0 && <p className="mt-4 text-sm text-slate-400">Hourly forecast is not available for this location.</p>}
    </section>
  );
}
