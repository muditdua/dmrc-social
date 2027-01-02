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
  return <button type="button" aria-pressed={on} className={`my-1 rounded-full border border-current/25 px-3 py-1 ${on ? 'bg-blue-600 text-white' : ''}`} onClick={() => { save('mc-pins', !on); dispatchEvent(new Event('mc-pins')); }}>Show friends on map: {on ? 'On' : 'Off'}</button>;
}
