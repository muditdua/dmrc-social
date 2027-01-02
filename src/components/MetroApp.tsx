'use client';
import { useExclusive } from '@/lib/overlay';
import { useNearest } from './useNearest';
import Account from './Account';
import InviteSheet from './InviteSheet';
import DragCards from './DragCards';
import FriendsPanel from './FriendsPanel';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { edges } from '@/data/edges';
import { lines } from '@/data/lines';
import { stations } from '@/data/stations';
import { findRoute } from '@/lib/dijkstra';
import { load, save } from '@/lib/storage';
import { withDefaults, DEFAULT_PREFS, PENALTY, type Prefs } from '@/lib/prefs';
import { DEFAULT_THEME, useTheme } from '@/lib/theme';
import SettingsPanel from './SettingsPanel';
import { DIM, HALO, TEXT_SCALE, useDisplayPrefs } from './useDisplayPrefs';
import LayerMenu, { defaultLayers } from './LayerMenu';
import RoutePlanner, { type Query } from './RoutePlanner';

const MetroMap = dynamic(() => import('./MetroMap'), { ssr: false, loading: () => <p className="p-6">Loading map…</p> });

export default function MetroApp() {
  const [layers, setLayers] = useState(defaultLayers);
  const [query, setQuery] = useState<Query>({ from: '', to: '', fewest: false, planned: false, avoid: false, avoidWalks: false });
  const [selected, setSelected] = useState('');
  const [settings, setSettings] = useState(false);
  const [focus, setFocus] = useState<{ lat: number; lng: number } | null>(null);
  const [open, setOpen] = useState({ layers: false, route: false });
  const [ready, setReady] = useState(false);
  // On phones only one drawer is open at a time.
  const show = (which: 'layers' | 'route', value: boolean) =>
    setOpen((o) => (value && window.innerWidth < 768 ? { layers: false, route: false, [which]: true } : { ...o, [which]: value }));

  // Read saved settings and the shared URL only after mount, so server and client HTML match.
  useEffect(() => {
    const saved = load<{ layers?: Partial<typeof defaultLayers>; fewest?: boolean; planned?: boolean; avoid?: boolean }>('mc-metro-settings', {});
    const l = saved.layers ?? {};
    setLayers({ ...defaultLayers, ...l, lines: { ...defaultLayers.lines, ...l.lines }, status: { ...defaultLayers.status, ...l.status }, labels: { ...defaultLayers.labels, ...l.labels } });
    const p = withDefaults(load<Partial<Prefs>>('mc-metro-prefs', {}));
    setPrefs(p);
    const url = new URLSearchParams(location.search);
    const valid = (id: string | null) => stations.some((s) => s.id === id);
    const from = url.get('from'), to = url.get('to');
    const shared = valid(from) && valid(to);
    setQuery({
      from: shared ? from! : '', to: shared ? to! : '',
      fewest: shared ? url.get('mode') === 'minInterchanges' : !!saved.fewest,
      planned: shared ? url.get('planned') === '1' : !!saved.planned,
      avoid: shared ? url.get('avoid') === '1' : p.avoidCrowded,
      avoidWalks: shared ? url.get('walks') === '1' : p.avoidLongWalks,
    });
    if (window.innerWidth >= 768 || shared) setOpen({ layers: false, route: true });
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    save('mc-metro-settings', { layers, fewest: query.fewest, planned: query.planned });
    const params = query.from && query.to
      ? `?from=${query.from}&to=${query.to}&mode=${query.fewest ? 'minInterchanges' : 'fastest'}&planned=${query.planned ? 1 : 0}${query.avoid ? '&avoid=1' : ''}${query.avoidWalks ? '&walks=1' : ''}`
      : '';
    window.history.replaceState(null, '', location.pathname + params);
  }, [ready, layers, query]);

  useEffect(() => {
    document.documentElement.style.colorScheme = 'dark';
  }, [layers.dark]);

  // Escape closes the top-most thing: station card, then drawer, then route.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (settings) setSettings(false);
      else if (selected) setSelected('');
      else if (open.layers || open.route) setOpen({ layers: false, route: false });
      else setQuery((q) => ({ ...q, from: '', to: '' }));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [selected, open, settings]);

  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [theme, setTheme] = useTheme();
  const [excluded, setExcluded] = useState<string[]>([]);
  const changePrefs = (next: Prefs) => {
    // Changing a default also applies it to the current trip.
    if (next.avoidCrowded !== prefs.avoidCrowded) setQuery((q) => ({ ...q, avoid: next.avoidCrowded }));
    if (next.avoidLongWalks !== prefs.avoidLongWalks) setQuery((q) => ({ ...q, avoidWalks: next.avoidLongWalks }));
    setPrefs(next);
    save('mc-metro-prefs', next);
  };
  // Exclusions belong to one trip.
  useEffect(() => { setExcluded([]); }, [query.from, query.to]);
  // Once per load, and never over a route that came from the link or the person.
  const suggest = useNearest((s) => setQuery((q) => (q.from || q.to ? q : { ...q, from: s.id })));
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (!p.has('from') && !p.has('to')) suggest.locate();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const pick = (e: Event) => setSelected((e as CustomEvent<string>).detail);
    addEventListener('mc-select', pick);
    return () => removeEventListener('mc-select', pick);
  }, []);
  useExclusive('route', open.route, () => show('route', false));
  useEffect(() => {
    if (!open.layers) return;
    const away = (e: PointerEvent) => { const t = e.target as Element; if (t.closest('main') && !t.closest('.layers-sheet, [aria-expanded]')) show('layers', false); };
    addEventListener('pointerdown', away, true);
    return () => removeEventListener('pointerdown', away, true);
  }, [open.layers]); // eslint-disable-line react-hooks/exhaustive-deps
  useExclusive('layers', open.layers, () => show('layers', false));
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') show('layers', false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setTheme(DEFAULT_THEME); changePrefs(DEFAULT_PREFS); setLayers(defaultLayers); setExcluded([]); setQuery((q) => ({ ...q, fewest: false, planned: false, avoid: false, avoidWalks: false })); };
  const avoidance = {
    excluded,
    exclude: (id: string) => { setExcluded((x) => (x.includes(id) ? x : [...x, id])); setSelected(''); },
    include: (id: string) => setExcluded((x) => x.filter((v) => v !== id)),
    reset: () => setExcluded([]),
    markCrowded: (id: string) => {
      if (!prefs.crowded.includes(id)) changePrefs({ ...prefs, crowded: [...prefs.crowded, id] });
      setQuery((q) => ({ ...q, avoid: true })); setSelected('');
    },
  };
  // Both variants are computed so they can be compared; switching tabs reuses them.
  const options = useMemo(() => {
    if (!query.from || !query.to || query.from === query.to) return null;
    const usable = query.planned ? edges : edges.filter((e) => e.status === 'operational');
    const find = (fewest: boolean) => findRoute(usable, query.from, query.to, {
      fewest, avoidCrowds: query.avoid, crowdedIds: prefs.crowded, crowdedPenalty: PENALTY[prefs.strength],
      longWalkIds: prefs.longWalks, avoidLongWalks: query.avoidWalks, excludedIds: excluded,
    });
    return { fastest: find(false), fewest: find(true) };
  }, [query.from, query.to, query.planned, query.avoid, query.avoidWalks, prefs, excluded]);
  const route = (query.fewest ? options?.fewest : options?.fastest) ?? null;
  useDisplayPrefs(prefs, !!route);
  // Tapping a station's Start/End button: show it registered, then move on by itself.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), [selected]);
  const choose = (end: 'from' | 'to', id: string) => {
    const other = end === 'from' ? 'to' : 'from';
    const next = { ...query, [end]: id, [other]: query[other] === id ? '' : query[other] };
    setQuery(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setSelected(''); if (next.from && next.to) show('route', true); }, 900);
  };
  // A tap on empty map also puts the planner sheet away on phones.
  const select = useCallback((id: string) => {
    setSelected(id);
    if (!id && window.innerWidth < 768) setOpen((o) => ({ ...o, route: false }));
  }, []);
  // The card closes itself if its station is hidden by the layer toggles.
  const s = stations.find((x) => x.id === selected && x.lineIds.some((l) => layers.lines[l]) && layers.status[x.status]);
  return (
    <main className={`relative h-dvh w-full ${layers.dark ? 'dark-ui' : ''}`}>
      <MetroMap dimOpacity={DIM[prefs.dimming]} halo={HALO[prefs.halo]} textScale={TEXT_SCALE[prefs.labelSize]} focus={focus} layers={layers} route={route} onSelect={select} from={query.from} to={query.to} />
      <RoutePlanner home={prefs.home} work={prefs.work} open={open.route} setOpen={(v) => show('route', v)} query={query} onChange={setQuery} route={route} options={options} avoidance={avoidance}
        onLocate={({ lat, lng }) => { if (!query.to) setFocus({ lat, lng }); }} />
      <SettingsPanel theme={theme} onTheme={setTheme} open={settings} setOpen={setSettings} prefs={prefs} onChange={changePrefs} onResetAll={resetAll} />
      <LayerMenu open={open.layers} setOpen={(v) => show('layers', v)} value={layers} onChange={setLayers}
        onReset={() => { setLayers(defaultLayers); setQuery((q) => ({ ...q, fewest: false, planned: false, avoid: prefs.avoidCrowded, avoidWalks: prefs.avoidLongWalks })); }} />
      {s && (
        <div className="panel absolute left-1/2 top-16 z-[1100] w-72 -translate-x-1/2 p-3 text-sm">
          <button className="float-right" aria-label="Close" onClick={() => setSelected('')}>✕</button>
          <b>{s.name}</b>
          <p>{s.lineIds.map((id) => lines.find((l) => l.id === id)?.name).join(', ')}</p>
          <p>{s.status.replace('_', ' ')} · Phase {s.phase}</p>
          {s.openedDate && <p>Opened {s.openedDate}</p>}
          {s.notes && <p>{s.notes}</p>}
          {route && s.isInterchange && s.id !== query.from && s.id !== query.to && (
            <div className="mt-2 space-y-1">
              <button className="field" onClick={() => avoidance.exclude(s.id)}>Avoid {s.name} for this route</button>
              <button className="field" onClick={() => avoidance.markCrowded(s.id)}>Always mark as crowded</button>
            </div>
          )}
          <div className="mt-2 flex gap-2">
            {([['from', 'Start here', 'bg-green-600'], ['to', 'End here', 'bg-red-600']] as const).map(([end, label, colour]) => (
              <button key={end} aria-pressed={query[end] === s.id} onClick={() => choose(end, s.id)}
                className={`field ${query[end] === s.id ? `!${colour} font-semibold text-white` : ''}`}>
                {query[end] === s.id ? '✓ ' : ''}{label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div id="mc-nav" className="absolute right-3 top-3 z-[900] flex items-center gap-2" />
      <DragCards />
      <InviteSheet />
      <Account />
      <FriendsPanel prefs={{ fewest: query.fewest, avoidCrowds: query.avoid, crowdedIds: prefs.crowded, crowdedPenalty: PENALTY[prefs.strength], longWalkIds: prefs.longWalks, avoidLongWalks: query.avoidWalks, excludedIds: excluded }} from={query.from} to={query.to} />
    </main>
  );
}
