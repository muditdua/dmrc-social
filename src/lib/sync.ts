import { db } from '@/lib/social';

// A content-free "something changed" ping. Each client then re-reads through RLS.
const listeners = new Set<() => void>();
let channel: ReturnType<NonNullable<typeof db>['channel']> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function open() {
  if (!db || channel) return channel;
  channel = db.channel('mc-sync').on('broadcast', { event: 'changed' }, () => {
    timer ??= setTimeout(() => { timer = undefined; listeners.forEach((f) => f()); }, 500);
  }).subscribe();
  return channel;
}
export function onSync(f: () => void) {
  open();
  listeners.add(f);
  return () => { listeners.delete(f); };
}
export const ping = () => { open()?.send({ type: 'broadcast', event: 'changed', payload: {} }); };
