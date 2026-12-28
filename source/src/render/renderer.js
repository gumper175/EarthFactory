// Draws the visible part of one region. Reads simulation state, never changes it.
import { GL, rgba, hexc } from './gl.js';
import { SPR, MACH, AW } from './atlas-data.js';
import { makeGlyphs, text } from './glyphs.js';
import { ITEMS } from '../data/items.js';
import { MACHINES, visualTier, VEHICLES, SPACING, BELT_TIERS } from '../data/machines.js';
import { DX, DY, ST, BELTY, hasOut, UNDER_RANGE } from '../sim/region.js';
import { CH } from '../sim/world.js';
import { hash2 } from '../core/rng.js';
import { PH, along, segs } from '../sim/transport.js';
export const T = 32;
const LC = { warm: [1, .66, .3], fire: [1, .5, .16], blue: [.35, .75, 1], green: [.4, 1, .5], red: [1, .3, .26], violet: [.75, .45, 1] };
const lcol = (c, k) => { const v = LC[c] || LC.warm; return rgba(Math.min(255, v[0] * k * 255) | 0, Math.min(255, v[1] * k * 255) | 0, Math.min(255, v[2] * k * 255) | 0); };
const ITS = ITEMS.map(i => SPR['i_' + i.id]), CHEV = [0, 1, 2, 3].map(i => SPR['chev' + i]), SMK = [0, 1, 2, 3].map(i => SPR['smoke' + i]);
const BELT = [0, 1, 2, 3].map(t => Array.from({ length: 16 }, (_, m) => SPR[`belt${t}_${m}`]));
const UND = [0, 1, 2, 3].map(t => [0, 1, 2, 3].map(r => [0, 1].map(i => SPR[`under${t}_${r}${i}`])));
const JUN = { split: 'splitter', merge: 'merger', sort: 'sorter' };
const ICON = { [ST.INPUT]: 'st_input', [ST.FULL]: 'st_full', [ST.POWER]: 'st_power', [ST.LINK]: 'st_link', [ST.DRY]: 'st_dry', [ST.RECIPE]: 'st_recipe', [ST.FUEL]: 'st_input', [ST.OFF]: 'st_off', [ST.PAIR]: 'st_link' };
const WHITE = 0xffffffff, SH = rgba(8, 9, 14, 90);
const PROP = { valley: ['bush', 'boulder'], ridge: ['boulder', 'boulder'], basin: ['coalrock', 'bush'], coast: ['bush', 'bush'], desert: ['cactus', 'boulder'], alpine: ['pine', 'snowrock'], north: ['pine', 'snowrock'], complex: ['bollard', 'bollard'] };
const FLOOR = { valley: [255, 238, 232], ridge: [212, 226, 255], basin: [196, 196, 206], coast: [222, 255, 250], desert: [255, 236, 196], alpine: [226, 240, 255], north: [205, 236, 250], complex: [255, 255, 255] };

