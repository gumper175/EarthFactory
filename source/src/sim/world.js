// Seeded, chunked terrain. Chunks are generated on demand and never saved; only mined amounts are.
import { hash2, hashStr, rng } from '../core/rng.js';
import { ITEM } from '../data/items.js';
import { REGIONS, BASE_AMOUNT } from '../data/regions.js';
export const CH = 16;                 // tiles per chunk side
export const LIMIT = 255;             // furthest chunk from the origin (4,080 tiles each way)
export const T_GROUND = 0, T_ROCK = 1;
const key = (cx, cy) => (cx + 512) * 1024 + (cy + 512);
const MIN_RING = { crude_oil: 1, natural_gas: 1 };

export class World {
  constructor(seed, region, hard) {
    this.seed = hashStr(String(seed) + '/' + REGIONS[region].id);
    this.region = region; this.def = REGIONS[region]; this.hard = hard;
    this.chunks = new Map();
  }
  chunk(cx, cy) {
    const k = key(cx, cy);
    let c = this.chunks.get(k);
    if (!c) {
      c = this.generate(cx, cy);
      this.chunks.set(k, c);
      if (this.chunks.size > 1200) { // drop the oldest untouched chunks; they regenerate identically
        let n = 300;
        for (const [q, v] of this.chunks) { if (!v.keep && q !== k) { this.chunks.delete(q); if (!--n) break; } }
      }
    }
    return c;
  }
  generate(cx, cy) {
    const r = rng(hash2(this.seed, cx, cy)), tile = new Uint8Array(CH * CH), dmap = new Int8Array(CH * CH).fill(-1);
    const deps = [], ring = Math.max(Math.abs(cx), Math.abs(cy));
    const put = (type, x, y, rad, rich) => {
      const tiles = [];
      for (let ty = Math.max(1, Math.floor(y - rad - 1)); ty <= Math.min(CH - 2, y + rad + 1); ty++) for (let tx = Math.max(1, Math.floor(x - rad - 1)); tx <= Math.min(CH - 2, x + rad + 1); tx++) {
        const d = Math.hypot(tx + .5 - x, ty + .5 - y), wob = (hash2(this.seed ^ 77, cx * CH + tx, cy * CH + ty) % 100) / 100;
        if (d < rad - .2 + wob * .7 && dmap[ty * CH + tx] < 0) tiles.push(ty * CH + tx);
      }
      if (tiles.length < 3) return;
      const i = deps.length;
      for (const t of tiles) dmap[t] = i;
      const size = tiles.length / 10, dist = 1 + ring * .18;
      const total = Math.round(BASE_AMOUNT[type] * rich * dist * (.6 + size * .4) * (.85 + r() * .3) * (this.hard && type !== 'water' ? .5 : 1) / 10) * 10;
      deps.push({ id: `${cx},${cy},${i}`, item: ITEM[type].n, type, total, tiles, cx, cy, x: cx * CH + x, y: cy * CH + y });
    };
    const def = this.def;
    if (cx === 0 && cy === 0) { // hand-tuned opening: two deposits either side of the utility mast
      const [a, b] = this.region === 0 ? ['copper_ore', 'iron_ore'] : [def.near[0], def.near[1]];
      const j = () => r() * 1 - .5;
      put(a, 4 + j(), 3.6 + j(), 2.3, 1.1); put(b, 12 + j(), 3.6 + j(), 2.3, 1.1);
    } else {
      const slot = ring === 1 ? this.nearSlot(cx, cy) : null;
      const pick = () => {
        const list = def.dep.filter(d => ring >= (MIN_RING[d[0]] || 0)), sum = list.reduce((t, d) => t + d[1], 0);
        let v = r() * sum;
        for (const d of list) { v -= d[1]; if (v <= 0) return d; }
        return list[0];
      };
      const rich = t => (def.dep.find(d => d[0] === t) || [0, 0, 1])[2];
      if (slot) put(slot, 5 + r() * 6, 5 + r() * 6, slot === 'water' ? 3.4 : 2.4, rich(slot));
      else if (r() < def.water) put('water', 5 + r() * 6, 5 + r() * 6, 2.6 + r() * 2.6, 1);
      else if (r() < .62) { const d = pick(); put(d[0], 4 + r() * 8, 4 + r() * 8, 2 + r() * 1.5, d[2]); }
      if (!slot && r() < .22) { const d = pick(); put(d[0], 3 + r() * 10, 3 + r() * 10, 1.6 + r() * .9, d[2]); }
      const rocks = r() < .5 ? 1 + Math.floor(r() * 3) : 0;
      for (let i = 0; i < rocks; i++) { const t = Math.floor(r() * CH * CH); if (dmap[t] < 0) tile[t] = T_ROCK; }
    }
    return { cx, cy, tile, dmap, deps, keep: false };
  }
  // The eight chunks around the start get the region's guaranteed deposits in seeded order.
  nearSlot(cx, cy) {
    if (!this.near) {
      const l = [...this.def.near, null], r = rng(this.seed ^ 0x5bd1e995);
      while (l.length < 8) l.push(null);
      for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      this.near = l;
    }
    const i = (cy + 1) * 3 + (cx + 1);
    return this.near[i > 4 ? i - 1 : i];
  }
  depAt(x, y) {
    const cx = x >> 4, cy = y >> 4, c = this.chunk(cx, cy), i = c.dmap[(y & 15) * CH + (x & 15)];
    return i < 0 ? null : c.deps[i];
  }
  depById(id) { const [cx, cy, i] = id.split(',').map(Number); return this.chunk(cx, cy).deps[i]; }
  tileAt(x, y) { return this.chunk(x >> 4, y >> 4).tile[(y & 15) * CH + (x & 15)]; }
  isWater(x, y) { const d = this.depAt(x, y); return !!d && d.type === 'water'; }
}
export const chunkKey = key;
