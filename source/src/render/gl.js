// WebGL sprite batcher. One atlas texture, one program, one draw call per flush.
// Texture sampling uses "sharp bilinear" so art pixels stay crisp and even at any zoom or pixel ratio.
import { AW, AH, SPR } from './atlas-data.js';
const VS = `attribute vec2 p;attribute vec2 u;attribute vec4 c;attribute vec4 f;uniform vec4 V;varying vec2 q;varying vec4 k;varying vec4 g;void main(){q=u;k=c;g=f;gl_Position=vec4(p.x*V.x+V.z,p.y*V.y+V.w,0.,1.);}`;
const FS = `precision mediump float;varying highp vec2 q;varying vec4 k;varying vec4 g;uniform sampler2D T;uniform highp vec2 S;uniform highp float Z;void main(){highp vec2 s=floor(q+.5);highp vec2 t=s+clamp((q-s)*Z,-.5,.5);vec4 a=texture2D(T,t/S);float l=dot(a.rgb,vec3(.35,.5,.15));a.rgb=mix(a.rgb,vec3(l),g.y);a.rgb=mix(a.rgb,vec3(a.a),g.z);gl_FragColor=vec4(a.rgb*k.rgb*k.a,a.a*k.a*(1.-g.x));}`;
const FS2 = `precision mediump float;varying highp vec2 q;uniform sampler2D T;void main(){gl_FragColor=vec4(texture2D(T,q).rgb,1.);}`;
const VS2 = `attribute vec2 p;varying highp vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
export const GH = 96; // rows reserved under the atlas for the glyph sheet
const MAXQ = 8192, STRIDE = 20;

export class GL {
  constructor(canvas) {
    this.canvas = canvas; this.lost = false;
    const o = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'default', preserveDrawingBuffer: false };
    this.gl = canvas.getContext('webgl2', o) || canvas.getContext('webgl', o);
    if (!this.gl) throw new Error('WebGL is not available');
    this.buf = new ArrayBuffer(MAXQ * 4 * STRIDE); this.F = new Float32Array(this.buf); this.U16 = new Uint16Array(this.buf); this.U32 = new Uint32Array(this.buf); this.n = 0; this.draws = 0; this.quads = 0;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.epoch++; this.init(); });
    this.epoch = 0; this.w = 1; this.h = 1;
  }
  setImage(img, glyphs) { this.img = img; this.glyphs = glyphs; this.init(); }
  init() {
    const g = this.gl, prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } ['p', 'u', 'c', 'f'].forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); return p; };
    this.P = prog(VS, FS); this.P2 = prog(VS2, FS2);
    this.uV = g.getUniformLocation(this.P, 'V'); this.uS = g.getUniformLocation(this.P, 'S'); this.uZ = g.getUniformLocation(this.P, 'Z');
    const idx = new Uint16Array(MAXQ * 6); for (let i = 0, v = 0; i < idx.length; i += 6, v += 4) idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i);
    this.ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
    this.vb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferData(g.ARRAY_BUFFER, this.buf.byteLength, g.DYNAMIC_DRAW);
    this.fs = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.fs); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, AW, AH + GH, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, g.RGBA, g.UNSIGNED_BYTE, this.img); g.texSubImage2D(g.TEXTURE_2D, 0, 0, AH, g.RGBA, g.UNSIGNED_BYTE, this.glyphs);
    for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
    this.lt = null; g.enable(g.BLEND); g.disable(g.DEPTH_TEST);
  }
  resize(w, h) { if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; this.lt = null; } }
  attrs() { const g = this.gl; for (let i = 0; i < 4; i++) g.enableVertexAttribArray(i); g.vertexAttribPointer(0, 2, g.FLOAT, false, STRIDE, 0); g.vertexAttribPointer(1, 2, g.UNSIGNED_SHORT, false, STRIDE, 8); g.vertexAttribPointer(2, 4, g.UNSIGNED_BYTE, true, STRIDE, 12); g.vertexAttribPointer(3, 4, g.UNSIGNED_BYTE, true, STRIDE, 16); }
  // view: world units -> pixels: sx = (x - ox) * z
  view(ox, oy, z, w = this.w, h = this.h) {
    const g = this.gl; g.useProgram(this.P); g.viewport(0, 0, w, h); g.bindTexture(g.TEXTURE_2D, this.tex); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.uniform4f(this.uV, 2 * z / w, -2 * z / h, -1 - ox * 2 * z / w, 1 + oy * 2 * z / h); g.uniform2f(this.uS, AW, AH + GH); g.uniform1f(this.uZ, Math.max(1, z)); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ib);
  }
  clear(r, gg, b) { const g = this.gl; g.clearColor(r, gg, b, 1); g.clear(g.COLOR_BUFFER_BIT); }
  // col: 0xAABBGGRR, fx: additive | gray<<8 | white<<16
  quad(s, x, y, w, h, col = 0xffffffff, fx = 0) { this.raw(s[0], s[1], s[2], s[3], x, y, w, h, col, fx); }
  raw(sx, sy, sw, sh, x, y, w, h, col, fx) {
    if (this.n >= MAXQ) this.flush();
    let i = this.n++ * 20; const F = this.F, U = this.U16, C = this.U32, x1 = x + w, y1 = y + h, u1 = sx + sw, v1 = sy + sh;
    F[i] = x; F[i + 1] = y; U[(i + 2) * 2] = sx; U[(i + 2) * 2 + 1] = sy; C[i + 3] = col; C[i + 4] = fx; i += 5;
    F[i] = x1; F[i + 1] = y; U[(i + 2) * 2] = u1; U[(i + 2) * 2 + 1] = sy; C[i + 3] = col; C[i + 4] = fx; i += 5;
    F[i] = x; F[i + 1] = y1; U[(i + 2) * 2] = sx; U[(i + 2) * 2 + 1] = v1; C[i + 3] = col; C[i + 4] = fx; i += 5;
    F[i] = x1; F[i + 1] = y1; U[(i + 2) * 2] = u1; U[(i + 2) * 2 + 1] = v1; C[i + 3] = col; C[i + 4] = fx;
  }
  line(x0, y0, x1, y1, t, col) {
    if (this.n >= MAXQ) this.flush();
    const s = SPR.px, d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d * t / 2, ny = (x1 - x0) / d * t / 2; let i = this.n++ * 20; const F = this.F, U = this.U16, C = this.U32, u = s[0] + 1, v = s[1] + 1;
    for (const [x, y] of [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x0 - nx, y0 - ny], [x1 - nx, y1 - ny]]) { F[i] = x; F[i + 1] = y; U[(i + 2) * 2] = u; U[(i + 2) * 2 + 1] = v; C[i + 3] = col; C[i + 4] = 0; i += 5; }
  }
  flush() { if (!this.n) return; const g = this.gl; g.bindBuffer(g.ARRAY_BUFFER, this.vb); g.bufferSubData(g.ARRAY_BUFFER, 0, new Uint8Array(this.buf, 0, this.n * 80)); this.attrs(); g.drawElements(g.TRIANGLES, this.n * 6, g.UNSIGNED_SHORT, 0); this.draws++; this.quads += this.n; this.n = 0; }
  bake() { const g = this.gl, b = g.createBuffer(), n = this.n; g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(this.buf, 0, n * 80), g.STATIC_DRAW); this.n = 0; return { b, n }; }
  drawBaked(k) { if (!k.n) return; const g = this.gl; g.bindBuffer(g.ARRAY_BUFFER, k.b); this.attrs(); g.drawElements(g.TRIANGLES, k.n * 6, g.UNSIGNED_SHORT, 0); this.draws++; this.quads += k.n; }
  free(k) { if (k) this.gl.deleteBuffer(k.b); }
  // Light map at quarter resolution, multiplied over the finished scene.
  lightBegin(amb) {
    const g = this.gl, w = Math.max(1, this.w >> 2), h = Math.max(1, this.h >> 2);
    if (!this.lt || this.lt.w !== w || this.lt.h !== h) { if (this.lt) { g.deleteTexture(this.lt.t); g.deleteFramebuffer(this.lt.f); } const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); this.lt = { t, f, w, h }; }
    g.bindFramebuffer(g.FRAMEBUFFER, this.lt.f); g.viewport(0, 0, w, h); this.clear(...amb); return this.lt;
  }
  lightEnd() { const g = this.gl; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.w, this.h); g.useProgram(this.P2); g.bindTexture(g.TEXTURE_2D, this.lt.t); g.blendFunc(g.DST_COLOR, g.ZERO); g.bindBuffer(g.ARRAY_BUFFER, this.fs); for (let i = 1; i < 4; i++) g.disableVertexAttribArray(i); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.drawArrays(g.TRIANGLES, 0, 3); this.draws++; }
}
export const rgba = (r, g, b, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const hexc = (s, a = 1) => { const n = parseInt(s.slice(1), 16); return rgba(n >> 16, n >> 8 & 255, n & 255, Math.round(a * 255)); };
