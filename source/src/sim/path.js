// Grid search used by the belt router and by trucks.
import { DX, DY, takes, BELTY, UNDER_RANGE, hasOut } from './region.js';
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() {
    const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return r;
  }
  get size() { return this.k.length; }
}
export const freeTile = (R, x, y) => R.ownsTile(x, y) && !R.at(x, y) && R.world.tileAt(x, y) === 0 && !R.world.isWater(x, y);

// Finds a belt route between two entities. Returns { tiles:[{x,y,r,under?}], side } or { why }.
export function routeBelt(R, src, dst, allowUnder) {
  if (!src || !dst) return { why: 'Pick a source and a destination' };
  if (src === dst) return { why: 'Source and destination are the same' };
  if (R.dirty) R.relink(); // the search relies on current connections
  // Tiles along the output or waste side of a machine would collect its goods, so routes keep off them where they can.
  const spill = (x, y) => { let c = 0; for (let d = 0; d < 4; d++) { const e = R.at(x - DX[d], y - DY[d]); if (!e || BELTY[e.d.role] || e === dst) continue; if (e === src) { if (!(src.outs?.length && d === src.r)) c += 3; } else if (hasOut(e) && (d === e.r || (e.d.role === 'maker' && d === ((e.r + 1) & 3)))) c += 8; } return c; };
  const starts = [];
  if (BELTY[src.d.role]) {
    if (src.d.role === 'under' && !src.io) return { why: 'Start from the underground exit instead' };
    const dirs = src.out3 ? [src.r, (src.r + 3) & 3, (src.r + 1) & 3].filter((_, i) => !src.out3[i]) : src.nx ? [] : src.d.role === 'belt' ? [src.r, (src.r + 1) & 3, (src.r + 3) & 3] : [src.r];
    if (!dirs.length) return { why: 'That belt already leads somewhere' };
    dirs.forEach((d, i) => starts.push([src.x + DX[d], src.y + DY[d], d, i * .1]));
  } else {
    if (!hasOut(src)) return { why: src.d.name + ' has no output' };
    const used = src.outs && src.outs.length > 0, s = src.d.size;
    for (let d = 0; d < 4; d++) {
      if (used && d !== src.r) continue;
      for (let k = 0; k < s; k++) starts.push([d === 0 ? src.x + s : d === 2 ? src.x - 1 : src.x + k, d === 1 ? src.y + s : d === 3 ? src.y - 1 : src.y + k, d, d === src.r ? 0 : .5]);
    }
  }
  const dr = dst.d.role;
  if (dr === 'drill' || dr === 'pole' || dr === 'battery' || dr === 'trafo' || (dr === 'gen' && !dst.d.fuel)) return { why: dst.d.name + ' does not accept items' };
  if (starts.some(([x, y, d]) => R.at(x, y) === dst && takes(dst, d))) {
    const s = starts.find(([x, y, d]) => R.at(x, y) === dst && takes(dst, d));
    return { tiles: [], side: s[2], direct: true };
  }
  const tx = dst.x + dst.d.size / 2, ty = dst.y + dst.d.size / 2, M = 26;
  const x0 = Math.min(src.x, dst.x) - M, y0 = Math.min(src.y, dst.y) - M, W = Math.abs(src.x - dst.x) + 2 * M + 4, H = Math.abs(src.y - dst.y) + 2 * M + 4;
  if (W * H > 90000) return { why: 'Too far apart for a belt. Use vehicles' };
  const g = new Float32Array(W * H * 4).fill(1e9), from = new Int32Array(W * H * 4).fill(-1), heap = new Heap();
  const id = (x, y, d) => ((y - y0) * W + (x - x0)) * 4 + d, h = (x, y) => Math.max(0, Math.abs(x + .5 - tx) + Math.abs(y + .5 - ty) - dst.d.size);
  const open = (n, c, x, y, p) => { if (c < g[n] - 1e-5) { g[n] = c; from[n] = p; heap.push(c + h(x, y), n); } };
  let blocked = 0;
  for (const [x, y, d, c] of starts) if (freeTile(R, x, y)) open(id(x, y, d), 1 + c, x, y, -1); else blocked++;
  if (blocked === starts.length) return { why: 'The output side of the source is blocked' };
  let steps = 0;
  while (heap.size && steps++ < 60000) {
    const n = heap.pop(), d = n & 3, t = n >> 2, x = t % W + x0, y = Math.floor(t / W) + y0, c = g[n];
    for (const nd of [d, (d + 1) & 3, (d + 3) & 3]) { // does an exit in direction nd reach the destination?
      const e = R.at(x + DX[nd], y + DY[nd]);
      if (e === dst && takes(dst, nd) && !(BELTY[dr] && dr !== 'belt' && dr !== 'merge' && nd !== dst.r)) {
        const tiles = []; let k = n, out = nd;
        while (k >= 0) {
          const kd = k & 3, q = k >> 2, kx = q % W + x0, ky = Math.floor(q / W) + y0, p = from[k];
          if (p >= 0) {
            const pq = p >> 2, px = pq % W + x0, py = Math.floor(pq / W) + y0, dist = Math.abs(px - kx) + Math.abs(py - ky);
            if (dist > 1) { tiles.push({ x: kx, y: ky, r: kd, exit: true }); tiles.push({ x: px, y: py, r: kd, entry: true, dist }); k = from[p]; out = p & 3; if (k < 0) break; continue; }
          }
          tiles.push({ x: kx, y: ky, r: out }); out = kd; k = p;
        }
        tiles.reverse();
        return { tiles, side: startDir(tiles, starts) };
      }
    }
    for (let a = 0; a < 3; a++) {
      const nd = a === 0 ? d : a === 1 ? (d + 1) & 3 : (d + 3) & 3, nx = x + DX[nd], ny = y + DY[nd];
      if (nx < x0 || ny < y0 || nx >= x0 + W || ny >= y0 + H) continue;
      if (freeTile(R, nx, ny)) open(id(nx, ny, nd), c + 1 + spill(nx, ny) + (a ? .35 : 0) + (R.world.depAt(nx, ny) ? .6 : 0), nx, ny, n);
      else if (allowUnder && a === 0 && from[n] !== -2) { // straight hop underground; this tile becomes the entry
        const p = from[n];
        if (p >= 0) { const pq = p >> 2, dist = Math.abs(pq % W + x0 - x) + Math.abs(Math.floor(pq / W) + y0 - y); if (dist > 1) continue; }
        for (let k = 2; k <= UNDER_RANGE; k++) {
          const ex = x + DX[d] * k, ey = y + DY[d] * k;
          if (ex < x0 || ey < y0 || ex >= x0 + W || ey >= y0 + H) break;
          const mid = R.at(ex, ey);
          if (mid && mid.d.role === 'under' && mid.r === d) break;
          if (freeTile(R, ex, ey)) { open(id(ex, ey, d), c + k + 4, ex, ey, n); break; }
        }
      }
    }
  }
  return { why: allowUnder ? 'No free route between them' : 'No free route. Underground conveyors could pass the obstacle' };
}
const startDir = (tiles, starts) => { const t = tiles[0], s = starts.find(q => q[0] === t.x && q[1] === t.y); return s ? s[2] : 0; };

