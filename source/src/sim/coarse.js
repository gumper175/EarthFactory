// Aggregated simulation: belts collapse into routes with capacity, machines work in batches of `dt` seconds.
// Used for regions off screen (dt ~1 s) and for offline catch-up (dt up to minutes). Items already on belts stay there.
import { BELTY, NI, ST, WASTE, DX, DY } from './region.js';
import { SPACING } from '../data/machines.js';

export function buildGraph(R) {
  if (R.dirty) R.relink();
  if (R.fxv !== R.game.fxv) R.refresh();
  const L = R.list, pools = new Map();
  const pool = b => { let p = pools.get(b); if (!p) pools.set(b, p = { rate: 0, left: 0, b }); return p; };
  const trace = targets => { // follow belts from an output side to every machine they can reach
    const out = [];
    for (const t of targets) walk(t, 1 / targets.length, [], null, new Set());
    function walk(t, w, rules, first, seen) {
      while (t && BELTY[t.d.role]) {
        if (seen.has(t)) return;
        seen.add(t); first ||= pool(t);
        const last = pool(t);
        if (t.out3) {
          const o = t.out3;
          if (t.d.role === 'sort') {
            if (o[0]) go(o[0], w, t.f < 0 ? rules : [...rules, [t.f, true]], last);
            if (t.f >= 0) { const s = [o[1], o[2]].filter(Boolean); for (const q of s) go(q, w / s.length, [...rules, [t.f, false]], last); }
          } else { const s = o.filter(Boolean); for (const q of s) go(q, w / s.length, rules, last); }
          return;
        }
        const nx = t.nx;
        if (nx && !BELTY[nx.d.role]) { out.push({ to: nx, w, rules, first, last }); return; }
        t = nx;
      }
      if (t) out.push({ to: t, w, rules, first, last: null });
      function go(q, w2, r2, last) { if (BELTY[q.d.role]) walk(q, w2, r2, first, new Set(seen)); else out.push({ to: q, w: w2, rules: r2, first, last }); }
    }
    return out.slice(0, 64);
  };
  const nodes = [...L.drill, ...L.maker, ...L.store, ...L.hub, ...L.sell, ...L.gen.filter(g => g.fuels)];
  for (const e of nodes) { e.routes = trace(e.outs || []); e.wroutes = trace(e.wouts || []); }
  const order = [], mark = new Set();
  for (const s of nodes) { // reverse post-order = suppliers before consumers
    if (mark.has(s)) continue;
    const st = [[s, 0]]; mark.add(s);
    while (st.length) {
      const top = st[st.length - 1], rs = top[0].routes, k = rs.length + top[0].wroutes.length;
      if (top[1] < k) { const i = top[1]++, t = (i < rs.length ? rs[i] : top[0].wroutes[i - rs.length]).to; if (!mark.has(t)) { mark.add(t); st.push([t, 0]); } } else { order.push(top[0]); st.pop(); }
    }
  }
  order.reverse();
  R.graph = { v: R.topo, fxv: R.fxv, order, pools: [...pools.values()] };
}
function room(e, n, dt) {
  const d = e.d;
  switch (d.role) {
    case 'maker': return e.capI[n] ? Math.max(e.capI[n], useRate(e, n) * dt * 1.5) - e.I[n] : 0;
    case 'sell': return n === WASTE ? 0 : Math.max(e.cap, e.rate * dt * 1.5) - e.tot;
    case 'store': case 'hub': return e.f >= 0 && e.f !== n ? 0 : e.cap - e.tot;
    case 'gen': if (e.fuels) for (const [f, q] of e.fuels) if (f === n) return Math.max(5, q * 60, q * (e.rate / d.gen) * dt * 1.5) - e.I[n];
  }
  return 0;
}
function useRate(e, n) { let m = 0; for (const r of e.act_recs) for (const [i, q] of r.ins) if (i === n) m = Math.max(m, q / r.time * e.rate); return m; }
function send(arr, n, routes, dt, limit) {
  let amt = Math.min(Math.floor(arr[n] + 1e-9), limit ?? Infinity), sent = 0;
  if (amt < 1 || !routes.length) return 0;
  const ok = routes.filter(r => r.rules.every(([f, eq]) => (f === n) === eq));
  if (!ok.length) return 0;
  const put = (r, want) => {
    let q = Math.min(want, room(r.to, n, dt));
    if (r.first) q = Math.min(q, r.first.left);
    if (r.last && r.last !== r.first) q = Math.min(q, r.last.left);
    q = Math.floor(q + 1e-9);
    if (q <= 0) return 0;
    if (r.first) r.first.left -= q; if (r.last && r.last !== r.first) r.last.left -= q;
    r.to.I[n] += q; r.to.tot += q; amt -= q; sent += q;
    return q;
  };
  const start = amt, k = ok.length > 1 ? (ok.rot = ((ok[0].to.rot2 = (ok[0].to.rot2 || 0) + 1))) % ok.length : 0;
  if (ok.length > 1) { const W = ok.reduce((t, r) => t + r.w, 0); for (const r of ok) put(r, Math.floor(start * r.w / W)); }
  for (let i = 0; i < ok.length && amt >= 1; i++) put(ok[(i + k) % ok.length], amt);
  arr[n] -= sent;
  return sent;
}
export function coarse(R, dt) {
  if (R.dirty || !R.graph || R.graph.v !== R.topo) buildGraph(R);
  if (R.fxv !== R.game.fxv) R.refresh();
  const G = R.graph;
  for (const p of G.pools) { const cap = p.b.v / SPACING * dt; p.left = Math.min(cap + 1, p.left + cap); }
  R.stepPower(dt);
  const eff = R.eff;
  for (const e of G.order) {
    const role = e.d.role;
    if (role === 'drill') {
      let st = ST.RUN, u = 0;
      if (!e.on) st = ST.OFF; else if (!e.dep || R.remaining(e.dep) <= 0) st = ST.DRY; else if (e.net < 0) st = ST.LINK; else if (e.pw < .05) st = ST.POWER;
      else {
        const full = e.rate * e.pw * eff * dt, space = Math.max(R.outCap(e), e.rate * R.adv.yield * dt) - e.totO;
        const want = Math.min(e.prog + full, Math.max(0, space / R.adv.yield) + 1);
        const n = Math.floor(want + 1e-9);
        e.prog = Math.min(1, want - n);
        if (space <= 0) { st = ST.FULL; } else if (n > 0) { const got = R.take(e, n); u = full > 0 ? Math.min(1, got / full) : 0; if (u < .5 && dt * e.rate > 3) st = ST.FULL; } else u = 1;
      }
      status(e, st, u);
    } else if (role === 'maker') {
      let st = ST.RUN, u = 0;
      const elec = e.kwMax > 0;
      if (!e.on) st = ST.OFF; else if (!e.act_recs.length) st = ST.RECIPE; else if (elec && e.net < 0) st = ST.LINK; else if (elec && e.pw < .05) st = ST.POWER;
      else {
        const full = e.rate * (elec ? e.pw : 1) * eff * dt;
        let time = full + (e.carry || 0), done = 0;
        if (e.busy) { const need = e.busy.time - e.prog; if (time >= need) { time -= need; done += need; const r = e.busy; e.busy = null; e.prog = 0; R.finish(e, r, 1); } else { e.prog += time; done = time; time = 0; } }
        st = ST.INPUT;
        for (const r of e.act_recs) {
          if (time < r.time) { if (time > 0 && !e.busy && R.nextRecipe(e)) st = ST.RUN; continue; }
          let n = Math.floor(time / r.time);
          for (const [i, q] of r.ins) n = Math.min(n, Math.floor(e.I[i] / q));
          if (n <= 0) continue;
          const oq = r.outs.reduce((t, o) => t + o[1], 0);
          if (oq) { const m = Math.floor((Math.max(R.outCap(e, r), oq / r.time * full) - e.totO) / oq); if (m < n) { n = Math.max(0, m); st = ST.FULL; } }
          if (n <= 0) continue;
          for (const [i, q] of r.ins) { e.I[i] -= q * n; e.tot -= q * n; R.cntC[i] += q * n; }
          R.finish(e, r, n); time -= n * r.time; done += n * r.time;
          if (st !== ST.FULL) st = ST.RUN;
        }
        e.carry = st === ST.RUN ? Math.min(time, 60) : 0;
        u = full > 0 ? Math.min(1, done / full) : 0;
        if (u > .85) st = ST.RUN; else if (dt * e.rate < 4 && st === ST.RUN) u = 1;
      }
      status(e, st, u);
    } else if (role === 'sell') {
      let st = !e.on ? ST.OFF : e.net < 0 ? ST.LINK : e.pw < .05 ? ST.POWER : ST.RUN, u = 0;
      if (st === ST.RUN) {
        const c = e.rate * e.pw * dt + Math.min(e.prog, 1); let q = Math.min(e.tot, Math.floor(c)); u = Math.min(1, q / Math.max(1, c));
        e.prog = Math.min(1, c - Math.floor(c));
        for (let n = 0; n < NI && q > 0; n++) if (e.I[n] >= 1) { const k = Math.min(q, Math.floor(e.I[n])); R.sellItems(e, n, k); q -= k; }
        if (!u) st = ST.INPUT;
      }
      status(e, st, u);
    }
    if (role === 'store') { if (e.on) for (let n = 0; n < NI; n++) if (e.I[n] >= 1) e.tot -= send(e.I, n, e.routes, dt); e.st = e.tot >= e.cap ? ST.FULL : ST.RUN; } else if (e.totO > 0) for (let n = 0; n < NI; n++) if (e.O[n] >= 1) e.totO -= send(e.O, n, e.routes, dt);
    if (e.w >= 1 && e.wroutes.length) { const a = R._w ||= new Float64Array(NI); a[WASTE] = Math.floor(e.w); const s = send(a, WASTE, e.wroutes, dt); e.w -= s; R.cntP[WASTE] += s; }
  }
  R.secT += dt;
  if (R.secT >= 1) { R.stepEnv(R.secT); R.stats(R.secT); R.secT = 0; }
}
function status(e, st, u) { e.st = st; e.act = st === ST.RUN; e.ut = u; e.demand = st === ST.OFF ? 0 : st === ST.POWER ? 1 : Math.max(.1, Math.min(1, .1 + u * .9 + (st === ST.RUN && u > .85 ? .1 : 0))); }
