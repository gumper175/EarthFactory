// Optional guide. It watches real actions; pressing "next" is never enough and nothing is blocked meanwhile.
import { h, ic } from './ui/dom.js';
import { ITEM } from './data/items.js';
import { BELTY } from './sim/region.js';
const near = (G, type) => { let b = null, bd = 1e9; const R = G.region; for (const [cx, cy] of R.parcels()) for (const d of R.world.chunk(cx, cy).deps) if (d.type === type && R.remaining(d) > 0) { const q = Math.hypot(d.x - 8, d.y - 8); if (q < bd) { bd = q; b = d; } } return b; };
const has = (G, f) => { for (const R of G.S.regions) if (R) for (const e of R.ents.values()) if (f(e)) return e; return null; };
const id = (...l) => e => l.includes(e.d.id);
export const STEPS = [
  { t: 'Mine copper and iron', d: 'Tap an ore deposit to mine it. Every tap sells the ore. Get both copper and iron.', done: (G, T) => T.seen.copper_ore && T.seen.iron_ore, at: (G, T) => near(G, T.seen.copper_ore ? 'iron_ore' : 'copper_ore'), p: (G, T) => `${T.seen.copper_ore ? 'Copper done' : 'Copper missing'}, ${T.seen.iron_ore ? 'iron done' : 'iron missing'}` },
  { t: 'Buy your first drill', d: 'Mine until you have $20. Then open Build and choose the basic drill.', done: (G, T, a) => a.tools.view.ghost?.def.role === 'drill' || has(G, e => e.d.role === 'drill'), at: G => G.S.money.gte(20) ? null : near(G, 'copper_ore'), tab: G => G.S.money.gte(20) && 'build' },
  { t: 'Place it on a deposit', d: 'Drag the green preview onto copper ore. The arrow shows where ore comes out. Confirm with the check mark.', done: G => has(G, e => e.d.role === 'drill') },
  { t: 'Give it electricity', d: 'The utility mast powers machines within 9 tiles. Further away, place power poles (Build, Power) until the drill runs.', done: G => has(G, e => e.d.role === 'drill' && e.net >= 0 && e.pw > .05), tab: () => 'build' },
  { t: 'Buy a furnace', d: 'Earn $45, then place a furnace or smelter near the drill. It turns ore into ingots worth several times more.', done: G => has(G, id('furnace', 'smelter', 'smelter_ind')), tab: G => G.S.money.gte(45) && 'build' },
  { t: 'Connect a belt', d: 'Open Belts, tap the drill and then the furnace for an automatic route. Or drag a line yourself. Confirm it.', done: G => has(G, e => e.d.role === 'maker' && (e.busy || e.I && e.tot > 0 || e.totO > 0)), tab: () => 'belts' },
  { t: 'Sell products', d: 'Place an automatic seller ($25, Logistics), power it, and connect the furnace to it.', done: G => G.S.st.crafted > 0 && has(G, e => e.d.role === 'sell' && e.act) && (G.region.emaC[ITEM.copper_ingot.n] > 0 || G.region.emaC[ITEM.iron_ingot.n] > 0 || G.S.run.sold), tab: G => has(G, id('seller')) ? 'belts' : 'build' },
  { t: 'Upgrade a machine', d: 'Tap a machine and buy a level, or buy any factory wide upgrade.', done: G => G.S.st.levels > 0 || Object.keys(G.S.upg).length > 0, tab: () => 'upgrades' },
  { t: 'Build a laboratory', d: 'Save $320 for a research laboratory (Build, Facilities) and keep it powered. It works without any input.', done: G => has(G, id('lab')), tab: G => G.S.money.gte(320) && 'build' },
  { t: 'Research a technology', d: 'Open Research, pick a cheap topic and queue it. The lab does the rest.', done: G => Object.keys(G.S.tech).length > 0, tab: () => 'research', p: G => G.S.queue.length ? 'Research is running' : 'Queue is empty' },
];
export class Tutorial {
  constructor(app) { this.app = app; this.t = 0; this.seen = {}; }
  attach(G) { this.seen = {}; if (G.S.made[ITEM.copper_ore.n]) this.seen.copper_ore = 1; if (G.S.made[ITEM.iron_ore.n]) this.seen.iron_ore = 1; G.on('mined', r => { this.seen[r.dep.type] = 1; }); this.cur = -9; }
  start() { this.app.game.S.tut = 0; this.cur = -9; this.seen = {}; }
  tick(dt) {
    if ((this.t += dt) < .25) return; this.t = 0; const a = this.app, G = a.game, S = G.S, ui = a.ui, box = ui.tutBox; if (!box) return;
    if (S.tut < 0 || S.tut >= STEPS.length) { if (!box.hidden) box.hidden = true; a.tools.view.point = null; for (const e of ui.dock.children) e.classList.remove('hint'); return; }
    let q = STEPS[S.tut]; if (q.done(G, this, a)) { S.tut++; a.sfx('unlock'); if (S.tut >= STEPS.length) { S.tut = -1; ui.note('Tutorial finished. The guide under More explains everything else.', 'medal', 'help'); return; } q = STEPS[S.tut]; }
    if (this.cur !== S.tut) { this.cur = S.tut; box.hidden = false; box.replaceChildren(h('div.tuth', ic('hat', 1), h('b', `${S.tut + 1}/${STEPS.length} ${q.t}`), h('button.x', { type: 'button', 'aria-label': 'Skip the tutorial', onclick: () => ui.confirm({ title: 'Skip the tutorial?', text: 'You can restart it any time in Settings.', yes: 'Skip' }, () => { S.tut = -1; }) }, ic('cross', 1))), h('p', q.d), this.pe = h('small')); }
    const p = q.p ? q.p(G, this) : ''; if (this.pe.textContent !== p) this.pe.textContent = p;
    const d = q.at && a.tools.mode === 'idle' && q.at(G, this); a.tools.view.point = d ? [d.x + .5, d.y + .2] : null; const tab = q.tab && !ui.sheet && a.tools.mode === 'idle' && q.tab(G); for (const e of ui.dock.children) e.classList.toggle('hint', e.dataset.tab === tab);
  }
}
export { BELTY };
