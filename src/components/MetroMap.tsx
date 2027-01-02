'use client';
import FriendPins from './FriendPins';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { load, save } from '@/lib/storage';
import { Compass, Maximize } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CircleMarker, Marker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { lines } from '@/data/lines';
import { stations } from '@/data/stations';
import { edges } from '@/data/edges';
import type { Station } from '@/data/types';
import { renderers } from '@/lib/renderers';
import { placeLabels } from '@/lib/labels';
import type { Hop } from '@/lib/dijkstra';
import { tiles } from '@/lib/tiles';
import type { Layers } from './LayerMenu';
import RouteLayer, { keyStops } from './RouteLayer';
import Rotator from './Rotator';
import { prefersLessMotion } from './useDisplayPrefs';

const byId = new Map(stations.map((s) => [s.id, s]));
const dash = { operational: undefined, under_construction: '10 8', planned: '2 8' };

function FitNetwork({ tick, layers }: { tick: number; layers: Layers }) {
  const map = useMap();
  useEffect(() => {
    if (!tick) return;
    // Planned and under-construction stations would stretch the view, so only operational ones count.
    const open = stations.filter((s) => s.status === 'operational');
    const shown = open.filter((s) => isVisible(s, layers));
    const bounds = L.latLngBounds((shown.length ? shown : open).map((s) => [s.lat, s.lng] as [number, number]));
    // At least zoom 10, so the network fills a phone screen even if the far ends fall just outside.
    const zoom = Math.min(12, Math.max(10, map.getBoundsZoom(bounds, false, L.point(48, 48))));
    // On wide screens, shift the view so the open route panel does not cover the western end.
    const panel = window.innerWidth >= 768 ? document.querySelector<HTMLElement>('.planner-sheet[data-open="true"]')?.offsetWidth ?? 0 : 0;
    map.flyTo(map.unproject(map.project(bounds.getCenter(), zoom).subtract([panel / 2, 0]), zoom), zoom, { animate: !prefersLessMotion() });
  }, [tick]); // only when the button is pressed
  return null;
}

function paddingFor(el: HTMLElement): [number, number] {
  const view = el.closest('.map-frame')!;
  return [(el.clientWidth - Math.min(view.clientWidth, el.clientWidth)) / 2 + 60, (el.clientHeight - Math.min(view.clientHeight, el.clientHeight)) / 2 + 60];
}

// Pan to a located station. On phones, aim high so the open drawer does not cover it.
function FocusStation({ focus }: { focus: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    const zoom = Math.max(map.getZoom(), 14);
    const lift = window.innerWidth < 768 ? map.getSize().y * 0.3 : 0;
    map.flyTo(map.unproject(map.project([focus.lat, focus.lng], zoom).add([0, lift]), zoom), zoom, { animate: !prefersLessMotion() });
  }, [focus, map]);
  return null;
}

// On wide screens keep the route clear of the planner (left) and the route card (right).
function fitOptions(el: HTMLElement) {
  const rotated = el.clientWidth > window.innerWidth;
  // On phones, fit into the space above the open sheet, leaving room for the Start/End labels.
  if (!rotated && window.innerWidth < 768) {
    const sheet = document.querySelector<HTMLElement>('.planner-sheet[data-open="true"]')?.offsetHeight ?? 20;
    return { paddingTopLeft: [28, 76] as [number, number], paddingBottomRight: [Math.min(175, window.innerWidth * 0.46), sheet + 16] as [number, number] };
  }
  if (rotated || window.innerWidth < 1000) return { padding: paddingFor(el) };
  const left = document.querySelector<HTMLElement>('.planner-sheet[data-open="true"]')?.offsetWidth ?? 0;
  return { paddingTopLeft: [left + 40, 60] as [number, number], paddingBottomRight: [360, 40] as [number, number] };
}

