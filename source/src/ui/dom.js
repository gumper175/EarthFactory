import { SPR } from '../render/atlas-data.js';
import { ITEMS } from '../data/items.js';
export function h(tag, a, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  if (a && (typeof a !== 'object' || a instanceof Node || Array.isArray(a))) { kids.unshift(a); a = null; }
  for (const k in a) { const v = a[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const p in v) e.style.setProperty(p, v[p]); else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  add(e, kids); return e;
}
function add(e, l) { for (const k of l) if (Array.isArray(k)) add(e, k); else if (k !== null && k !== undefined && k !== false) e.append(k); }
let img = null; const cache = {};
export function setAtlas(i) { img = i; }
// Icons are cut out of the texture atlas once and reused as small images.
export function url(name) {
  if (cache[name]) return cache[name]; const s = SPR[name]; if (!s || !img) return '';
  const c = document.createElement('canvas'); c.width = s[2]; c.height = s[3]; const x = c.getContext('2d'); x.drawImage(img, s[0], s[1], s[2], s[3], 0, 0, s[2], s[3]); return cache[name] = c.toDataURL();
}
export function ic(name, k = 2, cls = '') { const n = name.startsWith('item:') ? 'i_' + name.slice(5) : SPR['u_' + name] ? 'u_' + name : name, s = SPR[n] || [0, 0, 16, 16]; if (n.startsWith('u_t_')) k = Math.min(k, 1); else if (n.startsWith('u_')) k = k >= 3 ? 2 : k >= 2 ? 1.5 : k >= 1 ? 1 : k; return h('img.px' + (cls ? '.' + cls : ''), { src: url(n), alt: '', draggable: 'false', style: { width: s[2] * k + 'px', height: s[3] * k + 'px' } }); }
export const item = (n, k = 2) => ic('i_' + (typeof n === 'number' ? ITEMS[n].id : n), k);
