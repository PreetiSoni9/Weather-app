import { WeatherIcon } from './WeatherIcon.jsx';
import { UiIcon } from './UiIcon.jsx';
import { dayLabel, shortDate, formatTemp } from '../lib/format.js';

export function DailyForecast({ days = [], unit }) {
  const allMins = days.map((d) => d.min_c).filter((v) => typeof v === 'number');
  const allMaxs = days.map((d) => d.max_c).filter((v) => typeof v === 'number');
  const weekMin = allMins.length ? Math.min(...allMins) : 0;
  const weekMax = allMaxs.length ? Math.max(...allMaxs) : 1;
  const span = Math.max(weekMax - weekMin, 1);

  return (
    <section className="card animate-fade-up p-6 sm:p-8" aria-labelledby="daily-heading">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/15 bg-sky-400/10 text-sky-300">
            <UiIcon name="sun" className="h-5 w-5" />
          </span>
          <div>
            <h2 id="daily-heading" className="text-lg font-semibold text-white">
              7-day forecast
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">Highs &amp; lows, next 7 days</p>
          </div>
        </div>
      </div>

      {days.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">Daily forecast is not available for this location.</p>
      ) : (
        <ul className="mt-4 space-y-1">
          {days.map((day, index) => {
            const left = Math.max(0, Math.min(100, ((day.min_c - weekMin) / span) * 100));
            const width = Math.max(6, Math.min(100 - left, ((day.max_c - day.min_c) / span) * 100));
            const precip = day.precipitation_probability;
            const label = dayLabel(day.date, index);
            return (
              <li
                key={day.date || index}
                className={`flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-sky-300/[0.05] ${
                  index === 0 ? 'bg-sky-400/[0.06]' : ''
                }`}
              >
                <div className="w-[4.75rem] shrink-0 sm:w-24">
                  <p className={`text-sm font-semibold ${index === 0 ? 'text-sky-200' : 'text-slate-100'}`}>{label}</p>
                  <p className="text-xs text-slate-400">{shortDate(day.date)}</p>
                </div>

                <WeatherIcon icon={day.condition?.icon} isDay className="h-9 w-9 shrink-0" title={day.condition?.text} />

                <p className="hidden w-32 truncate text-sm text-slate-300 md:block" title={day.condition?.text}>
                  {day.condition?.text}
                </p>

                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="w-9 shrink-0 text-right text-sm text-slate-400 tabular-nums">{formatTemp(day.min_c, unit)}</span>
                  <div className="relative h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-sky-200/10" aria-hidden="true">
                    <div
                      className="absolute inset-y-0 rounded-full bg-linear-to-r from-blue-500 via-sky-400 to-cyan-300 shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                      style={{ left: `${left}%`, width: `${width}%` }}
                    />
                  </div>
                  <span className="w-9 shrink-0 text-sm font-semibold text-white tabular-nums">{formatTemp(day.max_c, unit)}</span>
                  <span className="sr-only">
                    Low {formatTemp(day.min_c, unit)}, high {formatTemp(day.max_c, unit)}
                  </span>
                </div>

                <div
                  className="flex w-12 shrink-0 items-center justify-end gap-1 text-xs tabular-nums"
                  title={`${precip}% chance of precipitation`}
                >
                  {precip > 0 ? (
                    <>
                      <UiIcon name="droplet" className="h-3 w-3 text-sky-300" />
                      <span className="text-sky-300">{precip}%</span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-400" aria-hidden="true">
                        —
                      </span>
                      <span className="sr-only">No precipitation expected</span>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
