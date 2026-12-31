const carto = process.env.NEXT_PUBLIC_CARTO_KEY;
const maptiler = process.env.NEXT_PUBLIC_MAPTILER_KEY;
const mapbox = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
const osm = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function tiles(dark: boolean) {
  if (carto) return { url: `https://basemaps.cartocdn.com/rastertiles/${dark ? 'dark' : 'light'}_all/{z}/{x}/{y}.png?key=${carto}`, attribution: `${osm} &copy; CARTO`, filter: false };
  if (maptiler) return { url: `https://api.maptiler.com/maps/${dark ? 'dataviz-dark' : 'dataviz-light'}/256/{z}/{x}/{y}.png?key=${maptiler}`, attribution: `${osm} &copy; MapTiler`, filter: false };
  if (mapbox) return { url: `https://api.mapbox.com/styles/v1/mapbox/${dark ? 'dark' : 'light'}-v11/tiles/256/{z}/{x}/{y}?access_token=${mapbox}`, attribution: `${osm} &copy; Mapbox`, filter: false };
  return { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: osm, filter: dark };
}
