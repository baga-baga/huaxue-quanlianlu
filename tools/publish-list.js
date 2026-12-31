/* node tools/publish-list.js 现有文件清单.txt [版本说明]   → 打印一次 publish_files 要用的 files 和 remove，另存到 srcpack/publish.json。
   清单一行一个路径（list_files 取回来的）。站点文件用 docs/ 里的；源码包用 srcpack/ 里的，放到 source/ 下面。
   source-late/ 和 source/engine-ref/ 是更早的存档，不动。先跑 tools/build.js 和 tools/pack-source.js。 */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const site = walk(R + '/docs').map(p => ({ as: path.relative(R + '/docs', p), path: p })), src = walk(R + '/srcpack').filter(p => !/publish\.json$/.test(p)).map(p => ({ as: 'source/' + path.relative(R + '/srcpack', p), path: p }));
const files = site.concat(src), now = new Set(files.map(f => f.as)), old = fs.readFileSync(process.argv[2], 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const remove = old.filter(f => !now.has(f) && !/^source-late\//.test(f) && !/^source\/engine-ref\//.test(f));
const size = files.reduce((t, f) => t + fs.statSync(f.path).size, 0), big = files.filter(f => fs.statSync(f.path).size > 30e6);
fs.writeFileSync(R + '/srcpack/publish.json', JSON.stringify({ files, remove }));
console.log(`站点 ${site.length} 个，源码 ${src.length} 个，共 ${files.length} 个（上限 256），${(size / 1048576).toFixed(1)} MB（上限 64）；要删 ${remove.length} 个；太大的 ${big.length} 个`);
const dirs = {}; remove.forEach(f => { const k = f.split('/').slice(0, 2).join('/'); dirs[k] = (dirs[k] || 0) + 1; }); console.log('删：', JSON.stringify(dirs)); console.log('留着没动的：', old.filter(f => !now.has(f) && !remove.includes(f)).length);
