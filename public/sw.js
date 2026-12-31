// Offline support. Bump VERSION to discard old app caches.
const VERSION = 'v6';
// On local addresses file names can stay the same while the code changes, so always ask the server first.
const LOCAL = /^(localhost$|127\.|10\.|100\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(self.location.hostname);
const SHELL = `mc-metro-shell-${VERSION}`;
const STATIC = `mc-metro-static-${VERSION}`;
const TILES = 'mc-metro-tiles-v1';
const MAX_TILES = 250;
const TILE_HOSTS = ['tile.openstreetmap.org', 'basemaps.cartocdn.com', 'api.maptiler.com', 'api.mapbox.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(['/', '/manifest.webmanifest'])).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mc-metro-') && ![SHELL, STATIC, TILES].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function navigate(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok && new URL(request.url).pathname === '/') await cache.put('/', response.clone());
    return response;
  } catch {
    return (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit && !LOCAL) return hit;
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    if (hit) return hit; // offline
    throw error;
  }
}

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_TILES)).map((k) => cache.delete(k)));
}

// Stale-while-revalidate. Only CORS responses are stored: opaque ones eat far more quota.
async function tile(event) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(event.request);
  const fresh = fetch(event.request).then(async (response) => {
    if (response.ok) {
      await cache.put(event.request, response.clone());
      await trim(cache);
    }
    return response;
  }).catch(() => new Response('', { status: 404 }));
  if (!hit) return fresh;
  event.waitUntil(fresh);
  return hit;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // API and admin pages always go to the network and are never cached.
  if (url.origin === self.location.origin && /^\/(api\/|mcp|\.well-known\/)/.test(url.pathname)) return;
  const same = url.origin === self.location.origin;
  if (request.mode === 'navigate' && same) event.respondWith(navigate(request));
  else if (same && url.pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request));
  else if (same && /^\/(manifest\.webmanifest|icon.*\.(png|svg))$/.test(url.pathname)) event.respondWith(cacheFirst(request));
  else if (TILE_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) event.respondWith(tile(event));
});
