import L from 'leaflet';

// One renderer per layer, created once per map. The large network draws to canvas; the short
// active route stays SVG so its dashes can animate. Separate panes keep the stacking order fixed.
const cache = new WeakMap<L.Map, ReturnType<typeof create>>();

function create(map: L.Map) {
  const pane = (name: string, z: number) => { map.createPane(name).style.zIndex = String(z); return name; };
  return {
    edges: L.canvas({ pane: 'overlayPane' }),
    stations: L.canvas({ pane: pane('stations', 420), tolerance: 6 }), // a little slack for fingers
    routeGlow: L.svg({ pane: pane('route-glow', 445) }), // separate, so dash frames do not repaint the blur
    routeLines: L.svg({ pane: pane('route-lines', 450) }),
    routeStops: L.svg({ pane: pane('route-stops', 460) }),
  };
}

export function renderers(map: L.Map) {
  let r = cache.get(map);
  if (!r) cache.set(map, (r = create(map)));
  return r;
}
