'use client';
import { lines } from '@/data/lines';
import PrivacyRides from './PrivacyRides';
import { Settings, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DEFAULT_THEME, THEMES, type Theme } from '@/lib/theme';
import StationPicker from './StationPicker';
import { edges } from '@/data/edges';
import { stations } from '@/data/stations';
import { DEFAULT_PREFS, PENALTY, type Prefs } from '@/lib/prefs';
import { load, save } from '@/lib/storage';
import DisplayTab from './DisplayTab';

const walked = new Set(edges.filter((e) => e.lineId === 'walk').flatMap((e) => [e.from, e.to]));
const hubs = stations.filter((s) => s.status === 'operational' && (s.isInterchange || walked.has(s.id)));
const name = (id: string) => stations.find((s) => s.id === id)?.name ?? id;

function chipStyle(id: string) {
  const colors = (stations.find((x) => x.id === id)?.lineIds ?? []).map((l) => lines.find((y) => y.id === l)?.color).filter(Boolean) as string[];
  if (!colors.length) return undefined;
  const band = colors.flatMap((c, i) => [`${c} ${(i * 100) / colors.length}%`, `${c} ${((i + 1) * 100) / colors.length}%`]).join();
  return { border: '2px solid transparent', background: `linear-gradient(#15181d,#15181d) padding-box, linear-gradient(90deg,${band}) border-box`, color: '#fff' };
}

function StationList({ label, ids, onChange }: { label: string; ids: string[]; onChange: (ids: string[]) => void }) {
  return (
    <>
      <div className="flex flex-wrap gap-1">
        {ids.map((id) => (
          <button key={id} type="button" className="rounded-full border border-current/30 px-2 py-1 text-xs" style={chipStyle(id)} aria-label={`Remove ${name(id)}`} onClick={() => onChange(ids.filter((x) => x !== id))}>{name(id)} ×</button>
        ))}
        {!ids.length && <span className="opacity-70">None</span>}
      </div>
      <StationPicker label={label} stations={hubs} selected={ids} onPick={(id) => { if (!ids.includes(id)) onChange([...ids, id]); }} />
    </>
  );
}

type Props = { theme: Theme; onTheme: (t: Theme) => void; open: boolean; setOpen: (v: boolean) => void; prefs: Prefs; onChange: (p: Prefs) => void; onResetAll: () => void };

export default function SettingsPanel({ theme, onTheme, open, setOpen, prefs, onChange, onResetAll }: Props) {
  const [tab, setTab] = useState<'crowded' | 'walks' | 'display' | 'themes' | 'data' | 'privacy'>('crowded');
  const [note, setNote] = useState('');
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent).detail; if (d) setTab(d.tab); setSlot(d?.el ?? null); };
    addEventListener('mc-settings', on);
    return () => removeEventListener('mc-settings', on);
  }, []);
  useEffect(() => {
    if (open) { dispatchEvent(new CustomEvent('mc-open-account', { detail: 'crowded' })); setOpen(false); }
  }, [open, setOpen]);
  return slot ? createPortal(<div className="space-y-2">
            {tab === 'crowded' && (
              <>
                <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.avoidCrowded} onChange={(e) => onChange({ ...prefs, avoidCrowded: e.target.checked })} />Avoid crowded interchanges by default</label>
                <StationList key="crowded" label="Add a crowded interchange" ids={prefs.crowded} onChange={(crowded) => onChange({ ...prefs, crowded })} />
                <label className="block">Penalty strength
                  <select className="field" value={prefs.strength} onChange={(e) => onChange({ ...prefs, strength: e.target.value as Prefs['strength'] })}>
                    {Object.keys(PENALTY).map((k) => <option key={k} value={k}>{k[0].toUpperCase() + k.slice(1)}</option>)}
                  </select>
                </label>
                <button type="button" className="field" onClick={() => onChange({ ...prefs, crowded: DEFAULT_PREFS.crowded, strength: DEFAULT_PREFS.strength })}>Reset to defaults</button>
              </>
            )}
            {tab === 'walks' && (
              <>
                <label className="flex items-center gap-2"><input type="checkbox" checked={prefs.avoidLongWalks} onChange={(e) => onChange({ ...prefs, avoidLongWalks: e.target.checked })} />Avoid long-walk interchanges by default</label>
                <StationList key="walks" label="Add a long-walk station" ids={prefs.longWalks} onChange={(longWalks) => onChange({ ...prefs, longWalks })} />
                <button type="button" className="field" onClick={() => onChange({ ...prefs, longWalks: DEFAULT_PREFS.longWalks, avoidLongWalks: false })}>Reset to defaults</button>
              </>
            )}
            {tab === 'display' && <DisplayTab prefs={prefs} onChange={onChange} />}
            {tab === 'themes' && THEMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={theme === t.id} onClick={() => onTheme(t.id)} data-theme-card={t.id}
                className={`flex shrink-0 items-center gap-3 rounded-xl border border-current/20 p-3 text-left ${theme === t.id ? 'chip-on' : ''}`}>
                <span aria-hidden className="flex h-8 w-12 shrink-0 overflow-hidden rounded-md border border-white/20">
                  {t.swatch.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
                </span>
                <span className="min-w-0 flex-1"><b className="block">{t.name}{t.id === DEFAULT_THEME && <span className="ml-2 text-[10px] font-normal opacity-60">Default</span>}</b><span className="block truncate text-xs opacity-70">{t.summary}</span></span>
              </button>
            ))}
            {tab === 'privacy' && <PrivacyRides />}
            {tab === 'data' && (
              <>
                <button type="button" className="field" onClick={() => { save('mc-card-lock', !load('mc-card-lock', false)); dispatchEvent(new Event('mc-lock')); setNote(load('mc-card-lock', false) ? 'Card positions locked.' : 'Cards can be dragged.'); }}>Lock / unlock card positions</button>
                <button type="button" className="field" onClick={() => { dispatchEvent(new Event('mc-reset')); setNote('Layout reset.'); }}>Reset layout</button>
                <button type="button" className="field !border-red-500/30 text-red-400 hover:bg-red-500/10" onClick={() => { save('mc-metro-trips', { saved: [], recent: [] }); window.dispatchEvent(new Event('mc-metro-trips-cleared')); setNote('Saved and recent routes cleared.'); }}>Clear saved & recent routes</button>
                <button type="button" className="field" onClick={async () => {
                  try { await caches.delete('mc-metro-tiles-v1'); setNote('Cached map tiles cleared.'); } catch { setNote('This browser would not clear the cache.'); }
                }}>Clear cached map tiles</button>
                <button type="button" className="field !border-red-500/30 text-red-400 hover:bg-red-500/10" onClick={() => { onResetAll(); setNote('All settings reset.'); }}>Reset all settings to default</button>
                <p role="status">{note}</p>
                <p className="text-xs opacity-60">Unofficial app. Fares and distances are estimates and may be inaccurate; please verify on the official DMRC app or site.</p>
              </>
            )}
  </div>, slot) : null;
}
