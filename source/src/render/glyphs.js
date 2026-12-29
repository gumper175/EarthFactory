// Pixel glyph sheet for text inside the world: drawn from the bundled font, thresholded and outlined.
import { AH } from './atlas-data.js';
import { GH } from './gl.js';
export const CHARS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz~';
const map = {};
export function makeGlyphs(font) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = GH; const x = c.getContext('2d', { willReadFrequently: true });
  x.font = `15px ${font}`; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; let px = 2, py = 2;
  for (const ch of CHARS) { const w = Math.ceil(x.measureText(ch).width); if (px + w + 4 > 1024) { px = 2; py += 20; } x.fillText(ch, px + 1, py + 13); map[ch] = [px, AH + py, w + 2, 18, w]; px += w + 5; }
  const d = x.getImageData(0, 0, 1024, GH), s = d.data, on = new Uint8Array(1024 * GH); for (let i = 0; i < on.length; i++) on[i] = s[i * 4 + 3] > 110 ? 1 : 0;
  for (let i = 0; i < on.length; i++) { const o = on[i], e = !o && (on[i - 1] || on[i + 1] || on[i - 1024] || on[i + 1024] || on[i - 1025] || on[i - 1023]); s[i * 4] = s[i * 4 + 1] = s[i * 4 + 2] = o ? 255 : 8; s[i * 4 + 3] = o || e ? 255 : 0; }
  x.putImageData(d, 0, 0); return c;
}
export const textW = (s, k = 1) => { let w = 0; for (const c of s) w += (map[c] || map['?'])[4] * k; return w; };
export function text(g, s, x, y, k, col, fx = 0) { x -= textW(s, k) / 2; for (const c of s) { const m = map[c] || map['?']; g.raw(m[0], m[1], m[2], m[3], x - k, y, m[2] * k, m[3] * k, col, fx); x += m[4] * k; } }
