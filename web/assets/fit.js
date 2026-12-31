/* 屏幕窄，独立公式和表格放不下时怎么摆。
   公式：先把并列的几句各占一行；一句还放不下，就在等号后面断，再不行在加减号后面断，括号里面尽量不断（记号留在行尾，下一行不重复，照 GB 3102.11 的断法）；
         都断完还差一点就缩小一点，差得多才留着左右划。
   表格：先缩一号字；横着太长的数据表换成竖着排；字多的表一行摊成一小块；剩下的钉住第一列左右划。 */
window.FitWide = (() => {
  const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; }, kid = (x, s) => x.querySelector(':scope > ' + s);
  const OPEN = /^\\(left|begin)$/, SHUT = /^\\(right|end)$/;
  // 按大括号、\left…\right、环境数层数，把最外层碰到的 re 交给 f
  function scan(s, re, f) { let d = 0, m; const r = new RegExp('\\\\(?:left|right|begin|end)(?![a-zA-Z])|\\\\[{}]|[{}]|' + re, 'g'); while ((m = r.exec(s))) { const t = m[0]; if (t === '\\{' || t === '\\}') continue; if (t === '{' || OPEN.test(t)) d++; else if (t === '}' || SHUT.test(t)) d--; else if (!d) f(m.index, r.lastIndex, t); } }
  function split(s, re) { const o = []; let k = 0; scan(s, re, (a, b) => { o.push(s.slice(k, a)); k = b; }); o.push(s.slice(k)); return o; }
  const NOTE = /^[(（][^()（）]{1,24}[)）][.,;，。；]?$/;
  const cut = s => split(s, '\\\\q?quad(?![a-zA-Z])').map(x => x.trim()).filter(x => x && !/^[,;.，；。]$/.test(x));   // 最外层的 \quad 是并列几句之间的空当
  function rows(s) {                                                          // aligned 一行一行拆开；& 打头的接着上一行写，缩进去一点
    const m = /^\s*\\begin\{(aligned|align\*?|gathered|split)\}(?:\[[a-z]\])?([\s\S]*)\\end\{\1\}\s*([.,;，。；]?)\s*$/.exec(s); if (!m) return null;
    const L = split(m[2], '\\\\\\\\(?:\\[[^\\]]*\\])?').map(x => x.trim()).filter(Boolean).map(x => ({ on: /^&/.test(x), s: x.replace(/(^|[^\\])&/g, '$1 ').trim() })); if (L.length && m[3]) L[L.length - 1].s += m[3]; return L;
  }
  // \ch{A + B} 是一整块，断不开；拆成 \ch{A} + \ch{B}
  const RULE = /\\[ ,;]\s*(\\overset\{[^{}]*\}\{\\rule(?:\[[^\]]*\])?\{[^{}]*\}\{[^{}]*\}\})\s*\\[ ,;]/g;             // 电势图里两个物种之间的连线
  const loose = s => s.replace(RULE, '\\mathrel{$1}').replace(/\\ \\big\|\\ /g, '\\mathrel{\\big|}').replace(/\\ \\\|\\ /g, '\\mathrel{\\|}').replace(/\\ch\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g, (a, b, i, t) => { const p = split(b, ' \\+ '); if (p.length < 2) return a; const q = t.slice(0, i); return ((q.match(/\{/g) || []).length === (q.match(/\}/g) || []).length) ? p.map(x => '\\ch{' + x + '}').join(' + ') : a; });
  // 分子、分母太长的分数：在运算符后面分成两行
  const shut = (s, i) => { let d = 0; for (; i < s.length; i++) { if (s[i] === '\\') i++; else if (s[i] === '{') d++; else if (s[i] === '}' && !--d) return i + 1; } return s.length; }, bare = x => x.replace(/\\(?:ch|text|mathrm|unit|mathbf)\b|[{}^_$]|\\[,;! ]/g, '').replace(/\\[a-zA-Z]+/g, '#').length;
  function two(x) { const n = bare(x); if (n < 17) return x; let k = 0, best = 1e9; scan(x, '\\\\(?:times(?!\\s*10\\^)|mp|pm|cdot)(?![a-zA-Z])|[+-]', (a, b) => { const g = Math.abs(bare(x.slice(0, b)) - n / 2) + ((x.slice(0, a).match(/[([]/g) || []).length > (x.slice(0, a).match(/[)\]]/g) || []).length ? 99 : 0); if (a > 0 && g < best) { best = g; k = b; } }); return k ? `\\begin{gathered}${x.slice(0, k)}{}\\\\{}${x.slice(k)}\\end{gathered}` : x; }
  function tall(s) { const R = /\\[dt]?frac(?=\{)/g; let o = '', k = 0, m; while ((m = R.exec(s))) { const a = m.index + m[0].length, b = shut(s, a); if (s[b] !== '{') continue; const c = shut(s, b); o += s.slice(k, m.index) + '\\dfrac{' + two(s.slice(a + 1, b - 1)) + '}{' + two(s.slice(b + 1, c - 1)) + '}'; k = R.lastIndex = c; } return o + s.slice(k); }
  const slack = s => { let o = '', k = 0; const t = loose(s); scan(t, '[/,]', (a, b) => { o += t.slice(k, b) + '\\allowbreak '; k = b; }); return o + t.slice(k); };
  function ease(k, more) { const k0 = k._k || k, own = c => { const e = k0.querySelector(c); return e && e.cloneNode(true); }, s = src(k0); if (!s) return k; const q = more ? tall(slack(s)) : slack(s); if (q === s) return k; const d = el('div'); d.textContent = '$' + q + '$'; App.texNow(d, 1); const z = d.querySelector('.katex'); if (!z || d.querySelector('.katex-error')) return k; const p = own('.m-punct'), l = p && kid(z, '.katex-html').lastElementChild; if (l && l.className === 'm-glue') l.append(p); else if (l) { const g = el('span', 'm-glue'); l.replaceWith(g); g.append(l, p); } const o = own('.m-open'), f = o && kid(z, '.katex-html').firstElementChild; if (f && f.className === 'm-glue') f.prepend(o); else if (f) { const g = el('span', 'm-glue'); f.replaceWith(g); g.append(o, f); } z._k = k0; z.querySelector('annotation').textContent = s; k.replaceWith(z); return z; }   // 原件记在 _k 上，重新量之前先放回去；源码也写回原来的，选字提问时不会带上 \allowbreak
  const src = x => { const a = x.querySelector('annotation'); return a ? a.textContent : ''; };
  const tail = b => { const e = b ? [...b.children].filter(e => !/strut|mspace/.test(e.className)) : [], j = e.findIndex(x => x.classList.contains('mclose')); return j > 0 && e.slice(0, j).map(x => x.textContent).join('').length < 3; };   // 下一行别以“0)”这样的尾巴开头
  function lines(k, w) {                                                      // 挑断点：行数少的好，断在等号的好，断在括号里的差
    const h = k.querySelector('.katex-html'), B = [...h.children].filter(b => b.classList.contains('base')), n = B.length; if (n < 2) return false; const has = (e, c) => e.classList.contains(c);
    const W = B.map(b => b.getBoundingClientRect().width), I = 1.4 * parseFloat(getComputedStyle(k).fontSize); let d = 0;
    const C = B.map((b, i) => { let z = null; [...b.children].forEach(e => { const m = e.textContent.length; if (has(e, 'mopen')) d += m; else if (has(e, 'mclose')) d = Math.max(0, d - m); if (!has(e, 'mspace') && !has(e, 'strut')) z = e; }); return (z && has(z, 'mrel') ? (/[⟹⇒]/.test(z.textContent) ? -40 : 0) : z && /[×⋅·]/.test(z.textContent) ? 110 : 70) + (d ? 500 : 0) + (d && tail(B[i + 1]) ? 150 : 0) + (App.ten(b, B[i + 1]) ? 400 : 0); });
    const best = [0], from = [0]; for (let i = 1; i <= n; i++) { best[i] = Infinity; let s = 0; for (let j = i - 1; j >= 0; j--) { s += W[j]; const t = s + (j ? I : 0), over = Math.max(0, t - w - .5), slack = i < n ? Math.max(0, 1 - t / w) : 0, c = best[j] + 100 + (j ? C[j - 1] : 0) + over * 40 + slack * slack * 30; if (c < best[i]) { best[i] = c; from[i] = j; } if (over > w) break; } }
    let i = n, m = 0; while ((i = from[i]) > 0) { B[i - 1].after(el('br')); m++; } return m > 0;
  }
  const fits = (x, w) => x.scrollWidth <= w + (x.classList.contains('tbl') ? 3 : 1), txt = c => { const d = c.cloneNode(true); d.querySelectorAll('.katex-mathml').forEach(e => e.remove()); return d.textContent.replace(/[\u200b\s]+/g, ' ').trim(); };
  function tex(x, more) {
    back(x); const w = x.clientWidth; if (!w || fits(x, w)) return 'ok';
    const r = w / x.scrollWidth; if (r > .9) { x.style.fontSize = (r * .985).toFixed(3) + 'em'; if (fits(x, w)) return 'small'; x.style.fontSize = ''; }
    const one = kid(x, '.katex'), s = src(x); if (!one || !s) return 'wide';
    const L = rows(s), P = L ? L.flatMap(l => cut(l.s).map((p, i) => ({ s: p, on: l.on && !i }))) : cut(s).map(p => ({ s: p })), t = el('div'); P.forEach(p => { const d = el('div'); d.textContent = '$$' + (more ? tall(loose(p.s)) : loose(p.s)) + '$$'; t.append(d); }); App.texNow(t, 1);
    const K = [...t.children].map(d => d.querySelector('.katex')); if (!K.every(Boolean) || t.querySelector('.katex-error')) return 'wide';
    K.forEach((k, i) => { if (P[i].on || (i && NOTE.test(P[i].s))) k.classList.add('on'); if (i && /^\\text\{\([a-z\d]\)\}$/.test(P[i].s)) k.style.marginLeft = 'auto'; }); one.replaceWith(...K); x._one = one; x.dataset.tex = s; x.classList.add(L ? 'st' : 'fl');
    let b = 0; K.forEach(k => { const h = k.querySelector('.katex-html'), pad = k.classList.contains('on') ? 1.4 * parseFloat(getComputedStyle(k).fontSize) : 0; if ([...h.children].reduce((a, e) => a + e.getBoundingClientRect().width, 0) > w - pad + .5) { k.classList.add('brk'); if (lines(k, w - pad)) b++; } }); if (b) x.classList.add('lf');
    if (fits(x, w)) return 'wrapped'; if (!more && /\\[dt]?frac/.test(s)) return tex(x, 1); const q = w / x.scrollWidth; if (q > .8) { x.style.fontSize = (q * .98).toFixed(3) + 'em'; if (fits(x, w)) return 'wrapped'; } return 'wide';
  }
  function back(x) { x.style.fontSize = ''; if (x._one) { x.querySelectorAll(':scope > .katex').forEach((k, i) => i ? k.remove() : k.replaceWith(x._one)); x._one = null; delete x.dataset.tex; } x.classList.remove('fl', 'st', 'lf'); }
  const POS = /表[中里的]?[^。；，]{0,12}[行列](?![出举入反])|第[一二三四五六七八九]+[行列]|[最前后末头][后前一二两三四]?[行列](?![出举入反])|[每那哪][一两]?[行列]/;       // 正文按行、列指着表说话，就不对调
  const cells = t => [...t.rows].map(r => [...r.cells]), plain = t => { const n = t.rows[0].cells.length; return ![...t.rows].some(r => r.cells.length !== n || [...r.cells].some(c => c.colSpan > 1 || c.rowSpan > 1)); };
  function flip(t) {                                                          // 行列对调
    const R = cells(t), q = el('table', t.className), b = el('tbody'); for (let j = 0; j < R[0].length; j++) { const tr = el('tr'); R.forEach((r, i) => { const c = r[j], z = el(!j || (!i && c.tagName === 'TH') ? 'th' : 'td', c.className); z.append(...[...c.childNodes].map(e => e.cloneNode(true))); tr.append(z); }); b.append(tr); } q.append(b); return q;
  }
  function fold(t) {
    const R = cells(t), n = R[0].length, H = R[0].map(txt), p = [2, 3].find(p => n % p === 0 && n > p && H.every((h, j) => h === H[j % p])); if (!p) return null;
    const q = el('table', t.className), b = el('tbody'), add = l => { const tr = el('tr'); tr.append(...l.map(c => c.cloneNode(true))); b.append(tr); }; add(R[0].slice(0, p)); for (let g = 0; g < n; g += p) R.slice(1).forEach(r => { const l = r.slice(g, g + p); if (l.some(c => c.textContent.trim())) add(l); }); q.append(b); return q;
  }
  function stack(t) {                                                         // 一行摊成一小块：第一格当题头，其余各带自己的列名
    const R = cells(t), q = el('div', 'tcs'), H = R[0].map(txt), one = R.slice(1).some(r => txt(r[0]).length < 2); R.slice(1).forEach(r => { const d = el('div', 'tc'); r.forEach((c, j) => { const e = el(j ? 'p' : 'b', j ? 'tcv' : 'tch'); if ((j || one) && H[j]) { const s = el('span', 'tcl'); s.append(...[...R[0][j].childNodes].map(z => z.cloneNode(true))); e.append(s); } e.append(...[...c.childNodes].map(z => z.cloneNode(true))); if (c.textContent.trim()) d.append(e); }); q.append(d); }); return q;
  }
  function tight(x, w) { x.classList.add('xs'); if (fits(x, w)) return true; const t = x.querySelector('table'), r = w / x.scrollWidth; if (r > .95) { t.style.fontSize = (13 * r - .3).toFixed(2) + 'px'; if (fits(x, w)) return true; t.style.fontSize = ''; } x.classList.remove('xs'); return false; }
  // 格子按字数分三档，窄屏上长格子才不会被压成一字一行。书在排公式之前已经分好，站卡和回答里的表在这里分
  const mark = t => [...t.rows].forEach(r => [...r.cells].forEach(c => { if (/\b(sh|lg|xl)\b/.test(c.className)) return; const k = txt(c).replace(/\s/g, '').length; c.classList.add(k < 9 ? 'sh' : k > 26 ? 'xl' : 'lg'); }));
  // 差一到三个像素也算放得下，不为它换摆法；整张表再收百分之一，免得最后一个字被边切掉
  function tbl(x) { const r = lay(x), t = x.querySelector('table'), w = x.clientWidth, s = x.scrollWidth; if (t && r !== 'wide' && s > w) [t, ...t.querySelectorAll('th')].map(e => [e, parseFloat(getComputedStyle(e).fontSize) * w / s - .1]).forEach(([e, f]) => { e.style.fontSize = f.toFixed(2) + 'px'; }); return r; }
  function lay(x) {
    unt(x); const w = x.clientWidth, t = kid(x, 'table'); if (t) mark(t); if (!w || !t || fits(x, w)) return 'ok'; x.classList.add('sm'); if (fits(x, w)) return 'small'; x.querySelectorAll('.katex').forEach(k => { if (k.getBoundingClientRect().width > w * .2) ease(k); }); x.classList.add('sq'); if (fits(x, w)) return 'squeezed'; if (x.scrollWidth < w * 1.17 && tight(x, w)) return 'squeezed';
    const ok = plain(t), two = ok && fold(t); if (two) { t.replaceWith(two); x._t0 = t; x.classList.remove('sq'); if (fits(x, w)) return 'folded'; x.classList.add('sq'); return fits(x, w) || tight(x, w) ? 'folded' : 'wide'; }
    const n = t.rows[0].cells.length, m = t.rows.length, s0 = x._s = x.scrollWidth, home = x.closest('.node, section') || x.parentElement, say = [...home.querySelectorAll('p, li, .b:not(.tb)')].map(p => p.textContent).join(' ');
    if (ok && n > m && n > 3 && !x.dataset.keep) { const p = POS.exec(say); if (p) x._pos = p[0]; else { const q = flip(t); t.replaceWith(q); x.classList.add('tp'); let good = fits(x, w); if (!good && x.scrollWidth < w * 1.17) good = tight(x, w); if (good) { x._t0 = t; return 'flipped'; } x.classList.remove('tp', 'xs'); q.replaceWith(t); } }
    const body = [...t.rows].slice(1).flatMap(r => [...r.cells].slice(1)), words = body.filter(c => (c.textContent.match(/[一-龥]/g) || []).length > 2).length / (body.length || 1);
    if (ok && n > 2 && words >= .34 && t.rows[0].querySelector('th')) { const q = stack(t); t.replaceWith(q); x._t0 = t; x.classList.add('cs'); return 'stacked'; }
    const c = t.rows[m - 1].cells[0]; if (c && c.offsetWidth < w * .42) x.classList.add('pin'); return 'wide';
  }
  function unt(x) { if (x._t0) { x.firstElementChild.replaceWith(x._t0); x._t0 = null; } x.classList.remove('sm', 'sq', 'xs', 'tp', 'cs', 'pin'); const t = x.querySelector('table'); if (t) [t, ...t.querySelectorAll('th')].forEach(e => { e.style.fontSize = ''; }); x.querySelectorAll('.katex').forEach(k => { if (k._k) k.replaceWith(k._k); }); }
  // 行内的长式子比这一段宽：先让它断得开，还宽就把分数拆成两行，再宽就在自己那一格里横划
  function line(x, box) { if (x._k) { const k = x._k; x.replaceWith(k); x = k; } const p = box || x.closest('p,li,.dm,h2,h3,.stmt'), over = (k, f = 1) => { const r = k.getBoundingClientRect(); return p && r.left + r.width * f > p.getBoundingClientRect().right + 1; }; if (!over(x)) return x; let z = ease(x); if (over(z, box ? .92 : 1)) z = ease(z, 1); if (!box && over(z)) z.classList.add('wide'); return z; }
  // 书以外的屏：公式和站卡里的表进了视野再量，转屏以后重量
  const seen = new Set(), io = window.IntersectionObserver && new IntersectionObserver(es => { prune(); es.forEach(e => { if (!e.isIntersecting) return; let x = e.target; io.unobserve(x); if (x.classList.contains('tbl')) tbl(x); else if (x.classList.contains('katex')) { seen.delete(x); x.classList.remove('wide'); x = line(x); } else tex(x); seen.add(x); }); }, { rootMargin: '200px', scrollMargin: '200px' });
  const prune = () => seen.forEach(x => { if (!x.isConnected) seen.delete(x); }), watch = r => { if (io) r.querySelectorAll('.katex-display, .peek .tbl, .peek .prose .katex:not(.katex-display .katex, .tbl .katex)').forEach(x => io.observe(x)); }; let vw = innerWidth;
  const again = () => { prune(); seen.forEach(x => io.observe(x)); }; addEventListener('resize', () => { if (innerWidth === vw) return; vw = innerWidth; again(); }); const see = x => { if (io) io.observe(x); else tbl(x); };
  if (io && document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', e => { if (!e.fontfaces || e.fontfaces.some(f => /KaTeX/.test(f.family))) again(); });   // 公式的字体晚到，先前量的宽度不算数
  return { tex, tbl, line, watch, see, tall, ease, back, unt, cut, rows, loose };
})();
