// HUD, sheets, dialogs, notifications. Panels register live values which refresh a few times per second.
import { h, ic, item } from './dom.js';
import { money, fmt, kw, dur } from '../core/fmt.js';
import { ITEMS } from '../data/items.js';
import { MACHINES, BELT_TIERS } from '../data/machines.js';
import { EVENTS } from '../data/upgrades.js';
import { BELTY, pollutionPenalty } from '../sim/region.js';
import { techFor } from '../sim/build.js';
import * as P from './panels.js';
import { inspectPanel } from './inspect.js';
import { ZERO } from '../core/big.js';

export class UI {
  constructor(app) { this.app = app; this.root = document.getElementById('ui'); this.live = []; this.hudLive = []; this.sheet = null; this.stack = []; this.log = []; this.unread = 0; this.tT = 0; this.lastFocus = null; this.held = false; this.holdTaps(); }
  get G() { return this.app.game; }
  // ---- live values: fn returns a string or runs on an element ----
  L(fn, cls = '', list = this.live) { const e = h('span' + (cls ? '.' + cls : '')); const o = { e, v: null, run: () => { const s = String(fn()); if (s !== o.v) { o.v = s; e.textContent = s; } } }; o.run(); list.push(o); return e; }
  bind(e, fn, list = this.live) { const o = { run: () => fn(e) }; o.run(); list.push(o); return e; }
  btn(label, onclick, o = {}) { const b = h('button.btn' + (o.cls ? '.' + o.cls : ''), { type: 'button', 'aria-label': o.aria, onclick: ev => { this.app.sfx(o.sfx || 'click'); onclick(ev, b); } }, o.icon && ic(o.icon, o.k || 2), label !== null && h('span', label)); if (o.dis) this.bind(b, () => { const d = !!o.dis(); if (b.disabled !== d) b.disabled = d; }); return b; }
  // ---- HUD ----
  buildHud() {
    const a = this.app, L = (f, c) => this.L(f, c, this.hudLive), G = () => this.G; this.hudLive.length = 0; this.root.querySelector('.hud')?.remove(); this.root.querySelector('.dock')?.remove(); this.root.querySelector('.abar')?.remove(); this.root.querySelector('.side')?.remove();
    const small = (cls, icon, body, open, label) => h('button.chip.' + cls, { type: 'button', 'aria-label': label, onclick: () => { a.sfx('click'); this.toggle(open); } }, ic(icon, 1.5), body);
    const powerChip = small('pow', 'bolt', L(() => { const p = G().region.power; return kw(p.need).replace(' ', '') + ' / ' + kw(p.max + (p.bat > 0 ? 0 : 0)).replace(' ', ''); }), 'power', 'Electricity');
    this.bind(powerChip, e => { const n = G().region.nets; e.classList.toggle('bad', n.some(x => x.cons.length && x.sat[1] < .98)); }, this.hudLive);
    const pol = small('pol', 'smog', L(() => fmt(G().region.poll, 0)), 'pollution', 'Pollution'); this.bind(pol, e => { const p = pollutionPenalty(G().region.poll, G().S.hard); e.classList.toggle('bad', p > 0); e.hidden = G().region.poll < 20; }, this.hudLive);
    const ev = h('button.chip.ev', { type: 'button', 'aria-label': 'Active event', onclick: () => this.toggle('goals') }); this.bind(ev, e => { const S = G().S, v = S.event; e.hidden = !v; if (v) { const d = EVENTS.find(q => q.id === v.id), s = `${d.name} ${Math.ceil(v.left)}s`; if (e._s !== s) { e._s = s; e.replaceChildren(ic(d.icon, 1.5), h('span', s)); } } }, this.hudLive);
    const lab = small('lab', 'flask', L(() => { const S = G().S, q = S.queue[0]; if (!q) return fmt(S.rp, 1) + ' RP'; const c = P.techPct(G(), q); return Math.floor(c * 100) + '%'; }), 'research', 'Research'); this.bind(lab, e => { e.hidden = !G().S.st.rp; }, this.hudLive);
    const bell = h('button.sq', { type: 'button', 'aria-label': 'Notifications', onclick: () => { a.sfx('click'); this.toggle('log'); } }, ic('bell', 2), h('i.dot')); this.bind(bell, e => { e.classList.toggle('new', this.unread > 0); }, this.hudLive);
    const inc = L(() => '+' + money(G().income()) + '/s', 'inc');
    this.hud = h('div.hud', h('button.cash', { type: 'button', 'aria-label': 'Money and statistics', onclick: () => { a.sfx('click'); this.toggle('stats'); } }, ic('coins', 2), h('div', L(() => money(G().S.money), 'mon'), inc)),
      h('button.reg', { type: 'button', 'aria-label': 'Regions', onclick: () => { a.sfx('click'); this.toggle('regions'); } }, ic('globe', 2), L(() => G().region.def.short || G().region.def.name)),
      bell, h('button.sq', { type: 'button', 'aria-label': 'Settings', onclick: () => { a.sfx('click'); this.toggle('settings'); } }, ic('gear', 2)),
      h('div.chips', powerChip, lab, pol, ev));
    const tab = (id, icon, label, fn) => h('button.tab', { type: 'button', 'data-tab': id, onclick: () => { a.sfx('click'); fn(); } }, ic(icon, 1), h('span', label));
    this.dock = h('nav.dock', { 'aria-label': 'Main tools' }, tab('build', 't_build', 'Build', () => this.toggle('build')), tab('belts', 't_belt', 'Belts', () => { if (a.tools.mode === 'belt') a.tools.cancel(); else a.tools.set('belt'); }), tab('upgrades', 't_up', 'Upgrades', () => this.toggle('upgrades')), tab('research', 't_lab', 'Research', () => this.toggle('research')), tab('more', 't_more', 'More', () => this.toggle('more')));
    this.side = h('div.side', h('button.sq', { type: 'button', 'aria-label': 'Return to factory centre', onclick: () => { a.sfx('click'); a.home(); } }, ic('home', 2)), h('button.sq', { type: 'button', 'aria-label': 'Undo last construction', onclick: () => a.tools.undo() }, ic('undo', 2)), this.bind(h('button.sq', { type: 'button', 'aria-label': 'Power overlay', onclick: () => { a.sfx('click'); a.tools.view.power = !a.tools.view.power; } }, ic('bolt', 2)), e => e.classList.toggle('on', !!a.tools.view.power), this.hudLive));
    this.abar = h('div.abar', { hidden: true }); this.tutBox = h('div.tut', { hidden: true });
    this.root.prepend(this.hud, this.side, this.tutBox, this.abar, this.dock);
  }
  // ---- action bar for the active tool ----
  bar() {
    const a = this.app, t = a.tools, v = t.view, b = this.abar, G = this.G; if (!b) return; document.body.dataset.mode = t.mode;
    for (const e of this.dock.children) e.classList.toggle('on', e.dataset.tab === 'belts' ? t.mode === 'belt' : this.sheet?.id === e.dataset.tab);
    const act = (icon, label, fn, cls = '', dis = false, name) => h('button.act' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': label, disabled: dis, onclick: fn }, ic(icon, name || /^(split|merg|sort|under)/.test(icon) ? 1 : 2), name && h('small', name));
    const no = () => act('cross', 'Cancel', () => t.cancel(), 'no'), yes = (dis, l = 'Confirm') => act('check', l, () => t.confirm(), 'yes', dis);
    const set = (...k) => { b.replaceChildren(...k.flat().filter(Boolean)); b.hidden = false; b.classList.remove('slim'); };
    const line = (title, sub, bad) => h('div.txt', h('b', title), sub && h('span' + (bad ? '.bad' : ''), sub));
    if (t.mode === 'place' || t.mode === 'move') { const g = v.ghost, d = g.def; set(h('div.row', h('div.th', ic(d.role === 'belt' ? 'belt0_5' : BELTY[d.role] ? { split: 'splitter', merge: 'merger', sort: 'sorter', under: 'under' }[d.role] + g.tier + '_0' + (d.role === 'under' ? '0' : '') : 'thumb_' + d.id, d.size === 3 ? .5 : d.size === 2 ? .7 : 1.2)), line(`${t.mode === 'move' ? 'Move ' + d.name.toLowerCase() : d.name}${d.role === 'under' ? g.io ? ' exit' : ' entry' : ''}${t.mode === 'place' ? '  ' + money(g.cost) : ''}`, g.why || g.note || 'Drag the preview, then confirm', !!g.why)), h('div.acts', no(), act('rotate', 'Rotate', () => t.rotate()), t.mode === 'place' && act('copy', 'Build several in a row', () => { t.multi = !t.multi; a.sfx('tick'); this.bar(); }, t.multi ? 'on' : '', false, 'Repeat'), yes(!g.ok))); return; }
    if (t.mode === 'belt') {
      const p = v.plan, n = p ? p.items.length : 0, text = p ? (p.why || (p.direct ? 'Touching machines connect directly' : `${n} tile${n === 1 ? '' : 's'} of ${BELT_TIERS[t.tier].name.toLowerCase()} belt, ${money(p.cost)}`)) : t.src ? `From ${t.src.d.name.toLowerCase()}: tap the target` : 'Drag to draw. Or tap a source, then a target';
      set(h('div.row', h('div.tiers', BELT_TIERS.map((q, i) => h('button.tier' + (t.tier === i ? '.on' : ''), { type: 'button', 'aria-label': q.name + ' belt', 'aria-pressed': String(t.tier === i), onclick: () => { a.sfx('tick'); t.setTier(i); } }, ic(techFor(G, MACHINES.belt, i) ? 'lock' : `belt${i}_5`, techFor(G, MACHINES.belt, i) ? 1.5 : 1)))), line('Belts', text, p && p.why)),
        h('div.acts', no(), ['splitter', 'merger', 'sorter', 'underground'].map(id => act({ splitter: 'splitter0_0', merger: 'merger0_0', sorter: 'sorter0_0', underground: 'under0_00' }[id], MACHINES[id].name, () => { if (MACHINES[id].tech && !G.S.tech[MACHINES[id].tech]) { a.sfx('error'); this.focusTech = MACHINES[id].tech; return this.open('research'); } a.sfx('click'); t.set('place', { def: MACHINES[id] }); }, MACHINES[id].tech && !G.S.tech[MACHINES[id].tech] ? 'lock part' : 'part')), yes(!p || !!p.why))); return;
    }
    if (t.mode === 'bp') { const q = v.bp; set(h('div.row', line(q.name || 'Blueprint', q.chk.why || `${q.data.list.length} parts, ${money(q.chk.cost)}`, q.chk.why)), h('div.acts', no(), act('rotate', 'Rotate', () => t.rotate()), act('copy', 'Place several', () => { t.multi = !t.multi; this.bar(); }, t.multi ? 'on' : '', false, 'Repeat'), yes(!!q.chk.why))); return; }
    if (t.mode === 'select') { const l = v.marks || [], n = l.length, bl = l.filter(e => BELTY[e.d.role]); set(h('div.row', line(n ? `${n} selected` : 'Select an area', n ? `Refund value ${money(l.reduce((s, e) => s.add(e.inv), ZERO))}` : 'Drag over machines or tap them one by one')), h('div.acts', no(), act('plan', 'Save as blueprint', () => P.saveBlueprint(this), '', !n, 'Copy'), act('up', 'Upgrade selected', () => P.upgradeMarked(this), '', !n, 'Upgrade'), act('trash', 'Remove selected', () => t.removeMarked(), 'del', !n, 'Remove'))); return; }
    if (t.land) { const c = t.land.cost, l = [...new Set(t.land.dep.map(d => ITEMS[d.item].name.toLowerCase()))]; set(h('div.row', line(`Buy land parcel  ${money(c)}`, l.length ? 'Contains ' + l.join(', ') : 'No deposits on it')), h('div.acts', no(), this.bind(yes(!G.S.money.gte(c), 'Buy land'), e => { e.disabled = !G.S.money.gte(c); }, this.barLive = []))); return; }
    if (t.info) { const d = t.info.dep, left = G.region.remaining(d); set(h('div.row', h('div.th', item(d.item, 2)), line(ITEMS[d.item].name, left > 0 ? `${fmt(left, 0)} left in this deposit${t.info.help ? ', drills are helping' : ''}` : 'Exhausted for machines, hand mining still works'))); b.classList.add('slim'); return; }
    b.hidden = true; b.classList.remove('slim');
  }
  // ---- sheets ----
  toggle(id) { if (this.sheet?.id === id) this.closeSheet(); else this.open(id); }
  open(id, arg) {
    if (this.app.tools.mode !== 'idle') this.app.tools.reset(); if (id !== 'inspect') this.app.tools.view.sel = null; this.app.tools.land = null; this.app.tools.view.area = null;
    this.show(id, () => P.PANELS[id](this, arg));
  }
  inspect(e) { this.app.tools.land = null; this.show('inspect', () => inspectPanel(this, e)); this.app.reveal(e); }
  show(id, make) {
    const same = this.sheet?.id === id; const keep = same ? this.sheet.body.scrollTop : 0; const strip = same ? this.sheet.el.querySelector('.tabs')?.scrollLeft || 0 : 0; if (!same) this.lastFocus = document.activeElement;
    this.live = []; const p = make(); if (!p) return this.closeSheet();
    const body = h('div.body' + (p.cls ? '.' + p.cls : ''), p.body); body.id = 'sheet-body';
    const el = h('section.sheet.s-' + id, { role: 'dialog', 'aria-label': p.title, tabindex: '-1' }, h('header', p.icon && ic(p.icon, 2), h('h2', p.title), p.head, h('button.x', { type: 'button', 'aria-label': 'Close', onclick: () => { this.app.sfx('cancel'); this.closeSheet(); } }, ic('cross', 2))), p.top, body, p.foot);
    if (same) el.classList.add('still'); else for (const t of document.querySelectorAll('.toast.gold')) t.remove(); this.sheet?.el.remove(); this.sheet = { id, el, body, make, sig: p.sig, last: p.sig && p.sig(), tick: p.tick, close: p.close }; this.root.append(el); body.scrollTop = keep; const T = el.querySelector('.tabs'), on = T?.querySelector('.on'); if (on) { T.scrollLeft = strip; const l = on.offsetLeft - T.offsetLeft, r = l + on.offsetWidth; if (l < T.scrollLeft) T.scrollLeft = l - 24; else if (r > T.scrollLeft + T.clientWidth) T.scrollLeft = r - T.clientWidth + 24; } document.body.dataset.sheet = id; if (!same) el.focus({ preventScroll: true }); p.ready?.(el, same); this.bar();
  }
  holdTaps() { // no refresh while a finger rests on a panel, or the button under it would be gone before the click
    const free = () => setTimeout(() => { this.held = false; }, 80); addEventListener('pointerdown', e => { if (e.target.closest?.('.sheet')) this.held = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, free, true); window.addEventListener('blur', e => { if (e.target === window) free(); });
  }
  rebuild() { if (this.sheet) this.show(this.sheet.id, this.sheet.make); }
  closeSheet(quiet) { if (!this.sheet) return; const s = this.sheet; this.sheet = null; this.live = []; s.close?.(); s.el.remove(); delete document.body.dataset.sheet; if (s.id === 'inspect' && !quiet) this.app.tools.view.sel = null; if (!quiet) this.lastFocus?.focus?.({ preventScroll: true }); this.bar(); }
  // ---- dialogs ----
  dialog({ title, icon, body, buttons, cls = '', wide }) {
    const live = this.live, prev = document.activeElement, close = () => { d.remove(); document.removeEventListener('keydown', key, true); prev?.focus?.({ preventScroll: true }); if (!this.sheet) this.live = []; };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); const c = buttons.find(b => b.cancel); if (c) { close(); c.fn?.(); } } if (e.key === 'Tab') { const f = [...d.querySelectorAll('button,input,select,textarea')].filter(x => !x.disabled); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } };
    const d = h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('div.dlg' + (cls ? '.' + cls : '') + (wide ? '.wide' : ''), h('header', icon && ic(icon, 2), h('h2', title)), h('div.dbody', body), h('div.dbtn', buttons.map(b => h('button.btn' + (b.cls ? '.' + b.cls : ''), { type: 'button', disabled: b.dis, onclick: () => { this.app.sfx(b.cancel ? 'cancel' : 'click'); if (b.keep && b.fn() === false) return; close(); if (!b.keep) b.fn?.(); } }, h('span', b.label))))));
    document.body.append(d); document.addEventListener('keydown', key, true); this.live = live; (d.querySelector('input') || d.querySelector('.dbtn button:last-child'))?.focus({ preventScroll: true }); return close;
  }
  confirm({ title, text, yes = 'Yes', no = 'Cancel', danger, icon }, fn) { this.dialog({ title, icon, body: (Array.isArray(text) ? text : [text]).map(t => h('p', t)), buttons: [{ label: no, cancel: true }, { label: yes, cls: danger ? 'red' : 'green', fn }] }); }
  prompt({ title, label, value = '', yes = 'Save', max = 28 }, fn) { const i = h('input.in', { type: 'text', value, maxlength: String(max), autocomplete: 'off', 'aria-label': label }); this.dialog({ title, body: [h('label.fld', label, i)], buttons: [{ label: 'Cancel', cancel: true }, { label: yes, cls: 'green', keep: true, fn: () => { const v = i.value.trim(); if (!v) { i.focus(); return false; } fn(v); } }] }); }
  // ---- notifications ----
  toast(text, kind = '', icon) {
    const now = performance.now(); if (this.lastToast && this.lastToast.text === text && now - this.lastToast.t < 1500) return; this.lastToast = { text, t: now };
    let box = document.getElementById('toasts'); const e = h('div.toast' + (kind ? '.' + kind : ''), { role: kind === 'bad' ? 'alert' : 'status' }, icon && ic(icon, 2), h('span', text)); box.append(e); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => e.classList.add('out'), kind === 'bad' ? 2600 : 3200); setTimeout(() => e.remove(), 3700);
  }
  note(text, icon, open) { this.log.unshift({ text, icon, open, t: Date.now() }); if (this.log.length > 60) this.log.pop(); this.unread++; if (!this.sheet && !document.querySelector('.modal')) this.toast(text, 'gold', icon); } // open panels are not covered, the bell keeps the message
  // ---- tick ----
  tick(dt) {
    if ((this.tT += dt) < .2) return; const s = this.tT; this.tT = 0; for (const o of this.hudLive) o.run();
    const t = this.app.tools; if (t.mode === 'place' || t.mode === 'bp' || t.mode === 'belt') { const o = t.view.ghost?.why || t.view.bp?.chk?.why || t.view.plan?.why; t.refresh(); const n = t.view.ghost?.why || t.view.bp?.chk?.why || t.view.plan?.why; if (o !== n && this.app.input.mode !== 'tool') this.bar(); }
    if (t.land && this.barLive) for (const o of this.barLive) o.run();
    const q = this.sheet; if (q) { if (q.sig && !this.held) { const v = q.sig(); if (v !== q.last && !q.el.querySelector('input:focus,select:focus')) { q.last = v; this.rebuild(); return; } } for (const o of this.live) o.run(); q.tick?.(s); }
  }
  hideGame() { this.closeSheet(true); this.root.hidden = true; }
}
export { dur };
