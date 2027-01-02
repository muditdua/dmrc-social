'use client';
import { Minus, Star, X } from 'lucide-react';
import { Fragment, useState, type CSSProperties } from 'react';
import { edges } from '@/data/edges';
import { lines } from '@/data/lines';
import { stations } from '@/data/stations';
import { isChange, type Hop } from '@/lib/dijkstra';
import { rupees } from '@/lib/fare';
import { CROWDED, WAIT_MINUTES, transferAt } from '@/lib/transfers';
import { tripFare } from '@/lib/tripFare';
import { changeCount, summaryText, tripStats } from '@/lib/trip';
import FareInfo from './FareInfo';
import type { Query } from './RoutePlanner';
import ShareButton from './ShareButton';

const name = (id: string) => stations.find((s) => s.id === id)?.name ?? '';
const TICKETS = [['token', 'Token'], ['card', 'Smart Card'], ['offPeak', 'Off-peak']] as const;

// Follow the track onward from the last hop. A branching line can give two termini.
function termini(hop: Hop, planned: boolean, seen = new Set([hop.from])): string[] {
  seen.add(hop.to);
  const next = edges
    .filter((e) => e.lineId === hop.edge.lineId && !(e.oneWay && e.to === hop.to) && (planned || e.status === 'operational') && (e.from === hop.to || e.to === hop.to))
    .map((edge) => ({ from: hop.to, to: edge.from === hop.to ? edge.to : edge.from, edge }))
    .filter((n) => !seen.has(n.to) && !isChange(hop, n));
  return next.length ? next.flatMap((n) => termini(n, planned, seen)) : [hop.to];
}

export interface Avoidance {
  excluded: string[];
  exclude: (id: string) => void;
  include: (id: string) => void;
  reset: () => void;
  markCrowded: (id: string) => void;
}

export interface RouteCardProps {
  avoidance: Avoidance;
  query: Query;
  onChange: (q: Query) => void;
  route: Hop[];
  options: { fastest: Hop[] | null; fewest: Hop[] | null } | null;
  isSaved: boolean;
  onToggleSaved: () => void;
}

