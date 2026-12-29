// Game state and rules above the level of one region: money, research, upgrades, prestige, events, time.
import { Big, ZERO, geoCost, geoMax } from '../core/big.js';
import { money as fmtMoney } from '../core/fmt.js';
import { hashStr, rng } from '../core/rng.js';
import { ITEMS, ITEM } from '../data/items.js';
import { MACHINES } from '../data/machines.js';
import { REGIONS } from '../data/regions.js';
import { UPG, EVENTS } from '../data/upgrades.js';
import { TECH, TECHS } from '../data/research.js';
import { layer } from '../data/prestige.js';
import { ACHIEVEMENTS, ACH, DAILY, milestoneLevel, MILESTONE_BONUS, MILESTONE_ITEMS } from '../data/achievements.js';
import { Region, NI, TICK, BELTY } from './region.js';
import { coarse } from './coarse.js';
import { Transport } from './transport.js';
import { Builder } from './build.js';

export const SAVE_VERSION = 2;
export const OFFLINE_MAX = 86400;
const ADDITIVE = { yield: 1, auto: 1 };
const RAW = new Set(['raw', 'metal']);

export class Game {
  constructor() { this.S = null; this.listeners = {}; this.counts = {}; this.sale = 0; this.acc = 0; this.bgT = 0; this.slowT = 0; this.fxv = 0; this.fx = {}; this.quiet = false; }
  on(k, f) { (this.listeners[k] ||= []).push(f); }
  emit(k, v) { if (!this.quiet) for (const f of this.listeners[k] || []) f(v); }
  $(v) { return fmtMoney(v); }
  get region() { return this.S.regions[this.S.cur]; }
  count(id, n) { this.counts[id] = (this.counts[id] || 0) + n; }
  // ---- creation ---------------------------------------------------------------------------------
  create({ name = 'Factory', seed = '1', hard = false, tutorial = true, now = Date.now() } = {}) {
    this.reset();
    this.S = {
      v: SAVE_VERSION, name, seed: String(seed), hard, money: ZERO, rp: 0, tech: {}, rprog: {}, queue: [], upg: {}, bag: {}, made: new Array(NI).fill(0), ach: {},
      regions: REGIONS.map(() => null), cur: 0, layers: [], run: { earned: ZERO, t: 0 }, mega: 0, event: null, nextEvent: 240, daily: null, autoOff: false,
      st: { taps: 0, earned: ZERO, machines: 0, belts: 0, powerPeak: 0, bestLevel: 1, depleted: 0, deliveries: 0, wasteDone: 0, blueprints: 0, dailies: 0, resets: 0, topLayer: 0, built: 0, beltsLaid: 0, levels: 0, crafted: 0, extracted: 0, rp: 0, best: 0 },
      tut: tutorial ? 0 : -1, created: now, play: 0, last: now, bps: [],
    };
    this.transport = new Transport(this); this.build = new Builder(this);
    this.bump(); this.openRegion(0, true); this.calcFx();
    return this;
  }
  reset() { this.counts = {}; this.sale = 0; this.acc = 0; this.bgT = 0; this.slowT = 0; }
  openRegion(i, free) {
    const R = this.S.regions[i] = new Region(this, i), n = 1 + (this.flag('charter') || 0);
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) R.own(x, y);
    R.add(MACHINES.mast, 7, 7, 0);
    if (!free) this.emit('region', { i });
    return R;
  }
  // ---- modifiers ----------------------------------------------------------------------------------
  bump() { this.fxDirty = true; }
  skill(n, id) { return this.S.layers[n]?.skills[id] || 0; }
  flag(id) { // level of the prestige skill or tech that switches a mechanic on
    if (this._flags && !this.fxDirty) return this._flags[id] || 0;
    const f = this._flags = {};
    this.S.layers.forEach((L, n) => { if (L) for (const s of layer(n).skills) if (s.flag && L.skills[s.id]) f[s.flag] = L.skills[s.id]; });
    for (const t of TECHS) if (t.flag && this.S.tech[t.id]) f[t.flag] = 1;
    return f[id] || 0;
  }
  calcFx() {
    const S = this.S, F = { manual: 1, mineSpeed: 1, mineYield: 1, proc: 1, yield: 0, belt: 1, transCap: 1, transSpeed: 1, energy: 1, power: 1, storage: 1, recycle: 1, pollution: 1, waste: S.hard ? 1.6 : 1, research: 1, build: 1, trafo: 1, auto: 0 };
    let sell = new Big(1, 0);
    const mod = (k, v) => { if (k === 'sell') sell = sell.mul(Big.of(v)); else if (ADDITIVE[k]) F[k] += v; else F[k] = (F[k] ?? 1) * v; };
    const mods = m => { for (const k in m) mod(k, m[k]); };
    this._flags = null; this.flag('');
    for (const id in S.upg) if (UPG[id] && S.upg[id]) mod(UPG[id].key, UPG[id].eff(S.upg[id]));
    for (const id in S.tech) { const t = TECH[id]; if (t && t.mods) for (const k in t.mods) mod(k, t.rep ? Math.pow(t.mods[k], S.tech[id]) : t.mods[k]); }
    S.layers.forEach((L, n) => { if (L) for (const s of layer(n).skills) if (s.mods && L.skills[s.id]) mods(s.mods(L.skills[s.id])); });
    for (const id in S.ach) if (ACH[id]) mods(ACH[id].bonus);
    let ms = 0; for (const it of MILESTONE_ITEMS) ms += milestoneLevel(S.made[it.n]);
    this.milestones = ms; sell = sell.mul(1 + ms * MILESTONE_BONUS);
    if (S.event) mods(EVENTS.find(e => e.id === S.event.id).mods);
    const open = S.regions.filter(Boolean).length;
    if (this.flag('holdings')) sell = sell.mul(1 + .1 * this.flag('holdings') * open);
    if (S.mega) { const m = Math.pow(1.25, S.mega); sell = sell.mul(m); F.research *= m; F.proc *= m; F.mineSpeed *= m; }
    S.layers.forEach((L, n) => { if (L && L.total.gt(ZERO)) sell = sell.mul(Big.of(1).add(L.total.mul(.02 * (n + 1)))); }); // every point ever earned is worth a little
    if (this.flag('foreman')) F.auto = Math.max(F.auto, 1);
    F.sell = sell; F.veins = Math.pow(2, this.flag('veins')); F.supply = this.flag('supply') * 1000;
    for (const k in F) if (typeof F[k] === 'number' && !Number.isFinite(F[k])) F[k] = 1e300;
    this.fx = F; this.fxv++; this.fxDirty = false;
  }
  catMult(n) { const c = ITEMS[n].cat; if (this.flag('bulk') && RAW.has(c)) return 3; if (this.flag('luxury') && c === 'product') return 2; return 1; }
  priceOf(n, R = this.region) { return this.fx.sell.mul(ITEMS[n].price * this.catMult(n) * (R.adv.sell || 1)); }
  costMul() { return (this.S.hard ? 1.6 : 1) * this.fx.build; }
  // ---- money ------------------------------------------------------------------------------------------
  pay(c) { c = Big.of(c); if (!this.S.money.gte(c)) return false; this.S.money = this.S.money.spend(c); return true; }
  earn(v) { v = Big.of(v); this.S.money = this.S.money.add(v); this.S.run.earned = this.S.run.earned.add(v); this.S.st.earned = this.S.st.earned.add(v); }
  flush() { if (this.sale > 0) { this.earn(this.fx.sell.mul(this.sale)); this.sale = 0; } }
  income() { let t = 0; for (const R of this.S.regions) if (R) t += R.income; return this.fx.sell.mul(t); }
  stock(n, q) { this.S.bag[ITEMS[n].id] = (this.S.bag[ITEMS[n].id] || 0) + q; }
  sellBag() { let v = ZERO; for (const id in this.S.bag) v = v.add(this.priceOf(ITEM[id].n).mul(this.S.bag[id])); this.S.bag = {}; this.earn(v); return v; }
  made(n, q, raw) { this.S.made[n] += q; if (raw) this.S.st.extracted += q; else this.S.st.crafted += q; }
  onDepleted(R, dep) { this.S.st.depleted++; this.emit('depleted', { R, dep }); }
  onSale(R, e, v) { if (R === this.region) this.emit('sale', { e, v }); }
  // ---- manual mining -------------------------------------------------------------------------------------
  // Works on every solid deposit, including exhausted ones. Nearby drills that can cut the ore help.
  mine(x, y, keep) {
    const R = this.region, dep = R.world.depAt(x, y);
    if (!dep) return { why: 'Nothing to mine here' };
    let help = 0;
    if (R.dirty) R.relink();
    for (const e of R.list.drill) { const s = e.d.size; if (e.d.tier && ITEM[dep.type].hard && ITEM[dep.type].hard <= e.d.tier && Math.abs(e.x + s / 2 - x - .5) <= 4 + s / 2 && Math.abs(e.y + s / 2 - y - .5) <= 4 + s / 2) help += e.d.rate * (1 + .1 * (e.lv - 1)); }
    if (!ITEM[dep.type].hard) for (const e of R.list.drill) if (e.d.fluid === dep.type && e.dep === dep) help += e.d.rate;
    if (ITEM[dep.type].hard > 1 && !help) return { why: `${ITEM[dep.type].name} is too hard to mine by hand without a suitable drill nearby` };
    if (!ITEM[dep.type].hard && !help) return { why: `Build ${dep.type === 'water' ? 'a water pump' : dep.type === 'crude_oil' ? 'an oil pump' : 'a gas extractor'} here first` };
    const left = R.remaining(dep), pow = this.fx.manual * (1 + help * .5);
    this.S.bagF = (this.S.bagF || 0) + pow; const q = Math.max(1, Math.floor(this.S.bagF)); this.S.bagF = Math.max(0, this.S.bagF - q);
    if (left > 0) { this.mineDep(R, dep, Math.min(q, left)); }
    this.S.st.taps++; this.made(dep.item, q, true);
    let v = null; if (keep) this.stock(dep.item, q); else { v = this.priceOf(dep.item, R).mul(q); this.earn(v); }
    return { q, dep, v, help, left: R.remaining(dep) };
  }
  mineDep(R, dep, q) { const b = R.remaining(dep); R.mined[dep.id] = (R.mined[dep.id] || 0) + q; if (b > 0 && b - q <= 1e-6) this.onDepleted(R, dep); }
  handFeed(e) { // put matching hand stock into a machine
    let t = 0; for (const id in this.S.bag) { const n = ITEM[id].n; while (this.S.bag[id] >= 1 && this.region.give(e, n, 0)) { this.S.bag[id]--; t++; } if (this.S.bag[id] < 1) delete this.S.bag[id]; }
    return t;
  }
  // ---- land and regions ------------------------------------------------------------------------------------
  landCost(R, cx, cy) {
    const ring = Math.max(Math.abs(cx), Math.abs(cy)), n = Math.max(0, R.owned.size - (3 + 2 * this.flag('charter')) ** 2);
    return Big.of(Math.round(150 * Math.pow(ring, 1.2) * Math.pow(1.13, Math.min(n, 60)) * Math.pow(1 + n, .8) * (1 + R.idx * 6))).mul((this.S.hard ? 1.6 : 1) * (1 - .2 * this.flag('charter')));
  }
  buyLand(cx, cy) {
    const R = this.region, k = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (R.ownsTile(cx * 16, cy * 16)) return { why: 'Already yours' };
    if (!k.some(([a, b]) => R.ownsTile((cx + a) * 16, (cy + b) * 16))) return { why: 'Buy parcels that touch your land first' };
    const c = this.landCost(R, cx, cy); if (!this.pay(c)) return { why: `This parcel costs ${this.$(c)}` };
    R.own(cx, cy); R.landV = (R.landV || 0) + 1; this.emit('land', { cx, cy }); return { cost: c };
  }
  regionCost(i) { return Big.of(REGIONS[i].cost).mul(this.S.hard ? 1.6 : 1); }
  unlockRegion(i) {
    const d = REGIONS[i];
    if (this.S.regions[i]) return { why: 'Already open' };
    if (d.tech && !this.S.tech[d.tech]) return { why: `Research "${TECH[d.tech].name}" first` };
    const c = this.regionCost(i); if (!this.pay(c)) return { why: `Costs ${this.$(c)}` };
    this.openRegion(i); this.bump(); return { ok: true };
  }
  travel(i) { if (!this.S.regions[i] || i === this.S.cur) return; this.S.cur = i; this.build.undoStack.length = 0; this.emit('travel', { i }); }
  setFocus(i, f) { this.S.regions[i].focus = f; this.bump(); }
  // ---- upgrades ------------------------------------------------------------------------------------------------
  upgCost(id, n) { const u = UPG[id]; return geoCost(u.base * (this.S.hard ? 1.6 : 1), u.g, this.S.upg[id] || 0, n); }
  upgMax(id) { const u = UPG[id], l = this.S.upg[id] || 0; return Math.min((u.max || 1e9) - l, geoMax(u.base * (this.S.hard ? 1.6 : 1), u.g, l, this.S.money, 100000)); }
  buyUpg(id, n) {
    const u = UPG[id], l = this.S.upg[id] || 0;
    if (u.tech && !this.S.tech[u.tech]) return { why: `Needs research: ${TECH[u.tech].name}` };
    let k = n === 'max' ? this.upgMax(id) : Math.min(n, (u.max || 1e9) - l);
    if (k <= 0) return { why: u.max && l >= u.max ? 'Maximum level' : 'Not enough money' };
    if (!this.pay(this.upgCost(id, k))) return { why: `Costs ${this.$(this.upgCost(id, k))}` };
    this.S.upg[id] = l + k; this.bump(); this.emit('upgrade', { id, n: k }); return { n: k };
  }
  // ---- research ------------------------------------------------------------------------------------------------
  techCost(t) { return Math.round(t.cost * (this.S.hard ? 1.7 : 1) * (t.rep ? Math.pow(t.rep, this.S.tech[t.id] || 0) : 1)); }
  techState(t) { return this.S.tech[t.id] && !t.rep ? 'done' : this.S.queue.includes(t.id) ? 'queued' : t.req.every(r => this.S.tech[r]) ? 'open' : 'locked'; }
  addRp(v) { this.S.rp = Math.min(1e300, this.S.rp + v); this.S.st.rp += v; }
  enqueue(id) { // adds missing prerequisites first
    const S = this.S, add = q => { const t = TECH[q]; if ((S.tech[q] && !t.rep) || S.queue.includes(q)) return; for (const r of t.req) if (!S.tech[r]) add(r); S.queue.push(q); };
    if (S.queue.length >= 12) return { why: 'The queue is full' };
    add(id); this.research(); return { ok: true };
  }
  dequeue(id) { const S = this.S; S.queue = S.queue.filter(q => q !== id); let ch = true; while (ch) { const n = S.queue.length; S.queue = S.queue.filter((q, i) => TECH[q].req.every(r => S.tech[r] || S.queue.indexOf(r) >= 0 && S.queue.indexOf(r) < i)); ch = S.queue.length !== n; } }
  research() {
    const S = this.S; let guard = 60;
    while (S.queue.length && S.rp > 0 && guard--) {
      const t = TECH[S.queue[0]], c = this.techCost(t), have = S.rprog[t.id] || 0, put = Math.min(S.rp, c - have);
      S.rp -= put; if (S.rp < 1e-9) S.rp = 0;
      if (have + put < c - 1e-6) { S.rprog[t.id] = have + put; break; }
      delete S.rprog[t.id]; S.queue.shift(); S.tech[t.id] = (S.tech[t.id] || 0) + 1;
      this.bump(); for (const R of S.regions) if (R) R.topo++;
      this.emit('tech', t); if (this.quiet) (this.sumTech ||= []).push(t.name);
    }
    if (!S.queue.length && this.flag('autolab') && !S.autoLabOff) {
      const c = TECHS.filter(t => this.techState(t) === 'open').sort((a, b) => this.techCost(a) - this.techCost(b))[0];
      if (c) S.queue.push(c.id);
    }
  }
  // ---- prestige ------------------------------------------------------------------------------------------------
  layerState(n) { return this.S.layers[n] || { cur: ZERO, total: ZERO, cycle: ZERO, skills: {}, times: 0 }; }
  prestigeBase(n) { return n === 0 ? this.S.run.earned : this.layerState(n - 1).cycle; }
  prestigeGain(n) {
    const L = layer(n), b = this.prestigeBase(n);
    if (b.lt(L.need)) return ZERO;
    return b.div(L.need).pow(L.pow).mul(this.fx['gain' + n] || 1).floor().max(Big.of(1));
  }
  topLayer() { let n = 0; while (this.S.layers[n]?.times) n++; return n; } // highest layer the player can currently see
  prestige(n) {
    const S = this.S, gain = this.prestigeGain(n);
    if (!gain.gt(ZERO)) return { why: 'Requirement not met yet' };
    const L = S.layers[n] ||= { cur: ZERO, total: ZERO, cycle: ZERO, skills: {}, times: 0 };
    for (let i = 0; i < n; i++) S.layers[i] = { cur: ZERO, total: ZERO, cycle: ZERO, skills: {}, times: S.layers[i]?.times || 0 };
    L.cur = L.cur.add(gain); L.total = L.total.add(gain); L.cycle = L.cycle.add(gain); L.times++;
    if (n === 0 || true) for (let i = n + 1; i < S.layers.length; i++) S.layers[i] ||= { cur: ZERO, total: ZERO, cycle: ZERO, skills: {}, times: 0 };
    S.st.resets++; S.st.topLayer = Math.max(S.st.topLayer, n + 1);
    if (n >= 3) S.mega = 0;
    this.bump(); this.calcFx();
    this.newRun();
    this.emit('prestige', { n, gain }); return { gain };
  }
  newRun() {
    const S = this.S; let start = 0, keep = 0;
    S.layers.forEach((L, i) => { if (L) for (const s of layer(i).skills) { const l = L.skills[s.id]; if (l && s.start) start = Math.max(start, s.start(l)); if (l && s.keep) keep = Math.max(keep, s.keep(l)); } });
    const tech = {}; for (const id in S.tech) if (TECH[id] && !TECH[id].rep && TECH[id].cost <= keep) tech[id] = 1;
    Object.assign(S, { money: Big.of(start), rp: 0, tech, rprog: {}, queue: [], upg: {}, bag: {}, regions: REGIONS.map(() => null), cur: 0, event: null, run: { earned: ZERO, t: 0 } });
    this.counts = {}; this.sale = 0; this.transport = new Transport(this); this.build = new Builder(this);
    this.bump(); this.calcFx(); this.openRegion(0, true);
    for (let i = 1; i <= Math.min(REGIONS.length - 1, this.flag('franchise')); i++) this.openRegion(i, true);
    this.calcFx();
  }
  buySkill(n, id) {
    const L = this.S.layers[n], s = layer(n).skills.find(k => k.id === id); if (!L || !s) return { why: 'Not available yet' };
    const l = L.skills[id] || 0; if (l >= s.max) return { why: 'Already at maximum' };
    const miss = s.req.find(r => !L.skills[r]); if (miss) return { why: `Needs "${layer(n).skills.find(k => k.id === miss).name}" first` };
    if (s.x) { const o = layer(n).skills.find(k => k.x === s.x && k !== s && L.skills[k.id]); if (o) return { why: `You already follow "${o.name}"` }; }
    const c = s.cost(l); if (!L.cur.gte(c)) return { why: `Costs ${c} ${layer(n).cur}` };
    L.cur = L.cur.spend(c); L.skills[id] = l + 1; L.spent = (L.spent || 0) + c; this.bump(); this.calcFx();
    this.emit('skill', { n, id }); return { ok: true };
  }
  respec(n) { const L = this.S.layers[n]; if (!L) return; L.cur = L.cur.add(L.spent || 0); L.spent = 0; L.skills = {}; this.bump(); this.calcFx(); }
  megaCost() { return Big.pow10(12 + this.S.mega * 1.5); }
  buyMega() { if (!this.flag('mega')) return { why: 'Needs the Grand projects skill' }; if (!this.pay(this.megaCost())) return { why: `Costs ${this.$(this.megaCost())}` }; this.S.mega++; this.bump(); return { ok: true }; }
  // ---- events, dailies, achievements ------------------------------------------------------------------------------
  stepEvents(dt) {
    const S = this.S;
    if (S.event) { S.event.left -= dt; if (S.event.left <= 0) { const id = S.event.id; S.event = null; this.bump(); this.emit('eventEnd', id); } return; }
    S.nextEvent -= dt * (1 + .3 * this.flag('events'));
    if (S.nextEvent <= 0) {
      const l = EVENTS.filter(e => (e.id !== 'idea' || this.counts.lab) && (e.id !== 'express' || S.st.belts > 10)), e = l[Math.floor(Math.random() * l.length)];
      S.event = { id: e.id, left: e.dur }; S.nextEvent = 260 + Math.random() * 240; this.bump(); this.emit('event', e);
    }
  }
  day(now = Date.now()) { const d = new Date(now); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  stepDaily(now) {
    const S = this.S, day = this.day(now);
    if (!S.daily || day > S.daily.day) { // never moves backwards, so changing the clock cannot repeat a day
      const r = rng(hashStr('daily' + day)), pool = DAILY.filter(d => d.id !== 'rp' || S.st.rp > 0), list = [];
      while (list.length < 3 && pool.length) { const d = pool.splice(Math.floor(r() * pool.length), 1)[0]; list.push({ id: d.id, goal: d.goal(S), base: d.get(S), got: false }); }
      S.daily = { day, list };
    }
  }
  dailyProgress(q) { return Math.max(0, DAILY.find(d => d.id === q.id).get(this.S) - q.base); }
  claimDaily(i) {
    const q = this.S.daily.list[i]; if (!q || q.got || this.dailyProgress(q) < q.goal) return { why: 'Not finished yet' };
    q.got = true; this.S.st.dailies++;
    const v = this.income().mul(900).max(Big.of(150)), rp = Math.max(5, (this.S.st.rpRate || 0) * 600); this.earn(v); this.addRp(rp);
    return { v, rp };
  }
  checkAch() {
    const S = this.S;
    for (const a of ACHIEVEMENTS) if (!S.ach[a.id]) { const v = a.get(S); if (v instanceof Big ? v.gte(a.goal) : v >= a.goal) { S.ach[a.id] = 1; this.bump(); this.emit('ach', a); if (this.quiet) (this.sumAch ||= []).push(a.name); } }
    let ms = 0; for (const it of MILESTONE_ITEMS) ms += milestoneLevel(S.made[it.n]);
    if (ms !== this.milestones) { if (ms > this.milestones) this.emit('milestone', ms); this.bump(); }
  }
  autoLevel() { // automation controller: spends at most 5% of cash on the cheapest useful level
    const cap = this.fx.auto * 10; if (!cap || this.S.autoOff) return;
    const budget = this.S.money.mul(.05); let best = null, bc = null, bR = null;
    for (const R of this.S.regions) if (R) for (const e of R.ents.values()) if (this.build.canLevel(e) && e.lv < cap && e.act && ['drill', 'maker', 'sell'].includes(e.d.role)) { const c = this.build.levelCost(e, 1); if (!bc || c.lt(bc)) { bc = c; best = e; bR = R; } }
    if (best && bc.lt(budget) && this.pay(bc)) { best.lv++; best.inv = best.inv.add(bc); this.S.st.levels++; this.S.st.bestLevel = Math.max(this.S.st.bestLevel, best.lv); bR.fxv = -1; this.emit('level', { e: best, n: 1, auto: true, R: bR }); }
  }
  // ---- time ------------------------------------------------------------------------------------------------------
  // Advance by real seconds. The visible region runs in detail, the others once a second in aggregate.
  update(dt) {
    if (this.fxDirty) this.calcFx();
    this.acc += Math.min(dt, .5); let n = 0;
    while (this.acc >= TICK && n++ < 12) { this.acc -= TICK; this.region.tick(); this.transport.tick(TICK); this.flush(); }
    if (n >= 12) this.acc = 0;
    this.bgT += dt;
    if (this.bgT >= 1) { const s = Math.min(this.bgT, 5); this.bgT = 0; for (const R of this.S.regions) if (R && R !== this.region) coarse(R, s); this.flush(); this.second(s); }
  }
  second(s) {
    const S = this.S; S.play += s; S.run.t += s; S.last = Math.max(S.last, Date.now());
    let m = 0, b = 0, p = 0; for (const R of S.regions) if (R) { for (const e of R.ents.values()) if (BELTY[e.d.role]) b++; else if (e.act && e.d.role !== 'pole') m++; p += R.power.gen; }
    S.st.machines = m; S.st.belts = b; S.st.powerPeak = Math.max(S.st.powerPeak, p);
    this.rates(s); this.research(); this.stepEvents(s); this.stepDaily(Date.now()); this.checkAch(); this.autoLevel();
    const dv = this.flag('dividend'); if (dv && S.layers[0]) { const g = this.prestigeGain(0).mul(.05 * dv * s / 60); if (g.gt(ZERO)) { const L = S.layers[0]; L.cur = L.cur.add(g); L.total = L.total.add(g); L.cycle = L.cycle.add(g); if (((this.dvT = (this.dvT || 0) + s)) > 10) { this.dvT = 0; this.bump(); } } }
    if (this.fxDirty) this.calcFx();
    this.emit('second', s);
  }
  rates(s) {
    const st = this.S.st, k = this.last || (this.last = { rp: st.rp, c: st.crafted, o: st.extracted }), a = 1 - Math.pow(.9, s);
    const e = (o, v) => { const r = (o || 0) + (v / s - (o || 0)) * a; return r < 1e-5 ? 0 : r; };
    st.rpRate = e(st.rpRate, st.rp - k.rp); st.madeRate = e(st.madeRate, st.crafted - k.c); st.oreRate = e(st.oreRate, st.extracted - k.o);
    k.rp = st.rp; k.c = st.crafted; k.o = st.extracted;
  }
  // Aggregated catch-up. Returns a summary. `pause` lets the caller yield between slices to stay responsive.
  async catchUp(sec, pause) {
    sec = Math.min(OFFLINE_MAX, Math.max(0, sec));
    const S = this.S, sum = { sec, earned: S.st.earned, rp: S.st.rp, made: S.made.slice(), dep: S.st.depleted, limits: [], tech: null, ach: null };
    if (sec < 1) return null;
    if (this.fxDirty) this.calcFx();
    this.quiet = true; this.sumTech = null; this.sumAch = null;
    if (S.event) { S.event = null; this.bump(); this.calcFx(); }
    const regs = S.regions.filter(Boolean); let nodes = 0;
    for (const R of regs) nodes += R.ents.size;
    const steps = Math.max(60, Math.min(20000, Math.floor(6e6 / (nodes * 2 + 50)))), dt = Math.max(1, Math.min(120, sec / steps));
    let left = sec, t0 = nowMs(), slow = 0;
    try {
      while (left > 1e-6) {
        const d = Math.min(dt, left); left -= d;
        for (const R of regs) coarse(R, d);
        this.transport.flow(d); this.flush(); slow += d;
        if (slow >= 30 || left <= 0) { S.play += 0; this.research(); this.checkAch(); if (this.fxDirty) this.calcFx(); slow = 0; }
        if (pause && nowMs() - t0 > 24) { await pause(1 - left / sec); t0 = nowMs(); }
      }
    } finally { this.quiet = false; }
    for (const h of regs.flatMap(R => R.list.hub || [])) h.kwX = 0;
    sum.earned = S.st.earned.sub(sum.earned).max(ZERO); sum.rp = S.st.rp - sum.rp; sum.dep = S.st.depleted - sum.dep;
    sum.made = S.made.map((v, i) => [i, v - sum.made[i]]).filter(v => v[1] > 0);
    sum.tech = this.sumTech; sum.ach = this.sumAch; sum.limits = regs.flatMap(R => limits(R)); this.last = null;
    this.checkAch(); if (this.fxDirty) this.calcFx();
    return sum;
  }
  // Seconds to credit since the last save. A clock set backwards earns nothing; the reference point only moves forward.
  elapsed(now = Date.now()) {
    const S = this.S; if (!Number.isFinite(S.last) || !Number.isFinite(now)) { S.last = Number.isFinite(now) ? now : 0; return 0; }
    const d = (now - S.last) / 1000; if (d <= 0) return 0; S.last = now; return Math.min(OFFLINE_MAX, d);
  }
  // ---- save format ---------------------------------------------------------------------------------------------------
  serialize(now = Date.now()) {
    const S = this.S; S.last = Math.max(S.last, now);
    const L = S.layers.map(l => l && { ...l, cur: l.cur.toString(), total: l.total.toString(), cycle: l.cycle.toString() });
    return {
      ...S, money: S.money.toString(), made: Object.fromEntries(S.made.map((v, i) => [ITEMS[i].id, Math.round(v)]).filter(v => v[1])), regions: S.regions.map(R => R && R.save()), layers: L,
      run: { ...S.run, earned: S.run.earned.toString() }, st: { ...S.st, earned: S.st.earned.toString() }, routes: this.transport.save(),
    };
  }
  load(o) {
    this.reset(); this.create({ name: o.name, seed: o.seed, hard: !!o.hard, now: o.created });
    const S = this.S, keep = { ...S };
    this.counts = {};
    Object.assign(S, o, { money: Big.of(o.money), made: keep.made.map((_, i) => o.made?.[ITEMS[i].id] || 0), st: { ...keep.st, ...o.st, earned: Big.of(o.st.earned) }, run: { ...o.run, earned: Big.of(o.run.earned) } });
    delete S.routes;
    for (const id in S.tech) if (!TECH[id]) delete S.tech[id];
    S.queue = (S.queue || []).filter(q => TECH[q]); for (const id in S.bag) if (!ITEM[id]) delete S.bag[id];
    S.layers = (o.layers || []).map(l => l ? { ...l, cur: Big.of(l.cur), total: Big.of(l.total), cycle: Big.of(l.cycle) } : { cur: ZERO, total: ZERO, cycle: ZERO, skills: {}, times: 0 });
    this.transport = new Transport(this); this.build = new Builder(this);
    this.bump(); this.fx = { veins: 1, storage: 1 }; S.regions = REGIONS.map(() => null); this.calcFx();
    o.regions.forEach((r, i) => { if (r && i < REGIONS.length) { const R = S.regions[i] = new Region(this, i); R.load(r); R.relink(); } });
    if (!S.regions[S.cur]) S.cur = 0; if (!S.regions[0]) this.openRegion(0, true);
    this.bump(); this.calcFx();
    for (const r of o.routes || []) this.transport.add(r.type, r.a, r.b, r.item ? ITEM[r.item]?.n ?? -1 : -1, r.veh.map(v => ({ ph: v[0], t: v[1], it: v[2], n: v[3], w: 0 })), r.inv, r.id);
    return this;
  }
}
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export function limits(R) { // what is currently holding a region back
  const c = {}; let tot = 0;
  for (const e of R.ents.values()) if (e.d.role === 'maker' || e.d.role === 'drill') { tot++; c[e.st] = (c[e.st] || 0) + 1; }
  const out = [], n = R.def.name, m = (k, t) => { if (c[k]) out.push(`${n}: ${c[k]} machine${c[k] > 1 ? 's' : ''} ${t}`); };
  m(2, 'stopped, output or storage full'); m(3, 'without enough electricity'); m(6, 'not connected to power'); m(5, 'on exhausted deposits');
  if (R.nets.some(x => x.over)) out.push(`${n}: power network over its load limit`);
  if (R.eff < .95) out.push(`${n}: pollution cost ${Math.round((1 - R.eff) * 100)}% efficiency`);
  return out;
}
