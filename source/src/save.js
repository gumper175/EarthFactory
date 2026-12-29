// Save slots in IndexedDB. Each slot keeps two alternating copies plus an hourly backup, all with checksums,
// so an interrupted or damaged write always leaves an older good copy to fall back on.
import { Game, SAVE_VERSION } from './sim/game.js';
import { Big } from './core/big.js';
const DB = 'earth-factorys', FMT = 'earth-factorys-save', CRASH = 'ef2-pending';
export const MAX_SLOTS = 12;
export function sum(s) { let a = 0x811c9dc5, b = 0x1234567; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b + c, 31) ^ (b >>> 13); } return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); }
const open = () => new Promise((ok, no) => { let r; try { r = indexedDB.open(DB, 1); } catch (e) { return no(e); } r.onupgradeneeded = () => r.result.createObjectStore('s'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Storage is blocked by another tab')); });
export class Store {
  constructor() { this.db = null; this.mem = null; this.queue = Promise.resolve(); }
  async init() { try { this.db = await open(); this.db.onversionchange = () => { this.db.close(); this.db = null; }; this.db.onclose = () => { this.db = null; }; } catch { this.mem = new Map(); } return this; }
  get persistent() { return !this.mem; }
  async tx(mode, fn) {
    if (this.mem) return fn(null); if (!this.db) this.db = await open();
    return new Promise((ok, no) => { let out; const t = this.db.transaction('s', mode, mode === 'readwrite' ? { durability: 'strict' } : undefined), s = t.objectStore('s'); t.oncomplete = () => ok(out); t.onerror = t.onabort = () => no(t.error || new Error('Storage write was interrupted')); const r = fn(s); if (r) r.onsuccess = () => { out = r.result; }; });
  }
  get(k) { return this.mem ? Promise.resolve(this.mem.get(k)) : this.tx('readonly', s => s.get(k)); }
  put(k, v) { if (this.mem) { this.mem.set(k, v); return Promise.resolve(); } return this.tx('readwrite', s => s.put(v, k)); }
  del(k) { if (this.mem) { this.mem.delete(k); return Promise.resolve(); } return this.tx('readwrite', s => s.delete(k)); }
  keys() { return this.mem ? Promise.resolve([...this.mem.keys()]) : this.tx('readonly', s => s.getAllKeys()); }
}
export const meta = o => ({ name: o.name, hard: o.hard, seed: o.seed, play: o.play, money: o.money, last: o.last, created: o.created, tech: Object.keys(o.tech).length, regions: o.regions.filter(Boolean).length, resets: o.st.resets, tut: o.tut });
export function wrap(o, seq) { const data = JSON.stringify(o); return { f: FMT, v: SAVE_VERSION, seq, at: Date.now(), meta: meta(o), sum: sum(data), data }; }
export function unwrap(w) { // throws with a readable reason
  if (!w || w.f !== FMT || typeof w.data !== 'string') throw new Error('This is not an Earth Factory’s save');
  if (sum(w.data) !== w.sum) throw new Error('The save is damaged (checksum mismatch)');
  return migrate(JSON.parse(w.data));
}
export function migrate(o) { // each step lifts a save by one version
  if (!o || typeof o !== 'object' || !Number.isInteger(o.v)) throw new Error('The save has no version');
  if (o.v > SAVE_VERSION) throw new Error('This save comes from a newer version of the game');
  if (o.v < 2) return fromAlpha(o);
  return o;
}
const num = (v, d = 0) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : d;
// The alpha had teleporting links and different machines, so a factory cannot be carried over tile by tile.
// Everything of value is: cash plus the full price of every machine, research points, prestige and seed.
export function fromAlpha(a) {
  if (!a || !Array.isArray(a.worlds)) throw new Error('This is not an alpha save');
  let cash = num(a.money); for (const w of a.worlds) for (const m of w?.m || []) cash += num(m.cost);
  const G = new Game().create({ name: 'Alpha factory', seed: String(a.seed ?? 'alpha'), hard: !!a.h, tutorial: false }), S = G.S; S.money = Big.of(Math.min(cash, 1e15)); S.rp = Math.min(num(a.r), 1e6); S.st.taps = num(a.taps); S.st.earned = Big.of(Math.min(num(a.earned), 1e15)); S.play = num(a.time);
  const lv = Math.min(200, Math.floor(num(a.level))) + Math.min(200, Math.floor(num(a.points))); if (lv > 0) { S.layers[0] = { cur: Big.of(lv), total: Big.of(lv), cycle: Big.of(lv), skills: {}, times: 1 }; S.st.resets = 1; S.st.topLayer = 1; }
  return JSON.parse(JSON.stringify(G.serialize()));
}
export class Saves {
  constructor(store) { this.st = store; this.seq = {}; this.bak = {}; }
  async list() { // newest first; also reports slots whose every copy is damaged
    const keys = await this.st.keys(), ids = [...new Set(keys.filter(k => typeof k === 'string' && /^slot\//.test(k)).map(k => k.split('/')[1]))], out = [];
    for (const id of ids) { const l = await this.copies(id), g = l.find(q => q.ok); out.push(g ? { id, meta: g.w.meta, at: g.w.at, ok: true } : { id, ok: false, meta: { name: 'Damaged save' }, at: 0 }); }
    return out.sort((a, b) => b.at - a.at);
  }
  async copies(id) {
    const l = []; for (const c of ['A', 'B', 'H']) { let w = null; try { w = await this.st.get(`slot/${id}/${c}`); } catch { /* unreadable copy */ } if (w) { const ok = typeof w.data === 'string' && sum(w.data) === w.sum; l.push({ c, w, ok }); } }
    try { const p = JSON.parse(localStorage.getItem(CRASH) || 'null'); if (p && p.id === id && sum(p.w.data) === p.w.sum) l.push({ c: 'P', w: p.w, ok: true }); } catch { /* ignore a torn emergency copy */ }
    return l.sort((a, b) => (b.w.seq || 0) - (a.w.seq || 0) || b.w.at - a.w.at);
  }
  async load(id) {
    const l = await this.copies(id); let err = null; if (!l.length) throw new Error('That slot is empty'); this.seq[id] = Math.max(...l.map(q => q.w.seq || 0));
    for (const q of l) { if (!q.ok) { err ||= new Error('The save is damaged'); continue; } try { const o = unwrap(q.w), G = new Game().load(o); return { game: G, recovered: !!err, at: q.w.at }; } catch (e) { err = e; } }
    throw err;
  }
  write(id, o) { return this.st.queue = this.st.queue.catch(() => {}).then(() => this._write(id, o)); }
  async _write(id, o) {
    if (this.seq[id] === undefined) { const l = await this.copies(id); this.seq[id] = l.length ? Math.max(...l.map(q => q.w.seq || 0)) : 0; }
    const n = ++this.seq[id], w = wrap(o, n), key = `slot/${id}/${n & 1 ? 'A' : 'B'}`; await this.st.put(key, w);
    const back = await this.st.get(key); if (!back || back.sum !== w.sum) throw new Error('The browser did not keep the save');
    if (!this.bak[id] || Date.now() - this.bak[id] > 36e5) { this.bak[id] = Date.now(); try { await this.st.put(`slot/${id}/H`, w); } catch { /* the main copies are safe */ } }
    try { const p = JSON.parse(localStorage.getItem(CRASH) || 'null'); if (p?.id === id && p.w.seq <= n) localStorage.removeItem(CRASH); } catch { /* nothing pending */ }
    return w.meta;
  }
  pending(id, o) { try { localStorage.setItem(CRASH, JSON.stringify({ id, w: wrap(o, (this.seq[id] || 0) + 1) })); return true; } catch { return false; } } // synchronous copy for when the page is closing
  async remove(id) { for (const c of ['A', 'B', 'H']) await this.st.del(`slot/${id}/${c}`); try { const p = JSON.parse(localStorage.getItem(CRASH) || 'null'); if (p?.id === id) localStorage.removeItem(CRASH); } catch { /* */ } delete this.seq[id]; }
  async rename(id, name) { const l = await this.copies(id), g = l.find(q => q.ok); if (!g) throw new Error('The save is damaged'); const o = JSON.parse(g.w.data); o.name = name; this.seq[id] = Math.max(...l.map(q => q.w.seq || 0)); return this.write(id, o); }
  async export(id) { const l = await this.copies(id), g = l.find(q => q.ok); if (!g) throw new Error('No readable copy'); return JSON.stringify(g.w); }
  newId() { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  async import(text) { // validates completely, including a trial load, before anything is stored
    if (text.length > 3e7) throw new Error('File is too large'); let w; try { w = JSON.parse(text); } catch { throw new Error('That file is not valid JSON'); }
    const o = w && w.f === FMT ? unwrap(w) : migrate(w), G = new Game().load(o); for (let i = 0; i < 20; i++) G.region.tick(); if (!(await this.room())) throw new Error(`You can keep up to ${MAX_SLOTS} slots. Delete one first`);
    const id = this.newId(); await this.write(id, o); return { id, name: o.name };
  }
  async room() { return (await this.list()).length < MAX_SLOTS; }
  alpha() { const l = []; for (const k of ['ef1', 'ef2', 'ef3']) { try { const a = JSON.parse(localStorage.getItem(k) || 'null'); if (a && Array.isArray(a.worlds) && !localStorage.getItem('ef2-imported-' + k)) l.push([k, a]); } catch { /* not an alpha save */ } } return l; }
  async importAlpha() { let n = 0; for (const [k, a] of this.alpha()) { if (!(await this.room())) break; const o = fromAlpha(a); o.name = 'Alpha slot ' + k[2]; await this.write(this.newId(), o); localStorage.setItem('ef2-imported-' + k, '1'); n++; } return n; }
}
