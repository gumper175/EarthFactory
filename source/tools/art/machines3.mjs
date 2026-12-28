// Logistics hubs, power equipment and facilities.
import { M, Pix } from './pix.mjs';
import { ACC, base, TOP } from './machines1.mjs';
const TAU = Math.PI * 2, F = f => Math.max(0, f);
const sign = (p, x, y, w, s, m = M.gold) => { p.rect(x - 1, y - 1, w + 2, 11, M.dark[0]); p.rect(x, y, w, 9, m[4]); p.hl(x, y, w, m[5]); p.hl(x, y + 8, w, m[2]); p.text(s, x + Math.round((w - s.length * 4 + 1) / 2), y + 2, M.dark[0]); };
export const S3 = {
  container(p, f, t) {
    base(p, 2, t); const A = t >= 2 ? ACC[t] : M.red;
    p.block(5, 26, 54, 38, 12, A, { rivets: true }); for (let i = 8; i < 56; i += 5) { p.vl(i, 40, 22, A[2]); p.vl(i + 1, 40, 22, A[4]); } for (let i = 10; i < 56; i += 8) p.vl(i, 28, 9, A[4]);
    p.rect(26, 40, 12, 23, M.dark[0]); p.rect(27, 41, 5, 21, M.steel[4]); p.rect(32, 41, 5, 21, M.steel[3]); p.vl(30, 46, 10, M.steel[6]); p.vl(34, 46, 10, M.steel[6]); p.hazard(5, 65, 54, 4); if (t >= 1) { p.block(16, 18, 32, 7, 4, M.gold); } else { p.crate(12, 14, 12); p.crate(26, 17, 10); }
  },
  warehouse(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.teal;
    p.poly([[4, 46], [48, 8], [92, 46], [92, 96], [4, 96]], M.dark[0]); p.rect(5, 46, 86, 49, M.steel[3]); p.poly([[5, 46], [48, 10], [91, 46]], A[3]); for (let i = 0; i < 9; i++) p.line(48, 10, 5 + i * 10.7, 46, A[i % 2 ? 2 : 4]); p.rect(3, 46, 90, 4, M.dark[0]); p.rect(4, 46, 88, 2, A[5]);
    for (let y = 56; y < 95; y += 6) p.hl(5, y, 86, M.steel[2]); for (const x of [12, 38, 64]) { p.inset(x, 62, 20, 32, M.dark[1]); for (let y = 62; y < 72; y += 2) p.hl(x, y, 20, M.steel[4]); p.crate(x + 2, 82, 9); p.crate(x + 11, 85, 7); if (x !== 38) p.crate(x + 6, 74, 8); p.lamp(x + 8, 55, on); }
    sign(p, 32, 32, 32, 'STORE'.slice(0, 5)); p.hazard(6, 98, 84, 3); if (t >= 1) { p.block(8, 38, 10, 5, 3, M.gold); p.block(78, 38, 10, 5, 3, M.gold); }
  },
  seller(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green;
    p.block(6, 28, 52, 38, 8, M.steel, { rivets: true }); p.rect(4, 26, 56, 9, M.dark[0]); for (let i = 0; i < 54; i++) p.vl(5 + i, 27, 7, (i >> 2) % 2 ? M.white[4] : A[3]); p.hl(5, 27, 54, M.white[6]);
    p.inset(10, 40, 24, 22, M.dark[1]); p.crate(12, 50, 11); p.crate(23, 53, 8); if (on) p.light(22, 48, 18, 'warm');
    p.block(39, 40, 15, 20, 0, M.dark); p.rect(41, 42, 11, 8, on ? M.green[1] : M.dark[1]); p.text('$', 45 + (on && f & 1 ? 0 : 0), 43, on ? M.green[5] : M.dark[4]); for (let i = 0; i < 6; i++) p.rect(41 + (i % 3) * 4, 53 + (i >> 1 & 1) * 3, 3, 2, M.steel[4]);
    p.disc(32, 17, 10, M.dark[0]); p.disc(32, 17, 9, M.gold[3]); p.disc(31.5, 16.5, 7.6, M.gold[4]); p.disc(31, 16, 5, M.gold[5]); p.text('$', 31, 15, M.gold[1]); p.vl(32, 26, 3, M.steel[5]); if (on) p.light(32, 17, 18, 'warm'); p.lamp(8, 60, on, M.green, 12, 'green'); if (t >= 1) p.rect(6, 63, 52, 3, M.gold[4]);
  },
  depot(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold;
    p.block(5, 40, 86, 52, 12, M.steel, { rivets: true, rows: 1 }); p.poly([[2, 52], [10, 40], [86, 40], [94, 52]], M.dark[0]); p.poly([[4, 51], [11, 41], [85, 41], [92, 51]], M.steel[4]); p.hl(11, 41, 74, M.steel[6]);
    p.poly([[12, 34], [16, 20], [32, 12], [36, 16], [24, 32]], M.dark[0]); p.disc(23, 23, 11, M.steel[4]); p.disc(24.5, 21.5, 9, M.steel[2]); p.disc(25.5, 20.5, 6.5, M.steel[3]); p.line(25, 20, 34, 10, M.steel[5]); p.disc(34, 10, 2, M.white[5]); p.block(18, 34, 10, 5, 2, M.dark);
    p.block(54, 30, 13, 9, 4, M.steel); p.fan(60, 39, 3.6, F(f) * .4); p.block(70, 30, 13, 9, 4, M.steel); p.fan(76, 39, 3.6, F(f) * .4 + .3); p.beacon(46, 22, 18, on);
    sign(p, 24, 56, 52, 'SHIPPING', A); p.window(10, 58, 8, 7, on); p.window(80, 58, 8, 7, on); p.window(10, 72, 8, 7, on);
    p.inset(26, 71, 48, 25, M.dark[1]); for (let y = 71; y < 76; y += 2) p.hl(26, y, 48, M.steel[4]); p.crate(28, 85, 11); p.crate(40, 85, 11); p.crate(33, 76, 9); p.crate(62, 84, 11); if (on) p.light(50, 84, 30, 'warm'); p.lamp(77, 72, on); p.hazard(6, 98, 84, 4); if (t >= 1) { p.rect(5, 52, 86, 2, M.gold[4]); }
  },
  loading_station(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.red;
    p.rect(8, 70, 80, 32, M.dark[1]); for (let i = 0; i < 80; i += 12) p.rect(10 + i, 85, 6, 2, M.gold[4]); p.block(6, 28, 84, 10, 10, A, { rivets: true, seams: 4 }); for (let i = 0; i < 84; i += 14) p.rect(6 + i, 38, 7, 10, M.white[5]); p.hl(6, 47, 84, M.dark[0]);
    for (const x of [8, 82]) { p.rect(x - 1, 48, 8, 44, M.dark[0]); p.rect(x, 48, 6, 42, M.steel[4]); p.vl(x, 48, 42, M.steel[6]); p.hazard(x, 80, 6, 10); } p.rect(16, 50, 64, 20, M.dark[2]); for (const x of [18, 32, 64]) p.crate(x, 58, 12); p.crate(38, 48, 10); p.crate(50, 60, 10); sign(p, 34, 16, 28, 'TRUCK'); p.vl(40, 27, 3, M.steel[4]); p.vl(56, 27, 3, M.steel[4]);
    p.lamp(24, 50, on); p.lamp(68, 50, on); if (on) p.light(48, 76, 30, 'warm'); if (t >= 1) p.rect(6, 26, 84, 2, M.gold[5]);
  },
  drone_port(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue;
    p.block(6, 34, 52, 26, 24, M.steel, { rivets: true, t: 3 }); p.disc(32, 46, 21, M.dark[0], 10); p.disc(32, 46, 20, M.dark[2], 9); p.disc(32, 46, 17, A[3], 7.4); p.disc(32, 46, 15, M.dark[2], 6.2); p.rect(26, 42, 3, 9, M.white[5]); p.rect(35, 42, 3, 9, M.white[5]); p.rect(26, 45, 12, 2, M.white[5]);
    for (let i = 0; i < 4; i++) { const x = [10, 52, 10, 52][i], y = [37, 37, 54, 54][i], o = on && (F(f) + i) % 2; p.rect(x, y, 3, 3, o ? A[5] : A[2]); if (o) p.light(x + 1, y + 1, 12, 'blue'); }
    p.block(10, 62, 44, 8, 0, M.dark); p.screen(14, 64, 12, 4, on, M.blue, 1, f); p.vent(32, 63, 18, 5); p.rect(8, 12, 3, 24, M.dark[0]); p.vl(9, 12, 24, M.steel[5]); p.poly([[11, 13], [20, 16], [11, 20]], A[4]); if (t >= 1) p.rect(6, 60, 52, 2, M.gold[4]);
  },
  rail_terminal(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green;
    for (const y of [82, 94]) { for (let i = 6; i < 90; i += 6) p.rect(i, y - 2, 4, 8, M.brown[2]); p.rect(4, y - 1, 88, 1, M.steel[6]); p.rect(4, y + 4, 88, 1, M.steel[5]); }
    p.block(6, 38, 84, 26, 8, M.rust, { rivets: true }); p.poly([[2, 44], [14, 22], [82, 22], [94, 44]], M.dark[0]); p.poly([[4, 43], [15, 23], [81, 23], [92, 43]], A[3]); for (let i = 0; i < 9; i++) p.line(18 + i * 7.5, 23, 8 + i * 10, 43, A[i % 2 ? 2 : 4]); p.hl(15, 23, 66, A[6]);
    p.rect(40, 4, 16, 20, M.dark[0]); p.rect(41, 5, 14, 18, M.rust[4]); p.disc(48, 13, 5.5, M.white[5]); p.line(48, 13, 48, 9, M.dark[0]); p.line(48, 13, 51, 13, M.dark[0]); if (on) p.light(48, 13, 16, 'warm');
    for (const x of [12, 26, 60, 74]) p.window(x, 50, 9, 9, on); p.inset(40, 50, 16, 21, M.dark[1]); sign(p, 34, 64, 28, 'CARGO', M.gold); p.block(6, 72, 84, 4, 4, M.steel, { seams: 7 }); p.lamp(8, 66, on, M.red, 14, 'red'); p.lamp(84, 66, on, M.green, 14, 'green'); if (t >= 1) p.rect(4, 43, 88, 2, M.gold[4]);
  },
  harbor(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.copper, k = on ? [0, 4, 8, 4][f] : 0;
    p.rect(6, 84, 84, 18, M.brown[2]); for (let i = 6; i < 90; i += 7) { p.vl(i, 84, 18, M.brown[1]); p.vl(i + 1, 84, 18, M.brown[4]); } for (const x of [10, 44, 80]) { p.cyl(x, 92, 6, 12, M.dark, { bands: [2], bm: M.gold }); }
    p.poly([[22, 86], [30, 10], [38, 10], [46, 86], [40, 86], [34, 26], [28, 86]], M.dark[0]); p.poly([[24, 85], [31, 12], [33, 12], [27, 85]], A[5]); p.poly([[42, 85], [35, 12], [37, 12], [45, 85]], A[3]); for (const y of [34, 50, 66]) p.rect(29 - (y - 34) / 9, y, 11 + (y - 34) / 4.5, 2, A[4]);
    p.rect(10, 8, 80, 7, M.dark[0]); p.rect(11, 9, 78, 5, A[4]); p.hl(11, 9, 78, A[6]); for (let i = 13; i < 88; i += 5) p.line(i, 13, i + 3, 10, A[2]); p.block(26, 14, 16, 9, 3, A); p.glass(29, 19, 10, 5); p.block(8, 12, 12, 10, 3, M.dark);
    p.vl(70 - k, 15, 24 + k, M.steel[5]); p.vl(74 - k, 15, 24 + k, M.steel[5]); p.block(60 - k, 39 + k, 24, 11, 4, M.blue, { seams: 4 }); p.block(54, 68, 32, 12, 5, M.red, { seams: 6 }); p.block(58, 56, 0, 0, 0, M.red); p.beacon(86, 0, 8, on, M.red, 'red'); p.lamp(12, 76, on); if (on) p.light(60, 70, 26, 'warm'); if (t >= 1) p.rect(6, 82, 84, 2, M.gold[4]);
  },
  airfield(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.rect(5, 66, 86, 38, M.coal[2]); p.frame(5, 66, 86, 38, M.dark[5]); for (let i = 10; i < 86; i += 14) p.rect(i, 84, 8, 2, M.white[5]); for (let i = 0; i < 6; i++) { p.rect(8, 70 + i * 5, 6, 2, M.white[4]); } for (let i = 0; i < 6; i++) for (const y of [67, 101]) { const o = on && (i + k) % 3 === 0; p.rect(10 + i * 15, y, 2, 2, o ? M.gold[6] : M.gold[2]); if (o) p.light(11 + i * 15, y + 1, 10, 'warm'); }
    p.block(8, 40, 50, 18, 8, M.steel, { rivets: true }); p.poly([[5, 46], [16, 30], [50, 30], [61, 46]], M.dark[0]); p.poly([[7, 45], [17, 31], [49, 31], [59, 45]], M.white[4]); p.hl(17, 31, 32, M.white[6]); for (let i = 0; i < 4; i++) p.line(22 + i * 8, 31, 16 + i * 12, 45, M.white[3]); p.inset(16, 50, 34, 16, M.dark[1]); p.poly([[33, 52], [36, 58], [44, 62], [36, 62], [33, 65], [30, 62], [22, 62], [30, 58]], M.white[5]);
    p.block(70, 26, 12, 34, 2, M.white, { rows: 4 }); p.poly([[64, 26], [66, 12], [86, 12], [88, 26]], M.dark[0]); p.poly([[66, 25], [68, 13], [84, 13], [86, 25]], A[3]); p.hl(68, 13, 16, A[6]); p.line(72, 24, 78, 14, A[5]); p.block(68, 6, 16, 3, 3, M.steel); if (k % 2) p.rect(70, 1, 12, 3, M.red[4]); else p.rect(74, 1, 5, 3, M.red[4]); if (on) p.light(76, 18, 22, 'blue'); if (t >= 1) p.rect(8, 58, 50, 2, M.gold[4]);
  },
  mast(p, f, t) {
    base(p, 2, 0); const on = f >= 0;
    p.poly([[18, 72], [29, 6], [35, 6], [46, 72], [41, 72], [32, 18], [23, 72]], M.dark[0]); p.poly([[20, 71], [30, 8], [32, 8], [24, 71]], M.steel[5]); p.poly([[44, 71], [34, 8], [32, 8], [40, 71]], M.steel[3]); for (let y = 24; y < 70; y += 11) { const w = 4 + (y - 8) / 5.4; p.line(32 - w, y, 32 + w, y + 9, M.steel[3]); p.line(32 + w, y, 32 - w, y + 9, M.steel[4]); }
    for (const y of [12, 22]) { p.rect(12, y - 1, 40, 5, M.dark[0]); p.rect(13, y, 38, 3, M.steel[4]); p.hl(13, y, 38, M.steel[6]); for (const x of [14, 47]) { p.rect(x - 1, y + 3, 5, 6, M.dark[0]); p.rect(x, y + 3, 3, 4, M.teal[5]); } } p.block(8, 54, 16, 14, 4, M.dark); p.poly([[17, 58], [13, 63], [16, 63], [14, 68], [20, 61], [17, 61], [19, 58]], M.gold[5]); p.beacon(30, 0, 8, true, M.red, 'red'); p.light(16, 62, 16, 'warm');
  },
  generator(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.gold, k = F(f), j = on ? k & 1 : 0;
    p.cyl(44, 6, 8, 24, M.dark, { hole: true, bands: [6], bm: M.copper }); p.smoke.push([48, 6]);
    p.block(5, 28 - j, 54, 34 + j, 9, A, { rivets: true, seams: 1 }); p.vent(10, 42 - j, 18, 18, M.steel); p.fan(43, 50 - j, 9, k * .4); p.rect(5, 61, 54, 5, M.dark[0]); p.rect(6, 62, 52, 3, M.dark[3]); p.block(8, 22 - j, 20, 5, 4, M.steel); p.lamp(33, 36, on); p.screen(31, 60, 0, 0, on); p.block(12, 64, 8, 5, 1, M.dark); p.block(44, 64, 8, 5, 1, M.dark); p.poly([[20, 29 - j], [16, 34 - j], [19, 34 - j], [17, 37 - j], [23, 32 - j], [20, 32 - j], [22, 29 - j]], M.dark[0]); if (on) p.light(43, 50, 18, 'warm'); if (t >= 1) p.cyl(30, 12, 8, 18, M.gold, { hole: true });
  },
  coal_plant(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.red;
    for (const x of [58, 74]) { p.cyl(x, 0, 13, 60, M.stone, { cap: 3, hole: true, bands: [6, 16, 26], bm: A }); p.smoke.push([x + 6, 0]); } p.block(6, 50, 84, 44, 12, M.steel, { rivets: true, seams: 3 });
    p.poly([[8, 26], [40, 26], [32, 50], [16, 50]], M.dark[0]); p.poly([[10, 27], [38, 27], [31, 49], [17, 49]], M.steel[3]); p.poly([[10, 27], [38, 27], [36, 33], [12, 33]], M.dark[1]); p.rocks(13, 25, 22, 5, M.coal, 5, 8); p.hl(9, 26, 30, M.steel[6]);
    for (const x of [12, 40]) { p.poly([[x - 1, 90], [x - 1, 72], [x + 4, 67], [x + 16, 67], [x + 21, 72], [x + 21, 90]], M.dark[0]); if (on) p.flame(x, 73, 20, 16, f + x); else p.rect(x, 73, 20, 16, M.dark[1]); for (let i = 3; i < 20; i += 4) p.vl(x + i, 73, 16, M.dark[0]); if (on) p.light(x + 10, 82, 30, 'fire'); }
    p.tube(66, 72, 22, 16, M.blue, { bands: [3, 16], bm: M.steel }); p.gear(66, 80, 6, F(f) * TAU / 32, M.gold, { n: 8 }); p.pipe([[46, 50], [46, 40], [60, 40]], M.copper, 4); p.block(8, 92, 80, 8, 3, M.dark); p.window(68, 63, 18, 4, on); if (t >= 1) p.rect(6, 62, 84, 2, M.gold[4]);
  },
  gas_plant(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.cyl(70, 4, 14, 60, M.white, { cap: 3, hole: true, bands: [8, 18], bm: A }); p.smoke.push([77, 4, .5]); for (const x of [8, 30]) { p.disc(x + 10, 34, 13, M.dark[0]); p.disc(x + 10, 34, 12, M.white[3]); p.disc(x + 9, 33, 10, M.white[4]); p.disc(x + 7, 30, 6, M.white[5]); p.rect(x - 2, 33, 24, 3, A[3]); p.rect(x, 44, 3, 12, M.steel[4]); p.rect(x + 17, 44, 3, 12, M.steel[4]); }
    p.block(6, 54, 84, 40, 9, M.steel, { rivets: true, seams: 2 }); p.tube(10, 68, 48, 20, M.dark, { bands: [6, 20, 34], bm: A }); p.disc(58, 78, 11, M.dark[0]); p.fan(58, 78, 10, k * .4, M.steel); if (on) { p.rect(6, 74, 5, 8, M.blue[4]); p.rect(6, 76, 5, 4, M.blue[6]); p.light(10, 78, 24, 'blue'); }
    p.block(74, 68, 13, 20, 0, M.dark, { rows: 3 }); p.screen(76, 71, 9, 6, on, M.green, 1, f); p.pipe([[20, 46], [20, 58]], M.copper, 3); p.pipe([[42, 46], [42, 58]], M.copper, 3); p.lamp(78, 82, on, M.blue, 16, 'blue'); p.hazard(8, 96, 80, 4); if (t >= 1) p.rect(6, 63, 84, 2, M.gold[4]);
  },
  solar(p, f, t) {
    base(p, 2, t); const A = t >= 2 ? ACC[t] : M.blue;
    for (const [x, y] of [[7, 22], [33, 22], [7, 45], [33, 45]]) { p.rect(x + 9, y + 15, 5, 7, M.dark[0]); p.vl(x + 11, y + 15, 7, M.steel[5]); p.poly([[x + 2, y], [x + 24, y], [x + 22, y + 18], [x, y + 18]], M.dark[0]); p.poly([[x + 3, y + 1], [x + 23, y + 1], [x + 21, y + 17], [x + 1, y + 17]], A[2]); for (let i = 0; i < 4; i++) p.line(x + 3 + i * 6, y + 1, x + 1 + i * 6, y + 17, M.steel[4]); for (let j = 0; j < 3; j++) p.hl(x + 2, y + 6 + j * 5, 20, A[1]); p.line(x + 6, y + 13, x + 16, y + 2, A[4]); p.line(x + 7, y + 14, x + 18, y + 2, A[5]); p.hl(x + 3, y + 1, 20, M.white[5]); } p.block(27, 64, 10, 5, 2, M.steel); p.lamp(30, 63, f >= 0, M.green, 10, 'green'); if (t >= 1) p.rect(6, 20, 52, 2, M.gold[4]);
  },
  wind(p, f, t) {
    base(p, 2, t); const A = t >= 2 ? ACC[t] : M.red, a = F(f) * TAU / 12 + .3;
    p.poly([[28, 72], [30, 24], [34, 24], [36, 72]], M.dark[0]); p.poly([[29, 71], [31, 24], [32, 24], [32, 71]], M.white[6]); p.poly([[32, 71], [32, 24], [33, 24], [35, 71]], M.white[3]); p.block(24, 62, 16, 8, 4, M.steel); p.block(28, 20, 9, 5, 3, M.white);
    for (let i = 0; i < 3; i++) { const q = a + i * TAU / 3, c = Math.cos(q), s = Math.sin(q), n = [-s, c], L = 21; const P = (r, w) => [32 + c * r + n[0] * w, 22 + s * r + n[1] * w]; p.poly([P(2, -2.4), P(9, -3.4), P(L + 1, -.8), P(L + 1, 1.6), P(2, 2.4)], M.dark[0]); p.poly([P(3, -1.2), P(9, -2.2), P(L, 0), P(3, 1.2)], M.white[5]); p.line(...P(L - 5, 0), ...P(L - 1, 0), A[4]); } p.disc(32, 22, 4, M.dark[0]); p.disc(32, 22, 3, M.steel[5]); p.lamp(44, 62, f >= 0, M.red, 12, 'red'); if (t >= 1) p.block(8, 60, 12, 8, 4, M.gold);
  },
  hydro(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.blue, k = F(f);
    p.block(6, 24, 84, 60, 12, M.stone, { rivets: true }); for (let i = 0; i < 3; i++) { const x = 12 + i * 26; p.poly([[x, 86], [x, 52], [x + 5, 46], [x + 15, 46], [x + 20, 52], [x + 20, 86]], M.dark[0]); p.rect(x + 1, 52, 18, 34, on ? A[2] : M.dark[1]); if (on) for (let q = 0; q < 18; q += 3) for (let y = 0; y < 34; y += 1) if ((y + k * 3 + q * 5) % 12 < 6) p.set(x + 1 + q, 52 + y, A[(y + q) % 3 ? 5 : 6]); if (on) p.light(x + 10, 76, 22, 'blue'); }
    for (let i = 0; i < 80; i++) { const y = 86 + Math.round(Math.sin(i * .5 + k * 1.6) * 1.3); p.rect(8 + i, y, 1, 18 - (y - 86), A[3]); p.set(8 + i, y, M.white[6]); if ((i * 7 + k * 3) % 11 === 0) p.hl(8 + i, y + 6 + i % 6, 3, A[5]); }
    for (const x of [18, 44, 70]) { p.cyl(x - 4, 8, 16, 22, A, { cap: 4, bands: [6], bm: M.gold }); p.rect(x + 2, 3, 4, 7, M.dark[0]); p.vl(x + 3, 4, 6, M.steel[6]); } p.lamp(8, 40, on, M.blue); p.lamp(86, 40, on, M.blue); if (t >= 1) p.rect(6, 36, 84, 2, M.gold[4]);
  },
  nuclear(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, k = F(f);
    for (let y = 0; y < 72; y++) { const u = y / 72, r = 15 + 9 * Math.pow(Math.abs(u - .35) / .65, 1.6); p.set(66 - r - 1, 8 + y, M.dark[0]); p.set(66 + r + 1, 8 + y, M.dark[0]); for (let x = -r; x <= r; x++) { const v = (x + r) / (2 * r); p.set(66 + x, 8 + y, M.white[v < .12 ? 2 : v < .35 ? 5 : v < .6 ? 4 : v < .85 ? 3 : 2]); } } p.disc(66, 9, 17, M.dark[0], 4); p.disc(66, 9, 15, M.dark[1], 3); p.rect(48, 26, 36, 4, M.red[3]); p.smoke.push([60, 8, 1.4], [72, 8, 1.4]);
    p.poly([[6, 92], [6, 56], [12, 42], [24, 36], [36, 42], [42, 56], [42, 92]], M.dark[0]); p.poly([[7, 91], [7, 56], [13, 43], [24, 37], [35, 43], [41, 56], [41, 91]], M.white[4]); p.poly([[7, 91], [7, 56], [13, 43], [20, 39], [17, 56], [17, 91]], M.white[6]); p.rect(7, 60, 34, 3, M.gold[4]);
    p.disc(24, 76, 9, M.dark[0]); p.disc(24, 76, 8, on ? M.gold[4] : M.gold[2]); for (let i = 0; i < 3; i++) { const a = i * TAU / 3 - 1.57; p.poly([[24, 76], [24 + Math.cos(a - .5) * 7, 76 + Math.sin(a - .5) * 7], [24 + Math.cos(a + .5) * 7, 76 + Math.sin(a + .5) * 7]], M.dark[0]); } p.disc(24, 76, 1.6, M.gold[5]);
    p.block(40, 78, 50, 16, 7, M.steel, { rivets: true, seams: 2 }); p.window(46, 89, 16, 5, on, on ? A : M.hot); if (on) { p.light(54, 90, 30, 'green'); p.light(24, 60, 26, 'green'); } p.screen(70, 89, 14, 6, on, M.green, 2, f); p.pipe([[36, 70], [48, 70], [48, 78]], M.copper, 4); p.lamp(10, 48, on && k & 1, M.red, 18, 'red'); p.hazard(6, 98, 84, 4); if (t >= 1) p.rect(7, 88, 34, 3, M.gold[4]);
  },
  battery(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, k = F(f);
    for (const x of [6, 34]) { p.block(x, 24, 24, 42, 8, M.dark, { rivets: true }); p.rect(x + 5, 20, 5, 5, M.dark[0]); p.rect(x + 6, 20, 3, 4, M.copper[4]); p.rect(x + 14, 20, 5, 5, M.dark[0]); p.rect(x + 15, 20, 3, 4, M.steel[5]); p.inset(x + 5, 36, 14, 24, M.dark[0]); for (let i = 0; i < 5; i++) { const o = on ? i <= k + 1 : false; p.rect(x + 6, 55 - i * 5, 12, 4, o ? A[4] : M.dark[2]); if (o) p.hl(x + 6, 55 - i * 5, 12, A[6]); } if (on) p.light(x + 12, 48, 18, 'green'); } p.pipe([[8, 20], [8, 12], [52, 12], [52, 20]], M.copper, 3); p.hazard(8, 67, 48, 3); if (t >= 1) p.block(26, 8, 12, 6, 3, M.gold);
  },
  transformer(p, f, t) {
    base(p, 2, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.steel, k = F(f);
    p.block(8, 36, 48, 30, 7, A, { rivets: true }); for (let i = 0; i < 9; i++) { p.vl(12 + i * 5, 45, 18, A[1]); p.vl(13 + i * 5, 45, 18, A[5]); } for (const x of [12, 27, 42]) { for (let j = 0; j < 5; j++) { p.rect(x - (j % 2), 17 + j * 4, 9 + (j % 2) * 2, 4, M.dark[0]); p.rect(x + 1 - (j % 2), 18 + j * 4, 7 + (j % 2) * 2, 2, M.copper[j % 2 ? 5 : 3]); } p.disc(x + 4, 14, 4, M.dark[0]); p.disc(x + 4, 14, 3, M.gold[4]); p.set(x + 3, 13, M.gold[6]); }
    if (on) { const y = 13; const x0 = k % 2 ? 19 : 34; let px = x0, py = y; for (let i = 1; i < 6; i++) { const nx = x0 + i * 1.8, ny = y + ((i * 7 + k * 3) % 5) - 2; p.line(px, py, nx, ny, M.blue[6]); px = nx; py = ny; } p.light(31, 14, 24, 'blue'); } p.hazard(8, 67, 48, 3); p.lamp(10, 60, on, M.blue, 10, 'blue'); if (t >= 1) { p.rect(8, 42, 48, 2, M.gold[4]); }
  },
  lab(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.purple, k = F(f);
    p.block(5, 40, 86, 52, 12, M.white, { rivets: true, seams: 1 }); p.rect(5, 82, 86, 5, A[3]); p.hl(5, 82, 86, A[5]);
    p.disc(32, 34, 22, M.dark[0], 20); p.rect(9, 35, 46, 12, M.dark[0]); p.disc(32, 34, 21, M.blue[2], 19); p.rect(11, 35, 42, 8, M.blue[2]); p.disc(28, 28, 11, M.blue[3], 9); p.disc(24, 24, 5, M.blue[5], 4); for (const x of [18, 32, 46]) p.vl(x, 17 + Math.abs(x - 32) / 2, 27 - Math.abs(x - 32) / 2, M.steel[5]); p.hl(11, 34, 42, M.steel[5]); if (on) p.light(32, 32, 30, 'blue');
    p.rect(66, 14, 6, 28, M.dark[0]); p.rect(67, 15, 4, 26, M.steel[4]); p.disc(72, 14, 10, M.dark[0], 9); p.disc(72, 14, 9, M.white[4], 8); p.disc(74, 12, 6, M.white[2], 5); p.line(74, 12, 82, 4, M.steel[5]); p.rect(81, 2, 3, 3, on && k & 1 ? M.red[5] : M.red[2]);
    p.inset(12, 58, 34, 20, M.dark[1]); for (const [x, m, q] of [[15, M.purple, 0], [26, M.green, 1], [37, M.copper, 2]]) { p.rect(x + 2, 61, 3, 5, M.white[4]); p.poly([[x + 2, 65], [x + 5, 65], [x + 8, 76], [x - 1, 76]], m[on ? 4 : 2]); p.hl(x, 75, 7, m[2]); if (on) { p.set(x + 3, 72 - ((k + q) % 4) * 2, m[6]); p.light(x + 3, 72, 12, ['violet', 'green', 'warm'][q]); } }
    p.screen(54, 60, 30, 14, on, M.green, 2, f); p.window(54, 77, 8, 3, on, M.blue); p.window(66, 77, 8, 3, on, M.blue); p.window(78, 77, 6, 3, on, M.blue); p.block(38, 88, 20, 8, 3, M.dark); p.lamp(8, 54, on, M.purple, 14, 'violet'); if (t >= 1) p.rect(5, 52, 86, 2, M.gold[4]);
  },
  recycler(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.green, k = F(f), a = k * TAU / 32;
    p.poly([[6, 12], [46, 12], [40, 38], [12, 38]], M.dark[0]); p.poly([[8, 13], [44, 13], [39, 37], [13, 37]], A[2]); p.poly([[8, 13], [44, 13], [42, 20], [10, 20]], M.dark[1]); p.rocks(12, 11, 28, 6, M.rust, 3 + k, 9); p.hl(7, 12, 38, A[6]); p.block(5, 38, 86, 54, 10, A, { rivets: true, seams: 3 });
    p.inset(12, 54, 34, 24, M.dark[0]); p.gear(22, 66, 9, a, M.steel, { n: 8, ol: false }); p.gear(37, 66, 9, -a + .3, M.steel, { n: 8, ol: false }); p.disc(70, 66, 15, M.dark[0]); p.disc(70, 66, 14, M.white[4]); for (let i = 0; i < 3; i++) { const q = i * TAU / 3 - 1.57 + a; p.poly([[70 + Math.cos(q) * 11, 66 + Math.sin(q) * 11], [70 + Math.cos(q + 1.1) * 11, 66 + Math.sin(q + 1.1) * 11], [70 + Math.cos(q + 1.1) * 6, 66 + Math.sin(q + 1.1) * 6], [70 + Math.cos(q) * 6, 66 + Math.sin(q) * 6]], M.green[3]); const h = q + 1.45; p.poly([[70 + Math.cos(q + .95) * 13, 66 + Math.sin(q + .95) * 13], [70 + Math.cos(h) * 8.5, 66 + Math.sin(h) * 8.5], [70 + Math.cos(q + .95) * 4, 66 + Math.sin(q + .95) * 4]], M.green[3]); }
    p.cyl(74, 8, 12, 34, M.steel, { hole: true, bands: [8, 18], bm: A }); p.smoke.push([80, 8, .4]); p.block(12, 84, 70, 12, 4, M.dark, { seams: 5 }); p.lamp(50, 50, on, M.green, 16, 'green'); if (on) { p.sparks.push([30, 66]); p.light(30, 66, 26, 'warm'); } if (t >= 1) p.rect(5, 48, 86, 2, M.gold[4]);
  },
  treatment(p, f, t) {
    base(p, 3, t); const on = f >= 0, A = t >= 2 ? ACC[t] : M.teal, k = F(f);
    for (const [x, y, r] of [[26, 34, 21], [70, 34, 21]]) { p.disc(x, y + 10, r + 1, M.dark[0], 13); p.rect(x - r, y, 2 * r, 10, M.steel[2]); p.disc(x, y + 9, r, M.steel[3], 12); p.disc(x, y, r + 1, M.dark[0], 13); p.disc(x, y, r, M.steel[5], 12); p.disc(x, y, r - 3, on ? (x < 40 ? M.brown[3] : M.blue[3]) : M.dark[2], 9.6); const c = x < 40 ? M.brown : M.blue; if (on) for (let i = 0; i < 5; i++) { const q = i * 1.3 + k * .5; p.hl(x + Math.cos(q) * (r - 9) - 2, y + Math.sin(q) * 6, 5, c[5]); } const q = k * TAU / 16; p.line(x - Math.cos(q) * (r - 4), y - Math.sin(q) * 8, x + Math.cos(q) * (r - 4), y + Math.sin(q) * 8, M.steel[6]); p.disc(x, y, 3, M.dark[0]); p.disc(x, y, 2, M.gold[4]); }
    p.block(6, 60, 84, 34, 9, M.white, { rivets: true, seams: 4 }); p.rect(6, 84, 84, 4, A[3]); p.glass(12, 73, 16, 9, M.brown); p.glass(34, 73, 16, 9, M.gold); p.glass(56, 73, 16, 9, M.blue); p.poly([[82, 72], [87, 80], [82, 84], [77, 80]], M.blue[4]); p.pipe([[26, 52], [26, 62]], M.copper, 4); p.pipe([[70, 52], [70, 62]], M.blue, 4); p.pipe([[44, 38], [52, 38]], A, 4); p.lamp(46, 62, on, M.green, 16, 'green'); if (on) p.light(64, 78, 20, 'blue'); p.block(20, 96, 56, 5, 2, M.dark); if (t >= 1) p.rect(6, 69, 84, 2, M.gold[4]);
  },
};
// ---- one tile parts: drawn on 32x44 canvases, floor line at the bottom ------------------------------------
const T1 = TOP[1];
export const TIERC = [M.gold, M.red, M.blue, M.purple];
export const S0 = {
  pole(p) {
    const y = T1; p.rect(8, y + 26, 18, 3, M.dark[0], 110); p.block(9, y + 19, 14, 5, 5, M.dark); p.rect(13, 2, 6, y + 20, M.dark[0]); p.rect(14, 3, 4, y + 18, M.brown[3]); p.vl(14, 3, y + 18, M.brown[5]); p.vl(17, 3, y + 18, M.brown[2]);
    for (const q of [6, 13]) { p.rect(4, q - 1, 24, 5, M.dark[0]); p.rect(5, q, 22, 3, M.steel[4]); p.hl(5, q, 22, M.steel[6]); } for (const x of [5, 24]) { p.rect(x - 1, 1, 5, 6, M.dark[0]); p.rect(x, 2, 3, 4, M.teal[5]); p.set(x, 2, M.teal[6]); } p.rect(14, 24, 4, 3, M.gold[4]); p.light(16, 25, 12, 'warm');
  },
};
function hood(p, tier, icon) { const y = T1 - 6; p.rect(3, y + 34, 27, 3, M.dark[0], 110); p.block(3, y + 2, 26, 19, 13, M.steel, { rivets: true }); const m = TIERC[tier]; p.rect(3, y + 14, 26, 2, m[4]); p.hl(3, y + 14, 26, m[6]); p.hazard(5, y + 30, 22, 3, 0, m[4]); icon(p, y, m); }
export function junction(kind, r, tier) { // splitter, merger, sorter seen from above with direction arrows on the roof
  const p = new Pix(32, 32 + T1);
  hood(p, tier, (p, y, m) => {
    const g = new Pix(13, 13), A = m[5], D = M.dark[0]; // icon drawn heading east, then rotated
    if (kind === 'splitter') { g.rect(0, 5, 7, 3, D); g.rect(5, 1, 3, 11, D); for (const q of [1, 5, 10]) { g.rect(7, q, 3, 2, D); g.poly([[9, q - 2], [13, q + 1], [9, q + 4]], D); } g.hl(1, 6, 6, A); g.vl(6, 2, 9, A); g.hl(7, 2, 3, A); g.hl(7, 6, 4, A); g.hl(7, 10, 3, A); }
    if (kind === 'merger') { g.rect(0, 1, 6, 3, D); g.rect(0, 5, 6, 3, D); g.rect(0, 9, 6, 3, D); g.rect(4, 1, 3, 11, D); g.rect(6, 5, 4, 3, D); g.poly([[8, 2], [13, 6.5], [8, 11]], D); g.hl(1, 2, 5, A); g.hl(1, 6, 9, A); g.hl(1, 10, 5, A); g.vl(5, 2, 9, A); g.vl(9, 5, 3, A); g.vl(10, 5, 3, A); }
    if (kind === 'sorter') { g.poly([[1, 1], [1, 12], [7, 8], [7, 5]], D); g.rect(6, 5, 4, 3, D); g.poly([[9, 3], [13, 6.5], [9, 10]], D); g.poly([[2, 3], [2, 10], [6, 7], [6, 6]], A); g.hl(6, 6, 5, A); }
    let q = g; for (let i = 0; i < r; i++) q = q.rot(); p.draw(q, 10, y + 2 + (r & 1 ? 0 : 0));
    p.rect(11, y + 21, 10, 6, D); p.rect(12, y + 22, 8, 4, M.dark[2]); p.rect(13, y + 23, 2, 2, M.green[4]); p.rect(17, y + 23, 2, 2, m[4]);
  }); p.light(16, T1 + 18, 10, 'warm'); return p;
}
