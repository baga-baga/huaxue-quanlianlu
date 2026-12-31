/* sleuth.js：盲样侦探。
   前半截 SleuthLogic 不碰页面：出题、台面动作、看到什么、书上的做法、推理核对，node 里 tools/sleuth-test.js 直接用它。
   现象全部由 chem.js 现算；这里只做两件事：把几种沉淀混在一起时眼睛分不出来的并掉，把气味和试纸留到学生动手闻、动手试的时候才说。
   后半截是页面。存 hx-sleuth = {v, runs:{关:{seed,ops,marks,rep}}, lv:{关:{n,ok,best,last}}, day:{日期:{ok,n,ops}}} */
(function (root, make) {
  const L = make(); if (typeof module === 'object' && module.exports) module.exports = L; else root.SleuthLogic = L;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 离子 ---------- */
  const ION = {};
  `Ag|Ag^+|1;Pb|Pb^{2+}|2;Hg22|Hg_2^{2+}|2;Cu|Cu^{2+}|2;Cd|Cd^{2+}|2;Bi|Bi^{3+}|3;Fe3|Fe^{3+}|3;Fe2|Fe^{2+}|2;Al|Al^{3+}|3;Cr3|Cr^{3+}|3;Mn2|Mn^{2+}|2;Zn|Zn^{2+}|2;Co2|Co^{2+}|2;Ni|Ni^{2+}|2;Mg|Mg^{2+}|2;Ca|Ca^{2+}|2;Ba|Ba^{2+}|2;NH4|NH_4^+|1;K|K^+|1;Na|Na^+|1;Cl|Cl^-|-1;Br|Br^-|-1;I|I^-|-1;SO4|SO_4^{2-}|-2;SO3|SO_3^{2-}|-2;S2O3|S_2O_3^{2-}|-2;S|S^{2-}|-2;CO3|CO_3^{2-}|-2;PO4|PO_4^{3-}|-3;SiO3|SiO_3^{2-}|-2;NO2|NO_2^-|-1`
    .split(';').forEach(r => { const [id, f, z] = r.split('|'); ION[id] = { id, f, z: +z, comp: id === 'NH4' ? 'NH3' : id }; });
  const DIG = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const plain = s => String(s).replace(/_\{([^}]*)\}|_([0-9a-zA-Z])/g, (_, a, b) => (a || b).replace(/\d/g, d => DIG[d])).replace(/\^\{([^}]*)\}|\^([0-9]*[+-])/g, (_, a, b) => (a || b).replace(/\d/g, d => SUP[d]).replace('+', '⁺').replace('-', '⁻'));
  const nm = id => plain(ION[id].f), names = a => a.map(nm).join('、');

  /* ---------- 焰色 ---------- 顺序是抢眼的程度。钴玻璃滤掉黄光，只剩紫色好认 */
  const FLAME = [
    { id: 'Na', f: 'Na^+', cn: '黄色', rgb: [255, 196, 30], say: '极灵敏，手上的汗都够它显色，常把别的颜色盖住' },
    { id: 'Li', f: 'Li^+', cn: '深红色', rgb: [206, 24, 44], say: '比锶更暗一些' },
    { id: 'Sr', f: 'Sr^{2+}', cn: '洋红色', rgb: [232, 34, 84], say: '颜色亮，持续得久' },
    { id: 'Ca', f: 'Ca^{2+}', cn: '砖红色', rgb: [222, 84, 36], say: '一闪一闪，要用盐酸润湿才明显' },
    { id: 'Ba', f: 'Ba^{2+}', cn: '黄绿色', rgb: [158, 206, 56], say: '出得慢，要多烧一会儿' },
    { id: 'Cu', f: 'Cu^{2+}', cn: '绿色', rgb: [30, 168, 92], say: '氯化铜的边缘带蓝' },
    { id: 'K', f: 'K^+', cn: '紫色', rgb: [168, 112, 214], say: '很弱，有钠时要隔蓝色钴玻璃看' }];
  const flameOf = (v, glass) => {
    const c = id => (v.T[id] || 0) / Math.max(v.V, 1e-5), on = FLAME.filter(q => c(q.id) > .008), na = on.some(q => q.id === 'Na');
    if (glass) return on.filter(q => q.id === 'K'); if (na) return on.filter(q => q.id === 'Na'); const rest = on.filter(q => q.id !== 'K'); return rest.length ? rest : on;
  };

  /* ---------- 眼睛看到的 ---------- */
  const bare = c => String(c || '').replace(/^[浅淡亮]/, '').replace(/色$/, '');
  const HUE = { 白: '白', 乳白: '白', 灰白: '白', 黑: '黑', 棕黑: '黑', 黑褐: '黑', 灰黑: '黑', 紫黑: '黑', 柠檬黄: '黄', 深黄: '黄', 深绿: '绿', 金黄: '黄', 黄: '黄', 灰绿: '绿', 绿: '绿', 蓝: '蓝', 深蓝: '深蓝', 红棕: '红棕', 棕褐: '棕', 砖红: '砖红', 棕红: '砖红', 灰: '灰', 银白: '灰', 银灰: '灰' };
  const hue = cn => cn === '淡黄色' ? '淡黄' : HUE[bare(cn)] || bare(cn);
  const STR = { 白: 0, 黑: 4, 深蓝: 3, 红棕: 2, 棕: 2, 砖红: 2, 鲜红: 2, 橙红: 2 }, str = h => STR[h] == null ? 1 : STR[h];
  // 混在一起的沉淀：深色盖浅色，颜色相近的并成一种
  function eyes(look) {
    const s = look.solids || []; if (s.length < 2) return look; const h = s.map(x => hue(x.cn));
    const keep = s.filter((x, i) => !s.some((y, j) => j !== i && (str(h[j]) > str(h[i]) && y.n > x.n * (str(h[j]) > 1 ? .12 : .5) || (h[j] === h[i] || h[i] === '淡黄' && h[j] === '黄' ) && (y.n > x.n || y.n === x.n && j < i) || h[i] === '白' && h[j] === '淡黄' && y.n > x.n * .4 || h[i] === '淡黄' && h[j] === '白' && y.n >= x.n * 2.5)));   // 白的和淡黄的混在一起，看着只有一种颜色
    return Object.assign({}, look, { solids: keep.length ? keep : s.slice(0, 1) });
  }
  const HIDE = [[/的银(?=[，。]|$)/g, '的金属粉末'], [/的铋(?=[，。]|$)/g, '的粉末'], [/的铜(?=[，。]|$)/g, '的金属'], [/的细小汞珠/g, '的沉淀'], [/黑色的汞/g, '黑色的沉淀'], [/，像是能点燃的氢气|，是能点燃的氢气/g, ''], [/，能让带火星的木条复燃/g, '']];
  const wash = t => HIDE.reduce((s, [a, b]) => s.replace(a, b), t);

  /* ---------- 台面动作 ----------
     S = {n 已经用到几号, tubes:[{id, v, look, log:[{op, t 加了什么, s 看到什么, sig, eqs, i 第几步}], air 刚跑出来的气体, from 从哪支分出来的, path:[步的下标]}]}
     op：['new',瓶]  ['+',管,试剂,'d'|'m']  ['j',管,瓶,'d'|'m']  ['hot',管] ['cool',管] ['air',管]  ['spin',管] ['half',管]
         ['nose',管] ['pap',管,'lit'|'pb'|'ki'|'lime']  ['fire',管,1?]  ['toss',管]
     动作不改旧台面，撤销就是退回上一张。 */
  const MORE = { NH4SCN: { id: 'NH4SCN', nm: '浓硫氰酸铵', f: 'NH_4SCN', c: '6', of: { NH3: 6, H: 6, SCN: 6 } } }, reagOf = (C, id) => MORE[id] || C.reag(id);   // 内核试剂架上没有的
  const DOSE = { d: .1, m: 1 }, CAP = 10.5, RACK = 12;
  const PAPER = { lit: ['红石蕊试纸', '湿润的红色石蕊试纸'], pb: ['醋酸铅试纸', '湿润的醋酸铅试纸'], ki: ['碘化钾-淀粉试纸', '湿润的碘化钾-淀粉试纸'], lime: ['氢氧化钡溶液', '蘸了氢氧化钡溶液的玻璃棒'] };
  const jarOf = (P, k) => ({ id: 'jar', nm: '样品', f: '', of: P.jars[k].of });
  const SMELL = ['SO2g', 'H2Sg', 'Cl2g', 'NO2gg', 'NH3g'];
  function amt(rg, dose) { if (rg.pure) return dose === 'm' ? .3 : .1; if (rg.org) return dose === 'm' ? 1 : .5; return DOSE[dose]; }
  // 管口的气体：刚才放出来的，加上溶液里还溶着、温热时会跑出来的
  function head(C, t) {
    const g = Object.assign({}, t.air), e = t.v.last && t.v.last.eq, hot = t.v.temp > 60; if (e) C.gases.forEach(q => { const lim = q.nose ? q.nose * (hot ? .04 : 1) : q.id === 'CO2g' ? hot ? 5e-4 : .015 : 0; if (lim && (e.c[q.sp] || 0) > lim) g[q.id] = (g[q.id] || 0) + 1e-5; });
    if (g.NOg) g.NO2gg = (g.NO2gg || 0) + g.NOg; return g;
  }
  const blankSig = '无';
  function sigOf(look, ev, gas) {
    const p = [...new Set(look.solids.map(s => hue(s.cn)))].sort().join('+') || '清', o = look.org ? hue(look.org.cn) : '', g = gas.filter(x => x[1] > 2e-6), gc = g.some(x => x[0] === 'NO2gg' || x[0] === 'NOg') ? '红棕气' : g.some(x => x[0] === 'Cl2g') ? '黄绿气' : g.length ? '气泡' : '';
    return [hue(look.cn), p, o, gc, ev.some(e => e.t === 'ppt-') ? '溶' : ev.some(e => e.t === 'turn') ? '变' : ''].join('/');
  }
  /* 和 C.mix 看到的一样，但不算方程式（方程式交报告以后才给看），快一倍：试剂自己的颜色只算一次 */
  const ownMemo = {};
  function pourIn(C, v, rg, ml, o) {
    const prev = v.last, A0 = prev ? C.look(prev) : null; if (o.temp != null) v.temp = o.temp; else if (rg && !rg.pure) v.temp = (v.temp * v.V + 25 * ml / 1000) / (v.V + ml / 1000);   // 冷试剂倒进热试管，温度按体积往下掉
    let mine = null;
    if (rg) { if (!rg.pure && !rg.org) { const k = rg.id + ml; mine = rg.id !== 'jar' && ownMemo[k]; if (!mine) { const w = C.vessel(); C.add(w, rg, ml); const st = C.settle(w, { redox: false }); mine = { V: st.V, c: st.eq ? st.eq.c : {} }; if (rg.id !== 'jar') ownMemo[k] = mine; } } C.add(v, rg, ml); }
    for (const c in v.T) if (c !== 'H' && v.V > 0 && Math.abs(v.T[c]) / v.V < 1e-8) delete v.T[c];   // 洗下来的零头看不见，留着只会拖慢计算
    const st = C.settle(v, { slow: !!o.slow, air: !!o.air }); st.org = v.org; let A = A0 || { rgb: [255, 255, 255], cn: '无色', solids: [] };
    const B = C.look(st);
    if (prev && st.eq) {
      const mixOf = own => { const c = {}, w = {}; if (prev.eq) for (const k in prev.eq.c) c[k] = prev.eq.c[k] * prev.V / st.V; if (own && mine) for (const k in mine.c) c[k] = (c[k] || 0) + mine.c[k] * mine.V / st.V; for (const k in c) if (!C.byId[k].org) w[k] = c[k]; return Object.assign({}, A0, C.color(w, 2), C.hue(w, 2), { c }); };
      A = mixOf(1); if (mine) { const Z = mixOf(0); if (prev.eq && Z.cn === '无色' && B.cn === '无色' && B.solids.length) A = Object.assign(Z, { c: A.c }); else if (prev.eq && Z.cn !== A.cn && B.cn !== '无色' && (bare(A.cn) === bare(B.cn) || B.by === A.by)) A = Object.assign(Z, { c: A.c }); }   // 试剂自己的颜色还在，就说溶液变成了那个颜色
    }
    v.last = st; return { st, look: B, before: A };
  }
  function act(C, P, S, op, i) {   // → {S, no?, t?}
    const k = op[0], put = (t, more) => { const tubes = S.tubes.map(x => x.id === t.id ? t : x); return { S: Object.assign({}, S, { tubes: more ? tubes.concat(more) : tubes }), t: more || t }; };
    const log = (t, e) => { t.log = t.log.concat(Object.assign({ op, i }, e)); t.path = t.path.concat(i); };
    if (k === 'new') {
      if (S.tubes.length >= RACK) return { S, no: '试管架满了，先倒掉几支' }; const v = C.vessel(), r = pourIn(C, v, jarOf(P, op[1]), 1, {}), id = S.n + 1, look = eyes(C.look(r.st)), t = { id, v, look, log: [], air: {}, path: [] };
      const w = P.jars.length > 1 ? `取 ${P.jars[op[1]].k} 瓶 1\u00a0mL` : '取样 1\u00a0mL'; log(t, { t: w, s: `${look.cn}${look.solids.length ? '，有' + look.solids[0].cn + '固体' : '，澄清'}`, sig: hue(look.cn) + '/' + look.solids.map(x => hue(x.cn)) }); return { S: { n: id, tubes: S.tubes.concat(t) }, t };
    }
    const T0 = S.tubes.find(x => x.id === op[1]); if (!T0) return { S, no: '这支试管已经倒掉了' };
    if (k === 'toss') return { S: Object.assign({}, S, { tubes: S.tubes.filter(x => x !== T0) }), t: null };
    const t = Object.assign({}, T0, { v: C.copy(T0.v) }), v = t.v;
    const seen = (r, was) => {   // 一次混合的结果说成眼睛看到的话
      const look = eyes(r.look), A = Object.assign({}, eyes(Object.assign({}, r.before, { solids: was.solids }))), ev = C.describe(A, look, r.st, op[0] === '+' ? reagOf(C, op[2]) : null).filter(e => e.t !== 'smell').map(e => e.t === 'gas' ? Object.assign({}, e, { s: e.s.replace(/，有.*气味$/, '') }) : e).filter((e, i, a) => !(e.t === 'gas' && e.ids[0] === 'NO2gg' && a.some(q => q.t === 'gas' && q.ids[0] === 'NOg')));
      if (ev.some(e => e.t === 'ppt+') && ev.some(e => e.t === 'less')) ev.splice(ev.findIndex(e => e.t === 'less'), 1);   // 旧沉淀一边溶一边换成新沉淀，看到的只是新的那种
      if (was.org && was.org.cn !== '无色' && look.org && look.org.cn === '无色') ev.push({ t: 'org', s: `下层的${bare(was.org.cn)}色褪掉了` }); return { look, ev, gas: r.st.gas };
    };
    const run = (rg, ml, o, name) => {
      const was = T0.look, r = pourIn(C, v, rg, ml, o), q = seen(r, was); let ev = q.ev, look = q.look, gas = q.gas; const late = r.st.pending.some(p => p.after <= 5);
      if (late) { const r2 = pourIn(C, v, null, 0, { slow: true }), q2 = seen(r2, look); if (q2.ev.length) { ev = ev.concat(q2.ev.map((e, j) => j ? e : Object.assign({}, e, { s: '过几秒，' + e.s }))); look = q2.look; gas = Object.assign({}, gas); for (const g in q2.gas) gas[g] = (gas[g] || 0) + q2.gas[g]; } }
      t.look = look; t.air = gas; const s = wash(ev.map(e => e.s).join('，')) || (look.solids.length && k !== 'cool' ? '看不出变化，沉淀还在' : '看不出变化');
      log(t, { t: name, s, sig: sigOf(look, ev, Object.entries(gas)), quiet: !ev.length }); return put(t);
    };
    const wet = v.V > 0 || k === '+' || k === 'j';
    if (!wet) return { S, no: '试管是空的' };
    if (k === '+' || k === 'j') {
      const rg = k === '+' ? reagOf(C, op[2]) : jarOf(P, op[2]), a = amt(rg, op[3]); if (!rg.pure && (v.V + v.org) * 1000 + a > CAP) return { S, no: '试管快满了。分一半出来，或者另取一份' };
      const nmv = k === '+' ? rg.nm : ' ' + P.jars[op[2]].k + ' 瓶', q = rg.pure ? '一小勺' : rg.org ? `${a}\u00a0mL` : op[3] === 'm' ? '1\u00a0mL' : '两滴';
      return run(rg, a, {}, `加${nmv}${/^\d/.test(q) || /[A-Za-z]$/.test(nmv) ? ' ' : ''}${q}`);
    }
    if (k === 'hot') {
      if (v.temp > 60) return { S, no: '已经是热的' }; const e = v.last && v.last.eq, h = v.T.H2O2 || 0;   // 双氧水在碱里一热就分解，内核只算了 MnO₂ 催化的那一种，这里补上
      if (h > 1e-6 && e && e.pH > 9) { const r = pourIn(C, v, null, 0, { temp: 80, slow: true }), q = seen(r, T0.look), left = v.T.H2O2 || 0; delete v.T.H2O2; v.last = C.settle(v, { redox: false }); v.last.org = v.org; t.look = eyes(C.look(v.last)); t.air = Object.assign({}, q.gas, { O2g: left / 2 }); const s = wash(q.ev.filter(x => x.t !== 'gas').map(x => x.s).join('，')); log(t, { t: '水浴加热', s: (s ? s + '，' : '') + '冒出气泡', sig: sigOf(t.look, q.ev, Object.entries(t.air)) }); return put(t); }
      return run(null, 0, { temp: 80, slow: true }, '水浴加热');
    }
    if (k === 'cool') { if (v.temp < 40) return { S, no: '已经是凉的' }; return run(null, 0, { temp: 25 }, '放凉'); }
    if (k === 'air') return run(null, 0, { air: true, slow: true }, '敞口放一阵');
    if (k === 'spin' || k === 'half') {
      if (S.tubes.length >= RACK) return { S, no: '试管架满了，先倒掉几支' }; const id = S.n + 1; let u;
      if (k === 'half') { const w = C.take(v, v.V * 500); u = { id, v: w, air: {}, from: t.id, log: [], path: T0.path.slice() }; t.look = eyes(C.look(v.last)); u.look = eyes(C.look(w.last)); log(t, { t: `分一半到 ${id} 号`, s: '', sig: '' }); log(u, { t: `从 ${t.id} 号分来一半`, s: '', sig: '' }); }
      else {
        if (!T0.look.solids.length) return { S, no: '没有沉淀，离心也分不出东西' }; const q = C.split(v); if (v.temp > 40) for (const w of [q.sol, q.liq]) { w.temp = 25; w.last = C.settle(w, { redox: false }); } t.v = q.sol; t.look = eyes(C.look(q.sol.last)); t.air = {}; u = { id, v: q.liq, air: {}, from: t.id, log: [], path: T0.path.slice() }; u.look = eyes(C.look(q.liq.last));
        const p = t.look.solids; log(t, { t: `离心，清液倒进 ${id} 号`, s: p.length ? `剩${p[0].cn}沉淀，洗过` : '几乎没剩下沉淀', sig: 'spin' + p.map(x => hue(x.cn)).sort().join('+') }); log(u, { t: `${t.id} 号离心出来的清液`, s: u.look.cn + (u.look.solids.length ? '，冷下来又析出' + u.look.solids[0].cn + '固体' : ''), sig: 'liq' + hue(u.look.cn) + '/' + u.look.solids.map(x => hue(x.cn)) });
      }
      const r = put(t); r.S = Object.assign({}, r.S, { n: id, tubes: r.S.tubes.concat(u) }); r.t = u; r.two = [t.id, id]; return r;
    }
    const g = head(C, t), has = id => (g[id] || 0) > 3e-7;
    if (k === 'nose') { const a = SMELL.filter(has), sm = [...new Set(a.map(id => id === 'NH3g' ? '氨水那样的刺激性气味' : id === 'H2Sg' ? '臭鸡蛋气味' : id === 'SO2g' ? '烧硫磺那样的刺激性气味' : '刺激性气味'))]; log(t, { t: '扇着闻一下', s: sm.length ? '有' + sm.join('，还有') : '没有特别的气味', sig: 'nose' + sm.join(), quiet: !sm.length }); return put(t); }
    if (k === 'pap') {
      const p = op[2], [a, b] = { lit: [has('NH3g'), ['变蓝', '不变色']], pb: [has('H2Sg'), ['变黑', '不变色']], ki: [has('NO2gg') || has('Cl2g'), ['变蓝', '不变色']], lime: [(g.CO2g || 0) > 1e-6 || (g.SO2g || 0) > 1e-6, ['液滴变浑', '液滴还是清的']] }[p];
      log(t, { t: `管口放${PAPER[p][1]}`, s: (p === 'lime' ? '' : '试纸') + (a ? b[0] : b[1]), sig: p + (a ? 1 : 0), quiet: !a }); return put(t);
    }
    if (k === 'fire') { const f = flameOf(v, op[2]), s = f.length ? `火焰${op[2] ? '透出' : '显'}${f.map(q => q.cn).join('，又带')}` : op[2] ? '看不到紫色' : '火焰没有特别的颜色'; log(t, { t: op[2] ? '焰色，隔钴玻璃看' : '铂丝蘸一点做焰色', s, sig: 'fire' + (op[2] ? 'g' : '') + f.map(q => q.id).join(), quiet: !f.length, fire: f.map(q => q.id) }); return put(t); }
    return { S, no: '没有这个动作' };
  }
  const fresh = () => ({ n: 0, tubes: [] });
  const replay = (C, P, ops, upto) => { let S = fresh(); ops.slice(0, upto == null ? ops.length : upto).forEach((op, i) => { S = act(C, P, S, op, i).S; }); return S; };

  /* ---------- 关卡 ---------- pool 候选离子，show 每份样品列出几种，k 实际有几种，kit 架上的试剂 */
  const LV = [
    { id: 'bottles', t: '五瓶没贴标签', s: '不给别的试剂，五瓶溶液互相倒着认', n: 'def-systematic-analysis' },
    { id: 'cation', t: '一种阳离子', s: '样品是一种硝酸盐', pool: 'Ag Pb Cu Fe3 Fe2 Al Zn Mg Ca Ba NH4 Ni Co2 Cr3 Mn2 K Na', show: 8, k: [1, 1], kit: 'HCl NaOH NH3 H2SO4 H2O2 K2CrO4 KSCN FC3 Dmg', pap: ['lit'], n: 'prop-cation-tests' },
    { id: 'anion', t: '一种阴离子', s: '样品是一种钠盐', pool: 'Cl Br I SO4 SO3 S2O3 S CO3 PO4 SiO3 NO2', show: 8, k: [1, 1], kit: 'H2SO4 HCl HNO3 BaCl2 AgNO3 NH3 KI St HAc Cl2 CCl4', pap: ['pb', 'lime'], n: 'meth-anion-acid-test' },
    { id: 'ag', t: '银组', s: '遇稀盐酸沉淀的三种，里面有一到三种', pool: 'Ag Pb Hg22', k: [1, 3], kit: 'HCl H2O K2CrO4 NH3 HNO3', n: 'prop-hcl-group' },
    { id: 'ca', t: '钙组和易溶组', s: '硫化物都不沉淀的六种，里面有两到三种', pool: 'Ba Ca Mg NH4 K Na', k: [2, 3], kit: 'NaOH HAc NaAc K2CrO4 NH42Ox NH3 NH4Cl NH42CO3 Na2HPO4 CoN', pap: ['lit'], n: 'prop-ammonia-buffer-groups' },
    { id: 'cu', t: '铜组', s: '酸里就能成硫化物的四种，里面有两到三种', pool: 'Cu Pb Cd Bi', k: [2, 3], kit: 'H2SO4 NH3 K2CrO4 NaOH SnCl2 HNO3 HAc FC2 H2S HClc NaAc', n: 'meth-group-separation' },
    { id: 'fe', t: '铁组', s: '七种里有两到四种，掩蔽和两性都要用上', pool: 'Fe3 Al Cr3 Mn2 Zn Co2 Ni', k: [2, 4], kit: 'NaOH H2O2 HNO3 NH3 NH4Cl KSCN NH4SCN NaF Ace BiO3 Dmg Na2S HAc', n: 'meth-group-separation' },
    { id: 'cations', t: '阳离子混合', s: '两到三种，先分开再认', pool: 'Ag Pb Cu Fe3 Ni Al Zn Ba NH4 K', show: 8, k: [2, 3], kit: 'HCl H2SO4 HNO3 NaOH NH3 HAc NaAc K2CrO4 NH4Cl KSCN FC2 Dmg Na2S H2O', pap: ['lit'], n: 'meth-two-acid-two-base' },
    { id: 'anions', t: '阴离子混合', s: '两到三种，酸一加就可能少一种', pool: 'Cl Br I SO4 SO3 S2O3 S CO3 PO4 NO2', show: 8, k: [2, 3], kit: 'H2SO4 HCl HNO3 NaOH BaCl2 AgNO3 NH42CO3 NH3 MgCl2 H2O2 KI St HAc Cl2 CCl4', pap: ['pb', 'lime'], n: 'meth-halide-mixture' },
    { id: 'full', t: '综合', s: '三四种阳离子，外加可能的 Cl⁻ 和 SO₄²⁻', pool: 'Ag Pb Cu Fe3 Ni Al Zn Ba NH4 Cl SO4', show: 9, k: [3, 5], kit: 'HCl H2SO4 HNO3 NaOH NH3 HAc NaAc K2CrO4 NH4Cl KSCN FC2 Dmg Na2S H2O AgNO3 BaCl2', pap: ['lit'], n: 'def-systematic-analysis' }
  ];
  LV.forEach(l => { if (l.pool) { l.pool = l.pool.split(' '); l.kit = l.kit.split(' '); } });
  const lvOf = id => LV.find(l => l.id === id);

  /* 大计算切成小段：每算一步之前看看这一段的时间用完没有，用完就抛 PAUSE，下次从头走一遍，算过的有缓存，一晃而过 */
  const PAUSE = {}; let due = 0, got = 0; const tick = () => { if (due && got && Date.now() > due) throw PAUSE; got = 1; };
  const slice = (ms, fn) => { due = Date.now() + ms; got = 0; try { return { v: fn() }; } catch (e) { if (e === PAUSE) return null; throw e; } finally { due = 0; } };

  /* ---------- 出题 ---------- 种子是一串字，同一个种子在谁的手机上都是同一份 */
  function rng(seed) { let h = 2166136261; for (const c of String(seed)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const CLASH = [['S', 'SO3'], ['S', 'S2O3'], ['SO3', 'S2O3'], ['NO2', 'I'], ['NO2', 'S'], ['NO2', 'SO3'], ['NO2', 'S2O3'], ['NO2', 'Br'], ['Ag', 'SO4'], ['Pb', 'Cl']];   // 前七对一酸化就互相反应；Br⁻ 和 NO₂⁻ 靠架上的试剂分不开；Ag₂SO₄、PbCl₂ 微溶，这个浓度正好在沉不沉的边上
  const DREGS = [['Ag', 'SO4'], ['Pb', 'SO4'], ['Ba', 'SO4'], ['Ag', 'Cl'], ['Pb', 'Cl']];   // 在一起就沉淀，样品清亮就说明不会都有
  const foe = (T, x) => T.find(y => CLASH.concat(DREGS).some(p => p.includes(x) && p.includes(y) && x !== y));
  function mixOf(ids, conc) {   // 几种离子配成一份溶液：阳离子配硝酸根，阴离子配钠离子
    const of = { H: 0 }, add = (c, n) => { of[c] = (of[c] || 0) + n; }; let cat = 0;
    ids.forEach(id => { const q = ION[id], c = conc[id]; add(q.comp, c); if (id === 'NH4') add('H', c); if (q.z > 0) { cat++; add('NO3', c * q.z); } });
    ids.forEach(id => { const q = ION[id], c = conc[id]; if (q.z < 0) { if (cat) add('NO3', c * q.z); else add('Na', -c * q.z); } });   // 和阳离子在一起时顶掉一部分硝酸根
    if (cat && !ids.every(x => /^(NH4|K|Na|Mg|Ca|Ba)$/.test(x))) { const h = ids.includes('Bi') ? .5 : ['Fe3', 'Hg22', 'Cr3'].some(x => ids.includes(x)) ? .12 : .05; add('H', h); add('NO3', h); } if (of.NO3 < 1e-9) of.NO3 = 0; return of;
  }
  const clear = (C, of) => { const v = C.vessel(); C.add(v, { id: 'x', nm: '', f: '', of }, 1); const s = C.look(C.settle(v)); return !s.solids.length; };
  const okSet = (C, a, conc) => !CLASH.some(([x, y]) => a.includes(x) && a.includes(y)) && a.some(x => a.every(y => ION[y].z < 0) || ION[x].z > 0) && clear(C, mixOf(a, conc));
  // P = {lv, seed, kit, pap, cand, conc, truth, jars:[{k, of, id?, nm?}], names?}
  function make(C, lvId, seed) {
    for (let salt = 0; salt < 60; salt++) { const P = lvId === 'bottles' ? bottles(C, seed, salt) : draw(C, lvId, seed, salt); if (P && (P.lv !== 'bottles' || fair(C, P))) { P.salt = salt; return P; } } throw new Error('no fair sample ' + lvId + ' ' + seed);
  }
  function draw(C, lvId, seed, salt) {
    const l = lvOf(lvId), r = rng(`${lvId}|${seed}|${salt}`), cand0 = l.show ? shuffle(l.pool, r).slice(0, l.show) : l.pool, cand = l.pool.filter(x => cand0.includes(x)), conc = {}, one = l.k[1] === 1;
    cand.forEach(x => { conc[x] = one ? [.08, .1, .12][Math.floor(r() * 3)] * (x === 'SiO3' ? 2 : 1) : [.04, .05, .06][Math.floor(r() * 3)]; }); const k = l.k[0] + Math.floor(r() * (l.k[1] - l.k[0] + 1)), pick = shuffle(cand, r).slice(0, k), truth = cand.filter(x => pick.includes(x));
    if (!okSet(C, truth, conc)) return null; return { lv: lvId, seed, kit: l.kit, pap: l.pap || [], cand, conc, truth, k: l.k, jars: [{ k: '样品', of: mixOf(truth, conc) }] };
  }
  // 五瓶：从这些里挑五瓶，两两混合的现象要能把五个名字唯一地对上
  const POOL5 = 'HCl H2SO4 NaOH NH3 Na2CO3 BaCl2 AgNO3 CuSO4 FeCl3 KI K2CrO4 Na2S PbNO3 AlCl3 MgCl2 ZnSO4 NaCl KSCN NH4Cl CaCl2 Na2SO4 KBr'.split(' '), TINT = ['CuSO4', 'FeCl3', 'K2CrO4'], pairMemo = {};
  function pairSig(C, a, b) { const k = [a, b].sort().join('+'); if (pairMemo[k]) return pairMemo[k]; tick(); const [x, y] = k.split('+'), P = { jars: [{ k: 'A', of: C.reag(x).of }, { k: 'B', of: C.reag(y).of }] }; let S = act(C, P, fresh(), ['new', 0], 0).S; S = act(C, P, S, ['j', 1, 1, 'm'], 1).S; return pairMemo[k] = S.tubes[0].log[1].sig.replace(/[^/]*$/, ''); }
  const selfMemo = {}, selfSig = (C, a) => { if (selfMemo[a]) return selfMemo[a]; tick(); const P = { jars: [{ k: 'A', of: C.reag(a).of }] }; return selfMemo[a] = hue(act(C, P, fresh(), ['new', 0], 0).S.tubes[0].look.cn); };
  function perms(n) { if (perms[n]) return perms[n]; const out = [], go = (a, rest) => { if (!rest.length) out.push(a); rest.forEach((x, i) => go(a.concat(x), rest.filter((_, j) => j !== i))); }; go([], [...Array(n).keys()]); return perms[n] = out; }
  function bottles(C, seed, salt) {
    const r = rng(`bottles|${seed}|${salt}`), ids = shuffle(POOL5, r).slice(0, 5); if (ids.filter(x => TINT.includes(x)).length > 1) return null;
    return { lv: 'bottles', seed, kit: [], pap: [], jars: shuffle(ids, r).map((id, i) => ({ k: 'ABCDE'[i], id, of: C.reag(id).of })), names: ids.slice().sort((a, b) => POOL5.indexOf(a) - POOL5.indexOf(b)), truth: null };
  }
  // 五瓶的所有排法里，和 pairs（已经混过的几对）、已经看过颜色的几瓶都对得上的
  function fits(C, P, seenJars, pairs) { const n = P.names; return perms(5).filter(p => seenJars.every(i => selfSig(C, n[p[i]]) === selfSig(C, P.jars[i].id)) && pairs.every(([i, j]) => pairSig(C, n[p[i]], n[p[j]]) === pairSig(C, P.jars[i].id, P.jars[j].id))); }
  const ALLP = []; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) ALLP.push([i, j]);
  function fair(C, P) { if (P.lv === 'bottles') return fits(C, P, [0, 1, 2, 3, 4], ALLP).length === 1; const R = book(C, P); return !R.err && P.cand.every(x => !!R.has[x] === P.truth.includes(x)); }
  /* 今天的盲样：日期定关、定样品 */
  const DAILY = ['cations', 'anions', 'full', 'fe', 'cations', 'anions', 'full'];
  const daily = date => ({ lv: DAILY[Math.floor(rng('day|' + date)() * DAILY.length)], seed: 'day-' + date });

  /* ---------- 书上的做法 ----------
     照书上的方案走一遍，只凭看到的现象下结论，不看答案。每一步带一句为什么做、一句说明了什么，交了报告以后逐步重放。 */
  function book(C, P, memo) {   // memo：给一个空数组，就能配合 slice 分段算
    memo = memo || [];
    let S = fresh(); const ops = [], steps = [], has = {}, by = {}, l = P.lv, C0 = new Set(P.cand || []); let err = null;
    const view = (id, r) => { const t = S.tubes.find(x => x.id === id), e = t.log[t.log.length - 1]; const p = t.look.solids.map(s => hue(s.cn)); return { id, p, any: p.length > 0, w: p.includes('白'), sol: hue(t.look.cn), org: t.look.org ? hue(t.look.org.cn) : '', s: e.s, gone: /溶/.test(e.sig.slice(-2)), v: t.v }; };
    const go = (op, why) => { const n = ops.length; if (!memo[n]) { tick(); memo[n] = act(C, P, S, op, n); } const r = memo[n]; if (r.no) { err = err || op.join() + '：' + r.no; return null; } S = r.S; ops.push(op); steps.push({ why: why || '', so: '', S }); return r; };
    const b = {
      raw(why) { const r = go(['new', 0], why); return r ? r.t.id : 0; }, add(id, rg, d, why) { go(['+', id, rg, d], why); return view(id); }, hot(id, why) { go(['hot', id], why); return view(id); }, cool(id, why) { if (S.tubes.find(x => x.id === id).v.temp >= 40) go(['cool', id], why); return view(id); },
      spin(id, why) { const r = go(['spin', id], why); return r ? r.t.id : id; }, half(id, why) { const r = go(['half', id], why); return r ? r.t.id : id; }, see: view, pap(id, p, why) { go(['pap', id, p], why); return view(id).s.match(/变蓝|变黑|变浑/) != null; }, nose(id, why) { go(['nose', id], why); return view(id).s; }, fire(id, g, why) { go(g ? ['fire', id, 1] : ['fire', id], why); return view(id).s; }, toss(id) { if (S.tubes.some(x => x.id === id)) go(['toss', id], '用完倒掉'); },
      so(t) { if (steps.length) steps[steps.length - 1].so += (steps[steps.length - 1].so ? '' : '') + t; }, yes(x, t) { if (!has[x]) by[x] = ops.length - 1; has[x] = 1; if (t) b.so(t); }, no(t) { b.so(t); }, on: x => C0.has(x), has: x => !!has[x]
    };
    if (l === 'bottles') return bookBottles(C, P, { ops, steps, has, by, err, go });
    try { (l === 'cation' ? oneCat : l === 'anion' ? oneAn : l === 'ag' ? gAg : l === 'ca' ? gCa : l === 'cu' ? gCu : l === 'fe' ? gFe : l === 'anions' ? mixAn : mixCat)(b, P); } catch (e) { if (e === PAUSE) throw e; err = err || String(e && e.stack || e); }
    return { ops, steps, has, by, err };
  }

  function ammonium(b) { const t = b.raw('NH₄⁺ 后面加氨水、铵盐就查不出了，先另取一份来查'); b.add(t, 'NaOH', 'm', '强碱把 NH₄⁺ 变成 NH₃'); b.hot(t, '加热把 NH₃ 赶出来'); const y = b.pap(t, 'lit', '常见离子里只有它放出碱性气体。试纸不能碰到管壁上的碱液'); if (y) b.yes('NH4', '试纸变蓝，有 NH₄⁺。'); else b.no('不变色，没有 NH₄⁺。'); b.toss(t); return y; }

  function oneCat(b) {
    const t = b.raw('先看颜色'), c = b.see(t); b.so(c.sol === '无' ? '无色，Cu²⁺、Fe³⁺、Ni²⁺、Co²⁺、Cr³⁺ 都可以先放一边。' : `溶液是${c.s.split('，')[0]}的，范围一下子小了。`);
    let o = b.add(t, 'NaOH', 'd', '先加两滴，看沉淀的颜色'); for (let k = 0; k < 3 && !o.any && c.sol !== '无'; k++) o = b.add(t, 'NaOH', 'd', '样品带酸，再加两滴'); const p = o.p[0];
    if (p === '黑') { b.so('棕黑色的 Ag₂O，很像 Ag⁺，再用盐酸确认。'); const u = b.raw('另取一份确认'); if (b.add(u, 'HCl', 'd', 'AgCl 是白色凝乳状').w) b.yes('Ag', '白色凝乳状沉淀，是 Ag⁺。'); return; }
    if (p === '红棕') { b.so('红棕色的 Fe(OH)₃。'); const u = b.raw('另取一份，酸性溶液里做'); if (b.add(u, 'KSCN', 'd', 'Fe³⁺ 遇 SCN⁻ 显血红色').sol === '血红') b.yes('Fe3', '血红色，是 Fe³⁺。'); return; }
    if (p === '蓝') { b.so('浅蓝色的 Cu(OH)₂。'); const u = b.raw('另取一份'); if (b.add(u, 'NH3', 'm', '过量氨水').sol === '深蓝') b.yes('Cu', '深蓝色的 [Cu(NH₃)₄]²⁺，是 Cu²⁺。'); return; }
    if (p === '粉红') { b.so('粉红色的 Co(OH)₂。'); b.add(t, 'NaOH', 'm', '碱要补足，Co(OH)₂ 在碱性溶液里才容易被氧化'); const brown = q => /棕|黑/.test(q.p[0] || '') && !/红棕/.test(q.p[0]); let q = b.add(t, 'H2O2', 'd', '碱性溶液里氧化一下'); for (let k = 0; k < 2 && !brown(q); k++) q = b.add(t, k ? 'NaOH' : 'H2O2', 'm', '颜色没变，再加一些'); if (brown(q)) b.yes('Co2', '沉淀变成棕褐色的 Co(OH)₃，是 Co²⁺。'); return; }
    if (p === '绿') { const u = b.raw('绿色沉淀可能是 Cr(OH)₃，也可能是 Ni(OH)₂'); b.add(u, 'NH3', 'm', 'Ni²⁺ 要在氨性溶液里认'); if (b.add(u, 'Dmg', 'd', '丁二酮肟是 Ni²⁺ 的特征试剂').p.includes('鲜红')) return b.yes('Ni', '鲜红色沉淀，是 Ni²⁺。'); b.so('没有红色，剩下 Cr³⁺。'); b.add(t, 'NaOH', 'm', 'Cr(OH)₃ 是两性的'); if (b.add(t, 'H2O2', 'm', '碱性溶液里 H₂O₂ 把它氧化').sol === '黄') b.yes('Cr3', '变成黄色的 CrO₄²⁻，是 Cr³⁺。'); return; }
    if (o.w) {
      o = b.add(t, 'NaOH', 'm', '再加过量，看溶不溶'); for (let k = 0; k < 4 && o.any && (k < 2 || /溶解/.test(o.s)); k++) o = b.add(t, 'NaOH', 'm', '碱要给足，再加一些');
      if (!o.any) {
        b.so('全溶了，是两性的：Al³⁺、Zn²⁺ 或 Pb²⁺。'); const u = b.raw('先看是不是 Pb²⁺'); if (b.add(u, 'H2SO4', 'd', 'PbSO₄ 难溶').w) return b.yes('Pb', '白色 PbSO₄，又能溶在过量 NaOH 里，是 Pb²⁺。'); b.so('没有沉淀，不是 Pb²⁺。');
        const w = b.raw('用氨水分开 Al³⁺ 和 Zn²⁺'); b.add(w, 'NH3', 'd', '少量'); b.add(w, 'NH3', 'm', '过量'); if (b.add(w, 'NH3', 'm', '在溶就再加，加到不变为止').any) b.yes('Al', '沉淀不溶，是 Al(OH)₃。'); else b.yes('Zn', '沉淀溶成 [Zn(NH₃)₄]²⁺，是 Zn²⁺。'); return;
      }
      b.so('不溶，不是两性的。'); o = b.add(t, 'H2O2', 'm', '看它能不能被氧化'); if (o.p[0] === '红棕') { b.so('白色变成红棕色，原来是 Fe(OH)₂。'); const u = b.raw('另取一份确认'); if (b.add(u, 'FC3', 'd', '铁氰化钾认 Fe²⁺').p.includes('深蓝')) b.yes('Fe2', '深蓝色沉淀，是 Fe²⁺。'); return; }
      if (o.p[0] === '黑') return b.yes('Mn2', '白色的 Mn(OH)₂ 变成棕黑色的 MnO₂，是 Mn²⁺。'); b.so('颜色没变。剩下 Mg²⁺、Ca²⁺。'); const u = b.raw('做焰色'); if (/砖红/.test(b.fire(u, 0, '钙有特征焰色，镁没有'))) b.yes('Ca', '砖红色，是 Ca²⁺。'); else { b.so('没有颜色。'); if (b.add(u, 'NH3', 'm', 'Mg(OH)₂ 在氨水里也沉淀，Ca²⁺ 不会').w) b.yes('Mg', '白色沉淀，是 Mg²⁺。'); } return;
    }
    b.so('没有沉淀。剩下 NH₄⁺、K⁺、Na⁺、Ba²⁺。'); b.hot(t, '顺手加热'); if (b.pap(t, 'lit', '看有没有氨气')) return b.yes('NH4', '试纸变蓝，是 NH₄⁺。'); const u = b.raw('做焰色，要用没加过试剂的样品'), f = b.fire(u, 0, '加过 NaOH 的那份全是钠的黄光');
    if (/黄绿/.test(f)) { b.so('黄绿色，像 Ba²⁺。'); if (b.add(u, 'H2SO4', 'd', 'BaSO₄ 难溶').w) b.yes('Ba', '白色沉淀，是 Ba²⁺。'); return; } if (/黄/.test(f)) return b.yes('Na', '黄色，是 Na⁺。'); if (/紫/.test(f)) return b.yes('K', '紫色，是 K⁺。');
  }

  function oneAn(b) {
    const no2 = () => { const n = b.raw('看是不是 NO₂⁻'); b.add(n, 'HAc', 'm', '醋酸酸化就够'); b.add(n, 'KI', 'd', 'HNO₂ 能把 I⁻ 氧化成 I₂'); if (/蓝/.test(b.add(n, 'St', 'd', '淀粉遇碘变蓝').sol)) { b.yes('NO2', '立刻变蓝，是 NO₂⁻。'); return true; } b.so('没有变蓝。'); };
    const t = b.raw('先做挥发性试验'); let o = b.add(t, 'H2SO4', 'm', '弱酸根遇强酸放气'); const early = o.w && !/过几秒/.test(o.s), late = o.w && !early, bub = /气泡/.test(o.s), fume = /红棕/.test(o.s), sm = b.nose(t, '气体有没有气味');
    if (fume) { b.so('放出的气体遇空气变红棕，是 NO 变成了 NO₂，像 NO₂⁻。'); if (no2()) return; }
    if (/臭鸡蛋/.test(sm)) { if (b.pap(t, 'pb', 'H₂S 使醋酸铅试纸变黑')) b.yes('S', '变黑，是 S²⁻。'); return; } if (late) return b.yes('S2O3', '过几秒析出硫，又有 SO₂ 的气味，是 S₂O₃²⁻。'); if (/硫磺/.test(sm)) return b.yes('SO3', '有 SO₂，溶液没有变浑，是 SO₃²⁻。');
    if (early) return b.yes('SiO3', '一加酸就出白色胶状的硅酸，没有气味，是 SiO₃²⁻。'); if (bub && b.pap(t, 'lime', '无色无味的气体，看是不是 CO₂')) return b.yes('CO3', '变浑，是 CO₃²⁻。'); if (!fume) b.so('没有气体，前几种弱酸根可以划掉。');
    const u = b.raw('做钡盐试验'); o = b.add(u, 'BaCl2', 'd', '中性溶液里加'); if (o.w) { if (b.add(u, 'HCl', 'm', '再加酸，只有 BaSO₄ 不溶').any) b.yes('SO4', '不溶于酸，是 SO₄²⁻。'); else { b.so('溶于酸。'); const w = b.raw('用银盐确认'); b.add(w, 'AgNO3', 'm', 'Ag₃PO₄ 是黄色的'); b.add(w, 'HNO3', 'm', 'Ag₃PO₄ 溶于硝酸，AgI 不溶'); b.yes('PO4', '黄色沉淀溶于硝酸，是 PO₄³⁻。'); } return; }
    b.so('没有沉淀，SO₄²⁻、PO₄³⁻ 划掉。'); if (!fume && no2()) return;
    const h = b.raw('剩下三种卤离子'); b.add(h, 'HNO3', 'd', '先酸化，免得别的银盐混进来'); o = b.add(h, 'AgNO3', 'm', '卤化银不溶于稀硝酸'); if (o.w) { b.so('白色。'); const g = b.spin(h, '把沉淀分出来'); b.toss(g); b.add(h, 'NH3', 'm', 'AgCl 溶于氨水'); b.add(h, 'NH3', 'm', '多加一点'); b.add(h, 'HNO3', 'm', '酸化'); b.add(h, 'HNO3', 'm', '酸要过量'); return b.yes('Cl', '白色沉淀溶了又回来，是 Cl⁻。'); }
    b.so('带黄色，是 Br⁻ 或 I⁻。'); const c = b.raw('用氯水分'); b.add(c, 'H2SO4', 'd', '酸化，防止卤素歧化'); b.add(c, 'CCl4', 'd', '把颜色集中到下层'); o = b.add(c, 'Cl2', 'd', '逐滴加'); if (/紫/.test(o.org)) b.yes('I', '下层紫红色，是 I⁻。'); else if (o.org !== '无') b.yes('Br', '下层橙黄色，是 Br⁻。');
  }

  function silver(b, t, hg) {   // t：盐酸沉淀，已经离心洗过。热水 → 氨水 → 硝酸
    b.add(t, 'H2O', 'm', 'PbCl₂ 在热水里溶得多'); b.add(t, 'H2O', 'm', '水多一点'); b.hot(t, '趁热'); let w = b.see(t), hot = t; if (w.any) hot = b.spin(t, '趁热离心，热的清液里是 Pb²⁺'); const o = b.add(hot, 'K2CrO4', 'd', 'PbCrO₄ 是黄色'); if (o.p.includes('黄')) b.yes('Pb', '黄色沉淀，有 Pb²⁺。'); else b.no('没有黄色沉淀，没有 Pb²⁺。'); if (hot === t) return; b.toss(hot);
    if (o.p.includes('黄')) { b.add(t, 'H2O', 'm', '剩下的沉淀再用热水洗一次'); const x = b.spin(t, 'PbCl₂ 洗干净'); b.toss(x); } if (!b.see(t).any) return;
    let q = b.add(t, 'NH3', 'm', 'AgCl 溶于氨水，Hg₂Cl₂ 遇氨水变黑'); if (q.p.includes('黑')) { if (hg) b.yes('Hg22', '沉淀变黑，有 Hg₂²⁺。'); } else if (hg) b.no('没有变黑，没有 Hg₂²⁺。'); if (q.any) q = b.add(t, 'NH3', 'm', '氨水再多一点'); const u = q.any ? b.spin(t, '清液里是 [Ag(NH₃)₂]⁺') : t; b.add(u, 'HNO3', 'm', '酸化，银氨离子解体'); const z = b.add(u, 'HNO3', 'm', '酸要过量'); if (z.w) b.yes('Ag', '白色沉淀重新出现，有 Ag⁺。'); else b.no('没有沉淀，没有 Ag⁺。'); b.toss(u);
  }

  function gAg(b) { const t = b.raw('取样'); b.add(t, 'HCl', 'd', '三种离子都沉淀成白色氯化物'); b.add(t, 'HCl', 'd', '再加两滴，沉淀完全'); b.so('盐酸不能太多，过量会成氯配离子溶掉一些。'); const x = b.spin(t, '把沉淀分出来洗净'); b.toss(x); silver(b, t, 1); }

  function gCa(b) {
    ammonium(b); const f = b.raw('样品直接做焰色'), y = b.fire(f, 0, '还没加任何试剂，钠只能来自样品'); if (/^火焰显黄色/.test(y)) b.yes('Na', '黄色，有 Na⁺。'); else b.no('没有黄光，没有 Na⁺。'); if (/透出/.test(b.fire(f, 1, '钴玻璃滤掉钠的黄光'))) b.yes('K', '透出紫色，有 K⁺。这一条不受 NH₄⁺ 干扰，比亚硝酸钴钠省事。'); else b.no('没有紫色，没有 K⁺。');
    const t = b.raw('查 Ba²⁺'); b.add(t, 'HAc', 'd', '醋酸缓冲溶液把 CrO₄²⁻ 压低，只让 BaCrO₄ 沉淀'); b.add(t, 'NaAc', 'm', '和醋酸配成缓冲溶液'); let o = b.add(t, 'K2CrO4', 'd', 'BaCrO₄ 黄色'); let u = t; if (o.p.includes('黄')) { b.yes('Ba', '黄色沉淀，有 Ba²⁺。'); b.add(t, 'K2CrO4', 'd', '再加，把 Ba²⁺ 沉淀完'); b.add(t, 'K2CrO4', 'm', '一定要除净，Ba²⁺ 也会和草酸根沉淀'); u = b.spin(t, '清液里查 Ca²⁺'); } else b.no('没有沉淀，没有 Ba²⁺。'); o = b.add(u, 'NH42Ox', 'm', 'CaC₂O₄ 不溶于醋酸'); if (o.w) b.yes('Ca', '白色沉淀，有 Ca²⁺。'); else b.no('没有沉淀，没有 Ca²⁺。');
    const m = b.raw('查 Mg²⁺，先把 Ba²⁺、Ca²⁺ 除掉'); b.add(m, 'NH4Cl', 'm', '铵盐压低 OH⁻，免得 Mg(OH)₂ 先沉淀'); b.add(m, 'NH3', 'd', '调成氨性'); b.add(m, 'NH42CO3', 'd', 'Ba²⁺、Ca²⁺ 成碳酸盐沉淀'); o = b.add(m, 'NH42CO3', 'd', '再加两滴，沉淀完全'); let c = m; if (o.any) c = b.spin(m, '清液里查 Mg²⁺'); b.add(c, 'NH3', 'm', '氨性溶液'); if (b.add(c, 'Na2HPO4', 'm', '磷酸铵镁是白色晶形沉淀').w) b.yes('Mg', '白色晶形沉淀，有 Mg²⁺。'); else b.no('没有沉淀，没有 Mg²⁺。');
  }

  function gCu(b) {
    const t = b.raw('先查 Pb²⁺'); let o = b.add(t, 'H2SO4', 'm', '四种里只有 PbSO₄ 难溶'), u = t; if (o.w) { u = b.spin(t, '把 PbSO₄ 分出来'); b.add(t, 'NaAc', 'm', 'PbSO₄ 能溶一点在醋酸盐里'); if (b.add(t, 'K2CrO4', 'd', '换成黄色的 PbCrO₄ 确认').p.includes('黄')) b.yes('Pb', '黄色沉淀，有 Pb²⁺。'); b.toss(t); } else b.no('没有沉淀，没有 Pb²⁺。');
    b.add(u, 'NH3', 'm', '中和掉酸'); b.add(u, 'NH3', 'm', '再加'); b.add(u, 'NH3', 'm', '到过量'); o = b.add(u, 'NH3', 'm', '过量氨水：Bi(OH)₃ 沉淀，Cu²⁺、Cd²⁺ 成氨配离子'); if (/蓝/.test(o.sol)) b.yes('Cu', '深蓝色，有 Cu²⁺。'); else b.no('没有蓝色，没有 Cu²⁺。');
    let v = u; if (o.w) { v = b.spin(u, '沉淀里查 Bi³⁺，清液里查 Cd²⁺'); b.add(u, 'NaOH', 'm', '碱性溶液里'); if (b.add(u, 'SnCl2', 'd', '亚锡酸根把 Bi(OH)₃ 还原成黑色的铋').p.includes('黑')) b.yes('Bi', '变黑，有 Bi³⁺。'); b.toss(u); } else b.no('没有沉淀，没有 Bi³⁺。');
    v = b.half(v, '取一半就够'); o = b.add(v, 'H2S', 'm', 'CdS 黄色，CuS 黑色'); if (o.p.includes('黄')) b.yes('Cd', '黄色沉淀，有 Cd²⁺。'); else if (o.p.includes('黑')) { b.so('黑色的 CuS 把黄色盖住了，还不能说没有 Cd²⁺。'); b.add(v, 'H2S', 'm', '沉淀完全'); const x = b.spin(v, '洗净沉淀'); b.toss(x); b.add(v, 'HClc', 'd', 'CdS 溶于较浓的盐酸，CuS 不溶'); b.add(v, 'HClc', 'd', '酸要够浓'); b.hot(v, '加热赶走 H₂S'); const c = b.spin(v, '清液里是 Cd²⁺'); b.add(c, 'NaAc', 'm', '降低酸度'); b.add(c, 'NaAc', 'm', '再加'); b.add(c, 'NaAc', 'm', '再加'); if (b.add(c, 'H2S', 'm', '重新沉淀').p.includes('黄')) b.yes('Cd', '黄色沉淀，有 Cd²⁺。'); else b.no('没有黄色沉淀，没有 Cd²⁺。'); } else b.no('没有沉淀，没有 Cd²⁺。');
  }

  function gFe(b) {
    const a = b.raw('Fe³⁺ 直接查'); if (b.add(a, 'KSCN', 'd', '样品是酸性的，正好').sol === '血红') b.yes('Fe3', '血红色，有 Fe³⁺。'); else b.no('没有血红色，没有 Fe³⁺。');
    b.add(a, 'NaF', 'm', 'F⁻ 把 Fe³⁺ 掩蔽成无色的 [FeF₆]³⁻'); b.add(a, 'NH4SCN', 'm', '[Co(SCN)₄]²⁻ 不稳，SCN⁻ 要浓'); if (/蓝/.test(b.add(a, 'Ace', 'm', '丙酮让 [Co(SCN)₄]²⁻ 稳定').sol)) b.yes('Co2', '蓝色，有 Co²⁺。'); else b.no('没有蓝色，没有 Co²⁺。'); b.toss(a);
    const m = b.raw('Mn²⁺ 直接查'); b.add(m, 'HNO3', 'm', '用硝酸，盐酸里的 Cl⁻ 会把 MnO₄⁻ 还原'); if (/紫红/.test(b.add(m, 'BiO3', 'd', '铋酸钠把 Mn²⁺ 氧化成 MnO₄⁻').sol)) b.yes('Mn2', '紫红色，有 Mn²⁺。'); else b.no('没有紫红色，没有 Mn²⁺。'); b.toss(m);
    const n = b.raw('查 Ni²⁺'); b.add(n, 'NH4Cl', 'm', '铵盐让氢氧化物少沉淀一点'); let o = b.add(n, 'NH3', 'm', 'Ni²⁺、Co²⁺、Zn²⁺ 成氨配离子'); let c = n; if (o.any) { c = b.spin(n, '把红棕、灰绿的氢氧化物分掉，免得盖住颜色'); b.toss(n); } if (b.add(c, 'Dmg', 'd', '氨性溶液里加丁二酮肟').p.includes('鲜红')) b.yes('Ni', '鲜红色沉淀，有 Ni²⁺。'); else b.no('没有红色沉淀，没有 Ni²⁺。'); b.toss(c);
    const t = b.raw('用过量 NaOH 加 H₂O₂ 把两性的三种分出来'); b.add(t, 'NaOH', 'm', 'Al³⁺、Cr³⁺、Zn²⁺ 溶成羟基配离子'); b.add(t, 'H2O2', 'm', '把 Cr(III) 氧化成 CrO₄²⁻'); o = b.hot(t, '加热，让多余的 H₂O₂ 分解掉'); b.cool(t, '放凉再离心，免得清液冷下来又析出东西'); let u = t; if (b.see(t).any) { u = b.spin(t, '清液里是 [Al(OH)₄]⁻、CrO₄²⁻、[Zn(OH)₄]²⁻'); b.toss(t); } if (b.see(u).sol === '黄') b.yes('Cr3', '清液黄色，是 CrO₄²⁻，有 Cr³⁺。'); else b.no('清液无色，没有 Cr³⁺。');
    b.add(u, 'NH4Cl', 'm', 'NH₄⁺ 吃掉 OH⁻，配成氨性缓冲溶液'); o = b.add(u, 'NH4Cl', 'm', 'pH 降到 9 左右，Al(OH)₃ 析出，Zn²⁺ 成氨配离子'); o = b.add(u, 'NH3', 'm', '补一点氨水，让 Zn(OH)₂ 溶成氨配离子'); let z = u; if (o.any) { b.yes('Al', '白色胶状沉淀，有 Al³⁺。'); z = b.spin(u, '清液里查 Zn²⁺'); } else b.no('没有沉淀，没有 Al³⁺。'); if (b.add(z, 'Na2S', 'm', 'ZnS 是白色的').w) b.yes('Zn', '白色沉淀，有 Zn²⁺。'); else b.no('没有沉淀，没有 Zn²⁺。');
  }

  function mixCat(b, P) {
    ammonium(b); if (b.on('K')) { const f = b.raw('焰色要用没加过试剂的样品'); if (/透出/.test(b.fire(f, 1, '隔着钴玻璃只看紫色'))) b.yes('K', '透出紫色，有 K⁺。'); else b.no('没有紫色，没有 K⁺。'); b.toss(f); }
    const a = b.raw('Fe³⁺ 单独取一份查'); if (b.add(a, 'KSCN', 'm', '酸性溶液里 Fe³⁺ 显血红色。Ag⁺ 会先吃掉 SCN⁻，要多加').sol === '血红') b.yes('Fe3', '血红色，有 Fe³⁺。'); else b.no('没有血红色，没有 Fe³⁺。'); b.toss(a);
    const t = b.raw('取一份走分组'); let o = b.add(t, 'HCl', 'd', '盐酸组：Ag⁺、Pb²⁺ 沉淀'), u = t; b.add(t, 'HCl', 'd', '沉淀完全'); if (o.w) { u = b.spin(t, '沉淀留下，清液往后走'); silver(b, t, 0); b.toss(t); } else b.no('没有沉淀，没有 Ag⁺ 和多量的 Pb²⁺。');
    o = b.add(u, 'H2SO4', 'd', '硫酸组：BaSO₄，还有上一步没沉淀完的 PbSO₄'); let v = u; if (o.w) { v = b.spin(u, '沉淀留下，清液往后走'); b.add(u, 'NaOH', 'm', 'PbSO₄ 溶于过量 NaOH，BaSO₄ 不溶'); if (b.add(u, 'NaOH', 'm', '碱要足').w) b.yes('Ba', '沉淀不溶，有 Ba²⁺。'); else b.no('溶掉了，只是剩下的铅，没有 Ba²⁺。'); b.toss(u); } else b.no('没有沉淀，没有 Ba²⁺。');
    const w = b.half(v, '分成两份，一份走氨水，一份走 NaOH'); b.add(v, 'NH3', 'm', '氨组：Fe³⁺、Al³⁺ 沉淀，Cu²⁺、Ni²⁺、Zn²⁺ 成氨配离子'); let x = v; if (b.see(v).any) { x = b.spin(v, '清液里是氨配离子'); b.toss(v); }
    let y = x; o = b.add(x, 'Dmg', 'd', '氨性溶液里查 Ni²⁺'); if (o.p.includes('鲜红')) { b.yes('Ni', '鲜红色沉淀，有 Ni²⁺。'); b.add(x, 'Dmg', 'm', '再加，把 Ni²⁺ 除掉'); y = b.spin(x, '清液里查 Cu²⁺'); b.toss(x); } else b.no('没有红色沉淀，没有 Ni²⁺。'); b.add(y, 'HAc', 'm', '把氨中和掉，调成醋酸性'); if (b.add(y, 'FC2', 'm', '亚铁氰化钾认 Cu²⁺，Fe³⁺ 已经分走了').p.some(z => /红棕|砖红/.test(z))) b.yes('Cu', '红棕色沉淀，有 Cu²⁺。'); else b.no('没有红棕色，没有 Cu²⁺。'); b.toss(y);
    b.add(w, 'NaOH', 'm', '两性的 Al³⁺、Zn²⁺ 溶在过量碱里'); let z = w; if (b.see(w).any) { z = b.spin(w, '有色的氢氧化物留在沉淀里'); b.toss(w); } b.add(z, 'NH4Cl', 'm', 'NH₄⁺ 吃掉 OH⁻，把 pH 降下来'); b.add(z, 'NH4Cl', 'm', 'pH 降到 9 左右，Al(OH)₃ 析出'); o = b.add(z, 'NH3', 'm', '补一点氨水，让 Zn²⁺ 留在氨配离子里'); if (o.w) { b.yes('Al', '白色胶状沉淀，有 Al³⁺。'); const q = b.spin(z, '清液里查 Zn²⁺'); b.toss(z); z = q; } else b.no('没有沉淀，没有 Al³⁺。'); if (b.add(z, 'Na2S', 'm', 'ZnS 是白色').w) b.yes('Zn', '白色沉淀，有 Zn²⁺。'); else b.no('没有沉淀，没有 Zn²⁺。'); b.toss(z);
    if (P.lv !== 'full') return; const g = b.raw('另取一份查 Cl⁻，走分组的那份加过盐酸，已经不能用了'); b.add(g, 'HNO3', 'd', '硝酸酸化'); if (b.add(g, 'AgNO3', 'd', 'AgCl 不溶于稀硝酸').w) b.yes('Cl', '白色凝乳状沉淀，有 Cl⁻。'); else b.no('没有沉淀，没有 Cl⁻。'); b.toss(g);
    if (HASHEAVY.some(id => b.has(id))) { b.so('样品里有 Ag⁺、Pb²⁺ 或 Ba²⁺ 又澄清，不会再有 SO₄²⁻。'); return; } const s = b.raw('另取一份查 SO₄²⁻'); b.add(s, 'HCl', 'd', '盐酸酸化'); if (b.add(s, 'BaCl2', 'd', '酸里不溶的钡盐只有 BaSO₄').w) b.yes('SO4', '白色沉淀，有 SO₄²⁻。'); else b.no('没有沉淀，没有 SO₄²⁻。');
  }
  const HASHEAVY = ['Ag', 'Pb', 'Ba'];

  function mixAn(b) {
    const t = b.raw('先看酸化后跑出什么'); b.add(t, 'H2SO4', 'm', '弱酸根变成弱酸'); let o = b.hot(t, '稀溶液看不到气泡，要微热'); const smell = b.nose(t, '分辨 H₂S 和 SO₂');
    if (/硫磺/.test(smell)) { if (o.any) b.yes('S2O3', '有 SO₂ 又析出硫，是 S₂O₃²⁻。'); else b.yes('SO3', '有 SO₂ 而溶液清亮，是 SO₃²⁻。'); } else b.no('没有 SO₂，SO₃²⁻、S₂O₃²⁻ 都没有。'); if (b.pap(t, 'pb', 'H₂S 使试纸变黑')) b.yes('S', '变黑，有 S²⁻。'); else b.no('不变色，没有 S²⁻。'); b.toss(t);
    const c = b.raw('CO₃²⁻ 另取一份'); b.add(c, 'NaOH', 'd', '先调成碱性，免得氧化时变酸，把 CO₂ 提前放跑'); b.add(c, 'H2O2', 'm', 'SO₂ 也会让 Ba(OH)₂ 变浑，先把 SO₃²⁻、S₂O₃²⁻ 氧化掉'); b.hot(c, '氧化完全'); b.add(c, 'H2SO4', 'm', '酸化'); if (b.pap(c, 'lime', '看气体是不是 CO₂')) b.yes('CO3', '变浑，有 CO₃²⁻。'); else b.no('不变浑，没有 CO₃²⁻。'); b.toss(c);
    const s = b.raw('查 SO₄²⁻'); b.add(s, 'HCl', 'm', '先酸化，别的钡盐就沉淀不出来'); o = b.hot(s, '赶走气体，也让硫析出完全'); let u = s; if (o.any) { u = b.spin(s, '硫也是白色浑浊，先离心除去'); b.toss(s); } if (b.add(u, 'BaCl2', 'd', '酸里不溶的只有 BaSO₄').w) b.yes('SO4', '白色沉淀，有 SO₄²⁻。'); else b.no('没有沉淀，没有 SO₄²⁻。'); b.toss(u);
    const p = b.raw('查 PO₄³⁻'); b.add(p, 'HCl', 'm', '赶走 CO₃²⁻、SO₃²⁻，免得镁盐也沉淀'); o = b.hot(p, '加热'); u = p; if (o.any) { u = b.spin(p, '除去硫'); b.toss(p); } b.cool(u, '放凉'); b.add(u, 'NH3', 'm', '调成氨性'); b.add(u, 'NH3', 'm', '氨水过量'); if (b.add(u, 'MgCl2', 'd', '磷酸铵镁沉淀').w) b.yes('PO4', '白色晶形沉淀，有 PO₄³⁻。'); else b.no('没有沉淀，没有 PO₄³⁻。'); b.toss(u);
    if (b.on('NO2')) { const n = b.raw('查 NO₂⁻'); b.add(n, 'HAc', 'm', '醋酸酸化'); b.add(n, 'KI', 'd', 'HNO₂ 把 I⁻ 氧化'); if (/蓝/.test(b.add(n, 'St', 'd', '淀粉显蓝').sol)) b.yes('NO2', '立刻变蓝，有 NO₂⁻。'); else b.no('不变蓝，没有 NO₂⁻。'); b.toss(n); }
    const x = b.raw('查 I⁻、Br⁻'); b.add(x, 'H2SO4', 'm', '酸化'); o = b.hot(x, '先把 S²⁻、SO₃²⁻ 赶走，它们会先吃掉氯水'); u = x; if (o.any) { u = b.spin(x, '除去硫'); b.toss(x); } b.cool(u, '放凉'); b.add(u, 'CCl4', 'd', '下层收集卤素'); o = b.add(u, 'Cl2', 'd', '逐滴加氯水'); o = b.add(u, 'Cl2', 'd', '再加'); let pur = /紫/.test(o.org); if (pur) b.yes('I', '下层紫红色，有 I⁻。');
    for (let k = 0; k < 6; k++) { o = b.add(u, 'Cl2', 'm', pur ? '继续加，把 I₂ 氧化成无色的 IO₃⁻' : '再加一些'); if (!pur && /紫/.test(o.org)) { pur = true; b.yes('I', '下层紫红色，有 I⁻。'); } if (!/紫/.test(o.org) && (o.org !== '无' || k > 0)) break; } if (/黄|橙/.test(o.org)) b.yes('Br', '紫色褪去后下层显橙黄色，有 Br⁻。'.slice(pur ? 0 : 5)); else b.no('下层没有橙黄色，没有 Br⁻。'); if (!pur) b.no('一直没有紫色，也没有 I⁻。'); b.toss(u);
    const h = b.raw('最后查 Cl⁻'); b.add(h, 'HNO3', 'm', '用硝酸酸化。用盐酸就等于自己把 Cl⁻ 加进去了'); o = b.hot(h, '赶走 H₂S、SO₂'); u = h; if (o.any) { u = b.spin(h, '除去硫'); b.toss(h); } b.cool(u, '放凉'); b.add(u, 'AgNO3', 'm', '卤化银一起沉淀'); o = b.add(u, 'AgNO3', 'm', '银盐要过量'); if (!o.any) { b.no('没有沉淀，没有 Cl⁻。'); return; } const d = b.spin(u, '把沉淀洗净'); b.toss(d); b.add(u, 'NH42CO3', 'm', '(NH₄)₂CO₃ 只溶得动 AgCl，AgBr 基本不动'); o = b.see(u); let g = u; if (o.any) { g = b.spin(u, '取清液'); b.toss(u); } b.add(g, 'HNO3', 'm', '酸化'); if (b.add(g, 'HNO3', 'm', '酸要过量').w) b.yes('Cl', '白色沉淀重新出现，有 Cl⁻。'); else b.no('没有白色沉淀，没有 Cl⁻。');
  }

  // 五瓶：先看颜色，再每次挑最能分开的一对来混，直到只剩一种排法
  function bookBottles(C, P, R) {
    const { go, steps } = R, n = P.names; let S = 0; P.jars.forEach((j, i) => { const r = go(['new', i], i ? '' : '每瓶取一点，先看颜色'); S = r.t.id; go(['toss', S], '看完倒掉'); steps[steps.length - 1].so = ''; });
    const all = [0, 1, 2, 3, 4], done = []; let left = fits(C, P, all, []); const say = p => p.length === 1 ? '只剩一种排法：' + P.jars.map((j, i) => `${j.k} 是${C.reag(n[p[0][i]]).nm}`).join('，') + '。' : `对得上的排法还剩 ${p.length} 种。`;
    steps[steps.length - 1].so = say(left);
    while (left.length > 1) {
      let best = null; ALLP.filter(q => !done.includes(q)).forEach(q => { const g = {}; left.forEach(p => { const k = pairSig(C, n[p[q[0]]], n[p[q[1]]]); g[k] = (g[k] || 0) + 1; }); const w = Object.values(g).reduce((a, v) => a + v * v, 0); if (!best || w < best.w) best = { q, w }; }); if (!best) break;
      const [i, j] = best.q; done.push(best.q); const a = go(['new', i], `取 ${P.jars[i].k}，准备和 ${P.jars[j].k} 混`); go(['j', a.t.id, j, 'm'], `${P.jars[i].k} 和 ${P.jars[j].k} 这一对最能把剩下的排法分开`); left = fits(C, P, all, done); steps[steps.length - 1].so = say(left);
    }
    if (left.length === 1) P.jars.forEach((j, i) => { R.has[j.k] = n[left[0][i]]; }); return R;
  }

  /* ---------- 对报告 ----------
     把所有可能的样品都照学生做过的步骤重做一遍，现象对不上的一个个划掉。划到某一步，剩下的样品对某种离子说法一致了，这一步就是定它的那一步；
     到最后还不一致，就是证据不够，剩下的那份样品就是反例。写成生成器，界面分小段跑，不卡手。 */
  const comb = (a, k) => k === 0 ? [[]] : a.length < k ? [] : comb(a.slice(1), k - 1).map(x => [a[0], ...x]).concat(comb(a.slice(1), k));
  const items = P => P.lv === 'bottles' ? P.jars.map(j => j.k) : P.cand;
  const truthOf = (P, x) => P.lv === 'bottles' ? P.jars.find(j => j.k === x).id : P.truth.includes(x);
  function hyps(C, P) {
    if (P.lv === 'bottles') return perms(5).map(p => ({ P: { jars: P.jars.map((j, i) => ({ k: j.k, of: C.reag(P.names[p[i]]).of })) }, is: x => P.names[p[P.jars.findIndex(j => j.k === x)]] }));
    const out = []; for (let k = P.k[0]; k <= P.k[1]; k++) comb(P.cand, k).forEach(a => { if (!CLASH.some(([x, y]) => a.includes(x) && a.includes(y)) && a.some(x => a.every(y => ION[y].z < 0) || ION[x].z > 0)) out.push({ a, P: { jars: [{ k: '样品', of: mixOf(a, P.conc) }] }, is: x => a.includes(x) }); }); return out;
  }
  // 每一步发生在哪支试管、之前加过什么：倒掉的试管也要能查到
  function diary(C, P, ops) {
    let S = fresh(); return ops.map((op, i) => { const from = op[0] === 'spin' || op[0] === 'half' ? S.tubes.find(t => t.id === op[1]) : null, r = act(C, P, S, op, i); if (r.no) return { op, i, no: 1 }; S = r.S; const id = op[0] === 'new' ? r.t.id : op[1], t = S.tubes.find(x => x.id === id), e = t && t.log.find(l => l.i === i), two = r.two ? r.t : null; return { op, i, id, e, path: t ? t.path.slice(0, t.path.indexOf(i)) : from ? from.path : [], look: t && t.look, st: t && t.v.last, two }; });
  }
  function* judge(C, P, ops, marks) {
    // 几种离子混在一起时，只凭样品是什么颜色不能排除谁：溶液颜色没变的步骤，只分有色和无色
    const many = P.k && P.k[1] > 1, col = c => c.replace(/^(liq)?([^/]*)/, (_, a, h) => (a || '') + (/^无/.test(h) ? '无' : '有色')), sg = e => !e ? '' : many && (e.quiet || e.op[0] === 'new' || /^liq/.test(e.sig) || /^([+j]|hot|cool|air)$/.test(e.op[0]) && !/溶液[由显褪颜变]/.test(e.s)) ? col(e.sig) : e.sig;
    const X = items(P), D = diary(C, P, ops), dec = {}, tot = ops.length || 1; let live = hyps(C, P), all = live.length, first = true;
    live = live.map((h, i) => Object.assign(h, { S: fresh(), key: P.lv === 'bottles' ? '' : i + '' })); X.forEach(x => { const v = new Set(live.map(h => h.is(x))); if (v.size === 1) dec[x] = { i: -1 }; });
    for (let i = 0; i < ops.length; i++) {
      const d = D[i]; if (d.no || ops[i][0] === 'toss') { live.forEach(h => { const r = act(C, h.P, h.S, ops[i], i); if (!r.no) h.S = r.S; }); continue; }
      const want = sg(d.e), two = d.two ? sg(d.two.log[0]) : ''; const keep = [];
      const same = {}, jar = P.lv === 'bottles' ? ops[i][0] === 'new' ? ops[i][1] : ops[i][0] === 'j' ? ops[i][2] : -1 : -1;   // 五瓶的排法里，用到的几瓶一样，台面就一样，只算一次
      if (live.length > 1) for (const h of live) {
        if (jar >= 0) h.key += P.jars[jar].k + h.is(P.jars[jar].k); let z = same[h.key];
        if (!z) { const r = act(C, h.P, h.S, ops[i], i), t = !r.no && r.S.tubes.find(q => q.id === d.id), e = t && t.log.find(l => l.i === i); z = same[h.key] = { S: r.S, ok: !r.no && sg(e) === want && (!two || (r.two ? sg(r.t.log[0]) : '') === two) }; yield (i + .5) / tot; }
        h.S = z.S; if (z.ok) keep.push(h); else h.S = null;
      } else keep.push(...live);
      if (!keep.length) break; live = keep; const com = P.k ? X.filter(x => live.every(h => h.is(x) === true)) : [], full = P.k && com.length === P.k[1] && com.length > 1 ? com : null;   // 种数已经够了，剩下的不用再查
      X.forEach(x => { if (dec[x]) return; const v = new Set(live.map(h => h.is(x))); if (v.size === 1) { dec[x] = { i, id: d.id, t: d.e && d.e.t, s: d.e && d.e.s, alt: '' }; if (P.lv === 'bottles' && ![...d.path, i].some(q => P.jars[ops[q][ops[q][0] === 'new' ? 1 : 2]].k === x)) dec[x].rule = 1; if (v.has(false)) { const y = many && foe(com, x); if (y) dec[x].foe = y; else if (full) dec[x].full = full; } } });
    }
    // 只把这一种离子添上或拿掉，别的不变，同一步会看到什么。看到的还一样，说明是靠种数或排除法定的
    if (P.k) for (const x of X) {
      const d = dec[x]; if (!d || d.i < 0 || d.foe || d.full) continue; const T = P.truth.includes(x), a = T ? P.truth.filter(y => y !== x) : P.k[1] === 1 ? [x] : P.cand.filter(y => y === x || P.truth.includes(y)), Q = { jars: [{ k: P.jars[0].k, of: mixOf(a, P.conc) }] }; let S = fresh(), hit = null;
      for (let i = 0; i < ops.length && (i <= d.i || T && !hit); i++) { const q = act(C, Q, S, ops[i], i); yield 1; if (q.no) { if (hit) break; continue; } S = q.S; const o = D[i], t = o.e && S.tubes.find(q => q.id === o.id), e = t && t.log.find(l => l.i === i); if (e && e.s !== o.e.s && sg(e) !== sg(o.e)) hit = { i, id: o.id, t: o.e.t, s: o.e.s, alt: e.s }; if (hit && ops[i][0] === 'new' && t.look.solids.length) break; }   // 最后一次看到不一样的那一步；有的离子排除法先定了，直接的现象在后面，也往后找
      if (hit) dec[x] = hit; else if (T) d.rest = P.k[0]; else if (P.truth.length === P.k[1]) d.over = P.k[1];
    }
    const rows = X.map(x => {
      const T = truthOf(P, x), m = marks[x] == null ? '' : marks[x], said = P.lv === 'bottles' ? m : m === 'y' ? true : m === 'n' ? false : null, ok = said === T, d = dec[x] || null, w = d ? null : live.find(h => h.is(x) !== T);
      return { x, truth: T, said, ok, dec: d, wit: w ? (w.a || P.jars.map((j, i) => ({ k: j.k, id: w.is(j.k) }))) : null, trap: P.lv === 'bottles' || (ok && d) ? '' : trap(C, P, D, x, said) };
    });
    return { rows, n: rows.filter(r => r.ok).length, of: rows.length, sure: rows.filter(r => r.ok && r.dec).length, left: live.length, all };
  }

  /* 每种离子书上怎么认，查什么试剂算“查过它” */
  const HOW = {
    Ag: ['HCl', '加稀盐酸得白色沉淀，溶于氨水，再加硝酸又析出'], Pb: ['HCl H2SO4 K2CrO4', '加 K₂CrO₄ 得黄色 PbCrO₄，或者加稀硫酸得白色 PbSO₄，沉淀能溶在过量 NaOH 里'], Hg22: ['HCl', '加稀盐酸得白色沉淀，再加氨水变黑'], Cu: ['NH3 FC2 NaOH', '过量氨水里显深蓝色，或者在醋酸性溶液里加 K₄[Fe(CN)₆] 得红棕色沉淀'], Cd: ['H2S Na2S', '通 H₂S 得黄色 CdS，有铜时先用较浓的盐酸把 CdS 从 CuS 里溶出来'], Bi: ['SnCl2 NH3', '过量氨水里得白色 Bi(OH)₃，加碱和 SnCl₂ 变黑'],
    Fe3: ['KSCN NH4SCN FC2', '在酸性溶液里加 KSCN 显血红色'], Fe2: ['FC3', '取新鲜样品加 K₃[Fe(CN)₆]，得深蓝色沉淀'], Al: ['NH3 NaOH NH4Cl', '先用过量 NaOH 分开，再加 NH₄Cl 调到 pH 9 左右，析出白色胶状 Al(OH)₃'], Cr3: ['H2O2', '在过量 NaOH 里加 H₂O₂，溶液变成黄色的 CrO₄²⁻'], Mn2: ['BiO3 H2O2', '在硝酸里加 NaBiO₃ 显紫红色；只有一种离子时，加碱再加 H₂O₂ 看棕黑色也行'], Zn: ['Na2S NH3', '分离以后在氨性溶液里加 Na₂S，得白色 ZnS'], Co2: ['NH4SCN KSCN H2O2', '加 NaF 掩蔽 Fe³⁺，再加浓 NH₄SCN 和丙酮，显蓝色'], Ni: ['Dmg', '在氨性溶液里加丁二酮肟，得鲜红色沉淀'],
    Ca: ['NH42Ox', '除去 Ba²⁺ 以后加 (NH₄)₂C₂O₄ 得白色沉淀，焰色砖红'], Ba: ['K2CrO4 H2SO4', '在醋酸性溶液里加 K₂CrO₄ 得黄色沉淀，或者加稀硫酸得不溶于酸的白色沉淀'], Mg: ['Na2HPO4 NH3 NaOH', '除去 Ca²⁺、Ba²⁺，在 NH₃–NH₄Cl 里加 Na₂HPO₄ 得白色晶形沉淀'], K: ['CoN', '焰色隔钴玻璃看是紫色'], Na: ['', '焰色是黄色，要用没加过试剂的样品'], NH4: ['', '取新鲜样品加 NaOH 加热，湿润的红色石蕊试纸变蓝'],
    Cl: ['AgNO3', '硝酸酸化后加 AgNO₃ 得白色沉淀，溶于氨水，再酸化又析出'], Br: ['Cl2', '酸化后加 CCl₄，滴氯水，下层显橙黄色'], I: ['Cl2', '酸化后加 CCl₄，滴氯水，下层先显紫红色'], SO4: ['BaCl2', '先用盐酸酸化，再加 BaCl₂，得不溶于酸的白色沉淀'], SO3: ['H2SO4 HCl', '加稀硫酸，有燃硫气味而溶液不变浑'], S2O3: ['H2SO4 HCl', '加稀硫酸，有燃硫气味，过几秒又析出乳白色的硫'], S: ['H2SO4 HCl', '加稀硫酸，气体使醋酸铅试纸变黑'],
    CO3: ['H2SO4 HCl', '先加 H₂O₂ 除去 SO₃²⁻、S₂O₃²⁻，再加酸，气体使 Ba(OH)₂ 变浑'], PO4: ['MgCl2 AgNO3 BaCl2', '在 NH₃–NH₄⁺ 溶液里加 MgCl₂，得白色晶形沉淀'], SiO3: ['H2SO4 HCl', '加酸得白色胶状沉淀，没有气味'], NO2: ['KI', '用醋酸酸化，加 KI 和淀粉，立刻变蓝']
  };
  Object.values(HOW).forEach(h => { h[0] = h[0] ? h[0].split(' ') : []; });

  /* 推理在哪一步漏了。只看学生做过的步骤和实际生成的东西 */
  function trap(C, P, D, x, said) {
    const T = P.truth.includes(x), has = i => P.truth.includes(i), N = d => `${d.id} 号管`, rn = id => reagOf(C, id).nm.replace(/溶液$/, ''), q = nm(x), c = ION[x].comp;
    const add = D.filter(d => !d.no && d.op[0] === '+'), before = d => d.path.map(i => D[i]).filter(o => o && o.op[0] === '+').map(o => o.op[2]), put = (rg, f) => add.find(d => [].concat(rg).includes(d.op[2]) && (!f || f(d, before(d)))), real = d => d.real || (d.real = d.st ? C.look(d.st).solids : []), sol = (d, re) => real(d).some(s => re.test(s.id)), saw = d => d.e ? d.e.s : '', gas = (k, f) => D.find(d => !d.no && d.op[0] === k && (!f || f(d, before(d)))), ACID = ['HCl', 'HClc', 'HNO3', 'HNO3c', 'H2SO4', 'HAc'], acid = a => a.some(r => ACID.includes(r));
    const brings = (d, a) => a.find(r => { const o = reagOf(C, r).of; return o && (o[c] || 0) > 1e-3; });
    let d;
    // 自己带进去的
    if (!T || said !== true) {
      const probe = { Cl: ['+', 'AgNO3'], SO4: ['+', 'BaCl2'], Ba: ['+', 'H2SO4'], S: ['pap', 'pb'], NH4: ['pap', 'lit'], Na: ['fire'], K: ['fire'], CO3: ['pap', 'lime'], Ag: ['+', 'HCl'], PO4: ['+', 'MgCl2'], I: ['+', 'Cl2'] }[x];
      d = probe && D.find(o => !o.no && o.op[0] === probe[0] && (!probe[1] || o.op[2] === probe[1]) && brings(o, before(o)));
      if (d) { const r = brings(d, before(d)); if (!(x === 'I' && has('I'))) return `${N(d)}里先加过${rn(r)}，它自己就带 ${q}，后面看到的现象说明不了样品里有没有。要查 ${q}，得另取一份没加过${rn(r)}的样品。`; }
    }
    if (said === true && !T) {
      if (x === 'SO4' && (has('Ag') || has('Pb')) && (d = put('BaCl2', o => sol(o, /^(AgCl|PbCl2)$/)))) return `${N(d)}里的白色沉淀是 ${names(['Ag', 'Pb'].filter(has))} 的氯化物，Cl⁻ 是 BaCl₂ 带进去的。`;
      if (x === 'SO4') { d = put('BaCl2', (o, a) => a.includes('HNO3') && (has('SO3') || has('S2O3')) && sol(o, /^BaSO4$/)); if (d) return `${N(d)}用硝酸酸化，硝酸把 ${nm(has('SO3') ? 'SO3' : 'S2O3')} 氧化成了 SO₄²⁻。酸化要用稀盐酸。`; d = put('BaCl2', (o, a) => !acid(a) && sol(o, /^Ba/)); if (d) return `${N(d)}没有先酸化就加 BaCl₂，${names(['CO3', 'SO3', 'PO4', 'S2O3'].filter(has)) || '别的弱酸根'}也会沉淀。先加稀盐酸，酸里不溶的才是 BaSO₄。`; d = put('BaCl2', o => sol(o, /^S8?$/)); if (d) return `${N(d)}里的白色浑浊是析出的硫，不是 BaSO₄。酸化以后先离心，再往清液里加 BaCl₂。`; }
      if (x === 'CO3' && (d = gas('pap', o => o.op[2] === 'lime' && (has('SO3') || has('S2O3'))))) return `${N(d)}里让 Ba(OH)₂ 变浑的是 SO₂。先加 H₂O₂ 把 ${nm(has('SO3') ? 'SO3' : 'S2O3')} 氧化掉，再酸化。`;
      if (x === 'Fe3' && has('Fe2') && (d = put(['KSCN', 'FC2'], (o, a) => a.some(r => /HNO3|H2O2|Cl2|KMnO4/.test(r))))) return `${N(d)}里先加了氧化剂，Fe²⁺ 被氧化成了 Fe³⁺。铁的价态要拿新鲜样品分别查。`;
      if (x === 'Ba' && has('Pb') && (d = put('H2SO4', o => sol(o, /PbSO4/)))) return `${N(d)}里的白色沉淀是 PbSO₄。加过量 NaOH 看溶不溶，不溶的才是 BaSO₄。`; if (x === 'Pb' && has('Ba') && (d = put(['H2SO4', 'K2CrO4'], o => sol(o, /^Ba/)))) return `${N(d)}里的沉淀是钡盐。BaSO₄、BaCrO₄ 都不溶于过量 NaOH，铅盐能溶。`;
      if ((x === 'Ag' || x === 'Pb' || x === 'Hg22') && (d = put(['HCl'], o => sol(o, /^(AgCl|PbCl2|Hg2Cl2)$/)))) return `${N(d)}里加盐酸得到的白色沉淀是 ${names(P.truth.filter(y => /^(Ag|Pb|Hg22)$/.test(y)))} 的氯化物。三种氯化物都是白的，要接着用热水和氨水分。`;
      if (x === 'Ca' && has('Ba') && (d = put('NH42Ox', o => sol(o, /^Ba/)))) return `${N(d)}里的白色沉淀是 BaC₂O₄。先用 K₂CrO₄ 把 Ba²⁺ 除干净，再加草酸铵。`; if (x === 'Mg' && (has('Ca') || has('Ba')) && (d = put(['Na2HPO4', 'Na3PO4'], o => sol(o, /^(Ca|Ba)/)))) return `${N(d)}里的沉淀是 ${names(['Ca', 'Ba'].filter(has))} 的磷酸盐。先加 (NH₄)₂CO₃，把碳酸盐离心掉再查。`;
      if (x === 'SO3' && has('S2O3') && (d = gas('nose') || put(ACID))) return `${N(d)}放出来的 SO₂ 来自 S₂O₃²⁻。它遇酸也放 SO₂，过几秒还析出硫；一直清亮的才是 SO₃²⁻。`; if (x === 'S2O3' && has('SO3') && (d = gas('nose') || put(ACID))) return `${N(d)}有 SO₂ 的气味，却没有析出硫，这是 SO₃²⁻。S₂O₃²⁻ 遇酸会变浑。`;
      if (x === 'SiO3' && has('S2O3') && (d = put(ACID, o => sol(o, /^S[08]?$/)))) return `${N(d)}里的白色浑浊是析出的硫，还带着 SO₂ 的气味。硅酸是胶状的，没有气味。`; if (x === 'S' && (has('SO3') || has('S2O3')) && (d = gas('nose'))) return `${N(d)}闻到的是 SO₂。H₂S 是臭鸡蛋气味，能让醋酸铅试纸变黑。`;
      if (x === 'PO4') { d = put('MgCl2', o => sol(o, /^MgCO3/)); if (d) return `${N(d)}里的沉淀是镁的碳酸盐，来自 CO₃²⁻。先加稀盐酸微热，把 CO₃²⁻ 赶走，再加氨水和 MgCl₂。`; d = put('MgCl2', o => sol(o, /^MgOH2/)); if (d) return `${N(d)}里的沉淀是 Mg(OH)₂。只有氨水没有铵盐，OH⁻ 太浓。先用稀盐酸酸化再加氨水，生成的 NH₄Cl 会把 OH⁻ 压下去。`; d = put('BaCl2', o => sol(o, /^Ba/)); if (d) return `${N(d)}里的钡盐沉淀不是磷酸钡。换用镁盐查：酸化赶气以后加氨水和 MgCl₂。`; d = put('AgNO3', o => sol(o, /^Ag/)); if (d) return `${N(d)}里的银盐沉淀不是 Ag₃PO₄。Ag₃PO₄ 是黄色的，加稀硝酸就溶。`; }
      if (x === 'Bi' && has('Pb') && (d = put(['NH3', 'NaOH'], o => sol(o, /^Pb/)))) return `${N(d)}里的白色沉淀是 Pb(OH)₂。先用稀硫酸把 Pb²⁺ 除掉，再加过量氨水；剩下的沉淀加 NaOH 和 SnCl₂ 变黑，才是 Bi³⁺。`; if (x === 'Zn' && (d = put('Na2S', o => o.look && o.look.solids.length && !sol(o, /S$/)))) return `${N(d)}里的沉淀是氢氧化物，Na₂S 溶液碱性很强。先用过量 NaOH 分出清液，用 NH₄Cl 除掉 Al³⁺，再加 Na₂S。`;
      if (x === 'Cl' && (d = put('AgNO3', (o, a) => sol(o, /^Ag/) && !acid(a)))) return `${N(d)}没有先用稀硝酸酸化就加 AgNO₃，${names(['CO3', 'SO3', 'PO4', 'S', 'SiO3'].filter(has)) || '别的阴离子'} 也会和 Ag⁺ 沉淀。`;
      if (x === 'NH4' && !gas('pap', o => o.op[2] === 'lit')) return `没有用石蕊试纸查过 ${q}，只凭别的现象定不下来。`;
      if (x === 'Cl' && (d = put('AgNO3', o => sol(o, /^Ag/)))) return `${N(d)}里的银盐沉淀不是 AgCl。要看它溶不溶于氨水或 (NH₄)₂CO₃，清液酸化后有没有白色沉淀回来。`; if (x === 'Al' && (d = put(['NH3', 'NH4Cl', 'NaOH'], o => o.look && o.look.solids.some(s => /白/.test(s.cn))))) return `${N(d)}里的白色沉淀不是 Al(OH)₃。得先用过量 NaOH 分出清液，再用 NH₄Cl 调到 pH 9 左右看有没有沉淀，补氨水还不溶的才是它。`; if (x === 'Zn' && (d = put('Na2S', o => sol(o, /S$/)))) return `${N(d)}里的硫化物沉淀不是 ZnS。先把别的离子分走，再看白色沉淀。`;
      if (x === 'Cu' && has('Ni') && (d = put('NH3', o => /蓝/.test(o.look && o.look.cn)))) return `${N(d)}里的蓝色是 [Ni(NH₃)₆]²⁺。加 K₄[Fe(CN)₆] 有红棕色沉淀才是 Cu²⁺。`; if ((x === 'Br' || x === 'I') && (d = put('Cl2'))) return `${N(d)}下层显出的颜色属于 ${names(['Br', 'I'].filter(has)) || '氯水自己'}。紫红色才是 I₂，橙黄色才是 Br₂。`;
    }
    if (said !== true && T) {
      if (x === 'Co2' && has('Fe3') && (d = put(['KSCN', 'NH4SCN'], (o, a) => !a.includes('NaF')))) return `${N(d)}里 Fe³⁺ 和 SCN⁻ 的血红色把 Co²⁺ 的蓝色盖住了。先加 NaF 把 Fe³⁺ 掩蔽掉。`; if (x === 'Co2' && put(['KSCN', 'NH4SCN']) && !put('Ace')) return '[Co(SCN)₄]²⁻ 在水里不稳，显不出蓝色。要用浓 NH₄SCN，再加丙酮。';
      if (x === 'Fe3' && has('Ag') && (d = put('KSCN', o => sol(o, /AgSCN/)))) return `${N(d)}里的 SCN⁻ 先被 Ag⁺ 沉淀成了 AgSCN，不够 Fe³⁺ 用。多加一些 KSCN。`; if (x === 'Fe3' && (d = put('KSCN', (o, a) => a.includes('NaF')))) return `${N(d)}里先加了 NaF，Fe³⁺ 被掩蔽了。`;
      if (x === 'Cu' && has('Fe3') && (d = put('FC2', o => sol(o, /Fe/)))) return `${N(d)}里 Fe³⁺ 和 K₄[Fe(CN)₆] 生成的蓝色沉淀把红棕色盖住了。先加过量氨水把 Fe³⁺ 分掉。`; if (x === 'K' && (d = gas('fire', o => !o.op[2])) && !gas('fire', o => o.op[2])) { const o = ['Na', 'Ca', 'Ba', 'Cu'].filter(has); return o[0] === 'Na' ? `${N(d)}的焰色被钠的黄光盖住了，要隔着钴玻璃看。` : o.length ? `${N(d)}的焰色里，钾的紫色被 ${names(o)} 的颜色盖住了，要隔着钴玻璃看。` : `钾的紫色很弱，${N(d)}那次要隔着钴玻璃再看一眼。`; }
      if (x === 'Cd' && (d = put(['H2S', 'Na2S'], o => sol(o, /^(CuS|PbS|Bi2S3)$/)))) { const w = ['CuS', 'PbS', 'Bi2S3'].filter(q => sol(d, new RegExp('^' + q + '$'))); return `${N(d)}里黑色的 ${w.join('、').replace('Bi2S3', 'Bi₂S₃')} 把黄色的 CdS 盖住了。${w[0] === 'CuS' ? '用较浓的盐酸把 CdS 溶出来再查。' : '先用稀硫酸除 Pb²⁺，再用过量氨水除 Bi³⁺，清液里再查。'}`; } if (x === 'Zn' && (d = put('Na2S', o => o.look && o.look.solids.some(s => /黑/.test(s.cn))))) return `${N(d)}里的黑色硫化物把白色的 ZnS 盖住了。先用过量 NaOH 把 Zn²⁺ 分出来再加 Na₂S。`;
      if ((x === 'Al' || x === 'Zn') && (d = put(['NaOH', 'NH3'], o => o.look && o.look.solids.some(s => !/白/.test(s.cn))))) return `${N(d)}里有色的氢氧化物把白色沉淀盖住了。加过量 NaOH 让 ${q} 溶进清液，离心以后只查清液。`; if ((x === 'Ba' || x === 'Pb') && has('Ag') && (d = put('K2CrO4', o => sol(o, /Ag2CrO4/)))) return `${N(d)}里砖红色的 Ag₂CrO₄ 把黄色沉淀盖住了。先用稀盐酸把 Ag⁺ 除掉。`; if ((x === 'Ba' || x === 'Pb') && has(x === 'Ba' ? 'Pb' : 'Ba') && (d = put('H2SO4', o => sol(o, /SO4$/)))) return `${N(d)}里 PbSO₄ 和 BaSO₄ 混在一起，都是白的。加过量 NaOH，溶掉的是 PbSO₄，留下的是 BaSO₄。`;
      if (/^(Cl|Br|I)$/.test(x) && has('S2O3') && (d = put('AgNO3', (o, a) => o.look && !o.look.solids.length))) return `${N(d)}里的 S₂O₃²⁻ 把 Ag⁺ 配成了 [Ag(S₂O₃)₂]³⁻，卤化银沉淀不出来。先加稀硝酸微热，把它分解掉再加 AgNO₃。`;
      if (/^(Cl|Br|I)$/.test(x) && has('S') && (d = put('AgNO3', o => sol(o, /Ag2S/)))) return `${N(d)}里黑色的 Ag₂S 把卤化银盖住了。先酸化加热赶走 H₂S，再加 AgNO₃。`; if (x === 'Br' && has('I') && (d = put('Cl2'))) return `${N(d)}下层还是 I₂ 的紫红色。继续加氯水，I₂ 变成无色的 IO₃⁻ 以后，Br₂ 的橙黄色才看得见。`; if ((x === 'Br' || x === 'I') && (has('SO3') || has('S2O3') || has('S')) && (d = put('Cl2', o => !o.path.some(i => D[i].op[0] === 'hot')))) return `${N(d)}里的氯水先被 ${names(['SO3', 'S2O3', 'S'].filter(has))} 吃掉了。先酸化加热把它赶走。`;
      if (x === 'Cl' && (has('Br') || has('I')) && (d = put('AgNO3'))) return `${N(d)}里 AgBr、AgI 和 AgCl 混在一起。用 (NH₄)₂CO₃ 把 AgCl 溶出来，清液再用硝酸酸化。`; if (x === 'Ag' && (d = put('HCl', (o, a) => a.filter(r => /^HCl/.test(r)).length > 2))) return `${N(d)}盐酸加得太多，AgCl 成了 [AgCl₂]⁻。加到沉淀完全就停。`; if (/^(Ag|Pb|Hg22)$/.test(x) && (d = put('HCl', o => sol(o, { Ag: /^AgCl$/, Pb: /^PbCl2$/, Hg22: /^Hg2Cl2$/ }[x])))) return `${N(d)}里的白色沉淀就有 ${q} 的一份。${names(P.cand.filter(y => /^(Ag|Pb|Hg22)$/.test(y)))} 的氯化物都是白的，接着用热水和氨水才分得开。`;
      if (/^(Al|Zn|Pb|Cr3)$/.test(x) && (d = put('NaOH', (o, a) => o.op[3] === 'm' && !a.includes('NaOH') && !o.look.solids.length)) && !put('NH3')) return `${N(d)}一下加了 1 mL NaOH，两性氢氧化物直接溶了，看不到沉淀。先加两滴。`; if (x === 'Mg' && (d = put(['NH3', 'Na2HPO4'], (o, a) => a.includes('NH4Cl') && o.op[2] === 'NH3')) && !put('Na2HPO4')) return `${N(d)}里有 NH₄Cl，Mg(OH)₂ 不沉淀。接着加 Na₂HPO₄ 才看得出 Mg²⁺。`; if (x === 'Mn2' && (d = put('BiO3', (o, a) => a.some(r => /^HCl/.test(r))))) return `${N(d)}里有 Cl⁻，MnO₄⁻ 刚生成就被还原了。换硝酸酸化。`;
      if (/^(S|SO3|S2O3|CO3)$/.test(x) && (d = put(['H2SO4', 'HCl', 'HNO3', 'HAc'])) && !gas('nose') && !gas('pap')) return `${N(d)}加了酸，却没有闻气味，也没有用试纸查气体。稀溶液里放出的气体很少，光看气泡会漏掉。`; if (x === 'NH4' && gas('pap', (o, a) => o.op[2] === 'lit' && !a.includes('NaOH'))) return '查 NH₄⁺ 要先加 NaOH 再加热，NH₃ 才出得来。';
    }
    if (x === 'Na' || x === 'K') { if (!gas('fire')) return `没有做过焰色。${q} 的盐几乎都溶，焰色最直接。`; } else if (x === 'NH4') { if (!gas('pap', o => o.op[2] === 'lit')) return `没有查过它。书上的办法：${HOW.NH4[1]}。`; } else if (!put(HOW[x][0])) return `没有做过能认它的试验。书上的办法：${HOW[x][1]}。`;
    return '';
  }

  // 某一步的反应式：交了报告才用得着，单独拿内核算一次
  function eqsOf(C, P, ops, i) {
    const op = ops[i], S = replay(C, P, ops, i), t = S.tubes.find(x => x.id === op[1]); if (!t || !/^([+j]|hot|air)$/.test(op[0])) return [];
    const v = C.copy(t.v), rg = op[0] === '+' ? reagOf(C, op[2]) : op[0] === 'j' ? P.jars[op[2]] && Object.assign({ nm: '', f: '' }, { id: 'jar', of: P.jars[op[2]].of }) : null, r = C.mix(v, rg, rg ? amt(rg, op[3]) : 0, op[0] === 'hot' ? { temp: 80, slow: true } : op[0] === 'air' ? { air: true, slow: true } : {});
    let e = r.eqs; if (r.st.pending.some(p => p.after <= 5)) e = e.concat(C.mix(v, null, 0, { slow: true }).eqs); const seenR = {}; return e.filter(q => { const k = q.r[0] && q.r[0][1]; return k ? !seenR[k] && (seenR[k] = 1) : true; }).slice(0, 2);
  }

  return { str, DREGS, CLASH, slice, eqsOf, ION, nm, names, plain, FLAME, flameOf, hue, eyes, act, fresh, replay, LV, lvOf, make, book, daily, rng, shuffle, okSet, mixOf, fits, pairSig, selfSig, ALLP, POOL5, PAPER, RACK, amt, fair, draw, judge, items, truthOf, diary, HOW, reagOf, DAILY };
});

