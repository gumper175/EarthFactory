import { writeFileSync } from 'node:fs'; import { Pix, M } from './pix.mjs'; import { TOP } from './machines1.mjs';
const mods = await Promise.all(process.argv.slice(3).map(f => import('./' + f))); const S = Object.assign({}, ...mods.flatMap(m => Object.values(m).filter(v => v && typeof Object.values(v)[0] === 'function')));
const { MACHINES } = await import('../../src/data/machines.js'); const ks = Object.keys(S), k = 3, col = 6; const P = new Pix(col * 104, Math.ceil(ks.length / col) * 132);
P.rect(0, 0, P.w, P.h, M.dark[2]); ks.forEach((n, i) => { const s = MACHINES[n]?.size || 2, p = new Pix(s * 32, s * 32 + TOP[s]); S[n](p, i % 2 ? 2 : 1, process.env.T | 0); P.draw(p, (i % col) * 104 + 4, Math.floor(i / col) * 132 + 128 - p.h); });
writeFileSync(process.argv[2], P.up(k).png());