// After a resize, re-centre the whole network, but only if the view was already zoomed out.
function KeepFramed({ idle }: { idle: boolean }) {
  const map = useMap();
  useEffect(() => {
    const frame = () => { if (idle && map.getZoom() <= 11) map.fitBounds([...byId.values()].filter((s) => s.status === 'operational').map((s) => [s.lat, s.lng] as [number, number]), { padding: [24, 24] }); };
    map.on('resize', frame);
    return () => { map.off('resize', frame); };
  }, [map, idle]);
  return null;
}

function FitRoute({ route }: { route: Hop[] | null }) {
  // A rotated map is larger than the screen, so pad by the hidden margin too.
  const map = useMap();
  useEffect(() => {
    if (!route?.length) return;
    // Wait a moment so the sheet has its final height before measuring it.
    const timer = setTimeout(() => map.flyToBounds(route.flatMap((h) => [byId.get(h.from)!, byId.get(h.to)!]).map((s) => [s.lat, s.lng] as [number, number]), { ...fitOptions(map.getContainer()), animate: !prefersLessMotion() }), window.innerWidth < 768 ? 300 : 0);
    return () => clearTimeout(timer);
  }, [route, map]);
  return null;
}

// Stations at the end of a line get label priority after interchanges.
const degree = new Map<string, number>();
for (const e of edges) for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
const lineEnds = new Set([...degree].filter(([, n]) => n === 1).map(([id]) => id));

export const isVisible = (s: Station, layers: Layers) => layers.status[s.status] && s.lineIds.some((l) => layers.lines[l]);

type StationProps = { dimOpacity: number; s: Station; color?: string; dim: boolean; dark: boolean; labelled: boolean; small: boolean; onSelect: (id: string) => void };

// Memoised so that only stations whose appearance changes are touched.
const StationMarker = memo(function StationMarker({ dimOpacity, s, color, dim, dark, labelled, small, onSelect }: StationProps) {
  const map = useMap();
  const center = useMemo(() => [s.lat, s.lng] as [number, number], [s]);
  const style = useMemo(() => ({ color: s.isInterchange ? (dark ? '#eee' : '#111') : color, fillColor: '#fff', fillOpacity: dim ? dimOpacity : 1, opacity: dim ? dimOpacity : 1, weight: 3 }), [s, color, dim, dark, dimOpacity]);
  const events = useMemo(() => ({ click: () => onSelect(s.id), contextmenu: () => onSelect(s.id) }), [s, onSelect]);
  return (
    <CircleMarker renderer={renderers(map).stations} center={center} radius={s.isInterchange ? 7 : 5} pathOptions={style} bubblingMouseEvents={false} eventHandlers={events}>
      {labelled && <Tooltip permanent direction="right"><span className={`label ${small ? 'label-small' : ''} ${dim ? 'label-dim' : ''}`}>{s.name}</span></Tooltip>}
    </CircleMarker>
  );
});

type MarkersProps = { dimOpacity: number; textScale: number; layers: Layers; angle: number; route: Hop[] | null; onSelect: (id: string) => void };

const Markers = memo(function Markers({ layers, angle, route, onSelect, dimOpacity, textScale }: MarkersProps) {
  // With a route active, everything off it fades; start, end and change labels come from RouteLayer.
  const { onRoute, keyIds } = useMemo(() => {
    const stops = route?.length ? keyStops(route) : null;
    return { onRoute: new Set(route?.flatMap((h) => [h.from, h.to])), keyIds: new Set(stops ? [stops.start, stops.end, ...stops.changes] : []) };
  }, [route]);
  const [zoom, setZoom] = useState(12);
  const map = useMap();
  const [view, setView] = useState(() => map.getBounds().pad(0.3));
  useMapEvents({ zoomend: (e) => setZoom(e.target.getZoom()), moveend: () => setView(map.getBounds().pad(0.3)), resize: () => setView(map.getBounds().pad(0.3)), click: () => onSelect('') });
  const visible = useMemo(() => stations.filter((s) => isVisible(s, layers)), [layers]);
  const labelled = useMemo(() => {
    const wanted = visible.filter((s) =>
      s.status !== 'operational' ? layers.labels.planned && (layers.labels.all || zoom >= 13)
      : s.isInterchange ? layers.labels.interchange
      : layers.labels.station && (layers.labels.all || zoom >= 11));
    // "Always show all" skips overlap hiding too.
    if (layers.labels.all) return new Set(wanted.map((s) => s.id));
    return placeLabels(wanted, zoom, angle, lineEnds, textScale);
  }, [visible, layers, zoom, angle, textScale]);
  return visible.map((s) => (
    <StationMarker dimOpacity={dimOpacity} key={s.id} s={s} color={lines.find((l) => s.lineIds.includes(l.id) && layers.lines[l.id])?.color}
      dim={!!route && !onRoute.has(s.id)} dark={layers.dark} small={zoom < 13}
      labelled={labelled.has(s.id) && !keyIds.has(s.id) && view.contains([s.lat, s.lng])} onSelect={onSelect} />
  ));
});

