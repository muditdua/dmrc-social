'use client';
import { useEffect, useState } from 'react';

export default function OfflineBanner() {
  const [state, setState] = useState<'online' | 'offline' | 'back'>('online');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const offline = () => { clearTimeout(timer); setState('offline'); };
    const online = () => { setState('back'); timer = setTimeout(() => setState('online'), 2500); };
    if (!navigator.onLine) offline();
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', offline);
      window.removeEventListener('online', online);
    };
  }, []);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-16 z-[1150] flex justify-center px-14">
      {state !== 'online' && (
        <div className="offline-pill">
          <span className={`h-2 w-2 shrink-0 rounded-full ${state === 'back' ? 'bg-green-500' : 'bg-amber-500'}`} />
          {state === 'back' ? 'Back online' : "You're offline — metro map & route planner still work using cached data."}
        </div>
      )}
    </div>
  );
}
