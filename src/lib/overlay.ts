import { useEffect, useRef } from 'react';

export type Overlay = 'route' | 'layers' | 'friends' | 'account' | 'settings';

// One overlay at a time: opening one tells every other one to close.
export function useExclusive(name: Overlay, open: boolean, close: () => void) {
  const latest = useRef({ open, close });
  latest.current = { open, close };
  useEffect(() => {
    const other = (e: Event) => { if ((e as CustomEvent).detail !== name && latest.current.open) latest.current.close(); };
    addEventListener('mc-overlay', other);
    return () => removeEventListener('mc-overlay', other);
  }, [name]);
  useEffect(() => { if (open) dispatchEvent(new CustomEvent('mc-overlay', { detail: name })); }, [open, name]);
}
