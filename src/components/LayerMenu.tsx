'use client';
import PinsToggle from './PinsToggle';
import { Layers as Icon } from 'lucide-react';
import { lines } from '@/data/lines';
import type { LineId, Status } from '@/data/types';
import Grabber from './Grabber';

export interface Layers {
  lines: Record<LineId, boolean>;
  status: Record<Status, boolean>;
  labels: { station: boolean; all: boolean; interchange: boolean; planned: boolean };
  dark: boolean;
  basemap: boolean;
}

export const defaultLayers: Layers = {
  lines: Object.fromEntries(lines.map((l) => [l.id, true])) as Record<LineId, boolean>,
  status: { operational: true, under_construction: true, planned: true },
  labels: { station: true, all: false, interchange: true, planned: true },
  dark: false,
  basemap: true,
};

function Check({ on, set, text, color }: { on: boolean; set: (v: boolean) => void; text: string; color?: string }) {
  return (
    <label className="flex items-center gap-2 py-0.5">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      {color && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="leading-tight">{text}</span>
    </label>
  );
}

type Props = { value: Layers; onChange: (v: Layers) => void; onReset: () => void; open: boolean; setOpen: (v: boolean) => void };

export default function LayerMenu({ value, onChange, onReset, open, setOpen }: Props) {
  const group = <K extends 'lines' | 'status' | 'labels'>(k: K, id: string, v: boolean) => onChange({ ...value, [k]: { ...value[k], [id]: v } });
  const setLines = (on: (l: (typeof lines)[number]) => boolean) =>
    Object.fromEntries(lines.map((l) => [l.id, on(l)])) as Record<LineId, boolean>;
  const action = 'rounded-md border border-current/30 px-2 py-0.5 text-xs';
  return (
    <>
      {/* Tap or click anywhere else to close. */}
      <div aria-hidden onClick={() => setOpen(false)} className={`fixed inset-0 z-[999] transition-opacity max-md:bg-black/30 ${open ? '' : 'pointer-events-none opacity-0'}`} />
      <div className="pointer-events-none absolute right-16 top-3 z-[1000] flex flex-col items-end gap-2">
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="panel pointer-events-auto flex items-center gap-2 px-3 py-2"><Icon size={18} /> Layers</button>
        <div data-sheet data-open={open} className="panel sheet drawer layers-sheet text-sm md:max-h-[75dvh] md:w-64">
          <Grabber onClose={() => setOpen(false)} />
          <PinsToggle />
<div className="layers-cols">
<div>
          <b>Lines</b>
          <div className="my-1 flex flex-wrap gap-1">
            <button className={action} onClick={() => onChange({ ...value, lines: setLines(() => true) })}>Select all</button>
            <button className={action} onClick={() => onChange({ ...value, lines: setLines(() => false) })}>Deselect all</button>
            <button className={action} onClick={() => onChange({ ...value, lines: setLines((l) => l.status === 'operational'), status: { operational: true, under_construction: false, planned: false } })}>Only operational</button>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 md:grid-cols-1 md:gap-y-0">
            {lines.map((l) => <Check key={l.id} color={l.color} on={value.lines[l.id]} set={(v) => group('lines', l.id, v)} text={l.name} />)}
          </div>
</div>
<div className="space-y-2">
          <div className="flex items-center justify-between"><b>Status</b><button className="rounded-full px-2 md:hidden" aria-label="Close layers" onClick={() => setOpen(false)}>✕</button></div>
          <div className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
            <Check text="Operational" on={value.status.operational} set={(v) => group('status', 'operational', v)} />
            <Check text="Under construction" on={value.status.under_construction} set={(v) => group('status', 'under_construction', v)} />
            <Check text="Planned" on={value.status.planned} set={(v) => group('status', 'planned', v)} />
          </div>
          <b>Labels</b>
          <div className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
            <Check text="Stations" on={value.labels.station} set={(v) => onChange({ ...value, labels: { ...value.labels, station: v, all: v && value.labels.all } })} />
            <Check text="Always show all station labels" on={value.labels.all} set={(v) => onChange({ ...value, labels: { ...value.labels, all: v, station: v || value.labels.station } })} />
            <Check text="Interchanges" on={value.labels.interchange} set={(v) => group('labels', 'interchange', v)} />
            <Check text="Under construction / planned" on={value.labels.planned} set={(v) => group('labels', 'planned', v)} />
          </div>
          <b>Map</b>
          <div className="grid grid-cols-2 gap-x-3 md:grid-cols-1">
            <Check text="Dark map" on={value.dark} set={(v) => onChange({ ...value, dark: v })} />
            <Check text="Show base map" on={value.basemap} set={(v) => onChange({ ...value, basemap: v })} />
          </div>
          <button className="field mt-2" onClick={onReset}>Reset defaults</button>
</div>
</div>
        </div>
      </div>
    </>
  );
}
