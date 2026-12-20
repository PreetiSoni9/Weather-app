import { useCallback, useRef, useState } from 'react';

/**
 * Thin wrapper around the browser Geolocation API.
 *
 * status: 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'timeout' | 'unsupported'
 * request() resolves with { lat, lon } on success or null on failure.
 */
export function useGeolocation() {
  const [state, setState] = useState({ status: 'idle', coords: null });
  const inFlight = useRef(null);

  const request = useCallback(() => {
    if (inFlight.current) return inFlight.current;

    inFlight.current = new Promise((resolve) => {
      const finish = (next) => {
        setState(next);
        inFlight.current = null;
        resolve(next.status === 'granted' ? next.coords : null);
      };

      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        finish({ status: 'unsupported', coords: null });
        return;
      }
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        finish({ status: 'unavailable', coords: null });
        return;
      }

      setState({ status: 'requesting', coords: null });
      navigator.geolocation.getCurrentPosition(
        (position) => {
          finish({
            status: 'granted',
            coords: {
              lat: Number(position.coords.latitude.toFixed(4)),
              lon: Number(position.coords.longitude.toFixed(4)),
            },
          });
        },
        (error) => {
          const status = error.code === 1 ? 'denied' : error.code === 3 ? 'timeout' : 'unavailable';
          finish({ status, coords: null });
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 },
      );
    });

    return inFlight.current;
  }, []);

  const reset = useCallback(() => setState({ status: 'idle', coords: null }), []);

  return { ...state, request, reset };
}
