// Terrain, deposits, belts, vehicles and effects.
import { M, Pix, chunk } from './pix.mjs';
import { TIERC, junction } from './machines3.mjs';
export const SP = {}; // name -> { p, ax, ay } (ax, ay = pixels the sprite sticks out left of / above its tile)
const add = (n, p, ax = 0, ay = 0, o) => { SP[n] = { p, ax, ay, ...o }; return p; };
const rnd = s => () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
const C = s => { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255, 255]; };
// ---- floor plates ------------------------------------------------------------------------------------------
for (let v = 0; v < 6; v++) {
  const p = new Pix(32, 32), r = rnd(v * 97 + 5), b = C('#2a2e40'); p.rect(0, 0, 32, 32, b);
  for (let i = 0; i < 70; i++) { const x = r() * 32, y = r() * 32; p.hl(x, y, 1 + r() * 4, r() < .5 ? C('#2d3245') : C('#272b3b')); }
  p.hl(0, 0, 32, C('#363c52')); p.vl(0, 0, 32, C('#32374b')); p.hl(0, 31, 32, C('#1a1d2a')); p.vl(31, 0, 32, C('#1c202e'));
  for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) { p.set(x, y, C('#4a5169')); p.set(x, y + 1, C('#171a26')); }
  if (v === 1) { p.vl(15, 1, 30, C('#1f2331')); p.vl(16, 1, 30, C('#343a4f')); }
  if (v === 2) { p.hl(1, 15, 30, C('#1f2331')); p.hl(1, 16, 30, C('#343a4f')); }
  if (v === 3) { p.rect(5, 5, 22, 22, C('#161926')); p.frame(5, 5, 22, 22, C('#4a5169')); p.frame(6, 6, 20, 20, C('#12141e')); for (let y = 8; y < 24; y += 1) for (let x = 8; x < 24; x += 1) if ((x + y) % 4 === 0 || (x - y + 32) % 4 === 0) p.set(x, y, C('#3a4157')); }
  if (v === 4) { p.line(8, 12, 14, 9, C('#363c52')); p.line(18, 22, 25, 19, C('#363c52')); p.line(9, 13, 15, 10, C('#20242f')); }
  if (v === 5) { p.rect(9, 9, 14, 14, C('#262a3a')); p.frame(9, 9, 14, 14, C('#1d212d')); p.set(11, 11, C('#4a5169')); p.set(20, 11, C('#4a5169')); p.set(11, 20, C('#4a5169')); p.set(20, 20, C('#4a5169')); }
  add('floor' + v, p);
}
// ---- natural ground, one palette per region ---------------------------------------------------------------------
const G = { valley: ['#4a2c25', '#54342b', '#412620', '#6a4537', '#7d7a4a'], ridge: ['#3b3438', '#443c40', '#322c30', '#5a5054', '#7a4a3a'], basin: ['#25262b', '#2d2e34', '#1d1e22', '#3d3f47', '#4a5a3c'], coast: ['#8d7a55', '#99865f', '#7f6d4b', '#b5a377', '#5b8a55'], desert: ['#a87a43', '#b5874d', '#99703c', '#cfa365', '#d9b67c'], alpine: ['#50575f', '#5a626b', '#474d54', '#79838e', '#dfe8f0'], north: ['#9fb0c2', '#adbdcd', '#91a2b5', '#cbd8e4', '#ffffff'], complex: ['#3d4552', '#454e5c', '#363d49', '#59657a', '#6f8fa8'] };
for (const g in G) for (let v = 0; v < 4; v++) {
  const p = new Pix(32, 32), r = rnd(v * 31 + g.length * 7 + 3), c = G[g].map(C); p.rect(0, 0, 32, 32, c[0]);
  for (let i = 0; i < 46; i++) { const x = r() * 32 | 0, y = r() * 32 | 0, w = 1 + r() * 5 | 0, k = c[r() < .5 ? 1 : 2]; p.hl(x, y, w, k); if (r() < .4) p.hl(x + 1, y + 1, Math.max(1, w - 1), k); }
  if (g === 'complex') { p.hl(0, 0, 32, c[3]); p.vl(0, 0, 32, c[1]); p.hl(0, 31, 32, c[2]); if (v === 1) p.rect(13, 13, 6, 6, c[2]); } else {
    for (let i = 0; i < 4; i++) { const x = 2 + r() * 27 | 0, y = 2 + r() * 27 | 0; p.set(x, y, c[3]); p.set(x + 1, y, c[3]); p.set(x, y + 1, c[2]); p.set(x + 1, y + 1, c[2]); }
    if (v < 3) for (let i = 0; i < 3 + v; i++) { const x = 3 + r() * 26 | 0, y = 4 + r() * 25 | 0; if (g === 'desert' || g === 'north') { p.hl(x, y, 6, c[3]); p.hl(x + 2, y + 1, 5, c[2]); } else { p.set(x, y, c[4]); p.set(x + 1, y - 1, c[4]); p.set(x + 2, y, c[4]); p.set(x + 1, y, c[4]); } }
    if (g === 'alpine' && v === 2) { p.disc(12, 12, 6, c[4], 4); p.disc(20, 20, 4, c[4], 3); }
  }
  add('ground_' + g + v, p);
}
// edge kerb around owned land, one strip per side
for (let s = 0; s < 4; s++) { const p = new Pix(32, 32); const h = s & 1; if (h) { const y = s === 1 ? 27 : 0; p.rect(0, y, 32, 5, M.dark[0]); p.hazard(0, y + 1, 32, 3, 0, M.gold[3], M.dark[2]); p.hl(0, y + 1, 32, M.gold[5], 120); } else { const x = s === 0 ? 27 : 0; p.rect(x, 0, 5, 32, M.dark[0]); p.hazard(x + 1, 0, 3, 32, 0, M.gold[3], M.dark[2]); p.vl(x + 1, 0, 32, M.gold[5], 120); } add('kerb' + s, p); }
// ---- props on unowned land and boulders --------------------------------------------------------------------------
{ let p = new Pix(32, 40); chunk(p, 17, 27, 10, M.stone, 3); chunk(p, 8, 32, 5, M.stone, 5); chunk(p, 25, 33, 5, M.stone, 8); add('boulder', p.outline(), 0, 8);
  p = new Pix(32, 48); p.rect(14, 38, 4, 7, M.brown[2]); for (let k = 0; k < 4; k++) p.poly([[16, 2 + k * 8], [5 - k * .8, 17 + k * 8], [27 + k * .8, 17 + k * 8]], M.teal[k % 2 ? 2 : 1]); for (let k = 0; k < 4; k++) p.poly([[15, 4 + k * 8], [8 - k, 16 + k * 8], [14, 15 + k * 8]], M.teal[3]); add('pine', p.outline(), 0, 16);
  p = new Pix(32, 40); p.rect(13, 8, 7, 28, M.green[2]); p.vl(14, 8, 28, M.green[3]); p.rect(5, 16, 5, 9, M.green[2]); p.rect(5, 22, 9, 4, M.green[2]); p.rect(22, 12, 5, 9, M.green[2]); p.rect(19, 18, 8, 4, M.green[2]); p.vl(6, 16, 8, M.green[3]); p.vl(23, 12, 8, M.green[3]); add('cactus', p.outline(), 0, 8);
  p = new Pix(32, 32); p.disc(12, 20, 8, M.nickel[2], 6); p.disc(20, 21, 7, M.nickel[1], 5); p.disc(11, 18, 5, M.nickel[3], 3); add('bush', p.outline());
  p = new Pix(32, 40); chunk(p, 16, 26, 10, M.iron, 4); p.disc(13, 20, 7, M.white[6], 3); chunk(p, 26, 33, 4, M.iron, 9); add('snowrock', p.outline(), 0, 8);
  p = new Pix(32, 40); chunk(p, 16, 27, 9, M.coal, 6); chunk(p, 7, 33, 4, M.coal, 2); add('coalrock', p.outline(), 0, 8);
  p = new Pix(32, 40); p.block(8, 18, 16, 14, 5, M.steel, { rivets: true }); p.lamp(14, 26, true, M.blue, 14, 'blue'); add('bollard', p, 0, 8); }
