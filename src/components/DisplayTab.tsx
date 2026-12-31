'use client';
import { stations } from '@/data/stations';
import type { Prefs } from '@/lib/prefs';
import StationPicker from './StationPicker';

const open = stations.filter((s) => s.status === 'operational');

function StationPick({ label, id, onPick }: { label: string; id: string; onPick: (id: string) => void }) {
  return (
    <div>
      <div className="flex justify-between">{label} station
        {id && <button type="button" className="text-xs underline" onClick={() => onPick('')}>Remove {label}</button>}
      </div>
      <StationPicker single label={`${label} station`} stations={open} selected={id ? [id] : []} onPick={onPick} />
    </div>
  );
}

export default function DisplayTab({ prefs, onChange }: { prefs: Prefs; onChange: (p: Prefs) => void }) {
  const check = (key: 'reducedMotion' | 'haptics' | 'wakeLock', label: string) => (
    <label className="flex items-center gap-2"><input type="checkbox" checked={prefs[key]} onChange={(e) => onChange({ ...prefs, [key]: e.target.checked })} />{label}</label>
  );
  const select = (key: 'halo' | 'labelSize' | 'dimming', label: string, options: [string, string][]) => (
    <label className="block">{label}
      <select className="field" value={prefs[key]} onChange={(e) => onChange({ ...prefs, [key]: e.target.value })}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  return (
    <>
      {check('reducedMotion', 'Reduce motion')}
      {check('haptics', 'Haptic feedback (supported phones)')}
      {check('wakeLock', 'Keep screen awake while a route is open')}
      {select('halo', 'Route halo thickness', [['standard', 'Standard'], ['thick', 'Thick'], ['extra', 'Extra thick']])}
      {select('labelSize', 'Station label size', [['small', 'Small'], ['default', 'Default'], ['large', 'Large']])}
      {select('dimming', 'Dimming of other lines', [['subtle', 'Subtle'], ['balanced', 'Balanced'], ['focus', 'Focus']])}
      <StationPick label="Home" id={prefs.home} onPick={(home) => onChange({ ...prefs, home })} />
      <StationPick label="Work" id={prefs.work} onPick={(work) => onChange({ ...prefs, work })} />
    </>
  );
}