/* ---------------------------------------------------------------- 页面 ---------------------------------------------------------------- */
if (typeof window !== 'undefined' && window.App) (function () {
  'use strict';
  const { $, $$, esc, LS } = App, L = window.SleuthLogic, KEY = 'hx-sleuth', { nm } = L, icon = (i, l, a) => App.ib(i, l, a);
  let root, C, tok = 0, here = null, raf = 0, timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };

  /* ---------- 存 ---------- */
  const isO = o => o && typeof o === 'object' && !Array.isArray(o);
  function db() { const d = LS.get(KEY, null); const o = isO(d) ? d : {}; return { v: 1, runs: isO(o.runs) ? o.runs : {}, lv: isO(o.lv) ? o.lv : {}, day: isO(o.day) ? o.day : {} }; }
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function goodRun(r) { return isO(r) && L.lvOf(r.lv) && typeof r.seed === 'string' && Array.isArray(r.ops) && r.ops.length < 400 && r.ops.every(o => Array.isArray(o) && o.every(x => typeof x === 'string' || typeof x === 'number')) && isO(r.marks) && (!r.rep || isO(r.rep) && Array.isArray(r.rep.rows)); }
  function keep() { const d = db(); d.runs[here.key] = { lv: here.run.lv, seed: here.run.seed, ops: here.run.ops, marks: here.run.marks, rep: here.run.rep || null }; if (LS.set(KEY, d) === false && !here.warned) { here.warned = 1; App.toast('手机存不下了，这一局关掉就没了'); } }

  /* 分段跑：每段 9 毫秒，中间让出手来 */
  const work = (fn, my, on) => new Promise((ok, bad) => { const go = () => { if (my !== tok) return; let r; try { r = L.slice(9, fn); } catch (e) { return bad(e); } if (r) return ok(r.v); if (on) on(); later(go, 0); }; go(); });
  const drive = (g, my, on) => new Promise((ok, bad) => { const go = () => { if (my !== tok) return; const t = performance.now(); let r; try { do r = g.next(); while (!r.done && performance.now() - t < 9); } catch (e) { return bad(e); } if (r.done) return ok(r.value); on(r.value); later(go, 0); }; go(); });

  /* ---------- 画 ---------- */
  const fit = (cv, w, h) => { cv.style.width = w + 'px'; cv.style.height = h + 'px'; return Glass.fit(cv, w, h); };
  // Glass 借用的底图比要画的大一圈，框边落在半个像素上时会带出一条旧线；让框边对齐像素
  const snap = (g, v, o) => { const d = g.getTransform().a || 1; return Math.round((v - o) * d) / d + o; };
  const ease = k => 1 - Math.pow(1 - k, 3), mix = (a, b, k) => a + (b - a) * k, mixc = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  function vis(t) {   // 一支试管画成什么样
    const v = t.v, ml = (v.V + (v.org || 0)) * 1000, k = t.look, s = k.solids, n = s.reduce((a, x) => a + x.n, 0), top = s.slice().sort((a, b) => b.n - a.n), powder = s.length && s.every(x => /BiO3/.test(x.id)), amt = n > 0 ? Math.min(powder ? .24 : .72, .16 + n / 1e-4 * .5) : 0;   // 上面总留一截，看得见溶液的颜色；没反应完的粉末沉在底下
    let rgb = [240, 240, 240]; if (n > 0) { const wt = x => x.n * [1, 1, 3, 4, 10][L.str(L.hue(x.cn))], W = top.reduce((a, x) => a + wt(x), 0); rgb = [0, 1, 2].map(i => top.reduce((a, x) => a + x.rgb[i] * wt(x), 0) / W); }   // 深色的盖得住浅色
    return { rgb: k.rgb, a: k.a, lv: Math.min(.93, .1 + ml * .076), org: v.org > 0 && k.org ? { rgb: k.org.rgb, a: k.org.a == null ? .9 : k.org.a, f: v.org * 1000 / Math.max(ml, .1) } : null, p: { rgb, amt, flake: s.some(x => /片|针|晶/.test(x.look || '')) } };
  }
  const blend = (A, B, k) => ({ rgb: mixc(A.a > .02 ? A.rgb : B.rgb, B.rgb, k), a: mix(A.a, B.a, k), lv: mix(A.lv, B.lv, k), org: B.org, p: { rgb: A.p.amt > .02 ? mixc(A.p.rgb, B.p.rgb, k) : B.p.rgb, amt: mix(A.p.amt, B.p.amt, k), flake: B.p.flake } });
  function tubeOn(cv, w, h, V, o) {   // 试管插在木架上：每支各画自己那一段架子，拼起来就是整条
    const g = fit(cv, w, h), y = snap(g, o.bare || o.low ? 8 : 26, 6), th = h - 18 - y, tw = Math.round(th * .22), x = snap(g, (w - tw) / 2, 6), dark = Ink.dark, y1 = y + Math.round(th * .27), y2 = h - 21;
    Ink.line(g, w, h, g => { const P = (a, b, yy, ww, sd) => Ink.pen(g, Glass.path().M(a, yy).L(b, yy), { w: ww, tip: [1, 1], wob: .25, seed: sd }); if (!o.bare) { P(-2, w + 2, h - 8, 1.7, 3); P(-2, w + 2, y2 + 1, 1, 5); P(-2, x - 3, y1, 1.5, 7); P(x + tw + 3, w + 2, y1, 1.5, 9); P(-2, x - 2, y1 + 11, 1, 11); P(x + tw + 2, w + 2, y1 + 11, 1, 13); } if (o.first) { Ink.pen(g, Glass.path().M(1.2, y1 - 1).L(1.2, h - 7), { w: 1.7, seed: 4, wob: .3 }); } if (o.last) Ink.pen(g, Glass.path().M(w - 1.2, y1 - 1).L(w - 1.2, h - 7), { w: 1.7, seed: 6, wob: .3 }); });
    if (V) { const opt = { dark, seed: 20 + (o.id || 1) * 3, liquid: { rgb: V.rgb, a: V.a, level: V.lv }, ppt: V.p.amt > .01 ? { rgb: V.p.rgb, amount: V.p.amt, settle: o.settle == null ? 1 : o.settle, spread: 1, t: o.t || 0, shape: V.p.flake ? 'flake' : '' } : null }; if (V.org) opt.layers = [{ rgb: V.org.rgb, a: V.org.a, h: V.org.f }, { rgb: V.rgb, a: V.a, h: 1 - V.org.f }]; Glass.tube(g, x, y, tw, th, opt); if (o.drop != null && o.drop < .5) Glass.dropper(g, w / 2, y + 11, 38, { squeeze: Math.sin(o.drop * 2 * Math.PI), liquid: { rgb: o.dropc || [235, 240, 242], a: .8, level: .5 }, dark }); }
    else if (o.ghost) { g.globalAlpha = .55; Glass.tube(g, x, y, tw, th, { dark, seed: 3, noDash: true, liquid: { rgb: [255, 255, 255], a: 0, level: 0 } }); g.globalAlpha = 1; }
  }
  const jarLook = i => { const S = L.act(C, here.P, L.fresh(), ['new', i], 0).S; return S.tubes[0].look; };
  function jarOn(cv, w, h, lk, tag, seed) { const g = fit(cv, w, h), o = { liquid: { rgb: lk.rgb, a: lk.a, level: .66 }, stopper: 'disc', label: true, dark: Ink.dark, seed: seed || 5 }, x = snap(g, 3, 8), y = snap(g, 3, 6); Glass.bottle(g, x, y, w - 6, h - 8, o); const b = Glass.labelBox(x, y, w - 6, h - 8, o); g.fillStyle = Ink.css(Ink.C.noteInk); g.font = `700 ${Math.round(Math.min(b.h * .62, b.w * .5))}px ${getComputedStyle(root).getPropertyValue('--kai')}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tag, b.x + b.w / 2, b.y + b.h / 2 + 1); }

  /* ---------- 首页 ---------- */
  const best = r => isO(r) && +r.n ? `做过 ${+r.n} 份，全对 ${+r.ok || 0} 份` : '';
  function home(my) {
    here = { view: 'home', heroP: null }; const d = db(), day = today(), D = L.daily(day), l = L.lvOf(D.lv), done = isO(d.day[day]) ? d.day[day] : null, run = goodRun(d.runs.daily) && d.runs.daily.seed === D.seed ? d.runs.daily : null, half = run && !run.rep && run.ops.length, md = `${+day.slice(5, 7)}月${+day.slice(8)}日`;
    const el = document.createElement('div'); el.className = 'home'; el.innerHTML = `<div class="hero"><canvas class="stage" aria-hidden="true"></canvas></div><section class="day"><h2>${md}的盲样</h2><p>${esc(l.t)}，${esc(l.s)}。这一天所有人拿到的都是同一份。</p>${done ? `<p class="dim">交过报告了，${+done.of || 0} 项对 ${+done.ok || 0} 项。</p>` : half ? `<p class="dim">做到一半，已经做了 ${run.ops.length} 步。</p>` : ''}<a class="stamp" href="#sleuth-daily">${done ? '看报告' : half ? '接着做' : '开始认'}</a></section>
      <section class="list"><h2>按关练</h2><ul>${L.LV.map(v => { const r = d.runs[v.id], h = goodRun(r) && !r.rep && r.ops.length ? `做到第 ${r.ops.length} 步` : best(d.lv[v.id]); return `<li><a href="#sleuth-${v.id}"><b>${esc(v.t)}</b><span class="dim">${esc(v.s)}</span>${h ? `<i class="dim">${esc(h)}</i>` : ''}</a></li>`; }).join('')}</ul></section>`;
    root.replaceChildren(App.bar({ sub: 'lab', at: 'sleuth', title: '盲样' }), el); Ink.icons(root); here.D = D; hero();
    if (!C) App.chem().then(k => { if (my !== tok) return; C = k; hero(); }, () => { }); 
  }
  const SHOW = [['加氨水', [38, 62, 168], .92, null], ['加 KSCN', [150, 16, 18], .95, null], ['加 K₂CrO₄', [246, 226, 120], .35, [244, 200, 30]], ['加丁二酮肟', [240, 236, 226], .1, [214, 34, 60]], ['加 NaOH', [235, 240, 242], .05, [150, 62, 28]]];
  function hero() {
    const cv = $('.stage', root); if (!cv || !here || here.view !== 'home') return; const W = cv.parentNode.clientWidth, H = W > 560 ? 330 : 268, g = fit(cv, W, H), dark = Ink.dark, kai = getComputedStyle(root).getPropertyValue('--kai'), base = H - 14, bw = W > 560 ? 128 : 98, bh = bw * 1.62, bx = W > 560 ? 24 : 12;
    let lk = { rgb: [236, 240, 240], a: .06 }; if (C) { try { if (!here.heroP) here.heroP = L.make(C, here.D.lv, here.D.seed); lk = L.act(C, here.heroP, L.fresh(), ['new', 0], 0).S.tubes[0].look; } catch (e) { } }
    Ink.shelf(g, 0, W, base, 4); const o = { liquid: { rgb: lk.rgb, a: lk.a, level: .62 }, stopper: 'disc', label: true, dark, seed: 11 }; Glass.bottle(g, bx, base - bh, bw, bh, o); const b = Glass.labelBox(bx, base - bh, bw, bh, o); g.fillStyle = Ink.css(Ink.C.noteInk); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${Math.round(b.h * .6)}px ${kai}`; g.fillText('?', b.x + b.w / 2, b.y + b.h / 2);
    const x0 = bx + bw + (W > 560 ? 40 : 16), x1 = W - (W > 560 ? 22 : 8), n = SHOW.length, dx = (x1 - x0) / n, th = W > 560 ? 218 : 168, tw = W > 560 ? 36 : 27, ty = base - 12 - th, ya = ty + th * .3;
    Ink.line(g, W, H, g => { const P = (a, c, e, f, w, s) => Ink.pen(g, Glass.path().M(a, c).L(e, f), { w, seed: s, wob: .4 }); P(x0, ya, x0, base - 1, 1.8, 2); P(x1, ya, x1, base - 1, 1.8, 3); P(x0, base - 10, x1, base - 10, 1, 4); for (let i = 0; i <= n; i++) { const a = i ? x0 + dx * (i - .5) + tw / 2 + 3 : x0, c = i < n ? x0 + dx * (i + .5) - tw / 2 - 3 : x1; P(a, ya, c, ya, 1.6, 20 + i); P(a, ya + 12, c, ya + 12, 1, 40 + i); } });
    SHOW.forEach(([t, rgb, a, p], i) => { const cx = x0 + dx * (i + .5), up = i % 2; Glass.tube(g, snap(g, cx - tw / 2, 6), snap(g, ty, 6), tw, th, { dark, seed: 30 + i, liquid: { rgb, a, level: .5 }, ppt: p ? { rgb: p, amount: .62, settle: 1, spread: 1, t: 0 } : null }); g.fillStyle = Ink.css(Ink.C.ink); g.font = `400 ${W > 560 ? 16 : 13}px ${kai}`; const ly = ty - (up ? 34 : 14); g.textAlign = i === n - 1 ? 'right' : 'center'; g.fillText(t, i === n - 1 ? Math.min(W - 2, cx + g.measureText(t).width / 2) : cx, ly - 4); if (up) Ink.lead(g, cx, ly + 5, cx, ty - 3); });
  }

  /* ---------- 做题 ---------- */
  const OPS = [['hot', '加热'], ['cool', '放凉'], ['spin', '离心'], ['half', '分一半'], ['nose', '闻'], ['fire', '焰色'], ['air', '敞口放着'], ['toss', '倒掉']];
  const cur = () => here.hist[here.hist.length - 1], tubeOf = id => cur().tubes.find(t => t.id === id), wide = () => root.clientWidth >= 1000;
  async function play(key, my, anew) {
    const d = db(), D = key === 'daily' ? L.daily(today()) : null; let run = d.runs[key]; if (!goodRun(run) || (D ? run.seed !== D.seed : run.lv !== key) || anew) run = { lv: D ? D.lv : key, seed: D ? D.seed : Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), ops: [], marks: {}, rep: null };
    const l = L.lvOf(run.lv); here = { view: 'play', key, run, l, hist: [L.fresh()], sel: 0, dose: 'd', first: !Object.keys(d.runs).length };
    const bar = App.bar({ back: true, title: key === 'daily' ? '今天的盲样' : l.t, right: [icon('undo', '退回一步', 'data-undo disabled'), icon('book', '翻书上这一节', 'data-peek="' + l.n + '"'), key === 'daily' ? '' : icon('swap', '换一份样品', 'data-new')] }), el = document.createElement('div'); el.className = 'play'; el.innerHTML = '<p class="wait">正在配样品……</p>'; root.replaceChildren(bar, el); Ink.icons(root);
    try {
      if (!C) { const k = await App.chem(); if (my !== tok) return; C = k; } const P = await work(() => L.make(C, run.lv, run.seed), my); here.P = P;
      if (run.rep) return report(my);
      if (run.ops.length) { let i = 0; const w = $('.wait', el); await drive((function* () { for (; i < run.ops.length; i++) { here.hist.push(L.act(C, P, cur(), run.ops[i], i).S); yield 0; } })(), my, () => { w.textContent = '正在把台面摆回来……'; }); const T = cur().tubes; here.sel = T.length ? T[T.length - 1].id : 0; }
      bench(el);
    } catch (e) { if (my !== tok) return; el.innerHTML = C ? '<p class="wait">上次这一局的记录读不出来了。</p><p class="mid"><button class="box-b" type="button" data-retry="1">从头开始</button></p>' : '<p class="wait">化学数据没有下载下来。连上网再试一次。</p><p class="mid"><button class="box-b" type="button" data-retry>再试一次</button></p>'; }
  }
  const isB = () => here.run.lv === 'bottles', idF = id => App.f(L.ION[id].f);
  function bench(el) {
    const { P, l } = here, b = isB(), pap = P.pap || [], kn = P.k ? (P.k[0] === P.k[1] ? '只有 1 种' : `有 ${P.k[0]} 到 ${P.k[1]} 种`) : '';
    const ops = OPS.filter(o => !(b && o[0] === 'fire')).map(o => `<button type="button" data-op="${o[0]}">${o[1]}</button>`); ops.splice(5, 0, ...pap.map(p => `<button type="button" data-op="pap" data-p="${p}">${L.PAPER[p][0]}</button>`));
    el.innerHTML = `<div class="cols"><section class="bench" aria-label="试管架"><div class="rack"><button class="src" type="button" data-src aria-label="${b ? '另拿一支空试管' : '取 1 mL 样品到新试管'}"><canvas></canvas><b>${b ? '空试管' : '取样'}</b></button><div class="tubes" role="list"></div></div></section>
      <section class="paper"><h2>记录纸<small>${b ? '横行是瓶子，竖列是名字' : `样品里${kn}`}</small></h2><p class="dim say${b ? "" : " ion-say"}">${b ? '点一下画圈，表示就是它；再点画叉，表示不是它。' : '点一下标“有”，再点标“没有”，再点标“说不准”。'}</p><div class="marks${b ? ' tab' : ''}"></div><div class="send"><button class="stamp" type="button" data-send>交报告</button><span class="dim left"></span><button class="txt" type="button" data-all hidden>全部记录</button></div></section></div>
      <div class="tray"><p class="tip" role="status" hidden></p><div class="strip ops">${ops.join('')}</div><div class="shelf"><div class="dose" role="radiogroup" aria-label="一次加多少"><button type="button" role="radio" data-dose="d">两滴</button><button type="button" role="radio" data-dose="m">1 mL</button></div><div class="kit${b ? ' jars' : ''}">${b ? P.jars.map((j, i) => `<button type="button" data-jar="${i}" aria-label="${j.k} 瓶"><canvas></canvas></button>`).join('') : l.kit.map(id => { const r = L.reagOf(C, id); return `<button type="button" data-rg="${id}"><b>${esc(r.nm)}</b>${r.f && r.f !== r.nm ? `<span>${App.f(r.f)}</span>` : ''}</button>`; }).join('')}</div></div></div>`;
    here.el = el; here.jl = b ? P.jars.map((j, i) => jarLook(i)) : [jarLook(0)]; here.cap = here.jl[0].cn; marks(); rack(); dose(); jars(); bar();
  }
  function jars() { if (isB()) $$('.jars canvas', here.el).forEach((cv, i) => jarOn(cv, 54, 84, here.jl[i], here.P.jars[i].k, 4 + i)); const s = $('.src canvas', here.el), big = wide(); if (isB()) tubeOn(s, 66, big ? 236 : 168, null, { ghost: 1, bare: 1 }); else jarOn(s, big ? 104 : 76, big ? 170 : 124, here.jl[0], '?', 5); }
  const dose = () => $$('[data-dose]', here.el).forEach(b => b.setAttribute('aria-checked', b.dataset.dose === here.dose));
  const bar = () => { const u = $('[data-undo]', root), al = $('[data-all]', here.el); if (u) u.disabled = !here.run.ops.length; if (al) al.hidden = !here.run.ops.length; const T = tubeOf(here.sel); $$('.ops button', here.el).forEach(b => { b.disabled = !T; }); };
  const line = e => `<b>${esc(e.t)}</b>${e.s ? `<span${e.quiet ? ' class="q"' : ''}>${esc(e.s)}</span>` : ''}`;
  const size = () => wide() ? [132, 252] : [108, 184];
  function rack(anim) {
    const S = cur(), box = $('.tubes', here.el), [w, h] = size(), n = S.tubes.length; const old = {}; $$('.tube', box).forEach(e => { old[e.dataset.t] = e; });
    if (!n) { box.innerHTML = `<p class="none">${isB() ? '点下面的一瓶，倒 1 mL 到空试管里。再点另一瓶，看两瓶混合的样子。' : `点左边的瓶子取样，再点下面的试剂。样品是${esc(here.cap)}的。`}${here.first ? '<br>点一下试管选中它，再点一下看它的全部记录。' : ''}</p>`; bar(); return; }
    $$('.none', box).forEach(e => e.remove());
    S.tubes.forEach((t, i) => {
      let e = old[t.id]; delete old[t.id]; if (!e) { e = document.createElement('button'); e.type = 'button'; e.className = 'tube'; e.dataset.t = t.id; e.innerHTML = '<canvas></canvas><strong></strong><div class="log"></div>'; } if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
      const on = t.id === here.sel, k = `${t.path.length}|${t.log.length}|${on}|${i === 0}|${i === n - 1}|${w}|${Ink.dark}|${t.log.length && t.log[t.log.length - 1].i}`; e.setAttribute('aria-pressed', on); if (e._k === k && !(anim && anim.id === t.id)) return; e._k = k; $('strong', e).textContent = `${t.id} 号`;
      const last = wide() ? 3 : 2, rest = t.log.length - last; $('.log', e).innerHTML = (rest > 0 ? `<p class="more">前面还有 ${rest} 步</p>` : '') + t.log.slice(-last).map(x => `<p>${line(x)}</p>`).join(''); e.setAttribute('aria-label', `${t.id} 号管，${t.log.slice(-1).map(x => x.t + '，' + x.s).join('')}`);
      if (!(anim && anim.id === t.id)) tubeOn($('canvas', e), w, h, vis(t), { id: t.id, first: i === 0, last: i === n - 1 });
    });
    Object.values(old).forEach(e => e.remove()); bar(); if (anim) run1(anim);
  }
  let an = null;
  function run1(a) {   // 滴进去，颜色和沉淀跟着变，半秒多就停
    const T = tubeOf(a.id), e = $(`.tube[data-t="${a.id}"]`, here.el); if (!T || !e) return; const [w, h] = size(), cv = $('canvas', e), at = () => { const S = cur(), i = S.tubes.findIndex(t => t.id === T.id); return { id: T.id, first: i === 0, last: i === S.tubes.length - 1 }; }, B = vis(T), A = a.from || Object.assign({}, B, { lv: .06, p: Object.assign({}, B.p, { amt: 0 }) }), end = () => { an = null; if (cv.isConnected) tubeOn(cv, w, h, B, at()); };
    cancelAnimationFrame(raf); if (an && an.fin && an.id !== a.id) an.fin(); if (Ink.still) return end(); const t0 = performance.now(), grow = B.p.amt > A.p.amt + .02; an = { id: a.id, fin: end, now: A };
    const f = t => { const k = Math.min(1, Math.max(0, (t - t0) / (grow ? 900 : 620))); if (k >= 1) return end(); const q = ease(Math.max(0, (k - .2) / .8)); an.now = blend(A, B, q); tubeOn(cv, w, h, an.now, Object.assign({ drop: a.drop ? k : null, dropc: a.drop, settle: grow ? ease(k) : 1, t: k * 3 }, at())); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f);
  }
  // 一句话：写在试剂架上沿，不挡试剂也不挡试管
  const hush = () => { const e = here.el && $('.tip', here.el); if (e) e.hidden = true; };
  let tipT = 0; function tip(msg, btn, fn) { const e = $('.tip', here.el); if (!e) return; clearTimeout(tipT); e.innerHTML = `<span>${esc(msg)}</span>${btn ? `<button class="txt" type="button">${esc(btn)}</button>` : ''}`; e.hidden = false; const off = () => { e.hidden = true; }; if (btn) $('button', e).onclick = () => { off(); fn(); }; tipT = later(off, btn ? 5000 : 3200); }
  function step(op) {   // 做一步：现象当场算，存下来，再画
    const i = here.run.ops.length; if (i >= 390) { tip('这一局步数太多了，先交报告'); return null; } const was = tubeOf(op[1]), from = op[0] !== 'new' && was ? (an && an.id === was.id ? an.now : vis(was)) : null, r = L.act(C, here.P, cur(), op, i); if (r.no) { tip(r.no); return null; }
    here.run.ops.push(op); here.hist.push(r.S); keep(); return { r, from };
  }
  function show(id, a) { here.sel = id; rack(a); const e = $(`.tube[data-t="${id}"]`, here.el), b = $('.tubes', here.el); if (e) { const l = e.offsetLeft, r = l + e.offsetWidth; if (l < b.scrollLeft || r > b.scrollLeft + b.clientWidth) b.scrollTo({ left: Math.max(0, r - b.clientWidth + 8), behavior: Ink.still ? 'auto' : 'smooth' }); } }
  function take(j) { const q = step(['new', j || 0]); if (!q) return 0; hush(); show(q.r.t.id, { id: q.r.t.id, from: null }); return q.r.t.id; }
  function pour(id) { if (!tubeOf(here.sel) && !take(0)) return; const q = step(['+', here.sel, id, here.dose]); if (q) { hush(); const r = L.reagOf(C, id); show(here.sel, { id: here.sel, from: q.from, drop: r.pure ? null : dropc(id, r) }); } }
  const dcol = {}, dropc = (id, r) => { if (!dcol[id]) { try { const v = C.vessel(); C.add(v, r, 1); const k = C.look(C.settle(v)); dcol[id] = k.rgb; } catch (e) { dcol[id] = [235, 240, 242]; } } return dcol[id]; };
  function pourJar(j) { if (!tubeOf(here.sel)) return take(j); const q = step(['j', here.sel, j, here.dose]); if (q) hush(); if (q) show(here.sel, { id: here.sel, from: q.from, drop: here.jl[j].rgb }); }
  let pend = null; const flush = () => { const f = pend; pend = null; if (f) f(); };
  function doOp(k, p) {
    const e = $(`.tube[data-t="${here.sel}"]`, here.el), t = tubeOf(here.sel); if (k !== 'spin' || Ink.still || !e || !t.look.solids.length) return doIt(k, p);
    e.classList.remove('spin'); void e.offsetWidth; e.classList.add('spin'); const f = pend = () => doIt(k, p); later(() => { if (pend === f) flush(); }, 60);
  }
  function doIt(k, p) {
    const id = here.sel; if (!tubeOf(id)) return; if (k === 'fire') return flame(id);
    const q = step(k === 'pap' ? ['pap', id, p] : [k, id]); if (!q) return; if (k !== 'nose' && k !== 'pap') hush(); if (k === 'toss') { const T = cur().tubes; here.sel = T.length ? T[T.length - 1].id : 0; rack(); const n = here.run.ops.length; return tip(`${id} 号管倒掉了`, '拿回来', () => { if (here.view === 'play' && here.run.ops.length === n) undo(); }); }
    show(k === 'spin' || k === 'half' ? q.r.t.id : id, k === 'nose' || k === 'pap' ? null : { id, from: q.from }); if (k === 'nose' || k === 'pap') { const e = tubeOf(id).log.slice(-1)[0]; tip(`${id} 号管：${e.s}`); }
  }
  function undo() { if (!here.run.ops.length) return; const op = here.run.ops.pop(); here.hist.pop(); keep(); if (an) { cancelAnimationFrame(raf); an = null; } const T = cur().tubes; here.sel = T.some(t => t.id === op[1]) && op[0] !== 'new' ? op[1] : T.length ? T[T.length - 1].id : 0; $$('.tube', here.el).forEach(e => { e._k = ''; }); rack(); }
  function all() {   // 从头到尾做过什么，倒掉的试管也在里面
    const li = here.run.ops.map((op, i) => op[0] === 'toss' ? `<li><b>${op[1]} 号管倒掉了</b></li>` : here.hist[i + 1].tubes.map(t => t.log.filter(x => x.i === i && (x.s || op[0] !== 'half')).map(x => `<li>${line(Object.assign({}, x, { t: `${t.id} 号管，${x.t}` }))}</li>`).join('')).join('') || `<li><b>${op[1]} 号管分成两半</b></li>`);
    App.sheet({ title: `做过的 ${li.length} 步`, body: `<p class="dim">最近的在最上面，倒掉的试管也记着。</p><ol class="sl-log">${li.reverse().join('')}</ol>` });
  }
  function detail(id) {
    const t = tubeOf(id); if (!t) return; const par = t.from ? `<p class="dim">从 ${t.from} 号分出来的，之前加过的东西都还在里面。</p>` : '';
    const s = App.sheet({ title: `${id} 号管`, body: `${par}<ol class="sl-log">${t.log.map(x => `<li>${line(x)}</li>`).join('')}</ol><button class="box-b" type="button" data-t>倒掉这一支</button>` }); $('[data-t]', s.body).onclick = () => { s.close(); here.sel = id; doOp('toss'); };
  }

  /* ---------- 焰色 ---------- */
  function flameDraw(cv, w, h, ids, glass, t) {
    const g = fit(cv, w, h), cx = w / 2, by = h - 34, hh = h - 74, n = (k, s) => Math.sin(t * k + s) * .5 + Math.sin(t * k * 1.7 + s * 2.3) * .5, F = L.FLAME.filter(f => ids.includes(f.id)), body = (s, sh) => { const W = 42 * s, H = hh * sh, a = n(5, 1) * 5 * s, b = n(6.3, 4) * 6 * s; return Glass.path().M(cx - W * .5, by).C(cx - W * 1.15, by - H * .32, cx - W * .55 + a, by - H * .66, cx + b, by - H).C(cx + W * .6 + a, by - H * .62, cx + W * 1.15, by - H * .3, cx + W * .5, by); };
    const area = (p, c, a) => { g.globalAlpha = a; g.fillStyle = Ink.css(c); Glass.area(g, p); g.fill(); g.globalAlpha = 1; }, cold = Ink.dark ? [120, 160, 220] : [150, 185, 232];
    area(body(1, .94), cold, .35); F.slice().reverse().forEach((f, i) => { area(body(1 + i * .14, .98 - i * .06), f.rgb, f.id === 'K' && !glass ? .5 : .82); }); area(body(.46, .42), F.length ? [255, 252, 240] : [206, 226, 250], .6);
    Ink.line(g, w, h, g => { Ink.pen(g, body(1.03, .97), { w: 1.5, seed: 3, wob: .2, tip: [.4, .2] }); Ink.pen(g, body(.46, .42), { w: 1, seed: 5, wob: .2 }); Ink.pen(g, Glass.path().M(cx - 24, by + 1).L(cx + 24, by + 1), { w: 2, seed: 7 }); [-20, 20].forEach((d, i) => Ink.pen(g, Glass.path().M(cx + d, by + 1).L(cx + d, h), { w: 1.6, seed: 8 + i })); Ink.pen(g, Glass.path().M(w - 6, by - hh * .34).L(cx + 13, by - hh * .4), { w: 1.6, seed: 11 }); Ink.pen(g, Glass.path().E(cx + 8, by - hh * .4, 5, 4, 0, 6.28), { w: 1.4, seed: 12 }); });
    if (glass) { const x = cx - 74, y = 10, q = Glass.path().M(x, y + 5).L(x + 148, y).L(x + 146, by - 20).L(x + 3, by - 15).L(x, y + 5); area(q, [44, 72, 190], .3); Ink.line(g, w, h, g => Ink.pen(g, q, { w: 1.8, seed: 14 })); }
  }
  function flame(id) {
    let glass = false, r2 = 0, live = true; const first = step(['fire', id]); if (!first) return; rack();
    const s = App.sheet({ title: '焰色', cls: 'sl-fire', onclose() { live = false; cancelAnimationFrame(r2); here.stopFire = null; }, body: `<canvas class="fl"></canvas><p class="saw" aria-live="polite"></p><button class="box-b" type="button" data-glass aria-pressed="false">隔着钴玻璃看</button><table>${L.FLAME.map(f => `<tr><td>${App.f(f.f)}</td><td><i style="background:rgb(${f.rgb})"></i>${f.cn}</td><td>${f.say}</td></tr>`).join('')}</table>` }), cv = $('.fl', s.body); here.stopFire = () => s.close();
    const say = () => { const e = tubeOf(id).log.slice(-1)[0]; $('.saw', s.body).textContent = `${id} 号管：${e.s}`; return e.fire; }; let ids = say(); const dr = t => flameDraw(cv, 300, 250, ids, glass, t / 1000), lp = t => { if (!live) return; dr(t); r2 = requestAnimationFrame(lp); }; if (Ink.still) dr(800); else r2 = requestAnimationFrame(lp);
    let didG = false; $('[data-glass]', s.body).onclick = e => { glass = !glass; e.currentTarget.setAttribute('aria-pressed', glass); e.currentTarget.textContent = glass ? '拿开钴玻璃' : '隔着钴玻璃看'; if (glass && !didG) { step(['fire', id, 1]); didG = true; rack(); } const v = tubeOf(id).v; ids = L.flameOf(v, glass).map(f => f.id); const lg = tubeOf(id).log.filter(x => x.op[0] === 'fire'), m = lg.filter(x => !!x.op[2] === glass).slice(-1)[0]; if (m) $('.saw', s.body).textContent = `${id} 号管：${m.s}`; if (Ink.still) dr(800); };
  }

  /* ---------- 记录纸 ---------- */
  const RING = '<svg class="ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M58 5C30 1 5 12 4 31c-1 18 22 25 48 24 27-1 45-10 44-27C95 11 74 3 46 7"/></svg>', SLASH = '<svg class="ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M7 34C30 31 45 34 63 31C74 30 84 31 93 29"/></svg>', CROSS = '<svg class="ring" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path d="M34 16C45 27 56 36 67 45M66 15C55 27 45 36 33 46"/></svg>';
  const WORD = { y: '有', n: '没有', u: '说不准' };
  function marks() {
    const { P, run } = here, m = run.marks, box = $('.marks', here.el); let left;
    if (isB()) {
      box.innerHTML = `<table class="grid"><tr><th></th>${P.names.map(n => `<th>${esc(C.reag(n).nm.replace(/^稀/, ''))}</th>`).join('')}</tr>${P.jars.map(j => `<tr><th>${j.k}</th>${P.names.map(n => { const v = m[j.k] === n ? 'y' : m[j.k + ':' + n] ? 'n' : ''; return `<td><button type="button" data-cell="${j.k}:${n}" aria-label="${j.k} 瓶${v === 'y' ? '是' : v === 'n' ? '不是' : '是不是'}${esc(C.reag(n).nm)}">${v === 'y' ? RING : v === 'n' ? CROSS : ''}</button></td>`; }).join('')}</tr>`).join('')}</table>`; left = P.jars.filter(j => !m[j.k]).length;
    } else { box.innerHTML = P.cand.map(x => { const v = m[x] || ''; return `<div class="ion ${v}"><button type="button" class="one" data-ion="${x}" aria-label="${nm(x)}，${WORD[v] || '没标'}">${idF(x)}${v === 'y' ? RING : v === 'n' ? SLASH : v === 'u' ? '<em>?</em>' : ''}</button><span class="three" role="radiogroup" aria-label="${nm(x)}">${Object.keys(WORD).map(k => `<button type="button" role="radio" aria-checked="${v === k}" data-set="${x}:${k}">${WORD[k]}</button>`).join('')}</span></div>`; }).join(''); left = P.cand.filter(x => !m[x]).length; }
    $('.say', here.el).hidden = Object.keys(m).length > 1; $('.left', here.el).textContent = left ? isB() ? `还有 ${left} 瓶没认` : `还有 ${left} 种没标` : '都标了'; here.left = left;
  }
  function cell(k) { const [j, n] = k.split(':'), m = here.run.marks; if (m[j] === n) { delete m[j]; m[k] = 1; } else if (m[k]) delete m[k]; else { here.P.jars.forEach(q => { if (m[q.k] === n) delete m[q.k]; }); m[j] = n; } keep(); marks(); const b = $(`[data-cell="${k}"]`, here.el); if (b) b.focus({ preventScroll: true }); }
  function set(x, v) { const m = here.run.marks; if (v == null) v = { '': 'y', y: 'n', n: 'u', u: '' }[m[x] || '']; else if (m[x] === v) v = ''; if (v) m[x] = v; else delete m[x]; keep(); const f = document.activeElement, q = f && here.el.contains(f) ? f.dataset.set ? `[data-set="${f.dataset.set}"]` : `[data-ion="${x}"]` : ''; marks(); const b = q && $(q, here.el); if (b) b.focus({ preventScroll: true }); }

  /* ---------- 交报告 ---------- */
  function send() {
    if (here.busy) return; if (!here.left) return grade(); const n = here.left, un = isB() ? '瓶' : '种', s = App.sheet({ title: `还有 ${n} ${un}没标`, body: `<p>没标的按没答出来算。${here.run.ops.length ? '' : '试管也还没动过，这样交上去什么证据都没有。'}</p><div class="row"><button class="stamp" type="button" data-y>就这样交</button><button class="box-b" type="button" data-n>回去再看</button></div>` }); $('[data-y]', s.body).onclick = () => { s.close(); grade(); }; $('[data-n]', s.body).onclick = () => s.close();
  }
  async function grade() {
    if (here.busy || here.run.rep) return; here.busy = true; const my = tok, me = here, { P, run } = me; cancelAnimationFrame(raf); an = null; const el = me.el; el.innerHTML = '<div class="checking"><p class="wait">正在对报告</p><progress max="1" value="0" aria-label="进度"></progress><p class="dim mid">把所有可能的样品照你的步骤重做一遍，现象对不上的划掉。</p></div>'; $$('.top .r .ib', root).forEach(b => { b.hidden = true; }); scrollTo(0, 0);
    try {
      const J = await drive(L.judge(C, P, run.ops, run.marks), my, v => { const p = $('progress', el); if (p) p.value = v; }), eq = {}, need = J.rows.filter(r => r.dec && r.dec.i >= 0).map(r => r.dec.i).filter((x, i, a) => a.indexOf(x) === i);
      await drive((function* () { for (const i of need) { try { eq[i] = L.eqsOf(C, P, run.ops, i).map(eqn); } catch (e) { eq[i] = []; } yield 1; } })(), my, () => { });
      J.rows.forEach(r => { if (!r.dec) return; const e = eq[r.dec.i] || [], { rest, over, foe, full } = r.dec, w = isB() ? '' : nm(r.x).replace(/[⁰¹²³⁴-⁹⁺⁻]+$/, '').replace('Hg₂', 'Hg'), re = r.x === 'S' ? /S²⁻|H₂S|HS⁻/ : null; r.dec.eq = isB() ? r.dec.rule ? [] : e : rest || over || foe || full ? [] : e.filter(t => re ? re.test(t) : t.includes(w)); }); run.rep = { n: J.n, of: J.of, sure: J.sure, left: J.left, rows: J.rows, ops: run.ops.length };
      const d = db(), v = isO(d.lv[run.lv]) ? d.lv[run.lv] : {}; d.lv[run.lv] = { n: (+v.n || 0) + 1, ok: (+v.ok || 0) + (J.n === J.of ? 1 : 0), best: Math.max(+v.best || 0, J.n / J.of), last: today() }; if (me.key === 'daily') d.day[run.seed.slice(4)] = { ok: J.n, of: J.of, n: run.ops.length }; d.runs[me.key] = { lv: run.lv, seed: run.seed, ops: run.ops, marks: run.marks, rep: run.rep }; LS.set(KEY, d); report(my);
    } catch (e) { if (my !== tok) return; me.busy = false; run.rep = null; $$('.top .r .ib', root).forEach(b => { b.hidden = false; }); bench(el); App.toast('报告没有对完，再交一次'); }
  }
  const eqn = q => { const f = (x, r) => { const [k, id] = x, z = C.byId[id], a = r && z ? z.gas ? '↑' : C.kind(id) === 's' ? '↓' : '' : ''; return (k > 1 ? k + ' ' : '') + L.plain(id === 'H2O' ? 'H_2O' : z ? z.f : id) + a; }; return q.l.map(x => f(x)).join(' + ') + ' = ' + q.r.map(x => f(x, 1)).join(' + '); };
  const rnm = id => { const r = C && id && C.reag(id); return r ? r.nm : ''; };
  const DREGS_ = (a, b) => L.DREGS.some(p => p.includes(a) && p.includes(b));
  function why(r) {
    const b = isB(), X = b ? r.x + ' 瓶' : nm(r.x), d = r.dec, at = d && d.i >= 0 ? `${d.id} 号管${d.t ? '，' + d.t : ''}${d.s ? '，' + d.s : ''}。` : '', alt = d && d.foe ? DREGS_(r.x, d.foe) ? `样品是清亮的，${nm(d.foe)} 定下来以后，就不会再有 ${X}。` : `${nm(d.foe)} 到这一步定下来了。${X} 和它放在一起会互相反应，或者分不开，出题时不会同时给。` : d && d.full ? `到这一步 ${L.names(d.full)} 都定下来了，样品最多 ${d.full.length} 种，${X} 就没有位置了。` : d && d.rest ? `到这一步别的离子都排除了，样品至少有 ${d.rest} 种，剩下的只能是 ${X}。` : d && d.over ? `这一步以后，剩下的可能都已经凑满 ${d.over} 种，里面没有 ${X}。` : d && d.alt && !b ? `${r.truth ? '要是没有' : '要是有'} ${X}，这里会是“${d.alt}”。` : '', wit = r.wit ? b ? `照你做过的这几对，${r.wit.map(w => `${w.k} 是${rnm(w.id)}`).join('、')}也说得通。` : r.wit.length ? `一份只含 ${L.names(r.wit)} 的样品，照你的步骤做，现象一模一样。` : '' : '';
    if (r.ok && d && d.rule) return [`别的瓶子都认出来以后，剩下的只能是它。最后一条线索是 ${at}`]; if (r.ok && d) return [`定它的是 ${at}`, alt]; if (r.ok) return ['标对了，证据还不够。' + wit, r.trap];
    if (d) return [`${r.said == null || r.said === '' ? '其实已经能定了' : '照现象能定下来'}：${at}`, alt, r.said != null && r.said !== '' && !/^没有(做过|查过)/.test(r.trap) ? r.trap : '']; return [r.trap || '你做过的试验定不下它。', wit];
  }
  function report(my) {
    here.view = 'report'; here.busy = false; const { run, l, key } = here, R = run.rep, el = $('.play', root) || root.lastElementChild; el.className = 'rep'; $$('.top .r .ib', root).forEach(b => { b.hidden = !b.dataset.peek; });
    const b = isB(), all = R.n === R.of, head = all ? R.sure === R.of ? '全对，每一项都有证据' : `全对，有 ${R.of - R.sure} 项是猜中的` : `${R.of} 项里对了 ${R.n} 项`, is = b ? here.P.jars.map(j => `${j.k} ${rnm(j.id)}`).join('，') : here.P.truth.map(idF).join('、');
    const said = r => b ? r.said ? r.ok ? '' : `你写的是${esc(rnm(r.said))}` : '你没有写' : r.ok ? '' : r.said == null ? '你没有定下来' : `你标的是${r.said ? '有' : '没有'}`, rows = R.rows.slice().sort((a, c) => (a.ok ? 1 : 0) - (c.ok ? 1 : 0) || (a.ok && a.dec ? 1 : 0) - (c.ok && c.dec ? 1 : 0));
    const lump = r => !b && r.ok && !r.truth && r.dec && r.dec.i >= 0 && r.dec.alt, step1 = r => r.dec.i + '/' + r.dec.id, done = {}, li = (ok, h, ps) => `<li class="${ok ? 'ok' : 'no'}"><span class="mk" role="img" aria-label="${ok ? '对' : '错'}"><canvas data-icon="${ok ? 'check' : 'cross'}"></canvas></span><div><h3>${h}</h3>${ps}</div></li>`;
    const row = r => {
      if (lump(r)) { const k = step1(r), g = rows.filter(q => lump(q) && step1(q) === k); if (g.length > 1) { if (done[k]) return ''; done[k] = 1; const by = {}; g.forEach(q => { (by[q.dec.alt] = by[q.dec.alt] || []).push(q.x); }); return li(1, `没有 ${g.map(q => idF(q.x)).join('、')}`, `<p>排除它们的是 ${esc(why(r)[0].replace(/^定它的是 /, ''))}</p><p>${Object.keys(by).map(a => `要是有 ${esc(L.names(by[a]))}，这里会是“${esc(a)}”。`).join('<br>')}</p>`); } }
      return li(r.ok, `${b ? `${r.x} 是${esc(rnm(r.truth))}` : `${r.truth ? '有' : '没有'} ${idF(r.x)}`}<span class="red">${said(r)}</span>`, why(r).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('') + (r.dec && r.dec.eq && r.dec.eq.length && (b || r.truth) ? `<p class="eq">${r.dec.eq.map(esc).join('<br>')}</p>` : ''));
    };
    el.innerHTML = `<section class="sum"><h2 class="big">${head}</h2><p>样品${b ? '' : '里有'}${b ? '是：' : ' '}${is}。</p><div class="row"><button class="stamp" type="button" data-again>${key === 'daily' ? '去练别的关' : '再来一份'}</button><button class="txt" type="button" data-bench>回台面看</button></div></section>
      <div class="two"><section class="rows"><h2>逐项对</h2><ul>${rows.map(row).join('')}</ul></section>
      <section class="std"><h2>书上的做法</h2><div class="show"><p class="wait">正在照书做一遍……</p></div><p class="chips">${App.chips([l.n])}</p></section></div>`;
    Ink.icons(el); here.el = el; scrollTo(0, 0); const memo = []; work(() => L.book(C, here.P, memo), my).then(B => { if (my !== tok || here.view !== 'report') return; here.B = B; here.at = 0; std(); }, () => { const s = $('.show', el); if (s) s.innerHTML = '<p>这份样品的标准做法没有算出来。上面逐项对的结果不受影响。</p>'; });
  }
  function std() {
    const B = here.B, s = $('.show', here.el); if (!B || !s) return; const N = B.steps.map((x, i) => i).filter(i => B.ops[i][0] !== 'toss'); here.N = N; here.at = Math.min(here.at, N.length - 1); const i = N[here.at], S = B.steps[i].S, op = B.ops[i], id = op[0] === 'new' || op[0] === 'spin' || op[0] === 'half' ? null : op[1];
    const act = S.tubes.filter(t => t.log.some(x => x.i === i)), t = id ? S.tubes.find(q => q.id === id) : act[0], e = t && t.log.find(x => x.i === i);
    if (!$('.steps', s)) s.innerHTML = '<div class="steps"></div><div class="txts" aria-live="polite"></div><div class="nav"><button class="box-b" type="button" data-std="-1">上一步</button><input type="range" min="0" aria-label="第几步"><button class="box-b" type="button" data-std="1">下一步</button></div>';
    const big = wide(), w = big ? 104 : 84, h = big ? 190 : 150, box = $('.steps', s), T = S.tubes.slice(-Math.max(3, Math.floor(box.clientWidth / w))); box.innerHTML = T.map(q => `<div class="${act.includes(q) ? 'on' : ''}"><canvas></canvas><strong>${q.id} 号</strong></div>`).join(''); $$('canvas', box).forEach((cv, k) => tubeOn(cv, w, h, vis(T[k]), { id: T[k].id, low: 1, first: k === 0, last: k === T.length - 1 }));
    $('.txts', s).innerHTML = `<p class="dim">第 ${here.at + 1} 步，共 ${N.length} 步</p><h3>${t ? t.id + ' 号管，' : ''}${esc(e ? e.t : '')}</h3>${B.steps[i].why ? `<p>${esc(B.steps[i].why)}。</p>` : ''}${e && e.s ? `<p>看到：${esc(e.s)}。</p>` : ''}${B.steps[i].so ? `<p class="so">${esc(B.steps[i].so)}</p>` : ''}`;
    const r = $('input', s); r.max = N.length - 1; r.value = here.at; $('[data-std="-1"]', s).disabled = here.at === 0; $('[data-std="1"]', s).disabled = here.at === N.length - 1;
  }
  async function backToBench() {   // 交过以后回台面：只能看，不能再改
    const my = ++tok, { run, P } = here; here.view = 'look'; const el = here.el; el.className = 'play look'; el.innerHTML = '<p class="wait">正在把台面摆回来……</p>'; here.hist = [L.fresh()]; scrollTo(0, 0);
    await drive((function* () { for (let i = 0; i < run.ops.length; i++) { here.hist.push(L.act(C, P, cur(), run.ops[i], i).S); yield 0; } })(), my, () => { }); here.sel = 0; const gone = L.diary(C, P, run.ops).filter(d => d.op[0] === 'toss').map(d => d.op[1] + ' 号');
    el.innerHTML = `<div class="row looknav"><button class="box-b" type="button" data-rep>回到报告</button><span class="dim">${gone.length ? `倒掉的 ${gone.join('、')}不在架上` : '点试管看全部记录'}</span></div><div class="rack"><div class="tubes"></div></div><p class="lognone"></p>`; if (!cur().tubes.length) { el.lastElementChild.textContent = '架子是空的，这一局没有留下试管。'; } else rack();
  }

  /* ---------- 点 ---------- */
  function tap(e) {
    flush();
    const q = s => e.target.closest(s); let b; if (!here) return; if ((b = q('[data-retry]'))) return play(here.key, ++tok, !!b.dataset.retry);
    if (here.view === 'report') { if ((b = q('[data-std]'))) { here.at += +b.dataset.std; return std(); } if (q('[data-bench]')) return backToBench(); if (q('[data-again]')) { if (here.key === 'daily') return App.go('sleuth'); const k = here.key; return play(k, ++tok, true).then(() => { if (here.run) keep(); }); } return; }
    if (here.view === 'look') { if (q('[data-rep]')) { const my = ++tok; return report(my); } if ((b = q('.tube'))) detail2(+b.dataset.t); return; }
    if (here.view !== 'play' || here.busy || !here.el) return;
    if ((b = q('[data-rg]'))) return pour(b.dataset.rg); if ((b = q('[data-jar]'))) return pourJar(+b.dataset.jar); if (q('[data-src]')) { if (isB()) { if (cur().tubes.length >= L.RACK) return tip('试管架满了，先倒掉几支'); here.sel = 0; rack(); return tip('换了一支空试管，点一瓶往里倒'); } return take(0); }
    if ((b = q('.tube'))) { const id = +b.dataset.t; if (id === here.sel) return detail(id); here.sel = id; return rack(); }
    if ((b = q('[data-op]'))) return doOp(b.dataset.op, b.dataset.p); if ((b = q('[data-dose]'))) { here.dose = b.dataset.dose; return dose(); } if ((b = q('[data-ion]'))) return set(b.dataset.ion); if ((b = q('[data-set]'))) return set(...b.dataset.set.split(':')); if ((b = q('[data-cell]'))) return cell(b.dataset.cell);
    if (q('[data-undo]')) return undo(); if (q('[data-send]')) return send(); if (q('[data-all]')) return all();
    if (q('[data-new]')) { if (!here.run.ops.length && !Object.keys(here.run.marks).length) return fresh1(); const s = App.sheet({ title: '换一份样品', body: '<p>这一份的试管和标记会清掉，不计成绩。</p><div class="row"><button class="stamp" type="button" data-y>换</button><button class="box-b" type="button" data-n>接着做这份</button></div>' }); $('[data-y]', s.body).onclick = () => { s.close(); fresh1(); }; $('[data-n]', s.body).onclick = () => s.close(); }
  }
  const fresh1 = () => { const k = here.key; play(k, ++tok, true).then(() => { if (here.run && here.key === k) keep(); }); };
  function detail2(id) { const t = tubeOf(id); if (t) App.sheet({ title: `${id} 号管`, body: `<ol class="sl-log">${t.log.map(x => `<li>${line(x)}</li>`).join('')}</ol>` }); }
  function redraw() {
    if (!here || !root.isConnected) return; if (here.view === 'home') return hero(); if (here.view === 'report') return here.B && std(); if (!here.hist || !here.el || here.busy) return; if (here.view === 'play') jars(); cancelAnimationFrame(raf); an = null; $$('.tube', here.el).forEach(e => { e._k = ''; }); if ($('.tubes', here.el)) rack();
  }
  function stop() { flush(); tok++; cancelAnimationFrame(raf); an = null; timers.forEach(clearTimeout); timers = []; if (here && here.stopFire) here.stopFire(); }
  function enter(arg) { stop(); const my = tok; if (!arg) return home(my); if (arg !== 'daily' && !L.lvOf(arg)) { here = null; root.replaceChildren(App.bar({ back: true, title: '盲样' }), Object.assign(document.createElement('div'), { innerHTML: '<p class="wait">没有这一关。</p><p class="mid"><a class="box-b" href="#sleuth">看有哪些关</a></p>' })); Ink.icons(root); return; } play(arg, my); }

  addEventListener('restore', () => { stop(); here = null; const h = /^#sleuth(?:-([\w-]+))?$/.exec(location.hash); if (h && root) enter(h[1]); });   // 备份恢复以后，内存里的这一局作废
  App.screen('sleuth', {
    mount(el) { root = el; el.addEventListener('click', tap); el.addEventListener('input', e => { if (here && here.view === 'report' && e.target.matches('.nav input')) { here.at = +e.target.value; std(); } }); },
    enter(arg) { enter(arg); }, leave() { stop(); }, ink() { redraw(); }
  });
})();