// ---- ore fields ------------------------------------------------------------------------------------------------------
export const ORES = { copper_ore: 'copper', iron_ore: 'iron', coal: 'coal', stone: 'stone', sand: 'sand', limestone: 'lime', bauxite: 'bauxite', nickel_ore: 'nickel', zinc_ore: 'zinc', silver_ore: 'silver', gold_ore: 'gold', lithium_ore: 'lithium', titanium_ore: 'titanium', uranium_ore: 'uranium', rare_earth: 'rare', dry: 'dirt' };
const HOST = { gold_ore: M.stone, silver_ore: M.coal, uranium_ore: M.coal, rare_earth: M.rust, lithium_ore: M.lime, titanium_ore: M.coal };
for (const o in ORES) for (let v = 0; v < 3; v++) {
  const p = new Pix(36, 40), m = M[ORES[o]], r = rnd(v * 53 + o.length * 11 + 1), dry = o === 'dry';
  p.disc(18, 24, 17, M.dark[0], 14); for (let i = 0; i < 40; i++) p.set(2 + r() * 32, 10 + r() * 28, m[1]);
  if (o === 'sand') { for (const [x, y, w] of [[8, 14, 20], [2, 24, 18], [16, 27, 18]]) { p.disc(x + w / 2, y + 6, w / 2 + 1, m[0], 8); p.disc(x + w / 2, y + 6, w / 2, m[3], 7); p.disc(x + w / 2 - 2, y + 4, w / 3, m[4], 4); p.disc(x + w / 2 - 3, y + 3, w / 5, m[5], 2); } } else {
    const spots = [[10, 13], [25, 12], [17, 20], [6, 25], [29, 24], [14, 31], [25, 33]];
    spots.forEach(([x, y], i) => { const rr = dry ? 2 + r() * 1.6 : 5.2 + r() * 2.6; chunk(p, x + r() * 3 - 1, y + r() * 3 - 1, rr, HOST[o] && i % 2 ? HOST[o] : m, 3 + i * 5 + v * 13); });
    if (HOST[o]) for (let i = 0; i < 9; i++) { const x = 5 + r() * 26, y = 9 + r() * 25; p.rect(x, y, 2, 2, m[4]); p.set(x, y, m[6]); }
    if (!dry && r() < .8) { const x = 8 + r() * 20 | 0, y = 8 + r() * 18 | 0; p.set(x, y, m[6]); p.set(x - 1, y, m[5]); p.set(x + 1, y, m[5]); p.set(x, y - 1, m[5]); p.set(x, y + 1, m[5]); }
  }
  add('ore_' + o + v, p, 2, 6);
}
// ---- fluids: 16 px quadrants chosen from neighbours -----------------------------------------------------------------------
// shape 0 full, 1 edge above/below, 2 edge at the side, 3 outer corner, 4 inner corner; corner c: 0 NW 1 NE 2 SW 3 SE
for (const [n, m] of [['water', M.water], ['crude_oil', M.oil]]) for (let s = 0; s < 5; s++) for (let c = 0; c < 4; c++) for (let f = 0; f < 2; f++) {
  const p = new Pix(16, 16), r = rnd(s * 17 + c * 5 + 2);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const u = c & 1 ? 15 - x : x, w = c & 2 ? 15 - y : y; // distance from the outer corner
    let d = s === 0 ? 99 : s === 1 ? w - 3 : s === 2 ? u - 3 : s === 3 ? 13 - Math.hypot(15 - u, 15 - w) : Math.hypot(u, w) - 4;
    d += Math.sin((s === 2 ? y : x) * .8 + f) * .5;
    if (d < 0) { if (d > -2.2) p.set(x, y, m === M.oil ? M.dirt[1] : M.sand[d > -1 ? 2 : 3]); continue; }
    p.set(x, y, d < 1 ? m[0] : d < 2.6 ? m[5 - (m === M.oil ? 1 : 0)] : m[3 - (m === M.oil ? 1 : 0)]); if (d >= 2.6 && d < 5) p.set(x, y, m[m === M.oil ? 3 : 4]);
  }
  for (let i = 0; i < 2; i++) { const x = r() * 9 + 3 + f * 2, y = r() * 10 + 4; if (p.get(x, y)[3] && p.get(x + 4, y)[3] && s === 0) { p.hl(x, y, 5, m[4]); p.hl(x + 1, y - 1, 2, m[5]); } }
  add(`${n}_${s}${c}${f}`, p);
}
for (let v = 0; v < 3; v++) { const p = new Pix(32, 32), r = rnd(v * 9 + 4); for (let i = 0; i < 4; i++) { let x = 6 + r() * 20, y = 5 + r() * 20; for (let k = 0; k < 7; k++) { const nx = x + r() * 7 - 3.5, ny = y + r() * 5 - 1; p.line(x, y + 1, nx, ny + 1, M.gas[3]); p.line(x, y, nx, ny, M.gas[0]); x = nx; y = ny; } } p.disc(16, 16, 6, M.gas[0], 4); p.disc(16, 16, 4.6, M.gas[2], 2.8); p.disc(16, 16, 2.6, M.gas[4], 1.5); add('ore_natural_gas' + v, p); }
// ---- belts: 16 side masks (bit set = open side) x 4 tiers -----------------------------------------------------------------------
for (let t = 0; t < 4; t++) for (let m = 0; m < 16; m++) {
  const p = new Pix(32, 32), A = TIERC[t], b = C('#1c1f2c'); p.rect(0, 0, 32, 32, b);
  for (let i = 0; i < 32; i += 4) { if (m & 5 && !(m & 10)) p.vl(i, 6, 18, C('#242838')); else if (m & 10 && !(m & 5)) p.hl(6, i, 20, C('#242838')); }
  const E = m & 1, S = m & 2, W = m & 4, N = m & 8;
  const railH = (x, y, w, low) => { p.rect(x, y, w, low ? 8 : 6, M.dark[0]); p.hl(x, y + 1, w, M.steel[5]); p.hl(x, y + 2, w, M.steel[3]); p.hl(x, y + 3, w, A[3]); if (low) { p.rect(x, y + 4, w, 3, M.steel[1]); p.hl(x, y + 4, w, M.steel[2]); } };
  const railV = (x, y, h) => { p.rect(x, y, 6, h, M.dark[0]); p.vl(x + 1, y, h, M.steel[5]); p.vl(x + 2, y, h, M.steel[3]); p.vl(x + 3, y, h, A[3]); p.vl(x + 4, y, h, M.steel[2]); };
  if (!W) railV(1, N ? 0 : 1, S ? 32 : 30); if (!E) railV(25, N ? 0 : 1, S ? 32 : 30); if (!N) railH(W ? 0 : 1, 1, (W ? 0 : -1) + (E ? 32 : 31), 0); if (!S) railH(W ? 0 : 1, 24, (W ? 0 : -1) + (E ? 32 : 31), 1);
  if (N && W) { p.rect(0, 0, 6, 6, M.dark[0]); p.rect(0, 0, 5, 5, M.steel[3]); p.hl(0, 4, 5, A[3]); p.vl(4, 0, 5, A[3]); } if (N && E) { p.rect(26, 0, 6, 6, M.dark[0]); p.rect(27, 0, 5, 5, M.steel[3]); p.hl(27, 4, 5, A[3]); p.vl(27, 0, 5, A[3]); }
  if (S && W) { p.rect(0, 24, 6, 8, M.dark[0]); p.rect(0, 25, 5, 7, M.steel[3]); p.hl(0, 25, 5, A[3]); p.vl(4, 25, 7, A[3]); } if (S && E) { p.rect(26, 24, 6, 8, M.dark[0]); p.rect(27, 25, 5, 7, M.steel[3]); p.hl(27, 25, 5, A[3]); p.vl(27, 25, 7, A[3]); }
  if (!N && !W) p.rect(0, 0, 2, 2, C('#0e101a')); add(`belt${t}_${m}`, p);
}
for (let d = 0; d < 4; d++) { let g = new Pix(8, 9); for (let i = 0; i < 4; i++) for (const q of [0, 1, 2]) { g.set(1 + q + i, i, q === 2 ? M.gold[5] : M.gold[4]); g.set(1 + q + i, 8 - i, q === 2 ? M.gold[3] : M.gold[4]); } g.set(5, 4, M.gold[4]); g.set(6, 4, M.gold[4]); g.set(7, 4, M.gold[5]); for (let i = 0; i < d; i++) g = g.rot(); add('chev' + d, g); }
{ const p = new Pix(12, 5); p.rect(0, 0, 12, 5, M.dark[0]); p.rect(1, 1, 10, 3, M.hot[4]); p.hl(1, 1, 10, M.hot[6]); add('beltlamp', p); }
// underground entry (io 0) and exit (io 1); r is the travel direction
for (let t = 0; t < 4; t++) for (let r = 0; r < 4; r++) for (let io = 0; io < 2; io++) {
  const A = TIERC[t], open = io ? r : (r + 2) & 3, p = new Pix(32, 44); // the side where the belt meets daylight
  p.copy(SP[`belt${t}_${1 << open | (r & 1 ? 10 : 5)}`].p, 0, 12);
  const B = (x, y, w, h, top) => { p.block(x, y, w, h, top, M.steel, { rivets: w > 14 }); p.hazard(x + 1, y + top + 1, w - 2, 3, 0, A[4]); };
  if (r & 1) { if (open === 3) { p.rect(6, 22, 20, 8, M.dark[0]); B(2, 24, 28, 9, 9); } else { B(2, 8, 28, 10, 10); p.rect(6, 28, 20, 5, M.dark[0]); p.hl(6, 33, 20, C('#141724')); } } else if (open === 2) { p.rect(8, 18, 8, 19, M.dark[0]); B(15, 9, 15, 19, 12); } else { p.rect(16, 18, 8, 19, M.dark[0]); B(2, 9, 15, 19, 12); }
  const s = SP['chev' + r].p; p.draw(s, (open === 2 ? 22 : open === 0 ? 9 : 16) - (s.w >> 1), (open === 3 ? 28 : open === 1 ? 13 : 15) - (s.h >> 1)); add(`under${t}_${r}${io}`, p, 0, 12);
}
for (const k of ['splitter', 'merger', 'sorter']) for (let t = 0; t < 4; t++) for (let r = 0; r < 4; r++) { const p = junction(k, r, t); add(`${k}${t}_${r}`, p, 0, 12, { lights: p.lights }); }
// ---- vehicles ---------------------------------------------------------------------------------------------------------------------
{ let p = new Pix(34, 24); p.block(2, 3, 20, 10, 5, M.white, { seams: 3 }); p.rect(2, 12, 20, 2, M.red[4]); p.block(23, 7, 9, 8, 3, M.gold); p.glass(26, 10, 5, 4); for (const x of [7, 15, 27]) { p.disc(x, 19, 3.6, M.dark[0]); p.disc(x, 19, 1.8, M.steel[4]); } p.set(32, 16, M.hot[6]); add('truck0', p, 17, 14); add('truck2', p.flip(), 17, 14);
  p = new Pix(20, 32); p.block(3, 1, 14, 7, 12, M.white); p.rect(3, 16, 14, 2, M.red[4]); p.block(3, 21, 14, 4, 4, M.gold); p.glass(5, 25, 10, 3); p.rect(2, 28, 4, 3, M.dark[0]); p.rect(14, 28, 4, 3, M.dark[0]); p.set(4, 27, M.hot[6]); p.set(15, 27, M.hot[6]); add('truck1', p, 10, 20);
  p = new Pix(20, 32); p.block(3, 1, 14, 3, 5, M.gold); p.block(3, 9, 14, 15, 5, M.white, { seams: 2 }); p.rect(3, 22, 14, 2, M.red[4]); p.rect(4, 26, 3, 2, M.red[5]); p.rect(13, 26, 3, 2, M.red[5]); p.rect(2, 27, 4, 4, M.dark[0]); p.rect(14, 27, 4, 4, M.dark[0]); add('truck3', p, 10, 20);
  p = new Pix(46, 26); p.block(2, 5, 30, 12, 4, M.red, { seams: 3 }); p.block(32, 2, 12, 15, 4, M.red); p.glass(35, 8, 7, 5); p.rect(2, 16, 42, 2, M.gold[4]); p.cyl(8, 0, 5, 8, M.dark, { hole: true }); for (const x of [7, 14, 28, 36]) { p.disc(x, 21, 3.4, M.dark[0]); p.disc(x, 21, 1.8, M.steel[5]); } add('train0', p, 23, 20); add('train2', p.flip(), 23, 20);
  p = new Pix(38, 24); p.block(2, 4, 34, 11, 4, M.blue, { seams: 6 }); for (const x of [7, 14, 25, 32]) { p.disc(x, 19, 3.2, M.dark[0]); p.disc(x, 19, 1.6, M.steel[5]); } add('wagon0', p, 19, 18); add('wagon2', p, 19, 18);
  p = new Pix(22, 40); p.block(3, 2, 16, 10, 20, M.red); p.glass(6, 24, 10, 5); p.rect(3, 31, 16, 2, M.gold[4]); p.rect(5, 34, 12, 3, M.dark[0]); p.set(5, 30, M.hot[6]); p.set(16, 30, M.hot[6]); add('train1', p, 11, 26); p = new Pix(22, 40); p.block(3, 2, 16, 10, 20, M.red); p.rect(3, 30, 16, 2, M.gold[4]); p.rect(5, 26, 3, 2, M.red[6]); p.rect(14, 26, 3, 2, M.red[6]); p.cyl(8, 3, 6, 9, M.dark, { hole: true }); add('train3', p, 11, 26);
  p = new Pix(22, 36); p.block(3, 2, 16, 8, 20, M.blue, { rows: 2 }); add('wagon1', p, 11, 24); add('wagon3', p, 11, 24);
  for (let f = 0; f < 2; f++) { p = new Pix(30, 22); for (const [x, y] of [[5, 5], [25, 5], [5, 13], [25, 13]]) p.line(15, 9, x, y, M.dark[0]); p.block(10, 6, 10, 5, 4, M.dark); p.rect(13, 12, 4, 2, M.blue[5]); p.block(11, 15, 8, 4, 2, M.brown); for (const [x, y] of [[5, 5], [25, 5], [5, 13], [25, 13]]) { p.disc(x, y, f ? 4.8 : 3, M.white[4], f ? 1.2 : 1.8); p.rect(x - 1, y, 2, 2, M.dark[0]); } add('drone' + f, p, 15, 11); }
  p = new Pix(92, 48); p.poly([[2, 26], [82, 26], [91, 22], [84, 44], [10, 44]], M.dark[0]); p.poly([[4, 28], [82, 28], [88, 25], [83, 38], [8, 38]], M.steel[2]); p.poly([[8, 37], [83, 37], [82, 42], [11, 42]], M.red[2]); p.hl(4, 28, 80, M.steel[5]); for (let i = 0; i < 6; i++) p.block(22 + i * 9, 17 - (i % 2) * 5, 8, 8 + (i % 2) * 5, 2, [M.red, M.blue, M.gold, M.teal][i % 4]); p.block(5, 8, 13, 16, 3, M.white, { rows: 3 }); p.glass(7, 12, 9, 3); p.cyl(8, 1, 5, 9, M.red, { hole: true }); add('ship0', p, 46, 30); add('ship2', p.flip(), 46, 30);
  p = new Pix(60, 46); p.poly([[28, 18], [18, 2], [24, 2], [40, 18]], M.dark[0]); p.poly([[28, 28], [14, 45], [22, 45], [40, 28]], M.dark[0]); p.poly([[29, 18], [20, 3], [24, 3], [38, 18]], M.steel[4]); p.poly([[29, 28], [17, 44], [22, 44], [38, 28]], M.steel[5]); p.poly([[2, 10], [8, 10], [14, 19], [50, 18], [58, 23], [50, 28], [10, 28], [4, 22]], M.dark[0]); p.poly([[4, 11], [7, 11], [14, 20], [50, 19], [56, 23], [50, 27], [11, 27], [5, 21]], M.white[5]); p.hl(10, 26, 41, M.white[3]); p.rect(12, 22, 36, 2, M.blue[3]); p.glass(49, 20, 4, 3); p.rect(24, 9, 6, 3, M.dark[2]); p.rect(22, 35, 6, 3, M.dark[2]); add('plane0', p, 30, 23); add('plane2', p.flip(), 30, 23); }
