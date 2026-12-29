// Construction rules: what may go where, what it costs, undo. Every change to the grid passes through here.
import { MACHINES, BELT_TIERS, LEVEL_COST, VEHICLES } from '../data/machines.js';
import { ITEM, ITEMS } from '../data/items.js';
import { RECIPES } from '../data/recipes.js';
import { DX, DY, BELTY, takes, canMine, packEnt, UNDER_RANGE, NI } from './region.js';
import { Big, geoCost, geoMax, ZERO } from '../core/big.js';
import { LIMIT } from './world.js';

export function machineCost(G, def, tier = 0, extra = 0) {
  if (def.hidden) return ZERO;
  if (def.fixed) return Big.of(def.role === 'belt' ? BELT_TIERS[tier].cost : def.cost * (def.tiered ? 1 + BELT_TIERS[tier].cost / 4 : 1)).mul(G.costMul());
  return Big.of(Math.round(def.cost * Math.pow(1 + .08 * ((G.counts[def.id] || 0) + extra), 1.6))).mul(G.costMul());
}
export const techFor = (G, def, tier) => def.tech && !G.S.tech[def.tech] ? def.tech : tier && !G.S.tech[BELT_TIERS[tier].tech] ? BELT_TIERS[tier].tech : null;

// Returns null when the spot is fine, otherwise a sentence that says exactly what is wrong.
export function whyNot(R, def, x, y, o = {}) {
  const W = R.world, s = def.size, skip = o.skip;
  let water = 0;
  if (Math.abs(x) > LIMIT * 16 || Math.abs(y) > LIMIT * 16) return 'That is outside the mapped area';
  for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) {
    const X = x + i, Y = y + j;
    if (!R.ownsTile(X, Y)) return 'You do not own this land yet. Tap it to buy the parcel';
    const e = R.at(X, Y);
    if (e && e !== skip && !(o.over && o.over(e))) return 'Overlaps ' + article(e.d.name);
    if (W.tileAt(X, Y) === 1) return 'A boulder is in the way';
    if (W.isWater(X, Y)) water++;
  }
  if (def.role === 'drill') {
    const t = R.drillTarget(def, x, y);
    if (!t.dep) {
      if (t.hard) return def.fluid ? `Needs ${ITEM[def.fluid].name.toLowerCase()}, not ${ITEM[t.hard.type].name.toLowerCase()}` : ITEM[t.hard.type].hard ? `${ITEM[t.hard.type].name} is too hard for this machine` : `Cannot drill ${ITEM[t.hard.type].name.toLowerCase()}. Use a pump or extractor`;
      return def.fluid ? `Must overlap ${def.fluid === 'water' ? 'a lake' : 'a ' + ITEM[def.fluid].name.toLowerCase() + ' field'}` : 'Must overlap an ore deposit';
    }
  }
  if (water && def.fluid !== 'water') return 'Cannot build on water';
  if (def.water) {
    let near = false;
    for (let k = 0; k < s; k++) if (W.isWater(x + k, y - 1) || W.isWater(x + k, y + s) || W.isWater(x - 1, y + k) || W.isWater(x + s, y + k)) near = true;
    if (!near) return 'Must stand next to water';
  }
  return null;
}
const article = n => (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n.toLowerCase();

export class Builder {
  constructor(game) { this.G = game; this.undoStack = []; }
  push(a) { this.undoStack.push(a); if (this.undoStack.length > 40) this.undoStack.shift(); }
  get R() { return this.G.region; }
  // Place one machine and pay for it.
  place(def, x, y, r = 0, o = {}) {
    const G = this.G, R = o.R || this.R;
    const t = techFor(G, def, o.tier); if (t) return { why: 'Research needed first' };
    const why = whyNot(R, def, x, y, o); if (why) return { why };
    const cost = machineCost(G, def, o.tier);
    if (!G.pay(cost)) return { why: `Costs ${G.$(cost)}, you have ${G.$(G.S.money)}` };
    const free = BELTY[def.role] || def.fixed ? 1 : 1 + 5 * G.flag('retool');
    const e = R.add(def, x, y, r, { inv: cost, tier: o.tier || 0, io: o.io, f: o.f, rc: o.rc, lv: free });
    if (BELTY[def.role]) G.S.st.beltsLaid++; else G.S.st.built++;
    if (!o.quiet) this.push({ k: 'add', R: R.idx, ids: [e.id] });
    G.emit('built', { e, R });
    return { e, cost };
  }
  // Remove with a full refund of everything invested in the entity.
  remove(list, quiet) {
    const G = this.G, R = this.R, packs = []; let sum = ZERO;
    for (const e of list) {
      if (e.dead || e.d.hidden) continue;
      let extra = null;
      if (e.d.role === 'hub') { extra = G.transport.dropHub(R.idx, e.id); for (const r of extra) sum = sum.add(r.inv); }
      packs.push(packEnt(e)); sum = sum.add(e.inv);
      R.del(e); G.emit('removed', { e, R });
    }
    if (!packs.length) return { why: list[0]?.d.hidden ? 'The utility mast belongs to the town grid' : 'Nothing to remove' };
    G.S.money = G.S.money.add(sum);
    if (!quiet) this.push({ k: 'del', R: R.idx, packs });
    return { sum };
  }
  move(e, x, y, r) {
    const R = this.R;
    if (e.d.hidden) return { why: 'The utility mast cannot be moved' };
    const why = whyNot(R, e.d, x, y, { skip: e }); if (why) return { why };
    this.push({ k: 'move', R: R.idx, id: e.id, x: e.x, y: e.y, r: e.r });
    this.shift(R, e, x, y, r);
    return { e };
  }
  shift(R, e, x, y, r) {
    const s = e.d.size;
    const cells = f => { for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) f(i, j); };
    const key = (a, b) => (a + 8192) * 16384 + (b + 8192);
    cells((i, j) => { if (R.at(e.x + i, e.y + j) === e) R.grid.delete(key(e.x + i, e.y + j)); });
    e.x = x; e.y = y; e.r = r; if (e.bn) e.bn = 0;
    cells((i, j) => R.grid.set(key(x + i, y + j), e));
    if (e.d.role === 'drill') R.bindDrill(e);
    R.dirty = true; R.topo++;
    if (e.d.role === 'hub') for (const q of this.G.transport.routes) if (q.a[1] === e.id || q.b[1] === e.id) this.G.transport.check(q, true);
  }
  rotate(e, r) { this.push({ k: 'move', R: this.R.idx, id: e.id, x: e.x, y: e.y, r: e.r }); e.r = r & 3; this.R.dirty = true; this.R.topo++; }
  undo() {
    const G = this.G, R = this.R;
    while (this.undoStack.length && this.undoStack[this.undoStack.length - 1].R !== R.idx) this.undoStack.pop();
    const a = this.undoStack.pop();
    if (!a) return { why: 'Nothing to undo' };
    if (a.k === 'add') {
      const l = a.ids.map(i => R.ents.get(i)).filter(Boolean);
      if (l.length) this.remove(l, true);
      for (const p of a.old || []) this.restore(p);
      for (const [id, r] of a.turn || []) { const e = R.ents.get(id); if (e) { e.r = r; R.dirty = true; } }
      return l.length || a.old?.length ? { text: 'Construction undone' } : { why: 'Already gone' };
    }
    if (a.k === 'del') { let n = 0; for (const p of a.packs) if (this.restore(p)) n++; return n === a.packs.length ? { text: 'Removal undone' } : { why: n ? 'Only part of it could be rebuilt' : 'Cannot rebuild that now' }; }
    if (a.k === 'move') {
      const e = R.ents.get(a.id); if (!e) return { why: 'That machine is gone' };
      const why = whyNot(R, e.d, a.x, a.y, { skip: e }); if (why) return { why };
      this.shift(R, e, a.x, a.y, a.r); return { text: 'Move undone' };
    }
    return { why: 'Nothing to undo' };
  }
  restore(p) { // rebuild a removed entity for exactly what was refunded
    const d = MACHINES[p[1]], inv = Big.of(p[6]);
    if (whyNot(this.R, d, p[2], p[3]) || !this.G.pay(inv)) return false;
    this.R.add(d, p[2], p[3], p[4], { lv: p[5], inv, ...p[7], id: this.R.ents.has(p[0]) ? 0 : p[0] }); // same id, so older undo steps still find it
    return true;
  }
  // ---- machine levels -------------------------------------------------------------------------
  levelBase(e) { return Big.of(Math.max(e.d.cost, 10) * LEVEL_COST.base).mul(this.G.S.hard ? 1.5 : 1); }
  levelCost(e, n) { return geoCost(this.levelBase(e), LEVEL_COST.growth, e.lv - 1, n); }
  levelMax(e, money = this.G.S.money) { return geoMax(this.levelBase(e), LEVEL_COST.growth, e.lv - 1, money, 100000); }
  canLevel(e) { return !BELTY[e.d.role] && !['pole'].includes(e.d.role) && !e.d.hidden; }
  level(e, n) {
    if (!this.canLevel(e)) return { why: 'This cannot be upgraded by level' };
    const m = n === 'max' ? this.levelMax(e) : n; if (!m) return { why: 'Not enough money' };
    const c = this.levelCost(e, m); if (!this.G.pay(c)) return { why: `Costs ${this.G.$(c)}` };
    e.lv += m; e.inv = e.inv.add(c); const st = this.G.S.st; st.levels += m; st.bestLevel = Math.max(st.bestLevel, e.lv);
    this.G.bump(); this.G.emit('level', { e, n: m });
    return { n: m, cost: c };
  }
  upgradeBelts(list, tier) { // retrofit belts to a better tier, paying the difference
    const G = this.G; let cost = ZERO; const todo = [];
    if (techFor(G, MACHINES.belt, tier)) return { why: 'Research needed first' };
    for (const e of list) if (BELTY[e.d.role] && e.tier < tier) { const c = machineCost(G, e.d, tier).sub(e.inv).max(ZERO); cost = cost.add(c); todo.push([e, c]); }
    if (!todo.length) return { why: 'These belts already have that tier' };
    if (!G.pay(cost)) return { why: `Costs ${G.$(cost)}`, cost };
    for (const [e, c] of todo) { e.tier = tier; e.inv = e.inv.add(c); }
    this.R.fxv = -1; return { n: todo.length, cost };
  }
  // ---- belts ----------------------------------------------------------------------------------------
  // Turns a dragged tile path into a plan. Crossing a belt becomes an underground pair once researched.
  planPath(path, tier) {
    const R = this.R, G = this.G, plan = { items: [], cost: ZERO, why: null, turn: null, src: null, dst: null };
    if (path.length < 1) { plan.why = 'Drag across the floor to draw a belt'; return plan; }
    const dirOf = (a, b) => b[0] > a[0] ? 0 : b[1] > a[1] ? 1 : b[0] < a[0] ? 2 : 3;
    let i0 = 0, i1 = path.length - 1;
    const first = R.at(...path[0]), last = R.at(...path[i1]);
    if (first && !BELTY[first.d.role]) { while (i0 < path.length && R.at(...path[i0]) === first) i0++; plan.src = first; if (i0 < path.length) plan.turn = [first, dirOf(path[i0 - 1], path[i0])]; } else if (first) { plan.src = first; i0 = 1; if (path.length > 1 && first.d.role === 'belt' && !first.nx) plan.turn = [first, dirOf(path[0], path[1])]; }
    if (last && last !== first && i1 >= i0) { while (i1 >= i0 && R.at(...path[i1]) === last) i1--; plan.dst = last; }
    const seg = path.slice(i0, i1 + 1), under = !!G.S.tech.undergrounds;
    if (!seg.length) { if (!plan.dst && !plan.src) plan.why = 'Drag across the floor to draw a belt'; else if (!plan.dst) plan.why = 'Drag onto free floor'; return plan; }
    const tail = plan.dst ? path[i1 + 1] : null, dirs = seg.map((p, i) => { const q = seg[i + 1] || tail; return q ? dirOf(p, q) : i ? dirOf(seg[i - 1], p) : plan.turn ? plan.turn[1] : 0; });
    if (plan.dst && !takes(plan.dst, dirs[dirs.length - 1])) plan.why = BELTY[plan.dst.d.role] ? 'Cannot join a belt head-on' : plan.dst.d.name + ' does not accept items';
    for (let i = 0; i < seg.length; i++) {
      const [x, y] = seg[i], e = R.at(x, y), r = dirs[i];
      if (e && BELTY[e.d.role]) {
        if (e.d.role === 'belt' && (e.r & 1) === (r & 1) && (i === 0 || (dirs[i - 1] & 1) === (r & 1))) { plan.items.push({ def: MACHINES.belt, x, y, r, tier, old: e }); continue; }
        // perpendicular crossing: previous tile becomes the entry, next free tile the exit
        let k = i; while (k < seg.length && R.at(...seg[k])) k++;
        const prev = plan.items[plan.items.length - 1], straight = prev && seg.slice(i - 1, k + 1).every((_, j) => dirs[i - 1 + j] === dirs[i - 1] || j === k - i + 1);
        if (!under) { plan.why ||= 'Belts cannot cross. Research underground belts'; plan.items.push({ def: MACHINES.belt, x, y, r, tier, bad: true }); continue; }
        if (!prev || k >= seg.length || !straight || k - i + 1 > UNDER_RANGE || prev.old || dirs[k] !== dirs[i - 1]) { plan.why ||= 'Leave one straight tile on both sides to pass underground'; plan.items.push({ def: MACHINES.belt, x, y, r, tier, bad: true }); continue; }
        prev.def = MACHINES.underground; prev.io = 0; prev.r = dirs[i - 1];
        plan.items.push({ def: MACHINES.underground, x: seg[k][0], y: seg[k][1], r: dirs[i - 1], io: 1, tier });
        i = k; continue;
      }
      plan.items.push({ def: MACHINES.belt, x, y, r, tier });
    }
    return this.pricePlan(plan);
  }
  planRoute(src, dst, tiles, side, tier) {
    const plan = { items: tiles.map(t => ({ def: t.entry || t.exit ? MACHINES.underground : MACHINES.belt, x: t.x, y: t.y, r: t.r, io: t.exit ? 1 : 0, tier })), cost: ZERO, why: null, turn: null, src, dst };
    if (!BELTY[src.d.role] || (src.d.role === 'belt' && !src.nx)) plan.turn = [src, side];
    return this.pricePlan(plan);
  }
  pricePlan(plan) {
    const G = this.G, seen = new Set();
    for (const t of plan.items) {
      const k = t.x + ',' + t.y; if (seen.has(k)) { plan.why ||= 'The path crosses itself'; t.bad = true; continue; } seen.add(k);
      if (t.bad) continue;
      const need = techFor(G, t.def, t.tier); if (need) plan.why ||= 'Research needed first';
      const why = whyNot(this.R, t.def, t.x, t.y, { skip: t.old }); if (why) { plan.why ||= why; t.bad = true; }
      let c = machineCost(G, t.def, t.tier); if (t.old) c = c.sub(t.old.inv).max(ZERO);
      plan.cost = plan.cost.add(c);
    }
    if (!plan.why && !G.S.money.gte(plan.cost)) plan.why = `Costs ${G.$(plan.cost)}, you have ${G.$(G.S.money)}`;
    return plan;
  }
  layPlan(plan) {
    if (plan.why) return { why: plan.why };
    const G = this.G, R = this.R, ids = [], old = [], turn = [];
    if (!G.pay(plan.cost)) return { why: 'Not enough money' };
    if (plan.turn) { const [e, r] = plan.turn; if (e.r !== r) { turn.push([e.id, e.r]); e.r = r; R.dirty = true; R.topo++; } }
    for (const t of plan.items) {
      let c = machineCost(G, t.def, t.tier);
      if (t.old) { old.push(packEnt(t.old)); c = c.max(t.old.inv); R.del(t.old); }
      ids.push(R.add(t.def, t.x, t.y, t.r, { inv: c, tier: t.tier, io: t.io }).id); G.S.st.beltsLaid++;
    }
    if (ids.length || turn.length) this.push({ k: 'add', R: R.idx, ids, old, turn });
    if (plan.src && plan.dst) this.matchRecipe(plan.src, plan.dst);
    G.emit('belts', { n: ids.length, items: plan.items });
    return { n: ids.length };
  }
  // When a new connection feeds an empty machine, choose a recipe that can use what arrives.
  matchRecipe(src, dst) {
    const it = this.outputs(src);
    if (dst.d.role !== 'maker' || dst.d.auto || dst.rcSet || dst.busy || dst.tot > 0 || !it.length) return;
    const cur = RECIPES[dst.rc]; if (cur && cur.ins.some(([n]) => it.includes(n))) return;
    const r = this.R.unlocked(dst).find(r => r.ins.some(([n]) => it.includes(n)));
    if (r) this.setRecipe(dst, r.id, true);
  }
  outputs(e, depth = 0) { // what an entity is expected to emit
    if (depth > 200) return [];
    if (BELTY[e.d.role]) { if (e.bn) return [e.it[0]]; for (let d = 0; d < 4; d++) if (e.feed & (1 << d)) { const b = this.R.at(e.x - DX[d], e.y - DY[d]); if (b) return this.outputs(b, depth + 1); } return []; }
    if (e.d.role === 'drill') return e.dep ? [e.dep.item] : [];
    if (e.d.role === 'maker') { const l = e.rc ? [RECIPES[e.rc]] : []; return l.flatMap(r => r ? r.outs.map(o => o[0]) : []); }
    const l = []; for (let n = 0; n < NI; n++) if ((e.I?.[n] || 0) + (e.O?.[n] || 0) > 0) l.push(n); return l;
  }
  setRecipe(e, id, auto) {
    e.rc = id; if (!auto) e.rcSet = true;
    const keep = id ? new Set(RECIPES[id].ins.map(i => i[0])) : null; // leftovers that no longer fit go to the hand stock
    if (keep) for (let n = 0; n < NI; n++) if (e.I[n] > 0 && !keep.has(n)) { this.G.stock(n, e.I[n]); e.tot -= e.I[n]; e.I[n] = 0; }
    this.R.setCaps(e); this.R.fxv = -1; this.R.topo++;
  }
}
export function vehicleInfo(type) { return VEHICLES[type]; }
export { ITEMS };
