// Camera and gestures. One finger pans, builds or draws depending on the active tool; two fingers always pan and zoom.
import { T } from './render/renderer.js';
const TAP = 9, HOLD = 380;
export class Camera {
  constructor() { this.x = 8; this.y = 8; this.z = 1; this.tx = null; this.ty = null; this.tz = null; this.vx = 0; this.vy = 0; this.w = 1; this.h = 1; this.dpr = 1; this.oy = 0; this.min = .45; this.max = 3.6; }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; }
  fit() { return Math.max(.8, Math.min(2, Math.min(this.w, this.h) / (T * 10.5))); }
  toWorld(sx, sy) { return [this.x + (sx - this.w / 2) / (T * this.z), this.y + (sy - this.h / 2 - this.oy) / (T * this.z)]; }
  toScreen(x, y) { return [(x - this.x) * T * this.z + this.w / 2, (y - this.y) * T * this.z + this.h / 2 + this.oy]; }
  zoomAt(sx, sy, z) { const [wx, wy] = this.toWorld(sx, sy); this.z = Math.max(this.min, Math.min(this.max, z)); this.x = wx - (sx - this.w / 2) / (T * this.z); this.y = wy - (sy - this.h / 2 - this.oy) / (T * this.z); this.tx = this.ty = null; }
  go(x, y, z) { this.tx = x; this.ty = y; if (z) this.tz = z; this.vx = this.vy = 0; }
  snap(z) { const k = z * this.dpr; return Math.round(k * 2) / 2 / this.dpr || z; } // whole or half device pixels per art pixel
  step(dt, smooth) {
    const f = smooth ? 1 - Math.exp(-dt * 11) : 1;
    if (this.tx !== null) { this.x += (this.tx - this.x) * f; this.y += (this.ty - this.y) * f; if (Math.abs(this.tx - this.x) + Math.abs(this.ty - this.y) < .01) { this.x = this.tx; this.y = this.ty; this.tx = this.ty = null; } }
    if (this.tz) { const z = this.z + (this.tz - this.z) * f; this.z = z; if (Math.abs(this.tz - z) < .003) { this.z = this.tz; this.tz = null; } }
    if (this.vx || this.vy) { this.x += this.vx * dt; this.y += this.vy * dt; const d = Math.exp(-dt * 5.5); this.vx *= d; this.vy *= d; if (Math.hypot(this.vx, this.vy) < .15) this.vx = this.vy = 0; }
    const L = 4080; this.x = Math.max(-L, Math.min(L, this.x)); this.y = Math.max(-L, Math.min(L, this.y));
  }
}
// handlers: tap(wx,wy,sx,sy), hold(wx,wy,sx,sy)->bool, dragStart(wx,wy,sx,sy)->bool (true = tool owns the drag), drag(...), dragEnd(...), dragCancel(), hover(wx,wy), cancel()
export class Input {
  constructor(el, cam, h) {
    this.el = el; this.cam = cam; this.h = h; this.p = new Map(); this.mode = null; this.on = true; this.edge = null;
    const o = { passive: false };
    el.addEventListener('pointerdown', e => this.down(e), o); el.addEventListener('pointermove', e => this.move(e), o);
    el.addEventListener('pointerup', e => this.up(e), o); el.addEventListener('pointercancel', e => this.abort(e), o);
    el.addEventListener('lostpointercapture', e => { if (this.p.has(e.pointerId)) this.abort(e); });
    el.addEventListener('wheel', e => { e.preventDefault(); if (!this.on) return; const k = Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * (e.ctrlKey ? .01 : .0022)); cam.tz = null; cam.zoomAt(e.clientX, e.clientY, cam.z * k); }, o);
    el.addEventListener('contextmenu', e => e.preventDefault());
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, e => e.preventDefault(), o);
    for (const t of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(t, e => e.preventDefault(), o); // stops iOS scrolling, magnifier and double tap zoom
  }
  reset() { if (this.mode === 'tool') this.h.dragCancel(); clearTimeout(this.ht); this.p.clear(); this.mode = null; this.edge = null; }
  down(e) {
    e.preventDefault(); if (!this.on) return; try { this.el.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
    const c = this.cam; c.vx = c.vy = 0; c.tx = c.ty = c.tz = null;
    this.p.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), b: e.button });
    if (this.p.size === 1) {
      this.mode = 'wait'; this.trail = []; clearTimeout(this.ht);
      if (e.button) { this.mode = 'pan'; this.right = e.button === 2; return; } this.right = false;
      const [wx, wy] = c.toWorld(e.clientX, e.clientY);
      this.ht = setTimeout(() => { if (this.mode === 'wait' && this.h.hold(wx, wy, e.clientX, e.clientY)) this.mode = 'held'; }, HOLD);
    } else if (this.p.size === 2) { clearTimeout(this.ht); if (this.mode === 'tool') this.h.dragCancel(); if (this.mode === 'held') this.h.holdEnd(); this.edge = null; this.mode = 'pinch'; this.pin = this.pinch(); }
  }
  pinch() { const [a, b] = [...this.p.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; }
  move(e) {
    const q = this.p.get(e.pointerId), c = this.cam; if (!q) { if (e.pointerType === 'mouse' && this.on) this.h.hover(...c.toWorld(e.clientX, e.clientY)); return; } e.preventDefault();
    const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
    if (this.mode === 'pinch' && this.p.size >= 2) { const n = this.pinch(), o = this.pin; c.x -= (n.x - o.x) / (T * c.z); c.y -= (n.y - o.y) / (T * c.z); c.zoomAt(n.x, n.y, c.z * n.d / o.d); this.pin = n; return; }
    if (this.mode === 'wait' && Math.hypot(q.x - q.x0, q.y - q.y0) > TAP) { clearTimeout(this.ht); const [wx, wy] = c.toWorld(q.x0, q.y0); if (this.h.dragStart(wx, wy, q.x0, q.y0)) this.mode = 'tool'; else { this.mode = 'pan'; c.x -= (q.x - q.x0) / (T * c.z); c.y -= (q.y - q.y0) / (T * c.z); return; } }
    if (this.mode === 'pan') { c.x -= dx / (T * c.z); c.y -= dy / (T * c.z); const t = performance.now(); this.trail.push([t, dx, dy]); while (this.trail.length && t - this.trail[0][0] > 90) this.trail.shift(); }
    if (this.mode === 'tool') { this.edge = [q.x, q.y]; this.h.drag(...c.toWorld(q.x, q.y), q.x, q.y); }
  }
  up(e) {
    const q = this.p.get(e.pointerId); if (!q) return; e.preventDefault(); this.p.delete(e.pointerId); clearTimeout(this.ht); const c = this.cam, m = this.mode;
    if (m === 'pinch') { if (this.p.size === 1) { const r = [...this.p.values()][0]; r.x0 = r.x; r.y0 = r.y; this.mode = 'pan'; this.trail = []; } if (this.p.size < 2) c.tz = Math.max(c.min, Math.min(c.max, c.snap(c.z))); return; }
    if (this.p.size) return; this.mode = null; this.edge = null;
    if (m === 'wait') { if (performance.now() - q.t < 900) this.h.tap(...c.toWorld(q.x, q.y), q.x, q.y); } else if (m === 'tool') this.h.dragEnd(...c.toWorld(q.x, q.y), q.x, q.y); else if (m === 'held') this.h.holdEnd();
    else if (m === 'pan') { if (this.right && Math.hypot(q.x - q.x0, q.y - q.y0) < TAP) return this.h.cancel(); const t = performance.now(), l = this.trail.filter(v => t - v[0] < 90); if (l.length > 1) { const s = Math.max(.016, (t - l[0][0]) / 1000), k = T * c.z; c.vx = -l.reduce((a, v) => a + v[1], 0) / s / k; c.vy = -l.reduce((a, v) => a + v[2], 0) / s / k; const v = Math.hypot(c.vx, c.vy); if (v > 60) { c.vx *= 60 / v; c.vy *= 60 / v; } if (v < 1.2) c.vx = c.vy = 0; } }
  }
  abort(e) { if (!this.p.delete(e.pointerId)) return; clearTimeout(this.ht); if (this.mode === 'tool') this.h.dragCancel(); if (this.mode === 'held') this.h.holdEnd(); if (!this.p.size) this.mode = null; else this.mode = 'pan'; this.edge = null; }
  step(dt) { // pan when a tool is dragged against the screen edge
    if (this.mode !== 'tool' || !this.edge) return; const [x, y] = this.edge, c = this.cam, m = 44, k = 9 * dt / c.z; let dx = 0, dy = 0;
    if (x < m) dx = -1; else if (x > c.w - m) dx = 1; if (y < m + 60) dy = -1; else if (y > c.h - m - 70) dy = 1;
    if (dx || dy) { c.x += dx * k; c.y += dy * k; this.h.drag(...c.toWorld(x, y), x, y); }
  }
}
