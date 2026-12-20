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
      <div aria-hidden="true" className={`pointer-events-none fixed inset-0 -z-10 bg-linear-to-b ${theme} transition-colors duration-700`} />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-slate-950/40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 0%, rgba(56,189,248,0.14), transparent 45%), radial-gradient(circle at 85% 15%, rgba(129,140,248,0.12), transparent 40%)',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6">
        <header className="pt-5 sm:pt-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-400/15 ring-1 ring-sky-300/30">
              <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
                <circle cx="21" cy="11" r="5" fill="#fcd34d" />
                <path d="M7 23a4.5 4.5 0 0 1 .7-8.95A6.5 6.5 0 0 1 20 15a4 4 0 0 1 .6 7.95H7z" fill="#e8eefc" />
              </svg>
            </span>
            <div>
              <p className="text-lg leading-tight font-bold tracking-tight text-white">WeatherWise</p>
              <p className="hidden text-xs text-slate-400 sm:block">Local weather, clearly.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div role="group" aria-label="Temperature unit" className="flex rounded-xl border border-white/10 bg-white/[0.05] p-0.5">
              {['c', 'f'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => u !== unit && toggleUnit()}
                  aria-pressed={unit === u}
                  className={`rounded-[10px] px-3 py-1.5 text-sm font-semibold transition ${
                    unit === u ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-300 hover:text-white'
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
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
            >
              <UiIcon name="refresh" className={`h-4 w-4 ${weather.refreshing || weather.status === 'loading' ? 'animate-spin' : ''}`} />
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
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.07] px-5 py-3.5 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.12] disabled:cursor-wait disabled:opacity-65"
          >
            {locating ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-sky-300 border-t-transparent" aria-hidden="true" />
            ) : (
              <UiIcon name="locate" className="h-4 w-4 text-sky-300" />
            )}
            {locating ? 'Locating…' : 'Use my location'}
          </button>
        </div>

        {notice && (
          <p
            role="status"
            className="animate-fade-in mt-4 flex items-start gap-2.5 rounded-2xl border border-sky-300/25 bg-sky-400/10 px-4 py-3 text-sm leading-relaxed text-slate-100"
          >
            <UiIcon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <span>{notice}</span>
          </p>
        )}
        </header>

        {weather.status === 'loading' && hasData && (
          <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Updating weather">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-sky-300" />
          </div>
        )}

        <main className="mt-6 space-y-6" aria-busy={busy || weather.status === 'loading'}>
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

        <footer className="mt-12 space-y-1.5 border-t border-white/10 pt-5 text-xs leading-relaxed text-slate-400">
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
