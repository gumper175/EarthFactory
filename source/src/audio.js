// All sound is synthesised here with Web Audio: two original chiptune pieces, effects and quiet machine ambience.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// Chords as MIDI notes [bass, ...voicing]; one chord per bar.
const SONGS = {
  menu: { bpm: 72, bars: [[41, 60, 64, 67, 69], [38, 60, 65, 69, 72], [43, 58, 62, 65, 69], [36, 58, 62, 64, 67], [41, 60, 64, 67, 72], [45, 60, 64, 67, 71], [46, 58, 62, 65, 69], [48, 58, 62, 64, 67]], swing: .06,
    lead: [[0, 76, 3], [4, 74, 2], [6, 72, 2], [16, 69, 6], [32, 74, 3], [36, 72, 2], [38, 70, 2], [48, 67, 6], [64, 76, 3], [68, 77, 2], [70, 79, 2], [80, 76, 5], [88, 74, 4], [96, 77, 3], [100, 74, 3], [104, 72, 4], [112, 70, 4], [118, 67, 6]] },
  game: { bpm: 88, bars: [[38, 60, 65, 69, 72], [38, 60, 64, 69, 72], [46, 58, 62, 65, 69], [43, 58, 62, 67, 70], [41, 60, 65, 69, 72], [36, 60, 64, 67, 70], [46, 58, 62, 65, 70], [45, 57, 61, 64, 67]], swing: .04,
    lead: [[0, 77, 2], [3, 76, 1], [4, 74, 4], [12, 69, 2], [14, 72, 2], [16, 74, 6], [32, 77, 2], [35, 79, 1], [36, 81, 4], [44, 79, 2], [46, 77, 2], [48, 74, 7], [64, 72, 2], [66, 74, 2], [68, 77, 5], [80, 76, 2], [83, 72, 1], [84, 67, 6], [96, 70, 2], [98, 74, 2], [100, 77, 4], [108, 76, 2], [110, 74, 2], [112, 73, 4], [120, 69, 6]] },
};
export class Audio {
  constructor(prefs) { this.p = prefs; this.ctx = null; this.song = null; this.want = null; this.last = {}; this.voices = 0; this.step = 0; }
  unlock() { // must run inside a tap on iOS
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; let c; try { c = this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
      const g = () => c.createGain(); this.master = g(); this.mus = g(); this.fx = g(); this.amb = g(); const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.soft = c.createBiquadFilter(); this.soft.type = 'lowpass'; this.soft.frequency.value = 3600;
      this.mus.connect(this.soft); this.soft.connect(this.master); this.fx.connect(this.master); this.amb.connect(this.fx); this.master.connect(comp); comp.connect(c.destination);
      const d = c.createDelay(1); d.delayTime.value = .34; const fb = g(); fb.gain.value = .32; const wet = g(); wet.gain.value = .28; this.echo = g(); this.echo.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(this.soft);
      const n = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), x = n.getChannelData(0); let s = 1; for (let i = 0; i < x.length; i++) { s = (s * 16807) % 2147483647; x[i] = s / 1073741823.5 - 1; }
      const pulse = duty => { const N = 24, re = new Float32Array(N), im = new Float32Array(N); for (let k = 1; k < N; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty); return c.createPeriodicWave(re, im); }; this.w25 = pulse(.25); this.w12 = pulse(.125);
      this.volumes(); if (this.want) this.play(this.want);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  volumes() { if (!this.ctx) return; const p = this.p, t = this.ctx.currentTime, s = (n, v) => n.gain.setTargetAtTime(v, t, .04); s(this.master, p.mute ? 0 : p.master ** 1.5); s(this.mus, p.music ** 1.5 * .5); s(this.fx, p.sfx ** 1.5 * .9); s(this.amb, .5); }
  suspend() { if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {}); }
  play(name) { this.want = name; if (!this.ctx || this.song === name) return; this.song = name; this.step = 0; this.next = this.ctx.currentTime + .15; this.round = 0; clearInterval(this.iv); this.iv = setInterval(() => this.sched(), 90); }
  tone(o) { // {f, to, t, d, v, w, out, a}
    const c = this.ctx, q = c.createOscillator(), g = c.createGain(), t = o.t ?? c.currentTime, a = o.a ?? .004; if (o.w === 'p25') q.setPeriodicWave(this.w25); else if (o.w === 'p12') q.setPeriodicWave(this.w12); else q.type = o.w || 'square';
    q.frequency.setValueAtTime(o.f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + o.d); q.connect(g); for (const n of [].concat(o.out || this.fx)) g.connect(n); q.start(t); q.stop(t + a + o.d + .03); this.voices++; q.onended = () => { this.voices--; g.disconnect(); };
  }
  hiss(o) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = o.t ?? c.currentTime; s.buffer = this.noise; s.loop = true; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.d); f.Q.value = o.q ?? 1; g.gain.setValueAtTime(o.v, t); g.gain.exponentialRampToValueAtTime(.0001, t + o.d); s.connect(f); f.connect(g); g.connect(o.out || this.fx); s.start(t, (this.step * .137) % .9); s.stop(t + o.d + .02); this.voices++; s.onended = () => { this.voices--; g.disconnect(); }; }
  sched() {
    const c = this.ctx; if (!c || c.state !== 'running') return; if (this.p.mute || !this.p.music || !this.p.master) { this.next = c.currentTime + .1; return; }
    if (this.next < c.currentTime - .5) this.next = c.currentTime + .05; const S = SONGS[this.song], s16 = 60 / S.bpm / 4;
    while (this.next < c.currentTime + .32) {
      const i = this.step, bar = S.bars[(i >> 4) % 8], k = i & 15, r = this.round & 3, t = this.next + (i & 1 ? S.swing * s16 * 2 : 0), M = this.mus, game = this.song === 'game';
      if (k === 0) for (const n of bar.slice(1)) this.tone({ f: mtof(n - 12), t, d: s16 * 15, v: .026, w: 'triangle', a: .35, out: M });
      if (k === 0 || k === 6 || (game && k === 10)) this.tone({ f: mtof(bar[0] + (k === 10 ? 12 : 0)), t, d: s16 * (k ? 3.5 : 5), v: .12, w: 'triangle', out: M });
      const arp = r === 0 ? (i & 1) === 0 : r === 3 ? k % 4 === 0 : true; if (arp) { const n = bar[1 + [0, 2, 1, 3, 2, 1, 3, 2][(game ? i : i >> 1) & 7]]; this.tone({ f: mtof(n + (r === 2 && k > 7 ? 12 : 0)), t, d: s16 * 1.6, v: .016 + (k % 4 === 0 ? .008 : 0), w: 'p12', out: [M, this.echo] }); }
      if (r === 1 || r === 2 || !game) for (const [p, n, l] of S.lead) if (p === i % 128) this.tone({ f: mtof(n - (r === 2 && game ? 12 : 0)), t, d: s16 * l * 1.3, v: .034, w: 'p25', a: .012, out: [M, this.echo] });
      if (game && r) { if (k % 8 === 0) this.tone({ f: 120, to: 44, t, d: .13, v: .1, w: 'sine', out: M }); if (k % 8 === 4) this.hiss({ f: 1800, t, d: .07, v: .028, out: M }); if (i & 1 && r > 1) this.hiss({ f: 7000, type: 'highpass', t, d: .03, v: .012, out: M }); if (k === 14 && r === 2) this.tone({ f: 1244, t, d: .09, v: .012, w: 'square', out: M }); }
      this.next += s16; this.step++; if (this.step >= 128) { this.step = 0; this.round++; }
    }
  }
  sfx(k, arg) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.p.mute || !this.p.sfx || k === 'none') return; const t = c.currentTime, gap = { step: .035, mine: .05, place: .05, sell: .16, belt: .08, spark: .5 }[k] || .03; if (t - (this.last[k] || -9) < gap || this.voices > 40) return; this.last[k] = t;
    const T = (f, d, v, w = 'square', o = {}) => this.tone({ f, d, v, w, t: t + (o.at || 0), to: o.to, out: this.fx }), N = (f, d, v, o = {}) => this.hiss({ f, d, v, t: t + (o.at || 0), to: o.to, q: o.q, type: o.type }), rnd = .95 + Math.random() * .1;
    switch (k) {
      case 'click': T(660, .05, .06); T(990, .05, .04, 'square', { at: .03 }); break;
      case 'tick': T(880, .03, .045); break;
      case 'step': T(520 * rnd, .02, .03, 'triangle'); break;
      case 'cancel': T(440, .06, .055, 'square', { to: 260 }); break;
      case 'error': T(170, .1, .09); T(130, .14, .09, 'square', { at: .09 }); break;
      case 'rotate': N(2400, .05, .08); T(330, .05, .05, 'triangle', { to: 520 }); break;
      case 'place': T(150, .12, .2, 'sine', { to: 60 }); N(900, .09, .16); T(740, .06, .04, 'square', { at: .05 }); break;
      case 'belt': for (let i = 0; i < 4; i++) N(1500 + i * 300, .03, .09, { at: i * .035 }); break;
      case 'remove': N(700, .14, .14, { to: 200 }); T(300, .12, .06, 'square', { to: 110 }); break;
      case 'buy': T(784, .06, .06); T(1175, .1, .06, 'square', { at: .06 }); break;
      case 'upgrade': [523, 659, 784, 1047].forEach((f, i) => T(f, .08, .055, 'square', { at: i * .045 })); break;
      case 'unlock': [440, 554, 659, 880].forEach((f, i) => T(f, .16, .05, 'triangle', { at: i * .07 })); break;
      case 'fanfare': [523, 523, 659, 784, 1047].forEach((f, i) => T(f, i === 4 ? .4 : .12, .06, 'square', { at: [0, .1, .2, .3, .42][i] })); T(262, .5, .08, 'triangle', { at: .42 }); break;
      case 'sell': T(1318 * rnd, .05, .022, 'triangle'); T(1760 * rnd, .08, .02, 'triangle', { at: .04 }); break;
      case 'mine': { const hard = { coal: .7, sand: .5, limestone: .9 }[arg] || 1; N(2600 * rnd * hard, .05, .2, { q: 2 }); T(1500 * rnd * hard, .06, .045, 'square', { to: 700 }); T(110, .07, .13, 'sine', { to: 60 }); break; }
      case 'event': [659, 784, 988].forEach((f, i) => T(f, .2, .05, 'triangle', { at: i * .1 })); break;
      case 'travel': N(400, .5, .1, { to: 2500 }); T(220, .4, .05, 'triangle', { to: 440 }); break;
      case 'prestige': [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => T(f, .5, .05, 'triangle', { at: i * .09 })); N(300, 1.2, .1, { to: 6000 }); break;
    }
  }
  // One quiet sound now and then from a machine that is really running in view.
  machine(id, vol) {
    const c = this.ctx; if (!c || c.state !== 'running' || this.p.mute || !this.p.sfx || this.p.ambient === false || this.voices > 14) return; const o = this.amb, v = Math.min(1, vol), N = (f, d, g, x = {}) => this.hiss({ f, d, v: g * v, out: o, ...x }), T = (f, d, g, w = 'triangle', x = {}) => this.tone({ f, d, v: g * v, w, out: o, ...x });
    if (/drill|excav/.test(id)) { N(600, .16, .1, { q: 3 }); T(70, .16, .1, 'sawtooth', { to: 55 }); } else if (/furnace|smelter/.test(id)) N(420, .5, .07, { to: 200 }); else if (/press|crusher/.test(id)) { T(90, .1, .16, 'sine', { to: 45 }); N(1400, .05, .06, { t: c.currentTime + .07 }); } else if (/gen|plant|mill|wind|hydro|nuclear/.test(id)) T(58, .45, .07, 'sawtooth', { a: .1 }); else if (/refinery|purifier|treat|chem/.test(id)) N(2600, .35, .04, { to: 900 }); else { N(3200, .03, .05); T(420, .04, .03, 'square', { t: c.currentTime + .05 }); }
  }
}
// Short vibration where the device allows it. iOS Safari has no vibration API; a hidden native switch gives a light tick there.
let sw = null;
export function haptic(on, ms = 8) { if (!on) return; if (navigator.vibrate) { navigator.vibrate(ms); return; } if (!sw) { sw = document.createElement('label'); sw.setAttribute('aria-hidden', 'true'); sw.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:-99px'; const i = document.createElement('input'); i.type = 'checkbox'; i.tabIndex = -1; i.setAttribute('switch', ''); sw.append(i); document.body.append(sw); } sw.click(); }
