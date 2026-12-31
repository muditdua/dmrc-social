import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 768px)';
const subscribe = (change: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
};
export const useIsDesktop = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => true);
