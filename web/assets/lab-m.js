/* lab-m.js：实验台里不碰页面的那一半。
   一、Bench：台面上的动作。run(C, 台面, 动作) → {S 新台面, R 看到的}，旧台面不改，所以撤销只要退回上一张。
   二、why：一步反应背后的数。常数怎么乘出来、Q 和 K 谁大、电势谁高谁低、通向书里哪几站。
   三、missions：闯关。目标只看内核算出来的状态，每关附一条走得通的做法（tools/chem/missions-test.js 逐条真跑）。
   这个文件也当后台线程用（倾倒的计算放在后台，动画就不卡）：new Worker('assets/lab-m.js')。 */
(function (root, make) {
  const M = make();
  if (typeof module === 'object' && module.exports) { module.exports = M; return; }
  root.LabM = M;
  if (typeof document === 'undefined' && typeof importScripts === 'function') {
    importScripts('chem-data.js' + location.search, 'chem.js' + location.search);
    onmessage = e => { const { id, S, op } = e.data; let r; try { r = M.run(root.Chem, S, op); } catch (x) { r = { S, no: '这一步没有算出来，已经退回去了。换个量再试。', err: String(x && x.message || x) }; } postMessage({ id, r }); };
    postMessage({ id: 0 });
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ==================== 一、台面 ====================
     台面 S = {main:{k:'beaker'|'tube', v:容器, tag}, side:[同样的东西，最多三件]}
     动作 op（也是存进 hx-lab 的格式）：
       ['+', 试剂 id, mL 或 g, {temp, slow, air}?]   倒进去
       ['T', 65 或 80 或 25, 敞口?]  ['air']         水浴、加热、放凉；敞口放着
       ['wait']  ['wait', 1]                         几秒钟里自己发生的慢反应；自己点的“等一会儿”
       ['spin', 'liq'|'sol']                         离心，留哪一半在手上
       ['take']  ['use', i]  ['back', i]  ['toss', i] 取样；换成旁边第 i 件来做；把它倒回来；把它倒掉 */
  const CAP = { beaker: 60, tube: 12 }, RACK = 3;                                            // 毫升；试管架几个孔
  const fresh = C => ({ main: { k: 'beaker', v: C.vessel(), tag: '' }, side: [] });
  const ml = v => (v.V + (v.org || 0)) * 1000;
  const stOf = (C, v) => { const s = v.last || C.settle(C.copy(v), { redox: false }); s.org = v.org; return s; };
  // 酸里的六价铬几种样子颜色一样，方程式写的是重铬酸根，标签跟它一致；各占多少，“为什么”里有
  const by6 = L => /^(H2CrO4|HCrO4)$/.test(L.by) ? 'Cr2O7' : L.by;
  const slim = L => L && { rgb: L.rgb, a: L.a, cn: L.cn, by: by6(L), A: L.A, org: L.org && { rgb: L.org.rgb, a: L.org.a, cn: L.org.cn, by: L.org.by }, solids: L.solids };
  // 同一份溶液的样子只算一次。台面上的容器做完一步就不再改，拿它本身当钥匙
  const LOOK = new WeakMap(), keep = (v, L) => { if (v && L) LOOK.set(v, L); }, lookOf = (C, v) => { let L = LOOK.get(v); if (!L) { L = slim(C.look(stOf(C, v))); if (v.dry) L.solids = L.solids.concat(chalk(C, v.dry)); LOOK.set(v, L); } return L; };
  // 干的大理石：没有水的时候内核不知道它还在（离子型的固体要有溶液才算得出来），先在 v.dry 里记着克数，倒了溶液再放进去算
  const chalk = (C, g) => { const s = C.byId.CaCO3; return { id: 'CaCO3', n: g / 100.09, rgb: s.rgb, cn: s.cn, look: '' }; };
  const due = v => (v.last && v.last.pending || []).map(p => p.after).filter(x => x > 0);   // 还压着的慢反应，各要几秒
  const waited = v => { const a = Math.max(0, ...due(v)); return !a ? '等了一会儿，' : a <= 12 ? '过了几秒，' : a < 100 ? `等了大约 ${Math.round(a / 10) * 10} 秒，` : '等了两分钟，'; };
  const pHof = v => v.last && v.last.eq ? v.last.eq.pH : null;
  /* 沉淀看见了，方程式里却没有它：内核只列量大的反应，银离子滴氨水那一下就只剩生成配离子的一条。氢氧化物和氧化物补上 */
  function fillEqs(C, r) {
    const eqs = r.eqs.slice(), nh = r.st.eq && r.st.eq.c.NH3 > 1e-7, add = []; for (const e of r.seen || []) for (const id of e.ids || []) {
      const s = C.byId[id], F = s && s.formula, k = F && Object.keys(F), m = F && F.OH, M = k && k.find(x => x !== 'OH'); if (!m || k.length !== 2 || r.passing) continue; const ox = !/OH/.test(s.f), n = F[M];
      if (e.t === 'ppt+' && !eqs.some(q => q.r.some(x => x[1] === id))) add.push(nh ? { l: [[n, M], [m, 'NH3'], [ox ? m / 2 : m, 'H2O']], r: [[1, id], [m, 'NH4']] } : { l: [[n, M], [m, 'OH']], r: ox ? [[1, id], [m / 2, 'H2O']] : [[1, id]] });
      if (e.t === 'ppt-' && id === 'Ag2O' && nh && !eqs.some(q => q.l.some(x => x[1] === id))) add.push({ l: [[1, id], [4, 'NH3'], [1, 'H2O']], r: [[2, 'AgN2'], [2, 'OH']] });
    } return add.concat(eqs);
  }
  // “由什么颜色变成什么颜色”：内核拿冲稀以后的颜色作比，看的人比的是上一眼的颜色
  const from = (C, was, R) => { const P = was.V > 0 && lookOf(C, was).cn, m = /溶液由([^，。]+?)变成([^，。]+)/.exec(R.text); if (m && P && P !== m[1] && P !== m[2]) { const t = P === '无色' ? `溶液变成${m[2]}` : `溶液由${P}变成${m[2]}`; R.text = R.text.replace(m[0], t); } return R; };
  const DULL = /^看不出变化。$/, pack = (C, r, k) => ({ text: DULL.test(r.text) && r.eqs.length ? '眼睛看不出变化，溶液里有反应。' : (k === 'tube' ? r.text.replace(/杯里/g, '试管里') : r.text).replace(/([^，。]+?)的沉淀变成了\1的(?:[^，。]{2,3}状)?沉淀/, '沉淀还是$1的，成分换了'), seen: r.seen, eqs: fillEqs(C, r), look: slim(r.look), pH: r.st.eq ? r.st.eq.pH : null, gas: r.st.gas, redox: r.st.redox, pending: r.st.pending, passing: r.passing, before: { c: r.before.c || {}, cn: r.before.cn, solids: r.before.solids }, steps: (r.steps || []).map(s => ({ f: s.f, look: slim(s.look), pH: s.pH })) });

  // 内核只报四氯化碳层显了什么色，褪掉时不说，这里补一句
  const faded = (C, was, R) => { if (!(was.org > 0) || !R.look.org) return R; const a = lookOf(C, was).org, b = R.look.org; if (a && b && a.cn !== '无色' && b.cn === '无色') { const s = `下层四氯化碳的${a.cn.replace(/^[浅深淡亮]/, '')}褪掉了`; R.seen = R.seen.concat({ t: 'org', to: '无色', s }); R.text = /看不出变化/.test(R.text) ? s + '。' : R.text.replace(/。$/, '，' + s + '。'); } return R; };
  let poured = 0;   // 倒回来的那支当成一瓶临时的试剂：内核要在架上找得到它
  function run(C, S, op) {
    const m = S.main, w = C.copy(m.v), side = S.side.slice(), full = x => ml(w) + x > CAP[m.k], over = m.k === 'tube' ? '试管快满了，倒回烧杯再加。' : '烧杯快满了。取一点出来做，或者倒掉重来。', put = (v, R) => ({ S: { main: Object.assign({}, m, { v }), side }, R });
    const wet = () => w.V > 0;
    switch (op[0]) {
      case '+': {
        const r = C.reag(op[1]), o = op[3] || {}; if (!r) return { S, no: '架上现在没有这一瓶。' }; if (!r.pure && full(op[2])) return { S, no: over }; const opt = { temp: o.temp, slow: !!o.slow, air: !!o.air }; let dry = m.v.dry || 0;
        if (!(w.V > 0) && r.id === 'CaCO3') { w.dry = dry + op[2]; const L = lookOf(C, w); return put(w, { text: '大理石放进去了，还没有溶液。', seen: [], eqs: [], look: L, pH: null, gas: {}, redox: [], pending: [], before: { c: {}, cn: '无色', solids: [] }, steps: [] }); }
        if (dry && !r.pure && !r.org) { const a = C.mix(w, op[1], op[2], opt), R = pack(C, (op[4] ? C.mix : C.pour)(w, 'CaCO3', dry, opt), m.k); if (/看不出变化/.test(R.text)) R.text = a.text.replace(/。$/, '，大理石沉在底下。'); return put(w, R); }
        const R = pack(C, (op[4] ? C.mix : C.pour)(w, op[1], op[2], opt), m.k); if (dry) { w.dry = dry; R.look = Object.assign({}, R.look, { solids: R.look.solids.concat(chalk(C, dry)) }); } if (!(w.V > 0) && /杯里是|试管里是|看不出变化/.test(R.text)) R.text = r.pure ? `${r.nm}放进去了，还没有溶液。` : r.org ? `倒进了${r.nm}，还没有水溶液。` : R.text; return put(w, faded(C, m.v, from(C, m.v, R)));
      }
      case 'T': case 'air': case 'wait': {
        if (!wet()) return { S, no: '里面还没有溶液。' };
        const T = op[0] === 'T' ? op[1] : null, R = faded(C, m.v, pack(C, C.mix(w, null, 0, { temp: T, slow: true, air: op[0] === 'air' || !!op[2] }), m.k)); R.text = (op[0] === 'wait' ? waited(m.v) : T == null ? '敞口放了一阵，' : T >= 70 ? `热到 ${T} ℃，` : T >= 60 ? `水浴热到 ${T} ℃，` : `放凉到 ${T} ℃，`) + R.text; return put(w, R);
      }
      case 'spin': {
        const L = lookOf(C, w); if (!L.solids.length) return { S, no: '没有沉淀，离心也分不出东西。' }; if (side.length >= RACK) return { S, no: '试管架满了，先倒掉一支。' };
        const { liq, sol } = C.split(w); liq.last.org = liq.org; const keep = op[1] === 'sol', a = keep ? sol : liq, b = keep ? liq : sol; side.push({ k: 'tube', v: b, tag: keep ? '清液' : '沉淀' });
        return { S: { main: Object.assign({}, m, { v: a, tag: keep ? '沉淀' : '清液' }), side }, R: { text: keep ? '离心分开了：沉淀留在手上，清液倒进了旁边的试管。' : '离心分开了：清液留在手上，沉淀装进了旁边的试管。', seen: [], eqs: [], look: lookOf(C, a), pH: pHof(a), gas: {}, redox: [], pending: [], steps: [] } };
      }
      case 'take': {
        if (!(ml(w) > .15)) return { S, no: '里面的东西太少，取不出来。' }; if (side.length >= RACK) return { S, no: '试管架满了，先倒掉一支。' };
        const q = w.V * 1000 >= 1.5 ? 1 : w.V * 500, t = C.take(w, q); side.push({ k: 'tube', v: t, tag: '取样' });
        return { S: { main: Object.assign({}, m, { v: w }), side }, R: { text: `摇匀取了 ${q >= .995 ? 1 : q.toFixed(1)} mL 到试管里。点那支试管，可以单独拿它做。`, seen: [], eqs: [], look: lookOf(C, w), pH: pHof(w), gas: {}, redox: [], pending: [], steps: [] } };
      }
      case 'use': {
        const t = side[op[1]]; if (!t) return { S, no: '那支试管不在了。' }; side[op[1]] = m;
        return { S: { main: t, side }, R: { text: `换成${t.k === 'tube' ? '试管' : '烧杯'}来做${t.tag ? `（${t.tag}）` : ''}。`, seen: [], eqs: [], look: lookOf(C, t.v), pH: pHof(t.v), gas: {}, redox: [], pending: [], steps: [] } };
      }
      case 'back': {
        const t = side[op[1]]; if (!t) return { S, no: '那支试管不在了。' };
        if (t.k === 'beaker' && m.k === 'tube') { const s2 = side.slice(); s2[op[1]] = m; return run(C, { main: t, side: s2 }, ['back', op[1]]); }   // 手上是试管，旁边是烧杯：试管往烧杯里倒，做到烧杯里去
        if (ml(w) + ml(t.v) > CAP[m.k]) return { S, no: over }; side.splice(op[1], 1);
        w.org += t.v.org; for (const k in t.v.keep) w.keep[k] = 1; let R;
        if (t.v.V > 0) { const rg = { id: '_side' + ++poured, nm: '试管里的', f: '', c: '', cat: '', of: C.conc(t.v) }; C.D.reagent.push(rg); try { R = pack(C, C.mix(w, rg.id, t.v.V * 1000, {})); } finally { C.D.reagent.splice(C.D.reagent.indexOf(rg), 1); } } else { for (const c in t.v.T) w.T[c] = (w.T[c] || 0) + t.v.T[c]; R = pack(C, C.mix(w, null, 0, {})); }
        R.text = `把${t.tag || (t.k === 'tube' ? '试管里的' : '烧杯里的')}倒回来，` + R.text; return put(w, R);
      }
      case 'toss': { const t = side[op[1]]; if (!t) return { S, no: '那支试管不在了。' }; side.splice(op[1], 1); return { S: { main: m, side }, R: { text: `旁边那${t.k === 'tube' ? '支试管' : '只烧杯'}倒掉了。`, seen: [], eqs: [], look: lookOf(C, w), pH: pHof(w), gas: {}, redox: [], pending: [], steps: [] } }; }
    }
    return { S, no: '这一步认不出来。' };
  }

  /* 一步干了什么，写给人看 */
  const UNIT = { Zn0: '粒', Fe0: '枚', Cu0: '片', Al0: '片', Mg0: '段', CaCO3: '小块' };
  const qty = (r, a) => r.pure ? `${+(a / .1).toFixed(1)} ${UNIT[r.id] || '小勺'}` : a < 1 && Math.abs(a / .05 - Math.round(a / .05)) < 1e-6 ? `${Math.round(a / .05)} 滴` : `${+a.toFixed(2)} mL`;
  const strength = r => !r.c || r.c === '纯' ? '' : /^[\d.]+$/.test(r.c) ? `${r.c} mol/L` : r.c;
  function opName(C, op, full) {   // full：带上浓度
    switch (op[0]) {
      case '+': { const r = C.reag(op[1]), o = op[3] || {}; if (!r) return '一瓶已经不在架上的试剂'; const c = full && strength(r); return `加${r.nm}${c ? `（${c}）` : ' '}${qty(r, op[2])}${o.temp >= 60 ? `，加热到 ${o.temp} ℃` : o.temp != null && o.temp < 40 ? '，放凉' : ''}${o.air ? '，敞口放着' : o.slow && o.temp == null ? '，等一会儿' : ''}`; }
      case 'T': return op[1] >= 60 ? `${op[1] < 70 ? '水浴加热到' : '加热到'} ${op[1]} ℃` : '放凉'; case 'air': return '敞口放着'; case 'wait': return op[1] ? '等一会儿' : '等几秒'; case 'spin': return op[1] === 'sol' ? '离心，留沉淀' : '离心，留清液';
      case 'take': return '取样到试管'; case 'use': return '换一件来做'; case 'back': return '倒回来'; case 'toss': return '倒掉旁边一支';
    }
    return '';
  }
  const fOf = (C, id) => id === 'H2O' ? 'H_2O' : (C.byId[id] || { f: id }).f;
  // 方程式写成 App.f 认得的样子；沉淀箭头只在反应物里没有固体时写
  function eqStr(C, q) {
    const solid = q.l.some(x => x[1] !== 'H2O' && C.kind(x[1]) === 's'), t = (x, right) => (x[0] > 1 ? x[0] + ' ' : '') + fOf(C, x[1]) + (right && x[1] !== 'H2O' ? C.kind(x[1]) === 'g' ? '↑' : C.kind(x[1]) === 's' && !solid && !(C.comp[x[1]] || {}).phase ? '↓' : '' : '');
    return q.l.map(x => t(x)).join(' + ') + ' = ' + q.r.map(x => t(x, 1)).join(' + ');
  }
  // 闻：内核里会挥发的那几样，加上醋酸
  const NOSE = { SO2g: '刺激性气味（SO_2）', H2Sg: '臭鸡蛋味（H_2S）', Cl2g: '刺激性气味（Cl_2）', NO2gg: '刺激性气味（NO_2）', NH3g: '氨水的刺激味（NH_3）' };
  function smell(C, v) {
    const c = v.last && v.last.eq ? v.last.eq.c : {}, out = []; C.gases.forEach(g => { if (g.nose && (c[g.sp] || 0) > g.nose && NOSE[g.id]) out.push(NOSE[g.id]); }); if ((c.HAc || 0) > .08) out.push('醋的酸味（HAc）'); if (v.org > 0) out.push('四氯化碳的甜味（CCl_4）');
    return out.length ? `扇着闻：有${out.join('，还有')}。` : '扇着闻：没有特别的气味。';
  }

  /* ==================== 二、为什么 ==================== */
  let raw = null;
  function rawOf(C) { if (raw && raw.C === C) return raw; raw = { C, aq: Object.create(null), fam: Object.create(null) }; C.D.aq.forEach(r => { raw.aq[r.id] = r; }); C.D.aq.forEach(r => { const a = acidOf(C, r); if (a) { const f = raw.fam[a.B] = raw.fam[a.B] || { N: 0, lg: { 0: 0 }, id: { 0: a.B } }; f.lg[a.n] = r.lg; f.id[a.n] = r.id; f.N = Math.max(f.N, a.n); } }); return raw; }
  // 弱酸型体：n 个氢加一份碱
  function acidOf(C, r) { const k = Object.keys(r.of), B = k.find(c => c !== 'H'); return k.length === 2 && r.of.H > 0 && B && r.of[B] === 1 && B !== 'OH' && !(C.comp[B].z > 0) ? { B, n: r.of.H } : null; }
  const ch = f => `\\ch{${f.replace(/([\u4e00-\u9fff]+)/g, '\\text{$1}')}}`;
  const p10 = (lg, n = 3) => { let e = Math.floor(lg + 1e-9), m = Math.pow(10, lg - e).toFixed(n - 1); if (+m >= 10) { m = (+m / 10).toFixed(n - 1); e++; } return e >= -2 && e < 4 ? String(+Math.pow(10, lg).toPrecision(n)) : `${m}\\times10^{${e}}`; };

  /* 一条不含电子得失的反应，平衡常数由哪几个书里的常数乘出来。
     v: {物种: 系数，生成物为正}  → {lg, f:[{tex, lg, e}]（e 是它的幂），soft: 用到了没有可靠数值的常数} */
  function build(C, v) {
    const Q = rawOf(C), F = [], put = (tex, lg, e, kind, id) => { if (!e) return; const x = F.find(q => q.tex === tex); if (x) x.e += e; else F.push({ tex, lg, e, kind, id }); }; let oh = 0, soft = false;
    for (let id in v) {
      const n = v[id]; if (!n || id === 'H2O') continue; if (id === 'OH') { oh += n; continue; } const s = C.byId[id]; if (!s) { soft = true; continue; }
      if (s.gas) id = s.sp; const r = Q.aq[id];
      if (s.formula) { oh += n * (s.formula.OH || 0); if (s.src === 's') soft = true; put(`K_{\\mathrm{sp}}(${ch(s.f)})`, -s.pK, -n, 'sp', id); continue; }
      if (!r) continue; if (r.src === 's') soft = true; oh += n * (r.of.OH || 0); const a = acidOf(C, r);
      if (a) { const f = Q.fam[a.B]; for (let k = 1; k <= a.n; k++) { const j = f.N - k + 1, from = f.id[k]; if (f.lg[k] == null || f.lg[k - 1] == null) { put(`K(${ch(s.f)})`, r.lg, n, 'x', id); break; } put(f.N > 1 ? `K_{\\mathrm a${j}}(${ch(fOf(C, f.id[f.N]))})` : `K_{\\mathrm a}(${ch(fOf(C, from))})`, f.lg[k - 1] - f.lg[k], -n, 'a', from); } continue; }
      const L = Object.keys(r.of).filter(c => !(C.comp[c] && C.comp[c].z > 0)), m = L.length === 1 && Object.keys(r.of).length === 2 ? r.of[L[0]] : 0, poly = Object.keys(r.of).some(c => C.comp[c] && C.comp[c].z > 0 && r.of[c] > 1);
      put(m > 1 && !poly ? `\\beta_{${m}}(${ch(s.f)})` : m === 1 && !poly ? `K_{稳}(${ch(s.f)})` : `K(${ch(s.f)})`, r.lg, n, m && !poly ? 'b' : 'x', id);
    }
    put('K_{\\mathrm w}', -14, oh, 'w', 'OH'); const f = F.filter(q => q.e); return { lg: f.reduce((t, q) => t + q.lg * q.e, 0), f, soft };
  }
  const pow = e => Math.abs(e) === 1 ? '' : `^{${Math.abs(e) % 1 ? Math.abs(e).toFixed(1) : Math.abs(e)}}`;
  // 三个以上的常数两个一行叠着写，手机上不用横着拖
  const frac = (f, show) => { const a = f.filter(q => q.e > 0).map(q => show(q)), b = f.filter(q => q.e < 0).map(q => show(q)), j = x => { if (x.length < 3) return x.join(show.dot); const rows = []; for (let i = 0; i < x.length; i += 2) rows.push((i ? show.dot : '') + x.slice(i, i + 2).join(show.dot)); return `\\begin{gathered}${rows.join('\\\\')}\\end{gathered}`; }; return b.length ? `\\dfrac{${a.length ? j(a) : 1}}{${j(b)}}` : a.length ? j(a) : '1'; };
  const sym = Object.assign(q => q.tex + pow(q.e), { dot: '\\cdot ' }), num = Object.assign(q => { const t = p10(q.lg); return Math.abs(q.e) === 1 ? t : `(${t})${pow(q.e)}`; }, { dot: '\\times ' });
  const vec = q => { const v = {}; q.l.forEach(([k, i]) => { v[i] = (v[i] || 0) - k; }); q.r.forEach(([k, i]) => { v[i] = (v[i] || 0) + k; }); return v; };
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  // 组分（氢除外）的净变化：不为零就有电子得失
  const parts = (C, v) => { const d = {}; for (const i in v) if (i !== 'H2O' && C.byId[i]) { const o = C.byId[i].of; for (const c in o) if (c !== 'H' && c !== 'Ace') { d[c] = (d[c] || 0) + v[i] * o[c]; if (Math.abs(d[c]) < 1e-9) delete d[c]; } } return d; };
  const fcp = (C, k) => { const n = m => Object.keys(m).filter(i => i !== 'H' && i !== 'Na').map(i => fOf(C, i)).join('+') || 'H_2O'; return k.red.H2 && !Object.keys(k.ox).length ? 'H^+/H_2' : `${n(k.ox).replace('H_2CO_3', 'CO_2')}/${n(k.red)}`; };

  // 内核记的是它自己走的那几对，合起来的方程式可能是一对的氧化剂配另一对的还原剂：把说得通的搭配也列上
  const pairs = (C, redox) => { const P = (redox || []).filter(p => p.A && C.cp[p.A] && C.cp[p.B]), out = P.slice(); P.forEach(a => P.forEach(b => { if (a !== b && a.A !== b.B && !out.some(p => p.A === a.A && p.B === b.B)) out.push({ A: a.A, B: b.B }); })); return out; };
  /* 一条方程式的平衡常数：{lg, tex:[几行推导], redox:{…}|null, soft} */
  function K(C, q, redox, c592) {
    const v = vec(q), S = c592 || .0592, dv = parts(C, v), moved = Object.keys(dv).length; let R = null, lg = 0; const tex = [];
    if (moved) {
      let hit = null; for (const p of pairs(C, redox)) {
        if (hit) continue; const A = C.cp[p.A].k, B = C.cp[p.B].k, m = gcd(A.n, B.n), a = B.n / m, b = A.n / m, u = {}, add = (o, k) => { for (const i in o) u[i] = (u[i] || 0) + k * o[i]; }; add(A.ox, -a); add(A.red, a); add(B.red, -b); add(B.ox, b); u.H = (u.H || 0) - a * (A.h || 0) + b * (B.h || 0);
        const du = parts(C, u), c0 = Object.keys(du)[0]; if (!c0) continue; const t = (dv[c0] || 0) / du[c0]; if (!(t > 0) || new Set([...Object.keys(du), ...Object.keys(dv)]).size !== Object.keys(du).length || Object.keys(du).some(c => Math.abs((dv[c] || 0) - t * du[c]) > 1e-6)) continue; hit = { A, B, u, t, n: a * A.n * t };
      }
      if (!hit) return null; const { A, B, u, t, n } = hit, rest = Object.assign({}, v); delete rest.H2O; for (const i in u) { rest[i] = (rest[i] || 0) - t * u[i]; if (Math.abs(rest[i]) < 1e-9) delete rest[i]; }
      const w = build(C, rest), l0 = n * (A.E0 - B.E0) / S, soft = w.soft || A.src === 's' || B.src === 's'; lg = l0 + w.lg; R = { A, B, n, l0, rest: w }; const nn = Number.isInteger(n) ? n : n.toFixed(1);
      const fa = fcp(C, A), fb = fcp(C, B), two = (fa + fb).replace(/[_^{}]/g, '').length > 18, f2 = (x, y) => two ? `\\begin{gathered}${x}{}\\\\${y}\\end{gathered}` : x + y; tex.push(`\\lg \\Ks=\\dfrac{${f2(`${nn}\\times[\\ph\\st(${ch(fa)})-`, `\\ph\\st(${ch(fb)})]`)}}{${S}}`, `\\phantom{\\lg \\Ks}=\\dfrac{${nn}\\times[${A.E0}-${B.E0 < 0 ? `(${B.E0})` : B.E0}]}{${S}}=${l0.toFixed(1)}`);
      if (w.f.length && !soft) tex.push('\\text{写成上面那条，再乘上}', `\\phantom{\\lg \\Ks}${frac(w.f, sym)}=${p10(w.lg)}`, `\\lg \\Ks=${l0.toFixed(1)}${w.lg < 0 ? '-' : '+'}${Math.abs(w.lg).toFixed(1)}=${lg.toFixed(1)}`);
      return { lg, tex, redox: R, soft };
    }
    const w = build(C, v); if (w.soft) return { soft: true, lg: w.lg, f: w.f, tex, redox: null }; if (!w.f.length) return null;
    tex.push(`\\Ks=${frac(w.f, sym)}`); if (w.f.length > 1 || Math.abs(w.f[0].e) !== 1 || w.f[0].e < 0) tex.push(`\\phantom{\\Ks}=${frac(w.f, num)}`); tex.push(`\\phantom{\\Ks}=${p10(w.lg)}`);
    return { lg: w.lg, tex, f: w.f, redox: null, soft: false };
  }
  // 混合那一瞬间的反应商：还没有生成物就是 0，还没有反应物就是无穷大
  function Qof(C, q, c) {
    let lg = 0, zero = 0; const v = vec(q); for (const i in v) { if (i === 'H2O' || C.kind(i) !== 'aq') continue; const x = c[i] || 0; if (x < 1e-20) zero += v[i] > 0 ? 1 : -1; else lg += v[i] * Math.log10(x); } return zero > 0 ? -Infinity : zero < 0 ? Infinity : lg;
  }
  /* 离子积：某个沉淀在混合瞬间的离子积和溶度积。碘、硫这类分子固体没有离子积，返回 null */
  function ion(C, id, c) { const s = C.byId[id]; if (!s || !s.formula || Object.keys(s.formula).length < 2) return null; let lg = 0; const parts = []; for (const k in s.formula) { const x = c[k] || 0; if (!(x > 1e-25)) return null; lg += s.formula[k] * Math.log10(x); parts.push([k, s.formula[k], x]); } return { id, lg, ksp: -s.pK, parts, soft: s.src === 's' }; }

  /* 这条反应属于哪一类，和一句道理 */
  function kindOf(C, q) {
    if (q.e || Object.keys(parts(C, vec(q))).length) return 'redox'; const kd = i => i === 'H2O' ? '' : C.kind(i), ls = q.l.map(x => x[1]), rs = q.r.map(x => x[1]), sl = ls.find(i => kd(i) === 's'), sr = rs.find(i => kd(i) === 's'), cx = rs.find(i => kd(i) === 'aq' && Object.keys(C.byId[i].of).some(c => C.comp[c] && C.comp[c].z > 0 && !/^(H|Na|K)$/.test(c)) && Object.keys(C.byId[i].of).length > 1);
    if (sl && sr) return 'turn'; if (sr) return ls.some(i => kd(i) === 'aq' && Object.keys(C.byId[i].of).length > 1 && !/^(OH|H2O|HCO3|HS|HPO4|HSO3)$/.test(i) && Object.keys(C.byId[i].of).some(c => C.comp[c].z > 0 && c !== 'H')) ? 'free' : 'ppt';
    if (sl) return cx && ls.includes('OH') && /OH/.test(C.byId[cx].f) ? 'ampho' : cx ? 'cxd' : ls.some(i => i !== sl && acidic(C, i)) ? 'acd' : 'dis';
    if (rs.some(i => kd(i) === 'g')) return 'gas'; if (cx) return 'cx'; if (ls.some(i => Object.keys(C.byId[i] ? C.byId[i].of : {}).some(c => C.comp[c].z > 1) && Object.keys(C.byId[i].of).length > 1)) return 'uncx'; return 'ab';
  }
  const metalIn = (C, i) => C.byId[i] && C.byId[i].of && Object.keys(C.byId[i].of).find(c => C.comp[c] && C.comp[c].z > 0 && !/^(H|Na|K)$/.test(c));
  // 配离子：金属离子加上别的东西（羟合离子记成负的 H）
  const isCx = (C, i) => i !== 'H2O' && C.kind(i) === 'aq' && !!metalIn(C, i) && Object.keys(C.byId[i].of).length > 1;
  // 配体是谁：从配离子的组成里取，再到反应物里找带着它的那一样
  const ligOf = (C, i, L) => { const m = metalIn(C, i), c = Object.keys(C.byId[i].of).find(c => c !== m && c !== 'H' && c !== 'Ace' && !metalIn(C, c)); return !c ? 'OH' : L.includes(c) ? c : L.find(x => x !== 'NH4' && x !== i && C.byId[x] && C.byId[x].of[c] && !metalIn(C, x)) || c; };
  const acidic = (C, i) => i === 'H' || i !== 'H2O' && C.kind(i) !== 's' && !!acidOf(C, C.byId[i]);
  const V2 = x => x.toFixed(2).replace('-', '−') + ' V';
  // 标准电势是反着的，反应却走得动：找出是什么把它拉过来的
  function flipped(C, q, A, B, lg, nm) {
    const L = q.l.map(x => x[1]).filter(i => i !== 'H2O'), Rr = q.r.map(x => x[1]).filter(i => i !== 'H2O'), a = fcp(C, A), b = fcp(C, B), has = (i, o) => C.byId[i] && Object.keys(o).find(c => c !== 'H' && C.byId[i].of[c] && Object.keys(C.byId[i].of).length > 1), gas = Rr.find(i => C.kind(i) === 'g'), gases = Rr.filter(i => C.kind(i) === 'g').map(nm).join(' 和 '), eV = k => k.src === 's' ? `估计约 ${k.E0.toFixed(1).replace('-', '−')} V` : V2(k.E0), near = B.E0 - A.E0 < .01, head = `单看标准电势，${a}（${eV(A)}）${near ? `和 ${b}（${eV(B)}）几乎一样，这个方向走不远。` : `比 ${b}（${eV(B)}）低，这个方向走不通。`}`;
    for (const i of Rr) {
      const up = has(i, A.red), dn = has(i, B.ox); if (!up && !dn) continue; const c = up || dn, s = C.byId[i], F = s.formula, M = nm(c); if (!F && !isCx(C, i)) continue;
      if (up && dn) return `${head}可是 ${M} 一生成就${F ? '沉淀' : `被 ${nm(ligOf(C, i, L))} 配`}成 ${nm(i)}，浓度压得极低：${a} 的电势升上去，${b} 的电势降下来，高低就倒了过来。`;
      if (F && up && Object.keys(F).length === 2 && F[c] === 1 && A.n === 1 && !F.OH) return `${head}可是 ${M} 一生成就变成难溶的 ${nm(i)}，浓度压得极低，电势跟着升：${a.split('/')[0]}/${nm(i)} 约 ${V2(A.E0 + .0592 * s.pK)}，反过来比 ${b} 高，反应才往右走。`;
      if (F && F.OH && dn) { const o = L.map(j => C.byId[j]).find(x => x && x.formula && x.formula.OH), soft = s.src === 's' || !o || o.src === 's' || B.n !== 1; return `${head}可是${L.some(j => j === 'OH' || C.byId[j].formula && C.byId[j].formula.OH) ? '在碱里，' : ' '}${M} 变成了极难溶的 ${nm(i)}，浓度压得极低，这对的电势跟着往下掉${soft ? '' : `，[OH^-] 为 1 mol/L 时 ${nm(i)}/${fOf(C, o.id)} 只有 ${V2(B.E0 - .0592 * (s.pK - o.pK))}`}，低过了 ${a}，反应才走得动。`; }
      return `${head}可是 ${M} 一生成就${F ? '沉淀' : `被 ${nm(ligOf(C, i, L))} 配`}成 ${nm(i)}，浓度压得极低，${up ? `${a} 的电势就升上去，高过了 ${b}` : `${b} 的电势就降下来，低过了 ${a}`}，反应才走得动。`;
    }
    const ha = (A.h || 0) / A.n, hb = (B.h || 0) / B.n;
    if (hb > ha && ha > 0 && L.some(i => i === 'OH' || C.byId[i].formula && C.byId[i].formula.OH)) return `单看标准电势，${a}（${V2(A.E0)}）不比 ${b}（${V2(B.E0)}）高。可是两个半反应里都带着 H^+，${b} 带得更多，碱里 H^+ 极少，它掉得更快，低过了 ${a}，反应就走得动了。`;
    if (hb > ha && (L.includes('OH') || !L.includes('H') && lg > 0 && !Rr.includes('H'))) return `${head}可是 ${b} 的半反应里带着 H^+，碱里 H^+ 极少，这对的电势一路往下掉，低过了 ${a}，反应就走得动了。也可以说是碱把产物拿走了。`;
    if (L.includes('H') && ha > hb) return `${head}可是 ${a} 的半反应里带着 H^+，酸越浓，它的电势越高；${Object.keys(B.red).filter(c => L.includes(c)).map(nm).join('、') || '还原剂'} 越浓，${b} 的电势越低。所以两样都要浓${gas ? `，生成的 ${gases} 又跑掉` : ''}，反应才走得动。`;
    if (gas) return `${head}好在只差 ${V2(B.E0 - A.E0)}，生成的 ${gases} 又跑出溶液，反应就被带着往右走。`;
    return lg != null && lg < 0 ? `标准电势 ${a}（${V2(A.E0)}）比 ${b}（${V2(B.E0)}）低，${lg < -12 ? 'K 极小，几乎不反应，只算得出一点点。' : 'K 小于 1，所以只有一小部分会反应，产物被拿走才走得远。'}` : `${head}${'这里各种离子的浓度离 1 mol/L 很远，实际电势倒了过来。'}`;
  }
  // 当酸说话的 CO_2、SO_2：交出 H^+ 的是它溶成的那个酸
  const inWater = s => /^[CS]O_2$/.test(s) ? `${s} 溶成的 H_2${s.replace('_2', '_3')}` : s;
  const F0 = (C, i) => C.byId[i] && C.byId[i].formula || {};
  // 只有质子换手的：谁交给谁，走不走得到底
  function acidBase(C, q, L, Rr, kq, nm) {
    const has = (a, x) => a.includes(x), lg = kq && !kq.soft ? kq.lg : null, gel = Rr.find(i => /胶体/.test(nm(i)));
    if (has(Rr, 'I3')) return 'I_2 在水里溶得很少，碰上 I^- 就结合成 I_3^-，所以碘能溶进 KI 溶液。';
    if (gel) return L.length < 2 ? `${nm(L[0])} 水解，放出 H^+，生成的 ${nm(gel).replace('(胶体)', '')} 聚成很小的颗粒，悬在水里不沉。` : `生成的 ${nm(gel).replace('(胶体)', '')} 先聚成很小的颗粒，悬在水里不沉。`;
    if (has(L, 'CrO4') && has(Rr, 'Cr2O7') || has(L, 'Cr2O7') && has(Rr, 'CrO4')) return 'CrO_4^{2-} 和 Cr_2O_7^{2-} 靠 H^+ 互变：酸多了往 Cr_2O_7^{2-} 走，碱多了往 CrO_4^{2-} 走，铬的价态没有变。';
    if (has(L, 'H') && has(L, 'OH') && L.length === 2 && !Rr.length) return 'H^+ 和 OH^- 结合成水，这就是中和。';
    if (L.length === 1) return has(Rr, 'H') ? `${nm(L[0])} 把一部分 H^+ 交给水。溶液越稀，电离得越多。` : has(Rr, 'OH') ? `${nm(L[0])} 从水里夺走 H^+，留下 OH^-。` : '质子从强的一方交给弱的一方，两边都变得更弱。';
    const d = has(L, 'H') ? 'H' : L.find(i => { const a = acidOf(C, C.byId[i]); return a && Rr.some(j => C.byId[j].of[a.B] && (C.byId[j].of.H || 0) < a.n); }) || Rr.includes('HO2') && L.find(i => i === 'H2O2'), b = L.find(i => i !== d); if (!d || !b) return '质子从强的一方交给弱的一方，两边都变得更弱。';
    return `${b === 'OH' ? `OH^- 从 ${inWater(nm(d))} 那里拿走 H^+，结合成水。` : d === 'H' ? `${nm(b)} 接住 H^+。` : `${inWater(nm(d))} 把 H^+ 交给 ${nm(b)}。`}${lg != null && lg < 0 ? 'K 小于 1，所以只交出去一部分。' : '反应总是往生成更弱的酸、更弱的碱那边走。'}`;
  }
  function because(C, q, R) {
    const k = kindOf(C, q), nm = i => fOf(C, i), L = q.l.map(x => x[1]).filter(i => i !== 'H2O'), Rr = q.r.map(x => x[1]).filter(i => i !== 'H2O'), sl = L.find(i => C.kind(i) === 's'), sr = Rr.find(i => C.kind(i) === 's'), metal = i => Object.keys(C.byId[i].of).find(c => C.comp[c].z > 0 && c !== 'H');
    if (k === 'redox') {
      const coN = L.find(i => /^\[Co\(NO_2\)_6\]/.test(nm(i)));
      // 按组分算账会当成得失电子、其实没有或另有说法的几条
      if (Rr.some(i => nm(i) === 'CrO_5')) return '酸性溶液里 Cr(VI) 遇 H_2O_2，先成蓝色的过氧化铬 CrO_5。';
      if (coN && Rr.some(i => nm(i) === 'Co(OH)_3')) return `${nm(coN)} 遇碱被拆开：OH^- 抢走 Co^{3+}，析出极难溶的 Co(OH)_3，钴的价态没有变。`;
      if (Rr.some(i => C.byId[i].of.Alr)) return 'Al(OH)_3 沉下来时把铝试剂吸在表面，染成红色。没有电子得失。';
      if (L.length === 1 && nm(L[0]) === 'H_2O_2' && Rr.some(i => nm(i) === 'O_2')) return 'H_2O_2 里的氧是 −1 价，能升也能降：一半得到电子变成水，一半失去电子变成 O_2。H_2O_2/H_2O 的电势（1.76 V）比 O_2/H_2O_2（0.69 V）高，所以它自己就能分解，平时只是慢。';
      const h = R && R.redox ? K(C, q, R.redox) : null; let A = h && h.redox && h.redox.A, B = h && h.redox && h.redox.B;
      if (!A) { const d = parts(C, vec(q)), ok = (o, x) => Object.keys(o).some(c => c !== 'H') && Object.keys(o).every(c => c === 'H' || (d[c] || 0) * x > 0), p = pairs(C, R && R.redox).find(p => { const a = C.cp[p.A].k, b = C.cp[p.B].k; return ok(a.ox, -1) && ok(b.red, -1) && (!Object.keys(a.red).length || ok(a.red, 1)) && (!Object.keys(b.ox).length || ok(b.ox, 1)); }); if (p) { A = C.cp[p.A].k; B = C.cp[p.B].k; } }
      if (!A) return R && R.redox && R.redox[0] && R.redox[0].note ? R.redox[0].note + '。' : (() => { const P = pairs(C, R && R.redox), core = o => Object.keys(o).flatMap(i => C.byId[i] && C.byId[i].of ? Object.keys(C.byId[i].of) : [i]).filter(c => c !== 'H'), side = s => { const g = i => P.map(p => C.cp[p[s]].k).filter(k => core(s === 'A' ? k.ox : k.red).some(c => C.byId[i].of[c])).map(k => s === 'A' ? -k.E0 : k.E0); return L.map(i => [i, Math.min(...g(i))]).filter(x => isFinite(x[1])).sort((x, y) => x[1] - y[1]).map(x => x[0]); }, O = side('A'), o = O[0] || P.length && coN, e = side('B').find(i => i !== o); return o && e ? `${nm(o)} 是氧化剂，得到电子；${nm(e)} 是还原剂，失去电子。` : o && L.length < 2 && !q.l.some(x => x[1] === 'H2O') ? `${nm(o)} 自己分解，电子在它内部转手。` : o && Rr.some(i => /^O_2$/.test(nm(i))) ? `${nm(o)} 是氧化剂，得到电子；水里的氧失去电子，变成 O_2 跑掉。` : o ? `${nm(o)} 是氧化剂，得到电子。` : '电子从还原剂交给了氧化剂。'; })();
      return A.E0 < B.E0 ? flipped(C, q, A, B, h ? h.lg : null, nm) : `电对 ${fcp(C, A)} 的电势比 ${fcp(C, B)} 高，电子就从后者的还原型跑到前者的氧化型。`;
    }
    const kq = K(C, q, []), weak = !!kq && !kq.soft && kq.lg < 0;
    if (k === 'ppt' && L.length < 2) return /胶体/.test(nm(L[0])) ? `胶粒的电荷被中和，彼此碰上就聚成大颗粒，${nm(sr)} 沉了下来。` : `${nm(L[0])} 自己水解，离子积超过 ${nm(sr)} 的溶度积，就析出来。`;
    const F = sr && C.byId[sr].formula || {}, H = L.includes('H'), am = L.find(i => i !== 'H' && i !== sl && /N\d$/.test(i)), hyd = sl && C.byId[sl].formula && Object.keys(C.byId[sl].formula).every(c => c === 'OH' || C.comp[c] && C.comp[c].z > 0);
    if (k === 'ppt') {   // 离子积说的是哪两种离子：不在反应物里的那一种是谁放出来的
      const amm = F.NH3 && F.H > 0, left = (F.H || 0) - (amm ? F.NH3 : 0), acid = left > 0 && F.PO4, show = Object.keys(F).filter(i => i !== 'H').map(i => i === 'NH3' && amm ? 'NH4' : i === 'PO4' && acid ? 'HPO4' : i), io = show.filter(i => C.byId[i] && C.comp[i] && C.comp[i].z > 0 || i === 'NH4').concat(show.filter(i => !(C.comp[i] && C.comp[i].z > 0) && i !== 'NH4')), an = Object.keys(F).find(i => i !== 'H');
      if (!io.some(i => i === 'NH4' || C.comp[i] && C.comp[i].z > 0)) { const from = L.find(i => i !== an && acidic(C, i)); return `${nm(an)} 是弱酸的酸根，${from && from !== 'H' ? `从 ${inWater(nm(from))} 那里` : ''}得到 H^+，就析出难溶的 ${nm(sr)}。`; }
      if (F.H < 0) { const g = L.find(i => !metalIn(C, i) && i !== 'H' && i !== 'OH'); return `${nm(g || L[0])} 交出 H^+，和 ${nm(metalIn(C, sr))} 结成难溶的 ${nm(sr)}，沉了下来。`; }
      const say = [], seen = {}, base = L.includes('NH3') && !L.includes('OH') ? 'NH3' : L.includes('OH') ? 'OH' : '';
      for (const c of io.slice().sort((x, y) => (x === 'OH') - (y === 'OH'))) { if (L.includes(c) || c === 'NH4' || C.comp[c] && C.comp[c].z > 0) continue;
        if (c === 'OH') { const b = L.find(i => i !== 'SO4' && !metalIn(C, i) && i !== 'H' && i !== 'NH4' && (i === 'B4O7' || rawOf(C).fam[i] || acidOf(C, C.byId[i]))); if (!b) { say.push(`${nm(L.find(i => metalIn(C, i)))} 从水里拿走 OH^-，放出 H^+，这就是水解。`); continue; } say.push(seen[b] ? `它又从水里夺走 H^+，留下 OH^-。` : `${nm(b)} 从水里夺走 H^+，留下 OH^-。`); continue; }
        const core = c === 'HPO4' ? 'PO4' : c, b = L.find(i => i !== c && !metalIn(C, i) && C.byId[i].of[core]); if (!b) continue; seen[b] = 1; if (b === 'Cr2O7') { say.push(`${nm(b)} 在水里总有一点变成 ${nm(c)}。`); continue; } const more = (C.byId[b].of.H || 0) > (C.byId[c] && C.byId[c].of.H || 0); say.push(more ? base && base !== b ? `${inWater(nm(b))} 把 H^+ 交给 ${nm(base)}，成了 ${nm(c)}。` : `${inWater(nm(b))} 交出 H^+，成了 ${nm(c)}。` : `${nm(b)} 得到 H^+，成了 ${nm(c)}。`); }
      const N = io.map(i => i === 'OH' ? 'OH^-' : nm(i)); return `${say.join('')}${N.length > 1 ? N.slice(0, -1).join('、') + ' 和 ' + N[N.length - 1] + ' ' : ''}的离子积超过了 ${nm(sr)} 的溶度积，多出来的沉下去，直到离子积落回溶度积。`;
    }
    if (k === 'turn' && q.l.length === 1) return `${nm(sl)} 脱水，变成 ${nm(sr)}。`;
    if (k === 'turn') { const ac = H ? 'H' : L.includes('OH') ? '' : L.find(i => i !== sl && acidic(C, i)), M = metalIn(C, sl); if (!weak && ac && M && F[M]) return `${nm(ac)} 把 ${nm(sl)} 溶出来的阴离子拿走，放出的 ${nm(M)} 又结成 ${nm(sr)} 沉下来。`; if (weak) return `单比溶度积，${nm(sr)} 并不占便宜。溶液里和它配对的离子很浓，才转过去一部分。`; }
    if (k === 'free') { const cplx = L.find(i => Object.keys(C.byId[i].of).some(c => C.comp[c].z > 0 && c !== 'H') && Object.keys(C.byId[i].of).length > 1), oh = F.OH && /OH/.test(nm(cplx || '')); if (oh) return `${nm(cplx)} 靠过量的 OH^- 才留在溶液里。OH^- 一少，它就退回 ${nm(sr)} 沉下来。`; if (L.length === 1) return `配体变稀了，${nm(cplx)} 散开一部分，放出的离子够得上 ${nm(sr)} 的溶度积。`; const co = i => (acidOf(C, C.byId[i]) || {}).B, ac = H ? 'H' : L.find(i => i !== cplx && acidic(C, i) && !F[co(i)]), pl = ac && Rr.find(i => i !== 'H' && co(i) && C.byId[cplx].of[co(i)]); if (pl) return `${nm(ac)} 把 ${nm(co(pl))} 变成 ${nm(pl)}，配体少了，${nm(cplx)} 就散开，放出的金属离子又生成 ${nm(sr)}。`; if (H && /OH/.test(nm(cplx || ''))) return `H^+ 把配体 OH^- 中和掉，${nm(cplx)} 散开，放出的金属离子又生成 ${nm(sr)}。`; if (weak) return `${nm(cplx)} 散开的那一点金属离子，够得上 ${nm(sr)} 的溶度积。K 小于 1，所以只析出一部分。`; }
    if (k === 'ampho' && !hyd) return `OH^- 把 ${nm(metal(sl))} 配成 ${nm(Rr[0])}，游离的少了，${nm(sl)} 只好继续溶。`;
    if (k === 'dis' && L.length > 1 && !metalIn(C, sl) && F0(C, sl).H > 0) { const b = L.find(i => i !== sl); return `${nm(b)} 从 ${nm(sl)} 那里拿走 H^+，它变成能溶的 ${nm(Rr.find(i => Object.keys(C.byId[i].of).some(c => c !== 'H' && C.byId[sl].of[c])) || Rr[0])}。`; }
    if (k === 'ab') return acidBase(C, q, L, Rr, kq, nm);
    if (k === 'cx') {
      const X = Rr.find(i => isCx(C, i)) || Rr[0], lig = ligOf(C, X, L), old = L.find(i => i !== X && isCx(C, i)), m = nm(metalIn(C, X)), r = rawOf(C).aq[X] || {}, lg = r.lg, soft = r.src === 's', k0 = K(C, q, []), gone = old && [['HF', 'F'], ['NH4', 'NH3']].find(p => Rr.includes(p[0]) && !L.includes(p[1])), ac = L.find(i => i !== lig && acidic(C, i));
      if (gone && ac) return `${nm(ac)} 把 ${nm(gone[1])} 变成 ${nm(gone[0])}，原来的配体没了，${nm(old)} 散开，放出来的 ${m} 又和 ${nm(lig)} 配成 ${nm(X)}。`;
      if (old && Object.keys(C.byId[X].of).some(c => c !== metalIn(C, X) && c !== 'H' && C.byId[old].of[c]) && L.length === 2 && Rr.length === 1) return `${nm(old)} 再接上 ${nm(lig)}，成了 ${nm(X)}。`;
      if (old && weak && q.l.length === 2 && q.r.length === 2) return `单比稳定常数，${nm(X)} 不如 ${nm(old)}。${nm(lig)} 的浓度大，才换过来一部分。`;
      if (old) return `${nm(X)} 比 ${nm(old)} 稳，${nm(lig)} 就把 ${m} 抢了过来。`;
      if (X === 'CoSCN4') return `${nm(lig)} 和 ${m} 配成蓝色的 ${nm(X)}。它在水里容易散开，丙酮让它不容易散开，蓝色才留得住。`;
      if (lg > 6 || lg == null) return k0 && !k0.soft && k0.lg < 0 && Rr.includes('H') ? `${nm(X)} 的稳定常数大，抓得住 ${m}，可是配上一个就放出 H^+，酸一积起来就走不到底，所以平时要加缓冲溶液。` : `${nm(X)} 的稳定常数大，配体够多时几乎把金属离子全收走。`;
      const n = soft ? '' : `（lgK 约 ${String(+lg.toFixed(2)).replace('-', '−')}）`;
      return lg < 0 ? `${nm(X)} 不稳${n}，全靠 ${nm(lig)} 很浓才有，一稀释就散。` : lg < 2 ? `${nm(X)} 的稳定常数小${n}，${nm(lig)} 很浓才配得出多少，稀了就散。` : `${nm(X)} 的稳定常数不算大${n}，只有一部分金属离子配上了${X === 'FeSCN' ? '。它颜色深，少量就看得出' : `，${nm(lig)} 越浓，配上的越多`}。`;
    }
    const donor = L.find(i => i !== sl && acidic(C, i)), cplx = Rr.find(i => isCx(C, i));
    return {
      turn: `${sl ? nm(sl) : ''} 溶下来的那一点离子，刚好够生成更难溶的 ${sr ? nm(sr) : ''}；这边拿走，那边继续溶。`, free: `配离子里的金属离子被夺走，生成了 ${sr ? nm(sr) : '沉淀'}：沉淀抓金属离子抓得比配体还紧。`,
      ampho: `${sl ? nm(sl) : ''} 两性，过量的 OH^- 又和它配成 ${nm(Rr[0])}。`, cxd: `${L.includes('H') ? 'H^+ 拿走阴离子，' : ''}${cplx ? nm(ligOf(C, cplx, L)) : '配体'} 把 ${sl && metal(sl) ? nm(metal(sl)) : '金属离子'} 配走，游离的少了，离子积掉到溶度积以下，沉淀只好继续溶。`,
      acd: `${L.includes('H') ? 'H^+' : nm(donor || L.find(i => i !== sl))} 把沉淀溶出来的阴离子拿走，离子积总够不到溶度积，沉淀就一直溶。`, dis: '稀释或升温让离子积低于溶度积，沉淀回到溶液里。', gas: `生成的 ${nm(Rr.find(i => C.kind(i) === 'g') || Rr[0])} 跑出溶液，反应就一直往右走。`,
      uncx: L.length === 1 ? `${nm(Rr.find(i => !metalIn(C, i)) || Rr[0])} 或金属离子变少了（冲稀了，或者被别的反应拿走），${nm(L[0])} 就散开一部分来补。` : L.includes('H') ? `H^+ 把配体拿走，${nm(L.find(i => isCx(C, i)) || L[0])} 就散开了。` : '配体被别的离子抢走，配离子散开了。', ab: '质子从强的一方交给弱的一方，两边都变得更弱。'
    }[k];
  }

  /* 通向书里的站。R 是这一步，返回站 id，最多六个；ok(id) 用来核对站还在 */
  const BY = {
    ppt: ['thm-ksp-rule', 'meth-precipitation-calc'], turn: ['thm-precipitate-conversion'], free: ['prop-complex-precipitation'], ampho: ['prop-amphoteric-hydroxide', 'form-hydroxide-ph'], cxd: ['prop-complex-precipitation', 'cor-dissolution-ways'], acd: ['thm-acid-dissolution', 'cor-dissolution-ways'], dis: ['form-ksp-solubility'],
    gas: ['meth-anion-acid-test', 'thm-acid-dissolution'], cx: ['def-stability-constant', 'meth-complex-equilibrium-calc'], uncx: ['prop-complex-acid-effect'], ab: ['prop-proton-transfer', 'thm-conjugate-pair'], redox: ['thm-redox-direction', 'form-redox-k']
  };
  const ATOM = { Cu: 'prop-copper-compounds', Cu1: 'prop-copper-oxidation-states', Ag: 'prop-silver-compounds', Fe2: 'prop-iron-ions', Fe3: 'prop-iron-ions', Co2: 'prop-iron-cobalt-nickel', Co3: 'prop-iron-cobalt-nickel', Ni: 'prop-iron-cobalt-nickel', Cr3: 'prop-chromium-redox', CrO4: 'prop-chromium-redox', Mn2: 'prop-manganese-oxidation-states', MnO4: 'prop-manganese-oxidation-states', MnO42: 'prop-manganese-oxidation-states', MnO2: 'prop-manganese-oxidation-states', Hg: 'prop-mercury-oxidation-states', Hg22: 'prop-mercury-oxidation-states', Zn: 'prop-zinc-group-compounds', Cd: 'prop-zinc-group-compounds', Pb: 'prop-tin-lead-redox', Sn2: 'prop-tin-lead-redox', Sn4: 'prop-tin-lead-redox', Al: 'prop-amphoteric-hydroxide', S2O3: 'prop-sulfur-reagents', SO3: 'prop-sulfur-reagents', H2O2: 'prop-ozone-peroxide', NO2: 'law-nitrogen-compounds', PO4: 'law-phosphorus-group', Mg: 'emp-s-solubility', Ca: 'emp-s-solubility', Ba: 'emp-s-solubility' };
  function stations(C, R, S, ok) {
    const out = [], put = a => a.forEach(i => { if (!out.includes(i) && ok(i)) out.push(i); }), els = new Set(), kinds = []; (R.eqs || []).slice(0, 3).forEach(q => { kinds.push(kindOf(C, q)); q.l.concat(q.r).forEach(x => { if (x[1] !== 'H2O') Object.keys(C.byId[x[1]].of).forEach(c => els.add(c)); }); });
    const T = S.main.v.T, ppts = (R.seen || []).filter(e => e.t === 'ppt+').flatMap(e => e.ids); kinds.forEach(k => put(BY[k].slice(0, 1))); if (ppts.length > 1 || R.passing && kinds.includes('ppt')) put(['meth-fractional-precipitation']); if (ppts.some(i => /S\d?$/.test(i) && C.byId[i].of.S)) put(['prop-sulfide-colors', 'form-sulfide-acidity']); if (kinds.includes('ppt') && els.has('H') && (R.eqs[0].r.some(x => x[1] === 'H'))) put(['form-hydroxide-ph']);
    if ((R.eqs || []).some(q => q.r.concat(q.l).some(x => /^(Cu|Zn|Cd|Ag|Ni|Co)N\d$/.test(x[1])))) put(['prop-ammine-complexes']); if (T.PP || T.MO || T.MR || T.BTB || T.Lit) put(['prop-indicator-ph-range']); if (T.EBT) put(['def-metal-indicator']); if (S.main.v.org > 0) put(['thm-distribution-law']); if (els.has('Y')) put(['prop-edta-complex']); if (els.has('SCN') || els.has('FC2') || els.has('FC3') || els.has('Dmg')) put(['prop-cation-tests']);
    if (els.has('I2') || els.has('Br2') || els.has('Cl2')) put(['prop-halogen-oxidizing']); if (R.pending && R.pending.length) put(['prop-redox-slow']); els.forEach(c => ATOM[c] && put([ATOM[c]])); kinds.forEach(k => put(BY[k])); const e = S.main.v.last && S.main.v.last.eq; if (e && Math.min(e.c.HAc || 0, e.c.Ac || 0) > .02 || e && Math.min(e.c.NH3 || 0, e.c.NH4 || 0) > .02) put(['def-buffer']);
    if (!out.length) put(['thm-ksp-rule', 'thm-redox-direction', 'prop-identification-conditions']); return out.slice(0, 6);
  }
  // 没有反应时：离沉淀最近的是谁
  function nearest(C, v) { const e = v.last && v.last.eq; if (!e) return []; return C.solids.filter(s => !s.gas && !s.hot && s.src !== 's' && !(e.s[s.id] > 0)).map(s => ion(C, s.id, e.c)).filter(x => x && x.lg < x.ksp && x.lg > x.ksp - 9).sort((a, b) => (b.lg - b.ksp) - (a.lg - a.ksp)).slice(0, 2); }
  // 溶液里现在主要有什么：[{id, c}]，浓的在前
  function mainly(C, v, n) { const s = v.last; if (!s || !s.eq || !(v.V > 0)) return []; const w = s.w || {}; return Object.keys(w).filter(i => C.byId[i] && C.kind(i) === 'aq' && !C.byId[i].org && !C.byId[i].ind && w[i] > 0).map(i => ({ id: i, c: w[i] / v.V, idle: /^(Na|K|NO3)$/.test(i) })).filter(x => x.c > 1e-9).sort((a, b) => b.c - a.c).slice(0, n || 8); }

  /* ==================== 三、闯关 ====================
     {id, t 名字, ask 目标, kit 限定的试剂, start 开局已经倒好的, hint, goal(x) → true | 还差什么, tell 过关后的道理, n 站, sol 一条走得通的做法}
     x：{v 手上的容器, all 所有容器, hist 每一步的样子 [{c 颜色, o 四氯化碳层, s 沉淀 id, p pH}], …下面这些量法} */
  const gauge = (C, S, hist) => {
    const vs = [S.main].concat(S.side).map(t => t.v), eq = v => v.last && v.last.eq, x = { C, v: S.main.v, all: vs, hist };
    x.tot = (v, c) => (v.T[c] || 0); x.all0 = c => vs.reduce((t, v) => t + x.tot(v, c), 0); x.sol = (v, id) => eq(v) ? (eq(v).s[id] || 0) * v.V : 0;
    x.down = (v, c) => { const e = eq(v); if (!e) return 0; let t = 0; for (const id in e.s) t += e.s[id] * v.V * (C.byId[id].of[c] || 0); return t; };    // 这种元素有多少在沉淀里
    x.up = (v, c) => x.tot(v, c) - x.down(v, c); x.dry = v => !eq(v) || C.look(stOf(C, v)).solids.length === 0; x.pH = v => pHof(v); x.aq = (v, id) => eq(v) ? eq(v).c[id] || 0 : 0; x.saw = f => hist.some(f); x.cn = v => lookOf(C, v).cn;
    // 两种元素分在两处：a 的绝大部分在一处，那一处几乎没有 b；反过来也一样
    x.apart = (a, b, k = .03) => { const A = x.all0(a), B = x.all0(b), p = vs.findIndex(v => x.tot(v, a) > A * (1 - k) && x.tot(v, b) < B * k), q = vs.findIndex(v => x.tot(v, b) > B * (1 - k) && x.tot(v, a) < A * k); return p >= 0 && q >= 0 && p !== q; };
    return x;
  };
  const MISSIONS = [
    { id: 'deep-blue', t: '从浅蓝到深蓝', ask: '先让蓝色沉淀出来，再把它全部溶掉，溶液要变成深蓝。', kit: ['CuSO4', 'NaOH', 'NH3c', 'HCl'], hint: '先少加氨水，出了沉淀再接着加。用盐酸也能溶，但那样颜色不对。',
      goal: x => !x.saw(h => h.s.includes('CuOH2')) ? '还没见到蓝色沉淀' : !x.dry(x.v) ? '杯里还有沉淀' : x.aq(x.v, 'CuN4') > .5 * x.tot(x.v, 'Cu') / x.v.V || '沉淀没了，可溶液还不是铜氨的深蓝',
      tell: '氨先当碱用，把 Cu^{2+} 变成 Cu(OH)_2；量多了又当配体，把 Cu^{2+} 收成 [Cu(NH_3)_4]^{2+}。同一瓶试剂，少和多是两件事。', n: ['prop-ammine-complexes', 'prop-complex-precipitation'], sol: [['+', 'CuSO4', 1], ['+', 'NH3c', .05], ['+', 'NH3c', 5]] },
    { id: 'agcl-back', t: '溶了再请回来', ask: '让 AgCl 溶进氨水，再不加银盐，把它变回沉淀。', start: [['+', 'AgNO3', 1], ['+', 'NaCl', 1]], kit: ['NH3', 'HNO3', 'NaOH', 'H2O'], hint: '银离子被氨配走了。想办法把氨拿走。',
      goal: x => !x.saw(h => !h.s.length && h.k > 2) ? '先让白色沉淀全部溶掉' : x.sol(x.v, 'AgCl') > .9 * x.tot(x.v, 'Ag') || '溶是溶了，还没变回来',
      tell: 'NH_3 把 Ag^+ 配成 [Ag(NH_3)_2]^+，AgCl 就溶；HNO_3 把 NH_3 变成 NH_4^+，配体没了，Ag^+ 又碰上 Cl^-。这一溶一回，正是鉴定 Cl^- 的办法。', n: ['prop-silver-compounds', 'prop-complex-acid-effect', 'prop-anion-tests-precip'], sol: [['+', 'NH3', 5], ['+', 'HNO3', 5], ['+', 'HNO3', 1]] },
    { id: 'agi', t: '溶掉 AgI', ask: '杯底是 AgI。让它一点不剩。', start: [['+', 'AgNO3', .2], ['+', 'KI', .2], ['+', 'H2O', 1]], kit: ['NH3c', 'Na2S2O3', 'HNO3', 'NaCl'], hint: '算一算：氨水的 Ksp·β_2 只有 10^{-9} 上下。架上还有一种抓银抓得更紧的。',
      goal: x => x.dry(x.v) && x.tot(x.v, 'Ag') > .9 * x.all0('Ag') || '黄色沉淀还在',
      tell: '换一个配体，K = Ksp·β_2 就换一个数。[Ag(NH_3)_2]^+ 的 lgβ_2 是 7.05，[Ag(S_2O_3)_2]^{3-} 是 13.46，差六个多数量级，AgI 就从不溶变成能溶。定影用它，也是这个道理。', n: ['prop-complex-precipitation', 'prop-silver-compounds', 'prop-ksp-compare'], sol: [['+', 'Na2S2O3', 5], ['+', 'Na2S2O3', 1]] },
    { id: 'turn', t: '白的变黄的', ask: '杯里是白色的 AgCl。别让它先溶掉，直接变成黄色的沉淀。', start: [['+', 'AgNO3', 1], ['+', 'NaCl', 1]], kit: ['KI', 'NaOH', 'HNO3', 'K2CrO4'], hint: '哪种银盐比 AgCl 更难溶，又是黄色？',
      goal: x => x.sol(x.v, 'AgI') > .9 * x.tot(x.v, 'Ag') || (x.saw(h => h.s.includes('AgI')) ? '黄的出来了，白的还没变完' : '还是白色沉淀'),
      tell: 'AgCl 溶下来的那点 Ag^+，已经够让 AgI 沉淀。转化的 K 等于两个 Ksp 相除，约 2×10^{6}，所以几乎走到底。反过来想把 AgI 变成 AgCl，就办不到。', n: ['thm-precipitate-conversion', 'prop-ksp-compare'], sol: [['+', 'KI', 1], ['+', 'KI', .1]] },
    { id: 'fe-al', t: '铁和铝，各回各家', ask: '杯里混着 Fe^{3+} 和 Al^{3+}。把它们分到两支容器里，各自混进去的不超过百分之三。', start: [['+', 'FeCl3', 1], ['+', 'AlCl3', 1]], kit: ['NaOHc', 'NH3', 'HCl', 'KSCN'], hint: '两种氢氧化物，只有一种怕过量的碱。先加碱，再离心。',
      goal: x => x.apart('Fe3', 'Al') || (x.down(x.v, 'Fe3') > .9 * x.all0('Fe3') && x.down(x.v, 'Al') < .05 * x.all0('Al') ? '沉淀里只剩铁了，离心把它们分开' : '还混在一起'),
      tell: 'Al(OH)_3 两性，过量 NaOH 里变成 [Al(OH)_4]^- 留在清液；Fe(OH)_3 不理它，沉在底下。换成氨水就不行，两种都沉。', n: ['prop-amphoteric-hydroxide', 'meth-hydroxide-separation'], sol: [['+', 'NaOHc', 5], ['spin', 'liq']] },
    { id: 'fe-mg', t: '只沉一个', ask: '杯里有 Fe^{3+} 和 Mg^{2+}。让铁全部沉下去，镁全部留在溶液里。', start: [['+', 'FeCl3', 1], ['+', 'MgCl2', 1]], kit: ['NaOH', 'NH3', 'NH4Cl', 'HCl'], hint: 'Mg(OH)_2 要 pH 到 10 左右才沉。氨水单独加，pH 会冲得太高，先放点东西压住它。',
      goal: x => x.down(x.v, 'Fe3') < .99 * x.all0('Fe3') ? '铁还没有沉完' : x.down(x.v, 'Mg') > .02 * x.all0('Mg') ? '镁也跟着沉了' : x.aq(x.v, 'NH4') > .1 || '两种离子分开了，可是 pH 没有压住：再加一点就会沉出镁。换缓冲溶液来做',
      tell: 'NH_3 和 NH_4Cl 组成缓冲溶液，pH 停在 9 上下：对 Fe(OH)_3 早就够了，对 Mg(OH)_2 还差一截。定性分析把第三组和第四、五组分开，靠的就是这一手。', n: ['meth-hydroxide-separation', 'prop-ammonia-buffer-groups', 'form-hydroxide-ph'], sol: [['+', 'NH4Cl', 5], ['+', 'NH3', 1]] },
    { id: 'no-scn', t: '不用 KSCN', ask: '这杯黄色溶液里有没有 Fe^{3+}？架上没有 KSCN，用别的办法给出一个铁证。', start: [['+', 'FeCl3', .5]], kit: ['FC2', 'FC3', 'NaOH', 'NaF', 'NaCl'], hint: '亚铁氰化钾和铁氰化钾，一个认 Fe^{3+}，一个认 Fe^{2+}。',
      goal: x => x.v.last && x.v.last.eq && Object.keys(x.v.last.eq.s).some(i => x.C.byId[i].of.Fe3 && x.C.byId[i].of.FC2) || (x.down(x.v, 'Fe3') > 1e-6 ? '红棕色沉淀只能说像铁，再找一个专认它的' : '还没有看到特征的颜色'),
      tell: 'Fe^{3+} 遇 [Fe(CN)_6]^{4-} 得到深蓝色沉淀，Fe^{2+} 遇 [Fe(CN)_6]^{3-} 也是深蓝。电荷正好错开：三价的铁配四价的根。', n: ['prop-cation-tests', 'prop-iron-ions', 'def-identification-reaction'], sol: [['+', 'FC2', .1]] },
    { id: 'fe-co', t: '红色底下的蓝', ask: '溶液里有 Co^{2+}，也混进了一点 Fe^{3+}。加 KSCN 会一片血红。想办法让 Co^{2+} 的蓝色显出来。', start: [['+', 'CoCl2', 1], ['+', 'FeCl3', .05]], kit: ['KSCN', 'NaF', 'Ace', 'NaCl'], hint: '先给 Fe^{3+} 找一个它更喜欢、又没有颜色的配体。蓝色的硫氰酸钴在水里站不稳，换个环境。',
      goal: x => x.tot(x.v, 'SCN') < 1e-6 ? '还没有加显色剂' : !/蓝/.test(x.cn(x.v)) ? (x.tot(x.v, 'F') > 1e-6 ? '红色压住了，蓝色还没有出来' : '还看不到蓝色') : x.tot(x.v, 'F') > 1e-6 || '看到蓝色了，但铁还没有掩蔽',
      tell: 'F^- 把 Fe^{3+} 收成无色的 [FeF_6]^{3-}，这叫掩蔽；丙酮让 [Co(SCN)_4]^{2-} 不容易散开，蓝色才看得清。', n: ['meth-improve-selectivity', 'prop-cation-tests', 'prop-iron-ions'], sol: [['+', 'NaF', 1], ['+', 'NaF', 1], ['+', 'NaF', 1], ['+', 'KSCN', 5], ['+', 'Ace', 5]] },
    { id: 'buffer', t: 'pH 5.0，还要稳', ask: '配一份 pH 在 4.9 到 5.1 之间的缓冲溶液，HAc 和 Ac^- 都不低于 0.05 mol/L。', kit: ['HAc', 'NaAc', 'NaOH', 'HCl', 'H2O'], hint: '醋酸的 pKa 是 4.75。pH 要高出 0.25，Ac^- 就得是 HAc 的 1.8 倍左右。醋酸瓶是 2 mol/L，醋酸钠瓶是 1 mol/L。',
      goal: x => { const p = x.pH(x.v), a = x.aq(x.v, 'HAc'), b = x.aq(x.v, 'Ac'); return p == null || !(a + b > 1e-3) ? '先倒酸和盐' : a < .05 || b < .05 ? '有一种太稀，缓冲能力不够' : p < 4.9 ? `pH 是 ${p.toFixed(2)}，偏酸` : p > 5.1 ? `pH 是 ${p.toFixed(2)}，偏碱` : true; },
      tell: 'pH = pKa + lg([Ac^-]/[HAc])。想要 5.0，先挑 pKa 靠近它的酸，再用比值补上差的 0.25。用 NaOH 中和掉一部分 HAc，也走得通。', n: ['form-ph-buffer', 'meth-buffer-prep', 'prop-buffer-range'], sol: [['+', 'HAc', 1], ['+', 'HAc', 1], ['+', 'HAc', 1], ['+', 'NaAc', 5], ['+', 'NaAc', 5], ['+', 'NaAc', 1]] },
    { id: 'pink', t: '刚好变红', ask: '1 mL 醋酸里有酚酞。用 NaOH 滴到浅红，pH 别超过 10。', start: [['+', 'HAc', 1], ['+', 'PP', .1]], kit: ['NaOH', 'HCl', 'H2O'], hint: '两瓶都是 2 mol/L，先算大概要多少，最后几滴慢慢来。过了头，用盐酸也能退回来。',
      goal: x => { const p = x.pH(x.v); return p < 8.2 ? '还没有变红' : p > 10 ? '过头了，红得太深' : x.tot(x.v, 'Ac') > 1e-3 || '醋酸不见了'; },
      tell: '恰好中和时杯里是 NaAc，它自己偏碱，pH 约 9.4，正好落在酚酞的变色范围里。强碱滴弱酸要选酚酞，原因就在这里。', n: ['form-titration-weak-acid', 'meth-indicator-choice', 'prop-indicator-ph-range'], sol: [['+', 'NaOH', 1]] },
    { id: 'mohr', t: '砖红色那一滴', ask: '测 NaCl 的浓度：加上指示剂，用 AgNO_3 滴到刚出现砖红色。', start: [['+', 'NaCl', 1]], kit: ['AgNO3', 'K2CrO4', 'NaOH', 'HNO3'], hint: '指示剂要先放，一两滴就够。快到终点时一滴一滴加。',
      goal: x => x.tot(x.v, 'CrO4') < 1e-6 ? '还没有加指示剂' : !(x.sol(x.v, 'Ag2CrO4') > 0) || !x.hist.length || !x.hist[x.hist.length - 1].s.includes('Ag2CrO4') ? '还没有砖红色' : x.tot(x.v, 'Ag') > 1.35 * x.tot(x.v, 'Cl') ? '滴过头了，银多了三成以上' : x.down(x.v, 'Cl') > .97 * x.tot(x.v, 'Cl') || 'Cl^- 还没有沉完',
      tell: 'AgCl 需要的 Ag^+ 少，先沉；等 Cl^- 差不多沉完，[Ag^+] 才涨到够 Ag_2CrO_4 用。先后分得开，才能拿第二种沉淀报信。这就是莫尔法。', n: ['meth-mohr', 'meth-fractional-precipitation'], sol: [['+', 'K2CrO4', .1], ['+', 'AgNO3', 1], ['+', 'AgNO3', .05], ['+', 'AgNO3', .05]] },
    { id: 'cu-zn', t: '酸里通硫化氢', ask: '杯里有 Cu^{2+} 和 Zn^{2+}。让铜全部变成硫化物沉下去，锌一点也别沉，再把两样分到两处。', start: [['+', 'CuSO4', 1], ['+', 'ZnSO4', 1]], kit: ['H2S', 'HCl', 'Na2S', 'NaOH'], hint: '酸越强，S^{2-} 越少。CuS 几乎不在乎，ZnS 在乎。',
      goal: x => x.all0('S') < 1e-6 ? '还没有硫离子' : x.all.some(v => x.sol(v, 'ZnS') > .03 * x.all0('Zn')) ? 'ZnS 也沉了，酸度不够' : x.apart('Cu', 'Zn') || (x.all.some(v => x.down(v, 'Cu') > .97 * x.all0('Cu')) ? '铜沉干净了，离心分开' : '铜还没有沉完'),
      tell: 'H_2S 是很弱的酸，[S^{2-}] 被 [H^+] 压着走，酸度每大十倍它就小一百倍。盐酸里只够 CuS 用，够不着 ZnS。硫化氢系统的第二组就是这样分出来的。', n: ['form-sulfide-acidity', 'prop-h2s-group', 'prop-sulfide-colors'], sol: [['+', 'HCl', 5], ['+', 'H2S', 5], ['spin', 'liq']] },
    { id: 'mg', t: '不用酸也能溶', ask: '杯底是 Mg(OH)_2。架上没有酸，让它全部溶掉。', start: [['+', 'MgCl2', 1], ['+', 'NaOH', .3]], kit: ['NH4Cl', 'NH3', 'NaCl', 'H2O'], hint: '架上有一种盐，水溶液里带着一个弱酸。',
      goal: x => x.dry(x.v) && x.tot(x.v, 'Mg') > .9 * x.all0('Mg') && x.tot(x.v, 'Mg') > 5e-5 || '沉淀还在',
      tell: 'NH_4^+ 是弱酸，能把 OH^- 收走，变成 NH_3 和水。[OH^-] 一降，离子积就不够了。所以铵盐能溶 Mg(OH)_2，溶不动 Fe(OH)_3。', n: ['thm-acid-dissolution', 'cor-dissolution-ways', 'form-hydroxide-ph'], sol: [['+', 'NH4Cl', 5]] },
    { id: 'pbi2', t: '黄金雨', ask: '做出黄色的 PbI_2，热水里让它溶干净，再放凉，等它重新析出来。', kit: ['PbNO3', 'KI', 'H2O', 'HNO3'], hint: '量要少：各滴几滴，多加些水，再加热。',
      goal: x => { const a = x.hist.findIndex(h => h.s.includes('PbI2')); if (a < 0) return '还没有黄色沉淀'; const b = x.hist.findIndex((h, i) => i > a && !h.s.length && h.T >= 60); if (b < 0) return x.v.temp >= 60 ? '热了还没溶完，加点水' : '加热，让它溶掉'; return x.v.temp < 40 && x.sol(x.v, 'PbI2') > 0 && x.hist[x.hist.length - 1].s.includes('PbI2') || '溶干净了，放凉看看'; },
      tell: 'PbI_2 溶解要吸热，温度高，Ksp 就大。热的时候装得下，凉了装不下，多出来的慢慢长成金黄的小片。重结晶用的是同一件事。', n: ['form-ksp-solubility', 'thm-ksp-rule'], sol: [['+', 'PbNO3', .2], ['+', 'KI', .4], ['+', 'H2O', 5], ['+', 'H2O', 5], ['T', 80], ['T', 25]] },
    { id: 'ccl4', t: '先紫，后褪', ask: '下面一层是四氯化碳。先让它变紫，再让紫色褪干净。', start: [['+', 'KI', .1], ['+', 'H2O', 1], ['+', 'CCl4', 1]], kit: ['Cl2', 'KBr', 'HCl', 'H2O'], hint: '一瓶就够。先少加，看到紫色以后接着加，褪色要等几秒。',
      goal: x => !x.saw(h => /紫/.test(h.o || '')) ? '四氯化碳层还没有变紫' : (h => h.o === '无色')(x.hist[x.hist.length - 1]) || '紫色还在，接着来',
      tell: 'Cl_2 先把 I^- 氧化成 I_2，溶进四氯化碳是紫色；Cl_2 再多，I_2 又被氧化成无色的 IO_3^-。做 Br^-、I^- 混合液的鉴定时，要等紫色褪掉才看得见溴的橙黄。', n: ['meth-halide-mixture', 'prop-halogen-oxidizing', 'thm-distribution-law'], sol: [['+', 'Cl2', .1], ['+', 'Cl2', 5], ['wait'], ['+', 'Cl2', 5], ['wait']] },
    { id: 'brown', t: '去掉棕色，留下白色', ask: '用 KI 测铜：先让 Cu^{2+} 和 I^- 反应完，再把棕黄色去掉，杯里只剩白色沉淀。', start: [['+', 'CuSO4', 1]], kit: ['KI', 'Na2S2O3', 'HCl', 'NaOH'], hint: '棕黄色是 I_2。专门对付它的那瓶叫硫代硫酸钠。',
      goal: x => !x.saw(h => /棕|黄|橙/.test(h.c)) ? '还没有看到碘的棕黄色' : x.cn(x.v) !== '无色' ? '颜色还没有去干净' : x.sol(x.v, 'CuI') > .8 * x.all0('Cu') + .8 * x.all0('Cu1') || '白色的 CuI 不够，铜没有反应完',
      tell: 'Cu^{2+} 氧化 I^-，自己落成难溶的 CuI，这才把 Cu^{2+}/Cu^+ 的电势抬了上去。放出的 I_2 用 Na_2S_2O_3 滴，量出碘就量出了铜，这是间接碘量法。', n: ['meth-iodometry', 'prop-copper-oxidation-states', 'prop-potential-precipitate'], sol: [['+', 'KI', 5], ['wait'], ['+', 'Na2S2O3', 1], ['+', 'Na2S2O3', .2]] },
    { id: 'purple', t: '无色变紫红', ask: '溶液里只有一点点 Mn^{2+}，看不出颜色。让它变成紫红色，证明它在。', start: [['+', 'MnSO4', .05]], kit: ['HNO3', 'BiO3', 'H2O2', 'NaOH'], hint: '要把 Mn(II) 一路氧化到 Mn(VII)，氧化剂得比 MnO_4^- 还强，而且要在酸里。',
      goal: x => x.tot(x.v, 'MnO4') > .5 * (x.all0('Mn2') + x.all0('MnO4') + x.all0('MnO2')) && /紫/.test(x.cn(x.v)) || '还没有紫红色',
      tell: 'NaBiO_3 的电势 1.80 V，压得过 MnO_4^-/Mn^{2+} 的 1.51 V。双氧水的 1.76 V 看着也够，可是 MnO_4^- 一露头就被它还原了。', n: ['prop-cation-tests', 'cor-oxidant-strength', 'prop-manganese-oxidation-states'], sol: [['+', 'HNO3', 1], ['+', 'BiO3', .1]] },
    { id: 'green', t: '高锰酸钾变绿', ask: '把紫红色的 KMnO_4 变成绿色的溶液，别弄出棕黑色沉淀。', start: [['+', 'KMnO4', .5]], kit: ['Na2SO3', 'NaOHc', 'H2SO4', 'H2O'], hint: '还原到哪一价，酸碱说了算。绿色的 MnO_4^{2-} 只在很强的碱里待得住，还原剂也要少。',
      goal: x => x.tot(x.v, 'MnO42') > .8 * (x.all0('MnO4') + x.all0('MnO42') + x.all0('MnO2') + x.all0('Mn2')) && x.dry(x.v) || (x.sol(x.v, 'MnO2') > 0 || x.tot(x.v, 'MnO2') > 1e-6 ? '还原过头，出了 MnO_2' : '还没有变成纯粹的绿色'),
      tell: '同是 SO_3^{2-}，酸里把 MnO_4^- 还原到 Mn^{2+}，中性里到 MnO_2，强碱里只到 MnO_4^{2-}。半反应里带 H^+ 的，电势都要看酸度脸色。', n: ['prop-manganese-oxidation-states', 'prop-potential-acidity'], sol: [['+', 'NaOHc', 5], ['+', 'Na2SO3', .05]] },
    { id: 'cr', t: '绿变黄，黄变橙', ask: '从绿色的 Cr^{3+} 出发，先变成黄色的 CrO_4^{2-}，再变成橙色的 Cr_2O_7^{2-}。', start: [['+', 'CrCl3', 1]], kit: ['NaOHc', 'H2O2', 'H2SO4', 'Cl2'], hint: '碱里用双氧水氧化，酸里再变橙。双氧水够用就行，多出来的到了酸里会把铬又还原回去。',
      goal: x => { const t = x.all0('Cr3') + x.all0('CrO4'); return !x.saw(h => h.y > .8) ? '还没有变成黄色的铬酸根' : x.tot(x.v, 'CrO4') < .8 * t ? '铬又变回三价了，双氧水加多了' : x.pH(x.v) < 5 && /橙|黄/.test(x.cn(x.v)) || '黄色有了，再把它酸化'; },
      tell: 'Cr(III) 在碱里好氧化，Cr(VI) 在酸里氧化性强。两头的脾气正好相反，所以氧化要在碱里做，拿它当氧化剂要在酸里做。黄变橙不动电子，只是 2CrO_4^{2-} + 2H^+ 缩成一个 Cr_2O_7^{2-}。', n: ['prop-chromium-redox', 'prop-potential-acidity', 'prop-cation-tests'], sol: [['+', 'NaOHc', 1], ['+', 'H2O2', .2], ['+', 'H2SO4', 1], ['+', 'H2SO4', 1]] },
    { id: 'three', t: '三样分三处', ask: '杯里有 Cu^{2+}、Fe^{3+}、Al^{3+}。分成三处，每处只留一种，混进去的不超过百分之五。', start: [['+', 'CuSO4', 1], ['+', 'FeCl3', 1], ['+', 'AlCl3', 1]], kit: ['NH3c', 'NH4Cl', 'NaOHc', 'HCl'], hint: '先用氨水留住铜，离心；再把沉淀拿来，用强碱分铁和铝。氨水太浓，铝会溶掉一点，加些 NH_4Cl 压住 pH。',
      goal: x => { const el = ['Cu', 'Fe3', 'Al'], own = el.map(a => x.all.findIndex(v => x.tot(v, a) > .95 * x.all0(a) && el.every(b => b === a || x.tot(v, b) < .05 * x.all0(b)))); return new Set(own.filter(i => i >= 0)).size === 3 || (own.some(i => i >= 0) ? '已经分出一样，接着来' : '还混在一起'); },
      tell: '过量氨水只肯和 Cu^{2+} 配位，Fe^{3+}、Al^{3+} 都成了氢氧化物；再用过量 NaOH，只有 Al(OH)_3 溶。每一步只请走一样，这就是系统分析的走法。', n: ['def-systematic-analysis', 'prop-ammine-complexes', 'prop-amphoteric-hydroxide'], sol: [['+', 'NH4Cl', 5], ['+', 'NH3c', 1], ['+', 'NH3c', 1], ['spin', 'sol'], ['+', 'NaOHc', 5], ['spin', 'liq']] },
    { id: 'metal', t: '把铜捞出来', ask: '从蓝色的 CuSO_4 溶液里，把铜变成金属拿出来，溶液要褪到无色。', start: [['+', 'CuSO4', 1]], kit: ['Zn0', 'Fe0', 'NaOH', 'KI'], hint: '找一种比铜活泼的金属。铁也行，可是溶液会带浅绿。', goal: x => x.tot(x.v, 'Cu0') > .95 * (x.all0('Cu') + x.all0('Cu0')) ? x.cn(x.v) === '无色' || '铜出来了，溶液还有颜色' : x.tot(x.v, 'Cu0') > 1e-6 ? '出来了一些，再等等' : '还没有看到金属铜',
      tell: 'Zn^{2+}/Zn 是 -0.763 V，Cu^{2+}/Cu 是 0.337 V，差了 1.1 V，电子一路从锌跑到铜。这 1.1 V 搭成电池，就是丹尼尔电池。', n: ['thm-redox-direction', 'def-galvanic-cell', 'form-redox-k'], sol: [['+', 'Zn0', .1], ['wait']] }
  ];
  // 一步的样子，记进历史给目标用
  const brief = (C, S, R, op) => ({ k: 0, c: R.look.cn, o: R.look.org ? R.look.org.cn : '', s: R.look.solids.map(s => s.id), p: R.pH == null ? null : +R.pH.toFixed(2), T: S.main.v.temp, y: (S.main.v.T.CrO4 || 0) / ((S.main.v.T.CrO4 || 0) + (S.main.v.T.Cr3 || 0) || 1), op: op[0] });
  const judge = (C, m, S, hist) => { let r; try { r = m.goal(gauge(C, S, hist.map((h, i) => Object.assign({}, h, { k: i + 1 })))); } catch (e) { r = '还没有到'; } return r === true ? { ok: true } : { ok: false, say: typeof r === 'string' ? r : '还没有到' }; };

  return { CAP, RACK, fresh, run, ml, lookOf, keep, due, pHof, opName, qty, strength, eqStr, smell, fOf, K, Qof, ion, kindOf, because, stations, nearest, mainly, fcp, pairs, p10, missions: MISSIONS, brief, judge };
});
