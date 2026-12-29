// Tiny pixel-art toolkit: an RGBA canvas plus shaded industrial primitives. Everything is drawn at 1:1 art pixels.
import { deflateSync } from 'node:zlib';
const hex = s => { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, 255]; };
const R = (...a) => a.map(hex);
// Material ramps: 0 outline, 1 deep shadow ... 6 highlight
export const M = {
  steel: R('#0f111b', '#262a3b', '#3b4157', '#566076', '#76809a', '#9ea8bd', '#d0d7e2'),
  dark: R('#0b0d15', '#171a27', '#222638', '#30354a', '#424961', '#5a627d', '#818aa5'),
  gold: R('#1c1108', '#6a390b', '#a8610e', '#e0921a', '#ffbd32', '#ffdb6e', '#fff3b8'),
  copper: R('#1d0c09', '#5c2314', '#97401e', '#c95a2b', '#e87439', '#ffa468', '#ffd0a6'),
  teal: R('#07151a', '#11343a', '#1c5357', '#2a7775', '#3f9f96', '#70ccba', '#b4f0dc'),
  red: R('#1a080c', '#4f1420', '#87232c', '#c13a3a', '#ff5252', '#ff8b7a', '#ffc7b8'),
  blue: R('#081222', '#13305a', '#1d4f8c', '#2f7cc4', '#55c9ff', '#93e1ff', '#d8f6ff'),
  green: R('#07170f', '#12402a', '#1d6a3d', '#2f9d55', '#65f58a', '#a5ffb8', '#dcffe2'),
  purple: R('#130a22', '#33195a', '#54298c', '#7d41c2', '#ab6bff', '#cda2ff', '#ecdcff'),
  white: R('#14161f', '#4b5166', '#7c859c', '#aab3c6', '#d5dbe6', '#eef1f6', '#ffffff'),
  brown: R('#170d08', '#3f2413', '#66401f', '#8d5c2e', '#b57d43', '#d8a566', '#f2cf98'),
  hot: R('#2a0a04', '#8a2106', '#d8480a', '#ff7a18', '#ffb02e', '#ffe071', '#fffbe0'),
  stone: R('#12131a', '#33353f', '#4d505d', '#6d717f', '#8e93a1', '#b1b6c2', '#d6dae2'),
  sand: R('#1d150b', '#6b4e27', '#9a7539', '#c69c52', '#e6c176', '#f7dc9e', '#fff2cf'),
  coal: R('#050609', '#12141b', '#1e212b', '#2d313e', '#434857', '#616878', '#8d94a5'),
  iron: R('#10131c', '#2c3448', '#46526b', '#66748f', '#8b9ab4', '#b6c2d6', '#e4ebf5'),
  lime: R('#17150f', '#4f4a3a', '#7a735c', '#a39a7e', '#c9c1a3', '#e4dec5', '#fbf8ea'),
  bauxite: R('#1a0d0a', '#582a1c', '#8a4327', '#b8623a', '#d98a5b', '#f0b288', '#ffdcc2'),
  nickel: R('#13150e', '#3d4430', '#5f6a48', '#879365', '#b0bb88', '#d3dbb2', '#f2f6dd'),
  zinc: R('#0f151b', '#33485a', '#4c6a82', '#6c90ab', '#93b6cc', '#bfd8e6', '#ecf7fc'),
  silver: R('#14161d', '#4c5263', '#7a8296', '#a7b0c2', '#cfd6e2', '#eef2f8', '#ffffff'),
  lithium: R('#1a0d18', '#5c2b52', '#8e477f', '#c16cab', '#e79bd0', '#f8c8e8', '#fff0fa'),
  titanium: R('#0c0f1e', '#262f5c', '#3b4a8a', '#5a6cb8', '#8597dc', '#b6c3f3', '#e6ecff'),
  uranium: R('#0b160b', '#1e4a1c', '#33782a', '#52ad38', '#86e04c', '#bdf784', '#efffd2'),
  rare: R('#160b1c', '#4a1f5e', '#743394', '#a14fc7', '#cc7fea', '#e6b2fa', '#faeaff'),
  oil: R('#050407', '#100d14', '#1a1622', '#282233', '#40374f', '#6b5f80', '#a79bbd'),
  gas: R('#0a1712', '#1d4a3a', '#2f7560', '#4aa488', '#77d1b1', '#aeeed4', '#e4fff4'),
  water: R('#081226', '#143a6b', '#1c5590', '#2a78bd', '#4ba6e2', '#8fd6fa', '#e2f7ff'),
  alu: R('#12151c', '#454d60', '#6c778e', '#95a2b8', '#bfcbdc', '#dfe8f2', '#ffffff'),
  glass: R('#0b1a20', '#2b5e6b', '#46909e', '#72bfca', '#a6e3e8', '#d1f6f7', '#ffffff'),
  silicon: R('#0f1020', '#2d3160', '#474d8f', '#6a71bb', '#969de0', '#c4c9f7', '#f0f1ff'),
  plastic: R('#1a1210', '#6a3f34', '#a1604c', '#d38a6c', '#f1b592', '#fcd9c0', '#fff4ea'),
  pcb: R('#06140c', '#0f3a20', '#195c31', '#268545', '#3fb863', '#7fe39a', '#d2ffdc'),
  waste: R('#12100a', '#3f3a1a', '#645d28', '#8f8637', '#bdb14b', '#ddd37f', '#f6f0c2'),
  dirt: R('#1a0f0c', '#33201a', '#452b22', '#57372b', '#6c4636', '#855b47', '#a57a62'),
  rust: R('#170b0a', '#44211c', '#6b3429', '#914a37', '#b6664b', '#d58c6b', '#efbd9c'),
};
export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); this.lights = []; this.smoke = []; this.sparks = []; }
  set(x, y, c, a) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return;
    const i = (y * this.w + x) * 4, D = this.d, al = a === undefined ? c[3] : a;
    if (al >= 255 || D[i + 3] === 0) { D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = al; return; }
    const k = al / 255; for (let j = 0; j < 3; j++) D[i + j] = Math.round(D[i + j] * (1 - k) + c[j] * k); D[i + 3] = Math.max(D[i + 3], al);
  }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]; const i = (y * this.w + x) * 4; return this.d.slice(i, i + 4); }
  clr(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.d.fill(0, (j * this.w + i) * 4, (j * this.w + i) * 4 + 4); }
  rect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  hl(x, y, w, c, a) { this.rect(x, y, w, 1, c, a); }
  vl(x, y, h, c, a) { this.rect(x, y, 1, h, c, a); }
  frame(x, y, w, h, c) { this.hl(x, y, w, c); this.hl(x, y + h - 1, w, c); this.vl(x, y, h, c); this.vl(x + w - 1, y, h, c); }
  line(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (let k = 0; k < 999; k++) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } } }
  disc(cx, cy, r, c, ry = r) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (((x + .5 - cx) / r) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) this.set(x, y, c); }
  poly(pts, c) { let y0 = Math.floor(Math.min(...pts.map(p => p[1]))), y1 = Math.ceil(Math.max(...pts.map(p => p[1]))); for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], Y = y + .5; if ((a[1] <= Y) !== (b[1] <= Y)) xs.push(a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, c); } }
  draw(o, x, y) { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const k = (j * o.w + i) * 4; if (o.d[k + 3]) this.set(x + i, y + j, [o.d[k], o.d[k + 1], o.d[k + 2], o.d[k + 3]]); } return this; }
  copy(o, x, y) { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const k = (j * o.w + i) * 4, X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d.set(o.d.subarray(k, k + 4), (Y * this.w + X) * 4); } }
  crop(x, y, w, h) { const o = new Pix(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = this.get(x + i, y + j); o.d.set(c, (j * w + i) * 4); } return o; }
  flip() { const o = new Pix(this.w, this.h); for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) o.d.set(this.get(this.w - 1 - i, j), (j * this.w + i) * 4); return o; }
  rot() { const o = new Pix(this.h, this.w); for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) o.d.set(this.get(i, j), (i * o.w + (this.h - 1 - j)) * 4); return o; } // clockwise
  up(k) { const o = new Pix(this.w * k, this.h * k); for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) o.d.set(this.get(i / k | 0, j / k | 0), (j * o.w + i) * 4); return o; }
  outline(c = M.dark[0]) { const s = this.d.slice(), op = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && s[(y * this.w + x) * 4 + 3] > 140; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) { const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; } return this; }
  light(x, y, r, c = 'warm') { this.lights.push([x, y, r, c]); }

  // ---- shaded shapes ------------------------------------------------------------------------------
  // Block seen from the front and slightly above: `top` rows of lit top face, then h rows of front face.
  block(x, y, w, h, top, m, o = {}) {
    this.rect(x - 1, y - 1, w + 2, h + top + 2, m[0]);
    if (top) { this.rect(x, y, w, top, m[o.t ?? 5]); this.hl(x, y, w, m[6]); if (top > 3) this.hl(x, y + top - 1, w, m[4]); }
    const Y = y + top; this.rect(x, Y, w, h, m[o.f ?? 3]);
    this.hl(x, Y, w, m[4]); this.vl(x, Y, h, m[4]); this.vl(x + w - 1, Y, h, m[2]); this.hl(x, Y + h - 1, w, m[1]); if (h > 6) this.hl(x + 1, Y + h - 2, w - 2, m[2]);
    if (o.seams) for (let i = 1; i < o.seams; i++) { const sx = x + Math.round(w * i / o.seams); this.vl(sx, Y + 1, h - 2, m[2]); this.vl(sx + 1, Y + 1, h - 2, m[4]); }
    if (o.rows) for (let i = 1; i < o.rows; i++) { const sy = Y + Math.round(h * i / o.rows); this.hl(x + 1, sy, w - 2, m[2]); this.hl(x + 1, sy + 1, w - 2, m[4]); }
    if (o.rivets) for (const [a, b] of [[2, 2], [w - 3, 2], [2, h - 4], [w - 3, h - 4]]) this.rivet(x + a, Y + b, m);
    if (o.cut) for (const [a, b] of [[0, 0], [w - 1, 0]]) this.clr(x + a, y + b, 1, 1);
    return this;
  }
  rivet(x, y, m = M.steel) { this.set(x, y, m[6]); this.set(x, y + 1, m[1]); }
  plate(x, y, w, h, m, up = true) { this.rect(x, y, w, h, m[up ? 3 : 2]); this.hl(x, y, w, m[up ? 5 : 1]); this.vl(x, y, h, m[up ? 4 : 1]); this.hl(x, y + h - 1, w, m[up ? 1 : 4]); this.vl(x + w - 1, y, h, m[up ? 2 : 3]); }
  inset(x, y, w, h, c = M.dark[0], m = M.steel) { this.rect(x, y, w, h, c); this.frame(x - 1, y - 1, w + 2, h + 2, m[1]); this.hl(x - 1, y + h, w + 2, m[5]); }
  // Vertical cylinder with an elliptical cap
  cyl(x, y, w, h, m, o = {}) {
    const cap = o.cap ?? Math.max(2, Math.round(w / 5)), prof = i => { const u = (i + .5) / w; return u < .1 ? 2 : u < .22 ? 4 : u < .38 ? 5 : u < .6 ? 4 : u < .82 ? 3 : u < .93 ? 2 : 1; };
    for (let i = -1; i <= w; i++) { const u = (i + .5) / w * 2 - 1, k = Math.abs(u) >= 1 ? 0 : Math.round(Math.sqrt(1 - u * u) * cap); this.vl(x + i, y + cap - k - 1, h - cap + 2 * k - 0 + 1, m[0]); }
    for (let i = 0; i < w; i++) { const u = (i + .5) / w * 2 - 1, k = Math.round(Math.sqrt(1 - u * u) * cap); this.vl(x + i, y + cap, h - 2 * cap + k, m[prof(i)]); for (let j = -k; j < k; j++) this.set(x + i, y + cap + j, o.hole ? (j < k - 1 && Math.abs(u) < .72 ? m[0] : m[5]) : m[j < 0 ? 6 : 5]); }
    if (o.bands) for (const b of o.bands) for (let i = 0; i < w; i++) { const u = (i + .5) / w * 2 - 1, k = Math.round(Math.sqrt(1 - u * u) * cap), bm = o.bm || M.dark; this.set(x + i, y + b + k, bm[prof(i)]); this.set(x + i, y + b + k + 1, bm[Math.max(1, prof(i) - 1)]); }
    return this;
  }
  // Horizontal cylinder
  tube(x, y, w, h, m, o = {}) {
    this.rect(x - 1, y - 1, w + 2, h + 2, m[0]);
    for (let j = 0; j < h; j++) { const u = (j + .5) / h, k = u < .15 ? 4 : u < .35 ? 6 : u < .5 ? 5 : u < .7 ? 4 : u < .86 ? 3 : 2; this.hl(x, y + j, w, m[k]); }
    if (o.bands) for (const b of o.bands) for (let j = -1; j <= h; j++) { const u = (j + .5) / h; this.rect(x + b, y + j, 2, 1, (o.bm || M.dark)[u < .4 ? 5 : u < .7 ? 3 : 2]); }
    for (const [a, b] of [[-1, -1], [w, -1], [-1, h], [w, h]]) this.clr(x + a, y + b, 1, 1);
    return this;
  }
  pipe(pts, m, t = 3) { // orthogonal pipe with flanges at the joints
    const seg = (a, b, f) => { const [x0, y0] = a, [x1, y1] = b; if (x0 === x1) f(x0, Math.min(y0, y1), t, Math.abs(y1 - y0) + t, 1); else f(Math.min(x0, x1), y0, Math.abs(x1 - x0) + t, t, 0); };
    for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], (x, y, w, h) => this.rect(x - 1, y - 1, w + 2, h + 2, m[0]));
    for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i], (x, y, w, h, v) => { for (let k = 0; k < t; k++) { const c = m[k === 0 ? 5 : k === t - 1 ? 2 : 4]; if (v) this.vl(x + k, y + (k ? 0 : 0), h, c); else this.hl(x, y + k, w, c); } });
    for (const [x, y] of pts.slice(1, -1)) { this.rect(x - 1, y - 1, t + 2, t + 2, m[0]); this.rect(x - 1 + 1, y, t, t, m[4]); this.hl(x, y, t, m[6]); this.hl(x, y + t - 1, t, m[2]); }
    return this;
  }
  hazard(x, y, w, h, o = 0, a = M.gold[4], b = M.dark[1]) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ((i - j + o + 800) >> 2) % 2 ? b : a); }
  vent(x, y, w, h, m = M.steel, v) { this.rect(x - 1, y - 1, w + 2, h + 2, m[1]); for (let j = 0; j < h; j++) this.hl(x, y + j, w, j % 2 ? m[3] : m[0]); if (v) this.hl(x, y, w, m[2]); }
  window(x, y, w, h, on = true, m = M.hot) { this.rect(x - 1, y - 1, w + 2, h + 2, M.dark[0]); this.rect(x, y, w, h, on ? m[4] : M.dark[2]); if (on) { this.hl(x, y, w, m[5]); this.vl(x, y, h, m[5]); if (w > 5) this.vl(x + (w >> 1), y, h, m[2]); if (h > 5) this.hl(x, y + (h >> 1), w, m[2]); } else this.hl(x, y, w, M.dark[4]); }
  glass(x, y, w, h, m = M.blue) { this.rect(x - 1, y - 1, w + 2, h + 2, m[0]); this.rect(x, y, w, h, m[2]); this.rect(x, y, w, h >> 1, m[3]); for (let i = 0; i < Math.min(w, h); i++) if (i + 2 < w) { this.set(x + w - 3 - i, y + i, m[5]); if (w > 6) this.set(x + w - 2 - i, y + i, m[4]); } }
  lamp(x, y, on, m = M.hot, r = 14, c = 'warm') { this.rect(x - 1, y - 1, 5, 6, M.dark[0]); this.rect(x, y, 3, 3, on ? m[5] : m[1]); if (on) this.set(x + 1, y, m[6]); this.hl(x, y + 3, 3, M.steel[4]); if (on) this.light(x + 1.5, y + 1.5, r, c); }
  beacon(x, y, h, on, m = M.hot, c = 'warm') { this.rect(x, y + 5, 3, h - 5, M.dark[0]); this.vl(x + 1, y + 5, h - 5, M.steel[5]); this.rect(x - 1, y, 5, 6, M.dark[0]); this.rect(x, y + 1, 3, 4, on ? m[4] : m[1]); if (on) { this.vl(x, y + 1, 3, m[6]); this.light(x + 1.5, y + 2.5, 16, c); } }
  gear(cx, cy, r, a, m, o = {}) {
    const n = o.n || 8, R1 = r, R0 = r - (o.d || Math.max(1.6, r * .26));
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy), t = ((Math.atan2(dy, dx) / (2 * Math.PI) * n + a * n / (2 * Math.PI)) % 1 + 1) % 1, rad = t < .5 ? R1 : R0;
      if (d <= rad) { const e = d > rad - 1.1, k = (dx + dy) / r; this.set(x, y, e ? m[k < 0 ? 5 : 2] : d < (o.hole || r * .3) ? m[0] : d < (o.hole || r * .3) + 1 ? m[2] : m[k < -.35 ? 5 : k < .45 ? 4 : 3]); } else if (d <= rad + 1) { if (this.get(x, y)[3] === 0 || o.ol !== false) this.set(x, y, m[0]); }
    }
  }
  fan(cx, cy, r, a, m = M.steel) { this.disc(cx, cy, r + 1, M.dark[0]); this.disc(cx, cy, r, M.dark[2]); for (let k = 0; k < 4; k++) { const t = a + k * Math.PI / 2; for (let q = 1; q < r; q += .5) for (const w of [0, .28, .5]) this.set(cx + Math.cos(t + w) * q, cy + Math.sin(t + w) * q, m[w ? 4 : 6]); } this.rect(cx - 1, cy - 1, 2, 2, m[5]); }
  screen(x, y, w, h, on, m = M.green, seed = 1, f = 0) { this.rect(x - 1, y - 1, w + 2, h + 2, M.dark[0]); this.rect(x, y, w, h, on ? m[1] : M.dark[1]); if (on) for (let i = 0; i < w; i++) { const v = Math.floor((Math.sin((i + f * 2) * 1.3 + seed) + Math.sin(i * .7 + seed * 2 + f)) * h / 5 + h / 2); this.set(x + i, y + Math.max(0, Math.min(h - 1, v)), m[4]); } }
  flame(x, y, w, h, f) { // furnace mouth filled with fire, frame f
    this.rect(x, y, w, h, M.hot[1]);
    for (let i = 0; i < w; i++) { const c = Math.sin(i * 1.7 + f * 2.1) + Math.sin(i * .9 - f * 1.4 + 2), k = h * (.52 + .2 * c); for (let j = 0; j < k; j++) { const u = j / k; this.set(x + i, y + h - 1 - j, M.hot[u < .28 ? 6 : u < .5 ? 5 : u < .74 ? 4 : u < .9 ? 3 : 2]); } }
    for (let k = 0; k < Math.max(2, w >> 2); k++) this.set(x + (k * 7 + f * 5 + 3) % w, y + (k * 5 + (4 - f) * 3) % Math.max(1, h >> 1), M.hot[5]);
  }
  crate(x, y, s, m = M.brown) { this.rect(x - 1, y - 1, s + 2, s + 2, m[0]); this.rect(x, y, s, s, m[3]); this.hl(x, y, s, m[5]); this.hl(x, y + 1, s, m[4]); this.frame(x, y + 2, s, s - 2, m[4]); this.hl(x, y + s - 1, s, m[2]); this.line(x + 1, y + 3, x + s - 2, y + s - 2, m[2]); this.line(x + s - 2, y + 3, x + 1, y + s - 2, m[2]); }
  rocks(x, y, w, h, m, seed = 1, n = 10) { let s = seed * 7919; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a = x + r() * w, b = y + (i / n) * h, q = 2.5 + r() * 3.5; chunk(this, a, b, q, m, s); } }
  text(s, x, y, c) { for (const ch of s) { const g = TINY[ch]; if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') this.set(x + i, y + j, c); x += 4; } }
  png() { return png(this.w, this.h, this.d); }
}
const TINY = { K: '101101110101101', S: '011100010001110', H: '101101111101101', I: '111010010010111', P: '110101110100100', N: '101111111111101', G: '011100101101011', A: '010101111101101', B: '110101110101110', $: '011110011111010', '-': '000000111000000', L: '100100100100111', E: '111100110100111', R: '110101110101101', C: '011100100100011', O: '010101101101010', W: '101101111111101', U: '101101101101111', T: '111010010010010', M: '101111111101101', X: '101101010101101', Y: '101101010010010', D: '110101101101110', 1: '010110010010111' };
// Faceted rock: triangles from an off-centre peak to an irregular hexagon, shaded by the direction each facet faces
export function chunk(p, cx, cy, r, m, seed = 1) {
  const n = 5 + seed % 3, pts = [], h = k => (Math.imul(seed + k * 37, 2654435761) >>> 24) / 255;
  for (let i = 0; i < n; i++) { const a = (i + h(i) * .55) / n * Math.PI * 2 + (seed % 9) * .7, k = r * (.82 + h(i + 9) * .32); pts.push([cx + Math.cos(a) * k, cy + Math.sin(a) * k * .92]); }
  p.poly(pts.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) / d * 1.5, y + (y - cy) / d * 1.5]; }), m[0]);
  const px = cx - r * (.12 + h(3) * .2), py = cy - r * (.15 + h(5) * .22), order = pts.map((q, i) => i);
  for (const i of order) {
    const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2 - px, my = (a[1] + b[1]) / 2 - py, d = Math.hypot(mx, my) || 1, l = (-mx * .55 - my * .83) / d;
    p.poly([[px, py], a, b], m[l > .62 ? 5 : l > .1 ? 4 : l > -.45 ? 3 : 2]);
  }
  for (const q of pts) { const l = (-(q[0] - px) * .55 - (q[1] - py) * .83) / r; if (l > .3 && r > 3) p.line(px, py, px + (q[0] - px) * .8, py + (q[1] - py) * .8, m[6]); else if (l < -.4 && r > 4) p.line(px, py, px + (q[0] - px) * .75, py + (q[1] - py) * .75, m[1]); }
  p.set(px, py, m[6]);
}
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function png(w, h, d) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ck = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length); o.write(t, 4); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ck('IHDR', ih), ck('IDAT', deflateSync(raw, { level: 9 })), ck('IEND', Buffer.alloc(0))]);
}
