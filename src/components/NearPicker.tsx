'use client';
import { useState } from 'react';
import StationPicker from './StationPicker';
import { edges } from '@/data/edges';
import { lines } from '@/data/lines';
import { stations } from '@/data/stations';
import { findRoute } from '@/lib/dijkstra';

export default function NearPicker({ origin, dest, value, onPick, prefs }: { prefs?: Parameters<typeof findRoute>[3] | null; origin: string; dest: string; value: string | null; onPick: (id: string) => void }) {
  const [line, setLine] = useState('');
  const hops = findRoute(edges.filter((e) => e.status === 'operational'), origin, dest, prefs ?? undefined) ?? [];
  const ids = [...new Set(hops.map((h) => h.edge.lineId))].filter((id) => id !== 'walk');
  if (!ids.length) return <><p className="opacity-60">Choose a route to narrow this list.</p><StationPicker single label="I’m near" stations={stations.filter((s) => s.status === 'operational')} selected={value ? [value] : []} onPick={onPick} /></>;
  const current = ids.length === 1 ? ids[0] : ids.find((id) => id === line);
  const list = [...new Set(hops.filter((h) => h.edge.lineId === current).flatMap((h) => [h.from, h.to]))];
  return (
    <div className="space-y-1">
      {ids.length > 1 && <div className="flex flex-wrap gap-1">{ids.map((id) => { const l = lines.find((x) => x.id === id); return <button type="button" key={id} aria-pressed={current === id} className="rounded-full border-2 px-3 py-1" style={{ borderColor: l?.color, background: current === id ? l?.color : undefined, color: current === id ? '#fff' : undefined }} onClick={() => setLine(id)}>{l?.name ?? id}</button>; })}</div>}
      {current && <select aria-label="I’m near" className="field" value={value && list.includes(value) ? value : ''} onChange={(e) => onPick(e.target.value)}>
        <option value="" disabled>I’m near…</option>
        {list.map((id) => <option key={id} value={id}>{stations.find((s) => s.id === id)?.name ?? id}</option>)}
      </select>}
    </div>
  );
}
