import { useEffect, useState } from 'react';
// The shared top-right container that the Friends, Layers and Profile buttons render into.
export function useNav() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.getElementById('mc-nav')), []);
  return el;
}
