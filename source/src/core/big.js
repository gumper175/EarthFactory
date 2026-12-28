// Large-number type: value = m * 10^e, 1 <= |m| < 10 (or m = 0). Immutable.
// Exponents are ordinary integers, so values up to ~1e(9e15) stay exact in magnitude.
export class Big {
  constructor(m = 0, e = 0) { this.m = m; this.e = e; }
  static norm(m, e) {
    if (!Number.isFinite(m) || !Number.isFinite(e) || m === 0) return ZERO;
    const a = Math.abs(m);
    if (a >= 1 && a < 10) return new Big(m, e);
    const s = Math.floor(Math.log10(a));
    let mm = s < -300 ? m * 1e300 / Math.pow(10, s + 300) : m / Math.pow(10, s);
    let ee = e + s;
    if (Math.abs(mm) >= 10) { mm /= 10; ee++; } else if (Math.abs(mm) < 1) { mm *= 10; ee--; }
    return new Big(mm, ee);
  }
  static of(v) {
    if (v instanceof Big) return v;
    if (typeof v === 'number') return Big.norm(v, 0);
    if (typeof v === 'string') return Big.parse(v);
    return ZERO;
  }
  static parse(s) {
    const t = /^\s*([+-]?\d*\.?\d+)(?:e([+-]?\d+))?\s*$/i.exec(s);
    if (!t) return ZERO;
    return Big.norm(parseFloat(t[1]), t[2] ? parseInt(t[2], 10) : 0);
  }
  static pow10(x) { // 10^x for any real x
    const e = Math.floor(x);
    return Big.norm(Math.pow(10, x - e), e);
  }
  add(o) {
    o = Big.of(o);
    if (!o.m) return this;
    if (!this.m) return o;
    const d = this.e - o.e;
    if (d > 17) return this;
    if (d < -17) return o;
    return d >= 0 ? Big.norm(this.m + o.m / Math.pow(10, d), this.e) : Big.norm(this.m / Math.pow(10, -d) + o.m, o.e);
  }
  neg() { return new Big(-this.m, this.e); }
  sub(o) { return this.add(Big.of(o).neg()); }
  // Subtraction for balances: never drops below zero through rounding.
  spend(o) { const r = this.sub(o); return r.m < 0 ? ZERO : r; }
  mul(o) {
    if (typeof o === 'number') return Big.norm(this.m * o, this.e);
    return Big.norm(this.m * o.m, this.e + o.e);
  }
  div(o) { o = Big.of(o); return o.m ? Big.norm(this.m / o.m, this.e - o.e) : ZERO; }
  pow(p) {
    if (p === 0) return ONE;
    if (this.m <= 0) return ZERO;
    return Big.pow10(this.log10() * p);
  }
  log10() { return this.m > 0 ? Math.log10(this.m) + this.e : -Infinity; }
  floor() {
    if (this.e >= 16) return this;
    if (this.e < 0) return this.m < 0 ? new Big(-1, 0) : ZERO;
    return Big.norm(Math.floor(this.num() + 1e-9), 0);
  }
  cmp(o) {
    o = Big.of(o);
    const s = Math.sign(this.m), t = Math.sign(o.m);
    if (s !== t) return s < t ? -1 : 1;
    if (!s) return 0;
    if (this.e !== o.e) return (this.e < o.e ? -1 : 1) * s;
    return this.m === o.m ? 0 : this.m < o.m ? -1 : 1;
  }
  gte(o) { return this.cmp(o) >= 0; }
  gt(o) { return this.cmp(o) > 0; }
  lt(o) { return this.cmp(o) < 0; }
  eq(o) { return this.cmp(o) === 0; }
  max(o) { o = Big.of(o); return this.cmp(o) >= 0 ? this : o; }
  min(o) { o = Big.of(o); return this.cmp(o) <= 0 ? this : o; }
  num() { return this.e > 308 ? Number.MAX_VALUE * Math.sign(this.m) : this.e < -300 ? 0 : this.m * Math.pow(10, this.e); }
  toString() { return this.e >= -6 && this.e < 15 ? String(this.num()) : this.m + 'e' + this.e; }
  toJSON() { return this.toString(); }
}
export const ZERO = new Big(0, 0), ONE = new Big(1, 0);
export const B = v => Big.of(v);

// Sum of a geometric cost series: base * g^from * (g^n - 1)/(g - 1)
export function geoCost(base, g, from, n) {
  base = Big.of(base);
  const gf = Big.pow10(Math.log10(g) * from);
  if (g === 1) return base.mul(n);
  const gn = Big.pow10(Math.log10(g) * n);
  return base.mul(gf).mul(n < 200 ? Big.of(gn.num() - 1) : gn.sub(1)).div(g - 1);
}
// Largest n affordable with `money` in that series.
export function geoMax(base, g, from, money, cap = 1e6) {
  const first = Big.of(base).mul(Big.pow10(Math.log10(g) * from));
  if (money.lt(first)) return 0;
  const n = Math.floor(money.mul(g - 1).div(first).add(1).log10() / Math.log10(g) + 1e-9);
  let k = Math.min(cap, Math.max(0, n));
  while (k > 0 && geoCost(base, g, from, k).gt(money)) k--;
  return k;
}