const path = (from: string, to: string) => [byId.get(from)!, byId.get(to)!].map((s) => [s.lat, s.lng] as [number, number]);

// Redrawn only when the layer toggles change or a route starts or ends.
const Network = memo(function Network({ layers, opacity }: { layers: Layers; opacity: number }) {
  const renderer = renderers(useMap()).edges;
  return edges.map((e) => {
    const line = lines.find((l) => l.id === e.lineId);
    if (e.lineId === 'walk') {
      if (!isVisible(byId.get(e.from)!, layers) && !isVisible(byId.get(e.to)!, layers)) return null;
      return <Polyline key={`${e.from}-${e.to}-walk`} renderer={renderer} interactive={false} positions={path(e.from, e.to)} pathOptions={{ color: '#888', weight: 3, dashArray: '2 6', opacity }} />;
    }
    if (!line || !layers.lines[line.id] || !layers.status[e.status]) return null;
    return <Polyline key={`${e.from}-${e.to}-${e.lineId}`} renderer={renderer} interactive={false} positions={path(e.from, e.to)}
      pathOptions={{ color: line.color, weight: 5, opacity, dashArray: dash[e.status] }} />;
  });
});

type Display = { dimOpacity: number; halo: number; textScale: number };
type Props = Display & { layers: Layers; route: Hop[] | null; focus: { lat: number; lng: number } | null; from: string; to: string; onSelect: (id: string) => void };

