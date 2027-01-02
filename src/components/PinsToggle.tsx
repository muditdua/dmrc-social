'use client';
import { useEffect, useState } from 'react';
import { load, save } from '@/lib/storage';

export default function PinsToggle() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(load('mc-pins', true));
    sync();
    addEventListener('mc-pins', sync);
    return () => removeEventListener('mc-pins', sync);
  }, []);
  return <label className="flex gap-2 py-1"><input type="checkbox" checked={on} onChange={(e) => { save('mc-pins', e.target.checked); dispatchEvent(new Event('mc-pins')); }} /> Show friends on map</label>;
}
