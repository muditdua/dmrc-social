'use client';
import { createPortal } from 'react-dom';
import { useNav } from '@/lib/nav';
import PinsToggle from './PinsToggle';
import { Layers as Icon } from 'lucide-react';
import { lines } from '@/data/lines';
import type { LineId, Status } from '@/data/types';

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

function Toggle({ text, on, set, color, boxed }: { text: string; on: boolean; set: (v: boolean) => void; color?: string; boxed?: boolean }) {
  return <label className={`flex items-center gap-2 ${boxed ? 'mc-row' : 'py-1'}`}>{color && <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />}<span className="min-w-0 flex-1">{text}</span><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /></label>;
}

export default function LayerMenu({ value, onChange, onReset, open, setOpen }: Props) {
  const group = <K extends 'lines' | 'status' | 'labels'>(k: K, id: string, v: boolean) => onChange({ ...value, [k]: { ...value[k], [id]: v } });
  const setLines = (on: (l: (typeof lines)[number]) => boolean) =>
    Object.fromEntries(lines.map((l) => [l.id, on(l)])) as Record<LineId, boolean>;
  const nav = useNav();
  const action = 'mc-btn rounded-full px-3 py-1 text-xs';
  return (
    <>
      {nav && createPortal(<button onClick={() => setOpen(!open)} aria-expanded={open} className="mc-navbtn order-2"><Icon size={16} /> Layers</button>, nav)}
      {open && createPortal(<div className="mc-dim" onClick={() => setOpen(false)}>
        <div role="dialog" aria-modal="true" aria-label="Layers" className="mc-shell" onClick={(e) => e.stopPropagation()}>
          <header className="mc-head mc-line"><div className="min-w-0"><h2 className="text-xl font-semibold">Layers</h2><p className="mc-muted text-sm">Customize lines, labels, and map appearance</p></div>
            <div className="flex items-center gap-2"><PinsToggle /><button type="button" className="h-9 w-9 text-xl" aria-label="Close layers" onClick={() => setOpen(false)}>×</button></div></header>
          <div className="mc-body">
<div className="mc-cols mc-cols-layers">
<div>
          <h3 className="mc-label">Lines</h3>
          <div className="my-1 flex flex-wrap gap-1">
            <button className={action} onClick={() => onChange({ ...value, lines: setLines(() => true) })}>Select all</button>
            <button className={action} onClick={() => onChange({ ...value, lines: setLines(() => false) })}>Deselect all</button>
            <button className={action} onClick={() => onChange({ ...value, lines: setLines((l) => l.status === 'operational'), status: { operational: true, under_construction: false, planned: false } })}>Only operational</button>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {lines.map((l) => <Toggle boxed key={l.id} color={l.color} on={value.lines[l.id]} set={(v) => group('lines', l.id, v)} text={l.name} />)}
          </div>
</div>
<div className="space-y-3">
          <div className="mc-card"><h3 className="mc-label">Status</h3>
            <Toggle text="Operational" on={value.status.operational} set={(v) => group('status', 'operational', v)} />
            <Toggle text="Under construction" on={value.status.under_construction} set={(v) => group('status', 'under_construction', v)} />
            <Toggle text="Planned" on={value.status.planned} set={(v) => group('status', 'planned', v)} />
          </div>
          <div className="mc-card"><h3 className="mc-label">Labels</h3>
            <Toggle text="Stations" on={value.labels.station} set={(v) => onChange({ ...value, labels: { ...value.labels, station: v, all: v && value.labels.all } })} />
            <Toggle text="Always show all station labels" on={value.labels.all} set={(v) => onChange({ ...value, labels: { ...value.labels, all: v, station: v || value.labels.station } })} />
            <Toggle text="Interchanges" on={value.labels.interchange} set={(v) => group('labels', 'interchange', v)} />
            <Toggle text="Under construction / planned" on={value.labels.planned} set={(v) => group('labels', 'planned', v)} />
          </div>
          <div className="mc-card"><h3 className="mc-label">Map</h3>
            <Toggle text="Dark map" on={value.dark} set={(v) => onChange({ ...value, dark: v })} />
            <Toggle text="Show base map" on={value.basemap} set={(v) => onChange({ ...value, basemap: v })} />
          </div>
          <button type="button" className="mc-btn w-full py-2.5" onClick={onReset}>Reset defaults</button>
</div>
</div>
          </div>
        </div>
      </div>, document.body)}
    </>
  );
}
