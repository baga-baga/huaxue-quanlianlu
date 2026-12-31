/* refs.js：工具页，一个屏管四个地址。
   #map 依赖图（画图的部分在 map.js）  #search 搜索  #sheet 公式  #audit、#audit/<节> 复核记录
   存：hx-map 图看到哪儿、选着哪一站  hx-sheet 公式页停在哪一档、筛选和遮盖  hx-finds 搜过的词  hx-draft-search 正在搜的词
   别的屏想让图停在某一站：App.mapAt = '站 id'; App.go('map')
   别的屏想让公式页停在某一档：App.sheetAt = { m: 'f' 公式 | 'y' 要点 | 'c' 常数, ch: 章号, q: 常数表里筛什么 }; App.go('sheet') */
(function () {
  'use strict';
  const { $, $$, esc, G, LS, clamp } = App, P = {}; let root = null, now = null;
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 400 }) : f => setTimeout(f, 60);
  const still = () => { const s = Ink.still; return !!(s && (s.matches === undefined ? s : s.matches)); };

  /* ---------- 比对用的写法：大小写、上下标、公式记号都折成键盘打得出的样子（Fe³⁺ → fe3+，$K_{sp}$ → ksp），空格不算 ---------- */
  const FOLD = Object.create(null);
  [['⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ', '0123456789+-=()ni'], ['₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜ', '0123456789+-=()aeoxhklmnpst'], ['′’‘°⦵（）−–ϕ', "'''⊖⊖()--φ"]].forEach(([a, b]) => { for (let i = 0; i < a.length; i++) FOLD[a[i]] = b[i]; });
  for (const c of '_^{}$\\') FOLD[c] = ''; FOLD['½'] = '1/2'; FOLD['≥'] = '>='; FOLD['≤'] = '<=';
  const ODD = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ₀-₎ₐₑₒₓₕₖₗₘₙₚₛₜ′’‘°⦵（）−–ϕ_^{}$\\½≥≤]/g, fold = s => s.toLowerCase().replace(ODD, c => FOLD[c] == null ? c : FOLD[c]).replace(/\s+/g, '');
  const foldMap = s => { let c = ''; const m = []; for (let i = 0; i < s.length; i++) { let o = FOLD[s[i]]; if (o == null) o = s[i].toLowerCase(); if (o.length === 1 && /\s/.test(o)) continue; c += o; for (let j = 0; j < o.length; j++) m.push(i); } return { c, m }; };
  // 同一样东西的几种叫法，书里只用其中一种
  const ALSO = { 'φ': ['电极电势', 'e⊖'], '电离': ['解离'], '电离度': ['解离度'], '电离常数': ['解离常数'], '自由能': ['吉布斯函数'], '吉布斯自由能': ['吉布斯函数'], '内能': ['热力学能'], '摩尔浓度': ['物质的量浓度'], '共轭酸碱': ['共轭'], '标准电势': ['标准电极电势'], '电位': ['电势'], '保留因子': ['容量因子'], '分布分数': ['分布系数'], '速度常数': ['速率常数'], '消光系数': ['吸光系数'], '比尔定律': ['朗伯'], '方程式配平': ['配平'], '配平方程式': ['配平'], '络合滴定': ['配位滴定'], '氧化数': ['氧化值'], '丁达尔': ['丁铎尔'], '阿伦尼乌斯': ['阿仑尼乌斯'], '巴尔末': ['巴耳末'], '铁离子': ['fe3+'], '三价铁': ['fe3+'], '亚铁离子': ['fe2+'], '铜离子': ['cu2+'], '银离子': ['ag+'], '锌离子': ['zn2+'], '钙离子': ['ca2+'], '镁离子': ['mg2+'], '铝离子': ['al3+'], '铵根': ['nh4+'], '铵离子': ['nh4+'], '氯离子': ['cl-'], '碘离子': ['i-'], '硫酸根': ['so42-'], '碳酸根': ['co32-'], '高锰酸根': ['mno4-'], '重铬酸根': ['cr2o72-'], '铜氨': ['cu(nh3)4'], '银氨': ['ag(nh3)2'] };
  const terms = q => q.trim().split(/\s+/).filter(Boolean).slice(0, 6).map(t => { const f = fold(t) || t.toLowerCase(); return [f].concat((ALSO[f] || []).map(fold)); });
  const has = (h, t) => t.some(x => h.includes(x));
  // 打的是 Co、CO、pH 这种短的，大小写就算数：钴和一氧化碳是两样东西
  let CASE = null; const cased = q => { q = q.trim(); return /^(?:[A-Z][A-Za-z]?|pH)$/.test(q) ? q : null; }, same = s => !CASE || new RegExp(CASE + '(?![a-z])').test(s), idHit = (id, T) => T.every(t => /^[a-z]{4,}$/.test(t[0]) && id.includes(t[0]));
  function mark(text, T) {
    const { c, m } = foldMap(text), hs = []; T.forEach(t => t.forEach(x => { let i = -1; while (x && (i = c.indexOf(x, i + 1)) >= 0) if (!CASE || text.slice(m[i], m[i + x.length - 1] + 1) === CASE) hs.push([m[i], m[i + x.length - 1] + 1]); })); if (!hs.length) return esc(text); hs.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let o = '', at = 0, b = hs[0][0], e = hs[0][1]; const put = () => { o += esc(text.slice(at, b)) + '<mark>' + esc(text.slice(b, e)) + '</mark>'; at = e; }; hs.slice(1).forEach(([x, y]) => { if (x <= e) e = Math.max(e, y); else { put(); b = x; e = y; } }); put(); return o + esc(text.slice(at));
  }
  function snip(x, T, len) { const { c, m } = foldMap(x); let i = CASE ? x.search(new RegExp(CASE + '(?![a-z])')) : -1; for (const t of T) for (const y of t) { const k = c.indexOf(y); if (k >= 0 && i < 0) i = m[k]; } const a = Math.max(0, i - (len / 3 | 0)), b = Math.min(x.length, a + len); return (a ? '…' : '') + mark(x.slice(a, b), T) + (b < x.length ? '…' : ''); }

  /* 正文索引里的上下标是压平的（10-16、Cr2O72-），摘出来给人看以前还原。拿不准的不动；10 的小数次方写成 10^3.31 */
  const UPS = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻' }, sup = t => t.replace(/[\d+-]/g, c => UPS[c]), sub = t => t.replace(/\d/g, c => '₀₁₂₃₄₅₆₇₈₉'[c]);
  function raise(s) {
    s = s.replace(/·\s+(?=[A-Za-z])/g, '·').replace(/(L|mol|K|cm|kg|min|[gsmhVJ])(-[1-3])(?![\d.])/g, (m, u, e, i, a) => /[A-Za-z]/.test(a[i - 1] || '') ? m : u + sup(e));
    s = s.replace(/(^|[^\d.])10(-?\d{1,2}\.\d+)(?=[+=×\s，。；)]|$)/g, '$110^$2').replace(/(^|[^\d.])10(-[1-9]\d?)(?![\d.])/g, (m, a, e, i, z) => /pH\s*$/.test(z.slice(0, i + a.length)) ? m : a + '10' + sup(e)).replace(/×\s?10([1-9]\d?)(?![\d.])/g, (m, e) => '×10' + sup(e));
    return s.replace(/(^|[^A-Za-z])((?:\[|\()*(?:[A-Z][a-z]?|\d|\(|\)|\[|\])*)([+-](?![\dA-Za-z(\[:]))?/g, (m, a, t, q) => {
      if (!/[A-Z]/.test(t)) return m; const at = t.match(/[A-Z][a-z]?/g); if (!at.every(x => SYM.has(x)) || at.length === 1 && /^[A-Z]\d$/.test(t) && !q && !/^(?:H2|O2|N2|I2|F2|O3|P4|S8)$/.test(t)) return m;
      let c = ''; if (q) { const k = /(\d*)$/.exec(t)[1], b = t.slice(0, t.length - k.length); if (k && (k.length > 1 || /^[\[(\d]*[A-Z][a-z]?$/.test(b) && t !== 'I3' || /[\]YA]$/.test(b))) { c = k.slice(-1); t = t.slice(0, -1); } }
      return a + t.replace(/([A-Za-z)\]])(\d+)/g, (_, x, d) => x + sub(d)) + (q ? sup(c + q) : '');
    }).replace(/(\d|\s|\+|⁺|^)e-(?![A-Za-z\d])/g, '$1e⁻');
  }

  const short = () => innerHeight <= 480 && innerWidth >= 560;       // 手机横过来
  /* 站的状态：1 读过或答对过，2 薄弱 */
  function status(id) { const n = App.learn.node(id), ok = App.done.has(id) || n && App.learn.of(id).some(q => { const s = App.learn.q(q); return s && s.ok; }); return (ok ? 1 : 0) | (n && n.bad && n.m < .5 ? 2 : 0); }

  /* ---------- 站名索引 ---------- */
  let NX = null;
  const names = () => NX || (NX = G.order.map((id, i) => { const n = G.nodes[id]; return { id, i, t: n.t, f: fold(n.t), h: fold(n.t + ' ' + (n.note || '')), note: n.note || '', w: { core: 0, main: .1, local: .2, extra: .3 }[n.tier] }; }));
  function findNodes(q) { const T = terms(q), raw = q.trim(); if (!T.length) return []; const f0 = T[0][0]; return names().filter(x => (T.every(t => has(x.h, t)) && same(x.t + ' ' + x.note)) || idHit(x.id, T)).map(x => ({ x, s: (x.f === f0 ? 0 : T.every(t => has(x.f, t)) ? (x.f.startsWith(f0) ? 1 : 2) : 4) + (x.t.includes(raw) || x.note.includes(raw) ? 0 : .5) + x.w })).sort((a, b) => a.s - b.s || a.x.i - b.x.i).map(o => o.x); }

  /* ====================================================================== 依赖图 ====================================================================== */
  P.map = {
    init(box) {
      const bar = App.bar({ html: '依赖图<small></small>', back: 1, right: ['<a class="txt" href="#sheet">公式</a>', App.ib('find', '找一站', 'data-fs')] });
      const strip = el('div', 'strip', `<button type="button" data-ch="">全图</button>${App.CH.map(c => `<button type="button" data-ch="${c.n}">${c.n ? c.n + ' ' : ''}${c.short}</button>`).join('')}`); strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', '只看一章');
      const host = el('div', 'wall'); host.setAttribute('role', 'application'); host.setAttribute('aria-label', '全书各站的依赖图。拖动平移，双指或滚轮缩放。用键盘时按斜杠找站');
      const where = el('p', 'where'); where.hidden = true; const foot = el('div', 'foot'); host.append(where, foot); box.append(bar, strip, host);
      let wait = 0, weak = [], wi = 0, wrote = '';
      const V = this.V = Wall.view(host, { pick: id => this.pick(id), foot: () => innerWidth < 900 && !short() ? foot.offsetHeight : 0, move: () => { const w = V && V.where(), t = w ? `${w.n} ${App.CH[w.n].short}${w.s ? `，${w.s.short}` : ''}` : ''; if (t !== wrote) { wrote = t; where.hidden = !t; where.textContent = t; } }, settle: () => this.save() });
      this.save = () => { if (!V || !V.size[0]) return; const v = V.V; LS.set('hx-map', { x: Math.round(v.x), y: Math.round(v.y), s: +v.s.toFixed(3), tall: V.tall() ? 1 : 0, sel: V.sel, ch: V.chapter, met: this.met ? 1 : 0 }); };
      this.cancel = () => clearTimeout(wait);
      this.pick = (id, quiet) => { clearTimeout(wait); if (!id) { if (V.sel) { V.select(null); this.foot(); this.save(); } return; } V.select(id); this.met = 1; this.foot(); this.save(); if (!quiet) wait = setTimeout(() => { if (now === this && V.sel === id) App.peek(id); }, still() ? 0 : 420); };
      this.goto = id => { if (V.chapter != null) this.chap(null, 1); this.pick(id, 1); V.to(id, 1); };
      this.chap = (n, stay) => { $$('[data-ch]', strip).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ch === (n == null ? '' : String(n))))); const b = $('[aria-pressed="true"]', strip); if (b) strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2, behavior: 'auto' }); if (n != null || !stay) V.chap(n); else V.chap(null); if (n == null && !stay) V.fit(); };
      this.stat = () => { const m = Object.create(null); let c = 0; weak = []; G.order.forEach(id => { const s = status(id); if (s) { m[id] = s; c++; if (s & 2) weak.push(id); } }); const nx = App.learn.next(); this.next = nx; V.status(m, nx.id && G.nodes[nx.id] ? nx.id : null, nx.kind === 'bad' ? '没站稳' : c ? '下一站' : '从这里起'); this.n = c; };
      this.go = () => { const k = this.next && this.next.kind; return k === 'bad' ? '去没站稳的那一站' : k === 'due' ? '去复习' : k === 'mock' ? '来一套模拟卷' : k === 'sum' ? '过一遍要点' : this.n ? '去下一站' : '去第一站'; };
      this.foot = () => {
        const id = V.sel;
        if (id) { const n = V.up[id].size, r = V.roots(id), e = $('.of', foot); if (e && e.dataset.id === id) return; foot.innerHTML = `<div class="of" data-id="${id}"><b>${App.f(G.nodes[id].t)}</b><span>${n ? `往回 ${n} 站，到${r.slice(0, 2).map(x => `“${App.f(G.nodes[x].t)}”`).join('、')}${r.length > 2 ? `等 ${r.length} 处` : ''}` : '它就是起点，前面没有别的站'}</span></div><p class="row"><button class="stamp" type="button" data-do="peek">看这一站</button>${n ? '<button class="box-b" type="button" data-do="whole">看全程</button>' : ''}<button class="txt" type="button" data-do="drop">放开</button></p>`; }
        else foot.innerHTML = `${this.met ? '' : `<p class="say">${innerWidth < 900 ? '两指' : '滚轮'}放大，点一站，看它一路从哪来。读过或答对过的涂实，薄弱的画红圈。</p>`}<p class="row"><button class="stamp" type="button" data-do="next">${this.go()}</button>${weak.length ? `<button class="txt" type="button" data-do="weak">薄弱 ${weak.length}</button>` : ''}<span class="zoom"><button type="button" data-z=".59" aria-label="缩小">－</button><button type="button" data-z="1.7" aria-label="放大">＋</button></span></p>`; $('small', bar).textContent = `${this.n}/${G.order.length} 站`;
      };
      strip.addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (!b) return; clearTimeout(wait); const n = b.dataset.ch === '' ? null : +b.dataset.ch; if (V.sel) { V.select(null); this.foot(); } this.chap(n); });
      foot.addEventListener('click', e => {
        const z = e.target.closest('[data-z]'); if (z) return V.zoom(+z.dataset.z); const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset.do, id = V.sel; clearTimeout(wait);
        if (d === 'peek') App.peek(id); if (d === 'drop') this.pick(null); if (d === 'whole') { if (V.chapter != null) this.chap(null, 1); V.show([id, ...V.up[id]]); }
        if (d === 'next') { const n = this.next; if (n && n.id && G.nodes[n.id]) this.goto(n.id); else if (n) { if (n.kind === 'sum') App.sheetAt = { m: 'y', ch: n.ch }; App.go(n.hash); } }
        if (d === 'weak' && weak.length) this.goto(weak[wi++ % weak.length]);
      });
      this.find = () => {
        const s = App.sheet({ title: '找一站', cls: 'findst', body: '<input class="field" type="search" enterkeyhint="search" autocomplete="off" placeholder="站名里的字，如 缓冲、Ksp" aria-label="站名"><div class="fl"></div>' }), i = $('input', s.body), out = $('.fl', s.body);
        const run = () => { const q = i.value.trim(); CASE = cased(q); const T = terms(q), r = q ? findNodes(q).slice(0, 30) : []; out.innerHTML = q ? r.length ? r.map(x => `<button type="button" class="hit" data-to="${x.id}"><b>${mark(App.plain(x.t), T)}</b><span>${esc(App.title(G.nodes[x.id].s))}</span></button>`).join('') : `<p class="dim">没有站名带“${esc(q)}”。</p><p class="row"><button class="box-b" type="button" data-full>到正文里搜</button></p>` : `<p class="dim">打两个字就有。选中以后，图会挪到那一站，来路一起描出来。</p>`; };
        i.addEventListener('input', run); i.addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('.hit', out); if (b) b.click(); } }); run(); out.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (b) { s.close(); this.goto(b.dataset.to); } else if (e.target.closest('[data-full]')) { LS.set('hx-draft-search', i.value.trim()); s.close(); App.go('search'); } }); i.focus({ preventScroll: true });
      };
      bar.addEventListener('click', e => { if (e.target.closest('[data-fs]')) this.find(); });
      addEventListener('learn', () => { if (now !== this) return; clearTimeout(this.lt); this.lt = setTimeout(() => { if (now === this) { this.stat(); if (!V.sel) this.foot(); V.repaint(); } }, 60); });
      addEventListener('keydown', e => { if (now !== this || $('.veil') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key; if (k === '/') { e.preventDefault(); this.find(); } else if (k === 'Escape' && V.sel) this.pick(null); else if (k === '+' || k === '=') V.zoom(1.5); else if (k === '-') V.zoom(.67); });
      if (document.fonts && document.fonts.load) { const all = G.order.map(i => G.nodes[i].t).join('') + G.sections.map(s => s.short).join(''); Promise.all([document.fonts.load('400 16px HxKai', all), document.fonts.load('700 16px HxKai', all)]).then(() => { if (now === this) V.repaint(); }, () => { }); }
    },
    enter() {
      const V = this.V, st = LS.get('hx-map', null) || {}, ask = App.mapAt; App.mapAt = null; this.stat(); if (st.met) this.met = 1; V.sel || (st.sel && G.nodes[st.sel] && !this.been && V.select(st.sel)); this.foot(); V.resize();
      if (!this.been) { this.been = 1; const old = st.s && !!st.tall === V.tall(); if (st.ch != null && App.CH[st.ch]) this.chap(st.ch); else if (short() && !old && !ask) this.chap(Math.max(1, this.next && this.next.id ? App.chapOf(this.next.id) : 1)); else this.chap(null, 1); if (old) V.state(st); }
      V.on(); if (ask && G.nodes[ask]) this.goto(ask); return true;
    },
    leave() { this.cancel(); this.V.stop(); clearTimeout(this.lt); this.save(); },
    ink() { this.V.resize(); this.V.repaint(); }
  };

  /* ====================================================================== 公式的数据 ======================================================================
     站 ~ 公式 ;; 公式 ~ 符号|意思|单位 ; … ~ 什么时候能用。电极电势写 \ph；0.0592 照设置换位数 */
  const FORM = String.raw`
law-ideal-gas ~ pV=nRT ~ p|压力|kPa;V|体积|L;n|物质的量|mol;T|热力学温度|K;R|8.314 kPa·L·mol⁻¹·K⁻¹ ~ 压力不太高、温度不太低的气体。温度先加 273.15；p 用 Pa 时 V 用 m³，R 的数值不变。
form-gas-density ~ pV=\frac{m}{M}RT ;; pM=\rho RT ~ p|压力|kPa;V|体积|L;m|气体质量|g;M|摩尔质量|g·mol⁻¹;ρ|密度|g·L⁻¹;T|温度|K ~ 当作理想气体。量出 p、T 和密度就能求摩尔质量。
law-dalton ~ p=\sum_{\mathrm B}p_{\mathrm B} ;; p_{\mathrm B}=\frac{n_{\mathrm B}RT}{V}=x_{\mathrm B}\,p ~ p|总压|kPa;p_{B}|组分 B 的分压|kPa;x_{B}|B 的摩尔分数;V|整个容器的体积|L ~ 彼此不反应的混合气体。排水集气时，气体的分压等于总压减去水的饱和蒸气压。
form-conc-convert ~ c_{\mathrm B}=\frac{1000\,\rho\,w_{\mathrm B}}{M_{\mathrm B}} ;; b_{\mathrm B}=\frac{w_{\mathrm B}}{(1-w_{\mathrm B})\,M_{\mathrm B}} ;; x_{\mathrm B}=\frac{b_{\mathrm B}M_{\mathrm A}}{1+b_{\mathrm B}M_{\mathrm A}} ;; c_{\mathrm B}=\frac{\rho\,b_{\mathrm B}}{1+b_{\mathrm B}M_{\mathrm B}} ~ c_{B}|物质的量浓度|mol·L⁻¹;b_{B}|质量摩尔浓度|mol·kg⁻¹;w_{B}|质量分数;x_{B}|摩尔分数;ρ|溶液密度，第一式 g·mL⁻¹，第四式 kg·L⁻¹;M_{B}|溶质摩尔质量，第一式 g·mol⁻¹，第二、四式 kg·mol⁻¹;M_{A}|溶剂摩尔质量|kg·mol⁻¹ ~ 含 c 的换算要用密度，w、b、x 之间不用。稀的水溶液里 c 和 b 的数值接近。
form-dilution ~ c_1V_1=c_2V_2 ~ c_{1}|稀释前浓度|mol·L⁻¹;V_{1}|稀释前体积;c_{2}|稀释后浓度|mol·L⁻¹;V_{2}|稀释后体积 ~ 只加溶剂，溶质的物质的量不变。两边体积用同一种单位。
law-raoult ~ p=p^{*}x_{\mathrm A} ~ p|溶液的蒸气压|kPa;p^{*}|纯溶剂的饱和蒸气压|kPa;x_{A}|溶剂的摩尔分数 ~ 难挥发非电解质的稀溶液，温度一定。
form-bp-fp-shift ~ \Delta T_{\mathrm b}=K_{\mathrm b}\,b_{\mathrm B} ;; \Delta T_{\mathrm f}=K_{\mathrm f}\,b_{\mathrm B} ~ ΔT_{b}|沸点升高|K;ΔT_{f}|凝固点降低|K;K_{b}|水 0.512|K·kg·mol⁻¹;K_{f}|水 1.86|K·kg·mol⁻¹;b_{B}|质量摩尔浓度|mol·kg⁻¹ ~ 难挥发非电解质的稀溶液。K 只随溶剂变；凝固时析出的是纯溶剂。
law-vant-hoff-osmotic ~ \Pi=c_{\mathrm B}RT ~ Π|渗透压|kPa;c_{B}|物质的量浓度|mol·L⁻¹;R|8.314 kPa·L·mol⁻¹·K⁻¹;T|温度|K ~ 难挥发非电解质的稀溶液。稀的水溶液可以用 b 代替 c。测大分子的摩尔质量常用它。
form-volume-work ~ W=-p_{\text{外}}\,\Delta V ~ W|环境对系统做的功|J;p_{外}|外压|Pa（ΔV 用 m³）或 kPa（ΔV 用 L）;ΔV|体积改变 ~ 外压恒定，只算体积功。膨胀时 W 为负。
law-first ~ \Delta U=Q+W ~ ΔU|热力学能的改变量|J;Q|系统吸的热|J;W|环境对系统做的功|J ~ 封闭系统。吸热 Q 为正，环境对系统做功 W 为正。
form-dh-du ~ \Delta H=\Delta U+\Delta n(\mathrm g)\,RT ~ ΔH|焓变|J;ΔU|热力学能变|J;Δn(g)|气体物质的量的改变量，生成物减反应物|mol;R|8.314 J·mol⁻¹·K⁻¹;T|温度|K ~ 等温等压、只做体积功，气体当作理想气体，固体和液体的体积变化不计。ΔH 常用 kJ，加减前先统一。
form-rxn-enthalpy-from-formation ~ \rHs=\sum_{\mathrm B}\nuB\,\fHs(\mathrm B) ~ Δ_{r}H_{m}^{⊖}|反应焓变|kJ·mol⁻¹;ν_{B}|计量数，生成物为正，反应物为负;Δ_{f}H_{m}^{⊖}|标准摩尔生成焓|kJ·mol⁻¹ ~ 各物质的状态要和表里对上，H₂O(l) 和 H₂O(g) 差 44。稳定单质的生成焓是 0。
form-rxn-enthalpy-from-combustion ~ \rHs=-\sum_{\mathrm B}\nuB\,\cHs(\mathrm B) ~ Δ_{c}H_{m}^{⊖}|标准摩尔燃烧焓|kJ·mol⁻¹;ν_{B}|计量数 ~ 反应物减生成物，和生成焓的式子方向相反。多用于有机物。
law-second ~ \Delta S_{\text{隔离}}\ge0 ~ ΔS|熵变|J·K⁻¹ ~ 只对隔离系统成立。大于零自发，等于零平衡。
law-third ~ S^{*}(0\unit{K})=0 ~ S^{*}|纯物质完美晶体的熵|J·mol⁻¹·K⁻¹ ~ 熵的零点由它定，所以稳定单质的标准熵不是 0。
form-rxn-entropy ~ \rSs=\sum_{\mathrm B}\nuB\,\Sms(\mathrm B) ~ Δ_{r}S_{m}^{⊖}|反应熵变|J·mol⁻¹·K⁻¹;S_{m}^{⊖}|标准摩尔熵|J·mol⁻¹·K⁻¹;ν_{B}|计量数 ~ 单质的熵也要算进去。气体分子数增多，熵变多半为正。
form-dg ~ \rG=\rH-T\,\rS ~ Δ_{r}G_{m}|反应吉布斯函数变|kJ·mol⁻¹;Δ_{r}H_{m}|反应焓变|kJ·mol⁻¹;Δ_{r}S_{m}|反应熵变|kJ·mol⁻¹·K⁻¹;T|温度|K ~ 等温。熵变查到的是 J，先除以 1000。
form-rxn-gibbs ~ \rGs=\sum_{\mathrm B}\nuB\,\fGs(\mathrm B) ;; \rGs(T)\approx\rHs-T\,\rSs ~ Δ_{r}G_{m}^{⊖}|标准反应吉布斯函数变|kJ·mol⁻¹;Δ_{f}G_{m}^{⊖}|标准摩尔生成吉布斯函数|kJ·mol⁻¹;Δ_{r}S_{m}^{⊖}|标准反应熵变，先化成|kJ·mol⁻¹·K⁻¹;T|温度|K ~ 第一式用表值，只能算表上的温度，通常是 298.15 K。第二式把 298.15 K 的焓变、熵变当常数，换别的温度用它。
law-equilibrium-constant ~ K_c=\prod_{\mathrm B}c_{\mathrm B}^{\,\nuB} ;; K_p=\prod_{\mathrm B}p_{\mathrm B}^{\,\nuB} ~ c_{B}|平衡浓度|mol·L⁻¹;p_{B}|平衡分压|kPa;ν_{B}|计量数 ~ 已经平衡，温度一定。方程式写法变了，K 跟着变。计量数之和不为 0 时 K 带单位。
thm-isotherm ~ \rG=\rGs+RT\ln Q ~ Q|反应商，溶质用 c/c°，气体用 p/p°;R|8.314 J·mol⁻¹·K⁻¹;T|温度|K ~ 等温，任意组成。算出来小于 0 向右，大于 0 向左。
thm-k-gibbs ~ \rGs=-RT\ln\Ks ~ K^{⊖}|标准平衡常数;Δ_{r}G_{m}^{⊖}|用 J·mol⁻¹ 代入;T|温度|K ~ 两边是同一温度，同一个方程式。
thm-vant-hoff ~ \ln\frac{\Ks_2}{\Ks_1}=\frac{\rHs}{R}\cdot\frac{T_2-T_1}{T_1T_2} ~ Δ_{r}H_{m}^{⊖}|反应焓变，用 J·mol⁻¹ 代入;T|温度|K;R|8.314 J·mol⁻¹·K⁻¹ ~ 两个温度之间焓变当作常数。吸热反应升温，K 变大。
emp-mass-action ~ v=k\,c_{\mathrm A}^{\,a}\,c_{\mathrm B}^{\,b} ~ v|反应速率|mol·L⁻¹·s⁻¹;k|速率常数，单位随级数变;a|A 在方程式里的系数;b|B 在方程式里的系数 ~ 只对基元反应。总反应的级数要由实验测。
form-first-order-half-life ~ c=c_0\,\e^{-kt} ;; t_{1/2}=\frac{0.693}{k} ~ c|t 时刻的浓度|mol·L⁻¹;c_{0}|起始浓度|mol·L⁻¹;k|速率常数|s⁻¹、min⁻¹ 等;t|时间，和 k 配套 ~ 一级反应。半衰期和起始浓度无关。
emp-arrhenius ~ k=A\,\e^{-\Ea/RT} ;; \ln k=-\frac{\Ea}{RT}+\ln A ~ k|速率常数;A|指前因子，单位同 k;E_{a}|活化能|J·mol⁻¹;R|8.314 J·mol⁻¹·K⁻¹;T|温度|K ~ 温度范围不太宽。ln k 对 1/T 作图是直线，斜率等于负的 E_{a}/R。
form-arrhenius-two-temp ~ \ln\frac{k_2}{k_1}=\frac{\Ea}{R}\cdot\frac{T_2-T_1}{T_1T_2} ~ k_{1}|T_{1} 时的速率常数;k_{2}|T_{2} 时的速率常数，单位相同;E_{a}|活化能，用 J·mol⁻¹ 代入;T|温度|K ~ 两个温度相差不大，活化能当作常数。
law-hydrogen-spectrum ~ \frac1\lambda=R_{\mathrm H}\left(\frac1{n_1^2}-\frac1{n_2^2}\right) ~ λ|波长|m;R_{H}|1.097×10⁷ m⁻¹;n_{1}|低能级;n_{2}|高能级，大于 n_{1} ~ 氢原子。n_{1} 取 2 是可见光区的巴耳末系。
form-bohr-levels ~ r_n=\frac{n^2}{Z}\,a_0 ;; E_n=-13.6\,\frac{Z^2}{n^2}\unit{eV} ~ r_{n}|轨道半径|pm;a_{0}|52.9 pm;E_{n}|能量，也等于 −2.179×10⁻¹⁸ Z²/n² J;Z|核电荷数;n|主量子数 ~ 只有一个电子的原子或离子：H、He⁺、Li²⁺。
bor-wave-particle ~ \lambda=\frac{h}{mv} ~ λ|波长|m;h|6.626×10⁻³⁴ J·s;m|粒子质量|kg;v|速率|m·s⁻¹ ~ 任何实物粒子都有，质量大了波长短到测不出。
form-enthalpy-from-bond-energy ~ \rHs\approx\sum E_{\text{断开}}-\sum E_{\text{形成}} ~ E|键能|kJ·mol⁻¹ ~ 反应物和生成物都是气体。键能是平均值，结果是估计。
form-hybrid-angle ~ \cos\theta=-\frac{\alpha}{1-\alpha} ~ θ|两个杂化轨道的夹角;α|每个轨道里 s 成分的份额 ~ 两个等同的 s–p 杂化轨道。α 取 1/2、1/3、1/4 时，θ 是 180°、120°、109.5°。
form-packing-efficiency ~ \text{面心立方、六方：}\frac{\pi}{3\sqrt2}=74.05\% ;; \text{体心立方：}\frac{\sqrt3\,\pi}{8}=68.02\% ;; \text{简单立方：}\frac{\pi}{6}=52.36\% ~ 比值|球的总体积占晶胞体积的份额 ~ 等大的硬球。配位数依次是 12、8、6。
form-result-conversion ~ w(\mathrm B)=w(\mathrm A)\times\frac{a\,M(\mathrm B)}{b\,M(\mathrm A)} ~ w|质量分数;M|摩尔质量|g·mol⁻¹;a|B 的系数;b|A 的系数 ~ 同一元素换一种化学形式报告。a、b 让两边所含的待测元素一样多。
form-min-sample ~ m\ge\frac{0.0002\unit{g}}{0.1\%}=0.2\unit{g} ;; V\ge\frac{0.02\unit{mL}}{0.1\%}=20\unit{mL} ~ m|称样量|g;V|滴定体积|mL ~ 万分之一天平、50 mL 滴定管，要求相对误差不超过 0.1%。
def-standard-deviation ~ s=\sqrt{\frac{\sum(x_i-\bar x)^2}{n-1}} ;; s_{\mathrm r}=\frac{s}{\bar x}\times100\% ~ s|标准偏差，单位同 x;s_{r}|相对标准偏差;x_{i}|单次测定值;n|测定次数 ~ 有限次平行测定，根号里除以 n − 1。
thm-confidence-interval ~ \mu=\bar x\pm t_{P,f}\,\frac{s}{\sqrt n} ~ μ|总体平均值;s|标准偏差;n|测定次数;t_{P,f}|查 t 表，f 是 n − 1 ~ 没有系统误差，可疑值已经取舍过。先算 s，再查 t。
form-titration-stoich ~ n_{\mathrm A}=\frac at\,n_{\mathrm T} ;; c_{\mathrm A}V_{\mathrm A}=\frac at\,c_{\mathrm T}V_{\mathrm T} ;; w_{\mathrm A}=\frac{\frac at\,c_{\mathrm T}V_{\mathrm T}M_{\mathrm A}}{m_{\mathrm s}} ~ c|浓度|mol·L⁻¹;V|体积，第三式用|L;a|待测物 A 的系数;t|滴定剂 T 的系数;M_{A}|A 的摩尔质量|g·mol⁻¹;m_{s}|试样质量|g ~ 滴到化学计量点。a、t 从配平的滴定反应里读。
form-titer-conc ~ T_{\mathrm{A/T}}=\frac at\,c_{\mathrm T}M_{\mathrm A}\times10^{-3} ~ T_{A/T}|滴定度，1 mL 滴定剂相当于多少 A|g·mL⁻¹;c_{T}|滴定剂浓度|mol·L⁻¹;M_{A}|A 的摩尔质量|g·mol⁻¹ ~ 系数 a、t 和上面的计量关系相同。
thm-conjugate-pair ~ K_{\mathrm a}\cdot K_{\mathrm b}=K_{\mathrm w} ;; \mathrm pK_{\mathrm a}+\mathrm pK_{\mathrm b}=14.00 ~ K_{a}|酸的解离常数;K_{b}|它的共轭碱的解离常数;K_{w}|1.0×10⁻¹⁴，298 K ~ 必须是同一对共轭酸碱。二元酸的 K_{a1} 配 K_{b2}，K_{a2} 配 K_{b1}。
form-dilution-law ~ K_{\mathrm a}=\frac{c\,\alpha^2}{1-\alpha} ;; \alpha\approx\sqrt{\frac{K_{\mathrm a}}{c}} ~ α|解离度;c|起始浓度|mol·L⁻¹;K_{a}|解离常数 ~ 一元弱酸。α 小于 5% 才能用近似式。越稀 α 越大，[H^{+}] 却越小。
form-distribution-fraction ~ \delta(\ch{HA})=\frac{[\ch{H^+}]}{[\ch{H^+}]+K_{\mathrm a}} ;; \delta(\ch{A^-})=\frac{K_{\mathrm a}}{[\ch{H^+}]+K_{\mathrm a}} ~ δ|某种型体占总浓度的分数;[H^{+}]|平衡浓度|mol·L⁻¹;K_{a}|解离常数 ~ 一元弱酸，任意 pH。两个 δ 之和是 1，和总浓度无关。
form-distribution-polyprotic ~ D=[\ch{H^+}]^2+K_{\mathrm a1}[\ch{H^+}]+K_{\mathrm a1}K_{\mathrm a2} ;; \delta_2=\frac{[\ch{H^+}]^2}{D} ;; \delta_1=\frac{K_{\mathrm a1}[\ch{H^+}]}{D} ;; \delta_0=\frac{K_{\mathrm a1}K_{\mathrm a2}}{D} ~ δ_{2}|H₂A 的份额;δ_{1}|HA⁻ 的份额;δ_{0}|A²⁻ 的份额 ~ 二元酸。n 元酸的分母有 n + 1 项，分子依次取其中一项。
form-ph-strong-acid ~ [\ch{H^+}]=\frac{c+\sqrt{c^2+4K_{\mathrm w}}}{2} ;; [\ch{H^+}]\approx c ~ c|强酸浓度|mol·L⁻¹;K_{w}|1.0×10⁻¹⁴ ~ 一元强酸。c 不小于 10⁻⁶ mol·L⁻¹ 直接用第二式。强碱把 [H^{+}] 换成 [OH^{−}]。
form-ph-weak-acid ~ [\ch{H^+}]=\sqrt{cK_{\mathrm a}} ;; \mathrm{pH}=\tfrac12(\mathrm pK_{\mathrm a}-\lg c) ;; [\ch{OH^-}]=\sqrt{cK_{\mathrm b}} ~ c|弱酸（弱碱）的浓度|mol·L⁻¹;K_{a}|酸的解离常数;K_{b}|碱的解离常数 ~ cK_{a} ≥ 20K_{w}，并且 c/K_{a} ≥ 500，两条都要验。弱碱的条件把 K_{a} 换成 K_{b}。
form-ph-weak-acid-approx ~ [\ch{H^+}]=\frac{-K_{\mathrm a}+\sqrt{K_{\mathrm a}^2+4cK_{\mathrm a}}}{2} ;; [\ch{H^+}]=\sqrt{cK_{\mathrm a}+K_{\mathrm w}} ~ c|弱酸浓度|mol·L⁻¹;K_{a}|解离常数;K_{w}|1.0×10⁻¹⁴ ~ 第一式：cK_{a} ≥ 20K_{w}，但 c/K_{a} < 500。第二式：c/K_{a} ≥ 500，但 cK_{a} < 20K_{w}。
form-ph-polyprotic ~ [\ch{H^+}]\approx\sqrt{cK_{\mathrm a1}} ;; [\ch{A^{2-}}]\approx K_{\mathrm a2} ~ K_{a1}|第一级解离常数;K_{a2}|第二级解离常数;c|酸的浓度|mol·L⁻¹ ~ 2K_{a2}/[H^{+}] ≤ 0.05，按一元弱酸算，判据也用 K_{a1}；c/K_{a1} < 500 时改用近似式。第二式只对单独的二元酸。
form-ph-amphoteric ~ [\ch{H^+}]=\sqrt{K_{\mathrm a1}K_{\mathrm a2}} ;; [\ch{H^+}]=\sqrt{\frac{K_{\mathrm a1}(K_{\mathrm a2}c+K_{\mathrm w})}{K_{\mathrm a1}+c}} ~ K_{a1}|比它多一个质子的酸的常数;K_{a2}|它自己作酸的常数;c|酸式盐的浓度|mol·L⁻¹ ~ 最简式要 cK_{a2} ≥ 20K_{w}，并且 c ≥ 20K_{a1}，这时和浓度无关。Na₂HPO₄ 用 K_{a2} 和 K_{a3}。
form-ph-mixed-acid ~ [\ch{H^+}]=c_1+\frac{c_2K_{\mathrm a}}{[\ch{H^+}]+K_{\mathrm a}} ;; [\ch{H^+}]\approx\sqrt{c_1K_{\mathrm a}+c_2K_{\mathrm a}'} ~ c_{1}|第一种酸的浓度|mol·L⁻¹;c_{2}|第二种酸的浓度|mol·L⁻¹;K_{a}|解离常数 ~ 第一式：强酸 c_{1} 加弱酸 c_{2}，强酸不太稀时约等于 c_{1}。第二式：两种都很弱的酸。
form-ph-buffer ~ \mathrm{pH}=\mathrm pK_{\mathrm a}+\lg\frac{c_{\mathrm b}}{c_{\mathrm a}} ~ c_{b}|共轭碱的浓度|mol·L⁻¹;c_{a}|共轭酸的浓度|mol·L⁻¹;K_{a}|共轭酸的解离常数 ~ c_{a}、c_{b} 都远大于 [H^{+}] 和 [OH^{−}]。同一杯溶液，用物质的量之比也行。
form-buffer-capacity ~ \beta=2.303\,c\,\delta(\ch{HA})\,\delta(\ch{A^-}) ;; \beta_{\max}=0.576\,c ~ β|缓冲容量|mol·L⁻¹;c|缓冲对的总浓度|mol·L⁻¹;δ|分布系数 ~ pH 在缓冲对起作用的范围里。pH 等于 pK_{a} 时最大。
form-titration-strong-acid ~ D=\frac{c_0V_0-cV}{V_0+V} ;; \text{计量点前}\ [\ch{H^+}]=D ;; \text{计量点后}\ [\ch{OH^-}]=-D ~ D|还没中和的酸的浓度|mol·L⁻¹;c_{0}|HCl 浓度|mol·L⁻¹;V_{0}|HCl 体积;c|NaOH 浓度|mol·L⁻¹;V|加入的 NaOH 体积 ~ NaOH 滴定 HCl，计量点 pH 7.00。两种都是 0.1000 mol·L⁻¹ 时突跃是 4.30～9.70，浓度大十倍两头各外移 1。
form-titration-weak-acid ~ \text{滴定前}\ [\ch{H^+}]=\sqrt{c_0K_{\mathrm a}} ;; \text{计量点前}\ \mathrm{pH}=\mathrm pK_{\mathrm a}+\lg\frac{a}{1-a} ;; \text{计量点}\ [\ch{OH^-}]=\sqrt{\frac{c_{\mathrm{sp}}K_{\mathrm w}}{K_{\mathrm a}}} ~ a|滴定分数;c_{0}|弱酸浓度|mol·L⁻¹;c_{sp}|计量点时的浓度，等浓度滴定是一半|mol·L⁻¹ ~ NaOH 滴定一元弱酸。计量点后按过量的 NaOH 算。
prop-titration-criterion ~ cK_{\mathrm a}\ge10^{-8} ~ c|弱酸浓度|mol·L⁻¹;K_{a}|解离常数 ~ 指示剂目测终点，误差不超过 0.1%。弱碱把 K_{a} 换成 K_{b}。
form-endpoint-error-acid ~ E_{\mathrm t}=\frac{[\ch{OH^-}]_{\mathrm{ep}}-[\ch{H^+}]_{\mathrm{ep}}}{c_{\mathrm{ep}}} ;; E_{\mathrm t}=\frac{[\ch{OH^-}]_{\mathrm{ep}}-[\ch{H^+}]_{\mathrm{ep}}}{c_{\mathrm{ep}}}-\delta(\ch{HA})_{\mathrm{ep}} ~ E_{t}|终点误差;c_{ep}|终点时被滴定物的分析浓度|mol·L⁻¹;δ(HA)|终点 pH 下没滴掉的份额 ~ 第一式：强碱滴定强酸。第二式：强碱滴定一元弱酸。酸滴定碱时 H⁺、OH⁻ 对调。
form-ksp-gibbs ~ \ln K_{\mathrm{sp}}=-\frac{\rGs}{RT} ~ K_{sp}|溶度积;Δ_{r}G_{m}^{⊖}|溶解反应的，用 J·mol⁻¹ 代入;T|温度|K ~ 方程式写成固体在左、离子在右。
form-ksp-solubility ~ \mathrm{AB}:\ K_{\mathrm{sp}}=s^2 ;; \mathrm{A_2B}\text{、}\mathrm{AB_2}:\ K_{\mathrm{sp}}=4s^3 ;; \mathrm{AB_3}:\ K_{\mathrm{sp}}=27s^4 ~ K_{sp}|溶度积;s|溶解度|mol·L⁻¹ ~ 在纯水里，离子不水解、不配位。不同类型的 K_{sp} 不能直接比大小。
form-acid-effect-solubility ~ s=\sqrt{\frac{K_{\mathrm{sp}}}{\delta}} ;; s=\sqrt[3]{\frac{K_{\mathrm{sp}}}{4\delta^2}} ~ s|溶解度|mol·L⁻¹;δ|这个 pH 下游离酸根的份额 ~ 弱酸盐沉淀，pH 固定，金属离子没有副反应。第一式是 MA 型，第二式是 MA_{2} 型。
form-hydroxide-ph ~ \text{开始沉淀}\ [\ch{OH^-}]=\sqrt[n]{\frac{K_{\mathrm{sp}}}{c_0}} ;; \text{沉淀完全}\ [\ch{OH^-}]=\sqrt[n]{\frac{K_{\mathrm{sp}}}{1.0\times10^{-5}}} ~ c_{0}|金属离子的起始浓度|mol·L⁻¹;n|金属离子的电荷数 ~ M(OH)ₙ 型。残留不超过 10⁻⁵ mol·L⁻¹ 就算沉淀完全。求 pH 再用 14.00 减 pOH。
form-sulfide-acidity ~ [\ch{S^{2-}}]=\frac{1.0\times10^{-20}}{[\ch{H^+}]^2} ~ [S^{2−}]|硫离子浓度|mol·L⁻¹;[H^{+}]|平衡时的浓度|mol·L⁻¹ ~ 硫化氢通到饱和，约 0.10 mol·L⁻¹。沉淀时会放出 H⁺，要算进平衡浓度。
form-precip-titration-curve ~ \text{计量点前}\ [\ch{Ag^+}]=\frac{K_{\mathrm{sp}}}{[\ch{Cl^-}]_{\text{余}}} ;; \text{计量点}\ \mathrm{pAg}=\tfrac12\mathrm pK_{\mathrm{sp}} ~ [Cl^{−}]_{余}|没滴掉的|mol·L⁻¹;K_{sp}|AgCl 是 1.77×10⁻¹⁰ ~ AgNO₃ 滴定 Cl⁻。计量点后 [Ag^{+}] 等于过量的浓度。
form-gravimetric-factor ~ F=\frac{a\,M(\text{被测组分})}{b\,M(\text{称量形式})} ;; w=\frac{m(\text{称量形式})\,F}{m(\text{试样})} ~ F|换算因数;w|被测组分的质量分数;m|质量|g;M|摩尔质量|g·mol⁻¹ ~ 重量法。a、b 让分子分母里被测元素的原子数相等。
thm-nernst-cell ~ \rG=-nFE ;; \rGs=-nFE\st ~ n|转移的电子数;F|96485 C·mol⁻¹;E|电动势|V;Δ_{r}G_{m}|算出来是|J·mol⁻¹ ~ 等温等压的可逆电池。E 为正，反应正向自发。
thm-nernst ~ \ph=\ph\st+\frac{RT}{nF}\ln\frac{a_{\mathrm{Ox}}^{\,a}}{a_{\mathrm{Red}}^{\,b}} ~ φ|电极电势|V;φ^{⊖}|标准电极电势|V;n|半反应得到的电子数;F|96485 C·mol⁻¹;a_{Ox}|氧化型一侧的活度，溶质用 c/c°，气体用 p/p° ~ 任意温度。纯固体、纯液体和水取 1；半反应里有 H⁺、OH⁻ 就按系数乘进去。
form-nernst-298 ~ \ph=\ph\st+\frac{0.0592\unit{V}}{n}\lg\frac{c_{\mathrm{Ox}}^{\,a}}{c_{\mathrm{Red}}^{\,b}} ;; E=E\st-\frac{0.0592\unit{V}}{n}\lg Q ~ φ|电极电势|V;n|转移的电子数;c_{Ox}|氧化型一侧;c_{Red}|还原型一侧;Q|电池反应的反应商 ~ 298.15 K。换温度时，系数按 T 成比例改。
form-redox-k ~ \lg\Ks=\frac{nE\st}{0.0592\unit{V}} ;; E\st=\ph\st_+-\ph\st_- ~ K^{⊖}|标准平衡常数;n|配平的总反应里转移的电子数;φ_{+}^{⊖}|作氧化剂的电对|V;φ_{−}^{⊖}|作还原剂的电对|V ~ 298 K。n 用总反应的，不能用半反应的。
meth-latimer ~ \ph\st(\mathrm{A/C})=\frac{n_1\ph\st_1+n_2\ph\st_2}{n_1+n_2} ~ φ_{1}^{⊖}|A/B 的标准电势|V;φ_{2}^{⊖}|B/C 的标准电势|V;n_{1}|A 到 B 每个原子得的电子数;n_{2}|B 到 C 每个原子得的电子数 ~ 同一张元素电势图，同一种介质。电势不能直接相加，要乘上电子数。
form-equivalence-potential ~ \ph_{\mathrm{sp}}=\frac{n_1\ph^{\ominus\prime}_1+n_2\ph^{\ominus\prime}_2}{n_1+n_2} ~ φ_{sp}|计量点电势|V;φ^{⊖}′|两个电对的条件电势|V;n_{1}|电对 1 半反应的电子数;n_{2}|电对 2 半反应的电子数 ~ 两个电对都是对称电对。Cr₂O₇²⁻/Cr³⁺、I₂/I⁻ 不对称，要加浓度项。
form-cfse ~ \mathrm{CFSE}=(-0.4\,n_t+0.6\,n_e)\,\Delta_{\mathrm o}+(m-m_0)\,P ~ n_{t}|t_{2g} 上的电子数;n_{e}|e_{g} 上的电子数;Δ_{o}|分裂能;m|配合物里的电子对数;m_{0}|自由离子里的电子对数;P|成对能 ~ 八面体场。越负越稳定。高自旋的后一项是 0。
prop-complex-precipitation ~ \Ks=K_{\mathrm{sp}}\cdot\beta_n ~ K^{⊖}|沉淀溶于配位剂的平衡常数;K_{sp}|溶度积;β_{n}|累积稳定常数 ~ MA(s) + nL ⇌ ML_{n} + A。配离子转成沉淀是逆反应，取倒数。
form-complex-distribution ~ \beta_i=K_1K_2\cdots K_i ;; \delta_i=\frac{\beta_i[\mathrm L]^i}{1+\beta_1[\mathrm L]+\cdots+\beta_n[\mathrm L]^n} ~ β_{i}|累积稳定常数;K_{i}|逐级稳定常数;δ_{i}|ML_{i} 占金属总量的份额;[L]|游离配体的浓度|mol·L⁻¹ ~ [L] 是平衡时剩下的配体浓度，配体大大过量时才约等于加入量。i 取 0 时分子是 1，得到游离金属的份额。
form-alpha-y-h ~ \alpha_{\mathrm{Y(H)}}=1+\frac{[\ch{H^+}]}{K_{\mathrm a6}}+\cdots+\frac{[\ch{H^+}]^6}{K_{\mathrm a6}K_{\mathrm a5}\cdots K_{\mathrm a1}} ~ α_{Y(H)}|酸效应系数，不小于 1;K_{ai}|EDTA 的六级解离常数 ~ 只考虑酸效应，只由 pH 定。考试一般给 lgα 的表。pH 12 以上取 1。
form-alpha-m ~ \alpha_{\mathrm{M(L)}}=1+\beta_1[\mathrm L]+\beta_2[\mathrm L]^2+\cdots ;; \alpha_{\mathrm M}=\alpha_{\mathrm{M(L)}}+\alpha_{\mathrm{M(OH)}}-1 ~ α_{M}|金属离子的副反应系数;β_{i}|累积稳定常数;[L]|游离的辅助配体浓度|mol·L⁻¹ ~ 有辅助配体或金属水解。用氨水时，[NH_{3}] 要先按 pH 扣掉铵离子。
def-conditional-stability ~ \lg K'_{\mathrm{MY}}=\lg K_{\mathrm{MY}}-\lg\alpha_{\mathrm M}-\lg\alpha_{\mathrm Y} ~ K′_{MY}|条件稳定常数;K_{MY}|稳定常数，查表;α|副反应系数 ~ pH 和辅助配体浓度一定。没有别的副反应时只减 lgα_{Y(H)}。
form-edta-titration-curve ~ \mathrm{pM}'_{\mathrm{sp}}=\tfrac12(\lg K'+\mathrm pc_{\mathrm{sp}}) ~ pM′_{sp}|计量点时金属浓度的负对数;K′|条件稳定常数;c_{sp}|计量点时金属的总浓度，等浓度滴定是一半|mol·L⁻¹ ~ 计量点前按剩余的金属算。突跃大约从 pc_{sp} + 3 到 lgK′ − 3。
thm-edta-criterion ~ \lg(c_{\mathrm{sp}}K'_{\mathrm{MY}})\ge6 ~ c_{sp}|计量点时金属的总浓度|mol·L⁻¹;K′_{MY}|条件稳定常数 ~ 终点差 0.2 个 pM′ 单位，误差不超过 0.1%。c_{sp} 是 0.01 mol·L⁻¹ 时就是 lgK′ ≥ 8。
thm-lambert-beer ~ A=\varepsilon bc=-\lg T ~ A|吸光度;ε|摩尔吸光系数|L·mol⁻¹·cm⁻¹;b|液层厚度|cm;c|浓度|mol·L⁻¹;T|透光率 ~ 单色光、均匀的稀溶液。浓度太大会偏离直线。几种吸光物质的 A 可以相加。
form-photometric-error ~ \frac{\Delta c}{c}=\frac{0.434\,\Delta T}{T\lg T} ;; A=0.434,\quad T=0.368 ~ Δc/c|浓度的相对误差;ΔT|透光率的读数误差;T|透光率 ~ 整个刻度上读数误差相同。第二式是误差最小的地方，测的时候让 A 落在 0.2～0.8。
form-glass-electrode ~ \ph_{\text{玻}}=K'-0.0592\unit{V}\times\mathrm{pH} ~ φ_{玻}|玻璃电极的电势|V;K′|这支电极的常数，算不出来|V ~ 298 K，电极泡够了水。K′ 要靠标准缓冲溶液定。
meth-ph-measurement ~ \mathrm{pH}_x=\mathrm{pH}_s+\frac{E_x-E_s}{0.0592\unit{V}} ~ pH_{x}|试液;pH_{s}|标准缓冲溶液;E_{x}|试液测得的电动势|V;E_{s}|标准溶液测得的电动势|V ~ 298 K，玻璃电极接负极。接正极时加号变减号。
form-standard-addition ~ c_x\approx\frac{\Delta c}{10^{\Delta E/S}-1} ;; \Delta c=\frac{c_sV_s}{V_x} ~ c_{x}|试液浓度|mol·L⁻¹;ΔE|加入前后电动势之差的绝对值|V;S|电极斜率，理论值 0.0592/n|V;c_{s}|标准溶液浓度|mol·L⁻¹;V_{s}|加入体积;V_{x}|试液体积 ~ 加入体积约是试液的百分之一。试样成分复杂时用它。
prop-retention-k ~ t_{\mathrm R}=t_{\mathrm M}(1+k) ;; k=K\,\frac{V_s}{V_m} ~ t_{R}|保留时间|min;t_{M}|死时间|min;k|容量因子;K|分配系数;V_{s}|固定相体积;V_{m}|流动相体积 ~ 流速和柱温不变。K 越大，出峰越晚。
form-plate-number ~ n=5.54\left(\frac{t_{\mathrm R}}{W_{1/2}}\right)^2=16\left(\frac{t_{\mathrm R}}{W_b}\right)^2 ;; H=\frac Ln ~ n|理论塔板数;t_{R}|保留时间;W_{1/2}|半峰宽;W_{b}|峰底宽;H|塔板高度;L|柱长 ~ 峰形对称。时间和峰宽用同一种单位。换成调整保留时间，得到有效塔板数。
form-resolution ~ R=\frac{2(t_{\mathrm R2}-t_{\mathrm R1})}{W_{b1}+W_{b2}} ~ R|分离度;t_{R}|保留时间;W_{b}|峰底宽，和 t_{R} 同单位 ~ 相邻两峰。R 到 1.5 算完全分开。
form-optimal-velocity ~ u_{\text{最佳}}=\sqrt{\frac BC} ;; H_{\text{最小}}=A+2\sqrt{BC} ~ u|流动相线速度|cm·s⁻¹;A|涡流扩散项;B|分子扩散系数项;C|传质阻力系数项 ~ 范第姆特方程 H = A + B/u + C u 成立时。
thm-distribution-law ~ K_{\mathrm D}=\frac{[\mathrm A]_{\mathrm o}}{[\mathrm A]_{\mathrm w}} ~ K_{D}|分配系数;[A]_{o}|有机相里的浓度|mol·L⁻¹;[A]_{w}|水相里的浓度|mol·L⁻¹ ~ 温度一定，溶液较稀，溶质在两相里是同一种型体。
form-distribution-ratio-acid ~ D=\frac{K_{\mathrm D}[\ch{H^+}]}{[\ch{H^+}]+K_{\mathrm a}} ~ D|分配比;K_{D}|分配系数;K_{a}|弱酸的解离常数 ~ 弱酸，只有 HA 分子进有机相。pH 比 pK_{a} 高出许多时，每升高 1，D 约降为十分之一。
form-extraction-percent ~ E=\frac{D}{D+V_{\mathrm w}/V_{\mathrm o}}\times100\% ~ E|萃取率;D|分配比;V_{w}|水相体积;V_{o}|有机相体积 ~ 萃取一次。等体积时是 D/(D + 1)。
form-multiple-extraction ~ m_n=m_0\left(\frac{V_{\mathrm w}}{DV_{\mathrm o}+V_{\mathrm w}}\right)^n ~ m_{n}|n 次后水相里剩下的;m_{0}|原来的，同单位;V_{o}|每一次用的有机溶剂体积;V_{w}|水相体积 ~ 每次都换新鲜溶剂，D 不变。溶剂总量一定时，少量多次萃得更净。
form-rf-k ~ R_{\mathrm f}=\frac{1}{1+K\,V_s/V_m} ~ R_{f}|比移值，在 0 和 1 之间;K|分配系数;V_{s}|固定相体积;V_{m}|流动相体积 ~ 纸层析、薄层层析。K 越大走得越慢。
thm-hess ~ \Delta H_3=\Delta H_1+\Delta H_2 ;; \Delta H_{\text{逆}}=-\Delta H_{\text{正}} ~ ΔH_{3}|方程式 (3) 的焓变，方程式 (3) = (1) + (2)|kJ·mol⁻¹ ~ 等压或等容，只做体积功。方程式乘几，焓变也乘几；倒过来写，焓变变号。
thm-gibbs-criterion ~ \Delta G<0\ \text{自发} ;; \Delta G=0\ \text{平衡} ;; \Delta G>0\ \text{逆过程自发} ~ ΔG|吉布斯函数变|kJ·mol⁻¹ ~ 封闭系统，等温等压，不做非体积功。对反应看的是当时的 Δ_{r}G_{m}，只有各物质都在标准态时才能用 Δ_{r}G_{m}^{⊖}。
thm-q-criterion ~ \rG=RT\ln\frac{Q}{\Ks} ;; Q<\Ks\ \text{向右} ;; Q>\Ks\ \text{向左} ~ Q|反应商，写法和 K^{⊖} 一样，代当时的数;K^{⊖}|标准平衡常数;R|8.314 J·mol⁻¹·K⁻¹;T|温度|K ~ 等温等压。Q 等于 K^{⊖} 时平衡。
thm-multi-eq ~ (3)=(1)+(2):\ \Ks_3=\Ks_1\cdot\Ks_2 ;; (3)=(1)-(2):\ \Ks_3=\Ks_1/\Ks_2 ~ K_{3}^{⊖}|方程式 (3) 的标准平衡常数 ~ 同一温度。方程式乘 n，K^{⊖} 取 n 次方；倒过来写，K^{⊖} 取倒数。
bor-photon ~ E=h\nu=\frac{hc}{\lambda} ~ E|一个光子的能量|J;h|6.626×10⁻³⁴ J·s;ν|频率|s⁻¹;c|2.998×10⁸ m·s⁻¹;λ|波长|m ~ 一个光子。题目问 1 mol 光子时再乘 6.022×10²³。
def-error ~ E=x-x_{\mathrm T} ;; E_{\mathrm r}=\frac{E}{x_{\mathrm T}}\times100\% ~ E|绝对误差，单位同 x;E_{r}|相对误差;x|测定值;x_{T}|真值 ~ 带正负号，正的表示结果偏高。
def-deviation ~ d_i=x_i-\bar x ;; \bar d=\frac1n\sum|d_i| ;; \frac{\bar d}{\bar x}\times100\% ~ d_{i}|一次测定的偏差;x_{i}|单次测定值;n|测定次数 ~ 依次是偏差、平均偏差、相对平均偏差。求平均偏差要先取绝对值，否则加起来是 0。
thm-mean-sd ~ s_{\bar x}=\frac{s}{\sqrt n} ~ s_{平均}|平均值的标准偏差，即左边那个;s|单次测定的标准偏差;n|测定次数 ~ 各次测定互相独立。次数加到 4 倍，它减到一半。
meth-q-test ~ Q=\frac{|x_{\text{可疑}}-x_{\text{相邻}}|}{x_{\max}-x_{\min}} ~ Q|大于表值就舍去可疑值;x_{相邻}|排好序以后紧挨着可疑值的那个数 ~ 先从小到大排好。n 是 3、4、5、6 时，Q_{0.90} 是 0.94、0.76、0.64、0.56。
meth-grubbs-test ~ G=\frac{|x_{\text{可疑}}-\bar x|}{s} ~ G|大于表值就舍去可疑值;s|标准偏差 ~ 算平均值和 s 时，可疑值也要算进去。n 是 3、4、5、6 时，G_{0.95} 是 1.15、1.46、1.67、1.82。
meth-t-test ~ t=\frac{|\bar x-\mu_0|}{s}\sqrt n ;; t=\frac{|\bar x_1-\bar x_2|}{s_{\text{合}}}\sqrt{\frac{n_1n_2}{n_1+n_2}} ;; s_{\text{合}}=\sqrt{\frac{(n_1-1)s_1^2+(n_2-1)s_2^2}{n_1+n_2-2}} ~ μ_{0}|标准值;s|标准偏差;n|测定次数;s_{合}|两组合并的标准偏差 ~ 第一式和标准值比，f = n − 1。第二式比两组平均值，f = n_{1} + n_{2} − 2，先过 F 检验。t 大于表值就有显著性差异。
meth-f-test ~ F=\frac{s_{\text{大}}^2}{s_{\text{小}}^2} ~ s_{大}|两组里较大的标准偏差;s_{小}|较小的那个 ~ 比两组的精密度。F 大于表值，精密度有显著性差异，就不能接着做 t 检验。
prop-indicator-ph-range ~ \mathrm{pH}=\mathrm pK_{\mathrm{HIn}}\pm1 ~ K_{HIn}|指示剂的解离常数 ~ 理论变色范围，变色点是 pH = pK_{HIn}。实际范围由眼睛定，例如酚酞是 8.0～10.0，甲基橙是 3.1～4.4。
thm-stepwise-acid-titration ~ cK_{\mathrm a1}\ge10^{-8} ;; \frac{K_{\mathrm a1}}{K_{\mathrm a2}}\ge10^{4} ~ c|多元酸的浓度|mol·L⁻¹;K_{a1}|第一级解离常数;K_{a2}|第二级解离常数 ~ 两条都满足，第一级质子能单独滴定，误差约 0.5% 到 1%。比值不够时两级一起被滴定。
thm-ksp-rule ~ Q=c^m(\mathrm A^{n+})\,c^n(\mathrm B^{m-}) ;; Q>K_{\mathrm{sp}}\ \text{析出} ;; Q<K_{\mathrm{sp}}\ \text{不析出} ~ Q|离子积，代当时的浓度;K_{sp}|溶度积 ~ 两份溶液混合时，先按混合后的总体积算浓度。Q 小于 K_{sp} 而杯底有固体，固体会溶。
prop-common-ion ~ \mathrm{AB}:\ s\approx\frac{K_{\mathrm{sp}}}{c} ;; \mathrm{A_2B}\text{ 加 B}:\ s\approx\frac12\sqrt{\frac{K_{\mathrm{sp}}}{c}} ;; \mathrm{A_2B}\text{ 加 A}:\ s\approx\frac{K_{\mathrm{sp}}}{c^2} ~ s|溶解度|mol·L⁻¹;c|外加的共同离子的浓度|mol·L⁻¹;K_{sp}|溶度积 ~ c 远大于 s。A₂B 的例子是 Ag₂CrO₄。
thm-acid-dissolution ~ \text{硫化物}\ \Ks=\frac{K_{\mathrm{sp}}}{K_{\mathrm a1}K_{\mathrm a2}} ;; \text{氢氧化物}\ \Ks=\frac{K_{\mathrm{sp}}}{K_{\mathrm w}^{\,n}} ~ K_{sp}|溶度积;K_{a1}|硫化氢的第一级解离常数;K_{a2}|硫化氢的第二级解离常数;n|M(OH)ₙ 里 OH⁻ 的个数 ~ MS 或 M(OH)ₙ 溶于强酸。碳酸盐用第一式，常数换成碳酸的。用弱酸溶时，再乘上它的 K_{a} 的相应次方。
thm-precipitate-conversion ~ \Ks=\frac{[\mathrm A]}{[\mathrm B]}=\frac{K_{\mathrm{sp}}(\mathrm{MA})}{K_{\mathrm{sp}}(\mathrm{MB})} ~ K_{sp}(MA)|原来那种沉淀的溶度积;K_{sp}(MB)|新沉淀的溶度积 ~ MA(s) + B ⇌ MB(s) + A，两种沉淀同类型。K^{⊖} 大于 1 容易转化；不太小时，加大 B 的浓度也能转化。
prop-potential-acidity ~ \ph=\ph\st-0.0592\unit{V}\times\frac mn\,\mathrm{pH} ~ φ^{⊖}|标准电极电势|V;m|半反应里 H⁺ 的系数;n|半反应里的电子数 ~ 298 K，除 H⁺ 以外的物质都取标准浓度。没有 H⁺ 的电对不随 pH 变。
prop-potential-precipitate ~ \ph\st(\ch{AgX/Ag})=0.7996+0.0592\lg K_{\mathrm{sp}} ~ 0.7996|Ag⁺/Ag 的标准电势|V;K_{sp}|AgX 的溶度积 ~ 298 K，c(X⁻) = 1 mol·L⁻¹。氧化型成了沉淀，电势降低；还原型成了沉淀，电势升高。
prop-potential-complex ~ \ph\st(\text{配离子/Ag})=0.7996-0.0592\lg K_{\text{稳}} ~ 0.7996|Ag⁺/Ag 的标准电势|V;K_{稳}|银配离子的稳定常数，例如银氨配离子 ~ 298 K，配离子和配体都是 1 mol·L⁻¹。半反应转移 n 个电子时，0.0592 要除以 n。
def-conditional-potential ~ \ph=\ph^{\ominus\prime}+\frac{0.0592\unit{V}}{n}\lg\frac{c_{\mathrm{Ox}}}{c_{\mathrm{Red}}} ~ φ^{⊖}′|这种介质里的条件电势，查表|V;c_{Ox}|氧化型的总浓度|mol·L⁻¹;c_{Red}|还原型的总浓度|mol·L⁻¹;n|半反应的电子数 ~ 298 K，介质固定，半反应里两者系数都是 1。滴定计算有条件电势就用它。
thm-redox-direction ~ E=\ph_+-\ph_- ;; E>0\ \text{正向} ;; E<0\ \text{逆向} ~ E|电动势|V;φ_{+}|氧化剂那个电对的电势|V;φ_{−}|还原剂那个电对的电势|V ~ 两个电势都按当时的浓度算。E 等于 0 时平衡。
thm-disproportionation ~ \ph\st(\text{右})>\ph\st(\text{左})\ \text{歧化} ;; \ph\st(\text{右})<\ph\st(\text{左})\ \text{归中} ~ φ^{⊖}(左)|A/B 的标准电势|V;φ^{⊖}(右)|B/C 的标准电势|V ~ 元素电势图 A—B—C，看中间的 B，各物质都在标准态。
prop-redox-feasibility ~ \lg K'\ge3(n_1+n_2) ;; \ph^{\ominus\prime}_1-\ph^{\ominus\prime}_2\ge0.0592\unit{V}\times\frac{3(n_1+n_2)}{n_1n_2} ~ K′|条件平衡常数;n_{1}|电对 1 的电子数;n_{2}|电对 2 的电子数 ~ 计量点时反应完全程度不低于 99.9%。两个 n 都是 1 时，电势差至少 0.36 V。
prop-redox-jump ~ \ph^{\ominus\prime}_2+\frac{3\times0.0592\unit{V}}{n_2}\ \text{到}\ \ph^{\ominus\prime}_1-\frac{3\times0.0592\unit{V}}{n_1} ~ φ_{1}^{⊖}′|滴定剂电对的条件电势|V;φ_{2}^{⊖}′|被滴定物电对的条件电势|V;n_{1}|滴定剂电对的电子数;n_{2}|被滴定物电对的电子数 ~ 氧化剂滴定还原剂，两个电对都对称，计量点前后各 0.1%。
prop-redox-indicator-range ~ \ph^{\ominus\prime}_{\mathrm{In}}\pm\frac{0.0592\unit{V}}{n} ~ φ_{In}^{⊖}′|指示剂的条件电势|V;n|指示剂得失的电子数 ~ 298 K。条件电势要落在突跃里，离计量点电势越近越好。
meth-redox-titration-calc ~ z_{\mathrm A}\,n_{\mathrm A}=z_{\mathrm T}\,n_{\mathrm T} ~ z_{A}|一个待测物单元得失的电子数;z_{T}|一个滴定剂单元得失的电子数;n_{A}|待测物的物质的量|mol;n_{T}|滴定剂的物质的量|mol ~ 滴到计量点。中间变过去又变回来的物质不用管，例如间接碘量法里的碘。
def-recovery ~ R_{\mathrm A}=\frac{Q_{\mathrm A}}{Q_{\mathrm A}^0}\times100\% ~ R_{A}|A 的回收率;Q_{A}|分离后测得的量;Q_{A}^{0}|试样里原有的量 ~ 含量 1% 以上的组分一般要求 99.9% 以上，0.01% 到 1% 的要求 99% 以上。
def-separation-factor ~ S_{\mathrm{B/A}}=\frac{R_{\mathrm B}}{R_{\mathrm A}} ~ S_{B/A}|干扰组分 B 对 A 的分离因数;R_{A}|A 的回收率;R_{B}|B 跟着 A 走的比例 ~ 越小分得越干净。A 是常量组分时一般要求不超过 10⁻³。
def-distribution-ratio ~ D=\frac{c_{\mathrm o}}{c_{\mathrm w}} ~ D|分配比;c_{o}|有机相里各型体的总浓度|mol·L⁻¹;c_{w}|水相里各型体的总浓度|mol·L⁻¹ ~ 两相达到平衡。随酸度和配位剂变；两相里只有同一种型体时，D 等于 K_{D}。
def-extraction-separation-factor ~ \beta=\frac{D_{\mathrm A}}{D_{\mathrm B}} ~ β|分离因数;D_{A}|容易萃取的那种的分配比;D_{B}|另一种的分配比 ~ 同一萃取条件。β 越大越容易分开，等于 1 时分不开。
`.trim().split('\n').map(l => { const [id, f, s, w] = l.split(' ~ '); return { id, f: f.split(' ;; '), s: s.split(';').map(x => x.split('|')), w }; }).filter(x => G.nodes[x.id]).sort((a, b) => App.ord(a.id) - App.ord(b.id));
  // 名字里带着公式的，在公式页上去掉那一截：旁边就是公式，自测时也不能露出来
  const NICK = { 'bor-photon': '光子的能量', 'thm-gibbs-criterion': '吉布斯判据', 'thm-q-criterion': '反应商判据', 'thm-disproportionation': '歧化反应的判据', 'def-extraction-separation-factor': '萃取的分离因数', 'form-rxn-gibbs': '标准反应吉布斯函数变的两条路', 'thm-vant-hoff': '范特霍夫方程：平衡常数与温度', 'bor-wave-particle': '德布罗意关系', 'thm-isotherm': '化学反应等温方程', 'thm-k-gibbs': '标准平衡常数与吉布斯函数', 'form-dg': '吉布斯–亥姆霍兹方程', 'form-volume-work': '体积功', 'law-first': '热力学第一定律', 'form-bp-fp-shift': '沸点升高与凝固点降低', 'form-dilution': '稀释与配制', 'thm-conjugate-pair': '共轭酸碱对的两个常数', 'prop-titration-criterion': '一元弱酸能否准确滴定', 'thm-nernst-cell': '电动势与吉布斯函数变', 'form-nernst-298': '298 K 时的能斯特方程', 'thm-edta-criterion': '配位滴定的准确滴定判据', 'prop-complex-precipitation': '配位平衡与沉淀平衡', 'def-conditional-stability': '条件稳定常数', 'form-alpha-y-h': 'EDTA 的酸效应系数', 'form-alpha-m': '金属离子的副反应系数', 'form-cfse': '晶体场稳定化能', 'form-edta-titration-curve': '配位滴定曲线', 'thm-lambert-beer': '朗伯–比尔定律', 'form-photometric-error': '浓度的测量误差与最佳吸光度', 'form-glass-electrode': '玻璃电极的电势', 'meth-ph-measurement': 'pH 的实用定义', 'form-plate-number': '理论塔板数', 'form-resolution': '分离度', 'form-optimal-velocity': '最佳流速与最小塔板高度', 'prop-retention-k': '保留时间由分配系数决定', 'thm-distribution-law': '分配定律', 'form-distribution-ratio-acid': '弱酸的分配比随 pH 变化', 'form-extraction-percent': '萃取率', 'form-multiple-extraction': '多次萃取', 'form-rf-k': '比移值与分配系数', 'form-complex-distribution': '累积常数与配离子的分布系数', 'form-gas-density': '状态方程的变形：摩尔质量和密度' }, nick = id => NICK[id] || G.nodes[id].t;
  const FM = Object.create(null); FORM.forEach(x => { FM[x.id] = x; });
  // 轻量的符号排版：单个字母斜体，词、下标、方括号里的正体
  const IT = w => `<i class="v">${w}</i>`, sym = s => {
    if (!App.set.phi) s = s.replace(/φ/g, 'E'); let o = '', d = 0;
    for (let i = 0; i < s.length;) {
      const c = s[i]; if (c === '_' || c === '^') { const e = s.indexOf('}', i), t = c === '_' ? 'sub' : 'sup'; o += `<${t}>${esc(s.slice(i + 2, e))}</${t}>`; i = e + 1; continue; }
      if (c === '[' || c === '(') d++; if (c === ']' || c === ')') d--; const m = /^(?:[A-Za-z]+|[α-ωΑ-Ω])/.exec(s.slice(i)); if (!m) { o += esc(c); i++; continue; }
      const w = m[0]; o += d || w === 'Δ' ? esc(w) : w.length === 1 ? IT(w) : w === 'pK' || w === 'pc' || w === 'lgK' ? w.slice(0, -1) + IT(w.slice(-1)) : w === 'cK' ? IT('c') + IT('K') : esc(w); i += w.length;
    } return o;
  };
  const say = s => texOf(s).replace(/[\x20-\x7e\u0370-\u03ff⊖−′]*[_^]\{[^}]*\}(?:[_^]\{[^}]*\})*/g, m => `<span class="m">${sym(m)}</span>`).replace(/>=/g, '≥');
  // 说明里单独一个字母，是物理量就斜过来。跟在数字后面的 K、V 是单位，·s 里的也是；A、B、M 多半是物质代号，下面几条里才是量
  const LEAN = { 'thm-lambert-beer': 'A', 'form-photometric-error': 'A', 'form-optimal-velocity': 'HABC', 'thm-confidence-interval': 's', 'meth-grubbs-test': 's', 'prop-common-ion': 's' };
  const lean = (h, id) => { let p = ''; const q = 'abcfiknptuwxDEFKQRTVWZ' + (LEAN[id] || ''); return h.replace(/<span class="m">[\s\S]*?<\/span>|<[^>]*>|[A-Za-z]+|[^<A-Za-z]/g, (w, i) => { const a = p, n = h[i + w.length] || ''; if (w !== ' ') p = w.slice(-1); return w.length > 1 || !(q.includes(w) || (a === 'Δ' && w === 'H')) || /[⁺⁻·–]/.test(n) || /[·–]/.test(a) || ('KV'.includes(w) && /[\d⁰¹²³⁴-⁹]/.test(a)) || (w === 'T' && id === 'form-titration-stoich') ? w : IT(w); }); };
  const texOf = t => t.replace(/0\.0592/g, App.set.c592 || '0.0592');
  const setTex = (e, t) => { try { window.katex.render('\\displaystyle ' + texOf(t), e, { displayMode: false, throwOnError: false, strict: 'ignore', trust: false, macros: App.macros() }); App.whole($('.katex-html', e)); return true; } catch (x) { return false; } };
  const DOT = id => { const s = status(id); return `<i class="dot${s & 1 ? ' on' : ''}${s & 2 ? ' bad' : ''}" role="img" aria-label="${s & 2 ? '薄弱' : s & 1 ? '碰过' : '没碰过'}"></i>`; };

  /* ====================================================================== 公式 ====================================================================== */
  const known = id => { const n = App.learn.node(id); return !!n && n.m >= .7; };
  // 常数表里只有式子，打“氯化银”“银氨”也要找得到：名字拆成几块，每块对一个式子里的写法
  const PART = [['亚铁', 'Fe2\\+'], ['亚锡', 'Sn2\\+'], ['亚铜', 'Cu\\+'], ['过氧化氢', 'H2O2'], ['双氧水', 'H2O2'], ['硫代硫酸', 'S2O3'], ['硫氰酸', 'SCN'], ['硫氰化', 'SCN'], ['氢氧化', 'OH'], ['重铬酸', 'Cr2O7'], ['高锰酸', 'MnO4'], ['二氧化', 'O2'], ['铬酸', 'CrO4'], ['草酸', 'C2O4'], ['硫酸', 'SO4'], ['碳酸', 'CO3'], ['磷酸', 'PO4'], ['氯化', 'Cl(?![a-z])'], ['溴化', 'Br'], ['碘化', 'I(?![a-z])'], ['氟化', 'F(?![a-z])'], ['硫化', 'S(?![a-z]|\\d*O|CN)'], ['氰', 'CN'], ['铵', 'NH4'], ['氨', 'NH3']];
  function named(t) {
    if (/^[A-Z][a-z]?$/.test(t)) return EL.some(e => e.s === t) ? [new RegExp(t + '(?![a-z])')] : null; let s = t.replace(/离子$/, ''), o = []; if (!/^[\u4e00-\u9fff]+$/.test(s)) return null;
    while (s) { const p = PART.find(x => s.startsWith(x[0])), e = !p && EL.find(x => x.n === s[0]); if (p) { o.push(new RegExp(p[1])); s = s.slice(p[0].length); if (/^[钾钠]$/.test(s)) s = ''; } else if (e) { o.push(new RegExp(e.s + '(?![a-z])')); s = s.slice(1); } else return null; } return o;
  }
  P.sheet = {
    init(box) {
      const st = this.st = Object.assign({ ch: null, weak: 0, hide: 0, y: 0, m: 'f', pc: 1, pw: 0, ph: 0 }, LS.get('hx-sheet', {})); if (!/^[fyc]$/.test(st.m)) st.m = 'f'; if (!App.CH[st.pc]) st.pc = 1; if (st.ch != null && !FORM.some(x => App.chapOf(x.id) === st.ch)) st.ch = null;
      const chs = App.CH.filter(c => FORM.some(x => App.chapOf(x.id) === c.n)); const save = this.save = () => LS.set('hx-sheet', st);
      box.append(App.bar({ title: '公式', back: 1, right: ['<a class="txt" href="#map">依赖图</a>', App.ib('find', '搜索', 'data-se')] }));
      const modes = el('div', 'modes', `<div class="seg" role="radiogroup" aria-label="看哪一样">${[['f', '公式'], ['y', '要点'], ['c', '常数']].map(([k, t]) => `<button type="button" role="radio" data-m="${k}">${t}</button>`).join('')}</div>`), FB = el('div', 'mf'), YB = this.Y = el('div', 'my'), CB = this.C = el('div', 'mc'); box.append(modes, FB, YB, CB);
      this.mode = m => { st.m = m; FB.hidden = m !== 'f'; YB.hidden = m !== 'y'; CB.hidden = m !== 'c'; $('.top h1', box).textContent = { f: '公式', y: '要点', c: '常数' }[m]; $$('[data-m]', modes).forEach(b => b.setAttribute('aria-checked', String(b.dataset.m === m))); if (m === 'y') this.points(); return m === 'c' ? this.consts() : 0; };
      modes.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === st.m) return; if (b.dataset.m === 'y' && st.ch != null) st.pc = st.ch; this.mode(b.dataset.m); save(); if (st.m === 'f') { this.show(); centre(); this.tex(); } });
      const ctl = el('div', 'ctl', `<div class="strip" role="group" aria-label="只看一章"><button type="button" data-ch="">全部</button>${chs.map(c => `<button type="button" data-ch="${c.n}">${c.n} ${c.short}</button>`).join('')}</div><div class="line"><div class="seg" role="radiogroup" aria-label="自测时遮住什么"><button type="button" role="radio" data-h="0">全露</button><button type="button" role="radio" data-h="1">遮符号</button><button type="button" role="radio" data-h="2">遮公式</button></div><button class="tick" type="button" data-weak><i></i>没掌握的</button></div>`), say1 = el('p', 'say'), out = el('div', 'rows'); say1.setAttribute('role', 'status'); FB.append(ctl, say1, out);
      out.innerHTML = chs.map(c => `<section data-n="${c.n}"><h2>${c.n} ${c.name}</h2>${FORM.filter(x => App.chapOf(x.id) === c.n).map(x => `<article data-id="${x.id}"><h3>${DOT(x.id)}<a href="#${x.id}" data-peek="${x.id}">${esc(nick(x.id))}</a></h3><div class="eq">${x.f.map(() => '<p></p>').join('')}</div><p class="sy"></p><p class="wh"></p></article>`).join('')}</section>`).join('') + '<p class="end">第 10、11 章以性质和反应为主，没有单列公式；这里没有的，用右上角的搜索找。</p><p class="end two">和书里同一套常数。末位可能和课本附录差一点，做课本习题时照附录。<a href="#audit">这本书怎么复核的</a></p>';
      const arts = this.arts = $$('article', out).map(e => ({ e, x: FM[e.dataset.id], n: App.chapOf(e.dataset.id) })), secs = $$('section', out);
      const words = () => arts.forEach(({ e, x }) => { $('.sy', e).innerHTML = x.s.map(([s, m, u]) => `<span><i class="s">${sym(s)}</i><b>${lean(say(m || ''), x.id)}${u ? ` <u>${esc(u).replace(/Δ([A-Z])/g, (m, w) => 'Δ' + IT(w))}</u>` : ''}</b></span>`).join(''); $('.wh', e).innerHTML = lean(say(x.w), x.id); });
      this.words = words; words();
      const ES = secs.map(s => ({ s, a: arts.filter(a => s.contains(a.e)) }));
      this.show = () => {
        let k = 0, all = 0; arts.forEach(a => { const inCh = st.ch == null || a.n === st.ch, ok = inCh && (!st.weak || !known(a.x.id)); if (inCh) all++; a.e.hidden = !ok; if (ok) k++; }); ES.forEach(({ s, a }) => { s.hidden = a.every(q => q.e.hidden); });
        $$('[data-ch]', ctl).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ch === (st.ch == null ? '' : String(st.ch))))); $$('[data-h]', ctl).forEach(b => b.setAttribute('aria-checked', String(+b.dataset.h === st.hide))); $('[data-weak]', ctl).setAttribute('aria-pressed', String(!!st.weak)); out.dataset.hide = st.hide;
        say1.innerHTML = !k ? `${st.ch == null ? '全书' : '这一章'}的 ${all} 条都过关了。<button class="txt" type="button" data-all>看全部</button>` : (st.hide ? `先在心里说一遍，再点一下那一行掀开。${k} 条` : st.weak ? `还剩 ${k} 条，一共 ${all} 条。做对两三道相关的题，它就从这里消失` : `${k} 条，点名字看出处`);
      };
      const strip = $('.strip', ctl), centre = this.centre = () => { const b = $('.strip [aria-pressed="true"]', ctl); if (b) strip.scrollLeft = b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2; };
      const top = () => { const y = ctl.offsetTop; if (scrollY > y) scrollTo(0, y); };
      ctl.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ch != null) { st.ch = b.dataset.ch === '' ? null : +b.dataset.ch; top(); } else if (b.dataset.h != null) { st.hide = +b.dataset.h; $$('.open', out).forEach(a => a.classList.remove('open')); } else if ('weak' in b.dataset) { st.weak = st.weak ? 0 : 1; top(); } this.show(); centre(); save(); this.tex(); });
      box.addEventListener('click', e => { if (e.target.closest('[data-se]')) return App.go('search'); if (e.target.closest('[data-all]')) { st.weak = 0; this.show(); save(); return; } if (e.target.closest('[data-tx]')) return this.again(); const a = e.target.closest('article'); if (a && st.hide && !e.target.closest('a')) a.classList.toggle('open'); });
      out.addEventListener('keydown', e => { const a = e.target.closest('article'); if (a && st.hide && (e.key === 'Enter' || e.key === ' ') && !e.target.closest('a')) { e.preventDefault(); a.classList.toggle('open'); } });
      addEventListener('set', e => { const k = e.detail && e.detail.k; if (k !== 'phi' && k !== 'c592') return; arts.forEach(a => { a.done = 0; }); words(); this.built = 0; if (now === this) { this.tex(); this.mode(st.m); } });
      addEventListener('learn', () => { this.old = 1; if (now === this) { this.dots(); if (st.m === 'y') this.points(); } });
      let sc = 0; addEventListener('scroll', () => { if (now !== this) return; clearTimeout(sc); sc = setTimeout(() => { if (now === this && st.m === 'f') { st.y = Math.round(scrollY); st.at = this.at(); save(); } }, 250); }, { passive: true });
    },
    // 要点：一章的主干站排在一屏，一站一句话
    points() {
      const st = this.st, B = this.Y;
      if (!B.firstChild) {
        B.append(el('div', 'ctl', `<div class="strip" role="group" aria-label="看哪一章">${App.CH.map(c => `<button type="button" data-pc="${c.n}">${c.n ? c.n + ' ' : ''}${c.short}</button>`).join('')}</div><div class="line"><button class="tick" type="button" data-ph><i></i>遮住说明</button><button class="tick" type="button" data-pw><i></i>没掌握的</button></div>`), el('p', 'say'), el('div', 'pts')); $('.say', B).setAttribute('role', 'status');
        B.addEventListener('click', e => {
          const b = e.target.closest('button'); if (b) { if (b.dataset.pc) st.pc = +b.dataset.pc; else if ('ph' in b.dataset) st.ph = st.ph ? 0 : 1; else if ('pw' in b.dataset) st.pw = st.pw ? 0 : 1; else if ('pall' in b.dataset) st.pw = 0; else return; this.points(); this.save(); const y = $('.ctl', B).offsetTop; if (scrollY > y && !('ph' in b.dataset)) scrollTo(0, y); return; }
          const li = e.target.closest('li'); if (li && st.ph && !e.target.closest('a')) li.classList.toggle('open');
        });
        B.addEventListener('keydown', e => { const li = e.target.closest('li'); if (li && st.ph && e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); li.classList.toggle('open'); } });
      }
      const n = st.pc, c = App.CH[n]; let all = 0, k = 0, red = 0;
      const h = c.secs.map(s => {
        const a = s.nodes.filter(id => /^(core|main)$/.test(G.nodes[id].tier)); all += a.length; const bad = id => { const x = App.learn.node(id); return x && x.bad > 0; }, v = a.filter(id => !st.pw || !known(id)); k += v.length; const w = v.filter(bad); red += w.length;
        return v.length ? `<section><h2><a href="#${s.id}">${esc(s.short)}</a></h2><ul>${w.concat(v.filter(id => !bad(id))).map(id => `<li${bad(id) ? ' class="wrong"' : ''}${st.ph ? ' tabindex="0"' : ''}><h3><a href="#${id}">${App.titleH(id)}</a></h3><p>${App.f(plain(texOf(G.nodes[id].note || '')).replace(/\^\(([^()]*)\)/g, '^{$1}').replace(/\^([−-]?(?:Δp[HM]′?|[a-z])(?![a-z]))/g, '^{$1}').replace(/AmBn/g, 'A_{m}B_{n}'))}</p></li>`).join('')}</ul></section>` : '';
      }).join(''), err = App.learn.wrong().filter(q => { const m = App.learn.index[q]; return m && App.chapOf(m.sec) === n; }).length;
      $$('[data-pc]', B).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.pc === n))); $('[data-ph]', B).setAttribute('aria-pressed', String(!!st.ph)); $('[data-pw]', B).setAttribute('aria-pressed', String(!!st.pw)); const strip = $('.strip', B), on = $('[aria-pressed="true"]', strip); strip.scrollLeft = on.offsetLeft - strip.clientWidth / 2 + on.offsetWidth / 2;
      $('.say', B).innerHTML = !k ? `这一章的 ${all} 站都过关了。<button class="txt" type="button" data-pall>看全部</button>` : `${st.ph ? '看着名字自己说一遍，再点一下揭开。' : ''}${st.pw ? `还剩 ${k} 站，一共 ${all} 站` : `${k} 站，点名字进书`}${red ? `。圈出来的 ${red} 站答错过` : ''}`;
      const P0 = $('.pts', B); P0.dataset.hide = st.ph; P0.innerHTML = h + `<div class="go"><h2>过完一遍</h2><p class="row"><a class="stamp" href="#${n ? 'quiz-c' + n : 'quiz-' + c.secs[0].id}">做${n ? '这一章' : '地基'}的题</a>${err ? `<a class="box-b" href="#quiz-wrong-c${n}">错题本，这一章 ${err} 道</a>` : ''}<a class="box-b" href="#quiz-mock">照小测规格来一份</a></p></div>`;
    },
    // 常数：把书里那几张表搬过来，不另抄一份，两处的数字就不会不一样
    async consts() {
      const C = this.C, st = this.st; if (this.built) return this.sift(); if (!C.firstChild) { C.append(el('div', 'ctl', '<label class="sf"><canvas data-icon="find" aria-hidden="true"></canvas><input class="field" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="打 Ag、铁、0.771，只留这几行" aria-label="在常数表里筛"></label>'), el('p', 'say', '做课本习题以课本附录为准，考试照卷子给的数。'), el('div', 'cts')); $('input', C).addEventListener('input', () => this.sift()); Ink.icons(C); }
      const out = $('.cts', C); if (!out.firstChild) out.innerHTML = '<p class="wt" role="status">正在从书里取表……</p>'; const my = this.job = (this.job || 0) + 1;
      try { this.src = this.src || await Promise.all(['s52-dissociation', 's61-ksp', 's73-potential', 's84-stability', 's85-titration'].map(App.sec)); await App.katex().catch(() => 0); } catch (e) { out.innerHTML = '<p class="wt">表没有取下来，可能是网断了。<button class="txt" type="button">再取一次</button></p>'; $('button', out).onclick = () => { out.innerHTML = ''; this.consts(); }; return; }
      if (my !== this.job) return; const doc = this.src.map(s => new DOMParser().parseFromString(s.html, 'text/html')), num = c => { const m = /[-−]?\d+(?:\.\d+)?/.exec(c.textContent); return m ? +m[0].replace('−', '-') : 0; };
      const grid = t => { const R = [...t.rows].map(() => []); [...t.rows].forEach((r, i) => { let j = 0; [...r.cells].forEach(c => { while (R[i][j]) j++; for (let a = 0; a < (c.rowSpan || 1); a++) for (let b = 0; b < (c.colSpan || 1); b++) if (R[i + a]) R[i + a][j + b] = c; j += c.colSpan || 1; }); }); return R; };
      const pairs = (R, k) => { const o = []; for (let i = 1; i < R.length; i++) for (let j = 0; j < R[i].length; j += k) if (R[i][j].textContent.trim()) o.push(R[i].slice(j, j + k)); return o; }, tag = (h, c) => c && c.textContent.trim() ? `<span class="nw">${h.innerHTML} ${c.innerHTML}</span>` : '',
        // 一行一种：名字下面写小字，右边写常数。up 为 1 时各级常数竖着排在右边，最后一列放在下面；为 -1 时反过来
        steps = (R, up) => R.slice(1).map(r => { const H = R[0], z = r.length - 1, mid = r.slice(1, z).map((c, j) => tag(H[j + 1], c)).filter(Boolean), end = tag(H[z], r[z]); const e = document.createElement('i'), v = document.createElement('i'); e.innerHTML = `${r[0].innerHTML}<small>${up > 0 ? end : mid.join('')}</small>`; v.innerHTML = up > 0 ? mid.join('') : r[z].innerHTML; return [e, v]; }), across = R => { const o = []; for (let i = 0; i + 1 < R.length; i += 2) for (let j = 1; j < R[i].length; j++) if (R[i][j].textContent.trim()) o.push([R[i][j], R[i + 1][j]]); return o; };
      const K = [[0, 'def-ka', '弱酸的 $K_{\\mathrm a}$，298 K', R => pairs(R, 3), '第二列是 $\\mathrm pK_{\\mathrm a}$。共轭碱的 $K_{\\mathrm b}$ 等于 $K_{\\mathrm w}$ 除以这里的 $K_{\\mathrm a}$。'], [0, 'prop-stepwise-ka', '多元酸的各级常数', R => steps(R, 1), '从上到下是第一级、第二级、第三级。'], [1, 'def-ksp', '溶度积 $K_{\\mathrm{sp}}$，298 K', R => pairs(R, 2)], [2, 'def-electrode-potential', '标准电极电势 $\\ph\\st/\\mathrm V$，从低到高', R => pairs(R, 2).sort((a, b) => num(a[1]) - num(b[1])), '298 K，没注明的都是酸性溶液。'], [2, 'def-conditional-potential', '条件电极电势 $\\ph^{\\ominus\\prime}/\\mathrm V$', R => pairs(R, 3)], [3, 'def-stability-constant', '配离子的稳定常数，25 ℃', R => steps(R, -1), '右边是 $K_{\\text{稳}}$，下面一行是各级累积常数的对数。'], [4, 'prop-edta-complex', 'EDTA 配合物的 $\\lg K_{\\mathrm{MY}}$', across], [4, 'form-alpha-y-h', '酸效应系数 $\\lg\\alpha_{\\mathrm{Y(H)}}$', across, '左边是 pH。']];
      out.innerHTML = ''; const inner = c => (c ? c.innerHTML : ''); K.forEach(([d, id, t, f, say], i) => { const host = doc[d].getElementById(id), tb = host && $('table', host); if (!tb) return; const R = grid(tb); out.append(el('section', f ? 'k' + i : 'wide', `<h2><span>${t}</span><a href="#${id}">出处</a></h2>${say ? `<p class="say">${say}</p>` : ''}${f ? `<ul>${f(R).map(r => `<li>${r.map((c, j) => j ? `<b>${inner(c)}</b>` : `<span>${inner(c)}</span>`).join('')}</li>`).join('')}</ul>` : `<div class="tb"><table>${tb.innerHTML}</table></div>`}`)); });
      // 筛的时候比的是写法里的字，先记下来再排版
      this.rows = $$('li, .wide tr', out).filter(r => !$('th', r) || $('td', r)).map(e => { const raw = e.textContent.replace(/\\(?:ch|unit|mathrm|text|rightleftharpoons|to|times|dfrac|frac)(?![a-z])/g, ' ').replace(/\\e(?![a-z])/g, 'e'); const s = e.closest('section'); return { e, raw: raw.replace(/[_^{}$\\\s]/g, ''), h: fold(raw), s: fold($('h2 span', s).textContent.replace(/\\(?:mathrm|text|lg)/g, ' ')) + ({ k0: ' ka 解离常数 电离常数', k1: ' ka 解离常数 电离常数', k4: ' 条件电势', k3: ' 标准电势' }[s.className] || '') }; }); this.built = 1; App.texNow(out); this.sift();
    },
    sift() {
      const q = $('input', this.C).value.trim(), out = $('.cts', this.C); if (!this.rows) return; const need = q.split(/\s+/).filter(Boolean).map(t => { const c = named(t); return c ? r => /^[^A-Z]/.test(t) && r.raw.includes(t) || c.every(x => x.test(r.raw)) : (f => r => has(r.h, f) || /^\D./.test(t) && has(r.s, f))(terms(t)[0] || [fold(t)]); }); let k = 0;
      this.rows.forEach(r => { const ok = need.every(f => f(r)); r.e.hidden = !ok; if (ok) k++; }); $$('section', out).forEach(s => { s.hidden = !!q && !this.rows.some(r => !r.e.hidden && s.contains(r.e)); });
      let no = $('.nil', out); if (!k && !no) { no = el('p', 'wt nil'); out.prepend(no); } if (no) { no.hidden = !!k; no.textContent = `这几张表里没有“${q}”。书里只收了例题和习题用到的，别的查课本附录。`; }
    },
    dots() { this.old = 0; this.arts.forEach(({ e, x }) => { const d = $('.dot', e), n = el('div', '', DOT(x.id)).firstChild; if (d.className !== n.className) d.replaceWith(n); }); this.show(); },
    // 公式一段一段排，看得见的先排。排版库没下来就先放纯文字
    tex() {
      cancelAnimationFrame(this.raf); if (!window.katex) { this.arts.forEach(a => { if (!a.done && !a.plain) { a.plain = 1; $('.eq', a.e).innerHTML = `<p class="pl">${esc(plain(G.nodes[a.x.id].note))}</p>`; } }); if (!this.warn) { this.warn = el('p', 'miss', '公式的排版没有加载下来，先给文字写法。<button class="txt" type="button" data-tx>再试一次</button>'); this.arts[0].e.closest('.rows').before(this.warn); } return Promise.resolve(); }
      if (this.warn) { this.warn.remove(); this.warn = null; }
      return new Promise(ok => { const q = this.arts.filter(a => !a.done && !a.e.hidden).concat(this.arts.filter(a => !a.done && a.e.hidden)), step = () => { const t = performance.now(); while (q.length && performance.now() - t < 9) { const a = q.shift(), b = $('.eq', a.e); if (a.plain) { a.plain = 0; b.innerHTML = a.x.f.map(() => '<p></p>').join(''); } $$('p', b).forEach((p, i) => setTex(p, a.x.f[i])); a.done = 1; } if (q.length) this.raf = requestAnimationFrame(step); else ok(); }; step(); });
    },
    again() { App.katex().then(() => { if (now === this) this.tex(); }, () => App.toast('还是没有加载下来，等有网再试')); },
    enter({ back, again }) {
      const ask = App.sheetAt, st = this.st; App.sheetAt = null; if (ask) { if (/^[fyc]$/.test(ask.m)) st.m = ask.m; if (App.CH[ask.ch]) { if (st.m === 'y') st.pc = ask.ch; else if (FORM.some(x => App.chapOf(x.id) === ask.ch)) st.ch = ask.ch; } this.save(); }
      const w = this.mode(st.m); if (st.m !== 'f') { this.been = 1; if (this.old) this.dots(); if (st.m === 'c' && ask) { $('input', this.C).value = ask.q || ''; this.sift(); } return Promise.resolve(w).then(() => undefined); }
      this.show(); if (this.old) this.dots(); const y = this.st.y, first = !this.been; this.been = 1; const p = this.tex(); this.centre(); if (first && !again && y > 200) { p.then(() => { if (now === this && scrollY < 40) this.place(y); }); return p.then(() => true); } },
    // 停在哪一条、离屏幕顶多远。没露面的条目不排版，高度是估的，重新打开时按条目找，不按像素找
    at() { const a = this.arts.find(a => !a.e.hidden && a.e.getBoundingClientRect().bottom > 120); return a ? [a.x.id, Math.round(a.e.getBoundingClientRect().top)] : 0; },
    place(y) { const at = this.st.at, a = at && this.arts.find(a => a.x.id === at[0] && !a.e.hidden); if (!a) return scrollTo(0, y); let n = 5; const go = () => { if (now !== this) return; scrollBy(0, a.e.getBoundingClientRect().top - at[1]); if (--n) requestAnimationFrame(go); }; go(); },
    leave() { cancelAnimationFrame(this.raf); this.save(); }, ink() { this.centre(); if (this.C.firstChild) Ink.icons(this.C); }
  };
  const list = k => { const a = LS.get(k, []); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; };
  const plain = s => App.set.phi ? s : s.replace(/φ/g, 'E');

  /* ====================================================================== 搜索 ====================================================================== */
  const EL = 'H氢He氦Li锂Be铍B硼C碳N氮O氧F氟Ne氖Na钠Mg镁Al铝Si硅P磷S硫Cl氯Ar氩K钾Ca钙Sc钪Ti钛V钒Cr铬Mn锰Fe铁Co钴Ni镍Cu铜Zn锌Ga镓Ge锗As砷Se硒Br溴Kr氪Rb铷Sr锶Y钇Zr锆Nb铌Mo钼Tc锝Ru钌Rh铑Pd钯Ag银Cd镉In铟Sn锡Sb锑Te碲I碘Xe氙Cs铯Ba钡La镧Ce铈Pr镨Nd钕Pm钷Sm钐Eu铕Gd钆Tb铽Dy镝Ho钬Er铒Tm铥Yb镱Lu镥Hf铪Ta钽W钨Re铼Os锇Ir铱Pt铂Au金Hg汞Tl铊Pb铅Bi铋Po钋At砹Rn氡Fr钫Ra镭Ac锕Th钍Pa镤U铀Np镎Pu钚Am镅Cm锔Bk锫Cf锎Es锿Fm镄Md钔No锘Lr铹'.match(/[A-Z][a-z]?[^A-Za-z]/g).map((x, i) => ({ s: x.slice(0, -1), n: x.slice(-1), z: i + 1 }));
  const SYM = new Set([...EL.map(e => e.s), 'M', 'A', 'X', 'Ln']);
  /* 工具：解题模板、滴定、盲样、互动图、装置。每行 地址|名字|别名。解题机和滴定台加了新的一种，这里也要添一行 */
  const TOOLS = [
    ['实验台', '', `lab|实验台|烧杯 倒试剂 台子
titr|滴定台|滴定 滴定管 滴定曲线
sleuth|盲样|未知液 定性分析 离子鉴定
rig|装置间|原电池 碘钟 分光光度计 分液漏斗`],
    ['首页抽屉', '', `solve|解题机|计算题 步骤 模板
el|元素周期表|周期表 元素
model|立体模型|分子 轨道 晶胞 晶体 三维 3D`],
    ['刷题', '', `quiz-mock|模拟卷|模考 小测 考试`],
    ['滴定台', 'titr-', `naoh-hcl|NaOH 滴 HCl|酸碱滴定 强碱滴强酸
hcl-naoh|HCl 滴 NaOH|酸碱滴定 强酸滴强碱
naoh-hac|NaOH 滴 HAc|酸碱滴定 强碱滴弱酸 醋酸
hcl-nh3|HCl 滴 NH3|酸碱滴定 强酸滴弱碱 氨水
naoh-h3po4|NaOH 滴 H3PO4|酸碱滴定 多元酸 磷酸
naoh-h2c2o4|NaOH 滴 H2C2O4|酸碱滴定 多元酸 草酸
hcl-na2co3|HCl 滴混合碱|酸碱滴定 双指示剂法 碳酸钠
edta-ca|EDTA 滴 Ca2+|配位滴定 络合滴定 钙指示剂
edta-mg|EDTA 滴 Mg2+|配位滴定 络合滴定 铬黑T
edta-zn|EDTA 滴 Zn2+|配位滴定 络合滴定 二甲酚橙
edta-hard|EDTA 测水的硬度|配位滴定 络合滴定 钙镁
kmno4-fe|KMnO4 滴 Fe2+|氧化还原滴定 高锰酸钾法
kmno4-c2o4|KMnO4 滴 H2C2O4|氧化还原滴定 高锰酸钾法 草酸 标定
k2cr2o7-fe|K2Cr2O7 滴 Fe2+|氧化还原滴定 重铬酸钾法
ce-fe|Ce4+ 滴 Fe2+|氧化还原滴定 铈量法
na2s2o3-i2|Na2S2O3 滴 I2|氧化还原滴定 碘量法 淀粉
agno3-cl|AgNO3 滴 Cl−（莫尔法）|沉淀滴定 银量法 铬酸钾
scn-ag|NH4SCN 滴 Ag+（佛尔哈德法）|沉淀滴定 银量法 铁铵矾
scn-cl|NH4SCN 返滴 Cl−（佛尔哈德法）|沉淀滴定 银量法 返滴定`],
    ['盲样', 'sleuth-', `bottles|五瓶没贴标签|互相倒
cation|一种阳离子|未知液 鉴定
anion|一种阴离子|未知液 鉴定
ag|银组|阳离子分组 盐酸组
ca|钙组和易溶组|阳离子分组
cu|铜组|阳离子分组 硫化氢
fe|铁组|阳离子分组 硫化铵
cations|阳离子混合|未知液 分离 鉴定
anions|阴离子混合|未知液 分离 鉴定
full|综合|未知液 分离 鉴定`],
    ['装置', 'rig-', `cell|原电池|电动势 盐桥 电极电势 铜锌电池
syringe|针筒里的 NO2|二氧化氮 平衡移动 压强 颜色
clock|碘钟|反应速率 浓度 温度
spectro|分光光度计|吸光度 朗伯 比尔 工作曲线
funnel|分液漏斗|萃取 分配比`],
    ['解题机', 'solve-', `gas-law|理想气体状态方程|pV=nRT 压强 压力 体积 物质的量 气体
gas-mass|气体的质量和摩尔质量|称量 pVM=mRT 分子量 相对分子质量
gas-density|气体密度|pM=ρRT 分子量
gas-partial|混合气体的分压|道尔顿 分压定律 总压 摩尔分数
gas-mix|两瓶气体连通以后|混合 活塞 打开 连通 玻意耳
gas-water|排水集气|排水法 饱和蒸气压 水面上收集 氢气 氧气
conc-basic|配溶液要称多少|c=n/V 物质的量浓度 称取 溶解 定容 m=cVM
conc-convert|浓度换算|密度 浓硫酸 浓盐酸 百分浓度 c b x w
dilute|稀释|稀释 配制 浓硫酸 量取 c1V1=c2V2
mix-conc|两份同种溶液混合|混合 配制 体积加和 十字交叉
bp-up|沸点升高|依数性 沸点 Tb Kb
fp-down|凝固点降低|依数性 凝固点 冰点 Tf Kf 防冻液
molar-mass|由依数性求摩尔质量|分子量 相对分子质量 冰点 渗透压 血红蛋白 蛋白质
osmotic|渗透压|Π=cRT 等渗 生理盐水 渗透浓度
vapor-low|溶液的蒸气压|拉乌尔 蒸气压下降 摩尔分数
vant-i|电解质的 i 和解离度|校正系数 范特霍夫因子 电解质 解离度
sol-micelle|AgI 溶胶带什么电|胶团结构式 胶粒 聚沉 KI AgNO3 电泳
first-law|热力学第一定律|热力学能 内能 做功 吸热 体积功
extent|反应进度|反应进度 ξ 计量数
dh-du|ΔH 和 ΔU 互换|等容 等压 反应热 弹式量热计 Qp Qv
dh-form|由生成焓求反应焓|标准摩尔生成焓 反应热 焓变 燃烧 ΔfH
dh-comb|由燃烧焓求反应焓|标准摩尔燃烧焓 ΔcH 燃烧热
dh-bond|由键能估算反应焓|键能 断键 成键
hess|盖斯定律和多重平衡|方程式相加 热化学方程式 K 相乘 组合
ds-rxn|反应的标准熵变|熵 S ΔrS 混乱度
dg-all|反应的 ΔG、K 和转变温度|吉布斯 自发 分解温度 最低温度 方向 转化温度
dg-t|ΔG = ΔH − TΔS|吉布斯 转变温度 自发 高温 低温
k-dg|ΔG° 和 K° 互求|ΔG=-RTlnK 平衡常数
q-dir|Q 和 K 判断方向|反应商 等温方程 平衡移动 方向
eq-comp|平衡组成|三段式 三行表 转化率 一元二次方程 平衡浓度 平衡分压 ICE
k-from|由平衡组成求 K|三段式 转化率 实验平衡常数 解离度
vant-hoff|K 随温度变（范特霍夫方程）|两点式 平衡常数 温度
rate-order|初速率法定级数和 k|反应级数 速率方程 质量作用定律 初始速率
first-order|一级反应|半衰期 放射性 衰变 药物 ln(c0/c)=kt
arrhenius|活化能（阿仑尼乌斯两点式）|阿伦尼乌斯 Ea 速率常数 温度
temp-coef|范特霍夫规则（温度系数）|温度系数 γ 每升高10度 2到4倍
catalyst|催化剂让反应快多少|活化能 催化 倍数 逆反应
rate-change|浓度变了，速率变几倍|质量作用定律 体积缩小 压缩 速率方程
rydberg|氢光谱：里德伯公式|氢原子光谱 巴耳末 莱曼 跃迁 波长 谱线
photon|光子的能量、频率和波长|E=hν 光子 波长 频率 键能对应的波长
bohr|玻尔半径、能级和电离能|玻尔 电离能 He+ Li2+ 类氢离子
de-broglie|德布罗意波长|波粒二象性 物质波 不确定原理 测不准
e-config|电子排布式和周期表位置|核外电子排布 价电子构型 未成对电子 周期 族 区 半充满
slater|屏蔽常数和有效核电荷|斯莱特 Slater 屏蔽效应 有效核电荷 Z*
vsepr|分子的空间构型（VSEPR）|价层电子对互斥 杂化 键角 极性 空间构型
radius-ratio|半径比判断晶体类型|配位数 NaCl型 CsCl型 ZnS型 离子半径
born-haber|玻恩–哈伯循环|晶格能 升华焓 电离能 电子亲和能 NaCl MgCl2
cell-density|晶胞和密度|晶胞参数 阿伏伽德罗常数 金属半径 空间利用率 立方晶系
dipole|键矩和分子偶极矩|偶极矩 极性 水 键矩
dev|平均偏差和标准偏差|偏差 精密度 准确度 相对标准偏差 变异系数 RSD 误差
ci|平均值的置信区间|t 分布 置信度 μ
q-test|Q 检验|可疑值 离群值 取舍 舍弃
grubbs|格鲁布斯检验（G 检验）|Grubbs 可疑值 离群值 取舍 T检验
four-d|4d̄ 法|4d 可疑值 取舍 四倍平均偏差
t-mu|t 检验：和标准值比|显著性检验 系统误差 标准样品
t-two|t 检验：两组结果比|F 检验 显著性检验 两种方法 两个分析人员 合并标准偏差
sig-round|有效数字修约和运算|四舍六入五成双 有效位数 保留 计算
standardize|标定标准溶液|基准物质 邻苯二甲酸氢钾 碳酸钠 硼砂 草酸 称量范围
titer|滴定度|T 滴定度 g/mL 铁 重铬酸钾
direct-w|直接或间接滴定求含量|质量分数 含量 高锰酸钾法 测钙 间接滴定 取一部分
back-titr|返滴定|回滴 剩余 碳酸钙 石灰石 过量
factor|换算因数|质量分数换算 氧化物 化学因数 换算系数 重量法
error-prop|误差的传递|误差传递 方差 标准偏差 极值误差
sampling|取样量和缩分次数|切乔特 四分法 缩分 矿石 采样
min-sample|称样量和体积的下限|称量误差 千分之一 0.2 g 20 mL
ph-strong|强酸、强碱溶液的 pH|盐酸 氢氧化钠 pH pOH 稀溶液
ph-weak-acid|一元弱酸的 pH|醋酸 HAc 解离度 最简式 近似式 氢离子浓度
ph-weak-base|一元弱碱的 pH|氨水 NH3 pOH 弱碱 氢氧根
ph-salt|盐溶液的 pH（水解）|盐类水解 NaAc NH4Cl 水解常数 共轭 醋酸钠 氯化铵
ph-poly|多元酸、多元碱的 pH|二元酸 三元酸 碳酸 碳酸钠 磷酸 硫化钠
ph-ampho|两性物质的 pH|NaHCO3 NaH2PO4 Na2HPO4 NH4Ac 酸式盐 弱酸弱碱盐
ph-buffer|缓冲溶液的 pH|缓冲 pH 共轭酸碱对 HAc-NaAc NH3-NH4Cl 亨德森
buffer-add|缓冲溶液加强酸强碱以后|缓冲 加酸 加碱 稀释 pH 变化
buffer-prep|配制缓冲溶液|缓冲 配缓冲 部分中和 取多少毫升
buffer-cap|缓冲容量|缓冲容量 β 缓冲能力 最大
common-ion|同离子效应|同离子效应 解离度 醋酸钠 抑制解离
delta|分布系数|分布分数 型体 δ 平衡浓度 主要存在形式
ka-kb|共轭酸碱的 Ka 和 Kb|pKa pKb 共轭酸碱对 Kw 换算
dilution-law|解离度和稀释定律|解离度 α 稀释 电离度
ph-mix|混合溶液的 pH|混合 强酸 弱酸 强碱 弱碱 中和 HCl HAc NaOH NH3
titr-key|滴定曲线和选指示剂|关键点 滴定突跃 化学计量点 指示剂 酚酞 甲基橙 能否准确滴定
titr-err|酸碱滴定的终点误差|滴定误差 终点误差 Et 指示剂误差
titr-poly|多元酸能不能分步滴定|分步滴定 磷酸 草酸 碳酸钠 突跃个数 第一计量点
mix-alkali|混合碱（双指示剂法）|混合碱 双指示剂 NaOH Na2CO3 NaHCO3 酚酞 甲基橙
kjeldahl|氮的测定（凯氏定氮、甲醛法）|凯氏定氮 蛋白质 铵盐 甲醛法 硼酸 蒸馏法 氮含量
indicator|指示剂的颜色|甲基橙 酚酞 变色范围 变色点 理论变色点
ksp-s|溶度积和溶解度互算|溶解度 Ksp 饱和溶液
ksp-common|同离子效应：有共同离子时的溶解度|共同离子 溶度积
ksp-mix|两种溶液混合有没有沉淀|离子积 Q 混合 沉淀生成 残留
ksp-frac|分步沉淀：谁先沉淀，能不能分开|分步 先沉淀 分离 残留
ksp-oh|氢氧化物开始沉淀和沉淀完全的 pH|氢氧化物 pH 分离 Fe Mg
oh-buffer|用铵盐控制氢氧化物不沉淀|氯化铵 氨水 缓冲 Mg(OH)2
sulfide-ph|硫化物沉淀时怎样控制酸度|硫化氢 硫化物 ZnS MnS 酸度
ksp-convert|沉淀的转化|转化 碳酸钠 BaSO4 CaSO4
acid-dissolve|沉淀溶于强酸：平衡常数和要多浓的酸|硫化物 盐酸 溶解 氢氧化物
ksp-acid-s|酸效应：弱酸盐沉淀在某个 pH 的溶解度|条件溶度积 分布系数 草酸钙
mohr|莫尔法：硝酸银滴定氯或溴|沉淀滴定 银量法 硝酸银 铬酸钾
mohr-ind|莫尔法的指示剂用量|铬酸钾 指示剂 pAg 终点
volhard|佛尔哈德法：硫氰酸铵滴定|返滴定 硫氰酸铵 铁铵矾 银量法
fajans|法扬司法：吸附指示剂|荧光黄 曙红 吸附指示剂 银量法
ag-curve|沉淀滴定曲线：pAg 和突跃|滴定曲线 pAg 突跃 计量点
gravimetry|重量分析：换算因数和含量|换算因数 称量形式 BaSO4 Fe2O3 AgCl
oxid|求氧化数|氧化态 化合价
balance|氧化还原方程式配平|配平 半反应法 离子电子法 氧化数法 方程式
nernst|能斯特方程：电极电势|电极电势 能斯特 浓度 酸度
e-ppt|生成沉淀后的电极电势，由电势求溶度积|AgCl/Ag CuI Ksp 沉淀 电势
e-cplx|生成配合物后的电极电势，由电势求稳定常数|配离子 稳定常数 银氨 铁氰化钾
cell|原电池：电动势、电池符号和电池反应|电池 正极 负极 盐桥 电池符号 吉布斯
redox-dir|判断氧化还原反应的方向|方向 自发 电动势 酸度
redox-k|由标准电动势求平衡常数|lgK 平衡常数 E° 反应程度
ka-e|用氢电极测弱酸的解离常数|氢电极 Ka pH 测定
latimer|元素电势图：求未知电对的电势|拉蒂默图 电势图 锰 跨步
disp|歧化反应的判断|歧化 归中 右边电势 左边电势
cond-e|条件电极电势|条件电势 副反应系数 介质
redox-sp|氧化还原滴定：计量点电势和突跃|化学计量点 突跃 指示剂 终点误差 条件电势
redox-curve|氧化还原滴定曲线上的一点|滴定曲线 滴定分数 电势
kmno4-std|高锰酸钾溶液的标定|标定 草酸钠 基准物质
na2s2o3-std|硫代硫酸钠溶液的标定|标定 碘量法 重铬酸钾 碘酸钾
kmno4|高锰酸钾法测含量|铁 双氧水 钙 高锰酸钾
k2cr2o7|重铬酸钾法测铁|铁矿 SnCl2 HgCl2 二苯胺磺酸钠
cu-iodo|碘量法测铜|铜合金 胆矾 CuI KSCN
iodometry|碘量法测其他物质|有效氯 漂白粉 维生素C 直接碘量法 间接碘量法
dichromate-c|重铬酸钾标准溶液的浓度和滴定度|直接配制 滴定度 T 基准物质
cod|化学需氧量 COD|水样 COD 耗氧量 返滴定 硫酸亚铁铵
redox-titr|任意氧化还原滴定：由方程式定计量关系|计量关系 数电子 滴定计算
cplx-free|配位平衡：游离金属离子的浓度|稳定常数 铜氨 银氨 游离
cplx-dissolve|沉淀溶在配体里：溶解度，要多浓的配体|银氨 AgCl 氨水 溶解度 硫代硫酸钠 定影
cplx-ppt|配离子溶液里会不会出沉淀|银氨 氯离子 沉淀 掩蔽
cplx-dist|配离子的分布系数|累积稳定常数 分布分数 逐级
alpha-y|EDTA 的酸效应系数|EDTA αY(H) 酸效应 林邦
alpha-m|金属离子的副反应系数|αM 氨缓冲 羟基配合物
cond-k|条件稳定常数，能不能准确滴定|lgK' EDTA 条件稳定常数 判据
min-ph|EDTA 滴定的最低 pH 和最高 pH|酸效应曲线 林邦曲线 最高酸度 最低 pH
edta-curve|EDTA 滴定曲线：计量点的 pM 和突跃|pCa pZn 计量点 突跃 滴定曲线
edta-err|EDTA 滴定的终点误差|林邦误差公式 铬黑T 指示剂 终点误差
edta-select|两种金属离子能不能分别滴定|选择性 掩蔽 控制酸度 Bi Pb
edta-std|EDTA 溶液的标定|标定 基准物质 氧化锌 碳酸钙
edta-back|EDTA 直接滴定、返滴定和置换滴定|铝 返滴定 置换滴定 直接滴定 锌标准溶液
edta-seq|连续滴定：调 pH 分别测两种金属|铋 铅 铁 铝 连续滴定 二甲酚橙
hardness|水的硬度，钙和镁的含量|硬度 德国度 钙镁 铬黑T 钙指示剂
magnetic|磁矩和未成对电子，内轨还是外轨|磁矩 玻尔磁子 高自旋 低自旋 杂化
cfse|晶体场稳定化能，高自旋还是低自旋|CFSE 分裂能 成对能 八面体 四面体 t2g eg
beer|朗伯–比尔定律|吸光度 透光率 摩尔吸光系数 比色
photo-err|读数误差引起的浓度误差|0.434 示差法 误差 参比
calib|工作曲线：最小二乘回归求浓度|标准曲线 工作曲线 线性回归 相关系数
two-comp|两种组分同时测定：解联立方程|双组分 联立方程 加和性 重叠
diff-photo|示差分光光度法求浓度|示差法 高含量 参比溶液
ph-electrode|玻璃电极测 pH：两次测量法和两点校准|pH 计 玻璃电极 定位 标准缓冲溶液 甘汞电极
std-add|标准加入法（离子选择性电极）|氟离子电极 标准加入 TISAB 离子选择性电极
ise-direct|离子选择性电极：由标准溶液求浓度|直接电位法 离子选择性电极 比较法
pot-titr|电位滴定：二阶导数法求终点|电位滴定 二阶微商 内插 终点
nikolsky|干扰离子引起的误差|选择性系数 K_ij 碱差 尼科尔斯基
aas-add|原子吸收：标准加入法外推|原子吸收 标准加入 外推 AAS
aas-sens|原子吸收的特征浓度和检出限|灵敏度 检出限 特征浓度 0.0044
plates|塔板数、塔板高度和容量因子|柱效 理论塔板数 有效塔板数 色谱 容量因子
resolution|分离度，要多长的柱子|分离度 柱长 选择因子 r21 基线分离
res-eq|分离度基本方程：需要多少塔板|柱效 选择因子 塔板数 分离度基本方程
chrom-norm|色谱归一化法|归一化 峰面积 校正因子
chrom-is|色谱内标法和外标法|内标 外标 校正因子 峰面积
van-deemter|范第姆特方程：最佳流速|速率理论 板高 流速 涡流扩散
extract|萃取率和分配比|萃取 分配比 D 萃取率 相比
extract-n|分几次萃取|多次萃取 少量多次 连续萃取
dist-ph|弱酸的分配比随 pH 的变化|苯甲酸 分配系数 KD 弱酸萃取
sep-factor|萃取的分离因数|β 分离因数 分离系数
chelate|螯合物萃取：分配比和 pH|8-羟基喹啉 双硫腙 萃取常数 pH1/2
ion-ex|离子交换树脂：交换容量和始漏量|树脂 交换容量 始漏点 去离子水
rf|比移值和分配系数|Rf 纸层析 薄层层析 比移值
recovery|沉淀分离的回收率和分离因数|回收率 分离因数 再沉淀 氢氧化物 共沉淀`]
  ].flatMap(([w, pre, l]) => l.split('\n').map(x => { const [id, t, kw] = x.split('|'); return { to: pre + id, t: raise(t), w, kw: kw || '' }; })).concat((G.w || []).map(([id, s, t]) => ({ to: 'rig-w-' + id, t, w: /^练手/.test(t) ? '练手题' : '互动图', kw: App.title(s) })), [
    { to: 'sheet', m: 'c', t: '常数表', w: '公式页', kw: '附录 溶度积表 Ksp 标准电极电势表 电势表 解离常数表 电离常数表 Ka 稳定常数表 酸效应系数表 数据表 查表' }, { to: 'sheet', m: 'y', t: '每章要点', w: '公式页', kw: '考前 复习 总结 知识点 提纲' }, { to: 'sheet', m: 'f', t: '公式表', w: '公式页', kw: '公式 公式大全 背公式' }]).map(x => Object.assign(x, { f: fold(x.t), h: fold(x.w + ' ' + x.t + ' ' + x.kw), k: x.kw.split(' ').map(fold) }));
  const TRY = ['Fe3+', 'H2SO4', 'Ksp', 'pH', 'φ', '缓冲溶液', '银氨'], KEY = [['page', '课本'], ['tool', '工具'], ['node', '站'], ['form', '公式'], ['sec', '节'], ['rea', '试剂'], ['exp', '实验'], ['el', '元素'], ['ft', '正文']];
  P.search = {
    init(box) {
      const bar = App.bar({ title: '搜索', back: 1, right: ['<a class="txt" href="#map">依赖图</a>', '<a class="txt" href="#sheet">公式</a>'] }), top = el('div', 'stop', '<label class="sf"><canvas data-icon="find" aria-hidden="true"></canvas><input class="field" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="站名、公式、试剂、正文" aria-label="搜索全书"><button class="ib" type="button" data-clr aria-label="清空" hidden><canvas data-icon="close"></canvas></button></label><div class="strip" hidden></div>'), out = el('div', 'res'); out.setAttribute('aria-live', 'polite'); box.append(bar, top, out);
      const inp = this.inp = $('input', top), strip = $('.strip', top), clr = $('[data-clr]', top); App.keep(inp, 'search'); this.D = { ft: null, rea: null, exp: null, book: null }; this.cap = {}; let tm = 0, last = null;
      const remember = () => { const q = inp.value.trim(); if (q.length < 1 || !last || !last.n) return; const a = [q, ...list('hx-finds').filter(x => x !== q && !(q.startsWith(x) && q.length - x.length < 4))].slice(0, 8); LS.set('hx-finds', a); };
      this.remember = remember;
      const empty = () => { const a = list('hx-finds'); return `${a.length ? `<section class="pre"><h2>搜过的</h2><p>${a.map(x => `<button class="chip" type="button" data-q="${esc(x)}">${esc(x)}</button>`).join('')}<button class="txt" type="button" data-forget>清掉</button></p></section>` : ''}<section class="pre"><h2>可以这样打</h2><p>${TRY.map(x => `<button class="chip" type="button" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</p><p class="dim">上标下标照平常的键盘打。几个词隔一个空格，表示都要出现，比如“银 氨水”。打“209页”，找课本那一页讲的是哪一节。</p></section><p class="end">书里的数字和推导核对过两遍，<a href="#audit">改了什么都记在这里</a>。</p>`; };
      // 打 209页、p209 或者光一个数，找课本那一页讲的是哪一节
      const pageOf = raw => {
        const B = this.D.book, m = /^(?:课本|书上?)?\s*(?:第|[pP]\.?)?\s*(\d{1,3})\s*页?$/.exec(raw.normalize('NFKC')), n = m && +m[1]; if (!B || !n) return []; const at = B.qr.filter(q => q[0] === n).map(q => q[2]), code = at.length ? `这一页的二维码：${at.join('，')}` : '', out = G.sections.filter(s => s.p && s.p[0] <= n && n <= s.p[1]).map(s => ({ to: s.id, t: App.title(s.id), s: at.length ? B.qr.filter(q => q[0] === n && q[1] === s.num).map(q => q[2]).join('，') : '', p: s.p })).map(x => (x.s && (x.s = '这一页的二维码：' + x.s), x));
        if (n < 4) out.push({ to: 'book', t: '绪论', s: '讲化学史和学习方法，这里没有单独写', p: [1, 3] });
        for (const k in B.ch) { const c = B.ch[k], nx = B.ch[+k + 1] ? B.ch[+k + 1][0] - 1 : 380, ex = [c[3], Math.max(c[3], nx)], th = [c[2], Math.max(c[2], c[3] - (c[3] > c[2] ? 1 : 0))]; if (n >= ex[0] && n <= ex[1]) out.push({ to: 'quiz-c' + k, t: `第 ${k} 章的${n === c[2] ? '思考题和' : ''}习题`, s: '这里有这一章的题，书上的题可以拍下来问', p: ex }); else if (n >= th[0] && n <= th[1]) out.push({ to: 'quiz-c' + k, t: `第 ${k} 章的思考题`, s: '', p: th }); else if (n === c[0] && !out.length) out.push({ to: 'book', t: `第 ${k} 章的章首页`, s: code, p: [n, n] }); }
        const E = B.end; if (n >= E.附录 && n < E.部分习题参考答案) out.push({ to: 'sheet', m: 'c', t: '附录的数据表', s: '这里的常数表，末位可能和课本不同', p: [E.附录, E.部分习题参考答案 - 1] }); else if (n >= E.部分习题参考答案 && n < E.主要参考书目) out.push({ to: 'ask-photo', t: '部分习题的参考答案', s: '和答案对不上的题，拍下来问', p: [E.部分习题参考答案, E.主要参考书目 - 1] });
        return out;
      };
      const hit = (href, title, sub, tail, attr = '') => `<a class="hit" href="${href}" ${attr}><b>${title}</b>${tail ? `<em>${tail}</em>` : ''}${sub ? `<span>${sub}</span>` : ''}</a>`;
      const find = q => {
        CASE = cased(q); const T = terms(q), raw = q.trim(), R = {}; if (!T.length) return null; const f1 = fold(raw), all = h => T.every(t => has(h, t)); if (!FORM[0].h) FORM.forEach(x => { const n = G.nodes[x.id]; x.h = fold([n.t, n.note, x.f.join(' ').replace(/\\(?:mathrm|frac|text|ch|unit|sqrt|lg|ln|tfrac)\b/g, '').replace(/\\ph/g, 'φ'), x.s.map(s => s.slice(0, 2).join(' ')).join(' ')].join(' ')); x.ft = fold(n.t); });
        R.page = pageOf(raw); const N = findNodes(q); R.form = FORM.filter(x => all(x.h) && (same(G.nodes[x.id].t + ' ' + G.nodes[x.id].note)) || idHit(x.id, T)).map(x => ({ x, s: (all(x.ft) ? 0 : 1) + (all(fold(G.nodes[x.id].note)) ? 0 : 1) })).sort((a, b) => a.s - b.s).map(o => o.x); const inF = new Set(R.form.map(x => x.id)); R.node = N.filter(x => !inF.has(x.id));
        R.tool = TOOLS.filter(x => all(x.h) && same(x.t + ' ' + x.kw)).map((x, i) => ({ x, s: (x.f === f1 ? -1 : x.k.includes(f1) ? 0 : T.every(t => has(x.f, t)) ? 1 : 3) + (x.w === '练手题' ? 1 : 0), i })).sort((a, b) => a.s - b.s || a.i - b.i).map(o => o.x); if (/^[-−]?\d+\.\d+$/.test(raw)) R.tool.unshift({ to: 'sheet', m: 'c', q: raw, t: `在常数表里找 ${raw}`, w: '公式页' });
        R.sec = G.sections.filter(s => same(`${s.title} ${s.short}`) && all(fold(`${s.num} ${s.title} ${s.short} ${App.CH[s.line].full}`)));
        const f0 = T[0][0], pure = /^([A-Za-z]{1,2})(?:\d*[+-])?$/.exec(raw); R.el = EL.filter(e => pure && e.s.toLowerCase() === pure[1].toLowerCase() || raw.includes(e.n) && raw.length <= 3 || raw === String(e.z)); if (R.el.length > 1 && pure && R.el.some(e => e.s === pure[1])) R.el = R.el.filter(e => e.s === pure[1]);
        R.rea = (this.D.rea || []).filter(r => all(r.h) && same(r.raw)).sort((a, b) => (b.nf === f0) - (a.nf === f0) || b.nf.includes(f0) - a.nf.includes(f0)); R.exp = (this.D.exp || []).filter(e => all(e.h) && same(e.raw));
        const skip = new Set(N.map(x => x.id)), ft = this.D.ft; R.ft = ft ? ft.filter(r => all(r.c) && !skip.has(r.a) && same(r.t + ' ' + r.x)).map(r => { let s = 0; T.forEach(t => t.forEach(x => { if (r.ct.includes(x)) s += 6; let i = -1, k = 0; while (k < 8 && (i = r.c.indexOf(x, i + 1)) >= 0) k++; s += k; })); if (r.x.includes(raw)) s += 4; return { r, s }; }).sort((a, b) => b.s - a.s || a.r.i - b.r.i).map(o => o.r) : [];
        R.T = T; R.q = raw; R.n = KEY.reduce((a, [k]) => a + R[k].length, 0); return R;
      };
      const row = {
        page: x => hit('#' + x.to, esc(x.t), esc(x.s), `课本 ${App.pages(x.p)}`, x.m ? `data-m="${x.m}"` : ''),
        tool: (x, T) => hit('#' + x.to, mark(x.t, T), '', x.w, x.m ? `data-m="${x.m}"${x.q ? ` data-cq="${esc(x.q)}"` : ''}` : ''),
        node: (x, T) => { const n = G.nodes[x.id], inT = T.every(t => has(x.f, t)); return hit('#' + x.id, mark(App.plain(x.t), T), inT ? esc(App.title(n.s)) : snip(x.note, T, 60), App.KIND[n.k], `data-peek="${x.id}"`); },
        form: (x, T) => `<a class="hit eqh" href="#${x.id}" data-peek="${x.id}"><b>${mark(App.plain(G.nodes[x.id].t), T)}</b><span class="t" data-f="${x.id}">${esc(plain(G.nodes[x.id].note).slice(0, 60))}</span></a>`,
        sec: (s, T) => hit('#' + s.id, mark(`${s.num ? s.num + ' ' : ''}${s.title}`, T), '', `${s.nodes.length} 站`),
        rea: (r, T) => hit('#lab-r-' + r.id, mark(r.nm, T) + ` <span class="fx">${App.f(r.f || '')}</span>`, esc([r.c ? `${r.c} mol·L⁻¹` : '', r.note || ''].filter(Boolean).join('，')), '拿到实验台'),
        exp: (e, T) => hit('#lab-x-' + e.id, mark(e.t, T), G.sec[e.sec] ? esc(App.title(e.sec)) : '', '去实验台做'),
        el: e => hit('#el-' + e.s, `${e.s} ${e.n}`, `${e.z} 号元素`, '元素周期表'),
        ft: (r, T) => hit('#' + r.a, mark(r.t.replace(/^(\d+\.\d+) (?=\1\.)/, ''), T), snip(plain(r.p || (r.p = raise(r.x))), T, 110), '')
      }, CAP = { page: 4, tool: 3, node: 6, form: 4, sec: 4, rea: 6, exp: 5, el: 3, ft: 12 };
      const draw = this.draw = keep => {
        const q = inp.value; clr.hidden = !q; if (!q.trim()) { last = null; strip.hidden = true; out.innerHTML = empty(); return; } if (!keep) this.cap = {}; const R = last = find(q), D = this.D, T = R.T, wait = !D.ft && !D.fail, sh = document.activeElement;
        strip.hidden = R.n < 1; const f1 = fold, live = KEY.filter(([k]) => R[k].length), top1 = x => x && T.every(t => has(fold(G.nodes[x.id].t), t)); if (live.length > 1 && live[0][0] === 'page' && !/页|^\s*[pP]/.test(R.q)) live.push(live.shift()); const ti = live.findIndex(x => x[0] === 'tool'), t0 = ti >= 0 && R.tool[0]; if (t0 && !t0.q && t0.f !== f1(q) && !t0.k.includes(f1(q)) && !T.every(t => has(t0.f, t))) live.push(live.splice(ti, 1)[0]); const fi = live.findIndex(x => x[0] === 'form'); if (fi > 0 && live[fi - 1][0] === 'node' && top1(R.form[0]) && !top1(R.node[0])) live.splice(fi - 1, 0, live.splice(fi, 1)[0]);          // 公式的名字对上了，站只是正文里提到，公式排前面
         strip.innerHTML = live.map(([k, t]) => `<button type="button" data-j="${k}">${t} ${R[k].length}</button>`).join('');
        out.innerHTML = live.map(([k, t]) => { const c = this.cap[k] || CAP[k], a = R[k]; return `<section data-k="${k}"><h2>${t}<small>${a.length}</small></h2>${a.slice(0, c).map(x => row[k](x, T)).join('')}${a.length > c ? `<button class="more" type="button" data-more="${k}">再看 ${Math.min(30, a.length - c)} 条</button>` : ''}</section>`; }).join('') + (wait ? '<p class="wt">正文还在取，马上就有……</p>' : D.fail ? '<p class="wt">正文没有取下来，可能是网断了。上面的站名、公式和试剂照样能搜。<button class="txt" type="button" data-ft>再取一次</button></p>' : '')
          + (R.n || wait ? (wait || !R.n ? '' : `<p class="end">没有你要的？<button class="txt" type="button" data-ask>拿“${esc(R.q)}”去问</button></p>`) : `<div class="none"><h2>没有找到“${esc(R.q)}”</h2><p>${T.length > 1 ? '这几个词没有一起出现过，少打一个试试。' : /\d\s*页$/.test(R.q) ? '课本最后一项是主要参考书目，从 405 页开始。看看页码是不是打错了。' : '换一个说法，或者只打其中两个字。'}</p><p class="row"><button class="stamp" type="button" data-ask>拿去问</button></p></div>`);
        if (window.katex) $$('[data-f]', out).forEach(e => { const x = FM[e.dataset.f]; e.className = 'q'; setTex(e, x.f[0]); }); if (sh && sh !== document.activeElement && sh === inp) inp.focus({ preventScroll: true });
      };
      inp.addEventListener('input', () => { clr.hidden = !inp.value; clearTimeout(tm); tm = setTimeout(() => { draw(); if (scrollY > 60) scrollTo(0, 0); }, inp.value.length < 2 ? 60 : 110); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { clearTimeout(tm); draw(1); remember(); inp.blur(); } else if (e.key === 'ArrowDown') { const a = $('.hit', out); if (a) { e.preventDefault(); a.focus(); } } });
      out.addEventListener('keydown', e => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const a = $$('.hit', out), i = a.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); const n = i + (e.key === 'ArrowDown' ? 1 : -1); n < 0 ? inp.focus() : a[n] && a[n].focus(); });
      const use = q => { inp.value = q; inp.dispatchEvent(new Event('input')); clearTimeout(tm); draw(); };
      box.addEventListener('click', e => {
        const b = e.target.closest('button,a.hit'); if (!b) return; const d = b.dataset; if (b.matches('.hit')) { if (d.m) App.sheetAt = { m: d.m, q: d.cq }; return remember(); } if (d.q) { use(d.q); remember(); } if (d.more) { this.cap[d.more] = (this.cap[d.more] || CAP[d.more]) + 30; draw(1); } if ('forget' in d) { LS.del('hx-finds'); draw(); } if ('clr' in d) { use(''); inp.focus(); } if ('ft' in d) { this.D.fail = 0; draw(1); this.load(); }
        if ('ask' in d) { remember(); App.ask({ text: inp.value.trim(), send: false }); } if (d.j) { const s = $(`[data-k="${d.j}"]`, out); if (s) scrollTo({ top: s.getBoundingClientRect().top + scrollY - top.offsetHeight - 4, behavior: still() ? 'auto' : 'smooth' }); }
      });
      addEventListener('keydown', e => { if (now === this && e.key === '/' && !$('.veil') && document.activeElement !== inp) { e.preventDefault(); inp.focus(); inp.select(); } });
      addEventListener('set', e => { if (e.detail && e.detail.k === 'phi') { if (now === this) draw(1); else this.old = 1; } });
    },
    // 试剂、实验先到先用；正文大，最后取，折写法也切开做
    load() {
      const D = this.D, again = () => { if (now === this && this.inp.value.trim()) { const y = scrollY; this.draw(1); if (y) scrollTo(0, y); } };
      if (!D.rea) App.chem().then(C => { const S = C.D || window.ChemData, comp = S.comp || {}; D.rea = S.reagent.map(r => { const raw = [r.nm, r.f, Object.keys(r.of || {}).filter(k => r.id === 'HCl' || k !== 'H' || r.cat === '酸').map(k => comp[k] ? comp[k].f + ' ' + comp[k].nm : '').join(' ')].join(' '); return Object.assign({ nf: fold(r.f || '') }, r, { raw, h: fold(raw + ' ' + r.id) }); }); again(); }).catch(() => { });
      if (!D.book) App.data('book').then(b => { D.book = b; again(); }).catch(() => { });
      if (!D.exp) App.data('exps').then(a => { D.exp = (a || []).map(e => { const raw = [e.t, (e.s || []).map(s => s[0]).join(' ')].join(' '); return { id: e.id, t: e.t, sec: e.sec, raw, h: fold(raw) }; }); again(); }).catch(() => { });
      if (!D.ft && !this.busy) { this.busy = 1; App.data('search').then(a => { a = (a || []).filter(r => G.sec[r[1]]); const F = []; let i = 0; const step = () => { const t = performance.now(); while (i < a.length && performance.now() - t < 8) { const r = a[i]; F.push({ i, a: r[0], s: r[1], t: r[2], x: r[3], c: fold(r[2] + ' ' + r[3]), ct: fold(r[2]) }); i++; } if (i < a.length) setTimeout(step, 0); else { D.ft = F; this.busy = 0; again(); } }; step(); }).catch(() => { D.fail = 1; this.busy = 0; again(); }); }
    },
    enter({ back, from, again }) { let d = LS.get('hx-draft-search', ''); if (typeof d !== 'string') { d = ''; LS.del('hx-draft-search'); } if (this.inp.value !== d) { this.inp.value = d; this.old = 1; } if (!this.been || this.old || !d) this.draw(); this.been = 1; this.old = 0; idle(() => { if (now === this) this.load(); }); if (!back || !d) this.inp.focus({ preventScroll: true }); if (again && d) this.inp.select(); },
    leave() { }, ink() { }
  };

  /* ====================================================================== 复核记录 ====================================================================== */
  P.audit = {
    init(box) { box.append(App.bar({ title: '复核记录', back: 1 })); this.out = el('div', 'aud'); box.append(this.out); },
    async enter({ arg, back }) {
      const out = this.out, id = arg.split('/')[1] || '';
      if (!this.A) { out.innerHTML = '<p class="wait" role="status">正在取……</p>'; try { this.A = await App.data('audit'); } catch (e) { if (now === this) { out.innerHTML = '<div class="none"><h2>记录没有取下来</h2><p>可能是网断了，不影响看书和做题。</p><p class="row"><button class="stamp" type="button">再试一次</button></p></div>'; $('button', out).onclick = () => App.go(App.hash()); } return; } this.draw(); }
      if (now !== this) return; const s = G.sec[id]; if (!s || back) return; const d = $(`details[data-n="${s.line}"]`, out); if (!d) return; this.fill(d); d.open = true; $$('.cur', out).forEach(x => x.classList.remove('cur')); const t = $(`[data-s="${id}"]`, d); t.classList.add('cur'); scrollTo(0, t.getBoundingClientRect().top + scrollY - 10); return true;
    },
    draw() {
      const A = this.A, out = this.out; if (!A || !A.n || !A.secs) { out.innerHTML = '<p class="wait">这一版没有带复核记录。</p>'; return; } const t = A.tot;
      out.innerHTML = `<div class="lede prose">${A.intro}</div><p class="tot">复核了 ${A.n} 节。改正错误 <b class="red">${t.err}</b> 处，不严谨 <b>${t.lax}</b> 处，补强 <b>${t.add}</b> 处，图和练手题的改动 <b>${t.fig}</b> 处。</p>${App.CH.map(c => { const r = c.secs.filter(s => A.secs[s.id]), e = r.reduce((a, s) => a + A.secs[s.id].c[0], 0); return `<details data-n="${c.n}"><summary><b>${c.n || '基'}</b><span>${c.name}</span><em>${r.length ? e ? `改正 ${e} 处` : '没有错误' : '没有记录'}</em></summary><div class="in"></div></details>`; }).join('')}${A.cross ? '<details data-n="x"><summary><b>全</b><span>全书一致性核对</span><em>常数和用词</em></summary><div class="in"></div></details>' : ''}`;
      out.addEventListener('toggle', e => { if (e.target.matches('details') && e.target.open) this.fill(e.target); }, true);
    },
    // 记录里写的是站的内部编号，换成站名，点一下能看卡片
    // 编书时的工作用语（篇幅、临时文件的路径、配平程序的代号）对读者没用，显示时去掉或换成中文
    link: h => h.replace(/<p>篇幅[^<]*<\/p>/g, '').replace(/（\/tmp\/[^）]*）/g, '').replace(/在 \/tmp\/\S+?\.py|\s*\/tmp\/\S+?\.py\s*/g, m => m[0] === '在' ? '已存档' : '脚本').replace(/脚本脚本/g, '脚本').replace(/chembalance\s*/g, '配平程序').replace(/\bUNBAL\b/g, '不平').replace(/\bSKIP\b ?(?=[\u4e00-\u9fff])/g, '跳过').replace(/\bSKIP\b/g, '跳过').replace(/\bdeps\b/g, '依赖').replace(/(<[^>]*>)|\b(?:def|law|bor|emp|mod|thm|cor|prop|form|meth)(?:-[a-z0-9]+)+/g, (m, tag) => tag ? m : G.nodes[m] ? `<a class="st" href="#${m}" data-peek="${m}">${esc(G.nodes[m].t)}</a>` : m),
    fill(d) { const b = $('.in', d), A = this.A; if (b.firstChild) return; const n = d.dataset.n; b.innerHTML = n === 'x' ? `<section>${this.link(A.cross)}</section>` : App.CH[+n].secs.map(s => { const r = A.secs[s.id]; return `<section data-s="${s.id}"><h3><a href="#${s.id}">${esc(App.title(s.id))}</a></h3>${r ? this.link(r.h) : '<p class="aud-meta">这一节没有复核记录。</p>'}</section>`; }).join(''); App.tex(b); },
    leave() { }, ink() { }
  };

  /* ---------- 屏 ---------- */
  App.screen('refs', {
    mount(r) { root = r; try { history.scrollRestoration = 'manual'; } catch (e) { } addEventListener('pagehide', () => { if (now && now.save) now.save(); }); },
    enter(arg, o) {
      const k = arg.split('/')[0] in P ? arg.split('/')[0] : 'search', p = P[k]; if (now && now !== p) now.leave(); now = p; root.className = 'scr is-' + k;
      if (!p.box) { p.box = el('div', 'pane p-' + k); root.append(p.box); p.init(p.box); } for (const x in P) if (P[x].box) P[x].box.hidden = P[x] !== p; Ink.icons(p.box); return p.enter(Object.assign({ arg }, o));
    },
    leave() { if (now) now.leave(); now = null; },
    ink() { if (now) now.ink(); }
  });
})();
