import { Game } from '../src/sim/game.js';
import { MACHINES } from '../src/data/machines.js';
import { routeBelt } from '../src/sim/path.js';
import { coarse } from '../src/sim/coarse.js';
const G = new Game().create({ seed: 'abc', tutorial: false });
G.S.money = G.S.money.add(1e6);
const R = G.region, dep = R.world.chunk(0, 0).deps[0];
console.log(R.world.chunk(0, 0).deps.map(d => [d.type, d.total, d.tiles.length, d.x.toFixed(1), d.y.toFixed(1)]));
const p = (id, x, y, r) => { const q = G.build.place(MACHINES[id], x, y, r); if (q.why) console.log(id, q.why); return q.e; };
const dr = p('drill', 3, 3, 1), fu = p('furnace', 3, 8, 0), se = p('seller', 9, 11, 0);
R.relink();
let q = routeBelt(R, dr, fu, false); console.log(q); G.build.layPlan(G.build.planRoute(dr, fu, q.tiles, q.side, 0)); R.relink();
q = routeBelt(R, fu, se, false); console.log(q); G.build.layPlan(G.build.planRoute(fu, se, q.tiles, q.side, 0));
for (let i = 0; i < 20 * 300; i++) G.update(1 / 20);
console.log('money', G.S.money.toString(), 'income', G.income().toString(), 'made', G.S.made.slice(0, 20).join(), dr.st, fu.st, se.st, R.power);
const m0 = G.S.st.earned; for (let i = 0; i < 300; i++) { coarse(R, 1); G.flush(); } console.log('coarse 300s', G.S.st.earned.sub(m0).toString(), G.income().toString());
for (const dt of [10, 60]) { const m = G.S.st.earned; for (let i = 0; i < 3600 / dt; i++) { coarse(R, dt); G.flush(); } console.log('coarse', dt, 'per s', G.S.st.earned.sub(m).num() / 3600); }
const js = JSON.stringify(G.serialize()); const H = new Game().load(JSON.parse(js)); console.log(js.length, JSON.stringify(H.serialize()) === JSON.stringify(G.serialize()));
