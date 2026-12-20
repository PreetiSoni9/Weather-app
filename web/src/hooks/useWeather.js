import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

const AUTO_REFRESH_MS = 10 * 60 * 1000;

const INITIAL = {
  status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
  location: null, // provider-normalised location
  current: null,
  hours: [],
  days: [],
  alerts: null,
  meta: null,
  error: null,
};

/**
 * Loads the four weather resources for a coordinate set. The backend serves
 * them from one cached provider bundle, so parallel requests are cheap.
 *
 * Switching to a different place clears the previous place's data (so the UI
 * never shows one city's numbers under another city's name). Refreshing the
 * same place keeps the data visible with a subtle progress indicator.
 * Alerts fail soft: a failing alert endpoint never blanks the forecast.
 */
export function useWeather(location) {
  const [state, setState] = useState(INITIAL);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const loadedKey = useRef(null);

  const lat = location?.lat;
  const lon = location?.lon;
  const hasCoords = typeof lat === 'number' && typeof lon === 'number';

  useEffect(() => {
    if (!hasCoords) return undefined;

    const coordKey = `${Number(lat).toFixed(4)},${Number(lon).toFixed(4)}`;
    const samePlace = loadedKey.current === coordKey;

    const controller = new AbortController();
    const opts = { signal: controller.signal };
    const target = { lat, lon, name: location?.name, source: location?.source };

    if (samePlace) {
      setState((prev) => ({ ...prev, status: 'loading', error: null }));
    } else {
      // New place: drop the old place's data immediately.
      setState({ ...INITIAL, status: 'loading' });
    }
    setAlertsLoading(true);

    const alertsPromise = api.alerts(target, opts).then(
      (res) => res.alerts,
      (err) => {
        if (err?.name === 'AbortError') throw err;
        return {
          available: false,
          coverage: 'error',
          provider: null,
          items: [],
          note: 'Alert data could not be loaded right now.',
        };
      },
    );

    Promise.all([api.current(target, opts), api.hourly(target, opts), api.weekly(target, opts), alertsPromise])
      .then(([cur, hourly, weekly, alerts]) => {
        if (controller.signal.aborted) return;
        loadedKey.current = coordKey;
        setState({
          status: 'ready',
          location: cur.location,
          current: cur.current,
          hours: hourly.hours,
          days: weekly.days,
          alerts,
          meta: cur.meta,
          error: null,
        });
        setAlertsLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setState((prev) => ({
          ...prev,
          status: 'error',
          error: { message: err?.message || 'Something went wrong.', code: err?.code || 'unknown_error' },
        }));
        setAlertsLoading(false);
        setRefreshing(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lon, refreshKey]);

  // Periodic refresh so an open tab does not go stale.
  useEffect(() => {
    if (!hasCoords) return undefined;
    const id = setInterval(() => setRefreshKey((k) => k + 1), AUTO_REFRESH_MS);
    return () => clearInterval(id);
  }, [hasCoords, lat, lon]);

  const refresh = useCallback(() => {
    if (!hasCoords) return;
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
  }, [hasCoords, lat, lon]);

  return { ...state, alertsLoading, refreshing, refresh };
}
