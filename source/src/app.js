// Entry point: loads assets, owns the main loop, connects simulation, renderer, input, sound, saves and menus.
import { Renderer, T, rgba, hexc, SPR } from './render/renderer.js';
import { Camera, Input } from './input.js';
import { Tools } from './tools.js';
import { UI } from './ui/ui.js';
import { Menu, offlineReport } from './ui/menu.js';
import { PANELS } from './ui/panels.js';
import { setAtlas, h } from './ui/dom.js';
import { Audio, haptic } from './audio.js';
import { Store, Saves } from './save.js';
import { Tutorial } from './tutorial.js';
import { Game } from './sim/game.js';
import { demoGame } from './demo.js';
import { fmtOpt, dur } from './core/fmt.js';
import { MACHINES, visualTier } from './data/machines.js';
import { layer } from './data/prestige.js';
import { BELTY } from './sim/region.js';
import { ITEMS } from './data/items.js';
import { REGIONS } from './data/regions.js';
const DEF = { master: .8, music: .55, sfx: .8, mute: false, ambient: true, haptics: true, fps: 60, saver: false, light: true, smoke: true, night: true, showFps: false, quickBelt: false, grid: false, keepOre: false, autosave: 60, scale: 1, contrast: false, plain: false, reduce: false, numbers: 'short', beltTier: 0, amt: 1, slot: null };
const DAY = 600; // seconds per cosmetic day

