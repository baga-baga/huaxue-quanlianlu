/* book.js：书。目录和正文阅读。
   正文 HTML 来自 App.sec(节)，这里给它换排法、分批排公式、记读到哪。
   hx-read = { last 节, h 地址, s: { 节: [第几段, 离屏顶多少, 读到百分之几, 分钟数, 停在哪一站或标题] } }
   别的屏可以用：App.bookAt(地址, 一段原文) 翻到那一段并标出来。 */
(function () {
  'use strict';
  const { $, $$, esc, G, LS } = App, L = App.learn;
  const now = () => Math.floor(Date.now() / 60000), mqWide = matchMedia('(min-width: 1180px)'), wide = () => mqWide.matches;
  let VW = innerWidth, VH = innerHeight; const view = () => { VW = innerWidth; VH = innerHeight; };   // 屏幕大小记下来用：换页途中去问浏览器，会逼它把整页先排一遍
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  let root, catw, cat, page, bar, side, host, rail, pill;                       // 目录 / 正文页的几块
  let D = null;                                                           // 正在看的一节：{id, doc, marks, units, …}
  const keep = [];                                                        // 看过的两节留着，返回时答案、练习都还在
  const name0 = document.title;
  let hash = null, leaving = null, resume = null, viaTab = 0, want = null, serial = 0, on = false;
  const spot = Object.create(null);                                       // 地址 → 离开时停在哪
  const R = { last: '', h: '', s: {} };
  function recall() { const raw = LS.get('hx-read', {}); R.last = R.h = ''; R.s = {}; if (!raw || typeof raw !== 'object') return; if (G.sec[raw.last]) R.last = raw.last; if (typeof raw.h === 'string') R.h = raw.h; for (const k in raw.s || {}) if (G.sec[k] && Array.isArray(raw.s[k])) R.s[k] = raw.s[k]; }
  recall();

  /* ---------- 地址落在哪一节 ---------- */
  function where(a) {
    if (G.sec[a]) return [a, null]; if (G.nodes[a]) return [G.nodes[a].s, a]; if (G.anchors[a]) return [G.anchors[a], a];
    const m = /^(s\d{2,3}-[a-z-]+?)-h\d+$/.exec(a); return m && G.sec[m[1]] ? [m[1], a] : [null, null];
  }
  const titleAt = id => G.nodes[id] ? G.nodes[id].t : '', subs = t => String(t).replace(/_([0-9A-Za-z]{2,})/g, '_{$1}'), tf = t => App.f(subs(t));   // 站名里的 Q_p、c_sp 要写成下标

  /* ================= 目录 ================= */
  const openCh = new Set(); let first = true;
  function renderCat() {
    const last = G.sec[R.last], rec = last && R.s[last.id], total = G.order.length, done = App.done.size;
    if (first) { first = false; openCh.add(last ? last.line : 1); }
    const stop = rec && titleAt(rec[4]), sm = last && L.sec(last.id);
    const left = last ? `<small>${last.line ? '第 ' + last.line + ' 章' : '地基'}</small><b class="no">${last.line ? esc(last.num) : '基'}</b><span class="tt">${esc(short(last))}</span>` : `<small>十二章，从地基起</small><span class="tt big">无机及<br>分析化学</span>`;
    const right = last ? `<small>${stop ? '停在' : '上次翻到'}</small><span class="tt">${tf(stop || last.title)}</span>` : '<small>先看地基</small><span class="tt">两张卡，后面每一步都踩着它们</span>';
    cat.innerHTML = `<div class="spread"><canvas class="bk" aria-hidden="true"></canvas><div class="pg l">${left}<small class="ft">${last ? `读完 ${sm.read}/${last.nodes.length} 站` : `全书 ${total} 站`}</small></div><div class="pg r">${right}<a class="stamp" href="#${last ? last.id : 's00-base'}" data-resume>${last ? '接着读' : '开始读'}</a></div></div>
      <div class="toc"><p class="opt"><span>${done ? `全书 ${total} 站，读完 ${done} 站` : '点一章，展开里面的节'}</span><button class="sw" type="button" role="switch" data-guess aria-checked="${!!App.set.guess}">先猜后看</button></p>${App.CH.map(chap).join('')}</div>`;
    drawSpread(); Ink.icons(cat);
  }
  const chName = s => s.line ? `第 ${s.line} 章 ${App.CH[s.line].short}` : '地基';
  const short = s => s.short.replace(/^[\d.]+\s*/, '') || s.title;
  function chap(c) {
    const st = L.chap(c.n), n = c.secs.reduce((a, s) => a + s.nodes.length, 0), o = openCh.has(c.n);
    let at = null; c.secs.forEach(s => { const r = R.s[s.id]; if (r && (!at || r[3] >= at[1])) at = [s, r[3]]; });
    const say = at ? `读到 ${c.n ? at[0].num : '地基'}，读完 ${st.read}/${n} 站` : st.read ? `读完 ${st.read}/${n} 站` : `${c.secs.length > 1 ? c.secs.length + ' 节，' : ''}${n} 站`;
    return `<section class="ch${o ? ' open' : ''}" data-ch="${c.n}"><h2><button type="button" aria-expanded="${o}"><span class="n">${c.n || '基'}</span><span class="w"><span class="a"><span class="t">${esc(c.n ? c.name : '地基：数粒子，原子不灭')}</span><i class="dots"></i>${App.gradeTag(st)}</span><small>${say}</small></span></button></h2>${o ? secs(c) : ''}</section>`;
  }
  function secs(c) {
    return `<ul>${c.secs.map(s => { const r = R.s[s.id], m = L.sec(s.id), all = s.nodes.length, here = s.id === R.last; return `<li><a href="#${s.id}" data-resume${here ? ' class="here"' : ''}><span class="n">${esc(c.n ? s.num : '')}</span><span class="t">${esc(s.title)}${s.p ? `<small>课本 ${App.pages(s.p)}</small>` : ''}${r && titleAt(r[4]) && r[2] > 2 && r[2] < 97 ? `<small>停在“${tf(titleAt(r[4]))}”</small>` : ''}</span><i class="dots"></i><span class="k">${m.read === all && all ? '读完' : `${m.read}/${all}`}</span></a></li>`; }).join('')}</ul><p class="ct"><a class="txt" href="#quiz-c${c.n}">做${c.n ? '这一章' : '地基'}的题</a></p>`;
  }
  /* 摊开的书：左边的页越读越厚 */
  function drawSpread() {
    const cv = $('.bk', cat), W = cv.parentElement.clientWidth, H = cv.parentElement.clientHeight; if (!W) return;
    const g = Ink.fit(cv, W, H), P = Glass.path, C = Ink.C, f = G.order.length ? App.done.size / G.order.length : 0, cx = W / 2, x0 = 3, x1 = W - 3, t = 16, b = H - 44, up = 12;
    const last = G.sec[R.last], seat = last ? Math.max(f, last.idx / G.sections.length) : 0, nl = 2 + Math.round(6 * seat), nr = 2 + Math.round(6 * (1 - seat)), gap = 2.6;
    const edge = (y, s, k = 0) => { const o = s < 0 ? x0 + 20 - k : x1 - 20 + k, m = (cx + o) / 2; return P().M(cx, y + up).C(cx + (m - cx) * .5, y - up * .5, m, y - up * .5, o, y + 3); };
    g.fillStyle = Ink.css(C.paper); for (const s of [-1, 1]) { const T = edge(t, s), B = edge(b, s); Glass.area(g, T, B.p.slice().reverse()); g.fill(); }
    Ink.line(g, W, H, g => {
      for (const [s, n] of [[-1, nl], [1, nr]]) {
        for (let i = n; i >= 1; i--) Ink.pen(g, edge(b + i * gap, s, i * 1.9), { w: i === n ? 2.6 : .8, tip: [0, 1], seed: 20 + i + s, wob: .2 });
        const o = s < 0 ? x0 + 20 : x1 - 20; for (let i = n; i >= 1; i--) Ink.pen(g, P().M(o + s * i * 1.9, t + 5 + i * 1.3).L(o + s * i * 1.9, b + 3 + i * gap), { w: i === n ? 2 : .7, tip: [1, 0], seed: 40 + i + s });
        Ink.pen(g, edge(t, s), { w: 1.8, press: [1, .8, 1.1], tip: [0, 0], seed: 5 + s }); Ink.pen(g, edge(b, s), { w: 1.7, press: [1.2, .9, 1.1], tip: [0, 0], seed: 8 + s }); Ink.pen(g, P().M(o, t + 3).L(o, b + 3), { w: 1.6, tip: [0, 0], seed: 11 + s });
      }
      Ink.pen(g, P().M(cx, t + up).L(cx, b + up + nr * 1.2), { w: 2, press: [.7, 1.2, 1.4], tip: [1, 0], seed: 3 });
      for (let i = 0; i < 3; i++) Ink.pen(g, P().M(cx - 4 - i * 4.4, t + up - 2 - i).L(cx - 4 - i * 4.4, b + up - 4 - i), { w: .6, press: [.4, 1, .5], tip: [30, 30], cut: [[.3, .36 + i * .1]], seed: 60 + i });
      const rx = cx + 12, r = P().M(rx, t + 6).L(rx + 11, t + 3).L(rx + 12, H - 3).L(rx + 6, H - 10).L(rx, H - 2).L(rx, t + 6); if (last) { Glass.area(g, r); g.fill(); }
    });
  }

  /* ================= 正文页 ================= */
  const CHB = [{ stopper: 'ball', a: .12 }, { stopper: 'disc' }, { stopper: 'plate', gas: true }, { stopper: 'hex', amber: true }, { stopper: 'disc' }, { stopper: 'drop' }, { stopper: 'wide', a: .05, ppt: '#f2b705' }, { stopper: 'disc', amber: true }, { stopper: 'ball' }, { stopper: 'drop' }, { stopper: 'wide' }, { stopper: 'drop' }, { stopper: 'ball', two: 1 }];
  function drawBottle() {
    const cv = D && $('.hd .bt', D.doc); if (!cv || !cv.isConnected) return; const s = G.sec[D.id], c = App.CH[s.line], o = CHB[s.line], w = 88, W = w + 14, H = 158, g = Ink.fit(cv, W, H), lv = .3 + .62 * L.sec(D.id).m, rgb = Ink.hex(c.col);
    Glass.bottle(g, 7, 4, w, H - 10, { stopper: o.stopper, amber: o.amber, gas: o.gas, label: true, dark: Ink.dark, seed: s.idx + 3, liquid: { rgb, a: o.a == null ? 1 : o.a, level: o.gas ? 1 : lv }, layers: o.two && [{ rgb: [140, 47, 155], a: 1, h: 1 }, { rgb, a: 1, h: 1 }], ppt: o.ppt && { rgb: Ink.hex(o.ppt), amount: .4, settle: 1, shape: 'flake' } });
    const b = Glass.labelBox(7, 4, w, H - 10, { stopper: o.stopper }), t = $('.hd .lb', D.doc); t.style.cssText = `left:${b.x}px;top:${b.y + 2}px;width:${b.w}px;height:${b.h}px`;
  }
  const LAB = { motive: '为什么需要它', basis: '凭什么认它', idea: '怎么想到的', proof: '推导', intuition: '直观地看', cited: '为什么这里不推', remark: '注' };
  const SEQ = ['stmt', 'motive', 'basis', 'cited', 'idea', 'proof', 'intuition', 'remark'];
  const fnum = n => App.KIND[n.k] + (n.no ? ' ' + n.no : '');
  const FAR = /^(?:home|book|map|quiz|asks?|sheet|search|audit|lab|titr|sleuth|rig|solve|why|el|model)(?:[-/]|$)/;

  const plen = s => s.replace(/\\[A-Za-z]+|[\s{}$^_&\\]/g, '').length, cpl = () => Math.max(12, Math.min(660, VW - 34) / 16.6);   // 大约几个字，一行放几个

  function build(id, C) {
    const s = G.sec[id], doc = el('article', 'doc'); doc.innerHTML = C.html; $$('.toc-note', doc).forEach(x => x.remove());
    // 正文里有几十处加粗号挨着公式，生成时没转成粗体，这里补上
    $$('p,li,td', doc).forEach(x => { if (x.textContent.includes('**') && !$('p', x)) x.innerHTML = x.innerHTML.replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>'); });
    // 先记下原文里的每一段：读到哪、返回到哪，都按“第几段”算，和屏宽、字号无关
    const marks = $$('p,li,tr,h2,h3,.widget', doc); marks.forEach((m, i) => { m._m = i; });
    // 夹在块与块之间的独立公式，给它们一个壳
    const loose = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT), T = new Set(), run1 = x => x && (x.nodeType === 3 || /^(A|B|I|BR|SPAN|SUB|SUP)$/.test(x.tagName) && x.className !== 'lab'); for (let n; (n = loose.nextNode());) { const p = n.parentElement; if (n.textContent.trim() && (/^(DIV|ARTICLE)$/.test(p.tagName) ? !p.classList.contains('chain') : p.tagName === 'LI' && $('p,ul,ol,div', p))) T.add(p); }
    T.forEach(p => { let d = null; Array.from(p.childNodes).forEach(n => { if (!run1(n)) { d = null; return; } if (!d) { if (n.nodeType === 3 && !n.textContent.trim()) return; d = el('p', 'dm'); n.before(d); } d.append(n); }); });
    $$('.node', doc).forEach(a => station(a, s)); $$('.example', doc).forEach(example);
    $$('td,th', doc).forEach(c => { const k = plen(c.textContent); c.classList.add(k < 9 ? 'sh' : k > 26 ? 'xl' : 'lg'); });
    $$('a[href^="#"]', doc).forEach(a => { const t = decodeURIComponent(a.getAttribute('href').slice(1)); if (!a.children.length && !a.textContent.includes('$')) { const x = titleAt(t); if (x && (x === a.textContent || x.replace(/_/g, ' ') === a.textContent)) { const y = tf(x); if (y !== esc(x)) a.innerHTML = y; } else if (a.textContent.includes('_')) a.innerHTML = tf(a.textContent); } if (G.nodes[t]) { if (!a.closest('.chain') || G.nodes[t].s !== id) a.dataset.ref = t; } else if (!where(t)[0] && !FAR.test(t)) { const o = el('span', 'off', a.innerHTML); o.title = '这一站还没有写'; a.replaceWith(o); } });
    $$('.widget', doc).forEach(w => { if (w.dataset.title) w.setAttribute('aria-label', '互动图：' + w.dataset.title.replace(/\$|\\[a-z]+/g, '')); });
    doc.prepend(head(s)); doc.append(tail(s));
    const d = { id, doc, marks, blocks: Array.from(doc.children), phi: App.set.phi };
    // 每块先估一个高度，滚动条不至于乱跳；看不见的块浏览器就不排版
    d.blocks.forEach((b, i) => { b._b = i; if (b.classList.contains('hd')) return; const x = b.classList.contains('example'), t = ($('.ex-q', b) || b).textContent, m = (t.match(/\$\$/g) || []).length / 2; b.style.containIntrinsicSize = `auto ${Math.round(b.classList.contains('widget') ? 430 : (x ? 120 : 90) + plen(t) * 1.2 / cpl() * 30 + m * 48)}px`; });
    d.units = []; d.at = Object.create(null);
    d.blocks.forEach((b, i) => { d.at[i] = []; $$('p,li,td,th,h2,h3,h4,.dm,.lab', b).concat(/^(P|H2|H3)$/.test(b.tagName) ? [b] : []).forEach(u => { if (!u.textContent.includes('$') || (u.tagName === 'LI' && $('p', u))) return; d.at[i].push(u); d.units.push(u); u._u = i; }); });
    doc.classList.toggle('guess', !!App.set.guess); if (App.set.guess) guesses(d);
    watch(d); return d;
  }
  function head(s) {
    const h = el('header', 'hd'), c = App.CH[s.line];
    h.innerHTML = `<div class="b" aria-hidden="true"><canvas class="bt"></canvas><b class="lb">${esc(s.line ? s.num : '地基')}</b></div><div class="t"><p class="cr">${esc(s.line ? c.full : '全书的地基')}</p><h2 class="ti">${esc(s.title)}</h2><p class="pr"></p><p class="src">${s.p ? `<button type="button" data-bkp>课本 ${App.pages(s.p)}，对着看</button>` : ''}<a href="#audit/${s.id}">核对记录</a></p></div>`;
    return h;
  }
  function tail(s) {
    const f = el('footer', 'tl'), p = G.sections[s.idx - 1], n = G.sections[s.idx + 1], q = (G.q && G.q[s.id] || []).length, x = s.nodes.some(i => G.x && G.x[i]);
    f.innerHTML = `${q || x ? `<p class="row">${q ? `<a class="stamp" href="#quiz-${s.id}">做这一节的 ${q} 道题</a>` : ''}${x ? `<a class="txt" href="#lab-s-${s.id}">上台做实验</a>` : ''}</p>` : ''}<nav class="pn" aria-label="上一节和下一节">${p ? `<a href="#${p.id}"><small>上一节</small><span>${esc(p.line ? p.num + ' ' : '')}${esc(short(p))}</span></a>` : '<a href="#book"><small>往前没有了</small><span>回目录</span></a>'}${n ? `<a class="nx" href="#${n.id}"><small>下一节</small><span>${esc(n.num)} ${esc(short(n))}</span></a>` : '<a class="nx" href="#book"><small>全书到这里</small><span>回目录</span></a>'}</nav>`;
    return f;
  }
  function station(a, s) {
    const id = a.id, n = G.nodes[id] || { k: a.dataset.kind, t: a.dataset.title || id, d: [], s: s.id }, h = el('header', 'nh'), b = el('div', 'nb'), part = {};
    h.innerHTML = `<p class="kd">${esc(fnum(n))}${n.tier === 'core' ? '<i>主干</i>' : n.tier === 'extra' ? '<i>选学</i>' : ''}${n.add ? '<i>书外补充</i>' : ''}</p><h3 class="nt">${tf(n.t)}</h3>`;
    Array.from(a.children).forEach(x => { const c = x.className.split(' ')[0]; (part[c] = part[c] || []).push(x); });
    SEQ.forEach(c => (part[c] || []).forEach(x => b.append(x))); Array.from(a.childNodes).forEach(x => { if (x.nodeType !== 1 ? x.textContent.trim() : !x.classList.contains('role')) b.append(x); });
    a._role = (part.role || []).map(x => { x.remove(); return x; }); a.replaceChildren(h, b);
    for (const c in LAB) $$(':scope > .' + c, b).forEach(x => {
      if (c === 'proof') { const st = $$(':scope > .step', x); if (st.length > 1 && !st.some(y => /^\s*(?:[（(]\s*(?:\d|[ivx一二三四]+)\s*[)）]|[①-⑨]|第[一二三]步)/.test(y.textContent))) x.classList.add('num'); x.prepend(el('button', 'pt', '<b>推导</b><span></span>')); const t = x.firstChild; t.type = 'button'; t.setAttribute('aria-expanded', 'true'); if (x.dataset.collapsed === '1') fold(x, true); return; }
      const l = el('b', 'rl', LAB[c]), p = x.firstElementChild; p && p.tagName === 'P' && !p.previousSibling?.textContent.trim() ? p.prepend(l) : x.prepend(l);
    });
    const lab = (G.x && G.x[id]) || [], q = L.of(id).some(k => !k.startsWith('my-')), f = el('footer', 'ac');
    f.innerHTML = `${lab.map(e => `<a class="go" href="#lab-x-${esc(e)}" data-exp="${esc(e)}"><canvas data-icon="cup"></canvas><span>去台上看</span></a>`).join('')}${goes(id)}<div class="as"><button type="button" class="ok" data-a="done" aria-pressed="${App.done.has(id)}"><i></i>读完了</button><a href="#why-${id}">追问</a>${q ? '<button type="button" data-a="quiz" aria-expanded="false">考我一道</button>' : ''}<button type="button" data-a="ask">问一句</button><button type="button" data-a="links" aria-expanded="false">前后站</button></div>`;
    a.append(f);
  }
  /* 从这一站出去：解题机的模板、滴定台、装置、盲样、模型。每站最多两个，写成“地址|名字||地址|名字”。
     是从各屏自己的“书里的站”倒过来抄成的（解题机模板的 n、滴定的 st、装置的 at、模型的 n），那边加了新的，这里跟着添 */
  const GO = {
    'meth-cell-emf': 'solve-cell|原电池：电动势、电池符号和电池反应||rig-cell|原电池', 'meth-select-oxidant': 'solve-redox-dir|判断氧化还原反应的方向', 'prop-redox-order': 'solve-redox-dir|判断氧化还原反应的方向', 'prop-halogen-water': 'solve-disp|歧化反应的判断||solve-redox-k|由标准电动势求平衡常数', 'meth-phenanthroline-iron': 'solve-calib|工作曲线：最小二乘回归求浓度||rig-spectro|分光光度计', 'meth-separatory-funnel': 'solve-extract|萃取率和分配比||rig-funnel|分液漏斗', 'meth-soxhlet-extraction': 'solve-extract-n|分几次萃取', 'meth-water-softening': 'solve-ion-ex|离子交换树脂：交换容量和始漏量||solve-hardness|水的硬度，钙和镁的含量', 'meth-anion-test-solution': 'solve-ksp-convert|沉淀的转化||sleuth-anions|阴离子混合', 'meth-edta-modes': 'solve-edta-back|EDTA 直接滴定、返滴定和置换滴定||solve-edta-seq|连续滴定：调 pH 分别测两种金属', 'meth-data-report': 'solve-q-test|Q 检验||solve-ci|平均值的置信区间', 'prop-cation-reagents': 'sleuth-cations|阳离子混合', 'prop-cadmium-mercury-tests': 'sleuth-cation|一种阳离子', 'prop-carbon-allotropes': 'model-c60|富勒烯||model-diamond|金刚石||model-graphite|石墨',
    'law-ideal-gas': 'solve-gas-law|理想气体状态方程', 'form-gas-density': 'solve-gas-mass|气体的质量和摩尔质量', 'law-dalton': 'solve-gas-partial|混合气体的分压', 'cor-partial-volume': 'solve-gas-partial|混合气体的分压',
    'def-vapor-pressure': 'solve-gas-water|排水集气', 'meth-gas-over-water': 'solve-gas-water|排水集气', 'def-conc': 'solve-conc-basic|配溶液要称多少', 'def-molality': 'solve-conc-convert|浓度换算',
    'def-mole-fraction': 'solve-conc-convert|浓度换算', 'def-mass-fraction': 'solve-conc-convert|浓度换算', 'form-conc-convert': 'solve-conc-convert|浓度换算', 'form-dilution': 'solve-dilute|稀释',
    'law-raoult': 'solve-vapor-low|溶液的蒸气压', 'cor-vapor-lowering': 'solve-vapor-low|溶液的蒸气压', 'prop-bp-fp-shift': 'solve-bp-up|沸点升高', 'form-bp-fp-shift': 'solve-bp-up|沸点升高',
    'meth-molar-mass-colligative': 'solve-molar-mass|由依数性求摩尔质量', 'def-osmotic-pressure': 'solve-osmotic|渗透压', 'law-vant-hoff-osmotic': 'solve-osmotic|渗透压', 'emp-colligative-electrolyte': 'solve-vant-i|电解质的 i 和解离度',
    'law-electrokinetic': 'solve-sol-micelle|AgI 溶胶带什么电', 'mod-micelle': 'solve-sol-micelle|AgI 溶胶带什么电', 'emp-schulze-hardy': 'solve-sol-micelle|AgI 溶胶带什么电', 'def-extent': 'solve-extent|反应进度',
    'prop-extent-indep': 'solve-extent|反应进度', 'def-heat-work': 'solve-first-law|热力学第一定律', 'form-volume-work': 'solve-first-law|热力学第一定律', 'law-first': 'solve-first-law|热力学第一定律', 'thm-qv': 'solve-dh-du|ΔH 和 ΔU 互换',
    'thm-qp': 'solve-dh-du|ΔH 和 ΔU 互换', 'form-dh-du': 'solve-dh-du|ΔH 和 ΔU 互换', 'thm-hess': 'solve-hess|盖斯定律和多重平衡', 'def-formation-enthalpy': 'solve-dh-form|由生成焓求反应焓',
    'form-rxn-enthalpy-from-formation': 'solve-dh-form|由生成焓求反应焓', 'def-combustion-enthalpy': 'solve-dh-comb|由燃烧焓求反应焓', 'form-rxn-enthalpy-from-combustion': 'solve-dh-comb|由燃烧焓求反应焓',
    'prop-entropy-trends': 'solve-ds-rxn|反应的标准熵变', 'form-rxn-entropy': 'solve-ds-rxn|反应的标准熵变', 'form-dg': 'solve-dg-t|ΔG = ΔH − TΔS', 'thm-gibbs-criterion': 'solve-dg-all|反应的 ΔG、K 和转变温度',
    'prop-four-cases': 'solve-dg-all|反应的 ΔG、K 和转变温度', 'form-rxn-gibbs': 'solve-dg-all|反应的 ΔG、K 和转变温度', 'meth-temp-approx': 'solve-dg-all|反应的 ΔG、K 和转变温度', 'def-k-standard': 'solve-k-from|由平衡组成求 K',
    'thm-multi-eq': 'solve-hess|盖斯定律和多重平衡', 'def-conversion': 'solve-eq-comp|平衡组成', 'meth-equilibrium-calc': 'solve-eq-comp|平衡组成', 'def-reaction-quotient': 'solve-q-dir|Q 和 K 判断方向',
    'thm-isotherm': 'solve-q-dir|Q 和 K 判断方向', 'thm-k-gibbs': 'solve-k-dg|ΔG° 和 K° 互求', 'cor-k-temperature-only': 'rig-syringe|针筒里的 NO₂', 'thm-q-criterion': 'solve-q-dir|Q 和 K 判断方向||rig-syringe|针筒里的 NO₂',
    'prop-shift-pressure': 'rig-syringe|针筒里的 NO₂', 'thm-vant-hoff': 'solve-vant-hoff|K 随温度变（范特霍夫方程）', 'prop-shift-temp': 'solve-vant-hoff|K 随温度变（范特霍夫方程）||rig-syringe|针筒里的 NO₂',
    'cor-le-chatelier': 'rig-syringe|针筒里的 NO₂', 'emp-mass-action': 'solve-rate-change|浓度变了，速率变几倍', 'def-order': 'solve-rate-order|初速率法定级数和 k||rig-clock|碘钟',
    'meth-initial-rates': 'solve-rate-order|初速率法定级数和 k||rig-clock|碘钟', 'prop-k-units': 'solve-rate-order|初速率法定级数和 k||rig-clock|碘钟', 'form-first-order-half-life': 'solve-first-order|一级反应',
    'def-activation-energy': 'solve-arrhenius|活化能（阿仑尼乌斯两点式）', 'prop-ea-enthalpy': 'solve-catalyst|催化剂让反应快多少', 'prop-rate-conc': 'solve-rate-change|浓度变了，速率变几倍', 'emp-vant-hoff-rule': 'solve-temp-coef|范特霍夫规则（温度系数）',
    'emp-arrhenius': 'solve-arrhenius|活化能（阿仑尼乌斯两点式）||rig-clock|碘钟', 'form-arrhenius-two-temp': 'solve-arrhenius|活化能（阿仑尼乌斯两点式）||rig-clock|碘钟', 'prop-catalyst': 'solve-catalyst|催化剂让反应快多少',
    'law-hydrogen-spectrum': 'solve-rydberg|氢光谱：里德伯公式', 'bor-photon': 'solve-photon|光子的能量、频率和波长', 'mod-bohr': 'solve-bohr|玻尔半径、能级和电离能', 'form-bohr-levels': 'solve-bohr|玻尔半径、能级和电离能',
    'thm-rydberg': 'solve-rydberg|氢光谱：里德伯公式', 'bor-wave-particle': 'solve-de-broglie|德布罗意波长', 'bor-uncertainty': 'solve-de-broglie|德布罗意波长', 'def-electron-cloud': 'model-2p|2p 轨道',
    'def-radial-distribution': 'model-1s|1s 轨道', 'prop-radial-peaks': 'model-1s|1s 轨道', 'mod-shielding': 'solve-slater|屏蔽常数和有效核电荷', 'emp-slater': 'solve-slater|屏蔽常数和有效核电荷',
    'prop-penetration': 'solve-slater|屏蔽常数和有效核电荷||model-2s|2s 轨道', 'def-ground-state': 'solve-e-config|电子排布式和周期表位置', 'emp-hund': 'solve-e-config|电子排布式和周期表位置',
    'meth-electron-configuration': 'solve-e-config|电子排布式和周期表位置', 'thm-periodic-structure': 'solve-e-config|电子排布式和周期表位置', 'def-electron-affinity': 'solve-born-haber|玻恩–哈伯循环', 'mod-valence-bond': 'model-2p|2p 轨道',
    'def-sigma-pi': 'model-sp2|sp² 杂化', 'def-coordinate-bond': 'model-nh4|铵根', 'def-bond-parameters': 'solve-dh-bond|由键能估算反应焓', 'form-enthalpy-from-bond-energy': 'solve-dh-bond|由键能估算反应焓',
    'mod-hybridization': 'solve-vsepr|分子的空间构型（VSEPR）||model-sp3|sp³ 杂化', 'form-hybrid-angle': 'model-sp|sp 杂化', 'prop-sp-types': 'model-sp2|sp² 杂化', 'prop-unequal-hybridization': 'model-nh3|氨',
    'mod-vsepr': 'solve-vsepr|分子的空间构型（VSEPR）||model-ch4|甲烷', 'meth-vsepr': 'solve-vsepr|分子的空间构型（VSEPR）||model-becl2|气态氯化铍', 'def-dipole-moment': 'solve-dipole|键矩和分子偶极矩||model-chcl3|氯仿',
    'thm-polarity-geometry': 'solve-vsepr|分子的空间构型（VSEPR）||model-co2|二氧化碳', 'def-crystal': 'solve-cell-density|晶胞和密度',
    'prop-molecular-atomic-crystal': 'model-dryice|干冰||model-diamond|金刚石', 'def-ionic-crystal-types': 'solve-radius-ratio|半径比判断晶体类型||model-nacl|氯化钠晶胞', 'thm-radius-ratio': 'solve-radius-ratio|半径比判断晶体类型||model-nacl|氯化钠',
    'def-lattice-energy': 'solve-born-haber|玻恩–哈伯循环', 'thm-born-haber': 'solve-born-haber|玻恩–哈伯循环', 'form-packing-efficiency': 'solve-cell-density|晶胞和密度||model-fcc|面心立方', 'prop-mixed-crystal': 'model-graphite|石墨',
    'emp-sampling-mass': 'solve-sampling|取样量和缩分次数', 'form-result-conversion': 'solve-factor|换算因数', 'def-error': 'solve-dev|平均偏差和标准偏差', 'def-deviation': 'solve-dev|平均偏差和标准偏差',
    'def-standard-deviation': 'solve-dev|平均偏差和标准偏差', 'prop-propagation-systematic': 'solve-error-prop|误差的传递', 'bor-variance-addition': 'solve-error-prop|误差的传递', 'prop-propagation-random': 'solve-error-prop|误差的传递',
    'form-min-sample': 'solve-min-sample|称样量和体积的下限', 'meth-reduce-error': 'solve-min-sample|称样量和体积的下限', 'thm-mean-sd': 'solve-ci|平均值的置信区间', 'bor-t-distribution': 'solve-ci|平均值的置信区间',
    'thm-confidence-interval': 'solve-ci|平均值的置信区间', 'meth-4d': 'solve-four-d|4d̄ 法', 'meth-q-test': 'solve-q-test|Q 检验', 'meth-grubbs-test': 'solve-grubbs|格鲁布斯检验（G 检验）', 'meth-t-test': 'solve-t-mu|t 检验：和标准值比',
    'meth-f-test': 'solve-t-two|t 检验：两组结果比', 'def-significant-figures': 'solve-sig-round|有效数字修约和运算', 'meth-rounding': 'solve-sig-round|有效数字修约和运算', 'prop-sigfig-addition': 'solve-sig-round|有效数字修约和运算',
    'prop-sigfig-multiplication': 'solve-sig-round|有效数字修约和运算', 'prop-sigfig-log': 'solve-sig-round|有效数字修约和运算', 'def-titration-modes': 'solve-direct-w|直接或间接滴定求含量||titr-scn-cl|返滴定测氯',
    'def-standard-solution': 'solve-standardize|标定标准溶液||titr-kmno4-c2o4|高锰酸钾滴草酸', 'form-titration-stoich': 'solve-standardize|标定标准溶液', 'def-titer': 'solve-titer|滴定度', 'form-titer-conc': 'solve-titer|滴定度',
    'meth-titration-calc': 'solve-back-titr|返滴定', 'def-kw': 'solve-ph-strong|强酸、强碱溶液的 pH', 'def-ph': 'solve-ph-strong|强酸、强碱溶液的 pH', 'def-ka': 'solve-ph-weak-base|一元弱碱的 pH',
    'thm-conjugate-pair': 'solve-ka-kb|共轭酸碱的 Ka 和 Kb||titr-hcl-nh3|HCl 滴氨水', 'def-dissociation-degree': 'solve-ph-weak-acid|一元弱酸的 pH', 'form-dilution-law': 'solve-dilution-law|解离度和稀释定律',
    'prop-common-ion-acid': 'solve-common-ion|同离子效应', 'prop-stepwise-ka': 'solve-ph-poly|多元酸、多元碱的 pH', 'form-distribution-fraction': 'solve-delta|分布系数',
    'form-distribution-polyprotic': 'solve-delta|分布系数||titr-naoh-h3po4|NaOH 滴磷酸', 'prop-distribution-curve': 'solve-delta|分布系数', 'meth-proton-balance': 'solve-ph-mix|混合溶液的 pH',
    'form-ph-strong-acid': 'solve-ph-strong|强酸、强碱溶液的 pH', 'thm-weak-acid-exact': 'solve-ph-weak-acid|一元弱酸的 pH', 'form-ph-weak-acid-approx': 'solve-ph-weak-acid|一元弱酸的 pH',
    'form-ph-weak-acid': 'solve-ph-weak-acid|一元弱酸的 pH', 'form-ph-polyprotic': 'solve-ph-poly|多元酸、多元碱的 pH', 'form-ph-amphoteric': 'solve-ph-ampho|两性物质的 pH||titr-naoh-h3po4|NaOH 滴磷酸',
    'form-ph-mixed-acid': 'solve-ph-mix|混合溶液的 pH', 'def-buffer': 'solve-ph-buffer|缓冲溶液的 pH', 'form-ph-buffer': 'solve-ph-buffer|缓冲溶液的 pH', 'def-buffer-capacity': 'solve-buffer-add|缓冲溶液加强酸强碱以后',
    'form-buffer-capacity': 'solve-buffer-cap|缓冲容量', 'prop-buffer-range': 'solve-ph-buffer|缓冲溶液的 pH', 'meth-buffer-prep': 'solve-buffer-prep|配制缓冲溶液', 'def-acid-base-indicator': 'solve-indicator|指示剂的颜色',
    'emp-eye-ratio': 'solve-indicator|指示剂的颜色', 'prop-indicator-ph-range': 'solve-indicator|指示剂的颜色||titr-hcl-naoh|HCl 滴 NaOH', 'def-titration-jump': 'solve-titr-key|滴定曲线和选指示剂||titr-naoh-hcl|NaOH 滴 HCl',
    'form-titration-strong-acid': 'solve-titr-key|滴定曲线和选指示剂||titr-naoh-hcl|NaOH 滴 HCl', 'meth-indicator-choice': 'solve-titr-key|滴定曲线和选指示剂||titr-naoh-hcl|NaOH 滴 HCl',
    'form-titration-weak-acid': 'solve-titr-key|滴定曲线和选指示剂||titr-naoh-hac|NaOH 滴醋酸', 'form-endpoint-error-acid': 'solve-titr-err|酸碱滴定的终点误差||titr-naoh-hac|NaOH 滴醋酸',
    'prop-titration-criterion': 'solve-titr-key|滴定曲线和选指示剂||titr-naoh-hac|NaOH 滴醋酸', 'thm-stepwise-acid-titration': 'solve-titr-poly|多元酸能不能分步滴定||titr-naoh-h3po4|NaOH 滴磷酸',
    'meth-standard-acid-base': 'solve-standardize|标定标准溶液||titr-naoh-h2c2o4|NaOH 滴草酸', 'meth-mixed-alkali': 'solve-mix-alkali|混合碱（双指示剂法）||titr-hcl-na2co3|HCl 滴混合碱',
    'meth-ammonium-nitrogen': 'solve-kjeldahl|氮的测定（凯氏定氮、甲醛法）', 'def-ksp': 'solve-ksp-s|溶度积和溶解度互算', 'form-ksp-solubility': 'solve-ksp-s|溶度积和溶解度互算', 'thm-ksp-rule': 'solve-ksp-mix|两种溶液混合有没有沉淀',
    'prop-common-ion': 'solve-ksp-common|同离子效应：有共同离子时的溶解度', 'form-acid-effect-solubility': 'solve-ksp-acid-s|酸效应：弱酸盐沉淀在某个 pH 的溶解度', 'prop-complex-effect-solubility': 'solve-cplx-dissolve|沉淀溶在配体里：溶解度，要多浓的配体',
    'def-complete-precipitation': 'solve-ksp-mix|两种溶液混合有没有沉淀', 'meth-precipitation-calc': 'solve-oh-buffer|用铵盐控制氢氧化物不沉淀', 'form-hydroxide-ph': 'solve-ksp-oh|氢氧化物开始沉淀和沉淀完全的 pH',
    'form-sulfide-acidity': 'solve-sulfide-ph|硫化物沉淀时怎样控制酸度', 'meth-fractional-precipitation': 'solve-ksp-frac|分步沉淀：谁先沉淀，能不能分开||titr-agno3-cl|莫尔法滴氯', 'thm-acid-dissolution': 'solve-acid-dissolve|沉淀溶于强酸：平衡常数和要多浓的酸',
    'cor-dissolution-ways': 'solve-acid-dissolve|沉淀溶于强酸：平衡常数和要多浓的酸', 'thm-precipitate-conversion': 'solve-ksp-convert|沉淀的转化||titr-scn-cl|返滴定测氯', 'def-argentometry': 'solve-mohr|莫尔法：硝酸银滴定氯或溴||titr-scn-ag|佛尔哈德法滴银',
    'form-precip-titration-curve': 'solve-ag-curve|沉淀滴定曲线：pAg 和突跃||titr-agno3-cl|莫尔法滴氯', 'meth-mohr': 'solve-mohr|莫尔法：硝酸银滴定氯或溴||titr-agno3-cl|莫尔法滴氯', 'meth-volhard': 'solve-volhard|佛尔哈德法：硫氰酸铵滴定||titr-scn-cl|返滴定测氯',
    'emp-precipitate-adsorption': 'solve-fajans|法扬司法：吸附指示剂', 'meth-fajans': 'solve-fajans|法扬司法：吸附指示剂', 'def-gravimetry': 'solve-gravimetry|重量分析：换算因数和含量', 'form-gravimetric-factor': 'solve-gravimetry|重量分析：换算因数和含量',
    'def-oxidation-number': 'solve-oxid|求氧化数', 'law-charge-conservation': 'solve-oxid|求氧化数', 'def-disproportionation': 'solve-disp|歧化反应的判断', 'meth-balance-oxidation-number': 'solve-balance|氧化还原方程式配平',
    'meth-balance-half-reaction': 'solve-balance|氧化还原方程式配平', 'def-galvanic-cell': 'solve-cell|原电池：电动势、电池符号和电池反应', 'def-emf': 'solve-cell|原电池：电动势、电池符号和电池反应',
    'thm-nernst-cell': 'solve-cell|原电池：电动势、电池符号和电池反应||rig-cell|原电池', 'def-she': 'solve-ka-e|用氢电极测弱酸的解离常数', 'thm-nernst': 'rig-cell|原电池', 'form-nernst-298': 'solve-nernst|能斯特方程：电极电势',
    'prop-potential-conc': 'solve-nernst|能斯特方程：电极电势', 'prop-potential-acidity': 'solve-nernst|能斯特方程：电极电势||rig-cell|原电池', 'prop-potential-precipitate': 'solve-e-ppt|生成沉淀后的电极电势，由电势求溶度积||rig-cell|原电池',
    'prop-potential-complex': 'solve-e-cplx|生成配合物后的电极电势，由电势求稳定常数||titr-k2cr2o7-fe|重铬酸钾滴亚铁', 'def-conditional-potential': 'solve-cond-e|条件电极电势', 'thm-redox-direction': 'solve-redox-dir|判断氧化还原反应的方向',
    'cor-oxidant-strength': 'solve-redox-dir|判断氧化还原反应的方向', 'prop-acidity-direction': 'solve-redox-dir|判断氧化还原反应的方向', 'form-redox-k': 'solve-redox-k|由标准电动势求平衡常数', 'meth-ksp-from-cell': 'solve-ka-e|用氢电极测弱酸的解离常数',
    'meth-latimer': 'solve-latimer|元素电势图：求未知电对的电势', 'thm-disproportionation': 'solve-disp|歧化反应的判断', 'prop-redox-rate-factors': 'titr-kmno4-c2o4|高锰酸钾滴草酸', 'emp-autocatalysis': 'titr-kmno4-c2o4|高锰酸钾滴草酸',
    'emp-induced-reaction': 'titr-kmno4-fe|高锰酸钾滴亚铁', 'meth-redox-titration-curve': 'solve-redox-curve|氧化还原滴定曲线上的一点||titr-ce-fe|铈量法滴亚铁',
    'form-equivalence-potential': 'solve-redox-sp|氧化还原滴定：计量点电势和突跃||titr-kmno4-fe|高锰酸钾滴亚铁', 'prop-redox-jump': 'solve-redox-sp|氧化还原滴定：计量点电势和突跃||titr-kmno4-fe|高锰酸钾滴亚铁', 'def-redox-indicator': 'titr-na2s2o3-i2|硫代硫酸钠滴碘',
    'prop-redox-indicator-range': 'solve-redox-sp|氧化还原滴定：计量点电势和突跃||titr-k2cr2o7-fe|重铬酸钾滴亚铁', 'meth-permanganate': 'solve-kmno4-std|高锰酸钾溶液的标定||titr-kmno4-fe|高锰酸钾滴亚铁',
    'meth-dichromate': 'solve-k2cr2o7|重铬酸钾法测铁||titr-k2cr2o7-fe|重铬酸钾滴亚铁', 'meth-iodometry': 'solve-na2s2o3-std|硫代硫酸钠溶液的标定||titr-na2s2o3-i2|硫代硫酸钠滴碘',
    'meth-redox-titration-calc': 'solve-redox-titr|任意氧化还原滴定：由方程式定计量关系||titr-na2s2o3-i2|硫代硫酸钠滴碘', 'law-werner-cobalt': 'model-co4|八面体的顺反', 'def-coordination-compound': 'model-co4|八面体的顺反',
    'def-coordination-number': 'model-ag|银氨配离子', 'def-chelate': 'model-en3|旋光异构', 'def-complex-naming': 'model-pt|平面四方的顺反', 'mod-vb-complex': 'model-dsp2|dsp² 杂化',
    'def-inner-outer': 'solve-magnetic|磁矩和未成对电子，内轨还是外轨||model-dsp2|dsp² 杂化', 'bor-magnetic-moment': 'solve-magnetic|磁矩和未成对电子，内轨还是外轨', 'meth-magnetic-judge': 'solve-magnetic|磁矩和未成对电子，内轨还是外轨||model-ni|平面正方形',
    'mod-crystal-field': 'model-doct|八面体场里的 d 轨道', 'prop-octahedral-splitting': 'solve-cfse|晶体场稳定化能，高自旋还是低自旋||model-co4|八面体', 'form-cfse': 'solve-cfse|晶体场稳定化能，高自旋还是低自旋',
    'thm-high-low-spin': 'solve-cfse|晶体场稳定化能，高自旋还是低自旋', 'prop-tetrahedral-splitting': 'model-zn|四面体', 'def-stability-constant': 'solve-cplx-free|配位平衡：游离金属离子的浓度',
    'form-complex-distribution': 'solve-cplx-dist|配离子的分布系数', 'meth-complex-equilibrium-calc': 'solve-cplx-free|配位平衡：游离金属离子的浓度', 'prop-complex-precipitation': 'solve-cplx-ppt|配离子溶液里会不会出沉淀',
    'prop-complex-redox': 'solve-e-cplx|生成配合物后的电极电势，由电势求稳定常数', 'def-edta': 'solve-edta-std|EDTA 溶液的标定', 'prop-edta-complex': 'solve-alpha-y|EDTA 的酸效应系数', 'def-side-reaction': 'solve-alpha-m|金属离子的副反应系数',
    'form-alpha-y-h': 'solve-alpha-y|EDTA 的酸效应系数||titr-edta-ca|EDTA 滴钙', 'form-alpha-m': 'solve-alpha-m|金属离子的副反应系数||titr-edta-zn|EDTA 滴锌',
    'def-conditional-stability': 'solve-cond-k|条件稳定常数，能不能准确滴定||titr-edta-zn|EDTA 滴锌', 'form-edta-titration-curve': 'solve-edta-curve|EDTA 滴定曲线：计量点的 pM 和突跃||titr-edta-ca|EDTA 滴钙',
    'thm-edta-criterion': 'solve-edta-err|EDTA 滴定的终点误差||titr-edta-ca|EDTA 滴钙', 'meth-min-ph': 'solve-min-ph|EDTA 滴定的最低 pH 和最高 pH||titr-edta-zn|EDTA 滴锌',
    'prop-metal-indicator': 'solve-edta-err|EDTA 滴定的终点误差||titr-edta-hard|EDTA 测水的硬度', 'meth-selective-titration': 'solve-edta-select|两种金属离子能不能分别滴定',
    'meth-water-hardness': 'solve-hardness|水的硬度，钙和镁的含量||titr-edta-hard|EDTA 测水的硬度', 'def-absorbance': 'solve-beer|朗伯–比尔定律', 'thm-lambert-beer': 'solve-beer|朗伯–比尔定律||rig-spectro|分光光度计',
    'def-molar-absorptivity': 'solve-beer|朗伯–比尔定律||rig-spectro|分光光度计', 'prop-beer-deviation': 'rig-spectro|分光光度计', 'form-photometric-error': 'solve-photo-err|读数误差引起的浓度误差||rig-spectro|分光光度计',
    'meth-calibration-curve': 'solve-calib|工作曲线：最小二乘回归求浓度||rig-spectro|分光光度计', 'meth-differential': 'solve-diff-photo|示差分光光度法求浓度', 'meth-multicomponent': 'solve-two-comp|两种组分同时测定：解联立方程',
    'form-glass-electrode': 'solve-ph-electrode|玻璃电极测 pH：两次测量法和两点校准', 'meth-ph-measurement': 'solve-ph-electrode|玻璃电极测 pH：两次测量法和两点校准', 'emp-nikolsky': 'solve-nikolsky|干扰离子引起的误差',
    'meth-direct-potentiometry': 'solve-ise-direct|离子选择性电极：由标准溶液求浓度', 'form-standard-addition': 'solve-std-add|标准加入法（离子选择性电极）', 'meth-potentiometric-titration': 'solve-pot-titr|电位滴定：二阶导数法求终点',
    'prop-aas-principle': 'solve-aas-add|原子吸收：标准加入法外推', 'meth-aas-quant': 'solve-aas-add|原子吸收：标准加入法外推', 'def-aas-sensitivity': 'solve-aas-sens|原子吸收的特征浓度和检出限', 'def-retention': 'solve-plates|塔板数、塔板高度和容量因子',
    'prop-retention-k': 'solve-plates|塔板数、塔板高度和容量因子', 'form-plate-number': 'solve-plates|塔板数、塔板高度和容量因子', 'form-resolution': 'solve-resolution|分离度，要多长的柱子', 'mod-van-deemter': 'solve-van-deemter|范第姆特方程：最佳流速',
    'form-optimal-velocity': 'solve-van-deemter|范第姆特方程：最佳流速', 'emp-peak-area-response': 'solve-chrom-norm|色谱归一化法', 'meth-chrom-quantitation': 'solve-chrom-norm|色谱归一化法', 'def-systematic-analysis': 'sleuth-bottles|五瓶没贴标签',
    'def-h2s-system': 'sleuth-cations|阳离子混合', 'prop-hcl-group': 'sleuth-ag|银组', 'prop-h2s-group': 'sleuth-cu|铜组', 'prop-ammonia-buffer-groups': 'sleuth-fe|铁组', 'meth-group-separation': 'sleuth-cu|铜组',
    'prop-cation-tests': 'sleuth-cation|一种阳离子', 'prop-anion-features': 'sleuth-anions|阴离子混合', 'meth-anion-acid-test': 'sleuth-anion|一种阴离子', 'meth-anion-precipitation-test': 'sleuth-anion|一种阴离子',
    'prop-anion-tests-precip': 'sleuth-anions|阴离子混合', 'prop-anion-tests-redox': 'sleuth-anions|阴离子混合', 'meth-halide-mixture': 'sleuth-anions|阴离子混合', 'def-recovery': 'solve-recovery|沉淀分离的回收率和分离因数',
    'def-separation-factor': 'solve-recovery|沉淀分离的回收率和分离因数', 'meth-hydroxide-separation': 'solve-recovery|沉淀分离的回收率和分离因数', 'thm-distribution-law': 'solve-extract|萃取率和分配比||rig-funnel|分液漏斗',
    'def-distribution-ratio': 'solve-extract|萃取率和分配比||rig-funnel|分液漏斗', 'form-distribution-ratio-acid': 'solve-dist-ph|弱酸的分配比随 pH 的变化', 'form-extraction-percent': 'solve-extract|萃取率和分配比||rig-funnel|分液漏斗',
    'form-multiple-extraction': 'solve-extract-n|分几次萃取||rig-funnel|分液漏斗', 'def-extraction-separation-factor': 'solve-sep-factor|萃取的分离因数', 'prop-chelate-extraction': 'solve-chelate|螯合物萃取：分配比和 pH',
    'def-ion-exchange-resin': 'solve-ion-ex|离子交换树脂：交换容量和始漏量', 'prop-ion-exchange-equilibrium': 'solve-ion-ex|离子交换树脂：交换容量和始漏量', 'meth-ion-exchange-apps': 'solve-ion-ex|离子交换树脂：交换容量和始漏量',
    'def-planar-chromatography': 'solve-rf|比移值和分配系数', 'form-rf-k': 'solve-rf|比移值和分配系数'
  }, WAY = { solve: ['pen', '拿数算一算'], titr: ['cup', '去滴一遍'], rig: ['cup', '上装置试'], sleuth: ['find', '去认盲样'], model: ['swap', '转着看'] };
  const goes = id => (GO[id] || '').split('||').filter(Boolean).map(x => { const [h, t] = x.split('|'), w = WAY[h.split('-')[0]]; return `<a class="go" href="#${h}"><canvas data-icon="${w[0]}"></canvas><span>${w[1]}“${App.f(t)}”</span></a>`; }).join('');
  const fold = (x, shut) => { x.classList.toggle('shut', shut); $(':scope > .pt', x).setAttribute('aria-expanded', String(!shut)); };
  function example(x) {
    const q = $('.ex-q', x), a = $('.ex-a', x); if (!q || !a) return; a.hidden = true; const c = el('button', 'cov', '<span>先自己算，再掀开</span>'); c.type = 'button'; c.setAttribute('aria-expanded', 'false'); a.before(c);
    const e = el('button', 'txt uncov', '盖上解答'); e.type = 'button'; a.append(e);
  }
  function uncover(x, open, quiet) {
    const a = $('.ex-a', x), c = $('.cov', x); if (!a || !c) return; a.hidden = !open; c.hidden = open; c.setAttribute('aria-expanded', String(open)); if (open) { urge(x); if (!quiet && !Ink.still) { a.classList.remove('lift'); void a.offsetWidth; a.classList.add('lift'); } } else x.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- 公式：先排看得见的，剩下的趁空闲一小批一小批排 ---------- */
  let pump = 0; const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 120 }) : f => setTimeout(f, 12), unidle = window.cancelIdleCallback || clearTimeout;
  function typeset(d, u) { if (u._t) return; u._t = 1; if (!window.renderMathInElement) { u._t = 0; rough(u); return; } App.texNow(u, 1); fresh(d, u); }
  function fresh(d, u) { $$('.katex-display', u).forEach(x => d.ovf.observe(x)); if (/^H[23]$/.test(u.tagName)) d.toc = null; if (/^T[DH]$/.test(u.tagName)) { const t = u.closest('.tbl'); if (t && t._n && !--t._n) d.ovf.observe(t); return; } $$('.katex', u).forEach(x => { if (!x.parentElement.classList.contains('katex-display') && ($('annotation', x) || x).textContent.length > 22) d.ovf.observe(x); }); }
  function urge(b) { const d = D; if (!d) return; let t = b; while (t && t._b == null) t = t.parentElement; if (t) d.at[t._b].forEach(u => typeset(d, u)); }
  function run() {
    pump = 0; const d = D; if (!d || !on || !d.left) return; const t0 = performance.now(); let i = d.near || 0;
    while (performance.now() - t0 < 9) {                                  // 从眼前这块往下找，下面排完再回头排上面
      let u = d.rush.pop(); while (u && u._t) u = d.rush.pop();
      if (!u) { let k = i; const n = d.blocks.length; for (let c = 0; c < n; c++, k = (k + 1) % n) { const a = d.at[k]; while (d.pos[k] < a.length && a[d.pos[k]]._t) d.pos[k]++; if (d.pos[k] < a.length) { u = a[d.pos[k]]; i = k; break; } } if (!u) { d.left = false; d.doc.dataset.ready = '1'; rails(); return; } }
      typeset(d, u);
    }
    pump = idle(run);
  }
  function kick() { if (!pump && on && D && D.left && window.renderMathInElement) pump = idle(run); }
  // 首屏：按字数估高度，从落点往下排满一屏。不去量位置，省掉一次整页排版
  const tall = e => { const s = e.textContent, k = e.tagName, m = (s.match(/\$\$/g) || []).length / 2; return e.classList.contains('widget') ? 420 : k === 'TR' ? 42 + (plen(s) > 60 ? 26 : 0) : (/^H/.test(k) ? 50 : 9) + Math.ceil(plen(s) / cpl()) * 30 + m * 56; };
  function firstScreen(d, from, at) {
    const vh = VH, g = d.doc.classList.contains('guess'); let y = from ? 60 : 210; d.near = from;
    for (let i = from; i < d.blocks.length && y < vh; i++) {
      const b = d.blocks[i], l = /^(P|H2|H3)$/.test(b.tagName) || b.classList.contains('widget') ? [b] : $$('p,li,tr,h2,h3,.widget', b), n = b.classList.contains('node') ? b : null, k = at && i === from ? Math.max(0, l.findIndex(e => e === at || e.contains(at)) - 1) : 0; if (i > from) y += 40;
      for (let j = k; j < l.length && y < vh; j++) { const e = l[j]; if (e.closest('[hidden]') || (g && n && !n.dataset.open && !e.closest('.nh,.gs'))) continue; if (e._u != null) typeset(d, e); else if (e.tagName === 'TR') Array.from(e.children).forEach(c => c._u != null && typeset(d, c)); if (e.tagName !== 'LI' || !$('p', e)) y += tall(e); }
    }
  }
  function watch(d) {
    d.left = true; d.rush = []; d.pos = d.blocks.map(() => 0); d.inked = Ink.dark;
    d.io = new IntersectionObserver(es => es.forEach(e => {               // 快滚到了：提到最前面；互动图到了才画
      if (!e.isIntersecting) return; const b = e.target; d.io.unobserve(b); for (let i = d.at[b._b].length - 1; i >= 0; i--) d.rush.push(d.at[b._b][i]); kick();
      if (b.classList.contains('widget')) draw(d, b); $$('.widget', b).forEach(w => draw(d, w)); Ink.icons(b); $$('[data-exp]', b).forEach(expName);
    }), { rootMargin: '500px 0px 700px' }); d.blocks.forEach(b => d.io.observe(b));
    // 放不下的公式和表格怎么摆，见 fit.js；摆完还放不下的在自己格子里横划，右边淡出表示还有
    const fit = x => {
      if (x.classList.contains('katex')) return FitWide.line(x);
      if (!x.clientWidth) return x; if (x.classList.contains('tbl')) { FitWide.tbl(x); moved(d, x); if (x.scrollWidth > x.clientWidth + 3) { x.tabIndex = 0; x.setAttribute('role', 'group'); x.setAttribute('aria-label', '表格，可以横着划'); } else ['tabindex', 'role', 'aria-label'].forEach(k => x.removeAttribute(k)); } else FitWide.tex(x); ov(x); return x; };
    d.fits = new Set(); d.gen = gen;
    d.fit = x => { d.ovf.unobserve(x); const z = fit(x); if (z !== x) d.fits.delete(x); if (d.fits.has(z)) return; d.fits.add(z); if (!z.classList.contains('katex')) z.addEventListener('scroll', () => ov(z), { passive: true }); };
    d.ovf = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) d.fit(e.target); }), { rootMargin: '300px' });
    $$('.tbl', d.doc).forEach(t => { t._n = $$('td,th', t).filter(c => c._u != null && !c._t).length; if (!t._n) d.ovf.observe(t); });      // 格子里的公式都排好了才量
  }
  // 表格换了摆法，“读到第几段”要指到新的那一行
  function moved(d, x) {
    const R = x._t0 ? Array.from(x._t0.rows) : [], O = x._N || R, N = x._N = $$('tr,.tc', x), k = R.length && N[0].tagName !== 'TR' ? 1 : 0;
    if (R.length) { N.forEach((q, j) => { q._m = R[Math.min(j + k, R.length - 1)]._m; }); R.forEach(r => { if (r._m != null) d.marks[r._m] = N.find(q => q._m === r._m) || N[0]; }); } else N.forEach(r => { if (r._m != null) d.marks[r._m] = r; });
    O.forEach((o, j) => { if (o.isConnected) return; const z = O.length === N.length ? N[j] : d.marks[o._m]; if (!z) return; if (hold && hold.t === o) hold.t = z; if (o.classList.contains('hit')) flash(z); });   // 正按着、正闪着的那一行换掉了，交给新的那一行
  }
  // 量过的宽度，字体晚到、屏幕转向以后就不算数了，重新量
  let gen = 0;
  function refit() { const d = D; if (!d || !d.fits || d.gen === gen) return; d.gen = gen; d.fits.forEach(x => { x.classList.remove('wide'); d.ovf.observe(x); }); }
  const ov = x => x.classList.toggle('more', x.scrollLeft + x.clientWidth < x.scrollWidth - 3);
  function draw(d, w) { if (w.dataset.mounted || !w.dataset.w) return; if (window.Plot && Plot.mount) Plot.mount(w, d.id); }
  const expName = a => { if (a._n) return; a._n = 1; App.data('exps').then(x => { const e = (x || []).find(y => y.id === a.dataset.exp); if (e) $('span', a).textContent = '去台上看“' + e.t + '”'; }).catch(() => { a._n = 0; }); };

  /* 没取到 KaTeX：把式子拆成平排文字，别露出反斜杠；取到以后换回来 */
  function flat(t) {
    let s = t; const br = '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}', sup = '⁰¹²³⁴⁵⁶⁷⁸⁹', sub = '₀₁₂₃₄₅₆₇₈₉';
    s = s.replace(/\\ph(?![a-z])/g, App.set.phi ? 'φ' : 'E').replace(/\\(ps|cs|Ks)(?![a-z])/g, (_, a) => a[0] + '°').replace(/\\r([HSG])s(?![a-z])/g, 'Δ$1°').replace(/\\r([HSG])(?![a-z])/g, 'Δ$1').replace(/\\f([HG])s/g, 'ΔfH°').replace(/\\st(?![a-z])/g, '°').replace(/\\Ea(?![a-z])/g, 'Ea').replace(/\\nuB/g, 'νB');
    for (let i = 0; i < 6; i++) s = s.replace(new RegExp('\\\\[dt]?frac' + br + br, 'g'), (_, a, b) => `${a.length > 2 ? '(' + a + ')' : a}/${b.length > 2 ? '(' + b + ')' : b}`).replace(new RegExp('\\\\sqrt' + br, 'g'), '√($1)').replace(new RegExp('\\\\(?:ch|unit|mathrm|text|mathbf|boldsymbol|overline|underbrace|mathit|operatorname|x?boxed)' + br, 'g'), ' $1').replace(new RegExp('_' + br, 'g'), '_$1').replace(new RegExp('\\^' + br, 'g'), (_, a) => a.replace(/\d/g, x => sup[x]).replace(/[+]/g, '⁺').replace(/[-−]/g, '⁻'));
    const M = { times: '×', cdot: '·', to: '→', rightarrow: '→', rightleftharpoons: '⇌', Delta: 'Δ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', nu: 'ν', rho: 'ρ', pi: 'π', Pi: 'Π', theta: 'θ', xi: 'ξ', varphi: 'φ', approx: '≈', le: '≤', ge: '≥', leq: '≤', geq: '≥', ne: '≠', pm: '±', circ: '°', sum: 'Σ', infty: '∞', propto: '∝', lg: 'lg', ln: 'ln', exp: 'exp', ominus: '°', quad: '　', qquad: '　', d: 'd', e: 'e', uparrow: '↑', downarrow: '↓' };
    return s.replace(/\\([A-Za-z]+)/g, (_, w) => M[w] || '').replace(/\\[,;:! ]/g, ' ').replace(/\\\\/g, '；').replace(/[{}\\&$]/g, '').replace(/\^([-+−\d])/g, (_, x) => sup[x] || (x === '+' ? '⁺' : '⁻')).replace(/_(\d)/g, (_, x) => sub[x]).replace(/_/g, '').replace(/\s+/g, ' ').trim();
  }
  function rough(u) { if (u._r) return; u._r = 1; const w = document.createTreeWalker(u, NodeFilter.SHOW_TEXT), T = []; for (let n; (n = w.nextNode());) if (n.textContent.includes('$')) T.push(n); T.forEach(n => { const f = document.createDocumentFragment(); n.textContent.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/).forEach(p => { if (/^\$/.test(p) && p.length > 2) { const s = el('span', /^\$\$/.test(p) ? 'rf dis' : 'rf'); s._s = p; s.textContent = flat(p.replace(/\$/g, '')); f.append(s); } else if (p) f.append(p); }); n.replaceWith(f); }); }
  function smooth(u) { if (!u._r) return; u._r = 0; $$('.rf', u).forEach(s => s.replaceWith(s._s)); u.normalize(); }
  function noTex(d) {
    d.units.forEach(rough); let n = $('.nt-x', d.doc); if (n) return; n = el('p', 'nt-x', '<span>公式先用平排文字代替，字都在。</span><button class="txt" type="button" disabled>正在取……</button>'); $('.hd', d.doc).after(n);
    const go = n._go = () => { const b = $('button', n), t = $('span', n); b.disabled = true; b.textContent = '正在取……'; App.katex().then(() => { if (!n.isConnected) return; n.remove(); d.units.forEach(smooth); d.left = true; d.pos.fill(0); firstScreen(d, d.near || 0); kick(); }, () => { b.disabled = false; t.textContent = '排公式的脚本没有取到，先用平排文字代替，字都在。'; b.textContent = '再取一次'; }); }; $('button', n).onclick = go; go();
  }
  addEventListener('online', () => { const n = D && $('.nt-x', D.doc); if (n && !$('button', n).disabled) n._go(); });

  /* ---------- 先猜后看 ---------- */
  function guesses(d) {
    if (d.gs) return; d.gs = 1; const todo = $$('.node', d.doc).filter(a => !$(':scope > .gs', a));
    todo.forEach(a => { const n = G.nodes[a.id] || { d: [] }, idea = $('.idea', a), g = el('div', 'gs'), dep = (n.d || []).filter(x => G.nodes[x]);
      g.innerHTML = `<p class="q">${/^(def|law|bor|emp|mod)$/.test(n.k) ? '它说的是什么，凭什么这么说？' : '它是怎么推出来的？'}</p><div class="hint" hidden></div><p class="row"><button class="box-b" type="button" data-a="open">想好了，翻开</button><button class="txt" type="button" data-a="hint">给点提示</button></p>`; g._h = [dep.length ? `<p>用得上的有 ${dep.length} 站</p><p>${App.chips(dep)}</p>` : '<p>前面没有要用的站，它就是起点。</p>', idea ? idea.innerHTML : ''].filter(Boolean); $('.nh', a).after(g); });
    App.data('why').then(W => todo.forEach(a => { const y = W[a.id], q = $('.gs .q', a); if (y && y.ask && q) { q.textContent = y.ask; if (y.ask.includes('$')) App.tex(q); } })).catch(() => { });
  }
  function hint(a) { const g = $('.gs', a), h = $('.hint', g), x = g._h.shift(); if (!x) return; h.hidden = false; const p = el('div', '', x); h.append(p); App.tex(p); $$('.rl', p).forEach(r => { r.textContent = '思路'; }); if (!g._h.length) $('[data-a="hint"]', g).hidden = true; }
  function setGuess(v) { v = v ? 1 : 0; LS.set('hx-chal', !!v); if (!!App.set.guess !== !!v || LS.get('hx-set', {}).guess == null) App.put('guess', v); }
  function syncGuess() {
    const v = !!App.set.guess; if (LS.get('hx-chal', false) !== v) LS.set('hx-chal', v); $$('[data-guess]').forEach(b => b.setAttribute('aria-checked', String(v)));
    [D, ...keep].forEach(d => { if (!d) return; const s = d === D && on ? here() : null; $$('.node[data-open]', d.doc).forEach(a => a.removeAttribute('data-open')); d.doc.classList.toggle('guess', v); if (v) guesses(d); if (s) settle(s); });
  }

  /* ---------- 考我一道 ---------- */
  async function quiz(a, btn) {
    const id = a.id, old = $('.qz', a); if (old) { if (!old.contains(btn)) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; } } else btn.setAttribute('aria-expanded', 'true');
    const box = old || el('div', 'qz panel'); if (!old) { shut(a, box); $('.ac', a).append(box); } if (box._busy) return; box._busy = 1; if (!old) box.innerHTML = '<p class="dim" role="status">正在抽题……</p>';
    let Q; try { [Q] = await Promise.all([App.quiz(G.nodes[id].s), App.katex().catch(() => 0)]); } catch (e) { box._busy = 0; box.innerHTML = '<p>题没有取下来，可能是网断了。</p><p class="row"><button class="box-b" type="button" data-a="again">再试一次</button></p>'; return; }
    box._busy = 0; const all = (Q || []).filter(q => q.n.includes(id)), mine = all.filter(q => q.n[0] === id), pool = (mine.length ? mine : all).filter((q, i, l) => l.length < 2 || q.id !== box._q); if (!pool.length) { box.innerHTML = '<p>这一站还没有配题。</p>'; return; }
    const rank = q => { const s = L.q(q.id); return !s ? 0 : !s.good ? 1 : 2 + s.last / 1e9; }, best = Math.min(...pool.map(rank)), q = pool.filter(x => rank(x) <= best + 1e-12)[0]; box._q = q.id;
    const ops = q.type === 'judge' ? ['对', '错'] : q.o; box.innerHTML = `<div class="qq">${q.q}</div><div class="${q.type === 'judge' ? 'ops two' : 'ops'}">${ops.map((o, i) => `<button type="button" data-o="${i}"><b>${q.type === 'judge' ? '' : 'ABCD'[i]}</b><span>${o}</span><i></i></button>`).join('')}</div><div class="qa" aria-live="polite"></div>`; box._c = q; box._n = all.length; App.tex(box); if (!old) reveal(box);
  }
  function answer(box, b) {
    const q = box._c; if (!q || box._done === q.id) return; box._done = q.id; const i = +b.dataset.o, J = q.type === 'judge', pick = J ? i === 0 : i, ok = pick === q.a, right = J ? (q.a ? 0 : 1) : q.a, trap = J ? !ok && q.trap : !ok && q.trap && q.trap[i], id = box.closest('.node').id;
    $$('.ops button', box).forEach((x, k) => { x.disabled = true; if (k === right) mark(x, 'check'); else if (k === i) mark(x, 'cross'); }); L.log(q.id, pick, ok);
    const A = $('.qa', box); A.innerHTML = `<p class="rs ${ok ? 'green' : 'red'}">${ok ? '对' : J ? '不对' : '不对，应该选 ' + 'ABCD'[right]}</p>${trap ? `<p class="tr">${trap}</p>` : ''}<p>${q.why}</p><p class="row">${box._n > 1 ? '<button class="box-b" type="button" data-a="again">再来一道</button>' : ''}<a class="txt" href="#quiz-n-${id}">这一站的 ${box._n} 道题</a><button class="txt" type="button" data-a="teach" hidden>讲一遍给 Claude 听</button></p>`; App.tex(A); App.ai().then(f => { const t = $('[data-a="teach"]', A); if (f && t) t.hidden = false; });
  }
  const mark = (x, ic) => { x.classList.add(ic === 'check' ? 'yes' : 'no'); const c = el('canvas'); c.dataset.icon = ic; $('i', x).append(c); Ink.icon(c); };
  const reveal = x => { const r = x.getBoundingClientRect(), lim = innerHeight - 74; if (r.bottom > lim) scrollBy({ top: Math.min(r.bottom - lim, r.top - 120), behavior: Ink.still ? 'auto' : 'smooth' }); };
  const shut = (a, but) => { $$('.panel', a).forEach(p => { if (p !== but) p.remove(); }); $$('.as [aria-expanded="true"]', a).forEach(b => { if (!(but && but.classList.contains('qz') && b.dataset.a === 'quiz') && !(but && but.classList.contains('ln') && b.dataset.a === 'links')) b.setAttribute('aria-expanded', 'false'); }); };

  /* ---------- 前后站 ---------- */
  function links(a, btn) {
    const old = $('.ln', a); if (old) { old.remove(); btn.setAttribute('aria-expanded', 'false'); return; } const id = a.id, n = G.nodes[id], b = el('div', 'ln panel'), rev = G.rev[id] || []; if (!n) return; shut(a, b); btn.setAttribute('aria-expanded', 'true');
    const line = (t, ids) => ids && ids.length ? `<p class="lk"><b class="rl">${t}</b>${ids.filter(x => G.nodes[x]).map(x => `<a href="#${x}" data-ref="${x}">${tf(G.nodes[x].t)}</a>`).join('、')}</p>` : '';
    a._role.forEach(r => { const c = r.cloneNode(true); while (c.firstChild) b.append(c.firstChild); }); $$('.rl', b).forEach(x => x.remove());
    b.insertAdjacentHTML('beforeend', (line('推导用到', n.d) || '<p class="lk"><b class="rl">推导用到</b>没有，它是起点</p>') + line('旁证和例子里用到', n.ad) + (line('后面谁用它', rev) || '<p class="lk"><b class="rl">后面谁用它</b>暂时没有</p>') + `<p class="row"><a class="txt" href="#map">看全书依赖图</a></p>`);
    $$('a[href^="#"]', b).forEach(x => { const t = x.getAttribute('href').slice(1); if (G.nodes[t]) x.dataset.ref = t; }); $('.ac', a).append(b); App.tex(b); reveal(b);
  }

  /* ---------- 讲一遍给 Claude 听：它手里有推导，只挑错，不替他讲 ---------- */
  const plain = e => { return App.unTex(e.cloneNode(true)).textContent.replace(/\s+/g, ' ').trim(); };
  function brief(a) {
    const id = a.id, n = G.nodes[id], P = c => { const x = $('.nb > .' + c, a); return x ? plain(x).replace(/^推导\s*(收起|展开)?/, '').slice(0, 4000) : ''; }, names = l => l.map(x => G.nodes[x].t).join('；') || '无', seen = new Set([id]), q = [id], rev = [];
    while (q.length && rev.length < 14) (G.rev[q.shift()] || []).forEach(x => { if (!seen.has(x)) { seen.add(x); q.push(x); rev.push(x); } });
    return `你是大一《无机及分析化学》的助教。学生要合上书，用自己的话讲清下面这一站：推出来的，讲它为什么成立；定义和约定，讲为什么这样定；实验定律、经验规则和模型，讲凭什么认它、管到哪里为止。你手里有标准推导，学生看不到。
照这几条做。
1. 第一行只写【讲清了】【差一点】【没讲清】三者之一。判断要严，他讲对了就得认。
2. 接着指出最要紧的一处问题：漏了哪一步，哪个条件没用上，或者用了“禁用站”（它们要靠这一站才推得出来，用了就是循环论证）。讲对的部分一句带过。
3. 不要把完整推导讲出来，最多给一条提示。
4. 最后追问一个问题，往深处走一步。
5. 他说不会、或者让你先问：不评分，直接问一个最小的引导问题。
6. 后面他回答追问时，先判对错再往下问；真讲明白了就写【讲清了】并停下。
用纯文本，不用标题、列表和加粗；公式写成 $...$ 里的 LaTeX；全文不超过 200 个汉字。口气平实，像坐在旁边的助教。

【这一站】${fnum(n)} ${n.t}
【结论】${P('stmt').slice(0, 1500)}
【推导用到的站】${names((n.d || []).filter(x => G.nodes[x]))}
【禁用站】${names(rev)}
【思路】${P('idea').slice(0, 900) || '无'}
【标准推导】${P('proof') || P('basis') || '这一站没有推导，是定义或约定'}

【学生说】`;
  }
  function teach(a) {
    const n = G.nodes[a.id], msgs = []; let busy = null, dead = false;
    const s = App.sheet({ title: n.t, cls: 'teach', body: '<p>合上书，用自己的话讲：它为什么成立，用到前面哪几站。Claude 只挑错，不替你讲。</p><div class="log" aria-live="polite"></div><textarea class="field" rows="4" aria-label="用自己的话讲" placeholder="两三句也行"></textarea><p class="row"><button class="stamp" type="button" data-t="go">讲完了</button><button class="txt" type="button" data-t="ask">不会讲，先问我</button></p><p class="dim">用的是你自己账号的额度。它也会判错，拿不准就对照推导。</p>', onclose() { dead = true; if (busy) busy.abort(); } });
    const ta = $('textarea', s.body), log = $('.log', s.body), kp = App.keep(ta, 'teach-' + a.id), say = (c, t) => { const p = el('p', c); p.textContent = t; log.append(p); return p; };
    const send = async t => {
      if (busy) return; const f = await App.ai(); if (!f) { say('er', '这里连不上 Claude。在 claude.ai 里打开这本书才能用。'); return; }
      say('me', t); msgs.push({ role: 'user', content: msgs.length ? t : brief(a) + t }); const out = say('cl', '在听……'), c = busy = new AbortController(); $$('[data-t]', s.body).forEach(b => { b.disabled = true; }); out.scrollIntoView({ block: 'nearest' });
      const tm = setTimeout(() => c.abort(), 180000);
      try {
        const r = await f(msgs, { cache: false, signal: c.signal, onText: u => { if (!dead && u && u.text) out.textContent = u.text; } }), v = (r && r.text || '').trim(); if (dead) return; if (!v) throw 0;
        msgs.push({ role: 'assistant', content: v }); const m = /^【(讲清了|差一点|没讲清)】/.exec(v); out.innerHTML = esc(v).replace(/\n+/g, '<br>'); if (m) out.classList.add(m[1] === '讲清了' ? 'ok' : 'no'); App.tex(out);
      } catch (e) { if (dead) return; msgs.pop(); out.className = 'er'; const k = e && e.code; out.textContent = k === 'not_granted' ? '你没有允许这本书使用 Claude，所以没法批。' : k === 'rate_limited' ? '问得太密了，过几分钟再试。' : '这次没有连上。你写的还在，过一会儿再交一次。'; if (!ta.value && t[0] !== '（') { ta.value = t; ta.dispatchEvent(new Event('input')); } }
      clearTimeout(tm); busy = null; $$('[data-t]', s.body).forEach(b => { b.disabled = false; });
    };
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'ask') return send('（我还不会讲，先问我一个引导问题。）'); const v = ta.value.trim().slice(0, 2000); if (!v) return ta.focus(); kp.clear(); send(v); });
  }

  /* ---------- 页内目录 ---------- */
  const itemsOf = d => $$('h2,h3.nt,h3', d.doc).filter(h => !h.closest('.hd,.callout,.example,.nb')).map(h => { const a = h.closest('.node'); return { id: a ? a.id : h.id, st: !!a, h }; }).filter((x, i, l) => x.id && l.findIndex(y => y.id === x.id) === i);
  function tocHtml(d) {
    if (!d.toc) d.toc = itemsOf(d).map(x => { let t; if (x.st) t = tf(titleAt(x.id) || x.h.textContent); else { const c = x.h.cloneNode(true); $$('.katex-mathml', c).forEach(m => m.remove()); $$('[id]', c).forEach(m => m.removeAttribute('id')); t = $('.katex', c) ? c.innerHTML : esc(c.textContent.includes('$') ? flat(c.textContent) : c.textContent); } return [x.id, x.st, t]; });
    return d.toc.map(([id, st, t]) => `<a href="#${esc(id)}" class="${st ? 's' : 'h'}${st && App.done.has(id) ? ' ok' : ''}" data-to="${esc(id)}"${d.cur === id ? ' aria-current="true"' : ''}><i></i><span>${t}</span></a>`).join('');
  }
  function openToc() {
    const d = D; if (!d) return; const s = App.sheet({ title: (G.sec[d.id].line ? G.sec[d.id].num + ' ' : '') + short(G.sec[d.id]), cls: 'bktoc', body: `<nav class="tocl" aria-label="这一节的标题和站">${tocHtml(d)}</nav><p class="opt"><button class="sw" type="button" role="switch" data-guess aria-checked="${!!App.set.guess}">先猜后看</button><a class="txt" href="#book">全书目录</a></p>` });
    const c = $('[aria-current]', s.body); if (c) s.body.scrollTop = Math.max(0, c.offsetTop - 160);
  }
  /* 对着课本看：这一节在课本哪几页，课本的小标题落在这里哪几站，这几页印了什么二维码 */
  async function bookSheet(id) {
    const s = G.sec[id], sh = App.sheet({ title: '对着课本看', cls: 'bkp', body: '<p class="dim">正在翻课本的目录……</p>' }); let B; try { B = await App.data('book'); } catch (e) { sh.body.innerHTML = '<p>这份对照没有取下来，可能是网断了。关上再点一次。</p>'; return; }
    const sub = (B.sub || {})[s.num] || [], qr = B.qr.filter(q => q[1] === s.num), a = LS.get('hx-asks', []), was = (Array.isArray(a) ? a : []).filter(x => x && x.book === id && x.st === 'done' && x.t > 0 && Array.isArray(x.turns) && x.turns.length).slice(0, 3), at = {}; Object.keys(B.sub || {}).forEach(k => B.sub[k].forEach(x => x[1].forEach(n => { if (!at[n] || k === s.num) at[n] = k; }))); const rest = sub.some(x => x[1].length) ? s.nodes.filter(n => !at[n]) : [], away = [...new Set(s.nodes.map(n => at[n]).filter(k => k && k !== s.num))].sort((x, y) => x - y), ref = n => G.nodes[n] ? `<a href="#${n}">${tf(G.nodes[n].t)}</a>` : '', refs = l => l.map(ref).filter(Boolean).join('');
    const say = s.toc ? '这一章的正文出版社没有公开，这里没对过原文，数据用的是手册值，末位可能和课本不同。下面的小标题取自 2017 年第二版的目录，和你手里这一版可能有出入；页码和二维码清单取自你手里这一版。' : '这一节照课本原文一页一页对过：定义、公式、例题和数据。课本印错的地方，正文里写明了。';
    sh.body.innerHTML = `<p class="pp"><b>${App.pages(s.p)}</b><span>${esc(s.num)} ${esc(short(s))}</span></p><p class="dim">${say}</p>
      ${was.length ? `<p class="was">${was.map(x => { const d = new Date(x.t); return `<a class="txt" href="#ask-${esc(x.id)}">${d.getMonth() + 1}月${d.getDate()}日拍书来对，看结果</a>`; }).join('')}</p>` : ''}
      ${/^9\.[34]$/.test(s.num) ? '<p class="dim">目录把 9.3、9.4 和阅读材料都排在 275 页，纸上多半只有标题和二维码，正文在扫码打开的 PDF 里。可以拿 PDF 的截图来对。</p>' : ''}<p class="row"><button class="${s.toc && !was.length ? 'stamp' : 'box-b'}" type="button" data-shoot>${was.length ? '再拍几页来对' : '拍这几页来对'}</button></p>
      ${sub.length ? `<h3>课本的小标题在这里是哪几站</h3>${sub.map(([t, n]) => `<div class="sb"><b>${esc(t)}</b>${n.length ? refs(n) : '<span class="dim">这里没有单独成站</span>'}</div>`).join('')}${away.map(k => `<div class="sb"><b class="dim">照目录，课本放在 ${k}</b>${refs(s.nodes.filter(n => at[n] === k))}</div>`).join('')}${rest.length ? `<div class="sb"><b class="dim">课本目录上没有单列的</b>${refs(rest)}</div>` : ''}` : ''}
      ${qr.length ? `<h3>和这一节有关的二维码</h3><ul>${qr.map(q => `<li><span>${esc(q[0] > 0 ? q[0] + ' ' : q[0])}页</span>${esc(q[2])}${q[3] ? `<small>${esc(q[3])}</small>` : ''}</li>`).join('')}</ul><p class="dim">用微信扫书上印的那个码。</p>` : ''}`;
    App.tex(sh.body); $('[data-shoot]', sh.body).onclick = () => { sh.close(); App.ask({ book: id }); };
  }
  function rails() {
    if (!D || !wide() || page.hidden) return; const s = G.sec[D.id], c = App.CH[s.line];
    side.innerHTML = `<a class="up" href="#book">全书目录</a><b>${esc(s.line ? c.full : '地基')}</b>${c.secs.map(x => `<a href="#${x.id}"${x.id === D.id ? ' aria-current="page"' : ''}><span>${esc(x.line ? x.num : '')}</span>${esc(short(x))}<small>${L.sec(x.id).read}/${x.nodes.length}</small></a>`).join('')}<button class="sw" type="button" role="switch" data-guess aria-checked="${!!App.set.guess}">先猜后看</button>`;
    const y = rail.scrollTop; rail.innerHTML = tocHtml(D); rail.scrollTop = y;
  }
  function progress() {
    if (!D) return; const s = G.sec[D.id], k = L.sec(D.id).read, p = $('.hd .pr', D.doc); if (p) p.textContent = `${s.nodes.length} 站，${k === s.nodes.length ? '都读完了' : k ? '读完 ' + k + ' 站' : '还没开始'}`;
    $$('.ac .ok', D.doc).forEach(b => b.setAttribute('aria-pressed', String(App.done.has(b.closest('.node').id)))); rails();
  }

  /* ---------- 读到哪 ---------- */
  function here() {                                                       // 屏幕上沿现在是哪一段
    if (!D || page.hidden || root.hidden) return null; const r = D.doc.getBoundingClientRect(), x = Math.min(r.right - 24, r.left + Math.min(60, r.width / 3));
    for (const y of [66, 90, 124, 170, 230, 310, 400]) { let e = document.elementFromPoint(x, y); if (!e || !D.doc.contains(e)) continue; let m = e; while (m && m !== D.doc && m._m == null) m = m.parentElement; if (m && m !== D.doc) { m = D.marks[m._m] || m; return [m._m, Math.round(m.getBoundingClientRect().top), idAt(m)]; } const b = e.closest('.node'); if (b) { const Q = $$('p,li,tr', b).filter(q => q._m != null && q.offsetParent), k = Q.find(q => q.getBoundingClientRect().bottom > 66) || Q[Q.length - 1]; return [k ? k._m : 0, k ? Math.round(k.getBoundingClientRect().top) : 0, b.id]; } if (e.closest('.hd')) return [0, Math.round(D.marks[0].getBoundingClientRect().top), '']; if (e.closest('.tl')) return [D.marks.length - 1, Math.round(D.marks[D.marks.length - 1].getBoundingClientRect().top), idAt(D.marks[D.marks.length - 1])]; }
    return null;
  }
  function idAt(m) { const a = m.closest('.node'); if (a) return a.id; let b = m; while (b && b._b == null) b = b.parentElement; for (; b; b = b.previousElementSibling) { if (b.classList.contains('node')) return b.id; if (/^H[23]$/.test(b.tagName) && b.id) return b.id; const h = $('h2,h3', b); if (h && h.id) return h.id; } return ''; }
  let mine = null; const unToast = () => { if (mine === null) return; mine = null; const t = $('.toast'); if (t) t.classList.remove('on'); };
  let tk = 0, sv = 0, lastPos = null, lastY = 0, hold = null, fresh0 = null;
  function onScroll() {
    if (!on || !D || page.hidden) return; const y = scrollY, dy = y - lastY;
    if (y < 60 || dy < -5) bar.classList.remove('up'); else if (dy > 5 && !hold && y > 120) bar.classList.add('up'); lastY = y; if (!tk) tk = setTimeout(track, 160);
  }
  /* 转屏：正文重新折行、表格换摆法，浏览器守不住位置。平时记着眼前是哪一段（在表里就算整张表）、读到它的几成，转完按回去 */
  let eye = null, turn = null; addEventListener('resize', () => { if (innerWidth === VW) turn = null; else if (on && D && !page.hidden && !turn) turn = eye; });
  function regain() {
    const e = turn; turn = null; if (!e || !D || !D.doc.contains(e[0])) return; const t = e[0]; [t, ...$$('.katex-display,.tbl', t)].forEach(x => { if (D.fits.has(x)) D.fit(x); });
    const r = t.getBoundingClientRect(), off = Math.round(e[1] > 0 ? 66 - e[1] * r.height : Math.min(e[2], VH * .4)); scrollBy(0, r.top - off); lastY = scrollY; pin(t, off);
  }
  function track() {
    tk = 0; if (!on || !D || page.hidden) return; const p = here(); if (!p) return; lastPos = p; { const m = D.marks[p[0]], t = m.closest('.tbl') || m, r = t.getBoundingClientRect(); eye = scrollY > 60 && r.height ? [t, (66 - r.top) / r.height, r.top] : null; } let b = D.marks[p[0]]; while (b && b._b == null) b = b.parentElement; if (b) D.near = b._b; kick();
    if (p[2] !== D.cur) { D.cur = p[2]; const s = G.sec[D.id], t = titleAt(p[2]); $('h1', bar).innerHTML = scrollY > 200 && t ? tf(t) : chName(s); $$('a[aria-current]', rail).forEach(a => a.removeAttribute('aria-current')); const c = p[2] && $$('a', rail).find(a => a.dataset.to === p[2]); if (c) { c.setAttribute('aria-current', 'true'); if (c.offsetTop < rail.scrollTop + 20 || c.offsetTop > rail.scrollTop + rail.clientHeight - 60) rail.scrollTop = c.offsetTop - rail.clientHeight / 3; } }
    // 从头打开一节时，旧的位置先留着，往下读过一屏再改写
    if (fresh0 === D.id) { if (scrollY < innerHeight) return; fresh0 = null; }
    R.s[D.id] = [p[0], p[1], Math.round(p[0] / Math.max(1, D.marks.length - 1) * 100), now(), p[2]]; R.last = D.id; R.h = hash; if (!sv) sv = setTimeout(save, 700);
  }
  const note = () => { leaving = [here() || lastPos, performance.now()]; }, away = () => leaving && leaving[0] && performance.now() - leaving[1] < 2500 ? leaving[0] : lastPos;
  function save() { clearTimeout(sv); sv = 0; if (R.last) LS.set('hx-read', R); }
  addEventListener('pagehide', () => { if (on) { track(); save(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden && on) { track(); save(); } });

  /* ---------- 落点。刚跳过去的一会儿里，上面的块还在排版、长高，把目标按在原处，手指一碰就松开 ---------- */
  function pin(t, off) { const h = hold = { t, off, till: performance.now() + 1400 }; const go = () => { if (hold !== h) return; if (!on || !h.t.isConnected || performance.now() > h.till) { hold = null; track(); return; } const d = h.t.getBoundingClientRect().top - off; if (Math.abs(d) > 1.5) scrollBy(0, d); requestAnimationFrame(go); }; requestAnimationFrame(go); }
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => { hold = null; }, { passive: true, capture: true }));
  const blockOf = t => { while (t && t._b == null) t = t.parentElement; return t ? t._b : 0; };
  function jump(id) {
    const t = id && document.getElementById(id); if (!t || !D.doc.contains(t)) { top(); return; } openUp(t); const i = blockOf(t), off = 58;
    firstScreen(D, i, t); scrollBy(0, t.getBoundingClientRect().top - off); bar.classList.remove('up'); lastY = scrollY; pin(t, off); if (id !== D.id) flash(t.classList.contains('node') ? $('.nt', t) : t);
  }
  function openUp(t) { const n = t.closest('.node'); if (n && n !== t && D.doc.classList.contains('guess')) n.dataset.open = '1'; const a = t.closest('.ex-a'); if (a && a.hidden) uncover(a.closest('.example'), true, true); const p = t.closest('.proof.shut'); if (p) fold(p, false); }
  // 要落在表里：先把整张表排好、摆好，免得刚对准它就换了摆法
  function laid(m) { const t = m.closest('.tbl'); if (t && t.clientWidth && !D.fits.has(t)) { $$('td,th', t).forEach(c => { if (c._u != null) typeset(D, c); }); if (!t._n) D.fit(t); } return D.marks[m._m] || m; }
  function settle(p) { let m = D.marks[Math.min(p[0], D.marks.length - 1)]; if (!m) return top(); firstScreen(D, blockOf(m), m); m = laid(m); let v = m; if (!m.getClientRects().length) v = m.closest('.node,.example') || m; let off = v === m ? p[1] : 58; scrollBy(0, v.getBoundingClientRect().top - off); lastY = scrollY; if (scrollY > 0) pin(v, off); }
  function top() { hold = null; firstScreen(D, 0); scrollTo(0, 0); lastY = 0; }
  function flash(t) { if (Ink.still) return; t.classList.remove('hit'); void t.offsetWidth; t.classList.add('hit'); setTimeout(() => t.classList.remove('hit'), 1700); }
  /* 别的屏（搜索、问答）要翻到某一句：App.bookAt('law-dalton', '总压等于各组分分压之和') */
  App.bookAt = (h, text) => { want = { h: String(h).replace(/^#/, ''), text: String(text || '') }; App.go(want.h); };
  const bq = s => s.replace(/[\s，。；：、！？“”‘’（）()「」『』【】《》–—,.;:]/g, ''), fq = s => bq(s).replace(/\$+/g, '$'), sq = s => bq(s.replace(/\$\$[^$]*\$\$|\$[^$]*\$/g, ''));   // 空白和标点不算；fq 留着公式的源码，sq 把公式去掉
  function seek(text, id) {
    const K = [fq(text).slice(0, 60), sq(text).slice(0, 60)], F = text.includes('$') ? 0 : 1, home = id && document.getElementById(id); if (K[0].length < 2) return false;      // 带公式的先连源码比：整行都是公式的，去掉公式就什么也不剩了
    const txt = m => { let s = ''; const go = n => { for (let c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) s += c.data; else if (c.nodeType === 1) { const a = c.dataset.tex || (c.classList.contains('katex') ? ($('annotation', c) || c).textContent : ''); if (a) { const o = $('.m-open', c); s += (o ? o.textContent : '') + '$' + a + '$'; } else go(c); /* 粘在公式前面的字（“CFSE ”“②”）装在公式里，也要算上 */ } } }; go(m); return [fq(s), sq(s)]; };
    // 换过摆法的表：眼前的每一行要找，原来的行也要找（那句话可能是横着拿手机时选的）
    const list = () => { const L = D.marks.map(m => [m, m]); $$('.tbl', D.doc).forEach(t => { if (!t._t0) return; $$('tr,.tc', t).forEach(r => L.push([r, r])); Array.from(t._t0.rows).forEach(r => L.push([r, t.classList.contains('tp') ? t : D.marks[r._m]])); }); return L.filter(([m]) => m.tagName !== 'TR' || !$('p', m)).map(([m, v]) => [txt(m), v]); }, find = (L, i, n) => { const k = K[i].slice(0, n), M = K[i].length >= (n < 60 ? n : F ? 2 : 4) ? L.filter(x => x[0][i].includes(k)) : [], H = M.filter(x => home && home.contains(x[1])), A = H.length ? H : M; return (A.find(x => x[0][i] === k && !x[1].matches('.tbl')) || A[0] || [])[1]; };
    let best = find(list(), F, 60); if (!best || best.closest('.tbl') || (home && !home.contains(best))) {
      // 命中在表里就只摆那一张，不然摆这一站的，再没有才摆整节的：一节十几张表全摆一遍，慢手机要卡一秒多
      const again = T => { T.forEach(laid); const L = list(); let b = null; [[F, 60], [1, 60], [F, 24], [1, 24], [1, 12], [1, 6]].forEach(([i, n]) => { b = b || find(L, i, n); }); return b; }, t = best && (!home || home.contains(best)) && best.closest('.tbl'), all = $$('.tbl', D.doc); best = again(t ? [t] : home ? $$('.tbl', home) : all) || again(all);
    } if (!best) { const r = text.split(' ； '); return r.length > 1 && seek(r[0], id); }      // 一次选了好几行表格，头一行又很短：连着下一行对不上，单拿头一行再找
    openUp(best); firstScreen(D, blockOf(best), best); const off = Math.round(innerHeight * .24); scrollBy(0, best.getBoundingClientRect().top - off); pin(best, off); flash(best); return true;
  }

  /* ---------- 选中一段，问一句 ---------- */
  let sel = null, st = 0, tip = +LS.get('hx-ask-tip', 0) || 0, tipped = false; const droid = /Android/i.test(navigator.userAgent);
  function readSel() {
    st = 0; const s = getSelection(); if (!on || page.hidden || !s || s.isCollapsed || !s.rangeCount) return hidePill(); const r = s.getRangeAt(0), a = r.commonAncestorContainer, e = a.nodeType === 1 ? a : a.parentElement; if (!e || !D || !D.doc.contains(e) || e.closest('textarea,input,.w-body')) return hidePill();
    const q = r.cloneRange(), k = n => { const x = n.nodeType === 1 ? n : n.parentElement; return x.closest('.katex-display') || x.closest('.katex'); }, k0 = k(q.startContainer), k1 = k(q.endContainer); if (k0) q.setStartBefore(k0); if (k1) q.setEndAfter(k1);
    const w = el('div'); w.append(q.cloneContents()); $$('button,.ac', w).forEach(x => x.remove()); App.unTex(w); $$('p,li,tr,div', w).forEach(x => x.append(' ')); const text = w.textContent.replace(/\s+/g, ' ').trim(); if (text.replace(/\s/g, '').length < 2) return hidePill();
    const n = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest('.node'); sel = { text: '', quote: text.slice(0, 1500), about: n ? n.id : D.id }; const touch = matchMedia('(pointer: coarse)').matches; pill.hidden = false; pill.classList.toggle('dock', touch);
    if (touch) { pill.style.left = pill.style.top = ''; if (droid && tip < 4 && !tipped) { tipped = true; LS.set('hx-ask-tip', ++tip); } $('small', pill).hidden = !(droid && tip <= 4 && tipped); }
    else { $('small', pill).hidden = true; const b = r.getClientRects(), l = b.length ? b[b.length - 1] : r.getBoundingClientRect(), W = pill.offsetWidth, H = pill.offsetHeight; let t = l.bottom + 8; if (t + H > innerHeight - 74) t = Math.max(8, r.getBoundingClientRect().top - H - 8); pill.style.top = t + 'px'; pill.style.left = Math.min(Math.max(8, l.right - W / 2), innerWidth - W - 8) + 'px'; }
  }
  function hidePill() { sel = null; if (pill) pill.hidden = true; }
  document.addEventListener('selectionchange', () => { if (!on) return; clearTimeout(st); st = setTimeout(readSel, 220); });

  /* ---------- 鼠标停在站名上：小窗看一眼。手指点：弹层看一眼 ---------- */
  let tipEl = null, tipT = 0, lastPtr = 'mouse'; addEventListener('pointerdown', e => { lastPtr = e.pointerType || 'mouse'; }, { passive: true, capture: true });
  function hover(a) {
    const id = a.dataset.ref, n = G.nodes[id]; if (!n) return; App.data('st').then(S => { if (!a.isConnected || !a.matches(':hover') || !on) return; unhover(); const p = tipEl = el('div', 'pop', `<p class="kd">${esc(fnum(n))}，${esc(App.title(n.s))}</p><b class="nt">${tf(n.t)}</b><div>${S[id] || esc(n.note || '')}</div>`); p.onmouseenter = () => clearTimeout(tipT); p.onmouseleave = () => { tipT = setTimeout(unhover, 200); }; root.append(p); App.texNow(p);
      const r = a.getBoundingClientRect(), h = p.offsetHeight, w = p.offsetWidth; let t = r.bottom + 8; if (t + h > innerHeight - 70) t = Math.max(8, r.top - h - 8); p.style.top = t + 'px'; p.style.left = Math.min(Math.max(8, r.left), innerWidth - w - 8) + 'px'; }).catch(() => { });
  }
  function unhover() { if (tipEl) { tipEl.remove(); tipEl = null; } }

  /* ================= 屏 ================= */
  // 正文里的图标各段露面时才画（Ink.icons）；换过深浅色的那一节，回来时整节重画一遍
  function reink() { if (!D || D.inked === Ink.dark) return; D.inked = Ink.dark; $$('canvas[data-icon]', D.doc).forEach(c => { if (c.offsetWidth) Ink.icon(c); }); }
  async function openSec(id, target, o) {
    const s = G.sec[id], my = ++serial, back = o.back && spot[o.hash], again = D && D.id === id && D.phi === App.set.phi;
    catw.hidden = true; page.hidden = false; $('h1', bar).textContent = chName(s); bar.classList.remove('up'); document.title = `${s.line ? s.num + ' ' : ''}${s.title}`;
    if (!again) {
      let d = null; const k = keep.findIndex(x => x.id === id); if (k >= 0) { d = keep.splice(k, 1)[0]; if (d.phi !== App.set.phi || d.dark !== Ink.dark) { d.io.disconnect(); d.ovf.disconnect(); d = null; } }
      stash();
      if (!d) {
        const w = setTimeout(() => { if (my === serial) host.innerHTML = `<p class="wait" role="status">正在翻到${esc(s.line ? ' ' + s.num + ' ' : '')}${esc(short(s))}……</p>`; }, 90); let C;
        try { C = await App.sec(id); if (!C) throw new Error('空'); } catch (e) { clearTimeout(w); if (my !== serial) return; fail(s, o); return; } clearTimeout(w); if (my !== serial) return; d = build(id, C);
      }
      D = d; host.replaceChildren(d.doc); if (d.plots) { d.plots.forEach(p => { if (!Plot._all.includes(p)) Plot._all.push(p); }); d.plots = null; } if (!window.renderMathInElement) noTex(d); requestAnimationFrame(() => setTimeout(() => { if (D === d) drawBottle(); }));
    }
    D.cur = null; refit(); progress(); lastPos = null; const rec = R.s[id]; fresh0 = o.again && fresh0 === id ? id : null;
    if (want && want.h === o.hash) { const q = want.text; want = null; jump(target); seek(q, target); }
    else if (back) settle(back);
    else if (viaTab && performance.now() - viaTab < 4000 && spot[o.hash]) settle(spot[o.hash]);
    else if (rec && (resume === id || (o.from == null && R.h === o.hash && !o.again))) settle(rec);
    else if (target) jump(target);
    else { top(); if (rec && rec[2] > 4 && rec[2] < 96 && !o.again) { fresh0 = id; const t = titleAt(rec[4]); setTimeout(() => { if (my === serial && on && scrollY < 400) mine = 1, App.toast(t ? `上次停在“${(x => x.length > 11 ? x.slice(0, 10) + '…' : x)(App.plain(subs(t)))}”` : `上次读到 ${rec[2]}%`, '翻过去', () => { if (my === serial) { fresh0 = null; settle(rec); } }); }, 350); } }
    resume = null; viaTab = 0; Ink.icons(root); reink(); kick(); setTimeout(() => { if (my === serial && on) { track(); if (fresh0 !== id) { R.last = id; R.h = hash; save(); } else { R.last = id; R.h = hash; } } }, 60);
  }
  function stash() { if (!D) return; D.dark = Ink.dark; if (window.Plot) D.plots = Plot._all.filter(p => D.doc.contains(p.el)); D.doc.remove(); $$('.hit', D.doc).forEach(x => x.classList.remove('hit')); keep.unshift(D); while (keep.length > 2) { const x = keep.pop(); x.io.disconnect(); x.ovf.disconnect(); } D = null; if (window.Plot) Plot.prune(); }
  function fail(s, o) { D = null; const t = tail(s); host.innerHTML = `<div class="miss"><h2>${esc(s.line ? s.num + ' ' : '')}${esc(s.title)}</h2><p>这一节没有取下来，可能是网断了。这次打开以后看过的节还能翻，刷题记录也都在。</p><p class="row"><button class="stamp" type="button">再试一次</button></p></div>`; $('.stamp', t)?.closest('p').remove(); host.firstChild.append(t); $('button', host).onclick = () => { host.innerHTML = ''; openSec(s.id, where(o.hash)[1], o); }; }

  App.screen('book', {
    mount(r) {
      root = r; if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', e => { if (!e.fontfaces || e.fontfaces.some(f => /KaTeX/.test(f.family))) { gen++; if (on) refit(); } });
      if (document.fonts && document.fonts.load) ['16px KaTeX_Main', 'italic 16px KaTeX_Math', '16px KaTeX_Size2'].forEach(f => document.fonts.load(f).catch(() => { }));   // 公式的字先要着，别等排完了才去取
      if (LS.get('hx-set', {}).guess == null && LS.get('hx-chal', false)) App.put('guess', 1); try { history.scrollRestoration = 'manual'; } catch (e) { }
      cat = el('div', 'cat'); page = el('div', 'page'); const cb = App.bar({ title: '书', right: ['<a class="txt" href="#map">依赖图</a>', '<a class="txt" href="#sheet">公式</a>', App.ib('find', '搜索', 'data-go="search"')] }); catw = el('div', 'catw'); catw.append(cb, cat); r.append(catw, page);
      bar = App.bar({ title: '书', back: 1, right: [App.ib('find', '搜索', 'data-go="search"'), App.ib('menu', '这一节的目录', 'data-toc')] }); const bb = $('[data-back]', bar); bb.removeAttribute('data-back'); bb.onclick = () => App.canBack() ? App.back() : App.go('book'); page.append(bar);
      const body = el('div', 'cols'); side = el('nav', 'side'); side.setAttribute('aria-label', '这一章的节'); host = el('div', 'host'); rail = el('nav', 'rail tocl'); rail.setAttribute('aria-label', '这一节的标题和站'); body.append(side, host, rail); page.append(body); page.hidden = true;
      pill = el('button', 'pill', '<span>问一句</span><small hidden>点这里问，答完还能回到原处。系统菜单里的 Ask Claude 会跳出这本书</small>'); pill.type = 'button'; pill.hidden = true; r.append(pill); pill.addEventListener('pointerdown', e => e.preventDefault()); pill.addEventListener('click', () => { const s = sel; if (!s) return; note(); hidePill(); try { getSelection().removeAllRanges(); } catch (e) { } App.ask(s); });
      addEventListener('scroll', onScroll, { passive: true });
      document.addEventListener('click', e => { if (!e.target.closest) return; if (e.target.closest('.tabs a')) viaTab = performance.now(); if (!on) return; const a = e.target.closest('a[href^="#"],.tabs a,[data-go]'); if (!a) return; note();
        if (a.closest('#s-book,.bktoc') && a.getAttribute('href') === '#' + hash) { e.preventDefault(); App.closeAll(); App.go(hash); } }, true);
      document.addEventListener('click', e => { const g = e.target.closest && e.target.closest('[data-guess]'); if (g) setGuess(!App.set.guess); });
      r.addEventListener('click', click); r.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA/.test(e.target.tagName)) { e.preventDefault(); App.go('search'); } });
      r.addEventListener('mouseover', e => { if (lastPtr === 'touch') return; const a = e.target.closest('[data-ref]'); if (!a || a._h) return; clearTimeout(tipT); tipT = setTimeout(() => hover(a), 280); }); r.addEventListener('mouseout', e => { if (e.target.closest('[data-ref]')) { clearTimeout(tipT); tipT = setTimeout(unhover, 260); } });
      addEventListener('set', e => { const k = e.detail && e.detail.k; if (k === 'guess') syncGuess(); if (k === 'phi' && on && D) { const p = here() || lastPos, id = D.id; stash(); keep.length = 0; openSec(id, null, { hash, back: 1 }).then(() => p && settle(p)); } });
      addEventListener('restore', () => { clearTimeout(sv); sv = 0; recall(); for (const k in spot) delete spot[k]; openCh.clear(); first = true; lastPos = null; hash = null; if (App.set.guess) LS.set('hx-chal', true); });   // 换成备份里的进度，别拿手里的旧位置盖回去
      addEventListener('learn', () => { if (on && D && !page.hidden) progress(); });
      if (App.set.guess) LS.set('hx-chal', true);
    },
    enter(arg, o) {
      on = true; view(); const prev = hash; if (prev && prev !== o.hash && prev !== 'book' && away() && o.from === 'book') spot[prev] = away(); leaving = null; hash = o.hash; unhover(); hidePill(); unToast(); hold = null;
      const [id, t] = where(arg); if (arg && !id) { App.toast('书里没有这一页，先看目录'); }
      if (!id) { serial++; clearTimeout(tk); tk = 0; page.hidden = true; catw.hidden = false; document.title = name0; viaTab = 0; resume = null; renderCat(); return; }
      return openSec(id, t, o).then(() => true);
    },
    leave() { if (hash && hash !== 'book' && away()) spot[hash] = away(); leaving = null; on = false; document.title = name0; hold = null; clearTimeout(tk); tk = 0; if (pump) unidle(pump); pump = 0; save(); unhover(); hidePill(); unToast(); },
    ink() { const w = VW; view(); if (w !== VW) { gen++; refit(); regain(); } if (!catw.hidden) drawSpread(); else { drawBottle(); reink(); rails(); } }
  });
  function click(e) {
    const t = e.target, q = s => t.closest(s); let b;
    if ((b = q('.ch h2 button'))) { const c = b.closest('.ch'), n = +c.dataset.ch, o = !openCh.has(n); o ? openCh.add(n) : openCh.delete(n); c.classList.toggle('open', o); b.setAttribute('aria-expanded', String(o)); $$(':scope > ul, :scope > .ct', c).forEach(x => x.remove()); if (o) c.insertAdjacentHTML('beforeend', secs(App.CH[n])); return; }
    if ((b = q('[data-go]'))) return App.go(b.dataset.go); if (q('[data-toc]')) return openToc(); if (q('[data-bkp]')) return bookSheet(D.id);
    if ((b = q('a[data-resume]'))) { resume = b.getAttribute('href').slice(1); return; }
    if ((b = q('[data-ref]')) && lastPtr === 'touch' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); return App.peek(b.dataset.ref); }
    if ((b = q('.cov'))) return uncover(b.closest('.example'), true); if ((b = q('.uncov'))) return uncover(b.closest('.example'), false);
    if ((b = q('.pt'))) return fold(b.parentElement, !b.parentElement.classList.contains('shut'));
    if ((b = q('.ops button'))) return answer(b.closest('.qz'), b);
    if ((b = q('[data-a]'))) { const a = b.closest('.node'), k = b.dataset.a; if (!a) return;
      if (k === 'done') { const v = !App.done.has(a.id); App.mark(a.id, v); } else if (k === 'quiz' || k === 'again') quiz(a, b); else if (k === 'links') links(a, b); else if (k === 'teach') teach(a);
      else if (k === 'ask') { note(); App.ask({ text: '', about: a.id }); } else if (k === 'open') { a.dataset.open = '1'; urge(a); Ink.icons(a); } else if (k === 'hint') hint(a); }
  }
})();