function MetroMap({ layers, route, focus, from, to, onSelect, dimOpacity, halo, textScale }: Props) {
  const t = tiles(layers.dark);
  // Unbounded so the CSS transition never spins the long way round; shown as 0–359.
  const [angle, setAngle] = useState(0);
  const saveBearing = useRef(false);
  useEffect(() => setAngle(load('mc-map-bearing', 0)), []);
  useEffect(() => {
    if (!saveBearing.current) { saveBearing.current = true; return; }
    const t = setTimeout(() => save('mc-map-bearing', ((angle % 360) + 360) % 360), 300);
    return () => clearTimeout(t);
  }, [angle]);
  const [fit, setFit] = useState(0);
  // Two-finger twist rotates live by writing styles once per frame; React only hears the result.
  const bearing = useRef(angle);
  bearing.current = angle;
  useEffect(() => {
    const el = spin.current?.parentElement;
    if (!el) return;
    let start: number | null = null, engaged: number | null = null, base = 0, now = 0, frame = 0;
    const measure = (t: TouchList) => (Math.atan2(t[1].clientY - t[0].clientY, t[1].clientX - t[0].clientX) * 180) / Math.PI;
    const wrap = (d: number) => ((d + 540) % 360) - 180;
    const paint = () => {
      frame = 0;
      const node = spin.current;
      if (!node) return;
      node.style.transform = `translate(-50%, -50%) rotate(${now}deg)`;
      node.style.setProperty('--counter', `${-now}deg`);
    };
    const begin = (e: TouchEvent) => { if (e.touches.length === 2) { start = measure(e.touches); engaged = null; base = now = bearing.current; } };
    const move = (e: TouchEvent) => {
      if (start === null || e.touches.length !== 2) return;
      const turn = wrap(measure(e.touches) - start);
      if (engaged === null) {
        if (Math.abs(turn) < 10) return; // dead zone keeps plain pinches north-up
        engaged = turn;
        setAngle(base + 0.01); // grows the map surface once, before it turns
      }
      now = base + wrap(turn - engaged);
      frame ||= requestAnimationFrame(paint);
    };
    const end = () => { if (start === null) return; start = null; if (engaged !== null) setAngle(Math.round(now)); };
    const opts = { capture: true, passive: true };
    el.addEventListener('touchstart', begin, opts); el.addEventListener('touchmove', move, opts); el.addEventListener('touchend', end, opts); el.addEventListener('touchcancel', end, opts);
    return () => { cancelAnimationFrame(frame); el.removeEventListener('touchstart', begin, true); el.removeEventListener('touchmove', move, true); el.removeEventListener('touchend', end, true); el.removeEventListener('touchcancel', end, true); };
  }, []);
  const shown = ((angle % 360) + 360) % 360;
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = frame.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.deltaY) setAngle((a) => a + Math.sign(e.deltaY) * 5);
    };
    el.addEventListener('wheel', wheel, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', wheel, { capture: true });
  }, []);

  // Promote the map to its own GPU layer only while it is turning.
  const spin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!angle) return;
    const el = spin.current!;
    el.style.willChange = 'transform';
    const timer = setTimeout(() => { el.style.willChange = ''; }, 300);
    return () => clearTimeout(timer);
  }, [angle]);

  const size = shown ? '142vmax' : '100%';
  return (
    <div ref={frame} className={`map-frame relative h-full w-full overflow-hidden ${layers.basemap ? '' : 'no-basemap'}`}>
    <div ref={spin} className="map-spin" style={{ width: size, height: size, transform: `translate(-50%, -50%) rotate(${angle}deg)`, '--counter': `${-angle}deg` } as CSSProperties}>
    <MapContainer minZoom={9.5} zoomSnap={0.25} center={[28.68, 77.26]} zoom={12} zoomControl={false} attributionControl={false} className="h-full w-full">
      <Rotator angle={angle} />
      {layers.basemap && <TileLayer crossOrigin="anonymous" key={`${t.url}-${layers.dark}`} url={t.url} attribution={t.attribution} className={t.filter ? 'dark-tiles' : ''} />}
      <Network layers={layers} opacity={route ? dimOpacity : 1} />
      <KeepFramed idle={!route?.length} />
      <FriendPins />
      {route && route.length > 0 && <RouteLayer halo={halo} route={route} dark={layers.dark} onSelect={onSelect} />}
      <Markers dimOpacity={dimOpacity} textScale={textScale} layers={layers} angle={angle} route={route} onSelect={onSelect} />
      <FitRoute route={route} />
      <FocusStation focus={focus} />
      {([[from, '#16a34a'], [to, '#dc2626']] as const).map(([id, colour]) => byId.has(id) && (
        <Marker key={`${id}-${colour}`} position={[byId.get(id)!.lat, byId.get(id)!.lng]} interactive={false}
          icon={L.divIcon({ className: '', iconSize: [0, 0], html: `<span class="pulse-ring" style="border-color:${colour}"></span>` })} />
      ))}
      <FitNetwork tick={fit} layers={layers} />
    </MapContainer>
    </div>
    <button className="panel absolute right-3 top-16 z-[900] p-2 max-md:top-20" aria-label="Fit whole network" title="Fit whole network"
      onClick={() => { setAngle(Math.round(angle / 360) * 360); setFit(fit + 1); }}><Maximize size={18} /></button>
    {shown !== 0 && (
      <button className="panel absolute right-3 top-28 z-[900] max-md:top-32 p-2.5" aria-label="Reset bearing to north" title="Reset bearing to north" onClick={() => setAngle(Math.round(angle / 360) * 360)}><Compass size={18} style={{ rotate: `${angle}deg` }} /></button>
    )}
    {layers.basemap && <div className="panel absolute bottom-0 right-0 z-[900] px-1 text-[10px]" dangerouslySetInnerHTML={{ __html: t.attribution }} />}
    </div>
  );
}

// Opening drawers or typing must not re-render the map.
export default memo(MetroMap);
