// Builds the game, copies the deployable files to the repository root and writes both ZIPs to release/. Needs python3 for zipping.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), top = path.join(src, '..'), rel = path.join(top, 'release'), dist = path.join(src, 'dist');
execFileSync(process.execPath, [path.join(src, 'build.mjs')], { stdio: 'inherit' }); fs.mkdirSync(rel, { recursive: true });
const files = fs.readdirSync(dist); for (const f of files) fs.copyFileSync(path.join(dist, f), path.join(top, f));
const zip = (out, list) => execFileSync('python3', ['-I', '-c', 'import sys,zipfile,json\nl=json.load(sys.stdin)\nz=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED,compresslevel=9)\nfor a,b in l: z.write(a,b)\nz.close()', out], { input: JSON.stringify(list) });
const docs = ['README.md', 'CHANGELOG.md', 'TEST_REPORT.md', 'GAME_GUIDE.md'];
zip(path.join(rel, 'EarthFactory-GitHub.zip'), [...files.map(f => [path.join(dist, f), f]), [path.join(top, 'README.md'), 'README.md']]);
const walk = (d, p) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => ['node_modules', '.git'].includes(e.name) || e.isSymbolicLink() ? [] : e.isDirectory() ? walk(path.join(d, e.name), p + e.name + '/') : [[path.join(d, e.name), p + e.name]]);
zip(path.join(rel, 'EarthFactory-Source.zip'), [...walk(src, 'EarthFactory-Source/'), ...docs.map(f => [path.join(top, f), 'EarthFactory-Source/' + f])]);
for (const f of fs.readdirSync(rel)) console.log(f, (fs.statSync(path.join(rel, f)).size / 1024).toFixed(0) + ' KB');