// Ground route for trucks: avoids buildings and water, may cross belts slowly.
export function routeRoad(R, a, b) {
  const M = 30, x0 = Math.min(a.x, b.x) - M, y0 = Math.min(a.y, b.y) - M, W = Math.abs(a.x - b.x) + 2 * M + 4, H = Math.abs(a.y - b.y) + 2 * M + 4;
  if (W * H > 400000) return null;
  const g = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), heap = new Heap();
  const pass = (x, y) => { if (R.world.tileAt(x, y) !== 0 || R.world.isWater(x, y)) return 0; const e = R.at(x, y); return !e ? 1 : e.d.role === 'belt' || e.d.role === 'under' ? 2.5 : 0; };
  const near = (e, x, y) => x >= e.x - 1 && y >= e.y - 1 && x <= e.x + e.d.size && y <= e.y + e.d.size && (x >= e.x && x < e.x + e.d.size || y >= e.y && y < e.y + e.d.size);
  const s = a.d.size;
  for (let k = 0; k < s; k++) for (const [x, y] of [[a.x + k, a.y + s], [a.x + s, a.y + k], [a.x - 1, a.y + k], [a.x + k, a.y - 1]]) if (pass(x, y)) { const n = (y - y0) * W + x - x0; g[n] = 1; heap.push(1, n); }
  while (heap.size) {
    const n = heap.pop(), x = n % W + x0, y = Math.floor(n / W) + y0;
    if (near(b, x, y)) { const p = []; let k = n; while (k >= 0) { p.push([k % W + x0 + .5, Math.floor(k / W) + y0 + .5]); k = from[k]; } p.reverse(); return p; }
    for (let d = 0; d < 4; d++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < x0 || ny < y0 || nx >= x0 + W || ny >= y0 + H) continue;
      const c = pass(nx, ny); if (!c) continue;
      const m = (ny - y0) * W + nx - x0, q = g[n] + c;
      if (q < g[m]) { g[m] = q; from[m] = n; heap.push(q + Math.abs(nx - b.x) + Math.abs(ny - b.y), m); }
    }
  }
  return null;
}
