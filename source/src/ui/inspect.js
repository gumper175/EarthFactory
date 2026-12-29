// Inspection panel for whatever is selected on the floor.
import { h, ic, item } from './dom.js';
import { money, fmt, kw, kj, dur, rate } from '../core/fmt.js';
import { ITEMS, CATS } from '../data/items.js';
import { MACHINES, BELT_TIERS, VEHICLES, MILESTONES, levelSpeed, levelPower, visualTier, SPACING } from '../data/machines.js';
import { RECIPES } from '../data/recipes.js';
import { BELTY, STATUS, ST, NI, WASTE } from '../sim/region.js';
import { techFor } from '../sim/build.js';
import { TECH } from '../data/research.js';
import { amounts, routeList, wizard } from './panels.js';
import { routeName } from './names.js';
export function recipeRow(r, k = 1.5) { const s = (n, q) => h('span.rq', item(n, k), String(q)); return h('span.rec', r.ins.length ? r.ins.map(([n, q]) => s(n, q)) : h('small', 'no input'), h('span.arr', '>'), r.outs.map(([n, q]) => s(n, q)), r.rp ? h('span.rq', ic('flask', k), String(r.rp)) : null, !r.outs.length && !r.rp ? h('small', 'cleaned') : null, h('small', dur1(r.time))); }
const dur1 = t => t + 's';
export function helpFor(e, R) {
  switch (e.st) {
    case ST.INPUT: return e.d.role === 'gen' ? 'Bring fuel by belt.' : 'Items it needs are not arriving. Connect a belt or check the recipe.';
    case ST.FULL: return e.w >= 20 ? 'Waste is backing up.' : e.outs?.length ? 'What comes after it is full. Speed up the next machine, use a faster belt or split the output.' : 'Nothing takes the output away. Connect a belt, seller or storage on the arrow side.';
    case ST.POWER: return R.nets[e.net]?.over ? 'The network is over its load limit. Add a transformer or split the grid.' : 'Demand is higher than supply. Add generators or batteries.';
    case ST.LINK: return 'Place a power pole within range.';
    case ST.DRY: return 'The deposit is used up. Move the drill; hand mining still works here.';
    case ST.FUEL: return 'No fuel left. Deliver ' + Object.keys(e.d.fuel || {}).map(f => f.replace('_', ' ')).join(' and ') + '.';
    case ST.RECIPE: return 'Pick what it should make.';
    case ST.PAIR: return 'An underground belt needs an entry and an exit facing the same way, at most 5 tiles apart.';
  } return '';
}
export function inspectPanel(ui, e) {
  const a = ui.app, G = ui.G, R = G.region, d = e.d; if (e.dead) return null; const B = [], L = (f, c) => ui.L(f, c), S = G.S;
  const row = (k, v) => h('div.kv', h('span', k), typeof v === 'function' ? L(v) : v), sec = (t, ...k) => h('div.sec', t && h('h3', t), k);
  const belty = BELTY[d.role], stat = ui.bind(h('span.pill'), x => { const s = belty ? (e.st === ST.PAIR ? ST.PAIR : e.bn ? ST.RUN : ST.IDLE) : e.st, [t, c] = STATUS[s]; const txt = d.role === 'pole' ? (R.nets[e.net]?.gens.length ? 'Powered' : 'No generator on this network') : t; if (x._s !== txt) { x._s = txt; x.textContent = txt; x.className = 'pill ' + (d.role === 'pole' ? (R.nets[e.net]?.gens.length ? 'ok' : 'warn') : c); } });
  const hp = L(() => helpFor(e, R), 'why');
  B.push(h('div.ihead', h('div.th.big', belty ? ic(d.role === 'belt' ? `belt${e.tier}_5` : { split: 'splitter', merge: 'merger', sort: 'sorter' }[d.role] ? { split: 'splitter', merge: 'merger', sort: 'sorter' }[d.role] + e.tier + '_' + e.r : `under${e.tier}_${e.r}${e.io}`, 1.5) : ic('thumb_' + d.id + (visualTier(e.lv) || ''), d.size === 3 ? .75 : 1)), h('div.itx', h('div.ist', !belty && ui.G.build.canLevel(e) && h('b', L(() => 'Level ' + fmt(e.lv, 0))), belty && h('b', BELT_TIERS[e.tier].name), stat), hp, d.role === 'maker' || d.role === 'drill' ? h('div.bar', ui.bind(h('i'), x => { const p = d.role === 'drill' ? e.prog % 1 : e.busy ? e.prog / e.busy.time : 0; x.style.width = Math.min(100, (e.act && e.rate > 4 ? 1 : p) * 100) + '%'; })) : null)));
  // ---- production ----
  const mult = () => (e.d.kw ? e.pw : 1) * R.eff;
  if (d.role === 'drill') {
    const dep = e.dep; if (dep) { const left = () => R.remaining(dep), per = () => e.rate * R.adv.yield; B.push(sec('Deposit', h('div.irow', item(dep.item), h('div.grow', h('b', ITEMS[dep.item].name), h('div.bar.ore', ui.bind(h('i'), x => { x.style.width = left() / (dep.total * G.fx.veins) * 100 + '%'; })), L(() => `${fmt(left(), 0)} of ${fmt(dep.total * G.fx.veins, 0)} left` + (e.act ? `, about ${dur(left() / (e.rate * mult() * (d.thrift || 1)))} at this pace` : ''), 'sub'))), row('Extraction', () => rate(e.act ? per() * mult() : 0) + (e.act ? '' : ` (max ${rate(per())})`)), row('Coverage', Math.round(e.cov * 100) + '%'), row('Waiting output', () => `${Math.floor(e.totO)} of ${R.outCap(e)}`))); }
  }
  if (d.role === 'maker') {
    const rs = R.unlocked(e), r = e.rc && RECIPES[e.rc]; const pick = h('button.pick', { type: 'button', onclick: () => { a.sfx('click'); chooseRecipe(ui, e, rs); } }, r ? recipeRow(r) : h('span', d.auto ? 'Automatic: works on whatever arrives' : 'Choose a recipe'), h('small.chg', rs.length > 1 ? 'Change' : '')); if (rs.length < 2) pick.disabled = true;
    B.push(sec('Recipe', pick, r || e.busy ? row('Speed', () => { const q = r || e.busy; if (!q) return '-'; const c = e.rate / q.time * mult(), o = q.outs[0]; return q.rp ? fmt(c * q.rp * R.adv.research * 60, 1) + ' RP/min' + (e.act ? '' : ' when running') : o ? rate(c * o[1] * (1 + G.fx.yield)) + (e.act ? '' : ' when running') : rate(c * q.ins[0][1]); }) : null));
    const io = h('div.io'); let sig = ''; ui.bind(io, x => { const acts = e.act_recs || [], ins = new Map(), outs = new Map(); for (const q of acts) { for (const [n] of q.ins) if (!d.auto || r || e.I[n] > 0) ins.set(n, e.capI[n]); for (const [n] of q.outs) if (!d.auto || r || e.O[n] > 0) outs.set(n, 0); } const s = [...ins].map(([n, c]) => n + ':' + Math.floor(e.I[n]) + '/' + c).join() + '|' + [...outs].map(([n]) => n + ':' + Math.floor(e.O[n])).join() + '|' + Math.floor(e.w); if (s === sig) return; sig = s;
      x.replaceChildren(h('div', h('h3', 'Inputs'), ins.size ? [...ins].map(([n, c]) => h('div.slot' + (e.I[n] < 1 ? '.low' : ''), item(n), h('small', Math.floor(e.I[n]) + '/' + c), h('em', ITEMS[n].name))) : h('p.sub', d.auto ? 'Nothing waiting' : 'None needed')), h('div', h('h3', 'Outputs'), outs.size ? [...outs].map(([n]) => h('div.slot', item(n), h('small', String(Math.floor(e.O[n]))), h('em', ITEMS[n].name))) : h('p.sub', d.kinds[0] === 'lab' ? 'Research points' : 'Nothing waiting'), e.w >= 1 && h('div.slot', item(WASTE), h('small', Math.floor(e.w) + '/20'), h('em', 'Waste')))); }); B.push(h('div.sec', io));
  }
  if (d.role === 'store' || d.role === 'hub' || d.role === 'sell') {
    const io = h('div.grid6'); let sig = null; ui.bind(io, x => { const l = []; for (let n = 0; n < NI; n++) { const q = Math.floor(e.I[n] + (e.O[n] || 0)); if (q > 0) l.push([n, q]); } const s = l.join(); if (s === sig) return; sig = s; x.replaceChildren(...(l.length ? l.map(([n, q]) => h('div.slot', { title: ITEMS[n].name }, item(n), h('small', fmt(q, 0)))) : [h('p.sub', 'Empty')])); });
    B.push(sec('Contents', io, row('Stored', () => `${fmt(e.tot + e.totO, 0)} of ${fmt(e.cap, 0)}`), d.role === 'sell' && row('Sells up to', () => rate(e.rate * (e.pw || 0))), d.role === 'sell' && row('Price level', () => '+' + fmt((G.fx.sell.mul(d.price * R.adv.sell).num() - 1) * 100, 0) + '% over list')));
  }
  if (d.role === 'gen') B.push(sec('Generation', row('Output now', () => kw(e.out || 0)), row('Rated output', () => kw(e.rate)), e.crowd < 1 && row('Crowding', 'Turbines nearby cost ' + Math.round((1 - e.crowd) * 100) + '%'), d.fuel && h('div.grid6', Object.keys(d.fuel).map(f => { const n = ITEMS.find(i => i.id === f).n; return h('div.slot', item(n), L(() => fmt(Math.floor(e.I[n]) + (e.burn?.[n] || 0), 1), 'n')); }))));
  if (d.role === 'battery') B.push(sec('Charge', h('div.bar.blue', ui.bind(h('i'), x => { x.style.width = e.kj / e.cap * 100 + '%'; })), row('Stored', () => `${kj(e.kj)} of ${kj(e.cap)}`), row('Flow', () => (e.flow >= 0 ? '+' : '') + kw(e.flow || 0)), row('Limit', () => kw(e.rate))));
  if (d.role === 'trafo') B.push(sec('Transformer', row('Raises the limit by', () => kw(e.rate))));
  if (d.pole || d.role === 'trafo' || d.role === 'battery') { const n = () => R.nets[e.net]; B.push(sec('Network', row('Load', () => n() ? `${kw(n().use || 0)} of ${kw(n().limit)} limit` : 'not connected'), row('Capacity', () => n() ? kw(n().max) : '-'), row('Demand', () => n() ? kw(n().need) : '-'), h('button.btn', { type: 'button', onclick: () => ui.open('power') }, h('span', 'Power report')))); }
  if (belty) {
    const flow = () => { let n = e.bn / (e.len || 1); return e.bn && e.ps[0] >= e.len - .001 && e.bn >= 3 ? 'stopped' : rate(Math.min(n, 1 / SPACING) * e.v); };
    B.push(sec('Flow', row('Now', () => d.role === 'belt' ? flow() : e.bn ? 'busy' : 'clear'), row('Capacity', () => rate(e.v / SPACING)), row('Belt speed', () => fmt(e.v, 1) + ' tiles/s')));
    if (d.role === 'sort') B.push(sec('Goes straight on', h('button.pick', { type: 'button', onclick: () => pickItem(ui, 'Sort which item?', n => { e.f = n; ui.rebuild(); }) }, e.f >= 0 ? h('span.rec', item(e.f), ITEMS[e.f].name) : h('span', 'Choose an item'), h('small.chg', 'Change')), h('p.sub', 'Everything else leaves to the sides.')));
    const line = () => connected(R, e), up = BELT_TIERS.map((t, i) => i > e.tier && h('button.btn', { type: 'button', disabled: !!techFor(G, MACHINES.belt, i), onclick: () => { const l = line(), r = G.build.upgradeBelts(l, i); if (r.why) { a.sfx('error'); ui.toast(r.why, 'bad'); } else { a.sfx('upgrade'); ui.toast(`Upgraded ${r.n} parts for ${money(r.cost)}`); ui.rebuild(); } } }, h('span', techFor(G, MACHINES.belt, i) ? `${t.name}: needs research` : `Upgrade line to ${t.name.toLowerCase()}`)));
    if (e.tier < 3) B.push(sec('Upgrade', h('div.col', up)));
  }
  if (d.role === 'hub') B.push(sec('Routes', routeList(ui, r => (r.a[0] === R.idx && r.a[1] === e.id) || (r.b[0] === R.idx && r.b[1] === e.id)), h('button.btn.green', { type: 'button', onclick: () => { a.sfx('click'); wizard(ui, d.vehicle, [R.idx, e.id]); } }, h('span', `New ${VEHICLES[d.vehicle].name.toLowerCase()} route from here`))));
  // ---- level ----
  if (G.build.canLevel(e)) {
    const n = () => ui.amt === 'max' ? Math.max(1, G.build.levelMax(e)) : ui.amt, next = MILESTONES.find(m => m > e.lv);
    B.push(sec('Upgrade', amounts(ui), h('div.up2', h('div', row('Level', () => `${fmt(e.lv, 0)} > ${fmt(e.lv + n(), 0)}`), row(d.role === 'store' || d.role === 'hub' ? 'Storage' : d.role === 'trafo' ? 'Limit' : d.role === 'gen' ? 'Output' : 'Speed', () => { const k = d.role === 'store' || d.role === 'hub' ? (1 + .25 * (e.lv + n() - 1)) / (1 + .25 * (e.lv - 1)) : levelSpeed(e.lv + n()) / levelSpeed(e.lv); return '+' + fmt((k - 1) * 100, 1) + '%'; }), d.kw > 0 && row('Power draw', () => '+' + fmt((levelPower(e.lv + n()) / levelPower(e.lv) - 1) * 100, 1) + '%'), (d.role === 'maker' || d.role === 'drill') && row('Worth up to', () => { const v = gain(G, R, e, n()); return v > 0 ? `+${money(G.fx.sell.mul(v))}/s, pays back in ${dur(G.build.levelCost(e, n()).div(G.fx.sell.mul(v)).num())}` : 'depends on use'; })),
      ui.btn(null, () => { const r = G.build.level(e, ui.amt); if (r.why) { a.sfx('error'); return ui.toast(r.why, 'bad'); } a.sfx('upgrade'); a.fxLevel(e, r.n); ui.rebuild(); }, { cls: 'green.buy', sfx: 'none', dis: () => !S.money.gte(G.build.levelCost(e, n())) }).appendChild(h('span', 'Upgrade', h('br'), L(() => money(G.build.levelCost(e, n()))))).parentNode), next && h('p.sub', `New look and a speed jump at level ${next}.`)));
  }
  // ---- hand stock ----
  const fit = () => Object.keys(S.bag).filter(id => S.bag[id] >= 1 && !belty && (d.role === 'store' || d.role === 'hub' || d.role === 'sell' || (e.capI && e.capI[ITEMS.find(i => i.id === id).n] > 0) || d.fuel?.[id])), fits = fit(); if (fits.length && d.role !== 'drill') B.push(sec(null, h('button.btn', { type: 'button', onclick: () => { const n = G.handFeed(e); a.sfx(n ? 'place' : 'error'); ui.toast(n ? `Loaded ${n} by hand` : 'It has no room for that'); ui.rebuild(); } }, item(fits[0], 1.5), h('span', 'Load from hand stock'))));
  // ---- power settings ----
  if (d.kw) B.push(sec('Electricity', row('Draw', () => `${kw(e.act ? e.kwNow * e.pw : e.kwNow)} of ${kw(e.kwMax + (e.kwX || 0))}`), row('Supply', () => e.net < 0 ? 'not connected' : Math.round(e.pw * 100) + '%'), h('div.seg', { role: 'group', 'aria-label': 'Power priority' }, ['Low', 'Normal', 'High'].map((t, i) => h('button' + (e.pr === 2 - i ? '.on' : ''), { type: 'button', onclick: () => { e.pr = 2 - i; a.sfx('tick'); ui.rebuild(); } }, t + ' priority')))));
  if (d.role === 'maker' || d.role === 'drill') { const oc = G.flag('overclock'); if (oc) B.push(sec('Overclock', h('div.seg', [1, 1.5, 2, 2.5].slice(0, oc + 1).map(v => h('button' + (e.oc === v ? '.on' : ''), { type: 'button', onclick: () => { e.oc = v; R.fxv = -1; a.sfx('tick'); ui.rebuild(); } }, v * 100 + '%'))), h('p.sub', 'Power draw rises with the square of the setting.'))); }
  const act = (icon, t, fn, c = '') => h('button.act' + (c && '.' + c), { type: 'button', onclick: fn, 'aria-label': t }, ic(icon, 1), h('small', t));
  const foot = h('footer', d.hidden ? h('p.sub', 'The town grid connection is permanent.') : [d.role !== 'pole' && act('rotate', 'Rotate', () => { a.tools.rotate(); }), act('move', 'Move', () => a.tools.set('move', { e })), (d.role === 'belt' || ['drill', 'maker', 'store', 'hub'].includes(d.role)) && act('belt', 'Connect', () => { a.sfx('click'); a.tools.set('belt', { src: e }); }), act('copy', 'Another', () => { a.sfx('click'); if (d.role === 'belt') a.tools.set('belt', { tier: e.tier }); else a.tools.set('place', { def: d, r: e.r }); }), !belty && d.role !== 'pole' && act('power', e.on ? 'Switch off' : 'Switch on', () => { e.on = !e.on; a.sfx('tick'); ui.rebuild(); }), act('trash', 'Remove', () => { if (!belty && e.lv > 9) ui.confirm({ title: 'Remove ' + d.name.toLowerCase(), text: `You get ${money(e.inv)} back. Undo can rebuild it.`, yes: 'Remove', danger: true }, () => a.tools.removeOne(e)); else a.tools.removeOne(e); }, 'del')]);
  return { title: d.name, body: B, foot, cls: 'insp', sig: () => e.dead + '|' + e.rc + '|' + e.lv + '|' + (e.dep?.id || '') + '|' + (d.role === 'hub' ? G.transport.routes.length : '') + '|' + fit().length };
}
function gain(G, R, e, n) { // extra list value per second if inputs and outputs keep up
  const k = levelSpeed(e.lv + n) / levelSpeed(e.lv) - 1; if (e.d.role === 'drill') return e.dep ? ITEMS[e.dep.item].price * e.rate * R.adv.yield * k : 0;
  const r = RECIPES[e.rc] || e.busy; if (!r || r.rp) return 0; const v = r.outs.reduce((t, [i, q]) => t + ITEMS[i].price * q * (1 + G.fx.yield), 0) - r.ins.reduce((t, [i, q]) => t + ITEMS[i].price * q, 0); return v / r.time * e.rate * k;
}
export function connected(R, e) { // the belt line an element belongs to
  const seen = new Set([e]), q = [e]; while (q.length && seen.size < 3000) { const b = q.pop(), nb = [b.nx, b.link, b.back, ...(b.out3 || [])]; for (let k = 0; k < 4; k++) if (b.feed & (1 << k)) nb.push(R.at(b.x - [1, 0, -1, 0][k], b.y - [0, 1, 0, -1][k])); for (const t of nb) if (t && BELTY[t.d?.role] && !seen.has(t)) { seen.add(t); q.push(t); } } return [...seen];
}
export function chooseRecipe(ui, e, rs) {
  const all = e.recs, G = ui.G; let close; const opt = r => { const lock = r.tech && !G.S.tech[r.tech]; return h('button.ropt' + (e.rc === r.id ? '.on' : ''), { type: 'button', disabled: !!lock, onclick: () => { G.build.setRecipe(e, r.id); ui.app.sfx('click'); close(); ui.rebuild(); } }, h('b', r.name), recipeRow(r), lock && h('small', 'Research ' + TECH[r.tech].name)); };
  close = ui.dialog({ title: 'Recipe', wide: true, body: [h('div.rlist', e.d.auto && h('button.ropt' + (!e.rc ? '.on' : ''), { type: 'button', onclick: () => { G.build.setRecipe(e, null); close(); ui.rebuild(); } }, h('b', 'Automatic'), h('small', 'Works on whatever arrives')), all.map(opt))], buttons: [{ label: 'Close', cancel: true }] });
}
export function pickItem(ui, title, fn, any) {
  let close; close = ui.dialog({ title, wide: true, body: [any && h('button.btn', { type: 'button', onclick: () => { close(); fn(-1); } }, h('span', any)), Object.keys(CATS).map(c => h('div.sec', h('h3', CATS[c]), h('div.grid6', ITEMS.filter(i => i.cat === c).map(i => h('button.slot', { type: 'button', 'aria-label': i.name, title: i.name, onclick: () => { ui.app.sfx('click'); close(); fn(i.n); } }, item(i.n), h('em', i.name))))))], buttons: [{ label: 'Cancel', cancel: true }] });
}
export { routeName };
