import assert from 'node:assert/strict';
import { test } from 'node:test';
import { edges } from '../src/data/edges';
import { stations } from '../src/data/stations';
import { findRoute, type Hop, type RouteOptions } from '../src/lib/dijkstra';
import { fareBreakdown } from '../src/lib/fare';
import { tripStats } from '../src/lib/trip';
import { checkAuthRequest, open, pkceMatches, seal } from '../src/lib/oauth';
import { TIER1, TIER2 } from '../src/lib/transfers';
import { planRoute, resolveStation } from '../src/lib/planRoute';
import { tripFare } from '../src/lib/tripFare';
import { airportFare } from '../src/lib/airportFare';

const live = edges.filter((e) => e.status === 'operational');
const go = (from: string, to: string, options?: RouteOptions, graph = live) => {
  const route = findRoute(graph, from, to, options);
  assert.ok(route, `no route ${from} → ${to}`);
  return route;
};
const via = (route: Hop[]) => [route[0].from, ...route.map((h) => h.to)];

test('every edge joins known stations', () => {
  const ids = new Set(stations.map((s) => s.id));
  assert.deepEqual(edges.filter((e) => !ids.has(e.from) || !ids.has(e.to)), []);
});

test('Magenta Line stays in two sections', () => {
  const [a, b] = ['krishna-park-extension', 'deepali-chowk'];
  assert.ok(!live.some((e) => [e.from, e.to].includes(a) && [e.from, e.to].includes(b)));
  assert.equal(findRoute(live.filter((e) => e.lineId === 'magenta'), a, b), null);
  assert.ok(go(a, b).some((h) => h.edge.lineId !== 'magenta'));
  assert.ok(go(a, b, {}, edges).every((h) => h.edge.lineId === 'magenta'), 'planned mode uses the gap');
});

test('Blue Line branches need a change at Yamuna Bank', () => {
  assert.deepEqual(tripStats(go('vaishali', 'noida-electronic-city')).changes, ['yamuna-bank']);
  assert.deepEqual(tripStats(go('dwarka-sector-21', 'vaishali', { fewest: true })).changes, []);
  assert.deepEqual(tripStats(go('dwarka-sector-21', 'noida-electronic-city', { fewest: true })).changes, []);
});

test('Rapid Metro joins at Sikanderpur and its loop is one-way', () => {
  const route = go('sector-55-56', 'rajiv-chowk');
  assert.deepEqual(tripStats(route).changes, ['sikanderpur']);
  assert.ok(via(go('cyber-city', 'sikanderpur')).includes('dlf-phase-3'));
  assert.ok(!via(go('sikanderpur', 'cyber-city')).includes('dlf-phase-3'));
});

test('Pink Line ring works in both directions', () => {
  const ring = live.filter((e) => e.lineId === 'pink' && ![e.from, e.to].includes('gokulpuri') && !['shiv-vihar', 'johri-enclave'].includes(e.to));
  const first = via(go('majlis-park', 'maujpur-babarpur', {}, ring));
  // Cut the first way round: the other way must still get there.
  const cut = ring.filter((e) => !([e.from, e.to].includes(first[0]) && [e.from, e.to].includes(first[1])));
  const second = via(go('majlis-park', 'maujpur-babarpur', {}, cut));
  assert.notEqual(first[1], second[1]);
});

test('avoiding crowds moves the change away from a hub when it can', () => {
  const normal = tripStats(go('rithala', 'hauz-khas'));
  const calm = tripStats(go('rithala', 'hauz-khas', { avoidCrowds: true }));
  assert.ok(normal.changes.includes('kashmere-gate'));
  assert.ok(!calm.changes.some((id) => ['kashmere-gate', 'rajiv-chowk'].includes(id)), calm.changes.join());
});

test('excluded interchanges are routed around, or give no route', () => {
  const route = go('rithala', 'hauz-khas', { excludedIds: ['kashmere-gate'] });
  assert.ok(!tripStats(route).changes.includes('kashmere-gate'));
  const around = findRoute(live, 'vaishali', 'noida-electronic-city', { excludedIds: ['yamuna-bank'] });
  assert.ok(!around || !tripStats(around).changes.includes('yamuna-bank'));
  assert.equal(findRoute(live, 'rithala', 'depot-station', { excludedIds: ['noida-sector-52'] }), null);
});

test('custom crowded and long-walk penalties change the route', () => {
  const usual = tripStats(go('rithala', 'rajouri-garden')).changes[0];
  const crowded = go('rithala', 'rajouri-garden', { avoidCrowds: true, crowdedIds: [usual], crowdedPenalty: 1000 });
  assert.ok(!tripStats(crowded).changes.includes(usual));
  const walked = go('rithala', 'rajouri-garden', { avoidLongWalks: true, longWalkIds: ['netaji-subhash-place'] });
  assert.equal(usual, 'netaji-subhash-place');
  assert.ok(!tripStats(walked).changes.includes(usual));
});

// Fixed weekday: Sundays and holidays use lower slabs.
const MONDAY = new Date(2026, 11, 28);
const WANT = { token: 32, card: 28.8, offPeak: 25.92 };