// Gaps in the steel floor where the natural ground of the region shows through (looks only, building is not affected).
const patch = (seed, x, y) => { const n = (k, a, b) => { const u = x / k, v = y / k, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, h = (p, q) => hash2(seed ^ a, i + p, j + q) % 1000 / 1000; return (h(0, 0) * (1 - f) + h(1, 0) * f) * (1 - g) + (h(0, 1) * (1 - f) + h(1, 1) * f) * g; }; return n(5, 91) * .7 + n(2, 57) * .3 > .62; };
export class Renderer {
  constructor(canvas) { this.g = new GL(canvas); this.chunks = new Map(); this.parts = []; this.pool = []; this.belts = []; this.mach = []; this.lights = []; this.frame = 0; this.q = { light: true, smoke: true }; this.stats = {}; }
  setImage(img, font) { this.g.setImage(img, makeGlyphs(font)); }
  invalidate() { for (const c of this.chunks.values()) { this.g.free(c.a); this.g.free(c.b); } this.chunks.clear(); }
  dirtyChunk(x, y) { for (const [k, c] of this.chunks) if (Math.abs(c.cx - x) <= 1 && Math.abs(c.cy - y) <= 1) { this.g.free(c.a); this.g.free(c.b); this.chunks.delete(k); } }
  // ---- terrain --------------------------------------------------------------------------------------
  buildChunk(R, cx, cy) {
    const g = this.g, W = R.world, gr = R.def.ground, out = { cx, cy, use: 0 }; let water = false; g.flush();
    for (let pass = 0; pass < 2; pass++) {
      if (pass && !water) break;
      const c = W.chunk(cx, cy), own = R.ownsTile(cx * CH, cy * CH), F = FLOOR[gr], fc = rgba(F[0], F[1], F[2]), gc = rgba(150, 150, 168);
      const oL = R.ownsTile(cx * CH - 1, cy * CH), oR = R.ownsTile(cx * CH + CH, cy * CH), oU = R.ownsTile(cx * CH, cy * CH - 1), oD = R.ownsTile(cx * CH, cy * CH + CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
        const X = cx * CH + x, Y = cy * CH + y, h = hash2(W.seed ^ 9, X, Y) % 100, d = W.depAt(X, Y);
        if (own && !patch(W.seed, X, Y) && !(d && (d.type === 'water' || d.type === 'crude_oil'))) { g.quad(SPR['floor' + (h < 62 ? 0 : h < 74 ? 1 : h < 86 ? 2 : h < 90 ? 4 : h < 96 ? 5 : 3)], X * T, Y * T, T, T, fc); } else g.quad(SPR[`ground_${gr}${h & 3}`], X * T, Y * T, T, T, own ? rgba(190, 190, 200) : gc);
      }
      if (own) for (let i = 0; i < CH; i++) { if (!oR) g.quad(SPR.kerb0, ((cx + 1) * CH - 1) * T, (cy * CH + i) * T, T, T); if (!oL) g.quad(SPR.kerb2, cx * CH * T, (cy * CH + i) * T, T, T); if (!oD) g.quad(SPR.kerb1, (cx * CH + i) * T, ((cy + 1) * CH - 1) * T, T, T); if (!oU) g.quad(SPR.kerb3, (cx * CH + i) * T, cy * CH * T, T, T); }
      for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
        const X = cx * CH + x, Y = cy * CH + y, d = W.depAt(X, Y), h = hash2(W.seed ^ 31, X, Y), tint = own ? WHITE : rgba(165, 165, 180);
        if (d && (d.type === 'water' || d.type === 'crude_oil')) {
          water = true; const same = (a, b) => W.depAt(X + a, Y + b)?.type === d.type, dry = R.remaining(d) <= 0;
          for (let q = 0; q < 4; q++) { const sx = q & 1 ? 1 : -1, sy = q & 2 ? 1 : -1, a = same(sx, 0), b = same(0, sy), s = a && b ? (same(sx, sy) ? 0 : 4) : a ? 1 : b ? 2 : 3; g.quad(SPR[`${d.type}_${s}${q}${pass}`], X * T + (q & 1) * 16, Y * T + (q >> 1) * 16, 16, 16, dry ? rgba(120, 100, 90) : tint); }
        } else if (d) {
          const dry = R.remaining(d) <= 0, s = SPR[`ore_${d.type === 'natural_gas' ? 'natural_gas' : dry ? 'dry' : d.type}${h % 3}`]; g.quad(s, X * T - s[4], Y * T - s[5], s[2], s[3], dry && d.type === 'natural_gas' ? rgba(110, 110, 110) : tint);
        } else if (W.tileAt(X, Y) === 1) { const s = SPR.boulder; g.quad(s, X * T - s[4], Y * T - s[5], s[2], s[3], tint); } else if (!own && h % 100 < 7) { const s = SPR[PROP[gr][h % 100 < 4 ? 0 : 1]]; g.quad(s, X * T - s[4], Y * T - s[5], s[2], s[3], rgba(175, 175, 190)); }
      }
      out[pass ? 'b' : 'a'] = g.bake();
    }
    return out;
  }
  // ---- particles --------------------------------------------------------------------------------------
  emit(k, x, y, o = {}) { if (this.parts.length > 500) return; const p = this.pool.pop() || {}; Object.assign(p, { k, x, y, vx: 0, vy: 0, g: 0, t: 0, life: 1, s: null, col: WHITE, txt: null, size: 1, w: 3 }, o); this.parts.push(p); }
  burst(x, y, n, o) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 30 + Math.random() * 70; this.emit('bit', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, g: 260, life: .35 + Math.random() * .35, ...o, w: 2 + (Math.random() * 3 | 0) }); } }
  float(x, y, txt, col = 0xff8af565, o) { this.emit('txt', x, y, { txt, col, vy: -26, life: 1.3, ...o }); }
  // ---- main draw ----------------------------------------------------------------------------------------
  draw(G, cam, view, time, dt) {
    const g = this.g, R = G.region; if (g.lost || !g.img || !R) return;
    if (this.R !== R || this.ep !== g.epoch) { this.invalidate(); this.R = R; this.ep = g.epoch; this.parts.length = 0; }
    this.frame++; g.draws = 0; g.quads = 0;
    const z = cam.z * cam.dpr, w = g.w, h = g.h, ox = cam.x * T - w / 2 / z, oy = cam.y * T - (h / 2 + cam.oy * cam.dpr) / z, x0 = Math.floor(ox / T), y0 = Math.floor(oy / T), x1 = Math.floor((ox + w / z) / T), y1 = Math.floor((oy + h / z) / T);
    this.v = { ox, oy, z, x0, y0, x1, y1 };
    g.view(ox, oy, z); g.clear(.04, .045, .065);
    const wf = Math.floor(time * 1.4) & 1;
    for (let cy = y0 >> 4; cy <= y1 >> 4; cy++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) { const k = cx * 4096 + cy; let c = this.chunks.get(k); if (!c) { c = this.buildChunk(R, cx, cy); this.chunks.set(k, c); } c.use = this.frame; g.drawBaked(wf && c.b ? c.b : c.a); }
    if (this.chunks.size > 90) for (const [k, c] of this.chunks) if (c.use < this.frame - 240) { g.free(c.a); g.free(c.b); this.chunks.delete(k); }
    if (view.grid) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (R.ownsTile(x, y)) g.quad(SPR.grid, x * T, y * T, T, T, rgba(255, 255, 255, 120));
    // collect
    const B = this.belts, M = this.mach, L = this.lights; B.length = 0; M.length = 0; L.length = 0; const f = this.frame;
    for (let y = y0 - 1; y <= y1 + 3; y++) for (let x = x0 - 2; x <= x1 + 2; x++) { const e = R.at(x, y); if (!e || e._f === f) continue; e._f = f; if (BELTY[e.d.role]) { B.push(e); if (e.d.role !== 'belt') M.push(e); } else M.push(e); }
    this.drawBelts(R, B, time);
    for (const e of M) e._y = e.y + e.d.size;
    this.vehicles(G, R, M, time);
    M.sort((a, b) => a._y - b._y || a.x - b.x);
    for (const e of M) { if (e.veh) e.draw(); else if (BELTY[e.d.role]) this.junction(e); else this.machine(e, time, e === view.moving ? .35 : 1); }
    this.cables(R, view); this.air(G, R, time); if (this.q.smoke) this.smoke(M, time);
    this.updateParts(dt, false);
    g.flush();
    // lighting
    const night = view.night ?? 0;
    if (this.q.light) {
      const lt = g.lightBegin([.93 - .43 * night, .92 - .4 * night, .96 - .24 * night]); g.view(ox, oy, z * lt.w / w, lt.w, lt.h); const S = SPR.glow, k = .3 + .5 * night;
      for (const l of L) { const r = l[2] * 2.1; g.quad(S, l[0] - r, l[1] - r, r * 2, r * 2, lcol(l[3], k * l[4]), 255); } g.flush(); g.lightEnd(); g.view(ox, oy, z);
      for (const l of L) { const r = l[2] * 1.15; g.quad(S, l[0] - r, l[1] - r, r * 2, r * 2, lcol(l[3], (.16 + .16 * night) * l[4]), 255); }
    }
    if (view.power) this.powerOverlay(R, M);
    this.status(M, time); this.overlays(G, R, view, time); this.updateParts(dt, true); g.flush();
    this.stats = { draws: g.draws, quads: g.quads, belts: B.length, mach: M.length };
  }
  mask(e) { // open sides of a belt tile, for the rail shape
    let m = 1 << e.r; for (let d = 0; d < 4; d++) if (e.feed & (1 << d)) m |= 1 << ((d + 2) & 3);
    if (!e.feed) m |= 1 << ((e.r + 2) & 3);
    return m;
  }
  drawBelts(R, B, time) {
    const g = this.g, z = this.v.z, far = z < 1.1;
    for (const e of B) {
      if (e.d.role !== 'belt') { if (e.d.role !== 'under') g.quad(BELT[e.tier][15], e.x * T, e.y * T, T, T); continue; }
      const m = this.mask(e); g.quad(BELT[e.tier][m], e.x * T, e.y * T, T, T);
      if (((e.x * 3 + e.y * 5) % 7 === 0) && !(m & 2)) { g.quad(SPR.beltlamp, e.x * T + 10, e.y * T + 27, 12, 5); this.lights.push([e.x * T + 16, e.y * T + 29, 13, 'warm', .8]); }
    }
    if (!far) for (const e of B) if (e.d.role === 'belt') {
      const stuck = e.bn >= 3 && e.ps[0] >= e.len - .001, p = stuck ? .5 : (time * e.v) % 1, d = p < .5 ? e.from : e.r, k = p < .5 ? p - .5 : p - .5, s = CHEV[d];
      g.quad(s, Math.round(e.x * T + 16 + DX[d] * k * T - s[2] / 2), Math.round(e.y * T + 15 + DY[d] * k * T - s[3] / 2), s[2], s[3], rgba(255, 255, 255, stuck ? 90 : 190));
    }
    const a = this.alpha || 0;
    for (const e of B) {
      if (!e.bn) continue; const under = e.d.role === 'under';
      if (e.d.role !== 'belt' && !under) continue;
      let lim = e.len;
      for (let i = 0; i < e.bn; i++) {
        let p = e.ps[i] + (e.v || 0) * a; if (p > lim) p = Math.max(e.ps[i], lim); lim = p - SPACING;
        if (under && (e.io ? p < .45 : p > .55)) continue;
        const d = p < .5 ? e.fr[i] : e.r, k = p - .5, s = ITS[e.it[i]];
        g.quad(s, Math.round((e.x * T + 16 + DX[d] * k * T) * z) / z - 8, Math.round((e.y * T + 15 + DY[d] * k * T) * z) / z - 8, 16, 16);
      }
    }
  }
  junction(e) {
    const g = this.g, X = e.x * T, Y = e.y * T;
    if (e.d.role === 'under') { const s = UND[e.tier][e.r][e.io]; // redraw only the hood half over the items
      const hood = e.io ? (e.r + 2) & 3 : e.r; const [sx, sy] = s;
      if (hood === 0) g.raw(sx + 14, sy, 18, 44, X + 14, Y - 12, 18, 44, WHITE, 0); else if (hood === 2) g.raw(sx, sy, 18, 44, X, Y - 12, 18, 44, WHITE, 0); else if (hood === 1) g.raw(sx, sy + 23, 32, 21, X, Y + 11, 32, 21, WHITE, 0); else g.raw(sx, sy, 32, 29, X, Y - 12, 32, 29, WHITE, 0);
      return; }
    const s = SPR[JUN[e.d.role] + e.tier + '_' + e.r]; g.quad(s, X, Y - 12, 32, 44); this.lights.push([X + 16, Y + 8, 10, 'warm', .6]);
    if (e.d.role === 'sort' && e.f >= 0) g.quad(ITS[e.f], X + 9, Y - 8, 14, 14);
  }
  machine(e, time, al) {
    const g = this.g, m = MACH[e.d.id], t = m.t[Math.min(m.t.length - 1, visualTier(e.lv))], X = e.x * T, Y = e.y * T - m.top, on = e.act || e.ut > .15 || e.d.id === 'mast' || e.d.role === 'store';
    const col = al < 1 ? rgba(255, 255, 255, al * 255) : WHITE; let s = SPR[t.b]; g.quad(s, X, Y, s[2], s[3], col);
    const run = on && !(e.st === ST.POWER || e.st === ST.LINK || e.st === ST.OFF || e.st === ST.DRY);
    if (t.f) { const fr = run ? 1 + Math.floor(time * (e.d.id === 'press' ? 6 : 8) * Math.min(1.6, .6 + (e.pw || 1) * .6) + e.id * 1.7) % 4 : 0; s = SPR[t.f[fr]]; g.quad(s, X + t.box[0], Y + t.box[1], s[2], s[3], col); }
    if (al < 1) return;
    for (const l of run ? t.l : t.l0) this.lights.push([X + l[0], Y + l[1], l[2], l[3], run && l[3] === 'fire' ? .85 + .15 * Math.sin(time * 9 + e.id + l[0]) : 1]);
    e._run = run; e._t = t; e._Y = Y;
    if (e.d.role === 'battery' && e.cap) { const k = Math.max(0, Math.min(1, e.kj / e.cap)); g.quad(SPR.px, X + 20, Y + m.top + 58, 24, 3, rgba(10, 12, 18)); g.quad(SPR.px, X + 20, Y + m.top + 58, 24 * k, 3, rgba(101, 245, 138)); }
    if (e.d.batch && e.shipT > 0) { e.shipT -= 1 / 60; const k = 1 - e.shipT / 1.6, tr = SPR.truck0; g.quad(tr, X + 40 + k * k * 150, Y + m.top + 76, tr[2], tr[3], rgba(255, 255, 255, 255 * Math.min(1, (1 - k) * 3))); }
  }
  smoke(M, time) {
    const g = this.g;
    for (const e of M) {
      if (!e._run || !e._t || e.veh) continue; const X = e.x * T, Y = e._Y;
      for (let j = 0; j < e._t.sm.length; j++) { const q = e._t.sm[j], k = q[2] || 1; for (let i = 0; i < 4; i++) { const p = (time * .42 + i / 4 + e.id * .37 + j * .21) % 1, s = SMK[Math.min(3, p * 4 | 0)]; g.quad(s, X + q[0] - 8 * k + Math.sin(p * 5 + e.id + i) * 3 + p * 9, Y + q[1] - 8 * k - p * 34, 16 * k, 16 * k, rgba(255, 255, 255, 150 * (1 - p))); } }
      for (let j = 0; j < e._t.sp.length; j++) { const q = e._t.sp[j]; for (let i = 0; i < 3; i++) { const c = time * 1.9 + i / 3 + e.id * .13, p = c % 1, r = hash2(e.id * 9 + i, c | 0, j); const vx = (r % 41) - 20, vy = -14 - (r >> 8) % 22; g.quad(SPR.spark, X + q[0] + vx * p - 1, Y + q[1] + vy * p + 38 * p * p - 1, 3, 3, rgba(255, 255, 255, 255 * (1 - p)), 120); } }
    }
  }
  cables(R, view) {
    const g = this.g, v = this.v, a = view.power ? 255 : 210, c = view.power ? rgba(85, 201, 255, 255) : rgba(20, 20, 28, a), hi = rgba(120, 90, 70, 120);
    const top = p => p.d.id === 'mast' ? [p.x * T + 32, p.y * T - 6] : [p.x * T + 16, p.y * T - 8];
    for (const [p, q] of R.cables) {
      const [x0, y0] = top(p), [x1, y1] = top(q); if (Math.max(x0, x1) < v.ox || Math.min(x0, x1) > v.ox + g.w / v.z || Math.max(y0, y1) + 20 < v.oy || Math.min(y0, y1) > v.oy + g.h / v.z) continue;
      const sag = Math.min(16, Math.hypot(x1 - x0, y1 - y0) * .07); for (const o of [-8, 8]) { let px = x0 + o, py = y0; for (let i = 1; i <= 8; i++) { const t = i / 8, nx = x0 + (x1 - x0) * t + o, ny = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t); g.line(px, py, nx, ny, 1.4, c); if (!view.power) g.line(px, py - 1, nx, ny - 1, .6, hi); px = nx; py = ny; } }
    }
  }
  // ---- vehicles -----------------------------------------------------------------------------------------------
  vehicles(G, R, M, time) {
    const g = this.g;
    for (const r of G.transport.routes) {
      if (r.type !== 'truck' || r.a[0] !== R.idx || !r.path || !r.seg) continue;
      for (const v of r.veh) { const go = v.ph === PH.GO, t = v.ph === PH.LOAD ? 0 : v.ph === PH.UNLOAD ? 1 : go ? v.t : 1 - v.t, [x, y, dx, dy] = along(r, t), k = go || v.ph === PH.LOAD ? 1 : -1, d = Math.abs(dx) > Math.abs(dy) ? (dx * k > 0 ? 0 : 2) : dy * k > 0 ? 1 : 3, s = SPR['truck' + d]; const X = x * T + (d & 1 ? (d === 1 ? -6 : 6) : 0), Y = y * T + (d & 1 ? 0 : d === 0 ? 7 : -5);
        M.push({ veh: true, _y: y + .4, x, draw: () => { g.quad(SPR.px, X - 14, Y + 2, 28, 7, SH); g.quad(s, X - s[4], Y - s[5] + 4, s[2], s[3]); if (v.n > 0) g.quad(ITS[v.it], X - 5, Y - s[5] - 4, 11, 11); this.lights.push([X + DX[d] * 24, Y + DY[d] * 18, 20, 'warm', 1]); } }); }
    }
  }
  air(G, R, time) {
    const g = this.g;
    for (const r of G.transport.routes) {
      const inA = r.a[0] === R.idx, inB = r.b[0] === R.idx; if (!inA && !inB || r.type === 'truck' || r.err) continue;
      const A = G.transport.hub(r.a), B = G.transport.hub(r.b); if (!A || !B) continue; const local = inA && inB, c = e => [e.x + e.d.size / 2, e.y + e.d.size / 2];
      if (r.type === 'train') {
        const H = -20; let p = r.path; if (!local) { const e = inA ? A : B, [x, y] = c(e), s = (inA ? r.b[0] > r.a[0] : r.a[0] > r.b[0]) ? 1 : -1; p = inA ? [[x, y], [x + 60 * s, y]] : [[x + 60 * s, y], [x, y]]; }
        for (let i = 1; i < p.length; i++) this.track(p[i - 1], p[i], H); const L = { path: p, seg: segs(p) }, len = L.seg[L.seg.length - 1];
        for (const v of r.veh) { let t = v.ph === PH.LOAD ? 0 : v.ph === PH.UNLOAD ? 1 : v.ph === PH.GO ? v.t : 1 - v.t, d = t * r.dist; if (!local) { d = inA ? d : len - (r.dist - d); if (d < 0 || d > len) continue; } const dir = v.ph === PH.BACK ? -1 : 1; for (let k = 2; k >= 0; k--) { const q = d - dir * k * 1.35; if (q < -.2 || q > len + .2) continue; const [x, y, dx, dy] = along(L, Math.max(0, Math.min(1, q / len))), h = Math.abs(dx) >= Math.abs(dy) ? (dx * dir >= 0 ? 0 : 2) : dy * dir > 0 ? 1 : 3, s = SPR[(k ? 'wagon' : 'train') + h]; g.quad(s, x * T - s[4], y * T - s[5] + H + 4, s[2], s[3]); if (!k) this.lights.push([x * T + DX[h] * 26, y * T + H + DY[h] * 20, 26, 'warm', 1]); } }
      } else if (r.type === 'drone') {
        const [ax, ay] = c(A), [bx, by] = c(B); for (const v of r.veh) { const t = v.ph === PH.LOAD ? 0 : v.ph === PH.UNLOAD ? 1 : v.ph === PH.GO ? v.t : 1 - v.t, x = (ax + (bx - ax) * t) * T, y = (ay + (by - ay) * t) * T, alt = Math.min(1, Math.min(t, 1 - t) * r.dist / 2) * 34 + 6, s = SPR['drone' + ((time * 16 | 0) & 1)]; g.quad(SPR.px, x - 9, y - 2, 18, 6, SH); g.quad(s, x - 15, y - alt - 11 + Math.sin(time * 4 + v.t) * 1.5, s[2], s[3]); if (v.n > 0) g.quad(ITS[v.it], x - 6, y - alt + 3, 12, 12); this.lights.push([x, y - alt, 14, 'blue', 1]); }
      } else {
        const e = inA ? A : B, [x, y] = c(e), s = (inA ? r.b[0] > r.a[0] : r.a[0] > r.b[0]) ? 1 : -1, ship = r.type === 'ship';
        for (const v of r.veh) { let d = v.ph === PH.LOAD ? 0 : v.ph === PH.UNLOAD ? r.dist : v.ph === PH.GO ? v.t * r.dist : (1 - v.t) * r.dist; if (!inA) d = r.dist - d; const range = ship ? 5 : 46; if (d > range) continue; const out = v.ph === PH.LOAD || (v.ph === PH.GO) === inA, face = out ? s : -s;
          if (ship) { const w = this.waterSide(R, e), sp = SPR[face > 0 ? 'ship0' : 'ship2'], X = (x + DX[w] * 3.2) * T + d * s * T, Y = (y + DY[w] * 2.8) * T + Math.sin(time * 1.6) * 1.5; g.quad(sp, X - 46, Y - 30, sp[2], sp[3], rgba(255, 255, 255, 255 * Math.max(0, 1 - d / range))); } else { const alt = Math.max(0, d - 2) * 3.4, sp = SPR[face > 0 ? 'plane0' : 'plane2'], X = (x + d * s) * T, Y = (y + .6) * T; g.quad(SPR.px, X - 22, Y - 3, 44, 7, SH); g.quad(sp, X - 30, Y - 23 - alt, sp[2], sp[3], rgba(255, 255, 255, 255 * Math.min(1, (range - d) / 8))); this.lights.push([X, Y - alt, 18, 'red', .8]); } }
      }
    }
  }
  waterSide(R, e) { if (e._ws === undefined) { e._ws = 1; for (let d = 0; d < 4; d++) for (let k = 0; k < e.d.size; k++) { const x = d === 0 ? e.x + e.d.size : d === 2 ? e.x - 1 : e.x + k, y = d === 1 ? e.y + e.d.size : d === 3 ? e.y - 1 : e.y + k; if (R.world.isWater(x, y)) e._ws = d; } } return e._ws; }
  track(a, b, H) {
    const g = this.g, X0 = Math.min(a[0], b[0]) * T, X1 = Math.max(a[0], b[0]) * T, Y0 = Math.min(a[1], b[1]) * T, Y1 = Math.max(a[1], b[1]) * T, D = rgba(12, 13, 20), S = rgba(86, 96, 121), S2 = rgba(59, 65, 87), LT = rgba(158, 168, 189);
    if (X1 - X0 > Y1 - Y0) { for (let x = X0; x <= X1; x += 96) { g.quad(SPR.px, x - 4, Y0 + H + 6, 9, -H, D); g.quad(SPR.px, x - 2, Y0 + H + 6, 4, -H - 2, S); } g.quad(SPR.px, X0 - 6, Y0 + H - 7, X1 - X0 + 12, 15, D); g.quad(SPR.px, X0 - 5, Y0 + H - 6, X1 - X0 + 10, 9, S2); g.quad(SPR.px, X0 - 5, Y0 + H - 4, X1 - X0 + 10, 1, LT); g.quad(SPR.px, X0 - 5, Y0 + H + 1, X1 - X0 + 10, 1, LT); g.quad(SPR.px, X0 - 5, Y0 + H + 4, X1 - X0 + 10, 3, S); } else { for (let y = Y0; y <= Y1; y += 96) { g.quad(SPR.px, X0 - 9, y + H, 4, -H + 4, D); g.quad(SPR.px, X0 + 5, y + H, 4, -H + 4, D); } g.quad(SPR.px, X0 - 9, Y0 + H - 6, 18, Y1 - Y0 + 12, D); g.quad(SPR.px, X0 - 8, Y0 + H - 5, 16, Y1 - Y0 + 10, S2); g.quad(SPR.px, X0 - 5, Y0 + H - 5, 1, Y1 - Y0 + 10, LT); g.quad(SPR.px, X0 + 4, Y0 + H - 5, 1, Y1 - Y0 + 10, LT); }
  }
  // ---- overlays --------------------------------------------------------------------------------------------------
  powerOverlay(R, M) {
    const g = this.g; g.quad(SPR.px, this.v.ox, this.v.oy, g.w / this.v.z, g.h / this.v.z, rgba(6, 10, 26, 120));
    for (const p of R.list.pole || []) { const c = p.d.size / 2, r = p.d.pole; g.quad(SPR.px, (p.x + c - r) * T, (p.y + c - r) * T, r * 2 * T, r * 2 * T, rgba(60, 150, 230, 26)); }
    for (const e of M) { if (e.veh || BELTY[e.d.role] || !(e.d.kw || e.d.role === 'gen' || e.d.role === 'battery' || e.d.role === 'trafo')) continue; const n = R.nets[e.net], c = e.net < 0 ? rgba(255, 82, 82, 90) : n && n.sat[1] < .98 ? rgba(255, 189, 50, 90) : e.d.kw ? rgba(101, 245, 138, 80) : rgba(85, 201, 255, 90); g.quad(SPR.px, e.x * T + 2, e.y * T + 2, e.d.size * T - 4, e.d.size * T - 4, c); }
  }
  status(M, time) {
    const g = this.g, k = Math.max(1, 1.1 / this.v.z * 1.5);
    for (const e of M) { if (e.veh || BELTY[e.d.role] && e.st !== ST.PAIR || e.d.role === 'pole' || !ICON[e.st] || e.ut > .12 || e.d.role === 'sell' && e.st === ST.INPUT) continue; const s = SPR[ICON[e.st]], y = Math.sin(time * 3 + e.id) * 2; g.quad(s, (e.x + e.d.size / 2) * T - 8.5 * k, e.y * T - 6 - 9 * k + y, s[2] * k, s[3] * k); }
  }
  ports(x, y, size, r, def, al = 255, time = 0) { // arrows for output (green), waste (yellow-brown)
    const g = this.g, c = size / 2, b = Math.sin(time * 6) * 2, put = (d, col) => { const s = SPR['port' + d]; g.quad(s, (x + c + DX[d] * (c + .42)) * T - 6 + DX[d] * b, (y + c + DY[d] * (c + .42)) * T - 6 + DY[d] * b, s[2], s[3], col); };
    if (hasOut({ d: def })) put(r, rgba(101, 245, 138, al)); if (def.role === 'maker' && !['treat', 'recycle'].includes(def.kinds[0])) put((r + 1) & 3, rgba(200, 180, 60, al));
  }
  brackets(x, y, w, h, col, time = 0) { const g = this.g, o = 3 + Math.sin(time * 5) * 1.2, X = x * T - o, Y = y * T - o, X1 = (x + w) * T + o - 12, Y1 = (y + h) * T + o - 12; g.quad(SPR.brk0, X, Y, 12, 12, col); g.quad(SPR.brk1, X1, Y, 12, 12, col); g.quad(SPR.brk2, X1, Y1, 12, 12, col); g.quad(SPR.brk3, X, Y1, 12, 12, col); }
  ghost(def, x, y, r, tier, ok, io, al = 1) {
    const g = this.g, col = ok ? rgba(110, 255, 140, 215 * al) : rgba(255, 90, 90, 215 * al), fx = 255 << 8; let s;
    if (def.role === 'belt') { s = BELT[tier || 0][1 << r | 1 << ((r + 2) & 3)]; g.quad(s, x * T, y * T, T, T, col, fx); const c = CHEV[r]; g.quad(c, x * T + 16 - c[2] / 2, y * T + 15 - c[3] / 2, c[2], c[3], ok ? rgba(230, 255, 235) : col); return; }
    if (def.role === 'under') { s = UND[tier || 0][r][io || 0]; g.quad(s, x * T, y * T - 12, s[2], s[3], col, fx); return; }
    if (BELTY[def.role]) { s = SPR[JUN[def.role] + (tier || 0) + '_' + r]; g.quad(s, x * T, y * T - 12, s[2], s[3], col, fx); return; }
    s = SPR['thumb_' + def.id]; g.quad(s, x * T, y * T - MACH[def.id].top, s[2], s[3], col, fx);
  }
  overlays(G, R, view, time) {
    const g = this.g, z = this.v.z;
    const sel = view.sel; if (sel && !sel.dead) { this.brackets(sel.x, sel.y, sel.d.size, sel.d.size, hexc('#ffdb6e'), time); if (!BELTY[sel.d.role]) this.ports(sel.x, sel.y, sel.d.size, sel.r, sel.d, 255, time); if (sel.d.pole) { const c = sel.d.size / 2, r = sel.d.pole; g.quad(SPR.px, (sel.x + c - r) * T, (sel.y + c - r) * T, r * 2 * T, r * 2 * T, rgba(85, 201, 255, 38)); } }
    if (view.marks) for (const m of view.marks) this.brackets(m.x, m.y, m.d.size, m.d.size, hexc(m.c || '#55c9ff'), time);
    if (view.ghost) { const q = view.ghost, s = q.def.size; g.quad(SPR.px, q.x * T, q.y * T, s * T, s * T, q.ok ? rgba(60, 200, 90, 50) : rgba(220, 50, 50, 60)); if (q.def.pole) { const c = s / 2, r = q.def.pole; g.quad(SPR.px, (q.x + c - r) * T, (q.y + c - r) * T, r * 2 * T, r * 2 * T, rgba(85, 201, 255, 40)); } this.ghost(q.def, q.x, q.y, q.r, q.tier, q.ok, q.io); if (!BELTY[q.def.role]) this.ports(q.x, q.y, s, q.r, q.def, 255, time); if (q.def.role === 'under') for (let k = 1; k <= UNDER_RANGE; k++) g.quad(SPR.px, (q.x + DX[q.r] * k * (q.io ? -1 : 1)) * T + 12, (q.y + DY[q.r] * k * (q.io ? -1 : 1)) * T + 12, 8, 8, rgba(110, 255, 140, 90)); this.brackets(q.x, q.y, s, s, q.ok ? WHITE : rgba(255, 120, 120)); }
    if (view.plan) for (const t of view.plan.items) this.ghost(t.def, t.x, t.y, t.r, t.tier, !view.plan.why || (!t.bad && /^Costs/.test(view.plan.why) === false), t.io);
    if (view.bp) { const b = view.bp; b.data.list.forEach((o, i) => this.ghost(MACHINES[o.t], b.x + o.x, b.y + o.y, o.r, o.tier, !b.chk.bad.has(i) && !(b.chk.why && !b.chk.bad.size), o.io)); this.brackets(b.x, b.y, b.data.w, b.data.h, b.chk.why ? rgba(255, 120, 120) : WHITE, time); }
    if (view.area) { const a = view.area, x = Math.min(a.x0, a.x1), y = Math.min(a.y0, a.y1), w = Math.abs(a.x1 - a.x0) + 1, h = Math.abs(a.y1 - a.y0) + 1; g.quad(SPR.px, x * T, y * T, w * T, h * T, rgba(85, 201, 255, 50)); this.brackets(x, y, w, h, hexc('#93e1ff'), time); }
    if (view.point) { const s = SPR.guide; g.quad(s, view.point[0] * T - 13, view.point[1] * T - 40 + Math.sin(time * 5) * 5, s[2], s[3]); }
    if (view.labels && z > .9) for (const l of view.labels) text(g, l.t, l.x * T, l.y * T, Math.max(1, 1.6 / z * (window.devicePixelRatio || 1) * .62), l.c || WHITE);
  }
  updateParts(dt, top) {
    const g = this.g, P = this.parts, k = Math.max(1.35, 1.3 / this.v.z * (Math.min(3, window.devicePixelRatio || 1)));
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i], isT = p.k === 'txt' || p.k === 'item'; if (isT !== top) continue;
      p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); this.pool.push(p); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const f = 1 - p.t / p.life, a = Math.min(255, f * 3 * 255) | 0;
      if (p.k === 'txt') { const c = ((p.col & 0xffffff) | (a << 24)) >>> 0, s = (p.t < .12 ? .7 + p.t * 2.5 : 1) * k * p.size; if (p.item >= 0) g.quad(ITS[p.item], p.x - 26 * k, p.y, 16 * k, 16 * k, rgba(255, 255, 255, a)); text(g, p.txt, p.x + (p.item >= 0 ? 8 * k : 0), p.y, s, c); } else if (p.k === 'item') g.quad(ITS[p.item], p.x - 8, p.y - 8, 16, 16, rgba(255, 255, 255, a)); else if (p.k === 'puff') { const s = SMK[Math.min(3, p.t / p.life * 4 | 0)], q = p.size; g.quad(s, p.x - 8 * q, p.y - 8 * q, 16 * q, 16 * q, rgba(255, 255, 255, a * .7)); } else g.quad(SPR.px, p.x, p.y, p.w, p.w, ((p.col & 0xffffff) | (a << 24)) >>> 0);
    }
  }
}

export { AW, VEHICLES, BELT_TIERS, hexc, rgba, SPR, MACH, ITS };
