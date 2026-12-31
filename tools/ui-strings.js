/* node tools/ui-strings.js [file.js …] [plain]   every Chinese string the pages can show, as "file:line  text" (or text only with plain).
   Reads web/assets/*.js and index.html, skips comments. For wording checks: node tools/ui-strings.js plain | python3 …/scan_bagu.py - */
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '../web'); const a = process.argv.slice(2), plain = a.includes('plain'), names = a.filter(x => x !== 'plain');
const files = names.length ? names.map(f => path.resolve(f)) : [W + '/index.html', ...fs.readdirSync(W + '/assets').filter(f => f.endsWith('.js') && f !== 'chem-data.js').map(f => W + '/assets/' + f)];
const CJK = /[\u4e00-\u9fff]/; let n = 0;
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8'); let i = 0, line = 1; const out = (t, l) => { t = t.replace(/<[^>]*>/g, ' ').replace(/\$\{[^}]*\}/g, '…').replace(/\\n/g, ' ').replace(/\s+/g, ' ').trim(); if (CJK.test(t)) { n++; console.log(plain ? t : `${path.basename(f)}:${l}  ${t}`); } };
  if (f.endsWith('.html')) { out(s.replace(/<script[\s\S]*?<\/script>/g, ' '), 1); continue; }
  const str = q => {   // from an opening quote to its end; templates recurse into ${…}
    const l = line; let t = ''; i++;
    while (i < s.length && s[i] !== q) {
      if (s[i] === '\\') { t += s[i + 1]; i += 2; continue; } if (s[i] === '\n') line++;
      if (q === '`' && s[i] === '$' && s[i + 1] === '{') { i += 2; t += '…'; code('}'); i++; continue; } t += s[i++];
    } i++; out(t, l);
  };
  const code = end => {
    let depth = 0, prev = '';
    while (i < s.length) {
      const c = s[i];
      if (c === '\n') { line++; i++; continue; } if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue; } if (c === '/' && s[i + 1] === '*') { while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) { if (s[i] === '\n') line++; i++; } i += 2; continue; }
      if (c === '/' && /[=(,:;!&|?{}\[\n]|^$|n$/.test(prev) ) { i++; let cl = false; while (i < s.length && (cl || s[i] !== '/')) { if (s[i] === '\\') i++; else if (s[i] === '[') cl = true; else if (s[i] === ']') cl = false; else if (s[i] === '\n') break; i++; } i++; prev = '/'; continue; }
      if (c === '"' || c === "'" || c === '`') { str(c); prev = '"'; continue; } if (end && c === end && !depth) return; if (c === '{') depth++; if (c === '}') depth--; if (!/\s/.test(c)) prev = c; i++;
    }
  }; code('');
}
if (!plain) console.log(n + ' strings');
