// Blueprints: relative layouts of machines, belts and poles. Prices, research and terrain rules always apply on placement.
import { MACHINES, BELT_TIERS } from '../data/machines.js';
import { RECIPES } from '../data/recipes.js';
import { ITEMS, ITEM } from '../data/items.js';
import { BELTY } from './region.js';
import { whyNot, techFor, machineCost } from './build.js';
import { Big, ZERO } from '../core/big.js';
export const BP_LIMIT = 1500;
export function capture(R, x0, y0, x1, y1) {
  const list = [], seen = new Set();
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const e = R.at(x, y);
    if (!e || seen.has(e) || e.d.hidden) continue;
    if (e.x < x0 || e.y < y0 || e.x + e.d.size - 1 > x1 || e.y + e.d.size - 1 > y1) continue;
    seen.add(e); list.push(e);
  }
  if (!list.length) return null;
  const mx = Math.min(...list.map(e => e.x)), my = Math.min(...list.map(e => e.y));
  const w = Math.max(...list.map(e => e.x + e.d.size)) - mx, h = Math.max(...list.map(e => e.y + e.d.size)) - my;
  return {
    v: 1, w, h, list: list.map(e => {
      const o = { t: e.d.id, x: e.x - mx, y: e.y - my, r: e.r };
      if (e.rc) o.rc = e.rc; if (e.tier) o.tier = e.tier; if (e.io) o.io = 1; if (e.f >= 0) o.f = ITEMS[e.f].id; if (e.pr !== 1) o.pr = e.pr;
      return o;
    }),
  };
}
export function rotateBp(b) { // quarter turn clockwise
  return { ...b, w: b.h, h: b.w, list: b.list.map(o => ({ ...o, x: b.h - o.y - MACHINES[o.t].size, y: o.x, r: (o.r + 1) & 3 })) };
}
export function check(G, R, b, x, y) { // returns { cost, why, bad:Set(index) }
  let cost = ZERO, why = null; const bad = new Set(), extra = {};
  b.list.forEach((o, i) => {
    const d = MACHINES[o.t], t = techFor(G, d, o.tier);
    if (t) { why ||= `${d.name}${o.tier ? ' (' + BELT_TIERS[o.tier].name + ')' : ''} is not researched yet`; bad.add(i); }
    if (o.rc && RECIPES[o.rc].tech && !G.S.tech[RECIPES[o.rc].tech]) { why ||= `Recipe "${RECIPES[o.rc].name}" is not researched yet`; bad.add(i); }
    const w = whyNot(R, d, x + o.x, y + o.y); if (w) { why ||= `${d.name}: ${w[0].toLowerCase() + w.slice(1)}`; bad.add(i); }
    const k = d.fixed ? 0 : (extra[d.id] = (extra[d.id] || 0) + 1) - 1;
    cost = cost.add(machineCost(G, d, o.tier || 0, k));
  });
  if (!why && !G.S.money.gte(cost)) why = `Costs ${G.$(cost)}, you have ${G.$(G.S.money)}`;
  return { cost, why, bad };
}
export function paste(G, b, x, y) {
  const R = G.region, c = check(G, R, b, x, y);
  if (c.why) return c;
  const ids = [];
  for (const o of b.list) {
    const r = G.build.place(MACHINES[o.t], x + o.x, y + o.y, o.r, { tier: o.tier, io: o.io, rc: o.rc, f: o.f ? ITEM[o.f].n : -1, quiet: true });
    if (r.e) { ids.push(r.e.id); if (o.pr !== undefined) r.e.pr = o.pr; r.e.rcSet = !!o.rc; } else { c.why = r.why; break; }
  }
  G.build.push({ k: 'add', R: R.idx, ids });
  if (!c.why) G.S.st.blueprints++;
  return { ...c, n: ids.length };
}
// Strict validation for imported files. Anything unknown is refused with a reason.
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export function validate(o) {
  const fail = m => { throw new Error(m); };
  if (!o || typeof o !== 'object' || o.kind !== 'earth-factory-blueprint') fail('This is not an Earth Factory’s blueprint file');
  const b = o.bp; if (!b || b.v !== 1 || !Array.isArray(b.list) || !b.list.length) fail('The blueprint is empty or from an unknown version');
  if (b.list.length > BP_LIMIT) fail(`Blueprints can hold up to ${BP_LIMIT} parts`);
  const int = (v, a, z) => Number.isInteger(v) && v >= a && v <= z, cells = new Set(), list = [];
  let w = 0, h = 0;
  for (const p of b.list) {
    const d = p && own(MACHINES, p.t) ? MACHINES[p.t] : null;
    if (!d || d.hidden) fail('Unknown machine in blueprint');
    if (!int(p.x, 0, 255) || !int(p.y, 0, 255) || !int(p.r, 0, 3)) fail('Bad position in blueprint');
    if (p.rc !== undefined && (!own(RECIPES, p.rc) || !d.kinds || !d.kinds.includes(RECIPES[p.rc].kind))) fail('Recipe does not match its machine');
    if (p.tier !== undefined && (!d.tiered || !int(p.tier, 0, BELT_TIERS.length - 1))) fail('Bad belt tier');
    if (p.f !== undefined && !own(ITEM, p.f)) fail('Unknown item filter');
    if (p.io !== undefined && (p.io !== 1 || d.role !== 'under')) fail('Bad underground part');
    if (p.pr !== undefined && !int(p.pr, 0, 2)) fail('Bad power priority');
    for (let i = 0; i < d.size; i++) for (let j = 0; j < d.size; j++) { const k = (p.x + i) * 1000 + p.y + j; if (cells.has(k)) fail('Overlapping machines in blueprint'); cells.add(k); }
    w = Math.max(w, p.x + d.size); h = Math.max(h, p.y + d.size);
    const q = { t: p.t, x: p.x, y: p.y, r: p.r }; for (const k of ['rc', 'tier', 'f', 'io', 'pr']) if (p[k] !== undefined) q[k] = p[k];
    list.push(q);
  }
  return { name: String(o.name || 'Imported').replace(/[<>&"]/g, '').slice(0, 28), bp: { v: 1, w, h, list } };
}
export const exportBp = (name, bp) => JSON.stringify({ kind: 'earth-factory-blueprint', name, bp });
export { Big, BELTY };