// ---- effects and markers --------------------------------------------------------------------------------------------------------------
{ for (let i = 0; i < 4; i++) { const r = 2.5 + i * 1.5, p = new Pix(16, 16); p.disc(8, 8, r + .6, C('#6d7280')); p.disc(8, 8, r, C('#8d929f')); p.disc(7.4, 7.2, r * .66, C('#b3b7c2')); add('smoke' + i, p, 8, 8); }
  let p = new Pix(2, 2); p.rect(0, 0, 2, 2, C('#ffffff')); add('px', p);
  p = new Pix(3, 3); p.set(1, 0, M.hot[5]); p.set(0, 1, M.hot[5]); p.set(1, 1, M.hot[6]); p.set(2, 1, M.hot[5]); p.set(1, 2, M.hot[4]); add('spark', p, 1, 1);
  p = new Pix(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 31.5, y - 31.5) / 32, v = d >= 1 ? 0 : Math.pow(1 - d, 1.7); const q = Math.min(1, Math.floor(v * 14 + ((x + y) % 2) * .5) / 14); if (q > 0) { const i = (y * 64 + x) * 4; p.d[i] = p.d[i + 1] = p.d[i + 2] = Math.round(q * 255); p.d[i + 3] = 255; } } add('glow', p, 32, 32);
  p = new Pix(32, 32); for (let i = 1; i < 32; i += 6) { p.hl(i, 0, 4, C('#65f58a')); p.vl(0, i, 4, C('#65f58a')); } add('grid', p);
  for (let c = 0; c < 4; c++) { p = new Pix(12, 12); const e = C('#9dffb4'); p.rect(0, 0, 12, 4, M.dark[0]); p.rect(0, 0, 4, 12, M.dark[0]); p.rect(1, 1, 10, 2, e); p.rect(1, 1, 2, 10, e); let q = p; for (let i = 0; i < c; i++) q = q.rot(); add('brk' + c, q); }
  for (let d = 0; d < 4; d++) { p = new Pix(12, 13); p.poly([[1, 4], [6, 4], [6, 0], [12, 6.5], [6, 13], [6, 9], [1, 9]], M.dark[0]); p.poly([[2, 5], [7, 5], [7, 2], [11, 6.5], [7, 11], [7, 8], [2, 8]], C('#ffffff')); let q = p; for (let i = 0; i < d; i++) q = q.rot(); add('port' + d, q, 6, 6); }
  const st = (n, m, f) => { p = new Pix(17, 18); p.disc(8.5, 8, 8.4, M.dark[0]); p.disc(8.5, 8, 7.2, m[1]); p.disc(8.5, 8, 6.2, m[2]); f(p, m); add('st_' + n, p, 8, 9); };
  st('power', M.red, (p, m) => p.poly([[9, 2], [5, 9], [8, 9], [7, 14], [12, 7], [9, 7], [11, 2]], m[6])); st('link', M.red, (p, m) => { p.rect(4, 6, 4, 4, m[6]); p.rect(10, 6, 3, 4, m[6]); p.hl(2, 8, 3, m[6]); p.hl(13, 8, 2, m[6]); p.line(9, 3, 7, 13, m[5]); });
  st('input', M.gold, (p, m) => { p.rect(7, 3, 3, 5, m[6]); p.poly([[4, 7], [13, 7], [8.5, 13]], m[6]); }); st('full', M.gold, (p, m) => { p.frame(4, 4, 9, 9, m[6]); p.rect(6, 6, 5, 5, m[5]); }); st('dry', M.stone, (p, m) => { p.line(4, 4, 12, 12, m[6]); p.line(5, 4, 13, 12, m[6]); p.line(12, 4, 4, 12, m[6]); p.line(13, 4, 5, 12, m[6]); }); st('recipe', M.blue, (p, m) => { p.rect(6, 4, 5, 2, m[6]); p.rect(9, 5, 2, 4, m[6]); p.rect(7, 8, 2, 2, m[6]); p.rect(7, 11, 2, 2, m[6]); }); st('off', M.stone, (p, m) => { p.rect(7, 3, 3, 6, m[6]); p.frame(4, 5, 9, 8, m[5]); });
  p = new Pix(26, 40); p.poly([[8, 0], [18, 0], [18, 20], [26, 20], [13, 36], [0, 20], [8, 20]], M.dark[0]); p.poly([[10, 2], [16, 2], [16, 22], [22, 22], [13, 33], [4, 22], [10, 22]], M.gold[4]); p.vl(10, 2, 20, M.gold[6]); p.vl(11, 2, 20, M.gold[5]); add('guide', p, 13, 38);
  p = new Pix(22, 26); p.block(4, 9, 14, 12, 0, M.gold); p.frame(6, 2, 10, 9, M.steel[5]); p.frame(5, 1, 12, 10, M.dark[0]); p.frame(7, 3, 8, 8, M.dark[0]); p.rect(9, 13, 4, 5, M.dark[0]); add('lock', p, 11, 13);
}
