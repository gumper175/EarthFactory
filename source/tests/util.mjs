import { Game } from '../src/sim/game.js'; import { MACHINES } from '../src/data/machines.js'; import { TECHS } from '../src/data/research.js'; import { ITEM, ITEMS } from '../src/data/items.js'; import { Big } from '../src/core/big.js'; import { routeBelt } from '../src/sim/path.js'; import { NI, BELTY } from '../src/sim/region.js';
export { Game, MACHINES, ITEM, ITEMS, Big, NI, TECHS, BELTY };
export const N = id => ITEM[id].n;
export function lab({ rich = true, tech = true, flat = true, hard = false, seed = 'lab', own = 3 } = {}) { // open concrete yard for machine tests
  const G = new Game().create({ seed, hard, tutorial: false, now: 1e12 }); if (rich) G.S.money = Big.of(1e30); if (tech) for (const t of TECHS) if (!t.rep) G.S.tech[t.id] = 1; G.S.nextEvent = 1e15; G.bump(); G.calcFx(); G.region.topo++; if (flat) flatten(G.region); for (let x = -own; x <= own; x++) for (let y = -own; y <= own; y++) G.region.own(x, y); return G;
}
export function flatten(R) { R.world.depAt = () => null; R.world.tileAt = () => 0; R.world.isWater = () => false; }
export const put = (G, id, x, y, r = 0, o = {}) => { const q = G.build.place(MACHINES[id], x, y, r, o); if (!q.e) throw new Error(`${id} at ${x},${y}: ${q.why}`); return q.e; };
export const line = (G, x, y, r, n, tier = 0) => { const l = []; for (let i = 0; i < n; i++) { l.push(put(G, 'belt', x, y, r, { tier })); x += [1, 0, -1, 0][r]; y += [0, 1, 0, -1][r]; } return l; };
export const link = (G, a, b, tier = 0) => { const r = routeBelt(G.region, a, b, !!G.S.tech.undergrounds); if (r.why) throw new Error('route: ' + r.why); const p = G.build.planRoute(a, b, r.tiles, r.side, tier), q = G.build.layPlan(p); if (q.why) throw new Error('lay: ' + q.why); return p; };
export const run = (G, s) => { for (let i = 0; i < Math.round(s * 20); i++) { if (G.fxDirty) G.calcFx(); G.region.tick(); G.transport.tick(.05); G.flush(); } };
export const fill = (e, id, q) => { e.I[N(id)] += q; e.tot += q; };
export const total = (R, id) => { const n = N(id); let t = 0; for (const e of R.ents.values()) { if (BELTY[e.d.role]) { for (let i = 0; i < e.bn; i++) if (e.it[i] === n) t++; } else t += e.I[n] + e.O[n]; } return t; };
export const power = (G, x, y) => { const f = G.calcFx; G.calcFx = function () { f.call(this); this.fx.trafo = 1e6; }; G.calcFx(); put(G, 'pole', x, y); const g = put(G, 'generator', x + 1, y - 2); g.lv = 3000; G.region.fxv = -1; }; // strong local supply
export const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(1e-9, Math.abs(b));
