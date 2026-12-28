// Mining and processing sprites. Signature: (p, f, t): canvas, animation frame 0-3 (-1 = idle), visual tier 0-3.
import { M, chunk } from './pix.mjs';
export const ACC = [M.gold, M.gold, M.blue, M.purple];
export const TOP = { 1: 12, 2: 22, 3: 30 };
const TAU = Math.PI * 2;
// Foundation slab shared by all machines; its lip shows the upgrade tier.
export function base(p, s, t = 0, o = {}) {
  const W = s * 32, y = TOP[s] + 2, H = p.h;
  p.rect(2, H - 2, W - 2, 2, M.dark[0], 110);
  p.block(2, y + (o.dy || 0), W - 4, 4, H - y - 7 - (o.dy || 0), M.dark, { t: 3 });
  p.frame(4, y + 2 + (o.dy || 0), W - 8, H - y - 11 - (o.dy || 0), M.dark[2]);
  const yy = H - 6;
  if (t < 2) { p.hazard(3, yy, 10, 3); p.hazard(W - 13, yy, 10, 3, 2); } else { const a = ACC[t]; p.hl(3, yy + 1, W - 6, a[4]); p.hl(3, yy + 2, W - 6, a[2]); }
  if (t >= 1) { p.rect(3, H - 11, 3, 3, M.gold[4]); p.rect(W - 6, H - 11, 3, 3, M.gold[4]); p.hl(3, H - 11, 3, M.gold[6]); p.hl(W - 6, H - 11, 3, M.gold[6]); }
  if (t >= 3) for (const x of [4, W - 7]) { p.rect(x, y + 3, 3, 3, ACC[t][5]); p.light(x + 1, y + 4, 12, 'violet'); }
}
export function drillBit(p, x, y, len, h, f, m = M.steel) { // horizontal bit pointing left; x is the tip
  for (let i = 0; i < len; i++) {
    const r = Math.max(.6, h / 2 * Math.pow(i / len, .8)), y0 = Math.round(y - r), y1 = Math.round(y + r);
    p.set(x + i, y0 - 1, m[0]); p.set(x + i, y1 + 1, m[0]);
    for (let j = y0; j <= y1; j++) { const u = (j - y0) / Math.max(1, y1 - y0), s = ((i + Math.round(u * 5) - f * 2 + 80) % 8) < 3; p.set(x + i, j, s ? m[1] : m[u < .25 ? 5 : u < .45 ? 6 : u < .7 ? 4 : 3]); }
  }
  p.set(x - 1, y, m[0]);
}
const tracks = (p, x, y, w, f) => { p.rect(x - 1, y - 1, w + 2, 12, M.dark[0]); p.rect(x, y, w, 10, M.dark[2]); for (let i = 0; i < w; i++) { const k = (i + Math.max(0, f)) % 4 < 2; p.set(x + i, y, k ? M.steel[4] : M.dark[1]); p.set(x + i, y + 9, k ? M.steel[2] : M.dark[1]); } for (let i = 0; i < 3; i++) { const cx = x + 5 + i * (w - 10) / 2; p.disc(cx, y + 5, 3.4, M.dark[0]); p.disc(cx, y + 5, 2.6, M.steel[3]); p.set(cx - 1, y + 4, M.steel[6]); } };

