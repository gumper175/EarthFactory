// The active tool: what a tap or drag on the factory floor does, plus everything the action bar shows.
import { MACHINES, BELT_TIERS, MILESTONES } from './data/machines.js';
import { TECH } from './data/research.js';
import { ITEM, ITEMS } from './data/items.js';
import { whyNot, machineCost, techFor } from './sim/build.js';
import { routeBelt } from './sim/path.js';
import { BELTY, DX, DY, hasOut } from './sim/region.js';
import { capture, check, paste, rotateBp, BP_LIMIT } from './sim/blueprint.js';
import { ZERO } from './core/big.js';
import { T, rgba, hexc } from './render/renderer.js';
const F = Math.floor;
export class Tools {
  constructor(app) { this.app = app; this.view = {}; this.mode = 'idle'; this.multi = true; this.tier = 0; this.r = 0; this.reset(); }
  get G() { return this.app.game; } get R() { return this.app.game.region; }
  reset() { this.mode = 'idle'; Object.assign(this.view, { sel: null, ghost: null, plan: null, marks: null, area: null, bp: null, moving: null, point2: null }); this.src = null; this.path = null; this.info = null; this.land = null; this.list = []; this.last = null; }
  set(mode, o = {}) {
    const keep = mode === 'idle' && o.sel; this.reset(); this.app.ui.closeSheet(true); this.mode = mode;
    if (mode === 'place') { const c = this.center(o.def.size); this.view.ghost = { def: o.def, x: o.x ?? c[0], y: o.y ?? c[1], r: o.r ?? (BELTY[o.def.role] ? this.r : 0), tier: o.def.tiered ? this.bestTier() : 0, io: 0 }; if (o.x === undefined) this.nudge(); }
    if (mode === 'move') { const e = o.e; this.view.ghost = { def: e.d, x: e.x, y: e.y, r: e.r, tier: e.tier || 0, io: e.io || 0, skip: e }; this.view.moving = e; }
    if (mode === 'belt') { this.tier = o.tier ?? this.bestTier(); if (o.src) { this.src = o.src; this.view.marks = [o.src]; } }
    if (mode === 'select') { this.view.marks = []; this.act = o.act || null; }
    if (mode === 'bp') { const d = o.data, c = this.center(Math.max(d.w, d.h)); this.view.bp = { data: d, x: c[0], y: c[1], chk: null, name: o.name }; }
    if (keep) this.view.sel = o.sel;
    this.refresh(); this.app.ui.bar();
  }
  bestTier() { let t = this.app.prefs.beltTier ?? 0; while (t && techFor(this.G, MACHINES.belt, t)) t--; return t; }
  setTier(t) { if (techFor(this.G, MACHINES.belt, t)) return this.app.ui.toast(`Research ${TECH[BELT_TIERS[t].tech].name.toLowerCase()} first`, 'bad'); this.tier = t; this.app.prefs.beltTier = t; this.app.savePrefs(); if (this.view.ghost) this.view.ghost.tier = t; this.replan(); this.refresh(); this.app.ui.bar(); }
  center(s) { const c = this.app.cam, [x, y] = c.toWorld(c.w / 2, c.h / 2 - 20); return [Math.round(x - s / 2), Math.round(y - s / 2)]; }
  nudge() { // start the preview on the nearest valid spot in view
    const g = this.view.ghost, R = this.R; let best = null, bd = 1e9; const rad = 9;
    for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) { const d = dx * dx + dy * dy; if (d < bd && !whyNot(R, g.def, g.x + dx, g.y + dy)) { if (g.def.role === 'drill') { const t = R.drillTarget(g.def, g.x + dx, g.y + dy); if (t.cov < 1 && d + 30 > bd) continue; if (t.cov < 1) { if (d + 30 < bd) { bd = d + 30; best = [g.x + dx, g.y + dy]; } continue; } } bd = d; best = [g.x + dx, g.y + dy]; } }
    if (best) { [g.x, g.y] = best; }
  }
  refresh() { // recompute validity, called on every change and a few times per second as money changes
    const v = this.view, G = this.G, g = v.ghost;
    if (g) {
      const mv = this.mode === 'move', need = !mv && techFor(G, g.def, g.tier);
      g.cost = mv ? ZERO : machineCost(G, g.def, g.tier);
      g.why = need ? `Research ${TECH[need].name} first` : whyNot(this.R, g.def, g.x, g.y, { skip: g.skip }) || (!mv && !G.S.money.gte(g.cost) ? `Costs ${G.$(g.cost)}, you have ${G.$(G.S.money)}` : null);
      g.ok = !g.why;
      if (g.def.role === 'drill') { const t = this.R.drillTarget(g.def, g.x, g.y); g.note = t.dep ? `${ITEMS[t.dep.item].name}, ${Math.round(t.cov * 100)}% coverage` : null; } else if (g.def.kw || g.def.role === 'gen') g.note = this.covered(g) ? 'Will connect to power' : g.def.role === 'gen' ? 'Needs a power pole nearby' : 'No power pole in range yet'; else g.note = null;
    }
    if (v.bp) v.bp.chk = check(G, this.R, v.bp.data, v.bp.x, v.bp.y);
    if (v.plan && !v.plan.lost) { const p = v.plan; if (p.why && /^Costs/.test(p.why) && G.S.money.gte(p.cost)) p.why = null; }
    if (this.land) this.land.cost = G.landCost(this.R, this.land.cx, this.land.cy);
  }
  covered(g) { const s = g.def.size; for (const p of this.R.list.pole || []) { const px = p.x + p.d.size / 2, py = p.y + p.d.size / 2, r = p.d.pole; if (g.x < px + r && g.x + s > px - r && g.y < py + r && g.y + s > py - r) return true; } return false; }
  // ---- taps -------------------------------------------------------------------------------------
  tap(wx, wy, sx, sy) {
    const x = F(wx), y = F(wy), R = this.R, G = this.G, v = this.view, ui = this.app.ui; let e = R.at(x, y);
    if (!e) { const b = R.at(x, y + 1); if (b && !BELTY[b.d.role] && wy - y > .62 && !R.world.depAt(x, y)) e = b; } // tall machines overlap the tile above
    if (this.mode === 'place' || this.mode === 'move') { const g = v.ghost, s = g.def.size; if (wx >= g.x && wx < g.x + s && wy >= g.y - .3 && wy < g.y + s && g.ok) return this.confirm(); g.x = Math.round(wx - s / 2); g.y = Math.round(wy - s / 2); this.app.sfx('tick'); return this.changed(); }
    if (this.mode === 'bp') { const b = v.bp; b.x = Math.round(wx - b.data.w / 2); b.y = Math.round(wy - b.data.h / 2); return this.changed(); }
    if (this.mode === 'belt') return this.beltTap(e, x, y);
    if (this.mode === 'select') { if (e && !e.d.hidden) { const i = v.marks.indexOf(e); if (i >= 0) v.marks.splice(i, 1); else v.marks.push(e); this.app.sfx('tick'); this.changed(); } return; }
    if (e) { this.land = null; this.select(e); return; }
    const dep = R.world.depAt(x, y), own = R.ownsTile(x, y);
    if (dep && (own || this.nearOwned(x, y))) { this.mine(x, y, wx, wy); return; }
    if (!own) { const cx = x >> 4, cy = y >> 4; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => R.ownsTile((cx + a) * 16, (cy + b) * 16))) { v.sel = null; ui.closeSheet(true); this.land = { cx, cy, cost: G.landCost(R, cx, cy), dep: R.world.chunk(cx, cy).deps }; v.area = { x0: cx * 16, y0: cy * 16, x1: cx * 16 + 15, y1: cy * 16 + 15 }; this.app.sfx('tick'); ui.bar(); return; } ui.toast('Buy parcels that touch your land first'); return; }
    if (v.sel || this.land) { this.reset(); ui.closeSheet(true); ui.bar(); }
  }
  nearOwned(x, y) { for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (this.R.ownsTile(x + a, y + b)) return true; return false; }
  select(e) { this.view.sel = e; this.view.area = null; this.app.sfx('tick'); this.app.ui.inspect(e); }
  mine(x, y, wx, wy) {
    const app = this.app, r = this.G.mine(x, y, app.prefs.keepOre); if (r.why) return this.app.ui.toast(r.why, 'bad');
    if (this.land || this.view.sel) { this.land = null; this.view.area = null; this.view.sel = null; app.ui.bar(); app.ui.closeSheet(true); }
    const it = ITEMS[r.dep.item], X = wx * T, Y = wy * T, col = hexc(COLS[it.col] || '#c0b8b0'), rd = app.rd; app.haptic();
    app.sfx('mine', it.id); rd.burst(X, Y, app.prefs.reduce ? 3 : 8, { col }); rd.emit('puff', X, Y, { size: .7, life: .4, vy: -10 }); rd.emit('item', X, Y - 6, { item: it.n, vx: (Math.random() - .5) * 60, vy: -90, g: 300, life: .5 });
    const lane = this.lane = ((this.lane || 0) + 1) % 4; rd.float(X + [-34, 14, -10, 38][lane] / Math.max(1, app.cam.z), Y - 26 - (lane & 1) * 12, r.v ? '+' + this.G.$(r.v) : '+' + r.q, r.v ? rgba(101, 245, 138) : rgba(255, 219, 110), { item: it.n });
    this.info = { dep: r.dep, help: r.help, t: 4 }; app.game.emit('mined', r); app.ui.bar();
  }
  hold(wx, wy) {
    if (this.mode !== 'idle') return false; const x = F(wx), y = F(wy), R = this.R; if (R.at(x, y) || !R.world.depAt(x, y) || !(R.ownsTile(x, y) || this.nearOwned(x, y))) return false;
    this.held = [x, y, wx, wy]; this.holdT = 0; return true;
  }
  holdEnd() { this.held = null; }
  // ---- drags ------------------------------------------------------------------------------------
  dragStart(wx, wy) {
    const v = this.view, x = F(wx), y = F(wy);
    if (v.ghost) { const g = v.ghost, s = g.def.size, p = .6; if (wx >= g.x - p && wx <= g.x + s + p && wy >= g.y - p - .4 && wy <= g.y + s + p) { this.grab = [wx - g.x, wy - g.y]; return true; } return false; }
    if (v.bp) { const b = v.bp; if (wx >= b.x - .5 && wx <= b.x + b.data.w + .5 && wy >= b.y - .5 && wy <= b.y + b.data.h + .5) { this.grab = [wx - b.x, wy - b.y]; return true; } return false; }
    if (this.mode === 'belt') { this.path = [[x, y]]; this.src = null; v.marks = null; this.replan(); return true; }
    if (this.mode === 'select') { v.area = { x0: x, y0: y, x1: x, y1: y }; return true; }
    return false;
  }
  drag(wx, wy) {
    const v = this.view, x = F(wx), y = F(wy);
    if (v.ghost || v.bp) { const g = v.ghost || v.bp, nx = Math.round(wx - this.grab[0]), ny = Math.round(wy - this.grab[1]); if (nx !== g.x || ny !== g.y) { g.x = nx; g.y = ny; this.app.sfx('step'); this.changed(); } return; }
    if (this.mode === 'belt' && this.path) {
      const p = this.path; let [lx, ly] = p[p.length - 1]; if (lx === x && ly === y) return; let guard = 200;
      while ((lx !== x || ly !== y) && guard--) { const prev = p.length > 1 ? dirOf(p[p.length - 2], p[p.length - 1]) : -1, dx = x - lx, dy = y - ly, h = dx && (!dy || (prev >= 0 ? !(prev & 1) : Math.abs(dx) >= Math.abs(dy))); if (h) lx += Math.sign(dx); else ly += Math.sign(dy); const i = p.findIndex(q => q[0] === lx && q[1] === ly); if (i >= 0) p.length = i + 1; else if (p.length < 400) p.push([lx, ly]); }
      this.app.sfx('step'); this.replan(); return;
    }
    if (this.mode === 'select' && v.area) { v.area.x1 = x; v.area.y1 = y; }
  }
  dragEnd() {
    const v = this.view; this.grab = null;
    if (this.mode === 'belt' && v.plan) { if (this.app.prefs.quickBelt && !v.plan.why) return this.confirm(); this.app.ui.bar(); }
    if (this.mode === 'select' && v.area) { const a = v.area, x0 = Math.min(a.x0, a.x1), x1 = Math.max(a.x0, a.x1), y0 = Math.min(a.y0, a.y1), y1 = Math.max(a.y0, a.y1), s = new Set(v.marks); if ((x1 - x0) * (y1 - y0) < 60000) for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const e = this.R.at(x, y); if (e && !e.d.hidden) s.add(e); } v.marks = [...s]; v.area = null; this.changed(); }
  }
  dragCancel() { if (this.mode === 'belt') { this.path = null; this.view.plan = null; } if (this.mode === 'select') this.view.area = null; this.grab = null; this.changed(); }
  changed() { this.refresh(); this.app.ui.bar(); }
  // ---- belts ------------------------------------------------------------------------------------
  replan() { if (this.mode !== 'belt') return; if (this.path) this.view.plan = this.G.build.planPath(this.path, this.tier); else if (this.pair) this.route(...this.pair); }
  beltTap(e, x, y) {
    const v = this.view, ui = this.app.ui;
    if (this.src && this.src.dead) this.src = null;
    if (!e) { if (v.plan) { v.plan = null; this.path = this.pair = null; } else if (!this.src) ui.toast('Drag to draw a belt, or tap a machine and then its target'); this.src = null; v.marks = null; return this.changed(); }
    if (!this.src || this.src === e) { if (!hasOut(e) && !BELTY[e.d.role]) return ui.toast(e.d.name + ' has no output. Tap the source first', 'bad'); this.src = e; this.path = null; v.plan = null; v.marks = [e]; this.app.sfx('tick'); return this.changed(); }
    this.path = null; this.pair = [this.src, e]; this.route(this.src, e); this.app.sfx('tick'); this.changed();
  }
  route(a, b) {
    const r = routeBelt(this.R, a, b, !!this.G.S.tech.undergrounds), v = this.view; v.marks = [a, b];
    if (r.why) { v.plan = { items: [], cost: ZERO, why: r.why, lost: true }; return; }
    v.plan = this.G.build.planRoute(a, b, r.tiles, r.side, this.tier); v.plan.direct = r.direct;
  }
  // ---- buttons ----------------------------------------------------------------------------------
  rotate() {
    const v = this.view; this.app.sfx('rotate');
    if (v.ghost) { v.ghost.r = (v.ghost.r + 1) & 3; this.r = v.ghost.r; this.changed(); } else if (v.bp) { v.bp.data = rotateBp(v.bp.data); this.changed(); } else if (v.sel && !v.sel.d.hidden) { this.G.build.rotate(v.sel, v.sel.r + 1); }
  }
  cancel() { if (this.mode === 'idle' && !this.view.sel && !this.land) return false; this.reset(); this.app.sfx('cancel'); this.app.ui.closeSheet(true); this.app.ui.bar(); return true; }
  confirm() {
    const v = this.view, G = this.G, ui = this.app.ui, app = this.app;
    const bad = w => { app.sfx('error'); ui.toast(w, 'bad'); return false; };
    if (this.land) { const l = this.land, r = G.buyLand(l.cx, l.cy); if (r.why) return bad(r.why); app.sfx('buy'); this.reset(); ui.bar(); app.rd.invalidate(); return true; }
    if (this.mode === 'place') {
      const g = v.ghost, r = G.build.place(g.def, g.x, g.y, g.r, { tier: g.tier, io: g.io }); if (r.why) { this.changed(); return bad(r.why); }
      app.sfx('place'); this.puff(r.e); if (r.cost.gt(ZERO)) app.rd.float((g.x + g.def.size / 2) * T, g.y * T - 10, '-' + G.$(r.cost), rgba(255, 150, 120));
      if (g.def.role === 'under' && !g.io) { g.io = 1; g.x += DX[g.r] * 2; g.y += DY[g.r] * 2; return this.changed(); } g.io = 0;
      if (!this.multi) { const e = r.e; this.reset(); this.view.sel = null; ui.bar(); return e; }
      const s = g.def.size, step = this.last && (this.last[0] !== g.x || this.last[1] !== g.y) && Math.hypot(this.last[0] - g.x, this.last[1] - g.y) < 14 ? [g.x - this.last[0], g.y - this.last[1]] : [s, 0]; this.last = [g.x, g.y]; g.x += step[0]; g.y += step[1];
      if (whyNot(this.R, g.def, g.x, g.y)) { const o = [g.x, g.y]; this.nudge(); if (whyNot(this.R, g.def, g.x, g.y)) { [g.x, g.y] = o; } }
      this.changed(); return true;
    }
    if (this.mode === 'move') { const g = v.ghost, r = G.build.move(g.skip, g.x, g.y, g.r); if (r.why) return bad(r.why); app.sfx('place'); this.puff(r.e); this.set('idle', { sel: r.e }); ui.inspect(r.e); return true; }
    if (this.mode === 'belt') { const p = v.plan; if (!p) return bad('Draw a belt first'); const n = p.items.length, r = G.build.layPlan(p); if (r.why) return bad(r.why); app.sfx('belt'); for (const t of p.items) app.rd.emit('puff', t.x * T + 16, t.y * T + 20, { size: .4, life: .35, vy: -6 }); if (p.cost.gt(ZERO)) { const t = p.items[n >> 1]; if (t) app.rd.float(t.x * T + 16, t.y * T, '-' + G.$(p.cost), rgba(255, 150, 120)); } v.plan = null; v.marks = null; this.src = this.path = this.pair = null; this.changed(); return true; }
    if (this.mode === 'bp') { const b = v.bp, r = paste(G, b.data, b.x, b.y); if (r.why) return bad(r.why); app.sfx('place'); ui.toast(`Placed ${r.n} parts for ${G.$(r.cost)}`); if (!this.multi) this.reset(); else b.x += b.data.w; this.changed(); return true; }
    if (this.mode === 'select') return this.removeMarked();
  }
  removeMarked() {
    const v = this.view, l = v.marks || []; if (!l.length) { this.app.ui.toast('Tap or drag over machines first', 'bad'); return; }
    const go = () => { const r = this.G.build.remove(l); if (r.why) return this.app.ui.toast(r.why, 'bad'); this.app.sfx('remove'); this.app.ui.toast(`Removed ${l.length}, refunded ${this.G.$(r.sum)}`); v.marks = []; this.changed(); };
    if (l.length > 8) this.app.ui.confirm({ title: 'Remove machines', text: `Remove ${l.length} parts? You get back everything they cost, and undo can rebuild them.`, yes: 'Remove', danger: true }, go); else go();
  }
  removeOne(e) { const c = [(e.x + e.d.size / 2) * T, e.y * T], r = this.G.build.remove([e]); if (r.why) return this.app.ui.toast(r.why, 'bad'); this.app.sfx('remove'); this.puff(e); if (r.sum.gt(ZERO)) this.app.rd.float(c[0], c[1], '+' + this.G.$(r.sum)); this.reset(); this.app.ui.closeSheet(true); this.app.ui.bar(); }
  capture() {
    const l = this.view.marks; if (!l.length) return null; const x0 = Math.min(...l.map(e => e.x)), y0 = Math.min(...l.map(e => e.y)), x1 = Math.max(...l.map(e => e.x + e.d.size - 1)), y1 = Math.max(...l.map(e => e.y + e.d.size - 1)); if (l.length > BP_LIMIT) return null;
    const s = new Set(l), R = { at: (x, y) => { const e = this.R.at(x, y); return s.has(e) ? e : null; } }; return capture(R, x0, y0, x1, y1);
  }
  undo() { const r = this.G.build.undo(); if (r.why) { this.app.sfx('error'); return this.app.ui.toast(r.why, 'bad'); } this.app.sfx('remove'); this.app.ui.toast(r.text); if (this.view.sel?.dead) { this.view.sel = null; this.app.ui.closeSheet(true); } this.changed(); }
  puff(e) { const s = e.d.size, rd = this.app.rd; if (this.app.prefs.reduce) return; for (let i = 0; i < s * 5; i++) { const a = i / (s * 5) * 6.28; rd.emit('puff', (e.x + s / 2 + Math.cos(a) * s * .5) * T, (e.y + s / 2 + Math.sin(a) * s * .45) * T, { vx: Math.cos(a) * 26, vy: Math.sin(a) * 18, size: .8, life: .5 }); } }
  step(dt) {
    if (this.view.sel?.dead) { this.view.sel = null; this.app.ui.closeSheet(true); }
    if (this.view.marks?.some(e => e.dead)) this.view.marks = this.view.marks.filter(e => !e.dead);
    if (this.held) { this.holdT -= dt; if (this.holdT <= 0) { this.holdT = .18; const [x, y, wx, wy] = this.held; this.mine(x, y, wx + (Math.random() - .5) * .3, wy + (Math.random() - .5) * .3); } }
    if (this.info && (this.info.t -= dt) <= 0) { this.info = null; this.app.ui.bar(); }
  }
}
export const COLS = { copper: '#e87439', iron: '#b7a8a0', coal: '#4a4a58', stone: '#9aa0ac', sand: '#e6c27a', lime: '#e0dcc0', water: '#55c9ff', oil: '#503860', gas: '#9fe0c8', bauxite: '#c86848', nickel: '#b8c89a', zinc: '#a8b8d0', silver: '#dfe6f2', gold: '#ffcf4a', lithium: '#e8a8e0', titanium: '#8fa8c8', uranium: '#8cf05a', rare: '#d070e0' };
const dirOf = (a, b) => b[0] > a[0] ? 0 : b[1] > a[1] ? 1 : b[0] < a[0] ? 2 : 3;
export { MILESTONES, ITEM };
