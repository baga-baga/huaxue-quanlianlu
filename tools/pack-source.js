/* node tools/pack-source.js  → srcpack/ : what goes under source/ of the live artifact, so that a later session can carry on from the page alone.
   HANDOFF.md, PROGRESS.md, SPEC.md as they are; everything else in packs {"files":{path:text}}; unpack.js puts them back.
   The page's own assets/ are the hand-written files themselves, so web.json only holds what is not on the page (index.html, dev tools). */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), OUT = path.join(R, 'srcpack');
const TEXT = /\.(md|json|js|css|html|sec|py|sh|tsv|txt)$/, SKIP = /^(node_modules|shots|tmp|__pycache__|old|kit)$/;
const walk = d => !fs.existsSync(d) ? [] : fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (SKIP.test(e.name) ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]).filter(f => TEXT.test(f));
const at = p => path.join(R, p), under = p => walk(at(p));
const packs = {
  'text': under('src').filter(f => !/\/src\/(q|why|exps)\//.test(f)),
  'questions': [...under('src/q'), ...under('src/why'), ...under('src/exps')],
  'tools': [...under('tools'), ...under('dev'), at('web/index.html')],
  'notes': [...under('notes'), ...under('notes/old')],
  'design': under('design/B'),
  'old-site': [at('old-site/index.html'), ...under('old-site/assets'), ...under('old-site/tools')],
};
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/pack', { recursive: true });
['HANDOFF.md', 'PROGRESS.md', 'SPEC.md'].forEach(f => fs.copyFileSync(at(f), path.join(OUT, f)));
const made = [];
for (const k in packs) {   // no pack above 2.6 MB, so that one read brings it back
  let part = {}, size = 0, n = 0; const flush = () => { if (!size) return; const f = `pack/${k}${n ? '-' + (n + 1) : ''}.json`; fs.writeFileSync(path.join(OUT, f), JSON.stringify({ files: part })); made.push([f, Object.keys(part).length, size]); part = {}; size = 0; n++; };
  [...new Set(packs[k])].forEach(f => { const t = fs.readFileSync(f, 'utf8'); if (size + t.length > 2.6e6) flush(); part[path.relative(R, f)] = t; size += t.length; }); flush();
}
fs.writeFileSync(path.join(OUT, 'unpack.js'), `/* node unpack.js [目标目录]   把 pack/*.json 里的文件放回原来的位置。先把整个 source/ 下载到一个目录再跑。
   页面的 assets/ 要另外放到 web/assets/，字体在 assets/fonts/。 */
const fs = require('fs'), path = require('path'), to = path.resolve(process.argv[2] || '.'); let n = 0;
for (const f of fs.readdirSync(path.join(__dirname, 'pack'))) { const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'pack', f), 'utf8')).files;
  for (const p in j) { const q = path.resolve(to, p); if (!q.startsWith(to + path.sep)) throw new Error('路径不对：' + p); fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, j[p]); n++; } }
console.log(n + ' 个文件放回 ' + to);
`);
made.forEach(m => console.log(m[0], m[1] + ' files', Math.round(m[2] / 1024) + ' K chars'));
