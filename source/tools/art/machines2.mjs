// Remaining processing machines and all manufacturing machines.
import { M } from './pix.mjs';
import { ACC, base } from './machines1.mjs';
const TAU = Math.PI * 2, F = f => Math.max(0, f);
const arm = (p, x, y, a, b, m, l1 = 16, l2 = 14) => { // two-segment robot arm from base (x,y)
  const ex = x + Math.cos(a) * l1, ey = y + Math.sin(a) * l1, hx = ex + Math.cos(b) * l2, hy = ey + Math.sin(b) * l2;
  for (const [o, c] of [[-2, m[0]], [2, m[0]], [-1, m[5]], [0, m[4]], [1, m[3]]]) { p.line(x + o, y, ex + o, ey, c); p.line(ex + o * .7, ey + o * .5, hx + o * .7, hy + o * .5, c); }
  for (const [u, v] of [[x, y], [ex, ey]]) { p.disc(u, v, 4, m[0]); p.disc(u, v, 3, M.dark[4]); p.set(u - 1, v - 1, m[5]); }
  p.rect(hx - 3, hy, 7, 2, M.dark[0]); p.rect(hx - 3, hy + 1, 2, 4, M.steel[5]); p.rect(hx + 2, hy + 1, 2, 4, M.steel[4]);
  return [hx, hy + 5];
};
export const S2 = {
  rolling_mill(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.teal, k = F(f);
    p.block(6, 14, 52, 12, 6, A, { rivets: true, seams: 2 }); p.gear(16, 24, 6, k * TAU / 32, M.steel, { n: 8 }); p.gear(48, 24, 6, -k * TAU / 32, M.steel, { n: 8 });
    for (const x of [6, 48]) p.block(x, 32, 10, 34, 3, M.steel, { rows: 3 });
    p.rect(16, 34, 32, 30, M.dark[1]);
    for (const y of [35, 50]) { p.tube(17, y, 30, 8, M.steel); for (let i = 0; i < 30; i += 5) p.vl(17 + (i + k * 2) % 30, y + 1, 6, M.steel[3]); }
    p.rect(16, 45, 32, 4, on ? M.hot[4] : M.steel[3]); if (on) { p.hl(16, 45, 32, M.hot[6]); p.light(32, 47, 26, 'fire'); }
    p.block(12, 62, 40, 7, 2, M.dark); for (let i = 0; i < 36; i += 6) p.vl(14 + (i + k * 2) % 36, 65, 5, M.dark[5]); p.lamp(8, 40, on); p.lamp(53, 40, on); if (t >= 1) p.block(24, 8, 16, 5, 3, M.gold);
  },
  wire_mill(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.block(6, 40, 52, 26, 7, M.steel, { rivets: true });
    for (const [x, r] of [[18, 13], [46, 10]]) { const y = 34; p.disc(x, y, r + 1, M.dark[0]); p.disc(x, y, r, A[3]); p.disc(x, y, r - 2, M.copper[3]); for (let q = r - 3; q > 3; q -= 2) { p.disc(x, y, q + .5, M.copper[5]); p.disc(x, y, q - .4, M.copper[3]); } p.disc(x, y, 3.2, M.dark[0]); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + k * TAU / 12; p.line(x, y, x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), M.dark[2]); } p.disc(x, y, 2, M.steel[5]); }
    p.line(18, 21, 46, 24, M.copper[5]); p.line(24, 46, 40, 42, M.copper[5]);
    p.block(26, 48, 12, 12, 3, M.dark); p.disc(32, 56, 3, M.gold[4]); p.disc(32, 56, 1.5, M.dark[0]); p.screen(10, 54, 9, 6, on, M.green, 1, f); p.vent(44, 54, 10, 8); p.lamp(30, 40, on); if (t >= 1) p.block(24, 12, 16, 5, 3, M.gold);
  },
  chem_refinery(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.purple, b = F(f);
    p.cyl(8, 12, 20, 78, M.white, { bands: [14, 34, 54], bm: A }); p.cyl(32, 2, 14, 88, M.steel, { bands: [10, 24, 38, 52, 66], bm: M.dark });
    p.cyl(52, 40, 36, 50, M.dark, { cap: 8, bands: [30], bm: M.steel }); p.disc(70, 48, 15, M.dark[0], 6); p.disc(70, 48, 13, on ? A[3] : M.dark[2], 5); if (on) { for (const [x, y] of [[62 + b * 3, 47], [74 - b * 2, 50], [68, 45 + (b & 1)]]) { p.disc(x, y, 2.4, A[5]); p.set(x - 1, y - 1, A[6]); } p.light(70, 48, 26, 'violet'); }
    p.glass(60, 66, 20, 14, A); if (on) for (let i = 0; i < 4; i++) p.rect(63 + i * 4, 76 - ((b * 3 + i * 5) % 10), 2, 2, A[6]);
    p.pipe([[17, 12], [17, 4], [36, 4]], M.copper, 4); p.pipe([[44, 20], [58, 20], [58, 42]], A, 4); p.pipe([[44, 32], [80, 32], [80, 42]], M.copper, 3);
    p.block(6, 88, 84, 14, 5, M.steel, { seams: 5, rivets: true }); p.gear(24, 97, 5, b * TAU / 24, M.red, { n: 6 }); p.gear(40, 97, 5, -b * TAU / 24, M.red, { n: 6 }); p.screen(56, 95, 14, 6, on, M.green, 3, f); p.lamp(80, 94, on, M.purple, 16, 'violet');
    p.beacon(38, -2, 6, on, M.red, 'red'); if (t >= 1) p.cyl(24, 62, 10, 26, M.gold, { bands: [8] }); p.smoke.push([39, 2, .6]);
  },
  oil_refinery(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold;
    for (const [x, y, w] of [[8, 14, 16], [28, 2, 16], [48, 20, 14]]) { p.cyl(x, y, w, 90 - y, M.steel, { bands: [12, 28, 44], bm: A }); for (let q = y + 18; q < 80; q += 16) { p.rect(x - 2, q, w + 4, 2, M.dark[0]); p.hl(x - 2, q, w + 4, M.dark[5]); } }
    p.rect(76, 8, 5, 82, M.dark[0]); p.vl(77, 9, 80, M.steel[5]); p.vl(78, 9, 80, M.steel[3]); if (on) { const k = f & 1; p.poly([[73, 10], [75 + k, 1], [78, 4 - k * 2], [82 - k, 0], [84, 10]], M.hot[3]); p.poly([[76, 10], [78, 4], [81, 10]], M.hot[5]); p.light(78, 6, 34, 'fire'); }
    p.cyl(64, 54, 26, 36, M.white, { cap: 6, bands: [14], bm: M.red }); p.pipe([[16, 14], [16, 8], [30, 8]], M.copper, 4); p.pipe([[44, 28], [54, 28]], M.copper, 4); p.pipe([[60, 40], [70, 40], [70, 56]], M.copper, 4); p.pipe([[2, 100], [2, 40], [8, 40]], M.copper, 3);
    p.block(6, 88, 84, 14, 5, M.dark, { rivets: true, seams: 3 }); p.window(12, 95, 14, 5, on); p.screen(42, 95, 12, 6, on, M.gold, 1, f); p.gear(76, 97, 5, F(f) * TAU / 24, M.red, { n: 6 }); if (t >= 1) p.block(28, 80, 32, 8, 4, M.gold); p.smoke.push([36, 2]);
  },
  purifier(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, b = F(f);
    p.cyl(6, 18, 22, 48, M.white, { cap: 5, bands: [8, 36], bm: A }); p.glass(11, 32, 12, 18, A); if (on) for (let i = 0; i < 4; i++) p.rect(13 + (i * 5) % 9, 46 - ((b * 4 + i * 6) % 13), 2, 2, A[6]);
    p.cyl(36, 26, 22, 40, M.white, { cap: 5, bands: [8, 28], bm: A }); p.pipe([[16, 18], [16, 10], [46, 10], [46, 26]], A, 3);
    p.block(24, 50, 16, 18, 4, M.steel); p.gear(32, 60, 5, b * TAU / 24, M.dark, { n: 6 }); p.screen(43, 46, 8, 6, on, M.blue, 2, f); p.lamp(44, 58, on, M.blue, 18, 'blue'); if (on) p.light(17, 42, 20, 'blue'); if (t >= 1) p.cyl(27, 28, 9, 22, M.gold);
  },
  gear_maker(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, a = F(f) * TAU / 40;
    p.block(5, 32, 54, 34, 7, A === M.green ? M.teal : A, { rivets: true }); p.inset(9, 42, 46, 21, M.dark[0]);
    p.gear(22, 53, 10, a, M.steel, { n: 10, ol: false }); p.gear(40, 50, 8, -a * 1.25 + .2, M.gold, { n: 8, ol: false }); p.gear(50, 59, 5, a * 2, M.copper, { n: 6, ol: false });
    p.block(18, 14, 28, 14, 6, M.steel, { rivets: true }); p.gear(32, 25, 6, 0, M.white, { n: 8, hole: 2, ol: false }); p.pipe([[8, 32], [8, 20], [18, 20]], M.copper, 3); p.pipe([[53, 32], [53, 20], [46, 20]], M.copper, 3);
    p.lamp(20, 34, on); p.lamp(42, 34, on); if (on) { p.sparks.push([31, 52]); p.light(31, 53, 20, 'warm'); } if (t >= 1) { p.block(22, 9, 20, 4, 2, M.gold); }
  },
  assembler(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold, k = F(f);
    p.block(4, 16, 56, 12, 6, M.steel, { rivets: true, seams: 3 }); for (const x of [5, 53]) p.block(x, 30, 6, 34, 2, A, { rows: 4 }); p.rect(12, 34, 40, 26, M.dark[1]); p.rect(12, 34, 40, 3, M.dark[4]);
    p.block(10, 56, 44, 10, 5, M.dark); for (let i = 0; i < 40; i += 8) p.vl(12 + (i + k * 2) % 40, 57, 4, M.dark[5]); p.block(27, 50, 10, 5, 3, M.copper); p.gear(32, 49, 4, 0, M.steel, { n: 6 });
    const s = on ? [-.3, 0, .35, .1][f] : 0; arm(p, 18, 36, 1.2 - s, .5 + s, A, 9, 9); arm(p, 46, 36, 1.94 + s, 2.6 - s, A, 9, 9);
    p.screen(26, 24, 12, 5, on, M.green, 1, f); p.lamp(8, 12, on, M.green, 14, 'green'); p.lamp(52, 12, on, M.green, 14, 'green'); if (on) { p.light(32, 48, 22, 'warm'); p.sparks.push([32, 49]); } p.hazard(12, 67, 40, 3); if (t >= 1) p.block(24, 11, 16, 5, 3, M.gold);
  },
  electronics(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.block(5, 22, 54, 44, 9, M.white, { rivets: true }); p.inset(10, 35, 32, 18, M.dark[1]); p.rect(10, 47, 32, 6, M.dark[3]); for (let i = 0; i < 3; i++) { const x = 12 + (i * 12 + k * 3) % 30; p.rect(x, 45, 6, 4, M.green[2]); p.set(x + 1, 46, M.gold[5]); p.set(x + 4, 46, M.gold[5]); }
    const d = k % 2 ? 4 : 0; p.rect(24, 35, 5, 5 + d, M.steel[4]); p.rect(25, 40 + d, 3, 3, M.steel[6]); if (on && d) { p.set(26, 44, M.hot[6]); p.light(26, 44, 16, 'blue'); }
    p.block(45, 34, 12, 26, 0, M.dark, { rows: 4 }); for (let i = 0; i < 4; i++) p.rect(47 + (i % 2) * 5, 37 + i * 6, 3, 2, on ? [M.green, M.gold, M.red, M.blue][(i + k) % 4][4] : M.dark[2]);
    p.rect(5, 58, 54, 4, A[3]); p.hl(5, 58, 54, A[5]); p.fan(18, 17, 6, k * .4); p.fan(34, 17, 6, -k * .4); p.rect(48, 6, 2, 17, M.steel[4]); p.disc(49, 6, 3, on ? A[5] : A[1]); if (on) p.light(49, 6, 14, 'blue'); if (t >= 1) p.block(22, 60, 20, 6, 3, M.gold);
  },
  pcb_maker(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, k = F(f);
    p.block(4, 34, 56, 32, 8, M.steel, { rivets: true });
    for (let i = 0; i < 3; i++) { const x = 8 + i * 17; p.rect(x - 1, 36, 16, 10, M.dark[0]); p.rect(x, 37, 14, 8, on ? [M.copper, A, M.blue][i][3] : M.dark[2]); p.hl(x, 37, 14, on ? [M.copper, A, M.blue][i][5] : M.dark[3]); const y = 26 + ((k + i * 2) % 4) * 2; p.rect(x + 3, y, 8, 11, M.dark[0]); p.rect(x + 4, y + 1, 6, 9, M.green[2]); p.set(x + 5, y + 3, M.gold[5]); p.set(x + 8, y + 5, M.gold[5]); p.hl(x + 5, y + 7, 4, M.gold[4]); if (on) p.light(x + 7, 41, 14, ['warm', 'green', 'blue'][i]); }
    p.rect(4, 18, 56, 5, M.dark[0]); p.rect(5, 19, 54, 3, A[4]); p.hl(5, 19, 54, A[6]); p.rect(6, 22, 4, 14, M.steel[3]); p.rect(54, 22, 4, 14, M.steel[3]); for (let i = 0; i < 3; i++) p.vl(15 + i * 17, 22, 5 + ((k + i * 2) % 4) * 2, M.steel[5]);
    p.inset(12, 50, 26, 12, M.green[1]); for (let i = 0; i < 5; i++) { p.hl(14, 52 + i * 2, 6 + (i * 5) % 14, M.green[4]); p.set(20 + (i * 5) % 14, 52 + i * 2, M.gold[5]); } p.screen(44, 52, 11, 8, on, M.green, 4, f); if (t >= 1) p.block(24, 12, 16, 5, 3, M.gold);
  },
  battery_maker(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, k = F(f);
    p.block(5, 20, 54, 46, 8, M.dark, { rivets: true }); for (let i = 0; i < 4; i++) { const x = 9 + i * 12; p.cyl(x, 32, 9, 22, i % 2 ? M.steel : A, { cap: 2, bands: [6], bm: M.gold }); p.rect(x + 3, 29, 3, 3, M.steel[5]); const lv = on ? (k + i) % 4 : 0; for (let j = 0; j <= lv; j++) p.hl(x + 2, 50 - j * 3, 5, M.green[5]); }
    p.pipe([[8, 20], [8, 10], [54, 10], [54, 20]], M.copper, 3); p.block(24, 6, 16, 8, 4, M.steel); p.poly([[33, 7], [29, 13], [32, 13], [30, 18], [36, 11], [33, 11], [35, 7]], M.gold[5]);
    p.hazard(8, 58, 48, 4); p.lamp(6, 24, on, M.green, 16, 'green'); p.lamp(55, 24, on, M.green, 16, 'green'); if (on) p.light(32, 44, 20, 'green'); if (t >= 1) p.block(20, 60, 24, 6, 3, M.gold);
  },
  motor_maker(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.block(5, 46, 54, 20, 6, M.steel, { rivets: true }); p.tube(12, 26, 34, 22, A, { bands: [4, 28], bm: M.steel }); for (let i = 8; i < 26; i += 3) { p.vl(12 + i, 28, 18, M.copper[4]); p.vl(13 + i, 28, 18, M.copper[2]); }
    p.rect(46, 34, 10, 6, M.dark[0]); p.rect(46, 35, 9, 4, M.steel[5]); p.hl(46, 35 + (k % 4), 9, M.steel[3]); p.gear(56, 37, 6, k * TAU / 32, M.gold, { n: 8 });
    p.cyl(6, 14, 12, 30, M.dark, { bands: [6, 18], bm: M.copper }); p.pipe([[12, 14], [12, 8], [38, 8], [38, 24]], M.copper, 3); p.screen(12, 56, 12, 6, on, M.green, 2, f); p.vent(32, 56, 20, 7); p.lamp(48, 44, on); if (on) { p.sparks.push([50, 38]); p.light(30, 38, 20, 'blue'); } if (t >= 1) p.block(20, 20, 18, 4, 3, M.gold);
  },
  assembler_adv(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f), s = on ? [-.35, 0, .35, .1][f] : 0;
    p.block(5, 14, 86, 20, 9, M.white, { rivets: true, seams: 4 }); p.rect(5, 34, 86, 4, A[3]); p.hl(5, 34, 86, A[5]); for (const x of [5, 83]) p.block(x, 44, 8, 50, 2, M.steel, { rows: 5 });
    p.rect(14, 46, 68, 44, M.dark[1]); p.rect(14, 46, 68, 4, M.dark[3]); p.block(14, 80, 68, 16, 8, M.dark, { seams: 4 }); for (let i = 0; i < 64; i += 8) p.vl(16 + (i + k * 2) % 64, 82, 5, M.dark[5]);
    p.block(38, 70, 20, 9, 5, M.steel); p.screen(41, 77, 12, 4, on, M.blue, 3, f); arm(p, 24, 50, 1.1 - s, .6 + s, M.gold, 14, 13); arm(p, 72, 50, 2.04 + s, 2.54 - s, M.gold, 14, 13); arm(p, 48, 46, 1.57 + s * .6, 1.57 - s, A, 10, 7);
    p.gear(22, 26, 6, k * TAU / 32, M.steel, { n: 8 }); p.screen(36, 25, 24, 7, on, M.green, 2, f); p.gear(74, 26, 6, -k * TAU / 32, M.steel, { n: 8 }); p.lamp(8, 8, on, M.blue, 18, 'blue'); p.lamp(85, 8, on, M.blue, 18, 'blue'); p.hazard(16, 100, 64, 4); p.pipe([[30, 14], [30, 5], [66, 5], [66, 14]], M.copper, 3);
    if (on) { p.light(48, 70, 34, 'blue'); p.sparks.push([48, 70]); } if (t >= 1) { p.block(38, 10, 20, 6, 4, M.gold); }
  },
  robot_station(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold, k = F(f), s = on ? [-.4, 0, .4, .1][f] : 0;
    p.block(5, 12, 86, 14, 8, M.dark, { rivets: true, seams: 3 }); for (const x of [6, 82]) { p.block(x, 34, 8, 60, 2, A, { rows: 6 }); p.hazard(x, 86, 8, 6); }
    p.rect(15, 34, 66, 56, M.dark[1]); for (let i = 0; i < 6; i++) p.vl(20 + i * 11, 34, 50, M.dark[2]); p.block(28, 82, 40, 14, 7, M.steel, { rivets: true });
    // the product: a half built robot
    p.block(40, 62, 16, 12, 3, M.white); p.block(43, 50, 10, 7, 3, M.white); p.rect(45, 55, 6, 2, on ? M.blue[5] : M.blue[2]); p.rect(41, 77, 5, 6, M.steel[3]); p.rect(50, 77, 5, 6, M.steel[3]); if (k > 1) p.block(57, 63, 4, 11, 2, A); if (k > 0) p.block(35, 63, 4, 11, 2, A);
    arm(p, 24, 82, -1.2 + s, -.3 - s, A, 20, 14); arm(p, 72, 82, -1.94 - s, -2.84 + s, A, 20, 14); arm(p, 48, 30, 1.57 + s, 1.57 - s, M.steel, 8, 6);
    p.window(14, 23, 14, 5, on); p.window(68, 23, 14, 5, on); p.text('ROBO', 41, 22, A[5]); p.beacon(10, 2, 12, on); p.beacon(83, 2, 12, on); if (on) { p.sparks.push([38, 66], [58, 66]); p.light(48, 64, 36, 'warm'); } if (t >= 1) p.block(32, 92, 32, 6, 3, M.gold);
  },
  semi_fab(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.purple, k = F(f);
    p.block(5, 18, 86, 74, 14, M.white, { rivets: true }); for (const x of [18, 40, 62]) { p.fan(x + 7, 25, 6, k * .4 + x); }
    p.inset(12, 40, 46, 34, M.purple[1]); if (on) { p.rect(12, 40, 46, 34, M.gold[2], 70); p.light(35, 58, 34, 'violet'); }
    p.block(28, 40, 14, 10, 0, M.dark); p.poly([[33, 50], [37, 50], [42, 66], [28, 66]], on ? A[4] : M.dark[2]); if (on) p.vl(35, 50, 16, A[6]); p.disc(35, 66, 13, M.dark[0], 5); p.disc(35, 66, 12, M.steel[4], 4); for (let i = -3; i <= 3; i++) { p.vl(35 + i * 3 + (k % 3) - 1, 63, 6, A[3]); } p.disc(35, 66, 4, on ? A[5] : M.steel[3], 1.6);
    p.block(63, 38, 24, 40, 0, M.dark, { rows: 3 }); p.screen(66, 42, 18, 8, on, M.blue, 5, f); for (let i = 0; i < 8; i++) p.rect(66 + (i % 4) * 5, 55 + (i >> 2) * 5, 3, 3, on && (i + k) % 3 ? [M.green, M.blue, M.gold][i % 3][4] : M.dark[2]); p.vent(66, 68, 18, 7);
    p.rect(5, 82, 86, 5, A[3]); p.hl(5, 82, 86, A[5]); p.block(12, 88, 46, 10, 4, M.steel, { seams: 3 }); p.pipe([[8, 18], [8, 8], [84, 8], [84, 18]], M.steel, 4); p.cyl(70, 0, 10, 18, M.blue, { bands: [5] }); p.lamp(14, 80, on, M.purple, 14, 'violet'); if (t >= 1) p.block(36, 2, 24, 6, 4, M.gold);
  },
};
