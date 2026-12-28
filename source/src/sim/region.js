// One factory region: entities on a grid, belts carrying individual items, power networks, pollution.
// `tick` is the detailed 20 Hz simulation. `coarse` (coarse.js) is the aggregated one for background and offline time.
import { ITEMS, ITEM } from '../data/items.js';
import { MACHINES, BELT_TIERS, SPACING, levelSpeed, levelPower } from '../data/machines.js';
import { RECIPES, recipesFor } from '../data/recipes.js';
import { REGIONS } from '../data/regions.js';
import { Big } from '../core/big.js';
import { World, chunkKey } from './world.js';

export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 east, 1 south, 2 west, 3 north
export const TICK = 1 / 20;
export const NI = ITEMS.length;
export const WASTE = ITEM.waste.n;
export const NET_LIMIT = 500; // kW a network can carry before it needs transformers
const MAX_BELT = 12;          // tiles per second, hard cap that keeps one tick below one tile
export const UNDER_RANGE = 6; // entry to exit distance, five tiles hidden between them
export const gk = (x, y) => (x + 8192) * 16384 + (y + 8192);
export const BELTY = { belt: 1, split: 1, merge: 1, sort: 1, under: 1 };
export const ST = { RUN: 0, INPUT: 1, FULL: 2, POWER: 3, OFF: 4, DRY: 5, LINK: 6, RECIPE: 7, IDLE: 8, FUEL: 9, PAIR: 10 };
export const STATUS = [
  ['Running', 'ok'], ['Waiting for input', 'warn'], ['Output blocked', 'warn'], ['Not enough power', 'bad'], ['Switched off', 'off'],
  ['Deposit exhausted', 'bad'], ['No power connection', 'bad'], ['Choose a recipe', 'warn'], ['Idle', 'off'], ['Out of fuel', 'bad'], ['No matching exit', 'bad'],
];