/** Header stays put; fares and legs scroll beneath it. */
export default function RouteCard({ query, onChange, route, options, avoidance, isSaved, onToggleSaved }: RouteCardProps) {
  const [menu, setMenu] = useState('');
  // The text and its Avoid chip share a row; the two actions open underneath.
  const changeRow = (id: string, text: React.ReactNode) => (
    <>
      <div className="flex items-center justify-between gap-2">
        <span>{text}</span>
        <button type="button" aria-expanded={menu === id} className="shrink-0 rounded-full border border-current/30 px-2 text-xs" onClick={() => setMenu(menu === id ? '' : id)}>Avoid</button>
      </div>
      {menu === id && (
        <div className="mt-1 space-y-1">
          <button type="button" className="field text-xs" onClick={() => { setMenu(''); avoidance.exclude(id); }}>Avoid {name(id)} for this route</button>
          <button type="button" className="field text-xs" onClick={() => { setMenu(''); avoidance.markCrowded(id); }}>Always mark as crowded</button>
        </div>
      )}
    </>
  );
  const stats = tripStats(route, query.planned);
  const fare = tripFare(route, stats.km);
  const { fastest, fewest } = options ?? {};
  const differ = !!fastest && !!fewest && fastest.map((h) => h.to).join() !== fewest.map((h) => h.to).join();
  const crowded = stats.changes.filter((id) => CROWDED.has(id));

  // Everything above the legs has a fixed size, so no toggle or route switch can move it.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div data-fixed className="relative flex shrink-0 flex-col gap-2 border-b border-current/15 pb-2">
        <div className="flex h-14 items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="line-clamp-2 text-[15px] font-semibold leading-tight" title={`${name(query.from)} → ${name(query.to)}`}>{name(query.from)} → {name(query.to)}</h2>
            <p className="truncate"><span className="text-white/55">About </span><span className="font-bold tabular-nums text-white">{stats.minutes} min</span><span className="text-white/55"> · {changeCount(stats.changes.length)}</span></p>
          </div>
          <button type="button" className="hidden shrink-0 rounded-full p-1.5 md:block" aria-label="Collapse route card" title="Collapse" onClick={() => dispatchEvent(new Event('mc-collapse'))}><Minus size={18} /></button>
          <button type="button" className="shrink-0 rounded-full p-1.5" aria-label="Close route" title="Close route" onClick={() => onChange({ ...query, from: '', to: '' })}><X size={18} /></button>
        </div>
        <div className="grid h-8 grid-cols-2 gap-1 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:text-xs">
          <button type="button" className="field" aria-pressed={isSaved} onClick={onToggleSaved}>
            <Star size={16} fill={isSaved ? 'currentColor' : 'none'} />{isSaved ? 'Saved' : 'Save'}
          </button>
          <ShareButton text={summaryText(query.from, query.to, stats, fare, name)} />
        </div>
        <div data-compare className="flex h-[52px] shrink-0 gap-1 overflow-hidden text-xs leading-tight">
          {differ ? (
            ([[false, 'Fastest', fastest], [true, 'Fewest changes', fewest]] as const).map(([value, label, path]) => {
              const s = tripStats(path!);
              const on = query.fewest === value;
              return (
                <button key={label} type="button" aria-pressed={on} onClick={() => onChange({ ...query, fewest: value })}
                  className={`h-[52px] min-w-0 flex-1 whitespace-nowrap rounded-xl border px-1 ${on ? 'chip-on font-semibold' : 'border-current/30'}`}>
                  {label}<br />{s.minutes} min · {changeCount(s.changes.length)}
                </button>
              );
            })
          ) : (
            <p className="flex h-[52px] min-w-0 flex-1 items-center justify-center rounded-xl border border-dashed border-current/20 px-2 opacity-70"><span className="truncate">Fastest is also fewest changes</span></p>
          )}
        </div>
        <div data-fares className="grid h-9 shrink-0 grid-cols-[repeat(3,minmax(0,1fr))_auto] items-center gap-1.5">
          {TICKETS.map(([key, label]) => (
            <div key={key} className="flex h-9 min-w-0 flex-col items-center justify-center rounded-md bg-current/5 text-[11px] leading-tight">
              <span className="max-w-full truncate whitespace-nowrap opacity-70">{label}</span>
              <span className="max-w-full truncate whitespace-nowrap font-semibold tabular-nums" style={key === 'offPeak' ? { color: 'var(--fare-offpeak)' } : undefined}>{fare ? rupees(fare[key]) : '—'}</span>
            </div>
          ))}
          <FareInfo />
        </div>
        <div data-avoid className="grid h-7 shrink-0 grid-cols-2 gap-1">
          {([['avoid', 'Avoid crowded'], ['avoidWalks', 'Avoid long walks']] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={query[key]} onClick={() => onChange({ ...query, [key]: !query[key] })}
              className={`whitespace-nowrap rounded-full border text-[11px] ${query[key] ? 'chip-on' : 'border-current/30'}`}>
              <span aria-hidden className={query[key] ? '' : 'invisible'}>✓ </span>{label}
            </button>
          ))}
        </div>
      </div>

      <div className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto pt-2">
        {avoidance.excluded.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {avoidance.excluded.map((id) => <button key={id} type="button" className="rounded-full border border-amber-500 px-2" onClick={() => avoidance.include(id)}>Avoiding: {name(id)} ×</button>)}
            <button type="button" className="underline" onClick={avoidance.reset}>Reset exclusions</button>
          </div>
        )}
        {fare && fare.parts.length > 1 && <p className="text-xs">Token fare: {fare.parts.map((p) => `${p.label} ${rupees(p.token)}`).join(' + ')}</p>}
        {stats.separate.length > 0 && <p className="text-xs">{stats.separate.join(' and ')} fare is not included.</p>}
        {query.avoid && crowded.length > 0 && <p className="text-xs">No sensible way round {crowded.map(name).join(' and ')} for this trip.</p>}
        {stats.legs.map((leg, i) => {
          if (leg[0].edge.lineId === 'walk') {
            const walk = Math.round(leg.reduce((t, h) => t + h.edge.timeMinutes, 0));
            return <div key={i} className="border-l-4 border-dotted border-amber-500 pl-3"><b className="text-amber-600">Long transfer · walk ~{walk} min</b>{changeRow(leg[0].from, <>{name(leg[0].from)} to {name(leg.at(-1)!.to)}</>)}</div>;
          }
          const before = stats.legs[i - 1];
          const change = before && before[0].edge.lineId !== 'walk' ? transferAt(leg[0].from) : null;
          const line = lines.find((l) => l.id === leg[0].edge.lineId);
          // A ring has no terminus, so name the next stop to show the direction.
          const onRing = leg.some((h) => h.edge.oneWay) || (line?.id === 'pink' && !leg.some((h) => [h.from, h.to].includes('gokulpuri')));
          const towards = onRing ? `${name(leg[0].to)} (loop)` : termini(leg.at(-1)!, query.planned).map(name).join(' / ');
          return (
            <Fragment key={i}>
              {change && <div className={`pl-3 text-xs ${change.long ? 'font-semibold text-amber-600' : ''}`}>{changeRow(leg[0].from, <>Change at {name(leg[0].from)} · walk ~{change.minutes} min + wait ~{WAIT_MINUTES} min{change.note && ` · ${change.note}`}</>)}</div>}
              <div className="leg py-1.5 pl-2 pr-2" style={{ '--leg-color': line?.color } as CSSProperties}>
                <span className="line-pill inline-block rounded-full px-2 py-px text-xs font-semibold">{line?.name}</span>
                <span className="text-xs opacity-60"> · {leg.length} stop{leg.length === 1 ? '' : 's'}</span>
                <div className="truncate text-xs opacity-60" title={towards}>towards {towards}</div>
                <div className="mt-1 flex gap-2">
                  <div aria-hidden className="flex w-4 shrink-0 flex-col items-center py-1">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: 'var(--leg-color)' }} />
                    <span className="my-1 w-px flex-1 border-l border-dotted" style={{ borderColor: 'color-mix(in srgb, var(--leg-color) 65%, transparent)' }} />
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-transparent" style={{ borderColor: 'var(--leg-color)' }} />
                  </div>
                  <div className="min-w-0 space-y-2">
                    <div><span className="stop-label opacity-55">Board:</span> <b>{name(leg[0].from)}</b></div>
                    <div><span className="stop-label opacity-55">Alight:</span> <b>{name(leg.at(-1)!.to)}</b></div>
                  </div>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
