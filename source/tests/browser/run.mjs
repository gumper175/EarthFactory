// Browser tests against the built game in dist/. Usage: node tests/browser/run.mjs [scenario ...]   Needs Playwright with Chromium.
import { spawn } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../..');
export const VIEWS = [[375, 667], [390, 844], [393, 852], [428, 926], [430, 932], [844, 390], [926, 428], [1024, 768], [1920, 1080]];
const S = (await import('./scenarios.mjs')).default, want = process.argv.slice(2), list = Object.keys(S).filter(k => !want.length || want.some(w => k.startsWith(w)));
const port = 8200 + (process.pid % 700), base = `http://localhost:${port}/play/earth/`;
const srv = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), process.env.DIST || path.join(root, 'dist'), String(port), '/play/earth/'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=user-gesture-required'] }); let pass = 0, fail = 0; const out = {};
async function one(k) {
  const o = S[k].opt || {}, log = [], errs = [], c = await b.newContext({ viewport: { width: o.w || 390, height: o.h || 844 }, deviceScaleFactor: o.d || 1, hasTouch: !o.mouse, isMobile: !o.mouse && (o.w || 390) < 1200, serviceWorkers: o.sw ? 'allow' : 'block', acceptDownloads: true }), p = await c.newPage(); p.setDefaultTimeout(6000);
  p.on('pageerror', e => errs.push(e.stack)); p.on('console', m => { if (m.type() === 'error' && !(o.quiet && o.quiet.test(m.text()))) errs.push(m.text()); });
  const ok = (v, t) => { log.push([!!v, t]); }, t0 = Date.now(), cdp = await c.newCDPSession(p);
  const boot = async (q = '') => { await p.goto(base + q); await p.waitForFunction(() => window.EF && !document.getElementById('boot'), null, { timeout: 20000 }); };
  const at = (x, y) => p.evaluate(([x, y]) => { const c = EF.cam; return [(x - c.x) * 32 * c.z + c.w / 2, (y - c.y) * 32 * c.z + c.h / 2 + c.oy]; }, [x, y]);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const swipe = async (pts, hold = 0) => { await touch('touchStart', [pts[0]]); for (let i = 1; i < pts.length; i++) for (let k = 1; k <= 6; k++) { await touch('touchMove', [[pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / 6, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / 6]]); await p.waitForTimeout(12); } if (hold) await p.waitForTimeout(hold); await touch('touchEnd', []); };
  const tapT = async (x, y) => { const [a, b2] = await at(x, y); await p.touchscreen.tap(a, b2); };
  const start = async ({ hard, tut, seed = 'amber-1234' } = {}) => { await p.tap('text=New game'); await p.fill('.dlg input >> nth=1', seed); if (hard) await p.tap('text=Hardcore'); if (!tut) await p.tap('.dlg .sw'); await p.tap('.dlg button:has-text("Start")'); await p.waitForFunction(() => !EF.inMenu); await p.waitForTimeout(300); };
  const ev = (f, a) => p.evaluate(f, a), fast = s => ev(s => { const G = EF.game; for (let i = 0; i < s * 20; i++) { G.update(.05); } }, s);
  try { await S[k]({ p, c, b, ok, boot, at, touch, swipe, tapT, start, ev, fast, base, cdp, VIEWS, fs, os, path, root }); } catch (e) { ok(false, 'script stopped: ' + e.message.split('\n').slice(0, 4).join(' | ')); if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${k}.png` }).catch(() => {}); }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join('\n') : '')); await c.close();
  const f = log.filter(l => !l[0]); pass += log.length - f.length; fail += f.length; out[k] = { checks: log.length, failed: f.map(l => l[1]), names: log.map(l => l[1]) };
  console.log(`${f.length ? 'FAIL' : 'ok  '} ${k}  ${log.length - f.length}/${log.length}  ${((Date.now() - t0) / 1000).toFixed(1)} s` + f.map(l => '\n       x ' + l[1]).join(''));
}
const q = [...list]; await Promise.all(Array.from({ length: +(process.env.JOBS || 3) }, async () => { while (q.length) await one(q.shift()); }));
await b.close(); srv.kill(); console.log(`${pass} checks passed, ${fail} failed`); if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify(out, null, 1)); process.exit(fail ? 1 : 0);
