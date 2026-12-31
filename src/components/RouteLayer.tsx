'use client';
import { Fragment, memo } from 'react';
import { CircleMarker, Polyline, Tooltip, useMap } from 'react-leaflet';
import { lines } from '@/data/lines';
import { stations } from '@/data/stations';
import { isChange, type Hop } from '@/lib/dijkstra';
import { renderers } from '@/lib/renderers';

const byId = new Map(stations.map((s) => [s.id, s]));
const at = (id: string) => [byId.get(id)!.lat, byId.get(id)!.lng] as [number, number];

/** Start, end and every station where the rider changes. */
export function keyStops(route: Hop[]) {
  const changes = route.flatMap((h, i) => (i && isChange(route[i - 1], h) ? [h.from] : []));
  return { start: route[0].from, end: route.at(-1)!.to, changes };
}

function RouteLayer({ route, dark, halo, onSelect }: { route: Hop[]; dark: boolean; halo: number; onSelect: (id: string) => void }) {
  const { routeGlow, routeLines, routeStops } = renderers(useMap());
  const casing = dark ? '#05070d' : '#0f172a';
  const outline = halo - 4; // the thickness setting
  const colour = (leg: Hop[]) => lines.find((l) => l.id === leg[0].edge.lineId)?.color ?? '#888';
  const points = (leg: Hop[]) => [at(leg[0].from), ...leg.map((h) => at(h.to))];
  const path = [at(route[0].from), ...route.map((h) => at(h.to))];
  const legs: Hop[][] = [];
  for (const h of route) {
    const leg = legs.at(-1);
    if (leg && leg[0].edge.lineId === h.edge.lineId) leg.push(h); else legs.push([h]);
  }
  const { start, end, changes } = keyStops(route);
  const click = (id: string) => ({ bubblingMouseEvents: false, eventHandlers: { click: () => onSelect(id), contextmenu: () => onSelect(id) } });
  const flag = (id: string, color: string, prefix: string) => (
    <Fragment key={prefix}>
      <CircleMarker renderer={routeStops} center={at(id)} radius={13} {...click(id)} pathOptions={{ color, weight: 4, fillColor: '#fff', fillOpacity: 1 }}>
        <Tooltip permanent direction="right" offset={[10, 0]}><span className="label label-key" style={{ borderColor: color }}>{prefix}: {byId.get(id)!.name}</span></Tooltip>
      </CircleMarker>
      <CircleMarker renderer={routeStops} center={at(id)} radius={5} interactive={false} pathOptions={{ stroke: false, fillColor: color, fillOpacity: 1 }} />
    </Fragment>
  );
  return (
    <>
      <>
        {legs.map((leg, i) => (
          <Polyline key={`glow-${i}-${leg[0].from}-${leg.at(-1)!.to}-${colour(leg)}`} renderer={routeGlow} interactive={false} className="route-halo"
            positions={points(leg)} pathOptions={{ color: colour(leg), weight: outline + 8, opacity: 0.38 }} />
        ))}
        <Polyline renderer={routeLines} positions={path} interactive={false} pathOptions={{ color: casing, weight: outline, opacity: 1 }} />
        {legs.map((leg, i) => (
          <Polyline renderer={routeLines} key={`${i}-${leg[0].from}-${leg.at(-1)!.to}`} interactive={false}
            positions={[at(leg[0].from), ...leg.map((h) => at(h.to))]}
            pathOptions={{ color: lines.find((l) => l.id === leg[0].edge.lineId)?.color ?? '#888', weight: 7, opacity: 1 }} />
        ))}
        {/* Dashes march from start to end. */}
        <Polyline renderer={routeLines} key={`march-${path.join()}`} positions={path} interactive={false} className="route-march"
          pathOptions={{ color: '#fff', weight: 3, opacity: 0.9, dashArray: '4 14' }} />
      </>
      <>
        {route.slice(1).map((h) => (
          <CircleMarker renderer={routeStops} key={h.from} center={at(h.from)} radius={4} {...click(h.from)} pathOptions={{ color: '#0f172a', weight: 2, fillColor: '#fff', fillOpacity: 1 }} />
        ))}
        {[...new Set(changes)].map((id) => (
          <CircleMarker renderer={routeStops} key={`x-${id}`} center={at(id)} radius={10} {...click(id)} pathOptions={{ color: '#f59e0b', weight: 5, fillColor: '#fff', fillOpacity: 1 }}>
            <Tooltip permanent direction="right" offset={[8, 0]}><span className="label label-key" style={{ borderColor: '#f59e0b' }}>Change: {byId.get(id)!.name}</span></Tooltip>
          </CircleMarker>
        ))}
        {flag(start, '#16a34a', 'Start')}
        {flag(end, '#dc2626', 'End')}
      </>
    </>
  );
}

export default memo(RouteLayer);