export const S1 = {
  drill(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold;
    p.rocks(2, 56, 14, 18, M.rust, 3, 7);
    p.block(20, 60, 38, 12, 3, M.dark); tracks(p, 20, 64, 34, f);
    p.block(24, 34, 28, 20, 8, A, { seams: 2, rivets: true }); // hull
    p.block(28, 26, 18, 6, 6, A); // cab roof
    p.glass(36, 44, 10, 9);
    p.rect(27, 46, 5, 1, A[1]); p.rect(27, 48, 5, 1, A[1]); p.rect(27, 50, 5, 1, A[1]);
    p.block(53, 40, 7, 22, 4, M.steel, { rows: 3 }); p.beacon(55, 24, 17, on);
    p.cyl(17, 42, 8, 18, M.dark, { cap: 1 }); p.rect(19, 41, 5, 20, A[2]); p.vl(19, 41, 20, A[5]);
    drillBit(p, 2, 52, 17, 17, Math.max(0, f));
    p.pipe([[48, 30], [57, 30], [57, 40]], M.steel, 2);
    if (t >= 1) { p.block(26, 20, 6, 4, 4, M.steel); p.block(38, 20, 6, 4, 4, M.steel); }
    if (on) { p.sparks.push([4, 52]); p.light(4, 52, 18, 'warm'); if (f & 1) { p.set(1, 48, M.hot[6]); p.set(3, 58, M.hot[5]); } else { p.set(0, 55, M.hot[5]); p.set(5, 45, M.hot[6]); } }
  },
  drill_electric(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.teal, d = on ? [0, 2, 3, 1][f] : 0;
    p.rocks(16, 58, 28, 14, M.rust, 5, 8);
    for (const x of [8, 50]) { p.block(x, 22, 6, 48, 3, M.steel, { rows: 5 }); p.hazard(x, 62, 6, 6); }
    p.block(6, 14, 52, 8, 6, A, { seams: 3, rivets: true }); // gantry head
    p.block(20, 26 + d, 24, 14, 5, M.dark, { rivets: true }); p.glass(25, 34 + d, 7, 6); p.rect(35, 34 + d, 6, 1, A[4]); p.rect(35, 36 + d, 6, 1, A[4]);
    p.cyl(26, 45 + d, 12, 6, M.steel, { cap: 1 });
    for (let j = 0; j < 17; j++) { const r = Math.max(.8, 6.5 * (1 - j / 17)); for (let i = -Math.round(r); i <= r; i++) { const u = (i + r) / (2 * r), s = (j + Math.round(u * 5) + Math.max(0, f) * 2) % 7 < 2; p.set(32 + i, 51 + d + j, s ? M.steel[1] : M.steel[u < .3 ? 5 : u < .5 ? 6 : 3]); } p.set(32 - Math.round(r) - 1, 51 + d + j, M.dark[0]); p.set(32 + Math.round(r) + 1, 51 + d + j, M.dark[0]); }
    p.rect(30, 8, 4, 8, M.dark[0]); p.rect(31, 9, 2, 7, M.copper[4]); p.lamp(12, 9, on, M.blue, 14, 'blue'); p.lamp(48, 9, on, M.blue, 14, 'blue');
    p.pipe([[15, 24], [15, 30], [18, 30]], M.copper, 2);
    if (t >= 1) { p.block(22, 6, 6, 5, 3, M.gold); p.block(36, 6, 6, 5, 3, M.gold); }
    if (on) { p.sparks.push([32, 68]); p.light(32, 66, 16, 'warm'); }
  },
  drill_adv(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.red, a = Math.max(0, f) * TAU / 32;
    p.rocks(8, 62, 48, 12, M.stone, 9, 10);
    p.poly([[10, 72], [22, 18], [42, 18], [54, 72], [47, 72], [38, 28], [26, 28], [17, 72]], M.dark[0]);
    p.poly([[12, 71], [23, 20], [27, 20], [17, 71]], M.steel[4]); p.poly([[47, 71], [37, 20], [41, 20], [52, 71]], M.steel[3]);
    for (const y of [34, 46, 58]) { p.rect(18 - (y - 34) / 5, y, 28 + (y - 34) / 2.5, 3, M.steel[2]); p.hl(18 - (y - 34) / 5, y, 28 + (y - 34) / 2.5, M.steel[5]); }
    p.block(20, 8, 24, 10, 6, A, { rivets: true }); p.hazard(22, 19, 20, 3);
    p.cyl(27, 20, 10, 34, M.dark, { cap: 1, bands: [8, 16, 24], bm: A });
    p.gear(32, 58, 11, a, M.steel, { n: 10, hole: 3 }); p.disc(32, 58, 3, on ? M.hot[4] : M.dark[2]);
    p.block(44, 52, 14, 14, 4, M.dark, { rows: 2 }); p.screen(47, 58, 8, 5, on, M.green, 2, f);
    p.pipe([[8, 60], [8, 40], [20, 40]], M.copper, 3); p.beacon(48, 6, 14, on, M.red, 'red');
    if (t >= 1) p.block(6, 54, 10, 12, 4, M.gold);
    if (on) { p.sparks.push([32, 68]); p.light(32, 60, 22, 'warm'); }
  },
  excavator(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold, a = Math.max(0, f) * TAU / 40;
    p.rocks(4, 92, 30, 18, M.sand, 4, 9);
    p.block(38, 92, 52, 10, 4, M.dark); tracks(p, 40, 97, 48, f);
    p.block(44, 58, 44, 26, 10, A, { seams: 3, rivets: true }); p.block(60, 40, 24, 14, 7, A); p.glass(64, 50, 14, 9);
    p.vent(48, 74, 12, 8, M.steel); p.block(70, 72, 14, 12, 0, M.dark, { rows: 2 });
    p.poly([[46, 62], [30, 72], [30, 80], [48, 74]], M.dark[0]); p.poly([[46, 64], [31, 73], [31, 78], [47, 72]], A[3]); p.line(46, 64, 31, 73, A[5]);
    p.line(52, 58, 34, 40, M.steel[4]); p.line(53, 58, 35, 40, M.dark[0]); p.line(34, 40, 24, 70, M.steel[4]);
    p.gear(24, 80, 20, a, M.steel, { n: 10, d: 5, hole: 6 }); p.disc(24, 80, 5, A[3]); p.disc(23.5, 79.5, 2.5, A[5]);
    p.cyl(84, 40, 6, 20, M.dark, { hole: true, bands: [5] }); p.smoke.push([87, 38]); p.beacon(56, 32, 14, on);
    if (t >= 1) { p.block(46, 52, 10, 4, 4, M.steel); p.lamp(48, 48, on); }
    if (on) { p.sparks.push([10, 88]); p.light(22, 82, 22, 'warm'); }
  },
  drill_deep(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, d = on ? [0, 3, 5, 2][f] : 0;
    p.rocks(20, 92, 56, 16, M.stone, 11, 12);
    p.poly([[16, 108], [38, 10], [58, 10], [80, 108], [70, 108], [54, 24], [42, 24], [26, 108]], M.dark[0]);
    p.poly([[18, 107], [39, 12], [44, 12], [25, 107]], M.steel[4]); p.poly([[71, 107], [52, 12], [57, 12], [78, 107]], M.steel[3]);
    for (let k = 0; k < 5; k++) { const y = 32 + k * 15, w = 16 + k * 7; p.line(48 - w / 2, y, 48 + w / 2, y + 12, M.steel[2]); p.line(48 + w / 2, y, 48 - w / 2, y + 12, M.steel[2]); p.rect(48 - w / 2 - 1, y, w + 2, 2, M.steel[4]); }
    p.block(34, 4, 28, 8, 6, A, { rivets: true });
    p.block(37, 34 + d, 22, 14, 5, A, { rivets: true }); p.cyl(43, 52 + d, 10, 40 - d, M.dark, { cap: 1, bands: [6, 14, 22, 30], bm: M.gold });
    p.block(38, 88, 20, 10, 5, M.dark); p.disc(48, 91, 7, M.dark[0], 3); p.disc(48, 91, 5, on ? M.hot[3] : M.dark[1], 2);
    p.block(4, 74, 22, 24, 8, M.steel, { rows: 2, rivets: true }); p.screen(8, 86, 13, 7, on, M.blue, 4, f); p.block(70, 74, 22, 24, 8, M.steel, { seams: 2 }); p.fan(81, 92, 6, Math.max(0, f) * .4);
    p.pipe([[12, 74], [12, 58], [30, 58]], M.copper, 3); p.pipe([[84, 74], [84, 60], [66, 60]], M.copper, 3);
    p.beacon(46, 0, 6, on, M.red, 'red'); p.lamp(8, 70, on, M.blue, 16, 'blue'); p.lamp(86, 70, on, M.blue, 16, 'blue');
    if (t >= 1) { p.block(28, 98, 40, 5, 2, M.gold); }
    if (on) { p.sparks.push([48, 92]); p.light(48, 92, 26, 'warm'); }
  },
  pump_water(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, a = Math.max(0, f) * TAU / 24;
    p.pipe([[4, 70], [4, 44], [16, 44]], A, 4); p.pipe([[56, 70], [56, 40], [46, 40]], A, 4);
    p.cyl(8, 26, 20, 40, A, { bands: [8, 26], bm: M.steel }); p.glass(15, 40, 5, 14);
    p.block(28, 44, 26, 22, 7, M.steel, { rivets: true }); p.gear(41, 60, 9, a, M.dark, { n: 6, hole: 2 }); p.disc(41, 60, 3, A[4]);
    p.cyl(34, 28, 14, 18, M.dark, { bands: [6, 10], bm: A }); p.lamp(39, 22, on, M.blue, 16, 'blue');
    p.screen(31, 47, 6, 3, on, M.blue, 1, f); if (t >= 1) p.cyl(50, 24, 8, 18, M.gold);
  },
  pump_oil(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.red, k = on ? [-4, 0, 4, 0][f] : 0;
    p.poly([[24, 70], [33, 30], [39, 30], [48, 70], [43, 70], [36, 40], [29, 70]], M.dark[0]); p.poly([[25, 69], [34, 32], [36, 32], [28, 69]], M.steel[5]); p.poly([[44, 69], [37, 32], [39, 32], [47, 69]], M.steel[3]); p.rect(30, 52, 12, 3, M.steel[4]);
    p.poly([[8, 28 + k], [58, 24 - k], [58, 31 - k], [8, 35 + k]], M.dark[0]); p.poly([[9, 29 + k], [57, 25 - k], [57, 29 - k], [9, 33 + k]], A[3]); p.line(9, 29 + k, 56, 25 - k, A[5]);
    p.poly([[4, 22 + k], [13, 24 + k], [13, 40 + k], [7, 38 + k]], M.dark[0]); p.poly([[5, 24 + k], [12, 26 + k], [12, 38 + k], [8, 36 + k]], A[4]);
    p.vl(8, 38 + k, 28 - k, M.steel[5]); p.vl(9, 38 + k, 28 - k, M.dark[0]); p.block(3, 62, 12, 8, 4, M.dark); p.disc(9, 64, 4, M.coal[0], 2);
    p.block(48, 32 - k, 11, 12, 4, M.dark, { rivets: true }); p.block(46, 56, 14, 12, 5, M.steel, { rows: 2 }); p.disc(36, 31, 3.4, M.dark[0]); p.disc(36, 31, 2.4, M.gold[4]);
    p.cyl(16, 54, 8, 16, M.copper, { bands: [5] }); p.beacon(52, 46, 10, on); if (t >= 1) p.cyl(26, 58, 9, 12, M.gold);
  },
  gas_extractor(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green;
    p.cyl(6, 28, 22, 42, M.white, { cap: 5, bands: [10, 30], bm: A }); p.cyl(36, 34, 22, 36, M.white, { cap: 5, bands: [10, 24], bm: A });
    p.pipe([[16, 26], [16, 16], [46, 16], [46, 32]], M.steel, 3); p.gear(31, 17, 6, Math.max(0, f) * TAU / 24, M.red, { n: 6, hole: 2 });
    p.block(26, 54, 13, 14, 5, M.dark); p.screen(29, 62, 7, 4, on, M.green, 2, f); p.lamp(12, 60, on, M.green, 14, 'green'); p.lamp(48, 60, on, M.green, 14, 'green');
    p.rect(52, 14, 3, 20, M.dark[0]); p.vl(53, 14, 20, M.steel[5]); if (on) { p.rect(51, 8 - (f & 1), 5, 6, M.blue[3]); p.rect(52, 6 + (f & 1), 3, 7, M.blue[5]); p.light(53, 9, 18, 'blue'); } if (t >= 1) p.cyl(26, 32, 8, 18, M.gold);
  },
  crusher(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold, a = Math.max(0, f) * TAU / 28;
    p.poly([[8, 18], [56, 18], [46, 40], [18, 40]], M.dark[0]); p.poly([[10, 19], [54, 19], [45, 39], [19, 39]], M.steel[3]); p.poly([[10, 19], [54, 19], [51, 26], [13, 26]], M.steel[1]); p.rocks(16, 18, 30, 5, M.stone, 6 + Math.max(0, f), 7); p.hl(10, 18, 44, M.steel[6]);
    p.block(10, 40, 44, 26, 4, A, { rivets: true }); p.inset(16, 48, 32, 15, M.dark[0]);
    p.gear(25, 55, 8, a, M.steel, { n: 7, ol: false }); p.gear(39, 55, 8, -a + .3, M.steel, { n: 7, ol: false });
    p.block(4, 50, 8, 18, 4, M.dark); p.block(52, 50, 8, 18, 4, M.dark); p.hazard(16, 66, 32, 3); p.lamp(6, 44, on); p.lamp(55, 44, on); if (t >= 1) { p.block(2, 30, 6, 14, 3, M.steel); p.block(56, 30, 6, 14, 3, M.steel); } p.smoke.push([32, 18, .4]);
  },
  furnace(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.copper;
    for (const x of [18, 34]) { p.cyl(x, 0, 10, 26, M.steel, { hole: true, bands: [6, 13], bm: M.copper }); p.smoke.push([x + 5, 0]); }
    p.poly([[6, 70], [6, 34], [14, 22], [50, 22], [58, 34], [58, 70]], M.dark[0]); p.poly([[7, 69], [7, 34], [15, 23], [49, 23], [57, 34], [57, 69]], M.steel[3]); p.poly([[15, 23], [49, 23], [54, 30], [10, 30]], M.steel[5]); p.hl(15, 23, 34, M.steel[6]); p.vl(7, 35, 34, M.steel[4]); p.vl(56, 35, 34, M.steel[2]); p.hl(8, 31, 48, M.steel[2]);
    for (const [x, y] of [[10, 36], [53, 36], [10, 64], [53, 64]]) p.rivet(x, y);
    p.window(24, 33, 16, 5, on); if (on) { p.vl(28, 33, 5, M.hot[2]); p.vl(36, 33, 5, M.hot[2]); }
    p.poly([[15, 66], [15, 49], [20, 43], [44, 43], [49, 49], [49, 66]], M.dark[0]); p.poly([[16, 65], [16, 49], [21, 44], [43, 44], [48, 49], [48, 65]], A[2]); p.hl(21, 44, 22, A[5]);
    if (on) p.flame(19, 48, 26, 14, f); else { p.rect(19, 48, 26, 14, M.dark[1]); p.rect(21, 58, 22, 3, M.coal[3]); } p.frame(18, 47, 28, 16, M.dark[0]);
    p.block(19, 63, 26, 6, 2, M.dark); p.pipe([[2, 68], [2, 44], [6, 44]], M.copper, 3); p.pipe([[59, 68], [59, 44], [56, 44]], M.copper, 3);
    if (t >= 1) { p.rect(9, 40, 4, 20, M.gold[3]); p.vl(9, 40, 20, M.gold[5]); p.rect(51, 40, 4, 20, M.gold[3]); p.vl(51, 40, 20, M.gold[5]); }
    if (on) { p.light(32, 56, 34, 'fire'); p.light(32, 35, 14, 'fire'); p.sparks.push([32, 50]); }
  },
  smelter(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, g = on ? [4, 5, 6, 5][f] : 1;
    p.block(6, 34, 52, 30, 8, M.steel, { rivets: true, seams: 1 });
    p.cyl(14, 24, 36, 34, M.dark, { cap: 7, bands: [16], bm: A }); p.disc(32, 31, 15, M.dark[0], 5.4); p.disc(32, 31, 13, on ? M.hot[3] : M.dark[1], 4.4); if (on) { p.disc(32, 31, 10, M.hot[g], 3); p.disc(29 + f, 30.5, 4, M.hot[6], 1.4); }
    for (const x of [22, 30, 38]) { p.rect(x - 1, 2, 6, 28, M.dark[0]); p.rect(x, 3, 4, 26, M.steel[3]); p.vl(x, 3, 26, M.steel[5]); p.rect(x, 24, 4, 6, on ? M.hot[4] : M.dark[4]); p.rect(x - 1, 9, 6, 3, A[4]); }
    if (on) { p.line(25, 27, 30 + (f & 1) * 2, 31, M.blue[6]); p.line(39, 27, 34, 31, M.blue[5]); }
    p.block(20, 58, 24, 10, 3, M.dark); p.rect(24, 63, 16, 4, on ? M.hot[4] : M.coal[2]); if (on) p.hl(24, 63, 16, M.hot[6]);
    p.pipe([[8, 34], [8, 12], [20, 12]], M.copper, 3); p.pipe([[53, 34], [53, 12], [42, 12]], M.copper, 3); p.lamp(8, 50, on, M.blue, 12, 'blue'); p.lamp(53, 50, on, M.blue, 12, 'blue');
    if (t >= 1) { p.block(3, 52, 8, 14, 4, M.gold); p.block(53, 52, 8, 14, 4, M.gold); }
    if (on) { p.light(32, 30, 32, 'fire'); p.light(32, 65, 16, 'fire'); p.sparks.push([32, 28]); }
  },
  smelter_ind(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.copper;
    for (const x of [10, 24, 72]) { p.cyl(x, 0, 12, 46, M.steel, { hole: true, bands: [8, 18, 28], bm: M.copper }); p.smoke.push([x + 6, 0]); }
    p.block(6, 40, 84, 52, 12, M.steel, { rivets: true, seams: 4, rows: 2 });
    p.poly([[36, 40], [42, 10], [66, 10], [72, 40]], M.dark[0]); p.poly([[38, 39], [43, 11], [65, 11], [70, 39]], M.dark[3]); p.poly([[38, 39], [43, 11], [49, 11], [46, 39]], M.dark[5]); for (const y of [16, 24, 32]) p.rect(42 - (y - 16) / 5, y, 24 + (y - 16) / 2.6, 3, A[3]);
    for (const x of [12, 38, 64]) { p.poly([[x - 2, 86], [x - 2, 66], [x + 3, 60], [x + 17, 60], [x + 22, 66], [x + 22, 86]], M.dark[0]); p.rect(x - 1, 66, 22, 19, A[2]); p.hl(x + 3, 61, 14, A[5]); if (on) p.flame(x + 1, 66, 18, 17, f + x); else p.rect(x + 1, 66, 18, 17, M.dark[1]); if (on) p.light(x + 10, 76, 30, 'fire'); }
    p.block(10, 92, 76, 10, 3, M.dark); p.rect(14, 97, 68, 5, on ? M.hot[3] : M.coal[2]); if (on) for (let i = 0; i < 68; i++) if ((i + f * 4) % 16 < 9) { p.set(14 + i, 97, M.hot[6]); p.set(14 + i, 98, M.hot[5]); }
    p.pipe([[2, 100], [2, 52], [6, 52]], M.copper, 4); p.pipe([[90, 100], [90, 52], [86, 52]], M.copper, 4); p.window(12, 48, 12, 6, on); p.window(72, 48, 12, 6, on); p.gear(48, 52, 7, Math.max(0, f) * TAU / 32, M.steel, { n: 8 });
    if (t >= 1) { p.rect(30, 58, 3, 32, M.gold[4]); p.rect(61, 58, 3, 32, M.gold[4]); } if (on) p.sparks.push([48, 64]);
  },
  press(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.teal, d = on ? [0, 5, 9, 4][f] : 2, hit = f === 2;
    p.pipe([[8, 34], [8, 12], [24, 12]], M.copper, 3); p.pipe([[54, 34], [54, 12], [38, 12]], M.steel, 3);
    p.cyl(25, 2, 14, 20, M.steel, { bands: [6, 11] });
    p.block(8, 20, 48, 16, 6, A, { rivets: true }); p.block(25, 26, 14, 11, 0, M.dark); p.gear(32, 32, 4.6, 0, M.white, { n: 8, hole: 1.4, ol: false });
    for (const x of [9, 45]) { p.rect(x, 42, 10, 22, M.dark[0]); p.rect(x + 2, 42, 5, 20, M.steel[5]); p.vl(x + 2, 42, 20, M.steel[6]); p.vl(x + 6, 42, 20, M.steel[3]); }
    p.rect(20, 42, 24, 20, M.dark[1]); p.rect(28, 42, 8, 4 + d, M.steel[4]); p.vl(28, 42, 4 + d, M.steel[6]); p.block(22, 44 + d, 20, 3, 1, M.steel);
    p.rect(23, 57, 18, 3, on ? M.hot[hit ? 6 : 4] : M.dark[4]); if (on) { p.hl(23, 57, 18, M.hot[hit ? 6 : 5]); p.light(32, 56, hit ? 30 : 20, 'fire'); }
    p.block(20, 60, 24, 8, 3, M.steel); p.hazard(24, 64, 16, 3); p.block(5, 58, 14, 12, 4, A); p.block(45, 58, 14, 12, 4, A); p.hazard(6, 68, 12, 3); p.hazard(46, 68, 12, 3);
    p.lamp(3, 46, on); p.screen(48, 49, 6, 4, on, M.green, 3, f); if (t >= 1) { p.block(10, 16, 8, 4, 2, M.gold); p.block(46, 16, 8, 4, 2, M.gold); } if (hit) p.sparks.push([32, 56]);
  },
};
