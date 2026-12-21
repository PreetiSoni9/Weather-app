import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SearchBar } from './components/SearchBar.jsx';
import { CurrentWeatherCard } from './components/CurrentWeatherCard.jsx';
import { HourlyForecast } from './components/HourlyForecast.jsx';
import { DailyForecast } from './components/DailyForecast.jsx';
import { AlertsPanel } from './components/AlertsPanel.jsx';
import { Skeleton } from './components/Skeleton.jsx';
import { ErrorState } from './components/ErrorState.jsx';
import { UiIcon } from './components/UiIcon.jsx';
import { useGeolocation } from './hooks/useGeolocation.js';
import { useWeather } from './hooks/useWeather.js';
import { skyTheme } from './lib/format.js';

const STORAGE_LOCATION = 'weatherwise:location:v1';
const STORAGE_UNITS = 'weatherwise:units:v1';

const DEFAULT_LOCATION = {
  lat: Number(import.meta.env.VITE_DEFAULT_LAT || 12.9716),
  lon: Number(import.meta.env.VITE_DEFAULT_LON || 77.5946),
  name: import.meta.env.VITE_DEFAULT_NAME || 'Bengaluru',
  region: import.meta.env.VITE_DEFAULT_REGION || 'Karnataka',
  country: import.meta.env.VITE_DEFAULT_COUNTRY || 'India',
  source: 'default',
};

const LOCATE_ERRORS = {
  denied: 'permission was denied',
  timeout: 'the request timed out',
  unavailable: 'your device could not determine a position',
  unsupported: 'this browser does not support location',
};

function readStorage(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage can be unavailable in private mode — non-fatal */
  }
}

function clearStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function isValidLocation(loc) {
  return (
    loc &&
    typeof loc.lat === 'number' &&
    typeof loc.lon === 'number' &&
    Math.abs(loc.lat) <= 90 &&
    Math.abs(loc.lon) <= 180 &&
    typeof loc.name === 'string'
  );
}

function providerCredit(meta) {
  if (meta?.provider === 'weatherapi') return 'Weather data by WeatherAPI.com';
  if (meta?.provider === 'open-meteo') return 'Weather data by Open-Meteo.com (CC BY 4.0)';
  return 'Weather data by Open-Meteo.com / WeatherAPI.com';
}

