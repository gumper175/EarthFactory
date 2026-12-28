// Bundles src/ and static/ into dist/ (flat folder, relative paths only). Usage: node build.mjs [--dev]
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), out = path.join(root, 'dist'), dev = process.argv.includes('--dev');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
await build({ entryPoints: [path.join(root, 'src/app.js')], bundle: true, minify: !dev, format: 'iife', target: ['safari15', 'chrome100', 'firefox100'], outfile: path.join(out, 'game.js'), charset: 'utf8', legalComments: 'none' });
const css = fs.readFileSync(path.join(root, 'src/ui/frames.css'), 'utf8') + fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
await build({ stdin: { contents: css, loader: 'css' }, minify: !dev, outfile: path.join(out, 'style.css'), target: ['safari15'] });
for (const f of fs.readdirSync(path.join(root, 'static'))) if (f !== 'sw.js') fs.copyFileSync(path.join(root, 'static', f), path.join(out, f));
const files = fs.readdirSync(out).sort(), hash = createHash('sha256'); for (const f of files) hash.update(f).update(fs.readFileSync(path.join(out, f)));
const sw = fs.readFileSync(path.join(root, 'static/sw.js'), 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(['./', ...files.filter(f => f !== 'OFL.txt')]));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
for (const f of fs.readdirSync(out)) console.log(f.padEnd(24), (fs.statSync(path.join(out, f)).size / 1024).toFixed(1) + ' KB');
