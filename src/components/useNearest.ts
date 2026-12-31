import { useEffect, useRef, useState } from 'react';
import type { Station } from '@/data/types';
import { stations } from '@/data/stations';
import { nearestOperational } from '@/lib/nearest';

const MESSAGES: Record<number, string> = {
  1: 'Location permission denied. Allow location for this site in the browser, and check that location is on for the browser in your device settings.',
  2: 'Your position is unavailable. Turn on device location services or Wi-Fi and try again.',
  3: 'Timed out — check that Location Services are enabled on your device and try again.',
};

export function useNearest(onFound: (station: Station) => void) {
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState('');
  const watchdog = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(watchdog.current), []);

  const locate = () => {
    const fail = (message: string) => { clearTimeout(watchdog.current); setLocating(false); setStatus(message); };
    if (!window.isSecureContext) return fail('Location only works over HTTPS (or on localhost).');
    if (!navigator.geolocation) return fail('This browser does not support location.');
    setLocating(true);
    setStatus('Waiting for your location…');
    // The browser's own timeout does not start until the permission prompt is answered.
    clearTimeout(watchdog.current);
    watchdog.current = setTimeout(() => fail('No response yet. Check for a location permission prompt, then try again.'), 30000); // longer than the browser timeout below
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          clearTimeout(watchdog.current);
          setLocating(false);
          const { station, km } = nearestOperational(stations, coords.latitude, coords.longitude);
          const rough = coords.accuracy > 1000 ? ` Your location is only accurate to about ${Math.round(coords.accuracy / 1000)} km, so check this.` : '';
          setStatus(`Nearest station: ${station.name}, ${km.toFixed(1)} km away.${rough}`);
          onFound(station);
        },
        (error) => {
          console.warn('Geolocation failed:', error.code, error.message);
          fail(MESSAGES[error.code] ?? `Could not get your location: ${error.message}`);
        },
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 },
      );
    } catch (error) {
      console.warn('Geolocation failed:', error);
      fail('Could not start location lookup in this browser.');
    }
  };
  return { locate, locating, status };
}