export default function App() {
  const [unit, setUnit] = useState(() => (readStorage(STORAGE_UNITS) === 'f' ? 'f' : 'c'));
  const [location, setLocation] = useState(null);
  const [bootDone, setBootDone] = useState(false);
  const [locateError, setLocateError] = useState(null);
  const booted = useRef(false);

  const geo = useGeolocation();
  const geoStatus = geo.status;
  const requestGeo = geo.request;

  const weather = useWeather(location);
  const { refresh: refreshWeather } = weather;

  // Persist only user-chosen cities / the default fallback. Precise
  // geolocation coordinates stay in memory for the session only.
  const applyLocation = useCallback((next) => {
    setLocation(next);
    if (next.source === 'search' || next.source === 'default') writeStorage(STORAGE_LOCATION, next);
    else clearStorage(STORAGE_LOCATION);
  }, []);

  // First load: resume a saved city, otherwise ask for location permission
  // (CUJ 1) and fall back to a clearly-labelled default when unavailable.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;

    (async () => {
      const saved = readStorage(STORAGE_LOCATION);
      if (isValidLocation(saved) && (saved.source === 'search' || saved.source === 'default')) {
        setLocation(saved);
        setBootDone(true);
        return;
      }

      const coords = await requestGeo();
      if (coords) setLocation({ ...coords, name: 'Current location', source: 'geo' });
      else setLocation(DEFAULT_LOCATION);
      setBootDone(true);
    })();
  }, [requestGeo]);

  const handleSelectCity = useCallback(
    (result) => {
      setLocateError(null);
      applyLocation({
        lat: result.lat,
        lon: result.lon,
        name: result.name,
        region: result.region || '',
        country: result.country || '',
        source: 'search',
      });
    },
    [applyLocation],
  );

  const handleUseMyLocation = useCallback(async () => {
    setLocateError(null);
    const coords = await requestGeo();
    if (coords) {
      applyLocation({ ...coords, name: 'Current location', source: 'geo' });
    } else {
      setLocateError(geoStatus === 'idle' || geoStatus === 'requesting' ? 'unavailable' : geoStatus);
    }
  }, [applyLocation, requestGeo, geoStatus]);

  const toggleUnit = useCallback(() => {
    setUnit((prev) => {
      const next = prev === 'c' ? 'f' : 'c';
      writeStorage(STORAGE_UNITS, next);
      return next;
    });
  }, []);

  const displayName =
    location?.source === 'geo' ? 'Current location' : location?.name || weather.location?.name || 'Weather';

  // Merge the provider's resolved location with the label the user picked, so
  // Open-Meteo (which does not return region/country) still shows a full place.
  const locationInfo = useMemo(() => {
    if (!weather.location) return null;
    return {
      ...weather.location,
      region: weather.location.region || location?.region || '',
      country: weather.location.country || location?.country || '',
    };
  }, [weather.location, location?.region, location?.country]);

  const theme = skyTheme(weather.current?.condition?.icon, weather.current?.is_day !== false);

  let notice = null;
  if (location?.source === 'default' && ['denied', 'unavailable', 'timeout', 'unsupported'].includes(geoStatus)) {
    notice =
      geoStatus === 'denied'
        ? `Location access is off, so we’re showing ${location.name} as a starting point. Search for your city above, or allow location access for this site in your browser settings.`
        : `We couldn’t determine your location, so we’re showing ${location.name} as a starting point. Search for your city above.`;
  } else if (locateError) {
    notice = `We couldn’t access your location — ${LOCATE_ERRORS[locateError] || 'something went wrong'}. Still showing ${displayName}.`;
  }

  const hasData = Boolean(weather.current);
  const busy = !bootDone || (weather.status === 'loading' && !hasData);
  const locating = geoStatus === 'requesting';

  return (
    <div className="relative min-h-dvh overflow-x-hidden">
      {/* Deep navy base, condition-tinted sky, and soft aurora glows. */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 bg-[#020817]" />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 bg-linear-to-b ${theme} transition-colors duration-700`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 90% 55% at 50% -12%, rgba(56, 189, 248, 0.26), transparent 62%), radial-gradient(ellipse 55% 45% at 100% 8%, rgba(37, 99, 235, 0.22), transparent 60%), radial-gradient(ellipse 45% 40% at 0% 35%, rgba(99, 102, 241, 0.15), transparent 60%)',
        }}
      />
      <div aria-hidden="true" className="bg-grid pointer-events-none fixed inset-0 -z-10 opacity-50" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
        <header className="pt-5 sm:pt-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-linear-to-br from-sky-400/25 via-blue-500/20 to-blue-700/25 shadow-[0_10px_30px_-10px_rgba(56,189,248,0.6)] ring-1 ring-sky-300/30">
                <span className="absolute inset-x-1 top-0 h-px bg-linear-to-r from-transparent via-sky-200/70 to-transparent" />
                <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
                  <circle cx="21" cy="11" r="5" fill="#fcd34d" />
                  <path d="M7 23a4.5 4.5 0 0 1 .7-8.95A6.5 6.5 0 0 1 20 15a4 4 0 0 1 .6 7.95H7z" fill="#e8eefc" />
                </svg>
              </span>
              <div className="min-w-0">
                <p className="truncate text-xl leading-tight font-bold tracking-tight text-white">
                  Weather<span className="text-sky-300">Wise</span>
                </p>
                <p className="hidden text-xs font-medium tracking-wide text-sky-200/60 sm:block">Local weather, clearly.</p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div
                role="group"
                aria-label="Temperature unit"
                className="flex rounded-xl border border-sky-200/15 bg-[#06142f]/70 p-0.5 backdrop-blur"
              >
                {['c', 'f'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => u !== unit && toggleUnit()}
                    aria-pressed={unit === u}
                    className={`rounded-[10px] px-3 py-1.5 text-sm font-bold transition ${
                      unit === u
                        ? 'bg-linear-to-br from-sky-200 to-cyan-200 text-slate-950 shadow-[0_2px_12px_rgba(56,189,248,0.4)]'
                        : 'text-sky-100/70 hover:text-white'
                    }`}
                  >
                    °{u.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={refreshWeather}
                disabled={weather.refreshing || weather.status === 'loading' || !location}
                aria-label="Refresh weather"
                className="btn-glass px-3 py-2 text-sm"
              >
                <UiIcon
                  name="refresh"
                  className={`h-4 w-4 ${weather.refreshing || weather.status === 'loading' ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <div className="min-w-0 flex-1">
              <SearchBar onSelect={handleSelectCity} />
            </div>
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-linear-to-r from-sky-300 via-cyan-300 to-sky-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-[0_14px_36px_-16px_rgba(56,189,248,0.9)] transition hover:from-sky-200 hover:via-cyan-200 hover:to-sky-300 disabled:cursor-wait disabled:opacity-65"
            >
              {locating ? (
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/70 border-t-transparent"
                  aria-hidden="true"
                />
              ) : (
                <UiIcon name="locate" className="h-4 w-4" />
              )}
              {locating ? 'Locating…' : 'Use my location'}
            </button>
          </div>

          {notice && (
            <p
              role="status"
              className="animate-fade-in mt-4 flex items-start gap-2.5 rounded-2xl border border-sky-300/20 bg-sky-400/[0.08] px-4 py-3 text-sm leading-relaxed text-slate-100 backdrop-blur"
            >
              <UiIcon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <span>{notice}</span>
            </p>
          )}
        </header>

        {weather.status === 'loading' && hasData && (
          <div className="mt-4 h-1 overflow-hidden rounded-full bg-sky-200/10" role="progressbar" aria-label="Updating weather">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-linear-to-r from-sky-400 to-cyan-300" />
          </div>
        )}

        <main className="mt-7 space-y-5 sm:space-y-6" aria-busy={busy || weather.status === 'loading'}>
          {busy && <Skeleton />}

          {!busy && weather.status === 'error' && !hasData && (
            <ErrorState
              message={weather.error?.message}
              code={weather.error?.code}
              onRetry={refreshWeather}
              retrying={weather.refreshing || weather.status === 'loading'}
            />
          )}

          {hasData && (
            <>
              <CurrentWeatherCard
                current={weather.current}
                location={locationInfo}
                days={weather.days}
                meta={weather.meta}
                unit={unit}
                displayName={displayName}
                source={location?.source}
              />

              <AlertsPanel alerts={weather.alerts} timezone={locationInfo?.timezone} loading={weather.alertsLoading} />

              <HourlyForecast hours={weather.hours} unit={unit} />
              <DailyForecast days={weather.days} unit={unit} />
            </>
          )}
        </main>

        <footer className="mt-12 space-y-2 border-t border-sky-200/10 pt-5 text-xs leading-relaxed text-slate-400">
          <p>
            {providerCredit(weather.meta)}
            {weather.meta?.alerts_provider && weather.alerts?.available ? ` · Alerts by ${weather.meta.alerts_provider}` : ''}. Forecasts are
            estimates and may change — always follow guidance from local authorities during severe weather.
          </p>
          <p>
            Your location is used only to fetch local weather and is never stored on our servers. Times shown are local to the selected
            location.
          </p>
        </footer>
      </div>
    </div>
  );
}
