'use client';
import { stations as allStations } from '@/data/stations';
import { ArrowUpDown, Briefcase, House, LocateFixed, X } from 'lucide-react';
import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react';
import type { Station } from '@/data/types';
import ChipRow from './ChipRow';
import Grabber from './Grabber';
import RouteCard, { type Avoidance } from './RouteCard';
import { useIsDesktop } from './useIsDesktop';
import { useNearest } from './useNearest';
import { load, save } from '@/lib/storage';
import { stations } from '@/data/stations';
import type { Hop } from '@/lib/dijkstra';

export interface Query { from: string; to: string; fewest: boolean; planned: boolean; avoid: boolean; avoidWalks: boolean }
const name = (id: string) => stations.find((s) => s.id === id)?.name ?? '';

function Picker({ label, text, onText }: { label: string; text: string; onText: (text: string, id: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative">
      <input ref={input} list="stations" placeholder={label} aria-label={label} value={text} className={`field ${text ? 'has-clear !pr-9' : ''}`}
        onChange={(e) => onText(e.target.value, stations.find((s) => s.name.toLowerCase() === e.target.value.toLowerCase())?.id ?? '')} />
      {text && (
        <button type="button" aria-label={`Clear ${label}`} className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-1.5 opacity-60"
          onClick={() => { onText('', ''); input.current?.focus(); }}><X size={14} /></button>
      )}
    </div>
  );
}

// Text lives beside the station id so Swap can exchange both, including half-typed text.
function useFields(query: Query) {
  const [fields, setFields] = useState({ from: { id: query.from, text: name(query.from) }, to: { id: query.to, text: name(query.to) } });
  const stale = (k: 'from' | 'to') => query[k] !== fields[k].id;
  if (stale('from') || stale('to')) {
    setFields({
      from: stale('from') ? { id: query.from, text: name(query.from) } : fields.from,
      to: stale('to') ? { id: query.to, text: name(query.to) } : fields.to,
    });
  }
  return [fields, setFields] as const;
}

type Trip = { from: string; to: string };
const same = (a: Trip, b: Trip) => a.from === b.from && a.to === b.to;

function useTrips(query: Query, found: boolean) {
  const [trips, setTrips] = useState<{ saved: Trip[]; recent: Trip[] }>({ saved: [], recent: [] });
  const update = (change: (t: typeof trips) => typeof trips) =>
    setTrips((old) => { const next = change(old); save('mc-metro-trips', next); return next; });
  useEffect(() => {
    const read = () => setTrips(load('mc-metro-trips', { saved: [], recent: [] }));
    read();
    window.addEventListener('mc-metro-trips-cleared', read);
    return () => window.removeEventListener('mc-metro-trips-cleared', read);
  }, []);
  useEffect(() => {
    const trip = { from: query.from, to: query.to };
    if (found) update((t) => ({ ...t, recent: [trip, ...t.recent.filter((r) => !same(r, trip))].slice(0, 3) }));
  }, [query.from, query.to, found]);
  const isSaved = trips.saved.some((t) => same(t, query));
  const toggle = () => update((t) => ({ ...t, saved: isSaved ? t.saved.filter((s) => !same(s, query)) : [{ from: query.from, to: query.to }, ...t.saved].slice(0, 3) }));
  const chips = [...trips.saved, ...trips.recent.filter((r) => !trips.saved.some((s) => same(s, r)))]
    .filter((t) => name(t.from) && name(t.to)).slice(0, 3);
  return { chips, isSaved, toggle, starred: (t: Trip) => trips.saved.some((s) => same(s, t)) };
}

type Props = { home: string; work: string; avoidance: Avoidance; query: Query; onChange: Dispatch<SetStateAction<Query>>; onLocate: (station: Station) => void; route: Hop[] | null; options: { fastest: Hop[] | null; fewest: Hop[] | null } | null; open: boolean; setOpen: (v: boolean) => void };

export default function RoutePlanner({ home, work, query, onChange, onLocate, route, options, avoidance, open, setOpen }: Props) {
  const { chips, isSaved, toggle, starred } = useTrips(query, !!route);
  // Functional update: the reply can arrive after other fields have changed.
  const [collapsed, setCollapsed] = useState(false);
  const collapse = (v: boolean) => { setCollapsed(v); save('mc-routecard-collapsed', v); };
  useEffect(() => {
    setCollapsed(load('mc-routecard-collapsed', false));
    const on = () => collapse(true);
    addEventListener('mc-collapse', on);
    return () => removeEventListener('mc-collapse', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const { locate, locating, status } = useNearest((station) => {
    onChange((q) => ({ ...q, from: station.id }));
    onLocate(station);
  });
  const [fields, setFields] = useFields(query);
  const [turns, setTurns] = useState(0);
  const type = (k: 'from' | 'to') => (text: string, id: string) => {
    setFields((f) => ({ ...f, [k]: { id, text } }));
    onChange((q) => ({ ...q, [k]: id }));
  };
  const clearAll = () => {
    setFields({ from: { id: '', text: '' }, to: { id: '', text: '' } });
    onChange((q) => ({ ...q, from: '', to: '' }));
  };
  const swap = () => {
    setTurns((n) => n + 1);
    setFields((f) => ({ from: f.to, to: f.from }));
    onChange((q) => ({ ...q, from: q.to, to: q.from }));
  };
  const desktop = useIsDesktop();
  const [view, setView] = useState<'edit' | 'directions'>('edit');
  const [had, setHad] = useState(false);
  // On phones, jump to the directions when a route first appears.
  if (!!route !== had) { setHad(!!route); setView(route ? 'directions' : 'edit'); }
  const card = route && (
    <RouteCard avoidance={avoidance} query={query} onChange={onChange} route={route} options={options} isSaved={isSaved} onToggleSaved={toggle} />
  );
  const directions = !desktop && !!route && view === 'directions';

  return (
    <>
      {!open && (
        <button className="panel absolute bottom-8 left-3 z-[1000] px-4 py-2 text-sm font-semibold md:bottom-auto md:top-3" onClick={() => setOpen(true)}>Route planner ▸</button>
      )}
        <div data-sheet data-open={open} className={`panel sheet split drawer planner-sheet text-sm md:absolute md:left-3 md:top-3 md:z-[1000] md:max-h-[calc(100dvh-1.5rem)] md:w-64 lg:w-80 ${route ? 'has-route' : ''}`}>
          <Grabber onClose={() => setOpen(false)} />
          <div className="flex shrink-0 items-center justify-between gap-2">
            <button type="button" className="flex-1 text-left font-semibold" onClick={() => setOpen(false)}>Route planner ▾</button>
            {(fields.from.text || fields.to.text) && (
              <button type="button" className="flex items-center gap-1 rounded-full border border-current/30 px-2 text-xs" onClick={clearAll}><X size={12} />Clear</button>
            )}
          </div>
          {!desktop && route && (
            <div className="mt-2 flex shrink-0 rounded-full border border-current/30 p-0.5">
              {([['edit', 'Edit route'], ['directions', 'Directions']] as const).map(([key, label]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
                  className={`flex-1 rounded-full py-1 ${view === key ? 'bg-blue-600 font-semibold text-white' : ''}`}>{label}</button>
              ))}
            </div>
          )}
          {/* Inputs stay mounted while hidden, so typed text and location status survive. */}
          <div className={`scroll-thin mt-2 min-h-0 space-y-2 overflow-y-auto ${directions ? 'hidden' : ''}`}>
          {chips.length > 0 && (
            <ChipRow>
              {chips.map((t) => (
                <button key={`${t.from}-${t.to}`} type="button" className="shrink-0 rounded-full border border-current/30 px-2 py-0.5 text-xs" onClick={() => onChange({ ...query, ...t })}>
                  {starred(t) ? '★ ' : ''}{name(t.from)} → {name(t.to)}
                </button>
              ))}
            </ChipRow>
          )}
          <datalist id="stations">{stations.map((s) => <option key={s.id} value={s.name} />)}</datalist>
          <Picker label="From" text={fields.from.text} onText={type('from')} />
          <Picker label="To" text={fields.to.text} onText={type('to')} />
          <div className="flex gap-2">
            <button type="button" className="field flex justify-center gap-1" onClick={swap}><ArrowUpDown size={16} className="transition-transform duration-200" style={{ rotate: `${turns * 180}deg` }} />Swap</button>
            <button type="button" className="field flex justify-center gap-1 disabled:opacity-60" onClick={locate} disabled={locating}><LocateFixed size={16} className={locating ? 'animate-pulse' : ''} />{locating ? 'Locating...' : 'Nearest'}</button>
              {([[home, 'Home', House], [work, 'Work', Briefcase]] as const).map(([id, label, Icon]) => name(id) && (
                <button key={label} type="button" className="field !w-auto shrink-0" aria-label={`${label}: ${name(id)}`} title={`${label}: ${name(id)}`}
                  // Fills From first; once From is set, fills To.
                  onClick={() => onChange((q) => (!q.from || q.from === id ? { ...q, from: id } : { ...q, to: id }))}><Icon size={16} /></button>
              ))}
          </div>
          {status && <p role="status" className="text-xs">{status}</p>}
          <select className="field" value={String(query.fewest)} onChange={(e) => onChange({ ...query, fewest: e.target.value === 'true' })}>
            <option value="false">Fastest route</option><option value="true">Minimum interchanges</option>
          </select>
          <select className="field" value={String(query.planned)} onChange={(e) => onChange({ ...query, planned: e.target.value === 'true' })}>
            <option value="false">Operational only</option><option value="true">Include under construction / planned</option>
          </select>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={query.avoid} onChange={(e) => onChange({ ...query, avoid: e.target.checked })} />
            Avoid crowded interchanges
          </label>
          {query.from && query.to && query.from !== query.to && !route && <p>{avoidance.excluded.length ? 'No route is possible while avoiding these interchanges.' : 'No route in the data loaded so far.'}</p>}
          {!route && avoidance.excluded.length > 0 && <button type="button" className="field" onClick={avoidance.reset}>Clear exclusions</button>}
          </div>
          {directions && <div className="mt-2 flex min-h-0 flex-1 flex-col">{card}</div>}
        </div>
      {desktop && route && collapsed && (
        <button type="button" className="panel absolute right-3 top-52 z-[900] max-w-[calc(100vw-1.5rem)] truncate !rounded-full px-4 py-2 text-sm" onClick={() => collapse(false)}>
          {allStations.find((s) => s.id === query.from)?.name} → {allStations.find((s) => s.id === query.to)?.name} · {Math.round(route.reduce((n, h) => n + h.edge.timeMinutes, 0))}m · Expand
        </button>
      )}
      {desktop && route && !collapsed && (
        <aside aria-label="Active route" className="panel route-card absolute right-3 top-52 z-[900] flex h-[min(36rem,calc(100dvh-14.5rem))] w-80 flex-col p-3 text-sm md:!w-64 lg:!w-80">
          {card}
        </aside>
      )}
    </>
  );
}