export class Region {
  constructor(game, idx) {
    this.game = game; this.idx = idx; this.def = REGIONS[idx];
    this.world = new World(game.S.seed, idx, game.S.hard);
    this.ents = new Map(); this.grid = new Map(); this.nextId = 1;
    this.owned = new Set(); this.mined = {}; this.poll = 0; this.vent = 0; this.focus = null;
    this.list = {}; this.order = []; this.nets = []; this.cables = [];
    this.dirty = true; this.topo = 0; this.tickN = 0;
    this.cntP = new Float64Array(NI); this.cntC = new Float64Array(NI); this.emaP = new Float64Array(NI); this.emaC = new Float64Array(NI);
    this.sold = 0; this.income = 0; this.eff = 1; this.emit = 0; this.scrub = 0; this.power = { gen: 0, max: 0, use: 0, need: 0, bat: 0, batMax: 0 };
    this.fxv = -1; this.adv = {}; this.rpS = 0; this.secT = 0;
  }
  // ---- grid ---------------------------------------------------------------------------------
  at(x, y) { return this.grid.get(gk(x, y)); }
  ownsTile(x, y) { return this.owned.has(chunkKey(x >> 4, y >> 4)); }
  *parcels() { for (const k of this.owned) yield [Math.floor(k / 1024) - 512, k % 1024 - 512]; }
  own(cx, cy) { this.owned.add(chunkKey(cx, cy)); this.world.chunk(cx, cy).keep = true; }
  remaining(dep) { return Math.max(0, dep.total * this.game.fx.veins - (this.mined[dep.id] || 0)); }
  add(def, x, y, r, o = {}) {
    const e = {
      id: o.id || this.nextId++, d: def, x, y, r, lv: o.lv || 1, inv: o.inv || Big.of(0), pr: o.pr ?? 1, on: o.on ?? true,
      st: ST.IDLE, act: false, pw: 0, ut: 0, prog: o.prog || 0, net: -1, kwNow: 0,
    };
    if (e.id >= this.nextId) this.nextId = e.id + 1;
    if (BELTY[def.role]) {
      e.tier = o.tier || 0; e.io = o.io || 0; e.f = o.f ?? -1; e.bn = 0; e.len = 1; e.rr = 0; e.last = -1;
      e.it = new Uint8Array(3); e.ps = new Float32Array(3); e.fr = new Uint8Array(3);
      if (o.items) this.loadItems(e, o.items);
    } else {
      e.I = new Float64Array(NI); e.O = new Float64Array(NI); e.tot = 0; e.totO = 0; e.w = o.w || 0; e.fr = o.fr || 0; e.rc = o.rc || null; e.busy = null;
      e.rr = 0; e.kj = o.kj || 0; e.oc = o.oc || 1; e.f = o.f ?? -1;
      for (const [n, q] of o.I || []) { e.I[n] = q; e.tot += q; }
      for (const [n, q] of o.O || []) { e.O[n] = q; e.totO += q; }
      if (o.busy && RECIPES[o.busy]) e.busy = RECIPES[o.busy];
      if (def.role === 'drill') this.bindDrill(e);
      if (def.role === 'maker') { e.recs = recipesFor(def.kinds); if (!e.rc && !def.auto) e.rc = this.defaultRecipe(e); }
      if (def.role === 'gen' && def.fuel) e.fuels = Object.entries(def.fuel).map(([k, q]) => [ITEM[k].n, q]);
    }
    this.ents.set(e.id, e); this.game.count(def.id, 1);
    for (let i = 0; i < def.size; i++) for (let j = 0; j < def.size; j++) this.grid.set(gk(x + i, y + j), e);
    this.dirty = true; this.topo++;
    return e;
  }
  del(e) {
    this.ents.delete(e.id); this.game.count(e.d.id, -1);
    for (let i = 0; i < e.d.size; i++) for (let j = 0; j < e.d.size; j++) if (this.at(e.x + i, e.y + j) === e) this.grid.delete(gk(e.x + i, e.y + j));
    e.dead = true; this.dirty = true; this.topo++;
  }
  defaultRecipe(e) { const l = this.unlocked(e); return l.length ? l[0].id : null; }
  unlocked(e) { return e.recs.filter(r => !r.tech || this.game.S.tech[r.tech]); }
  bindDrill(e) {
    const b = this.drillTarget(e.d, e.x, e.y);
    e.dep = b.dep; e.cov = b.cov;
  }
  // Which deposit a drill would work on, and what share of its footprint covers it.
  drillTarget(def, x, y) {
    const cnt = new Map(); let hard = null;
    for (let i = 0; i < def.size; i++) for (let j = 0; j < def.size; j++) {
      const d = this.world.depAt(x + i, y + j);
      if (!d) continue;
      if (!canMine(def, d)) { hard = d; continue; }
      cnt.set(d, (cnt.get(d) || 0) + 1);
    }
    let dep = null, n = 0;
    for (const [d, c] of cnt) if (c > n) { dep = d; n = c; }
    return { dep, cov: n / (def.size * def.size), hard };
  }
  // ---- topology -----------------------------------------------------------------------------
  relink() {
    this.dirty = false;
    const L = this.list = { drill: [], maker: [], belts: [], store: [], sell: [], hub: [], gen: [], battery: [], trafo: [], pole: [], power: [] };
    for (const e of this.ents.values()) {
      const role = e.d.role;
      if (BELTY[role]) { L.belts.push(e); e.nx = null; e.out3 = null; e.link = null; e.back = null; e.feed = 0; continue; }
      L[role].push(e);
      if (e.d.pole && role !== 'pole') L.pole.push(e);
      if (e.d.kw) L.power.push(e);
      if (e.d.kinds) this.setCaps(e);
    }
    for (const e of L.belts) if (e.d.role === 'under') {
      if (e.io) continue;
      let len = 1;
      for (let k = 1; k <= UNDER_RANGE; k++) {
        const t = this.at(e.x + DX[e.r] * k, e.y + DY[e.r] * k);
        if (t && t.d.role === 'under' && t.r === e.r) { if (t.io) { e.link = t; t.back = e; len = k; } break; }
      }
      this.resizeBelt(e, len);
    }
    for (const e of L.belts) {
      const to = d => { const t = this.at(e.x + DX[d], e.y + DY[d]); return t && takes(t, d) ? t : null; };
      if (e.d.role === 'split' || e.d.role === 'sort') e.out3 = [to(e.r), to((e.r + 3) & 3), to((e.r + 1) & 3)];
      else if (e.d.role === 'under' && !e.io) e.nx = e.link;
      else e.nx = to(e.r);
      for (const [t, d] of e.out3 ? e.out3.map((t, i) => [t, [e.r, (e.r + 3) & 3, (e.r + 1) & 3][i]]) : [[e.nx, e.r]]) if (t && BELTY[t.d.role]) t.feed |= 1 << d;
    }
    for (const e of this.ents.values()) if (!BELTY[e.d.role]) {
      const w = e.d.role === 'maker' ? (e.r + 1) & 3 : -1;
      e.outs = hasOut(e) ? this.sideTargets(e, e.r) : [];
      e.wouts = w >= 0 ? this.sideTargets(e, w) : [];
      for (const t of e.outs) if (BELTY[t.d.role]) t.feed |= 1 << e.r;
      for (const t of e.wouts) if (BELTY[t.d.role]) t.feed |= 1 << w;
    }
    // corner shape for rendering: a belt fed only from one side bends
    for (const e of L.belts) if (e.d.role === 'belt') {
      const back = e.feed & (1 << e.r), l = e.feed & (1 << ((e.r + 1) & 3)), rr = e.feed & (1 << ((e.r + 3) & 3));
      e.bend = back || (l && rr) || !(l || rr) ? 0 : l ? 1 : 2;
      e.from = e.bend === 1 ? (e.r + 1) & 3 : e.bend === 2 ? (e.r + 3) & 3 : e.r;
    }
    // downstream-first order so a queue advances as one piece
    const order = [], mark = new Map();
    for (const s of L.belts) {
      if (mark.has(s)) continue;
      const stack = [[s, 0]];
      mark.set(s, 1);
      while (stack.length) {
        const top = stack[stack.length - 1], e = top[0], outs = e.out3 || [e.nx];
        let pushed = false;
        while (top[1] < outs.length) {
          const t = outs[top[1]++];
          if (t && BELTY[t.d.role] && !mark.has(t)) { mark.set(t, 1); stack.push([t, 0]); pushed = true; break; }
        }
        if (!pushed) { order.push(e); stack.pop(); }
      }
    }
    this.order = order;
    this.relinkPower();
    this.fxv = -1;
    for (const e of L.belts) if (e.d.role === 'under') e.st = e.link || e.back ? ST.IDLE : ST.PAIR;
  }
  sideTargets(e, side) {
    const out = [], s = e.d.size;
    for (let k = 0; k < s; k++) {
      const x = side === 0 ? e.x + s : side === 2 ? e.x - 1 : e.x + k, y = side === 1 ? e.y + s : side === 3 ? e.y - 1 : e.y + k;
      const t = this.at(x, y);
      if (t && t !== e && takes(t, side) && !out.includes(t)) out.push(t);
    }
    return out;
  }
  resizeBelt(e, len) {
    const cap = Math.round(len / SPACING);
    if (e.len === len && e.it.length === cap) return;
    const it = new Uint8Array(cap), ps = new Float32Array(cap), fr = new Uint8Array(cap), n = Math.min(cap, e.bn);
    for (let i = 0; i < n; i++) { it[i] = e.it[i]; ps[i] = Math.min(e.ps[i], len - i * SPACING); fr[i] = e.fr[i]; }
    e.it = it; e.ps = ps; e.fr = fr; e.bn = n; e.len = len;
  }
  relinkPower() {
    const poles = this.list.pole, par = poles.map((_, i) => i);
    const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    const c = e => [e.x + e.d.size / 2, e.y + e.d.size / 2];
    const cell = new Map(), ck = (x, y) => (x + 1000) * 4096 + y + 1000, edges = [];
    poles.forEach((p, i) => {
      const [x, y] = c(p), gx = Math.floor(x / 9), gy = Math.floor(y / 9);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of cell.get(ck(gx + a, gy + b)) || []) {
        const [u, v] = c(poles[j]), d = Math.hypot(u - x, v - y);
        if (d <= Math.max(p.d.wire, poles[j].d.wire) + .01) edges.push([d, i, j]);
      }
      const k = ck(gx, gy); (cell.get(k) || cell.set(k, []).get(k)).push(i);
    });
    edges.sort((a, b) => a[0] - b[0]);
    this.cables = [];
    for (const [, i, j] of edges) { const a = find(i), b = find(j); if (a !== b) { par[a] = b; this.cables.push([poles[i], poles[j]]); } }
    const ids = new Map(); this.nets = [];
    poles.forEach((p, i) => {
      const f = find(i);
      if (!ids.has(f)) { ids.set(f, this.nets.length); this.nets.push({ i: this.nets.length, cons: [], gens: [], bats: [], trafo: [], gen: 0, max: 0, use: 0, need: 0, limit: NET_LIMIT, sat: [1, 1, 1], over: false, bat: 0, batMax: 0 }); }
      p.net = ids.get(f);
    });
    // each powered entity joins the nearest pole that covers it
    const cover = new Map();
    for (const p of poles) {
      const R = p.d.pole, [px, py] = c(p);
      for (let x = Math.floor(px - R); x < px + R; x++) for (let y = Math.floor(py - R); y < py + R; y++) {
        const e = this.at(x, y);
        if (!e || BELTY[e.d.role] || e === p) continue;
        const d = Math.hypot(x + .5 - px, y + .5 - py), o = cover.get(e);
        if (!o || d < o[0]) cover.set(e, [d, p.net]);
      }
    }
    for (const e of this.ents.values()) {
      if (BELTY[e.d.role]) continue;
      const v = cover.get(e);
      if (!e.d.pole) e.net = v ? v[1] : -1;
      const n = this.nets[e.net];
      if (!n) { if (e.d.kw) e.pw = 0; continue; }
      if (e.d.kw) n.cons.push(e);
      if (e.d.role === 'gen') n.gens.push(e); else if (e.d.role === 'battery') n.bats.push(e); else if (e.d.role === 'trafo') n.trafo.push(e);
    }
    // wind turbines crowd each other
    const wind = this.list.gen.filter(g => g.d.spacing);
    for (const g of wind) { let n = 0; for (const h of wind) if (h !== g && Math.max(Math.abs(h.x - g.x), Math.abs(h.y - g.y)) <= g.d.spacing) n++; g.crowd = Math.pow(.85, n); }
  }
  // ---- derived rates, refreshed when any modifier changes ---------------------------------------
  refresh() {
    const fx = this.game.fx, a = this.def.adv, foc = this.focus;
    this.fxv = this.game.fxv;
    const A = this.adv = {
      mine: fx.mineSpeed * (a.mineSpeed || 1) * (foc === 'mining' ? 1.5 : 1), yield: fx.mineYield * (a.mineYield || 1),
      proc: fx.proc * (a.proc || 1) * (foc === 'production' ? 1.5 : 1), smelt: a.smelt || 1, chem: a.chem || 1,
      energy: fx.energy * (a.energy || 1), power: fx.power * (a.power || 1), sell: (a.sell || 1) * (foc === 'export' ? 1.5 : 1),
      research: fx.research * (a.research || 1) * (foc === 'science' ? 1.5 : 1),
    };
    for (const e of this.ents.values()) {
      const d = e.d, L = levelSpeed(e.lv), oc = e.oc || 1;
      if (d.role === 'drill') e.rate = d.rate * e.cov * L * A.mine * oc;
      else if (d.role === 'maker') {
        const k = d.kinds[0];
        e.rate = d.speed * L * A.proc * oc * (k === 'smelt' ? A.smelt : k === 'chem' || k === 'oil' ? A.chem : k === 'recycle' || k === 'treat' ? fx.recycle : 1);
        this.setCaps(e);
      } else if (d.role === 'gen') e.rate = d.gen * L * A.power * (e.crowd || 1) + (d.id === 'mast' ? fx.supply : 0);
      else if (d.role === 'sell') { e.rate = d.sell * L; e.cap = Math.max(20, d.sell * 12) * fx.storage * L; }
      else if (d.role === 'store' || d.role === 'hub') e.cap = d.store * fx.storage * (1 + .25 * (e.lv - 1));
      else if (d.role === 'battery') { e.cap = d.kj * L; e.rate = d.io * L; }
      else if (d.role === 'trafo') e.rate = d.trafo * L * fx.trafo;
      e.kwMax = d.kw * levelPower(e.lv) * A.energy * oc * oc;
      if (BELTY[d.role]) e.v = Math.min(MAX_BELT, BELT_TIERS[e.tier].speed * fx.belt);
    }
  }
  setCaps(e) {
    e.cap = this.game.fx.storage; e.capI = e.capI || new Float64Array(NI); e.capI.fill(0);
    const list = e.rc && RECIPES[e.rc] ? [RECIPES[e.rc]] : e.d.auto ? this.unlocked(e) : [];
    e.act_recs = list;
    for (const r of list) for (const [n, q] of r.ins) e.capI[n] = Math.max(e.capI[n], Math.ceil(Math.max(q * 4, q / r.time * (e.rate || 1) * 6) * e.cap));
  }
  outCap(e, r) { return Math.ceil(Math.max(6, r ? r.outs.reduce((t, o) => t + o[1], 0) / r.time * e.rate * 8 : e.rate * 8) * this.game.fx.storage); }
  // ---- item transfer --------------------------------------------------------------------------
  // Offer one item to entity t, travelling in direction dir. Returns true when it was taken.
  give(t, n, dir, over = 0) {
    const d = t.d;
    switch (d.role) {
      case 'belt': case 'under': case 'split': case 'merge': case 'sort': {
        if (t.bn >= t.it.length) return false;
        if (d.role === 'merge' && t.last === dir && t.bn && this.mergeWaiting(t, dir)) return false;
        let p = over;
        if (t.bn) { const lim = t.ps[t.bn - 1] - SPACING; if (lim < -1e-4) return false; if (p > lim) p = Math.max(0, lim); }
        t.it[t.bn] = n; t.ps[t.bn] = p; t.fr[t.bn] = dir; t.bn++; t.last = dir;
        return true;
      }
      case 'maker': if (t.I[n] >= t.capI[n]) return false; t.I[n]++; t.tot++; return true;
      case 'store': case 'hub': case 'sell': if (t.tot >= t.cap || (n === WASTE && d.role === 'sell')) return false; if (t.f >= 0 && t.f !== n && d.role !== 'sell') return false; t.I[n]++; t.tot++; return true;
      case 'gen': { if (!t.fuels) return false; for (const [f, q] of t.fuels) if (f === n) { if (t.I[n] >= Math.max(5, q * 60)) return false; t.I[n]++; t.tot++; return true; } return false; }
    }
    return false;
  }
  mergeWaiting(t, dir) {
    for (let k = 0; k < 4; k++) {
      if (k === dir || k === ((t.r + 2) & 3) || !(t.feed & (1 << k))) continue;
      const b = this.at(t.x - DX[k], t.y - DY[k]);
      if (b && (BELTY[b.d.role] ? b.bn && b.ps[0] >= b.len - .05 : b.totO > 0)) return true;
    }
    return false;
  }
  moveBelt(e, dt) {
    if (!e.bn) return;
    const step = e.v * dt, ps = e.ps;
    let lim = e.len, i = 0;
    while (i < e.bn) {
      let p = ps[i] + step;
      if (i === 0 && p >= e.len) {
        if (this.exit(e, e.it[0], p - e.len)) { // hand over the front item, then treat the next one as front
          for (let k = 1; k < e.bn; k++) { e.it[k - 1] = e.it[k]; ps[k - 1] = ps[k]; e.fr[k - 1] = e.fr[k]; }
          e.bn--;
          continue;
        }
        p = e.len;
      } else if (p > lim) p = Math.max(ps[i], lim);
      ps[i] = p; lim = p - SPACING; i++;
    }
  }
  exit(e, n, over) {
    if (!e.out3) return !!e.nx && this.give(e.nx, n, e.r, over);
    const o = e.out3, dirs = [e.r, (e.r + 3) & 3, (e.r + 1) & 3];
    if (e.d.role === 'sort') {
      if (e.f < 0 || n === e.f) return !!o[0] && this.give(o[0], n, dirs[0], over);
      for (let k = 0; k < 2; k++) { const i = 1 + ((e.rr + k) & 1); if (o[i] && this.give(o[i], n, dirs[i], over)) { e.rr = (i & 1); return true; } }
      return false;
    }
    for (let k = 0; k < 3; k++) { const i = (e.rr + k) % 3; if (o[i] && this.give(o[i], n, dirs[i], over)) { e.rr = (i + 1) % 3; return true; } }
    return false;
  }
  pushOut(e, arr, targets, dir, budget) {
    const c = targets.length;
    if (!c) return;
    for (let n = 0; n < NI && budget > 0; n++) {
      while (arr[n] >= 1 && budget > 0) {
        let ok = false;
        for (let k = 0; k < c; k++) { const i = (e.rr + k) % c; if (this.give(targets[i], n, dir, (targets[i].v || 0) * TICK)) { e.rr = (i + 1) % c; ok = true; break; } }
        if (!ok) break;
        arr[n]--; budget--;
        if (arr === e.O) e.totO--; else e.tot--;
      }
    }
  }
  // ---- production steps shared by both simulations -----------------------------------------------
  take(e, units) { // dig up to `units` from the bound deposit, returns what came out
    const left = this.remaining(e.dep), th = e.d.thrift || 1, n = Math.min(units, left / th);
    if (n <= 0) return 0;
    const before = left;
    this.mined[e.dep.id] = (this.mined[e.dep.id] || 0) + n * th;
    if (before - n * th <= 1e-6) this.game.onDepleted(this, e.dep);
    e.fr += n * this.adv.yield;
    const out = Math.floor(e.fr + 1e-9); e.fr -= out;
    if (out) { e.O[e.dep.item] += out; e.totO += out; this.cntP[e.dep.item] += out; this.game.made(e.dep.item, out, true); }
    return n;
  }
  finish(e, r, n) {
    for (const [i, q] of r.outs) {
      const y = q * n * (1 + this.game.fx.yield);
      e.fr += y - q * n;
      const bonus = Math.floor(e.fr + 1e-9); e.fr -= bonus;
      const out = q * n + bonus;
      e.O[i] += out; e.totO += out; this.cntP[i] += out; this.game.made(i, out, false);
    }
    if (r.rp) { const v = r.rp * n * this.adv.research; this.rpS += v; this.game.addRp(v); }
    if (r.kind === 'recycle' || r.kind === 'treat') this.game.S.st.wasteDone += r.ins[0][1] * n;
    if (r.waste) {
      e.w += r.waste * n * this.game.fx.waste;
      const cap = 20 * this.game.fx.storage;
      if (e.w > cap) { this.vent += e.w - cap; e.w = cap; }
    }
  }
  sellItems(e, n, q) {
    e.I[n] -= q; e.tot -= q; this.cntC[n] += q;
    const v = ITEMS[n].price * q * e.d.price * this.adv.sell * this.game.catMult(n);
    this.sold += v; this.game.sale += v;
    if (ITEMS[n].cat !== 'raw') this.game.S.st.goods = (this.game.S.st.goods || 0) + q;
    return v;
  }
  // ---- power ------------------------------------------------------------------------------------
  stepPower(dt) {
    const P = this.power; P.gen = P.max = P.use = P.need = P.bat = P.batMax = 0;
    for (const n of this.nets) {
      const dem = [0, 0, 0];
      for (const e of n.cons) { const want = !e.on ? 0 : e.kwMax * (e.demand ?? .1) + (e.kwX || 0); e.kwNow = want; dem[e.pr] += want; }
      let clean = 0, dirty = 0;
      for (const g of n.gens) {
        if (!g.on) { g.avail = 0; continue; }
        if (g.fuels) { g.avail = g.fuels.every(([f]) => g.I[f] > 0 || (g.burn?.[f] || 0) > 0) ? g.rate : 0; dirty += g.avail; } else { g.avail = g.rate; clean += g.rate; }
      }
      let lim = NET_LIMIT * this.game.fx.trafo + (n.i === this.nets[0]?.i ? this.game.fx.supply : 0); for (const t of n.trafo) lim += t.rate;
      let bat = 0, batMax = 0, io = 0; for (const b of n.bats) { bat += Math.min(b.kj, b.cap); batMax += b.cap; io += b.rate; }
      const need = dem[0] + dem[1] + dem[2], sup = clean + dirty;
      let disch = need > sup ? Math.min(need - sup, io, bat / dt) : 0;
      const got = Math.min(sup + disch, need, lim);
      disch = Math.max(0, Math.min(disch, got - Math.min(sup, got)));
      const charge = need <= sup ? Math.max(0, Math.min(sup - need, io, (batMax - bat) / dt)) : 0;
      const genNow = got - disch + charge, load = dirty > 0 ? Math.max(0, Math.min(1, (genNow - clean) / dirty)) : 0;
      let rem = got;
      for (let p = 0; p < 3; p++) { const g = Math.min(rem, dem[p]); n.sat[p] = dem[p] > 1e-9 ? g / dem[p] : rem > 0 || lim > 0 && sup + bat > 0 ? 1 : 0; rem -= g; }
      if (sup + bat <= 0) n.sat[0] = n.sat[1] = n.sat[2] = 0;
      for (const e of n.cons) e.pw = n.sat[e.pr];
      for (const b of n.bats) { const sh = b.cap / (batMax || 1); b.kj = Math.max(0, Math.min(b.cap, b.kj + (charge - disch) * sh * dt)); b.act = charge > 0 || disch > 0; b.st = b.act ? ST.RUN : ST.IDLE; b.flow = (charge - disch) * sh; }
      for (const g of n.gens) {
        g.out = g.fuels ? g.avail * load : clean ? g.avail * Math.min(1, genNow / clean) : 0;
        g.act = g.out > .01 || (!g.fuels && g.on);
        g.st = !g.on ? ST.OFF : g.fuels && !g.avail ? ST.FUEL : g.act ? ST.RUN : ST.IDLE;
        g.ut = g.rate ? g.out / g.rate : 0;
        if (g.fuels && g.avail && load > 0) for (const [f, q] of g.fuels) { // a started unit burns down before the next is taken
          g.burn ||= {};
          let b = (g.burn[f] || 0) - q * (g.rate / g.d.gen / this.adv.power) * load * dt;
          while (b <= 0 && g.I[f] > 0) { b++; g.I[f]--; g.tot--; this.cntC[f]++; if (f === FUEL_ROD) g.w = (g.w || 0) + 2; }
          g.burn[f] = Math.max(0, b);
        }
      }
      n.gen = genNow; n.max = sup; n.use = got; n.need = need; n.limit = lim; n.over = need > lim + .01 && sup + bat > lim; n.bat = bat; n.batMax = batMax; n.flow = charge - disch;
      P.gen += genNow; P.max += sup; P.use += got; P.need += need; P.bat += bat; P.batMax += batMax;
    }
    for (const e of this.list.gen) if (e.net < 0) { e.out = 0; e.act = false; e.st = ST.LINK; }
    for (const e of this.list.trafo) { e.act = e.net >= 0; e.st = e.act ? ST.RUN : ST.LINK; }
    for (const e of this.list.battery) if (e.net < 0) { e.act = false; e.st = ST.LINK; }
  }
  // ---- pollution ----------------------------------------------------------------------------------
  stepEnv(dt) {
    const fx = this.game.fx, hard = this.game.S.hard;
    let em = 0, sc = 0;
    for (const e of this.ents.values()) {
      const d = e.d;
      if (d.pol) em += d.pol * levelPower(e.lv) * (d.role === 'gen' ? e.ut || (e.act && !e.fuels ? 1 : 0) : e.ut);
      if (d.scrub) sc += d.scrub * levelSpeed(e.lv) * fx.recycle * e.ut;
    }
    em *= fx.pollution * (hard ? 1.35 : 1);
    const vent = this.vent * (hard ? 3 : 2); this.vent = 0;
    const perMin = em + (dt > 0 ? vent * 60 / dt : 0);
    this.emit = this.emit * .8 + perMin * .2; this.scrub = sc;
    // closed-form decay keeps long offline steps stable
    const k = .02 / 60, src = (perMin - sc - 8) / 60;
    const eq = src / k;
    this.poll = Math.max(0, eq + (this.poll - eq) * Math.exp(-k * dt));
    this.eff = 1 - pollutionPenalty(this.poll, hard);
  }
  stats(dt) {
    const a = 1 - Math.pow(.88, dt);
    for (let n = 0; n < NI; n++) {
      this.emaP[n] += (this.cntP[n] / dt - this.emaP[n]) * a; this.emaC[n] += (this.cntC[n] / dt - this.emaC[n]) * a;
      if (this.emaP[n] < 1e-5) this.emaP[n] = 0; if (this.emaC[n] < 1e-5) this.emaC[n] = 0;
      this.cntP[n] = this.cntC[n] = 0;
    }
    this.income += (this.sold / dt - this.income) * a; if (this.income < 1e-4) this.income = 0;
    this.sold = 0;
  }
  // ---- detailed tick --------------------------------------------------------------------------------
  tick() {
    const dt = TICK;
    if (this.dirty) this.relink();
    if (this.fxv !== this.game.fxv) this.refresh();
    const L = this.list, t = this.tickN++;
    if (t % 5 === 0) this.stepPower(dt * 5);
    for (const e of this.order) this.moveBelt(e, dt);
    const eff = this.eff;
    for (const e of L.drill) this.tickDrill(e, dt, eff);
    for (const e of L.maker) this.tickMaker(e, dt, eff);
    for (const e of L.store) { if (e.on && e.tot > 0) this.pushOut(e, e.I, e.outs, e.r, 4); e.act = e.tot > 0; e.st = !e.on ? ST.OFF : e.tot >= e.cap ? ST.FULL : ST.RUN; }
    for (const e of L.hub) { if (e.totO > 0) this.pushOut(e, e.O, e.outs, e.r, 4); e.demand = e.act ? 1 : .1; e.st = e.net < 0 ? ST.LINK : e.pw < .05 ? ST.POWER : e.act ? ST.RUN : ST.IDLE; }
    for (const e of L.sell) this.tickSell(e, dt);
    if (t % 20 === 19) { this.stepEnv(1); this.stats(1); }
  }
  tickDrill(e, dt, eff) {
    if (e.totO > 0) this.pushOut(e, e.O, e.outs, e.r, 6);
    let st;
    if (!e.on) st = ST.OFF;
    else if (!e.dep || this.remaining(e.dep) <= 0) st = ST.DRY;
    else if (e.totO >= this.outCap(e)) st = ST.FULL;
    else if (e.net < 0) st = ST.LINK;
    else if (e.pw < .05) st = ST.POWER;
    else {
      st = ST.RUN; e.prog += e.rate * e.pw * eff * dt;
      if (e.prog >= 1) { const n = Math.floor(e.prog); e.prog -= n; this.take(e, n); }
    }
    this.setSt(e, st);
  }
  setSt(e, st) { e.st = st; e.act = st === ST.RUN; e.demand = st === ST.RUN || st === ST.POWER ? 1 : st === ST.OFF ? 0 : .1; e.ut += ((e.act ? e.pw || 1 : 0) - e.ut) * .04; }
  nextRecipe(e) {
    const l = e.act_recs;
    for (let k = 0; k < l.length; k++) {
      const r = l[(e.rr2 = ((e.rr2 || 0) + 1) % l.length)];
      let ok = true;
      for (let i = 0; i < r.ins.length; i++) if (e.I[r.ins[i][0]] < r.ins[i][1]) { ok = false; break; }
      if (ok) return r;
    }
    return null;
  }
  tickMaker(e, dt, eff) {
    if (e.totO > 0) this.pushOut(e, e.O, e.outs, e.r, 6);
    if (e.w >= 1 && e.wouts.length) for (let k = 0; k < e.wouts.length; k++) if (this.give(e.wouts[k], WASTE, (e.r + 1) & 3)) { e.w--; this.cntP[WASTE]++; if (e.w < 1) break; }
    if (!e.on) return this.setSt(e, ST.OFF);
    if (!e.act_recs.length) return this.setSt(e, ST.RECIPE);
    const elec = e.kwMax > 0;
    if (elec && e.net < 0) return this.setSt(e, ST.LINK);
    if (elec && e.pw < .05) return this.setSt(e, ST.POWER);
    let left = e.rate * (elec ? e.pw : 1) * eff * dt, st = ST.RUN, guard = 40;
    while (left > 0 && guard--) {
      if (!e.busy) {
        const r = this.nextRecipe(e);
        if (!r) { st = ST.INPUT; break; }
        if (r.outs.length && e.totO >= this.outCap(e, r)) { st = ST.FULL; break; }
        for (const [n, q] of r.ins) { e.I[n] -= q; e.tot -= q; this.cntC[n] += q; }
        e.busy = r; e.prog = 0;
      }
      const need = e.busy.time - e.prog;
      if (left < need) { e.prog += left; left = 0; } else { left -= need; const r = e.busy; e.busy = null; e.prog = 0; this.finish(e, r, 1); }
    }
    this.setSt(e, st);
  }
  tickSell(e, dt) {
    if (!e.on) return this.setSt(e, ST.OFF);
    if (e.net < 0) return this.setSt(e, ST.LINK);
    if (e.pw < .05) return this.setSt(e, ST.POWER);
    const b = e.d.batch;
    e.prog = Math.min(e.prog + e.rate * e.pw * dt, b ? Math.max(b, e.rate) : Math.max(1, e.rate));
    if (e.tot > 0) {
      e.wait = (e.wait || 0) + dt;
      const want = b ? (e.tot >= b || e.wait > 15 ? Math.min(e.tot, Math.max(b, Math.floor(e.prog))) : 0) : 1;
      if (want && e.prog >= Math.min(want, b || 1)) {
        let q = b ? want : Math.min(e.tot, Math.floor(e.prog)), sum = 0;
        e.prog -= q; if (e.prog < 0) e.prog = 0;
        for (let n = 0; n < NI && q > 0; n++) if (e.I[n] >= 1) { const k = Math.min(q, Math.floor(e.I[n])); sum += this.sellItems(e, n, k); q -= k; }
        e.wait = 0; this.game.onSale(this, e, sum);
      }
      this.setSt(e, ST.RUN);
    } else this.setSt(e, ST.INPUT);
  }
  // ---- saving ---------------------------------------------------------------------------------------
  loadItems(e, a) { // [item, pos*100, dir, ...]
    const n = a.length / 3;
    e.it = new Uint8Array(Math.max(3, n)); e.ps = new Float32Array(Math.max(3, n)); e.fr = new Uint8Array(Math.max(3, n)); e.bn = n; e.len = Math.max(1, Math.ceil(n / 3));
    for (let i = 0; i < n; i++) { e.it[i] = a[i * 3]; e.ps[i] = a[i * 3 + 1] / 100; e.fr[i] = a[i * 3 + 2]; }
  }
  save() {
    const list = [];
    for (const e of this.ents.values()) list.push(packEnt(e));
    const mined = {}; for (const k in this.mined) mined[k] = Math.round(this.mined[k] * 100) / 100;
    return { ow: [...this.owned], mined, poll: Math.round(this.poll * 10) / 10, focus: this.focus, inc: Math.round(this.income * 1000) / 1000, ents: list };
  }
  load(o) {
    for (const k of o.ow) { this.owned.add(k); this.world.chunk(Math.floor(k / 1024) - 512, k % 1024 - 512).keep = true; }
    this.mined = o.mined || {}; this.poll = o.poll || 0; this.focus = o.focus || null; this.income = o.inc || 0;
    for (const a of o.ents) {
      const d = MACHINES[a[1]];
      if (d) this.add(d, a[2], a[3], a[4], { id: a[0], lv: a[5], inv: Big.of(a[6]), ...a[7] });
    }
  }
}
const FUEL_ROD = ITEM.fuel_rod.n;
export function packEnt(e) {
  const o = {};
  if (e.pr !== 1) o.pr = e.pr; if (!e.on) o.on = false;
  if (BELTY[e.d.role]) {
    if (e.tier) o.tier = e.tier; if (e.io) o.io = 1; if (e.f >= 0) o.f = e.f;
    if (e.bn) { o.items = []; for (let i = 0; i < e.bn; i++) o.items.push(e.it[i], Math.round(e.ps[i] * 100), e.fr[i]); }
  } else {
    if (e.rc) o.rc = e.rc; if (e.f >= 0) o.f = e.f; if (e.prog) o.prog = +e.prog.toFixed(3); if (e.w) o.w = +e.w.toFixed(2); if (e.fr) o.fr = +e.fr.toFixed(3);
    if (e.busy) o.busy = e.busy.id; if (e.kj) o.kj = Math.round(e.kj); if (e.oc !== 1) o.oc = e.oc;
    const p = a => { const l = []; for (let n = 0; n < NI; n++) if (a[n] > 0) l.push([n, a[n]]); return l; };
    if (e.tot > 0) o.I = p(e.I); if (e.totO > 0) o.O = p(e.O);
  }
  return [e.id, e.d.id, e.x, e.y, e.r, e.lv, e.inv.toString(), o];
}
export function canMine(def, dep) {
  if (def.fluid) return dep.type === def.fluid;
  const h = ITEM[dep.type].hard;
  if (!h) return false;
  if (def.bulk) return BULK.has(dep.type);
  return h <= def.tier;
}
const BULK = new Set(['coal', 'stone', 'sand', 'limestone']);
export const hasOut = e => e.d.role === 'drill' || e.d.role === 'store' || e.d.role === 'hub' || (e.d.role === 'maker' && !['lab', 'treat'].includes(e.d.kinds[0]));
// Can entity t physically take items arriving in direction dir?
export function takes(t, dir) {
  switch (t.d.role) {
    case 'belt': case 'merge': return dir !== ((t.r + 2) & 3);
    case 'split': case 'sort': return dir === t.r;
    case 'under': return !t.io && dir === t.r;
    case 'maker': case 'store': case 'hub': case 'sell': return true;
    case 'gen': return !!t.d.fuel;
  }
  return false;
}
export function pollutionPenalty(p, hard) {
  const start = 600, full = 12000, max = hard ? .6 : .4;
  return p <= start ? 0 : Math.min(1, (p - start) / (full - start)) * max;
}