test('benchmark: Uttari Pitampura to Mayapuri, direct or via Majlis Park', () => {
  const [a, b] = ['uttari-pitampura-prashant-vihar', 'mayapuri'];
  const direct = go(a, b);
  const detour = go(a, b, { excludedIds: ['madhuban-chowk'] });
  assert.ok(via(direct).includes('madhuban-chowk') && via(detour).includes('majlis-park'));
  for (const route of [direct, detour]) {
    const { km } = tripStats(route);
    assert.deepEqual(fareBreakdown(km, MONDAY), WANT);
  }
  console.log(`Uttari Pitampura → Mayapuri fare distance: ${tripStats(direct).km.toFixed(2)} km (limit 12)`);
});

test('benchmark: Nanaksar - Sonia Vihar to Haiderpur Village', () => {
  const stats = tripStats(go('nanaksar-sonia-vihar', 'haiderpur-village'));
  assert.deepEqual(stats.changes, ['majlis-park']);
  assert.ok(stats.minutes >= 26 && stats.minutes <= 28, String(stats.minutes));
  assert.deepEqual(fareBreakdown(stats.km, MONDAY), WANT);
  console.log(`Nanaksar → Haiderpur Village fare distance: ${stats.km.toFixed(2)} km (limit 12), ${stats.minutes} min`);
});

test('August 2025 slabs, holidays and discounts', () => {
  const monday = new Date(2026, 11, 28);
  assert.deepEqual([2, 5, 12, 21, 32, 33].map((km) => fareBreakdown(km, monday).token), [11, 21, 32, 43, 54, 64]);
  assert.deepEqual([2, 5, 12, 21, 32, 33].map((km) => fareBreakdown(km, new Date(2027, 0, 26)).token), [11, 11, 21, 32, 43, 54]);
  assert.deepEqual(fareBreakdown(10, monday), { token: 32, card: 28.8, offPeak: 25.92 });
});

test('Airport Express uses the station-pair matrix, with no off-peak extra', () => {
  const route = go('new-delhi', 'dwarka-sector-21');
  assert.ok(route.every((h) => h.edge.lineId === 'airport'));
  const fare = tripFare(route, tripStats(route).km, MONDAY)!;
  assert.deepEqual([fare.token, fare.card, fare.offPeak], [64, 57.6, 57.6]);
  const ids = ['new-delhi', 'shivaji-stadium', 'dhaula-kuan', 'delhi-aerocity', 'igi-airport-t3', 'dwarka-sector-21', 'yashobhoomi-dwarka-sector-25'];
  for (const a of ids) for (const b of ids) assert.equal(airportFare(a, b), airportFare(b, a));
  assert.equal(airportFare('new-delhi', 'yashobhoomi-dwarka-sector-25'), 75);
});

test('Rapid Metro is a flat ₹20, added to the DMRC fare on mixed trips', () => {
  const only = go('sector-55-56', 'cyber-city');
  assert.equal(tripFare(only, tripStats(only).km, MONDAY)!.token, 20);
  const mixed = go('sector-55-56', 'rajiv-chowk');
  const fare = tripFare(mixed, tripStats(mixed).km, MONDAY)!;
  assert.deepEqual(fare.parts.map((p) => p.label), ['DMRC', 'Rapid Metro']);
  assert.equal(fare.token, fareBreakdown(tripStats(mixed).km, MONDAY).token + 20);
});

test('long-walk tiers name real stations, and avoiding them never breaks reachability', () => {
  for (const id of [...Object.keys(TIER1), ...Object.keys(TIER2)]) assert.ok(stations.some((s) => s.id === id), id);
  go('rithala', 'depot-station', { avoidLongWalks: true, longWalkIds: Object.keys(TIER1) });
  go('delhi-aerocity', 'sarojini-nagar', { avoidLongWalks: true, longWalkIds: Object.keys(TIER1) });
});

test('MCP planner resolves names and reports fares', () => {
  assert.equal(resolveStation('hauz').id, 'hauz-khas');
  assert.throws(() => resolveStation('nagar'), /ambiguous/);
  assert.throws(() => resolveStation('Rajiv Chowkk'), /Rajiv Chowk/);
  const plan = planRoute({ from: 'New Delhi', to: 'dwarka sector 21' }, 'https://example.test');
  assert.equal(plan.fares?.token, 64);
  assert.match(plan.url, /from=new-delhi&to=dwarka-sector-21&mode=fastest/);
});

test('OAuth codes and tokens are signed, typed and expiring; PKCE and redirects are checked', () => {
  process.env.MCP_SECRET = 'unit-test-secret';
  const code = seal('code', { a: 1 }, 60);
  assert.ok(open('code', code));
  assert.equal(open('token', code), null);
  assert.equal(open('code', `${code}x`), null);
  assert.equal(open('code', seal('code', {}, -1)), null);
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'; // RFC 7636 appendix B
  const challenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
  assert.ok(pkceMatches(verifier, challenge));
  const params = { client_id: 'c', redirect_uri: 'https://example.test/cb', response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256' };
  assert.equal(typeof checkAuthRequest(new URLSearchParams(params)), 'object');
  for (const bad of [{ redirect_uri: 'http://evil.test/cb' }, { redirect_uri: 'javascript:alert(1)' }, { code_challenge_method: 'plain' }])
    assert.equal(typeof checkAuthRequest(new URLSearchParams({ ...params, ...bad })), 'string');
});