export class App {
  constructor() { let p = {}; try { p = JSON.parse(localStorage.getItem('ef2-prefs') || '{}'); } catch { /* defaults */ } this.prefs = { ...DEF, ...p }; if (!localStorage.getItem('ef2-prefs') && matchMedia('(prefers-reduced-motion: reduce)').matches) this.prefs.reduce = true; this.game = null; this.slot = null; this.inMenu = true; this.time = 0; this.hist = { inc: [], pow: [], poll: [] }; this.frames = 0; this.lastSave = 0; this.busy = false; }
  savePrefs() { try { localStorage.setItem('ef2-prefs', JSON.stringify(this.prefs)); } catch { /* private mode */ } }
  async start() {
    const cv = document.getElementById('game'); this.audio = new Audio(this.prefs); this.cam = new Camera(); this.rd = new Renderer(cv); this.ui = new UI(this); this.ui.amt = this.prefs.amt; this.tools = new Tools(this); this.menu = new Menu(this); this.tut = new Tutorial(this);
    const img = new Image(); img.src = 'atlas.png'; this.store = new Store(); this.saves = new Saves(this.store);
    await Promise.all([img.decode(), this.store.init(), document.fonts.load('15px "Jersey 15"').catch(() => {})]);
    setAtlas(img); this.rd.setImage(img, '"Jersey 15"'); this.input = new Input(cv, this.cam, this.handlers()); this.applyPrefs(); this.resize(); this.bindWindow(); this.game = this.demo = demoGame(); this.cam.x = 1; this.cam.y = 5; this.cam.z = this.menuZoom();
    if (navigator.storage?.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
    await this.toMenu(true); document.getElementById('boot')?.remove(); this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop); this.worker();
  }
  menuZoom() { return this.cam.snap(Math.max(.9, Math.min(2.2, Math.max(this.cam.w / 700, this.cam.h / 760)))); }
  worker() { // offline copy with updates that never interrupt a session
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return; navigator.serviceWorker.register('sw.js').then(r => { const had = !!r.active; if (had) setTimeout(() => r.update().catch(() => {}), 800); this.offline = !!navigator.serviceWorker.controller; navigator.serviceWorker.ready.then(() => { this.offline = true; }); const ask = w => { if (!w || !navigator.serviceWorker.controller) return; this.ui.confirm({ title: 'Update ready', text: 'A new version has been downloaded. Your game is saved before restarting.', yes: 'Restart now', no: 'Later' }, async () => { if (!this.inMenu) await this.save(true); let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!once) { once = true; location.reload(); } }); w.postMessage('activate'); }); }; if (r.waiting) ask(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ask(r.waiting); }); }); }).catch(() => {});
  }
  // ---- preferences and window ----
  applyPrefs() {
    const p = this.prefs, d = document.documentElement; fmtOpt.sci = p.numbers === 'sci'; d.style.setProperty('--ui', p.scale); d.classList.toggle('contrast', p.contrast); d.classList.toggle('plain', p.plain); d.classList.toggle('reduce', p.reduce); this.audio.volumes(); this.rd.q.light = p.light && !p.saver; this.rd.q.smoke = p.smoke && !p.saver; this.fpsBox ||= document.getElementById('fps'); this.fpsBox.hidden = !p.showFps; if (this.cam.w > 1) this.resize();
  }
  resize() {
    const v = window.visualViewport, w = Math.round(window.innerWidth), hh = Math.round(window.innerHeight); const dpr = this.prefs.saver ? 1 : Math.min(3, window.devicePixelRatio || 1); this.cam.resize(w, hh, dpr); this.rd.g.resize(Math.max(1, Math.round(w * dpr)), Math.max(1, Math.round(hh * dpr))); const c = this.rd.g.canvas; c.style.width = w + 'px'; c.style.height = hh + 'px';
    const land = w > hh && hh < 620, wide = w >= 1000 && hh >= 620; document.body.dataset.layout = land ? 'land' : wide ? 'wide' : 'port'; if (v && v.scale > 1.01) window.scrollTo(0, 0); if (this.inMenu && this.demo) this.cam.z = this.menuZoom();
  }
  bindWindow() {
    const rs = () => { this.resize(); clearTimeout(this.rt); this.rt = setTimeout(() => this.resize(), 260); }; window.addEventListener('resize', rs); window.addEventListener('orientationchange', () => { this.input.reset(); rs(); }); window.visualViewport?.addEventListener('resize', rs);
    const un = () => this.audio.unlock(); for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, un, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); else this.resume(); }); window.addEventListener('pagehide', () => this.pause()); window.addEventListener('pageshow', () => this.resume()); window.addEventListener('blur', () => { this.input.reset(); this.keys = {}; });
    document.addEventListener('touchmove', e => { if (!e.target.closest?.('.body,.dbody,.tabs,.queue,.chips,input[type=range]')) e.preventDefault(); }, { passive: false }); document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
    this.keys = {}; window.addEventListener('keydown', e => this.key(e)); window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
  }
  key(e) {
    if (this.inMenu || e.target.closest?.('input,select,textarea') || document.querySelector('.modal')) return; const k = e.key.toLowerCase(), t = this.tools, ui = this.ui; if (e.ctrlKey || e.metaKey) { if (k === 'z') { e.preventDefault(); t.undo(); } if (k === 's') { e.preventDefault(); this.save(true).then(r => ui.toast(r.ok ? 'Game saved' : r.why, r.ok ? '' : 'bad')); } return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { if (e.target.closest?.('.body')) return; this.keys[k] = true; e.preventDefault(); return; } if (e.repeat && !['+', '-', '='].includes(k)) return;
    const f = { escape: () => { if (!t.cancel()) { if (ui.sheet) ui.closeSheet(); } }, enter: () => { if (e.target.closest?.('button')) return false; if (t.mode !== 'idle' || t.land) t.confirm(); }, r: () => t.rotate(), b: () => ui.toggle('build'), c: () => t.mode === 'belt' ? t.cancel() : t.set('belt'), u: () => ui.toggle('upgrades'), t: () => ui.toggle('research'), m: () => ui.toggle('more'), p: () => { t.view.power = !t.view.power; }, delete: () => t.mode === 'select' ? t.removeMarked() : t.view.sel && t.removeOne(t.view.sel), backspace: () => t.mode === 'select' ? t.removeMarked() : t.view.sel && t.removeOne(t.view.sel), '+': () => this.zoom(1.25), '=': () => this.zoom(1.25), '-': () => this.zoom(.8), ' ': () => { if (e.target.closest?.('button')) return false; this.home(); } }[k]; if (f && f() !== false) e.preventDefault();
  }
  zoom(k) { this.cam.tz = Math.max(this.cam.min, Math.min(this.cam.max, this.cam.snap((this.cam.tz || this.cam.z) * k))); }
  home() { this.cam.go(8, 8, this.cam.snap(this.cam.fit())); }
  goTo(d) { this.cam.go(d.x, d.y); }
  handlers() { const t = this.tools; return { tap: (...a) => !this.inMenu && t.tap(...a), hold: (...a) => !this.inMenu && t.hold(...a), holdEnd: () => t.holdEnd(), dragStart: (...a) => !this.inMenu && t.dragStart(...a), drag: (...a) => t.drag(...a), dragEnd: (...a) => t.dragEnd(...a), dragCancel: () => t.dragCancel(), hover: () => {}, cancel: () => t.cancel() }; }
  sfx(k, a) { this.audio.sfx(k, a); }
  haptic(ms) { haptic(this.prefs.haptics && !this.prefs.saver, ms); }
  groundUrl(g) { this.gu ||= {}; if (this.gu[g]) return this.gu[g]; const c = document.createElement('canvas'), s = [0, 1, 2, 3].map(i => SPR[`ground_${g}${i}`]); c.width = 64; c.height = 64; const x = c.getContext('2d'); s.forEach((q, i) => x.drawImage(this.rd.g.img, q[0], q[1], 32, 32, (i & 1) * 32, (i >> 1) * 32, 32, 32)); return this.gu[g] = c.toDataURL(); }
  reveal(e) { // keep the inspected machine clear of its own panel
    const q = this.ui.sheet && document.querySelector('.sheet'); if (!q) return; const r = { left: q.offsetLeft }, C = this.cam, k = T * C.z, s = e.d.size / 2, side = document.body.dataset.layout !== 'port';
    const x0 = 8, y0 = 64, x1 = side ? r.left - 8 : C.w - 8, y1 = side ? C.h - 8 : C.h - q.offsetHeight - 90, X = C.w / 2 + (e.x + s - C.x) * k, Y = C.h / 2 + C.oy + (e.y + s - C.y) * k, h = s * k;
    if (X - h > x0 && X + h < x1 && Y - h > y0 && Y + h < y1) return; C.go(C.x + (X - (x0 + x1) / 2) / k, C.y + (Y - (y0 + y1) / 2) / k);
  }
  fxLevel(e, n) { const x = (e.x + e.d.size / 2) * T, y = (e.y + e.d.size / 2) * T; this.rd.burst(x, y, this.prefs.reduce ? 4 : 14, { col: hexc('#ffdb6e') }); this.rd.float(x, e.y * T - 14, `Level ${e.lv}`, hexc('#ffdb6e')); if (visualTier(e.lv) !== visualTier(e.lv - n)) { this.tools.puff(e); this.sfx('unlock'); } }
  // ---- game sessions ----
  wire(G) {
    const ui = this.ui, rd = this.rd, B = s => G.on('built', s); B(({ e, R }) => { if (e.d.role === 'gen' || e.d.kw) this.sfx('none'); });
    G.on('sale', ({ e, v }) => { this.saleN = (this.saleN || 0) + 1; e._sv = (e._sv || 0) + v; const t = this.time; if (t - (e._st || 0) > (e.d.batch ? 0 : 1.1)) { e._st = t; rd.float((e.x + e.d.size / 2) * T, e.y * T - 8 - ((e._sl = ((e._sl || 0) + 1) % 2) * 14), '+' + G.$(G.fx.sell.mul(e._sv)), rgba(101, 245, 138), { size: .8 }); e._sv = 0; if (this.visible(e)) this.sfx('sell'); if (e.d.batch) e.shipT = 1.6; } });
    G.on('depleted', ({ R, dep }) => { if (R === G.region) rd.dirtyChunk(dep.cx, dep.cy); ui.note(`${ITEMS[dep.item].name} deposit exhausted in ${R.def.name}`, 'ore', 'resources'); });
    G.on('tech', t => { this.sfx('fanfare'); ui.note(`Researched: ${t.name}`, 'flask', 'research'); }); G.on('ach', a => { this.sfx('unlock'); ui.note(`Achievement: ${a.name}`, a.icon, 'goals'); }); G.on('milestone', n => ui.note(`Production milestone ${n}: selling value up for good`, 'medal', 'goals'));
    G.on('event', e => { this.sfx('event'); ui.note(`${e.name}: ${e.text}`, e.icon, 'goals'); }); G.on('land', () => rd.invalidate()); G.on('region', ({ i }) => ui.note(`${REGIONS[i].name} is open`, 'globe', 'regions')); G.on('travel', () => rd.invalidate());
    G.on('level', ({ e, auto, R }) => { if (auto && R === G.region && this.visible(e)) rd.float((e.x + e.d.size / 2) * T, e.y * T - 10, 'Lv ' + e.lv, hexc('#ffdb6e'), { size: .8 }); });
    G.on('second', () => { const H = this.hist, put = (k, v) => { H[k].push(v); if (H[k].length > 60) H[k].shift(); }; if ((this.hs = (this.hs || 0) + 1) % 5 === 0) { const I = G.income(); put('inc', I.e > 300 ? I.log10() : I.num()); put('pow', G.region.power.use); put('poll', G.region.poll); } });
  }
  visible(e) { const v = this.rd.v; return v && e.x >= v.x0 - 1 && e.x <= v.x1 && e.y >= v.y0 - 1 && e.y <= v.y1; }
  enter(G, id) {
    this.game = G; this.slot = id; this.prefs.slot = id; this.savePrefs(); this.inMenu = false; this.menu.hide(); this.ui.closeAll(); document.body.classList.remove('menu'); this.hist = { inc: [], pow: [], poll: [] }; this.ui.log = []; this.ui.unread = 0; this.wire(G); this.tools.reset(); this.tools.view.power = false; this.ui.root.hidden = false; this.ui.buildHud(); this.ui.bar(); this.tut.attach(G); this.rd.invalidate(); this.cam.x = 8; this.cam.y = 8; this.cam.vx = this.cam.vy = 0; this.cam.tx = null; const c = G.S.cam; if (c && c.length === 3 && c.every(Number.isFinite)) { [this.cam.x, this.cam.y] = c; this.cam.z = Math.max(this.cam.min, Math.min(this.cam.max, c[2])); } else this.cam.z = this.cam.snap(this.cam.fit()); this.audio.play('game'); this.lastSave = this.time; this.lockSlot(id);
  }
  lockSlot(id) { this.unlockSlot?.(); this.unlockSlot = null; if (!navigator.locks) return; navigator.locks.request('ef-slot-' + id, { ifAvailable: true }, l => { if (!l) { this.ui.confirm({ title: 'Open in another tab', text: 'This save is also open somewhere else. Two tabs would overwrite each other. Close one of them.', yes: 'I understand', no: 'Main menu' }, () => {}); return; } return new Promise(ok => { this.unlockSlot = ok; }); }).catch(() => {}); }
  async newGame(o) { if (!(await this.saves.room())) return this.ui.toast('All save slots are in use. Delete one first', 'bad'); const G = new Game().create(o), id = this.saves.newId(); this.enter(G, id); const r = await this.save(true); if (!r.ok) this.ui.toast(r.why, 'bad'); }
  async loadSlot(id) {
    if (this.busy) return; this.busy = true; try { if (!this.inMenu) await this.save(true); const { game, recovered } = await this.saves.load(id); this.enter(game, id); if (recovered) this.ui.confirm({ title: 'Backup used', text: 'The newest copy of this save was damaged, so the game loaded the previous good one.', yes: 'OK' }, () => {}); await this.away(); } catch (e) { console.error(e); this.sfx('error'); this.ui.toast(e.message || 'The save could not be loaded', 'bad'); } finally { this.busy = false; }
  }
  async toMenu(first) { if (!first) { const r = await this.save(true); if (!r.ok) this.ui.toast(r.why, 'bad'); } this.unlockSlot?.(); this.inMenu = true; this.slot = null; this.ui.hideGame(); this.tools.reset(); this.tools.view.power = false; this.tools.view.point = null; this.tools.view.sel = null; document.body.classList.add('menu'); this.game = this.demo || this.game; this.rd.invalidate(); if (this.demo) { this.cam.x = 1; this.cam.y = 5; this.cam.z = this.menuZoom(); this.cam.tx = this.cam.tz = null; this.cam.vx = this.cam.vy = 0; } this.audio.play('menu'); await this.menu.show(); }
  async save(manual) {
    if (this.inMenu || !this.slot) return { ok: true }; this.lastSave = this.time; this.game.S.cam = [+this.cam.x.toFixed(2), +this.cam.y.toFixed(2), +this.cam.z.toFixed(3)];
    try { await this.saves.write(this.slot, this.game.serialize()); this.saveErr = null; return { ok: true }; } catch (e) { const q = e?.name === 'QuotaExceededError'; const why = q ? 'Storage is full. Export this save and delete old slots' : 'Saving failed: ' + (e?.message || 'unknown error'); if (!manual && this.saveErr !== why) this.ui.note(why, 'save', 'saves'); this.saveErr = why; return { ok: false, why }; }
  }
  // ---- background, resume, offline ----
  pause() { if (this.hidden) return; this.hidden = true; this.input.reset(); this.audio.suspend(); if (!this.inMenu && this.slot && !this.catching) { const G = this.game; this.game.S.cam = [this.cam.x, this.cam.y, this.cam.z]; this.saves.pending(this.slot, G.serialize()); this.save(); } }
  async resume() { if (!this.hidden || document.hidden) return; this.hidden = false; this.last = performance.now(); if (this.audio.ctx) this.audio.unlock(); this.rd.invalidate(); if (!this.inMenu && !this.catching) await this.away(); }
  async away() { // everything between the last save and now, once
    const G = this.game, s = G.elapsed(); if (s < 2) return; const long = s > 60; let box = null; this.catching = true;
    if (long) { box = h('div.modal', h('div.dlg', h('header', h('h2', 'Catching up')), h('div.dbody', h('p', `Working through ${dur(s)}`), h('div.bar', this.cb = h('i'))))); document.body.append(box); }
    try { const sum = await G.catchUp(s, p => { if (this.cb) this.cb.style.width = p * 100 + '%'; return new Promise(r => setTimeout(r, 0)); }); if (sum && sum.sec >= 60 && G === this.game) offlineReport(this.ui, sum, G); } finally { box?.remove(); this.catching = false; this.last = performance.now(); } this.rd.invalidate(); await this.save();
  }
  prestige(n) { const G = this.game, r = G.prestige(n); if (r.why) return this.ui.toast(r.why, 'bad'); this.sfx('prestige'); this.ui.closeAll(); this.tools.reset(); this.rd.invalidate(); this.home(); const f = document.getElementById('flash'); f.style.setProperty('--fc', layer(n).color); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); this.ui.note(`${layer(n).name}: +${r.gain} ${layer(n).cur}`, layer(n).icon, 'prestige'); setTimeout(() => this.ui.open('prestige'), 900); this.save(true); }
  travel(i) { this.ui.closeSheet(true); this.tools.reset(); this.ui.bar(); this.game.travel(i); this.sfx('travel'); this.cam.x = 8; this.cam.y = 8; this.cam.tx = null; const f = document.getElementById('flash'); f.style.setProperty('--fc', '#10121b'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); document.getElementById('toasts').replaceChildren(); this.ui.toast(REGIONS[i].name, 'gold', 'globe'); }
  // ---- main loop ----
  loop(now) {
    requestAnimationFrame(this.loop); if (this.hidden) return; const p = this.prefs, cap = p.saver ? 30 : p.fps, min = 1000 / cap - 2.5; if (cap < 120 && now - this.last < min) return;
    let dt = (now - this.last) / 1000; this.last = now; if (dt > 5 && !this.inMenu && !this.catching) { this.away(); dt = .1; } dt = Math.min(Math.max(dt, 0), .25); this.time += dt; const G = this.game, c = this.cam;
    if (!this.catching) { try { if (this.inMenu) this.demo.demo(dt); else G.update(dt); } catch (e) { if (!this.err) { this.err = e; console.error(e); this.ui.toast('Internal error: ' + e.message, 'bad'); } } }
    this.rd.alpha = p.reduce ? 0 : G.acc;
    if (this.inMenu) { const t = this.time * .035; if (!p.reduce) { c.x = 1 + Math.sin(t) * 3.4; c.y = 5 + Math.sin(t * 1.7) * 2.2; } } else { const k = this.keys, sp = 14 * dt / Math.sqrt(c.z); const dx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), dy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0); if (dx || dy) { c.x += dx * sp; c.y += dy * sp; c.tx = null; } this.input.step(dt); this.tools.step(dt); }
    c.step(dt, !p.reduce); const v = this.tools.view; v.grid = p.grid || ['place', 'move', 'belt', 'bp'].includes(this.tools.mode); const day = (this.time % DAY) / DAY; v.night = p.night && !this.inMenu ? Math.max(0, Math.min(1, (Math.sin(day * Math.PI * 2 - .9) - .15) * 1.8)) : this.inMenu ? .15 : 0;
    this.rd.draw(G, c, v, this.time, dt);
    if (!this.inMenu) { this.ui.tick(dt); this.tut.tick(dt); if (this.time - this.lastSave > p.autosave) this.save(); } this.ambient(dt);
    if (p.showFps) { this.frames++; this.ft = (this.ft || 0) + dt; if (this.ft >= .5) { const s = this.rd.stats; this.fpsBox.textContent = `${Math.round(this.frames / this.ft)} fps  ${s.quads} quads  ${s.draws} draws`; this.frames = 0; this.ft = 0; } }
  }
  ambient(dt) { if ((this.at = (this.at || 0) - dt) > 0) return; this.at = .28 + Math.random() * .4; const l = this.rd.mach.filter(e => e.act && !e.veh && !BELTY[e.d.role] && e.d.role !== 'pole'); if (!l.length) return; const e = l[Math.random() * l.length | 0], d = Math.hypot(e.x - this.cam.x, e.y - this.cam.y); this.audio.machine(e.d.id, (this.inMenu ? .5 : 1) * Math.min(1, this.cam.z) * Math.max(.1, 1 - d / 14)); }
}
import { routeBelt } from './sim/path.js';
const app = new App(); app.D = MACHINES; app.route = routeBelt; window.EF = app; // exposed for the automated browser tests
UI.prototype.dialogPanel = function (id) { const q = PANELS[id](this); this.live = []; this.dialog({ title: q.title, icon: q.icon, wide: true, body: q.body, buttons: [{ label: 'Close', cancel: true }] }); };
UI.prototype.closeAll = function () { this.closeSheet(true); document.querySelectorAll('.modal').forEach(e => e.remove()); };
app.start().catch(e => { console.error(e); const b = document.getElementById('boot'); if (b) b.textContent = /WebGL/.test(e.message) ? 'This game needs WebGL, which is switched off or missing in this browser.' : 'The game could not start: ' + e.message; });
