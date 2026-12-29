import { Big } from './big.js';
const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qd', 'Qn', 'Sd', 'St', 'Od', 'Nd', 'Vg'];
export const fmtOpt = { sci: false };
export function fmt(v, dec = 1) {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return '0';
    const a = Math.abs(v);
    if (a < 1000) return a < 100 && dec && Math.abs(a - Math.round(a)) > .005 ? trim(v.toFixed(a < 10 ? Math.max(dec, 2) : dec)) : String(Math.round(v));
    v = Big.of(v);
  }
  const s = v.m < 0 ? '-' : '';
  if (v.e < 3) return s + fmt(Math.abs(v.num()), dec);
  const am = Math.abs(v.m);
  const k = Math.floor(v.e / 3);
  if (fmtOpt.sci || k >= SUF.length) return s + am.toFixed(2) + 'e' + v.e;
  if (v.e < 5) return s + Math.floor(Math.abs(v.num()) + 1e-6).toLocaleString('en-US');
  let n = am * Math.pow(10, v.e - k * 3);
  n = Math.floor(n * 100 + 1e-6) / 100;
  return s + (n >= 100 ? n.toFixed(1) : n.toFixed(2)) + SUF[k];
}
const trim = s => s.includes('.') ? s.replace(/\.?0+$/, '') : s;
export const money = v => '$' + fmt(v, 2);
export function kw(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return trim((v / 1e6).toFixed(2)) + ' GW';
  if (a >= 1000) return trim((v / 1000).toFixed(2)) + ' MW';
  return trim(v.toFixed(a < 10 ? 1 : 0)) + ' kW';
}
export function kj(v) {
  if (v >= 1e6) return trim((v / 1e6).toFixed(2)) + ' GJ';
  if (v >= 1000) return trim((v / 1000).toFixed(1)) + ' MJ';
  return Math.round(v) + ' kJ';
}
export function dur(s) {
  s = Math.max(0, Math.floor(s));
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (d) return d + 'd ' + h + 'h';
  if (h) return h + 'h ' + m + 'm';
  if (m) return m + 'm ' + (s % 60) + 's';
  return s + 's';
}
export const rate = v => v >= 1 || v === 0 ? fmt(v) + '/s' : fmt(v * 60) + '/min';
