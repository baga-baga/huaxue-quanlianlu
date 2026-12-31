/* core.js：外壳。路由、按需加载、公式、弹层、掌握程度、设置、AI 入口。各屏的代码只通过 window.App 打交道。
   用法写在 SPEC.md。 */
(function () {
  'use strict';
  const G = window.GRAPH, V = window.BUILD || '0', root = document.documentElement;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const App = window.App = { $, $$, esc, clamp, G, V };

  /* ---------- 存储：旧键 hx-* 原样保留 ---------- */
  const LS = App.LS = {
    get(k, d) { try { const v = localStorage.getItem(k), o = v == null ? null : JSON.parse(v); return o == null ? d : o; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  const SET0 = { phi: 1, c592: '0.0592', exam: '', guess: 0, examCh: [], noExam: 0 };
  const setNow = () => { const v = LS.get('hx-set', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  App.set = Object.assign({}, SET0, setNow());
  App.put = (k, v) => { Object.assign(App.set, setNow()); App.set[k] = v; LS.set('hx-set', App.set); dispatchEvent(new CustomEvent('set', { detail: { k, v } })); };
  // 打了一半的字：离开再回来还在
  App.keep = (el, key) => { const k = 'hx-draft-' + key, v = LS.get(k, null); if (v != null && !el.value) el.value = v; el.addEventListener('input', () => el.value ? LS.set(k, el.value) : LS.del(k)); return { clear() { el.value = ''; LS.del(k); } }; };

  /* ---------- 图谱 ---------- */
  Object.setPrototypeOf(G.nodes, null); Object.setPrototypeOf(G.anchors, null);
  G.rev = Object.create(null); const ord = Object.create(null); G.order.forEach((id, k) => { ord[id] = k; });
  Object.keys(G.nodes).forEach(id => (G.nodes[id].d || []).forEach(a => { (G.rev[a] = G.rev[a] || []).push(id); }));
  Object.keys(G.rev).forEach(a => G.rev[a].sort((x, y) => ord[x] - ord[y]));
  G.sec = Object.create(null); G.sections.forEach((s, i) => { s.idx = i; G.sec[s.id] = s; });
  App.ord = id => ord[id];
  App.KIND = { def: '定义', law: '实验定律', bor: '借来的结论', emp: '经验规则', mod: '模型', thm: '结论', cor: '推论', prop: '性质', form: '公式', meth: '方法' };
  // 十二章和地基。col 是那瓶溶液的颜色，f 是标签上的式子
  App.CH = [
    ['地基', 'H_2O', '#e4eef2', '地基'], ['聚集状态', 'Fe(OH)_3 溶胶', '#8a2f14', '物质的聚集状态'], ['反应原理', 'NO_2 ⇌ N_2O_4', '#b5651d', '化学反应的一般原理'], ['物质结构', 'I_2 的 CCl_4', '#a0287a', '物质结构基础'],
    ['定量分析', 'K_2Cr_2O_7', '#f07f13', '定量分析基础'], ['酸碱滴定', '酚酞 pH 9', '#e6358b', '酸碱平衡与酸碱滴定法'], ['沉淀滴定', 'PbI_2↓', '#f2b705', '沉淀溶解平衡与沉淀滴定法'], ['氧化还原', 'KMnO_4', '#6b0f6b', '氧化还原平衡与氧化还原滴定法'],
    ['配位滴定', '[Cu(NH_3)_4]^{2+}', '#1f2fa8', '配位化合物与配位滴定'], ['仪器分析', '[Fe(phen)_3]^{2+}', '#d9381e', '仪器分析法选介'], ['重要元素', 'NiSO_4', '#1fa66a', '重要元素及其化合物'], ['定性分析', '[Fe(SCN)]^{2+}', '#a3101a', '常见离子的定性分析'], ['分离方法', 'CuSO_4 / I_2', '#6cc3ec', '化学中常用的分离方法']
  ].map(([short, f, col, name], n) => ({ n, short, f, col, name, full: n ? `第 ${n} 章 ${name}` : '地基', secs: G.sections.filter(s => s.line === n) }));
  App.chapOf = id => (G.nodes[id] ? G.sec[G.nodes[id].s] : G.sec[id] || {}).line;
  App.title = id => G.nodes[id] ? G.nodes[id].t : G.sec[id] ? (G.sec[id].line ? G.sec[id].num + ' ' : '') + G.sec[id].title : id;
  App.secOfQ = q => { const p = q.split('-')[0]; return (secByNo[p] || {}).id; }; const secByNo = Object.create(null); G.sections.forEach(s => { secByNo[s.id.split('-')[0]] = s; });
  App.chip = id => G.nodes[id] ? `<a class="chip" href="#${id}" data-peek="${id}"><span>${App.f(G.nodes[id].t)}</span></a>` : '';
  App.chips = ids => (ids || []).map(App.chip).join('');

  /* ---------- 按需加载 ---------- */
  const got = Object.create(null);
  const load = App.load = u => got[u] || (got[u] = new Promise((ok, no) => {
    const css = /\.css(\?|$)/.test(u), far = /^https?:/.test(u), e = document.createElement(css ? 'link' : 'script'), url = far ? u : u + '?v=' + V; if (css) { e.rel = 'stylesheet'; e.href = url; } else { e.src = url; e.async = far; } if (far) e.crossOrigin = 'anonymous';
    e.onload = () => ok(); e.onerror = () => { delete got[u]; e.remove(); no(new Error('没有加载到 ' + u)); }; document.head.appendChild(e);
  }));
  // 一组脚本按次序跑。前面的没下来，后面的就算白跑：从账上划掉，重试时重新跑一遍
  App.all = us => Promise.all(us.map((u, i) => load(u).catch(e => { us.slice(i + 1).forEach(x => { if (!/\.css$/.test(x)) delete got[x]; }); throw e; })));
  const KX = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/';
  App.katex = () => got.katex || (got.katex = Promise.all([load(KX + 'katex.min.css'), load(KX + 'katex.min.js').then(() => load(KX + 'contrib/auto-render.min.js'))]).catch(e => { delete got.katex; throw e; }));
  const DATA = { st: ['data/st.js', 'STMT'], why: ['data/why.js', 'WHY'], search: ['data/search.js', 'SEARCHIDX'], audit: ['data/audit.js', 'AUDIT'], exps: ['data/exps.js', 'EXPS'], book: ['data/book.js', 'BOOK'] };
  App.pages = (a, w = '页') => !a ? '' : (a[1] > a[0] ? `${a[0]}–${a[1]}` : a[0]) + ' ' + w;   // 课本的页码
  App.data = k => load(DATA[k][0]).then(() => window[DATA[k][1]]);
  const Q = Object.create(null); window.__q = (sec, a) => { Q[sec] = a; }; App.quiz = sec => load(`data/q/${sec}.js`).then(() => Q[sec]);
  const C = Object.create(null); window.__secLoaded = (id, html, w) => { C[id] = { html, wfn: w }; }; App.sec = id => load(`content/${id}.js`).then(() => C[id]);

  App.chem = () => App.all(['assets/chem-data.js', 'assets/chem.js']).then(() => window.Chem);                                  // 化学内核
  // 解题机：两份模板各管各的，缺一份照样开，缺了哪几章记在 App.solveMiss
  const TPL = [['assets/solve-a.js', '第一到五章'], ['assets/solve-b.js', '第六到十二章']];
  App.solve = () => {
    const core = load('assets/solve.js').catch(e => { TPL.forEach(t => delete got[t[0]]); throw e; });
    return Promise.all([core, ...TPL.map(t => load(t[0]).then(() => '', () => t[1]))]).then(([, ...m]) => { App.solveMiss = m.filter(Boolean); if (App.solveMiss.length === TPL.length) throw new Error('模板一份都没有加载到'); return window.Solve; });
  };

  /* ---------- 公式 ----------
     App.f('SO_4^{2-}') 把简单化学式变成带上下标的 HTML，用界面字体；正文和题目里的 $…$ 用 App.tex(el) 交给 KaTeX */
  // 站名、标题里平着写的 ΔrGm°、Ksp、pKa、K稳：先补上下标记号，下面的 f 和 plain 再排
  const SUBS = [[/([Kk]|G_\{m\}|[GHS]m)°/g, '$1⊖'], [/Δr([GHS])m/g, 'Δ_{r}$1_{m}'], [/ΔT([bf])(?![a-z])/g, 'ΔT_{$1}'], [/K(sp|稳|不稳|[abwf])(?![A-Za-z])/g, 'K_{$1}'], [/α(M|Y\(H\))/g, 'α_{$1}'], [/Δo(?![a-z])/g, 'Δ_{o}'], [/(^|[^A-Za-z])Ea(?![A-Za-z])/g, '$1E_{a}'], [/p外/g, 'p_{外}'], [/([\]VD])(水|有)(?=$|[^\u4e00-\u9fff])/g, '$1_{$2}'], [/(^|[^{])⊖/g, '$1^{⊖}']];
  const mark = s => /[Δα⊖°外水有]|K[a-z稳不]|Ea/.test(s) ? SUBS.reduce((t, [a, b]) => t.replace(a, b), s) : s;
  App.titleH = id => App.f(App.title(id));                // 站名放进 HTML 用这个，t_2g、c_sp 的下标会放下来；放进纯文字用 App.plain(App.title(id))
  App.f = s => mark(esc(s)).replace(/([A-Z])½/g, '$1<sub>½</sub>').replace(/_\{([^}]*)\}|_(\d+(?:[a-z](?![a-z]))?|[a-z]+\d*|[A-Z]\d*)/g, (_, a, b) => `<sub>${a || b}</sub>`).replace(/\^\{([^}]*)\}|\^([0-9]*[+-])/g, (_, a, b) => `<sup${/⊖/.test(a) ? ' class="o"' : ''}>${(a || b).replace(/-/g, '−')}</sup>`);
  App.plain = s => mark(String(s)).replace(/_\{([^}]*)\}|_(\d+(?:[a-z](?![a-z]))?|[a-z]+\d*|[A-Z]\d*)/g, (_, a, b) => (a || b).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d])).replace(/\^\{([^}]*)\}|\^([0-9]*[+-])/g, (_, a, b) => (a || b).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]).replace('+', '⁺').replace('-', '⁻'));
  // 1.8e-5 → 1.8×10⁻⁵；n 是有效数字位数。sci 给 HTML，texsci 给 TeX
  const cut = (x, n) => { if (!isFinite(x)) return null; if (x === 0) return ['0', 0]; const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12), m = (x / Math.pow(10, e)).toFixed(n - 1); return Math.abs(+m) >= 10 ? [(+m / 10).toFixed(n - 1), e + 1] : [m, e]; };
  App.sci = (x, n = 3) => { const c = cut(x, n); if (!c) return '—'; const [m, e] = c; return e > -3 && e < 4 ? (+x).toFixed(Math.max(0, n - 1 - e)) : `<span class="m-glue">${m}×10<sup>${String(e).replace('-', '−')}</sup></span>`; };
  App.texsci = (x, n = 3) => { const c = cut(x, n); if (!c) return '-'; const [m, e] = c; return e > -3 && e < 4 ? (+x).toFixed(Math.max(0, n - 1 - e)) : `${m}\\times10^{${e}}`; };
  const macros = App.macros = () => Object.assign({}, window.TEX_MACROS, { '\\ph': App.set.phi ? '\\varphi' : 'E', '\\downarrow': '{\\char"2193}', '\\uparrow': '{\\char"2191}' });   // 沉淀、气体的箭头当普通符号排，后面的加号才有间距
  const CLOSE = /^[，。；：！？、）」』】》”’–—]{1,3}/;   // 行内公式后面的标点粘在公式上，免得掉到下一行行首
  const OPEN = /(?:[（「『【《“‘]{1,2}|[①-⑳])$/, REL = /(?:[A-Za-z]{1,6}|[\u4e00-\u9fff]) ?$/;                          // 前面的左括号也粘上，免得独自留在行尾
  // 画好的公式变回 $…$，粘在它前后的括号、标点一起带上；选字提问、讲给 Claude 听都用它
  App.unTex = r => { $$('.katex-display[data-tex]', r).forEach(x => { x.textContent = '$' + x.dataset.tex + '$'; }); $$('.tcl', r).forEach(x => x.append('：')); $$('td,th,.tch,.tcv', r).forEach(x => x.append(' ')); $$('tr,.tc', r).forEach(x => { if (x.nextElementSibling && !/[。；]\s*$/.test(x.textContent)) x.append('；'); }); $$('.katex', r).forEach(k => { const t = $('annotation', k), p = c => { const e = $(c, k); return e ? e.textContent : ''; }; k.replaceWith(t ? p('.m-open') + '$' + t.textContent + '$' + p('.m-punct') : k.textContent); }); return r; };
  // 1.76×10⁻⁵ 是一个数，“×”后面不断行：前一截以“×”收尾，后一截以 10 的几次方开头
  App.ten = (a, b) => { if (!a || !b || !/×[\s\u200b]*$/.test(a.textContent)) return false; const m = Array.from(b.children).filter(e => !/strut|mspace/.test(e.className)); return !!(m[1] && m[0].textContent === '1' && m[1].textContent[0] === '0' && m[1].querySelector('.msupsub')); };
  // 行内公式里不该拆开的几截包在一起：短括号里面的，和 a×10ⁿ
  App.whole = h => {
    if (!h || h.children.length < 2) return; const B = Array.from(h.children), len = b => b.textContent.length, D = []; let d = 0; B.forEach(b => { Array.from(b.children).forEach(e => { if (e.classList.contains('mopen')) d += len(e); else if (e.classList.contains('mclose')) d = Math.max(0, d - len(e)); }); D.push(d); });
    for (let i = 0; i < B.length;) { let j = i, n = len(B[i]); if (D[i]) { let k = i, m = n; while (D[k] && k < B.length - 1) m += len(B[++k]); if (!D[k] && m <= 20) { j = k; n = m; } } while (j + 1 < B.length && App.ten(B[j], B[j + 1]) && (j === i || n + len(B[j + 1]) < 30)) n += len(B[++j]); if (j > i) { const g = document.createElement('span'); g.className = 'm-glue'; B[i].replaceWith(g); g.append(...B.slice(i, j + 1)); } i = j + 1; }
  };
  function glue(r) {
    $$('.katex', r).forEach(k => {
      const wr = k.parentElement, h = k.querySelector(':scope > .katex-html'); if (!h || !wr || wr.classList.contains('katex-display')) return; App.whole(h);
      const v = wr.previousSibling, head = h.firstElementChild, o = v && v.nodeType === 3 && (OPEN.exec(v.textContent) || (head && /^[\s\u200b]*[=≈≥≤<>]/.test(head.textContent) && REL.exec(v.textContent))); if (o && head && head.textContent.length <= 30) { const q = document.createElement('span'); q.className = 'm-open'; q.textContent = o[0]; v.textContent = v.textContent.slice(0, -o[0].length); if (head.className === 'm-glue') head.prepend(q); else { const g = document.createElement('span'); g.className = 'm-glue'; head.replaceWith(g); g.append(q, head); } }
      const n = wr.nextSibling, m = n && n.nodeType === 3 && CLOSE.exec(n.textContent), last = h.lastElementChild; if (!m || !last || !/\b(base|m-glue)\b/.test(last.className) || last.textContent.length > 34) return;
      const p = document.createElement('span'); p.className = 'm-punct'; p.textContent = m[0]; n.textContent = n.textContent.slice(m[0].length); if (last.className === 'm-glue') last.append(p); else { const g = document.createElement('span'); g.className = 'm-glue'; last.replaceWith(g); g.append(last, p); }
    });
  }
  App.glue = glue;
  App.texNow = (el, quiet) => {
    if (!window.renderMathInElement) return false;
    try { window.renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false }], throwOnError: false, macros: macros(), strict: 'ignore', trust: false, ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'svg'], ignoredClasses: ['nomath', 'katex'] }); glue(el); if (!quiet && window.FitWide) FitWide.watch(el); } catch (e) { console.error(e); } return true;
  };
  App.tex = el => /\$|\\\(|\\\[/.test(el.textContent) ? App.katex().then(() => App.texNow(el), () => false) : Promise.resolve(true);

  /* ---------- 路由 ----------
     地址只用 #字母数字连字符。认不出来的当成书里的锚点 */
  const J = n => 'assets/' + n;
  const SCR = App.SCR = {
    home: { tab: 'home', js: ['home.js'], css: ['home.css'] },
    lab: { tab: 'lab', js: ['chem-data.js', 'chem.js', 'lab.js', 'lab-m.js'], css: ['lab.css'] },
    titr: { tab: 'lab', js: ['titr.js'], css: ['titr.css'] },
    sleuth: { tab: 'lab', js: ['chem-data.js', 'chem.js', 'sleuth.js'], css: ['sleuth.css'] },
    rigs: { tab: 'lab', js: ['plot.js', 'rigs.js'], css: ['plot.css', 'rigs.css'], katex: 1 },
    book: { tab: 'book', js: ['plot.js', 'book.js'], css: ['plot.css', 'book.css'], katex: 1 },
    refs: { tab: 'book', js: ['map.js', 'refs.js'], css: ['refs.css'], katex: 1 },
    why: { tab: 'book', js: ['why.js'], css: ['why.css'], katex: 1 },
    quiz: { tab: 'quiz', js: ['drill.js'], css: ['drill.css'], katex: 1 },
    solve: { tab: 'quiz', js: [], need: App.solve, css: ['solve.css'], katex: 1 },
    ask: { tab: 'ask', js: ['ask.js'], css: ['ask.css'], katex: 1 },
    elem: { tab: 'home', js: ['elem.js'], css: ['elem.css'] },
    model: { tab: 'home', js: ['model.js'], css: ['model.css'] }
  };
  const RX = [[/^(?:home)?$/, 'home'], [/^lab(?:-(.+))?$/, 'lab'], [/^titr(?:-(.+))?$/, 'titr'], [/^sleuth(?:-(.+))?$/, 'sleuth'], [/^rig(?:-(.+))?$/, 'rigs'], [/^quiz(?:-(.+))?$/, 'quiz'], [/^solve(?:-(.+))?$/, 'solve'], [/^asks?(?:-(.+))?$/, 'ask'], [/^why(?:-(.+))?$/, 'why'], [/^el(?:-(.+))?$/, 'elem'], [/^(map|search|sheet|audit(?:\/.+)?)$/, 'refs'], [/^model(?:-(.+))?$/, 'model']];
  const defs = Object.create(null), live = Object.create(null); let cur = null, curHash = null, nav = [], seen = Object.create(null), tabAt = {}, serial = 0;
  App.screen = (id, d) => { defs[id] = d; };
  const hashNow = () => { const s = location.hash.slice(1); try { return decodeURIComponent(s); } catch (e) { return s; } };
  App.hash = () => curHash; App.cur = () => cur;
  App.go = (h, same) => { h = String(h).replace(/^#/, ''); if (hashNow() === h) { if (same !== false) route(true); } else location.hash = h; };
  App.back = () => { if (nav.length > 1) history.back(); else App.go(cur && SCR[cur].tab !== cur ? SCR[cur].tab : 'home'); };
  App.canBack = () => nav.length > 1;
  function match(h) { for (const [re, id] of RX) { const m = re.exec(h); if (m) return [id, m[1] || '']; } return ['book', h === 'book' ? '' : h]; }
  // 手机的返回、前进键落到以前待过的那一页，也算回来：从首页进公式表，点“首页”再按返回，还停在刚才看的那条
  const keys = new Set(), entry = () => { const n = window.navigation, e = n && n.currentEntry; return (e && e.key) || ''; };
  async function route(again) {
    const h = hashNow() || 'home', [id, arg] = match(h), my = ++serial, step = nav.length > 1 && nav[nav.length - 2] === h && !again, k = entry(), back = step || (!again && k !== '' && keys.has(k)); keys.add(k);
    if (curHash != null) seen[curHash] = scrollY; if (step) nav.pop(); else if (nav[nav.length - 1] !== h) { nav.push(h); if (nav.length > 80) nav.shift(); }
    closeAll(); level = lvNow(); const prev = cur; if (prev && prev !== id && live[prev]) { live[prev].el.hidden = true; try { defs[prev] && defs[prev].leave && defs[prev].leave(); } catch (e) { console.error(e); } }
    cur = id; curHash = h; const s = SCR[id]; tabAt[s.tab] = h; tabs(s.tab); root.dataset.scr = id;
    let L = live[id];
    const boot = $('#scrs > .wait'); if (boot) boot.remove();
    if (!L) { const el = document.createElement('main'); el.className = 'scr'; el.id = 's-' + id; L = live[id] = { el, ready: false }; $('#scrs').append(el); }
    L.el.hidden = false;
    if (!L.ready) {
      if (!L.el.firstChild) L.el.innerHTML = '<p class="wait" role="status">正在取……</p>';
      const fail = (e, say) => { console.error(e); L.ready = false; if (my !== serial) return; L.el.innerHTML = `<p class="wait">${say}</p><p class="wait"><button class="stamp" type="button">再试一次</button></p>`; $('button', L.el).onclick = () => { L.el.innerHTML = ''; route(true); }; };
      let kx = !s.katex; const math = s.katex ? App.katex().then(() => { kx = true; }, () => { }) : 0;   // 公式库最多等三秒，来晚了再补排
      try { await Promise.all([App.all(s.css.map(J)), Promise.race([math, new Promise(r => setTimeout(r, 3000))]), App.all(s.js.map(J)), s.need ? s.need() : 0]); } catch (e) { return fail(e, '这一屏没有加载下来，可能是网断了。'); }
      if (!L.ready) { L.ready = true; L.el.innerHTML = ''; L.size = innerWidth; L.dark = Ink.dark; try { await defs[id].mount(L.el); } catch (e) { return fail(e, '这一屏打开时出了错。'); } if (!kx) math.then(() => { if (kx) App.texNow(L.el); });
        if (id === 'solve' && App.solveMiss.length) App.toast(`${App.solveMiss.join('、')}的模板没有下载下来，别的章照常能用`, '再取一次', () => { L.ready = false; L.el.innerHTML = ''; if (cur === id) route(true); }); }
      if (my !== serial) return;
    } else if (L.size !== innerWidth || L.dark !== Ink.dark) { L.size = innerWidth; L.dark = Ink.dark; defs[id].ink && defs[id].ink(); }
    let own; try { own = await (defs[id].enter && defs[id].enter(arg, { hash: h, back, again, from: prev })); } catch (e) { console.error(e); }
    if (my !== serial) return; Ink.icons(L.el); if (own !== true) scrollTo(0, back ? seen[h] || 0 : 0); dispatchEvent(new CustomEvent('screen', { detail: { id, arg } }));
  }
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { tabs(); const L = live[cur]; if (L && L.ready && L.size !== innerWidth) { L.size = innerWidth; defs[cur].ink && defs[cur].ink(); } }, 80); });
  addEventListener('ink', () => { tabs(); const L = live[cur]; if (L && L.ready) { L.dark = Ink.dark; defs[cur].ink && defs[cur].ink(); } });

  /* ---------- 底部标签栏 ---------- */
  let tabNow = 'home';
  function tabs(t) {
    if (t) tabNow = t; const nv = $('.tabs'); $$('a', nv).forEach(a => a.dataset.tab === tabNow ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    let cv = $(':scope > canvas', nv); if (!cv) { cv = document.createElement('canvas'); nv.prepend(cv); } const w = nv.offsetWidth, a = $('[aria-current]', nv), g = Ink.fit(cv, w, 14), { path, area } = Glass;
    Ink.line(g, w, 14, g => { Ink.pen(g, path().M(-6, 1.6).L(w + 14, 1.6), { w: 2.6, seed: 3, wob: .3 }); Ink.pen(g, path().M(-6, 5).L(w + 14, 5), { w: 1, seed: 4 }); if (a) { const m = a.offsetLeft + a.offsetWidth / 2; area(g, path().M(m - 17, .4).L(m + 17, .4).L(m + 16.4, 8).L(m - 16.6, 7.8)); g.fill(); } });
    Ink.icons(nv);
  }
  document.addEventListener('click', e => { const a = e.target.closest('.tabs a'); if (!a) return; e.preventDefault(); const t = a.dataset.tab; App.go(t === tabNow ? t : tabAt[t] || t, true); });

  /* ---------- 顶栏。每一屏自己放：el.append(App.bar({title, back, right:[html…]})) ---------- */
  const SUB = { lab: [['lab', '烧杯'], ['titr', '滴定'], ['sleuth', '盲样'], ['rig', '装置']], quiz: [['quiz', '题库'], ['solve', '解题机']] };   // 顶栏里并排的几屏：App.bar({sub:'lab', at:'titr', title:'滴定台', right:[…]})
  App.bar = o => {
    const h = document.createElement('header'); h.className = 'top' + (o.back ? ' sub' : '');
    if (o.sub) { h.className = 'top has-sub'; h.innerHTML = `<h1 class="vh">${esc(o.title || '')}</h1><nav class="subs" aria-label="同一张台子上的几样">${SUB[o.sub].map(([k, t]) => `<a href="#${k}"${k === o.at ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav><span class="r">${(o.right || []).join('')}</span>`; return h; }
    h.innerHTML = `${o.back ? '<button class="ib" type="button" data-back aria-label="返回"><canvas data-icon="back"></canvas></button>' : ''}<h1>${o.html || esc(o.title || '')}</h1><span class="r">${(o.right || []).join('')}</span>`; return h;
  };
  App.ib = (icon, label, attr = '') => `<button class="ib" type="button" aria-label="${esc(label)}" ${attr}><canvas data-icon="${icon}"></canvas></button>`;
  document.addEventListener('click', e => { if (e.target.closest('[data-back]')) App.back(); });

  /* ---------- 弹层：从下面拉起来的纸 ---------- */
  /* 返回键先关弹层。开一层就在历史里垫一条同地址的记录，返回时只退掉这一条。
     用叉、下拖关掉的，垫的那条留着给下一层用；没人用，返回时顺手多退一步，手上感觉不到 */
  const open = []; let level = 0; const lvNow = () => { const s = history.state; return s && s.sheet > 0 ? s.sheet : 0; };
  const pad = () => { if (open.length <= level) return; try { history.pushState({ sheet: level + 1 }, ''); level++; } catch (e) { } };
  addEventListener('popstate', () => {
    const was = level, n = level = lvNow(); if ((hashNow() || 'home') !== curHash) return;                  // 换了地址，交给路由
    if (open.length > n) { while (open.length > n) open[open.length - 1].close(); } else if (n < was) history.back();
  });
  App.sheet = o => {
    const w = document.createElement('div'); w.className = 'veil'; w.innerHTML = `<section class="sheet ${o.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(o.title || o.label || '')}" tabindex="-1"><canvas class="rip" aria-hidden="true"></canvas><header><h2>${o.titleHtml || esc(o.title || '')}</h2>${App.ib('close', '关上', 'data-x')}</header><div class="body"></div></section>`;
    const el = $('.sheet', w), body = $('.body', w), was = document.activeElement; if (typeof o.body === 'string') body.innerHTML = o.body; else if (o.body) body.append(o.body);
    document.body.append(w); root.classList.add('held'); let gone = false;
    const rip = () => { const cv = $('.rip', el), W = el.offsetWidth, g = Ink.fit(cv, W, 16), r = Glass.rng(8), t = Glass.path().M(0, 9); let x = 0; while (x < W) { x = Math.min(W, x + 3 + r() * 6); t.L(x, 5 + r() * 5); } const all = t.p.concat([[W, 17], [0, 17]]); g.fillStyle = Ink.css(Ink.C.paper); Glass.area(g, all); g.fill(); Ink.line(g, W, 16, g => Ink.pen(g, t, { w: 1.3, tip: [0, 0], seed: 9 })); };
    const api = { el, body, close() { if (gone) return; gone = true; open.splice(open.indexOf(api), 1); w.classList.add('out'); removeEventListener('ink', rip); setTimeout(() => w.remove(), 220); if (!open.length) root.classList.remove('held'); if (was && was.focus) try { was.focus({ preventScroll: true }); } catch (e) { } if (o.onclose) o.onclose(); } };
    open.push(api); pad(); rip(); addEventListener('ink', rip); Ink.icons(w); App.tex(body); requestAnimationFrame(() => w.classList.add('in')); el.focus({ preventScroll: true });
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) return api.close(); const a = e.target.closest('a[href^="#"]:not([data-peek])'); if (a && !e.defaultPrevented && a.getAttribute('href').slice(1) === hashNow()) { e.preventDefault(); App.go(hashNow()); } });   // 链接指的就是眼前这一页：地址不变，浏览器不会动，自己关上再走一遍
    let y0 = null, dy = 0; const hd = $('header', el); hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; hd.setPointerCapture(e.pointerId); el.style.transition = 'none'; }); hd.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${dy}px)`; }); const up = () => { if (y0 == null) return; y0 = null; el.style.transition = ''; el.style.transform = ''; if (dy > 90) api.close(); }; hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
    return api;
  };
  function closeAll() { open.slice().forEach(s => s.close()); } App.closeAll = closeAll;
  addEventListener('keydown', e => { if (e.key === 'Escape' && open.length) open[open.length - 1].close(); });
  let tt; App.toast = (s, act, fn) => { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); } t.innerHTML = `<span>${esc(s)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}`; if (act) $('button', t).onclick = () => { t.classList.remove('on'); fn(); }; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), act ? 6000 : 2600); };

  /* 瞄一眼某一站：不离开当前这屏 */
  App.peek = async id => {
    const n = G.nodes[id]; if (!n) return App.go(id); const s = App.sheet({ title: App.plain(n.t), titleHtml: App.f(n.t), cls: 'peek', body: '<p class="dim">正在翻到这一页……</p>' });
    try {
      const [st] = await Promise.all([App.data('st'), App.katex().catch(() => 0)]);
      s.body.innerHTML = `<p class="dim">${App.KIND[n.k]}，${App.titleH(n.s)}</p><div class="prose">${st[id] || ''}</div><div data-why hidden></div><p class="row"><a class="stamp" href="#${id}">翻到书里</a><a class="box-b" href="#why-${id}">一路追问</a></p>`; App.texNow(s.body);
      App.data('why').then(w => { const y = w[id], b = $('[data-why]', s.body); if (!y || !y.w || !b) return; b.innerHTML = `<h3>${esc(y.ask)}</h3><p>${esc(y.w)}</p>`; b.hidden = false; App.tex(b); }, () => { });   // 理由那份大，陈述先出来
    } catch (e) { s.body.innerHTML = `<p>这一页没有加载下来。</p><p class="row"><a class="stamp" href="#${id}">直接去书里</a></p>`; }
  };
  // 首屏好了以后，趁空把陈述和理由先下到缓存里，第一次点小签就不用等。开了省流量就不下
  addEventListener('screen', () => setTimeout(() => { const c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return; ['st', 'why'].forEach(k => { const u = DATA[k][0]; if (got[u]) return; const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'script'; l.href = u + '?v=' + V; document.head.append(l); }); }, 5000), { once: true });
  document.addEventListener('click', e => { const a = e.target.closest('[data-peek]'); if (a && !e.ctrlKey && !e.metaKey) { e.preventDefault(); App.peek(a.dataset.peek); } });

  /* ---------- 掌握程度 ----------
     hx-log：每次答题记一条 [题号, 选了什么, 对不对, 分钟数]。其余都从它算出来，不另存。 */
  const L = App.learn = {}, MIN = 60000, DAY = 1440; let memo = null;
  // 存储里的东西可能坏了一两条（手改过、旧版写的、别处恢复来的），进来先过一遍，坏的丢掉，好的照用
  const arr = v => Array.isArray(v) ? v : [], CLEAN = {
    'hx-log': v => arr(v).filter(x => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[3])),
    'hx-done': v => arr(v).filter(x => typeof x === 'string'),
    'hx-mine': v => arr(v).filter(x => x && typeof x === 'object' && /^my-[\w-]+$/.test(x.id)).map(x => Object.assign(x, { n: arr(x.n).filter(y => typeof y === 'string'), q: String(x.q == null ? '' : x.q), t: Number.isFinite(x.t) ? x.t : 0 }))
  };
  // 开着两个标签页时，写之前先读一遍存储，把别处新写的接过来，再添自己这一条。上次没写进去的（满了）就以手里的为准
  const stale = Object.create(null), pull = (k, d) => stale[k] ? d : CLEAN[k](LS.get(k, d)), push = (k, v) => { const ok = LS.set(k, v); stale[k] = !ok; return ok; };
  const log = pull('hx-log', []), relog = () => { const v = pull('hx-log', log).slice(); log.length = 0; for (const x of v) log.push(x); };
  const done = App.done = new Set(pull('hx-done', [])), redone = () => { const v = pull('hx-done', [...done]); done.clear(); v.forEach(x => done.add(x)); };
  App.mark = (id, on) => { redone(); on ? done.add(id) : done.delete(id); push('hx-done', [...done]); memo = null; dispatchEvent(new CustomEvent('learn')); };
  const now = () => Math.floor(Date.now() / MIN), BOX = [0, 1, 2, 4, 8, 16, 35], TW = { core: 3, main: 2, local: 1, extra: 0 };
  // 题目索引：G.q[节] = [[题号里的数字, 难度, 'c'|'j', '站 站'], …]
  const qi = Object.create(null), qn = Object.create(null); for (const s in G.q || {}) G.q[s].forEach(([k, lv, t, ns]) => { const id = `${s.split('-')[0]}-q${String(k).padStart(2, '0')}`, n = ns.split(' '); qi[id] = { sec: s, lv, t, n }; n.forEach((x, i) => { (qn[x] = qn[x] || []).push([id, i ? .5 : 1]); }); });
  // 自己拍下来的题，和题库里的题一样记分、复习：{id:'my-…', type:'choice'|'judge'|'open', q, o, a, why, n:[站], t:分钟数}
  let mine = pull('hx-mine', []);
  const reg = m => { const n = (m.n || []).filter(x => G.nodes[x]); qi[m.id] = { sec: n[0] ? G.nodes[n[0]].s : '', lv: 2, t: m.type === 'choice' ? 'c' : m.type === 'judge' ? 'j' : 'o', n, mine: 1 }; n.forEach((x, i) => { (qn[x] = qn[x] || []).push([m.id, i ? .5 : 1]); }); }, unreg = id => { delete qi[id]; for (const x in qn) qn[x] = qn[x].filter(y => y[0] !== id); }; mine.forEach(reg);
  const remine = () => { const v = pull('hx-mine', mine); mine.forEach(m => unreg(m.id)); mine = v; mine.forEach(reg); };
  App.mine = {
    list: () => mine, get: id => mine.find(m => m.id === id),
    add(m) { m = Object.assign({ id: 'my-' + Date.now().toString(36), t: now() }, m); remine(); if (qi[m.id]) { unreg(m.id); mine = mine.filter(x => x.id !== m.id); } mine.unshift(m); if (!LS.set('hx-mine', mine)) { mine.shift(); return null; } reg(m); memo = null; dispatchEvent(new CustomEvent('learn')); return m.id; },
    del(id) { remine(); mine = mine.filter(m => m.id !== id); push('hx-mine', mine); unreg(id); memo = null; dispatchEvent(new CustomEvent('learn')); }
  };
  L.index = qi; L.of = n => (qn[n] || []).map(x => x[0]);
  L.log = (id, pick, ok, min) => { relog(); log.push([id, pick, ok ? 1 : 0, min || now()]); if (log.length > 6000) log.splice(0, log.length - 6000); push('hx-log', log); memo = null; dispatchEvent(new CustomEvent('learn')); };
  L.all = () => log; L.reset = () => { log.length = 0; push('hx-log', log); memo = null; dispatchEvent(new CustomEvent('learn')); };
  // 别的标签页写了：手里这份跟着换
  addEventListener('storage', e => {
    const k = e.key; if (k && !/^hx-(log|done|mine|set)$/.test(k)) return; if (!k || k === 'hx-log') relog(); if (!k || k === 'hx-done') redone(); if (!k || k === 'hx-mine') remine();
    if (!k || k === 'hx-set') { const o = Object.assign({}, App.set), v = Object.assign({}, SET0, setNow()); Object.assign(App.set, v); for (const x in v) if (String(o[x]) !== String(v[x])) dispatchEvent(new CustomEvent('set', { detail: { k: x, v: v[x] } })); }
    if (k !== 'hx-set') { memo = null; dispatchEvent(new CustomEvent('learn')); }
  });
  function calc() {
    if (memo && now() - memo.at < 60) return memo; const q = Object.create(null); log.forEach(([id, p, ok, t]) => { const s = q[id] = q[id] || { n: 0, ok: 0, box: 0, a: [] }; s.n++; if (ok) s.ok++; s.box = ok ? Math.min(6, s.box + 1) : 0; s.last = t; s.pick = p; s.good = !!ok; s.a.unshift(!!ok); s.due = t + (ok ? BOX[s.box] * DAY : 0); });
    const n = Object.create(null), t1 = now(); for (const id in qn) { let S = 0, W = 0, F = 0, k = 0, bad = 0; qn[id].forEach(([x, w]) => { const s = q[x]; if (!s) return; k++; if (!s.good) bad++; const fade = Math.pow(.5, Math.max(0, t1 - s.last - 7 * DAY) / (45 * DAY)); let a = 0, b = 0; s.a.slice(0, 3).forEach((o, i) => { const u = [1, .5, .25][i]; b += u; if (o) a += u; }); S += w * a / b; W += w; F += w * fade; }); if (k) n[id] = { m: (S + .3) / (W + .6) * Math.min(1, .6 + .2 * k) * (.25 + .75 * F / W), seen: k, bad }; }
    const val = id => n[id] ? n[id].m : done.has(id) ? .22 : 0, sec = Object.create(null), chap = [];
    G.sections.forEach(s => { let a = 0, b = 0, seen = 0, last = 0; s.nodes.forEach(id => { const w = TW[G.nodes[id].tier]; if (w == null) return; a += w * val(id); b += w; }); (G.q && G.q[s.id] || []).forEach(([k]) => { const x = q[`${s.id.split('-')[0]}-q${String(k).padStart(2, '0')}`]; if (x) { seen++; last = Math.max(last, x.last); } }); sec[s.id] = { m: b ? a / b : 0, w: b, seen, last, read: s.nodes.filter(x => done.has(x)).length }; });
    App.CH.forEach(c => { let a = 0, b = 0, seen = 0, last = 0, read = 0; c.secs.forEach(s => { const x = sec[s.id]; a += x.m * x.w; b += x.w; seen += x.seen; read += x.read; last = Math.max(last, x.last); }); chap[c.n] = { m: b ? a / b : 0, seen, last, read, fresh: !seen && !read }; });
    return memo = { q, n, sec, chap, at: now() };
  }
  L.q = id => calc().q[id] || null; L.node = id => calc().n[id] || null; L.sec = id => calc().sec[id]; L.chap = n => calc().chap[n];
  // 试剂等级就是掌握等级，颜色照国标标签
  const GR = [[.86, 'PT', '基准', '#0b6b3a'], [.7, 'GR', '优级纯', '#13954a'], [.5, 'AR', '分析纯', '#d8232a'], [.25, 'CP', '化学纯', '#1b63c4'], [-1, 'IP', '工业纯', '#26282c']];
  L.grade = c => { if (c.fresh) return { k: '', name: '未开封', col: '' }; const g = GR.find(x => c.m >= x[0]); return { k: g[1], name: g[2], col: g[3] }; };
  App.gradeTag = c => { const g = L.grade(c); return `<span class="grade${g.k ? '' : ' new'}"${g.k && g.k !== 'IP' ? ` style="--g:${g.col}"` : ''}>${g.name}</span>`; };
  L.due = () => { const q = calc().q, t = now(); return Object.keys(q).filter(id => qi[id] && q[id].due <= t && !(q[id].good && q[id].n === 1 && t - q[id].last < DAY)).sort((a, b) => q[a].due - q[b].due); };
  L.wrong = () => { const q = calc().q; return Object.keys(q).filter(id => qi[id] && q[id].a.slice(0, 2).includes(false)).sort((a, b) => q[b].last - q[a].last); };   // 答错就进，连着答对两次才离开
  L.days = () => { const d = new Set(log.map(x => new Date(x[3] * MIN).toDateString())); let k = 0; const t = new Date(); if (!d.has(t.toDateString())) t.setDate(t.getDate() - 1); while (d.has(t.toDateString())) { k++; t.setDate(t.getDate() - 1); } return k; };
  // 断点：从答错的站沿依赖往下找没站稳的（那里也错过题）。同一章里的优先，往下最多四层；别的章只看两层以内，再远就扯不上了
  L.root = id => {
    const M = calc(), seenN = new Map(), c = App.chapOf(id), hit = [], weak = x => M.n[x] ? M.n[x].m < .5 && M.n[x].bad > 0 : false;
    (function dig(x, d) { if (d > 4 || seenN.has(x) && seenN.get(x) <= d) return; seenN.set(x, d); if (d && weak(x) && (App.chapOf(x) === c || d < 3)) hit.push(x); (G.nodes[x].d || []).forEach(y => dig(y, d + 1)); })(id, 0);
    const near = hit.filter(x => App.chapOf(x) === c), pool = near.length ? near : hit; return pool.length ? pool.reduce((a, b) => ord[b] < ord[a] ? b : a) : id;
  };
  // 离考试还有几天：没设是 null，考完了是负数
  L.exam = () => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(App.set.exam || ''); if (!m) return null; const t = new Date(), a = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()), b = Date.UTC(+m[1], m[2] - 1, +m[3]); return isNaN(b) ? null : Math.round((b - a) / 864e5); };
  // 考哪几章：App.set.examCh 是章号数组。没选、全选、没设日期、已经考完，都返回 null，按全书算
  L.range = () => { const a = Array.isArray(App.set.examCh) ? App.set.examCh.filter(n => Number.isInteger(n) && n > 0 && App.CH[n]) : [], d = L.exam(); return a.length && a.length < 12 && d != null && d >= 0 ? a : null; };
  L.spell = a => { const o = []; a.slice().sort((x, y) => x - y).forEach(n => { const l = o[o.length - 1]; if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); }); return `第 ${o.map(([x, y]) => x === y ? x : y === x + 1 ? `${x}、${y}` : `${x} 到 ${y}`).join('、')} 章`; };
  // 设了范围，就只在这几章里找：先是答错的，再是到期的，再是没学过的；追到别的章去，要那一站自己也错过
  function nextIn(R) {
    const inR = id => R.includes(App.chapOf(id)), secIn = q => qi[q] && qi[q].sec && inR(qi[q].sec), M = calc();
    const bad = L.wrong().filter(q => secIn(q) && !M.q[q].good); if (bad.length) { const id0 = qi[bad[0]].n[0]; if (G.nodes[id0]) { const id = L.root(id0), c = App.CH[App.chapOf(qi[bad[0]].sec)]; return { id, title: G.nodes[id].t, hash: id, kind: 'bad', q: bad[0], pick: M.q[bad[0]].pick, why: id !== id0 ? `“${G.nodes[id0].t}”的题错了，根子在这里` : `${c.short}里有 ${bad.filter(q => App.chapOf(qi[q].sec) === c.n).length} 道还没答对` }; } }
    const due = L.due().filter(secIn); if (due.length >= 5) return { id: null, title: `到期复习 ${due.length} 题`, hash: 'quiz-due', kind: 'due', why: '都是要考的这几章里的' };
    const id = G.order.find(x => inR(x) && !done.has(x) && !M.n[x] && (G.nodes[x].tier === 'core' || G.nodes[x].tier === 'main')); if (id) return { id, title: G.nodes[id].t, hash: id, kind: 'new', why: `${App.title(G.nodes[id].s)}，下一站` };
    return { id: null, title: `${L.spell(R)}过完一遍了`, hash: 'sheet', kind: 'sum', why: '把每站那一句话再过一遍，说不出来的点进去看', ch: R[0] };
  }
  /* 今天先补哪一站：{id, title, why, hash, kind} */
  L.next = () => {
    const R = L.range(); if (R) return nextIn(R);
    const M = calc(), t = now(), rec = log.filter(x => qi[x[0]] && t - x[3] < 10 * DAY).slice(-40), bad = rec.filter(x => !x[2] && M.q[x[0]] && !M.q[x[0]].good);
    if (bad.length) { const last = bad[bad.length - 1], id0 = qi[last[0]].n[0], id = G.nodes[id0] ? L.root(id0) : null; if (id) { const c = App.chapOf(id0), mine = rec.filter(x => App.chapOf(qi[x[0]].sec) === c), w = mine.filter(x => !x[2]).length; return { id, title: G.nodes[id].t, hash: id, kind: 'bad', q: last[0], pick: last[1], why: id !== id0 ? `“${G.nodes[id0].t}”的题错了，根子在这里` : `最近 ${mine.length} 道${App.CH[c].short}错了 ${w} 道` }; } }
    const due = L.due(); if (due.length >= 5) return { id: null, title: `到期复习 ${due.length} 题`, hash: 'quiz-due', kind: 'due', why: '隔几天再答一次，才算真记住' };
    const id = G.order.find(x => !done.has(x) && !M.n[x] && (G.nodes[x].tier === 'core' || G.nodes[x].tier === 'main')); if (id) return { id, title: G.nodes[id].t, hash: id, kind: 'new', why: log.length || done.size ? `${App.title(G.nodes[id].s)}，下一站` : '从这里开始，后面的都靠它' };
    return { id: null, title: '全书过完了', hash: 'quiz-mock', kind: 'mock', why: '来一套模拟卷' };
  };

  /* ---------- Claude ----------
     await App.ai() 得到 sample 函数，没有就是 null。别的屏想问一句：App.ask({text, about, images, send}) */
  let ai; App.ai = () => ai || (ai = (async () => { try { return window.claude && claude.use ? await claude.use('sample') : null; } catch (e) { return null; } })());
  App.ask = p => { App.asking = p; App.go('ask'); };

  /* ---------- 开场 ---------- */
  App.start = () => { Ink.start(); addEventListener('hashchange', () => route()); route(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { const L = live[cur]; dispatchEvent(new CustomEvent('fonts')); if (L && L.ready && defs[cur].ink) defs[cur].ink(); }); };
})();
