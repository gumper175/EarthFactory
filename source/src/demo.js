// The live factory behind the main menu. It is a real game instance with its own state, never saved.
import { Game } from './sim/game.js';
import { MACHINES } from './data/machines.js';
import { TECHS } from './data/research.js';
import { ITEM } from './data/items.js';
import { Big } from './core/big.js';
export function demoGame() {
  const G = new Game().create({ name: 'demo', seed: 'menu', tutorial: false }); G.quiet = true; const S = G.S, R = G.region;
  S.money = new Big(1, 60); for (const t of TECHS) if (!t.rep) S.tech[t.id] = 1; S.nextEvent = 1e12; S.queue = [];
  R.world.depAt = () => null; R.world.tileAt = () => 0; R.world.isWater = () => false; // a clean concrete yard
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) R.own(x, y);
  const feed = [], put = (id, x, y, r = 0, o = {}) => { const e = R.add(MACHINES[id], x, y, r, { tier: o.tier, lv: o.lv || 1, rc: o.rc, io: o.io }); if (o.feed) feed.push([e, ITEM[o.feed].n]); return e; };
  const run = (x, y, r, n, tier = 0) => { for (let i = 0; i < n; i++) { put('belt', x, y, r, { tier }); x += [1, 0, -1, 0][r]; y += [0, 1, 0, -1][r]; } };
  const row = (y, ore, ore2, a, b, lv) => { // raw -> metal -> parts -> sale, all on belts
    put('container', -10, y, 0, { feed: ore }); run(-8, y + 1, 0, 2); put(a, -6, y, 0, { lv }); run(-4, y, 0, 2); put(b[0], -2, y, 0, { rc: b[1], lv }); run(0, y, 0, 3); put(b[2], 3, y, 0, { rc: b[3], lv }); run(5, y + 1, 0, 3); put('seller', 8, y, 0);
  };
  row(0, 'copper_ore', 0, 'furnace', ['wire_mill', 'copper_wire', 'container', undefined], 12);
  row(5, 'iron_ore', 0, 'furnace', ['press', 'iron_plate', 'gear_maker', undefined], 1);
  row(10, 'copper_ore', 0, 'smelter', ['wire_mill', 'copper_wire', 'container', undefined], 26);
  row(-5, 'iron_ore', 0, 'smelter', ['press', 'iron_plate', 'gear_maker', undefined], 1);
  row(15, 'iron_ore', 0, 'furnace', ['press', 'iron_plate', 'gear_maker', undefined], 1);
  row(-10, 'copper_ore', 0, 'furnace', ['wire_mill', 'copper_wire', 'container', undefined], 1);
  for (const [x, y] of [[-13, 0], [-13, 5], [-13, 10], [11, 0], [11, 5], [11, 12], [-13, -6]]) put('generator', x, y);
  put('coal_plant', 12, 7, 0, { feed: 'coal' }); put('wind', 11, -5); put('wind', 14, -8); put('lab', 12, 2); put('transformer', 15, 12); put('chem_refinery', -17, 5); put('warehouse', -17, 10); put('oil_refinery', -17, 0);
  for (let y = -8; y <= 18; y += 5) for (const x of [-11, -4, 2, 10]) if (!R.at(x, y)) put('pole', x, y);
  let t = 0; const add = () => { for (const [e, n] of feed) { const c = e.d.role === 'store' ? 200 : 40; if (e.I[n] < c) { e.tot += c - e.I[n]; e.I[n] = c; } } };
  G.demo = dt => { t -= dt; if (t <= 0) { t = 2; add(); S.money = new Big(1, 60); } G.update(dt); };
  add(); for (let i = 0; i < 900; i++) G.demo(.05);
  return G;
}
