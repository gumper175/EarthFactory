// Vehicle routes. Vehicles carry real cargo taken from the source hub and delivered to the destination hub.
import { VEHICLES } from '../data/machines.js';
import { ITEMS } from '../data/items.js';
import { NI } from './region.js';
import { routeRoad } from './path.js';
import { Big } from '../core/big.js';

export const PH = { LOAD: 0, GO: 1, UNLOAD: 2, BACK: 3 };
export class Transport {
  constructor(game) { this.game = game; this.routes = []; this.nextId = 1; }
  hub(p) { const R = this.game.S.regions[p[0]]; const e = R && R.ents.get(p[1]); return e && e.d.role === 'hub' ? e : null; }
  // Validates and prices a route without creating it.
  plan(type, a, b) {
    const V = VEHICLES[type], A = this.hub(a), B = this.hub(b);
    if (!A || !B) return { why: 'Pick two stations' };
    if (A === B) return { why: 'Pick two different stations' };
    if (A.d.vehicle !== type || B.d.vehicle !== type) return { why: `Both ends need a ${VEHICLES[type].name.toLowerCase()} station` };
    const inter = a[0] !== b[0];
    if (inter && !V.inter) return { why: V.name + 's cannot leave the region' };
    if (!inter && !V.local) return { why: V.name + 's only travel between regions' };
    const g = this.geometry(type, a, b, A, B);
    if (!g) return { why: 'No open road between the stations' };
    const cost = V.cost + V.perTile * g.dist;
    return { dist: g.dist, path: g.path, cost: Big.of(cost).mul(this.game.costMul()), ok: true };
  }
  geometry(type, a, b, A, B) {
    const c = e => [e.x + e.d.size / 2, e.y + e.d.size / 2], [ax, ay] = c(A), [bx, by] = c(B);
    if (a[0] !== b[0]) return { dist: 160 + 45 * Math.abs(a[0] - b[0]), path: null };
    if (type === 'truck') { const p = routeRoad(this.game.S.regions[a[0]], A, B); return p && { dist: len(p), path: p }; }
    if (type === 'train') { const p = [[ax, ay], [bx, ay], [bx, by]]; return { dist: len(p), path: p }; }
    return { dist: Math.max(1, Math.hypot(ax - bx, ay - by)), path: [[ax, ay], [bx, by]] };
  }
  add(type, a, b, item, vehicles, inv, id) {
    const r = { id: id || this.nextId++, type, a, b, item, veh: vehicles || [newVeh()], inv: Big.of(inv), dist: 1, path: null, topo: -1, err: null, moved: 0, rate: 0, carry: 0 };
    this.nextId = Math.max(this.nextId, r.id + 1);
    this.routes.push(r); this.check(r, true);
    return r;
  }
  vehicleCost(r) { return Big.of(VEHICLES[r.type].cost * (1 + .25 * r.veh.length)).mul(this.game.costMul()); }
  remove(r) { this.routes = this.routes.filter(q => q !== r); }
  dropHub(reg, id) { const gone = this.routes.filter(r => (r.a[0] === reg && r.a[1] === id) || (r.b[0] === reg && r.b[1] === id)); for (const r of gone) this.remove(r); return gone; }
  check(r, force) {
    const A = this.hub(r.a), B = this.hub(r.b);
    if (!A || !B) { r.err = 'Station missing'; return; }
    const R = this.game.S.regions[r.a[0]];
    if (!force && (r.a[0] !== r.b[0] || r.type !== 'truck' || r.topo === R.topo)) return;
    r.topo = R.topo;
    if (!force && r.path && r.path.every(([x, y]) => { const e = R.at(Math.floor(x), Math.floor(y)); return !e || e.d.role === 'belt' || e.d.role === 'under'; })) return;
    const g = this.geometry(r.type, r.a, r.b, A, B);
    r.err = g ? null : 'Road blocked';
    if (g) { r.path = g.path; r.dist = g.dist; if (r.path) r.seg = segs(r.path); }
  }
  capOf(type) { return Math.floor(VEHICLES[type].cap * this.game.fx.transCap); }
  cycle(r) { const V = VEHICLES[r.type]; return 2 * r.dist / (V.speed * this.game.fx.transSpeed) + 2 * V.load; }
  pick(r, A) { // cargo choice: the filter, otherwise whatever is most plentiful
    if (r.item >= 0) return A.I[r.item] >= 1 ? r.item : -1;
    let b = -1, q = 0; for (let n = 0; n < NI; n++) if (A.I[n] > q) { q = A.I[n]; b = n; }
    return q >= 1 ? b : -1;
  }
  tick(dt) {
    for (const h of this.hubs || []) { h.kwX = 0; h.act = false; }
    const hubs = this.hubs = [];
    const fx = this.game.fx;
    for (const r of this.routes) {
      this.check(r);
      const A = this.hub(r.a), B = this.hub(r.b), V = VEHICLES[r.type];
      if (!A || !B) continue;
      hubs.push(A, B);
      const pw = A.net < 0 ? 0 : A.pw, cap = this.capOf(r.type); let moving = 0;
      for (const v of r.veh) {
        if (v.ph === PH.LOAD) {
          if (r.err) continue;
          v.w += dt;
          const n = this.pick(r, A);
          if (n >= 0 && v.t <= 0 && (A.I[n] >= cap || v.w > 10)) { v.t = V.load; v.it = n; v.n = 0; A.act = true; }
          if (v.t > 0) { A.act = true; v.t -= dt; if (v.t <= 0) { const q = Math.min(cap, Math.floor(A.I[v.it])); A.I[v.it] -= q; A.tot -= q; v.n = q; v.w = 0; v.t = 0; if (q > 0) v.ph = PH.GO; } }
        } else if (v.ph === PH.GO || v.ph === PH.BACK) {
          moving++; v.t += dt * V.speed * fx.transSpeed * pw / r.dist;
          if (v.t >= 1) { v.ph = v.ph === PH.GO ? PH.UNLOAD : PH.LOAD; v.t = v.ph === PH.UNLOAD ? V.load : 0; v.w = 0; }
        } else {
          B.act = true; if (v.t > 0) v.t -= dt;
          if (v.t <= 0) { const q = Math.min(v.n, Math.max(0, Math.floor(B.cap - B.totO))); B.O[v.it] += q; B.totO += q; v.n -= q; r.moved += q; if (v.n <= 0) { v.ph = PH.BACK; v.t = 0; this.game.S.st.deliveries++; } }
        }
      }
      A.kwX = (A.kwX || 0) + moving * V.kw * (this.game.S.regions[r.a[0]].adv.energy || 1);
      if (moving) A.act = true;
    }
  }
  // Aggregated flow for offline time. Loads already on vehicles stay on them.
  flow(dt) {
    for (const r of this.routes) {
      this.check(r);
      const A = this.hub(r.a), B = this.hub(r.b); if (!A || !B || r.err || A.net < 0) continue;
      const V = VEHICLES[r.type], cap = this.capOf(r.type);
      A.kwX = r.veh.length * V.kw * (this.game.S.regions[r.a[0]].adv.energy || 1);
      let q = r.veh.length * cap / this.cycle(r) * dt * A.pw + r.carry; const max = r.veh.length * cap * 4 + q; q = Math.min(q, max);
      let left = Math.floor(q); r.carry = Math.min(1, q - left);
      while (left > 0) {
        const n = this.pick(r, A), k = n < 0 ? 0 : Math.floor(Math.min(left, A.I[n], Math.max(B.cap, cap) - B.totO));
        if (k <= 0) break;
        A.I[n] -= k; A.tot -= k; B.O[n] += k; B.totO += k; left -= k; r.moved += k; this.game.S.st.deliveries += k / cap;
      }
    }
  }
  save() { return this.routes.map(r => ({ id: r.id, type: r.type, a: r.a, b: r.b, item: r.item < 0 ? null : ITEMS[r.item].id, inv: r.inv.toString(), veh: r.veh.map(v => [v.ph, +v.t.toFixed(3), v.it, v.n]) })); }
}
export const newVeh = () => ({ ph: PH.LOAD, t: 0, w: 0, it: -1, n: 0 });
const len = p => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return Math.max(1, d); };
export function segs(p) { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return s; }
export function along(r, t) { // position and heading at fraction t of the path
  const s = r.seg, p = r.path, d = t * s[s.length - 1]; let i = 1;
  while (i < s.length - 1 && s[i] < d) i++;
  const a = p[i - 1], b = p[i] || a, f = s[i] > s[i - 1] ? (d - s[i - 1]) / (s[i] - s[i - 1]) : 0;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, b[0] - a[0], b[1] - a[1]];
}
