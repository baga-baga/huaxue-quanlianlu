/* solve.js：解题机。前半是逻辑（node 里也能跑），后半是 #solve 这一屏。模板在 solve-a.js（第一到五章）和 solve-b.js（第六章以后）。

   Solve.add(模板)、list([章])、get(id)、find(词)、run(id, 值[, {units, sig, env}])
   模板 { id, ch, t, n:[站], say, in:[输入], run(v, env) → {ans, steps, check, warn}[, kw 搜索用的别名, ex 例题出处] }
   输入 { k, t, sym, u, v, type:'text'|'list', opt:[[值,名]], pick:[[名,值]] } 之外还可以写：
     v 写成字符串 '0.10' 就保留两位有效数字；us:[[单位, 换算成 u 的倍数, 加数]] 可以换单位，u1 是界面上一开始用第几个，v 就按那个单位写；
       add 时折成 u 单位的数放回 v，原来写的留在 v1。所以不给 units 时，run 收到的数一律当作 u 单位；
     选项写成 [值, 名, {键: 值}]，选中它时那几个输入框的例题数换成这里的（学生自己填过的不动）；
     on(v) 返回 false 时这一项藏起来，也不要求填；may:1 可以空着（值是 null）；big:1 多行；hint 输入框下面的一句说明；sm:1 填化学式就算摩尔质量
   env 除了 c592、phi，还有 n(...键) 这几个量该让结果留几位有效数字，x(键) 原样写出那个数的 TeX，q(键) 带单位，raw(键) 原文。 */
(function (root) {
  'use strict';
  const T = Object.create(null), order = [];
  const Solve = {
    add(t) { if (!T[t.id]) order.push(t.id); T[t.id] = t; (t.in || []).forEach(base); return t; },
    list: ch => order.map(id => T[id]).filter(t => ch == null || t.ch === ch).sort((a, b) => a.ch - b.ch),
    get: id => T[id] || null
  };

  /* ---------- 数：按十进制修约，四舍六入五成双 ---------- */
  const digits = x => { const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(x.toExponential(14)); return { neg: m[1] === '-', d: m[2] + (m[3] || ''), e: +m[4] }; };
  // 留 n 位：返回 [带符号的 n 位数字串, 指数]
  function cut(x, n) {
    if (x === 0) return { neg: false, d: '0'.repeat(Math.max(1, n)), e: 0 }; let { neg, d, e } = digits(x); if (n >= d.length) return { neg, d: d.padEnd(n, '0'), e };
    const keep = n > 0 ? d.slice(0, n) : '0', rest = n >= 0 ? d.slice(Math.max(0, n)) : '0', f = +rest[0], more = /[1-9]/.test(rest.slice(1)), up = f > 5 || f === 5 && (more || +keep[keep.length - 1] % 2 === 1);
    let k = keep.split('').map(Number); if (up) { let i = k.length - 1; while (i >= 0 && k[i] === 9) k[i--] = 0; if (i < 0) { k.unshift(1); if (n > 0) { k.pop(); e++; } else e++; } else k[i]++; }
    return { neg, d: k.join(''), e };
  }
  const sgn = neg => neg ? '-' : '';
  function fixed(x, dp) { if (!isFinite(x)) return '—'; if (x === 0) return (0).toFixed(Math.max(0, dp)); const e = digits(x).e, n = e + 1 + dp; if (n < 0) return (0).toFixed(Math.max(0, dp)); const c = cut(x, n); if (n === 0) { const one = c.d === '1'; return sgn(one && c.neg) + (one ? (dp > 0 ? '0.' + '0'.repeat(dp - 1) + '1' : '1' + '0'.repeat(-dp)) : (0).toFixed(Math.max(0, dp))); } return sgn(c.neg) + pad(lay(c.d, c.e), dp); }
  const pad = (s, dp) => { if (!(dp > 0)) return s; const i = s.indexOf('.'); return s + (i < 0 ? '.' : '') + '0'.repeat(Math.max(0, dp - (i < 0 ? 0 : s.length - i - 1))); }; // 进位以后小数位数不变
  function lay(d, e) { if (e >= 0) { const s = d.padEnd(e + 1, '0'); return s.slice(0, e + 1) + (s.length > e + 1 ? '.' + s.slice(e + 1) : ''); } return '0.' + '0'.repeat(-e - 1) + d; }
  const round = (x, n) => { if (!isFinite(x) || x === 0) return x; const c = cut(x, n); return +(sgn(c.neg) + c.d[0] + '.' + (c.d.slice(1) || '0') + 'e' + c.e); };
  // TeX 写法：太大太小、或者位数不够写满整数位的用科学记数法
  function N(x, n = 3) { if (!isFinite(x)) return '\\infty'; if (x === 0) return '0'; const c = cut(x, n); if (c.e >= -2 && c.e < 5 && c.e < n) return sgn(c.neg) + lay(c.d, c.e); return `${sgn(c.neg)}${c.d[0]}${n > 1 ? '.' + c.d.slice(1) : ''}\\times10^{${c.e}}`; }
  const par = s => /^-/.test(s) ? `(${s})` : s;

  /* ---------- 读人写的数：1.8e-5、1.8×10^-5、1.8×10⁻⁵、10^-5、5/2、5%、(0.1-0.02)*3 ---------- */
  const SUP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', '⁺': '+' };
  const norm = s => String(s).replace(/[０-９．＋－（）％／＊＾ｅＥ，　：；＝]/g, c => c === '　' ? ' ' : String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[−–—﹣]/g, '-').replace(/[⁰¹²³⁴-⁹⁻⁺]+/g, m => '^' + [...m].map(c => SUP[c]).join('')).replace(/[×✕✖xX·⋅]/g, '*').replace(/÷/g, '/').replace(/。/g, '.').replace(/\^\{([^}]*)\}/g, '^$1').replace(/\\times/g, '*').trim();
  const sfOf = t => { let s = t.replace(/^[-+]/, '').replace(/e.*$/i, ''); const pt = s.includes('.'); s = s.replace('.', '').replace(/^0+/, ''); return { sf: Math.max(1, s.length), pt: pt || /e/i.test(t) }; };
  // 去掉空格。“1.8 10^-5”是漏了乘号，补上；“12 000”是分节；别的两个数中间隔着空格，说不准是什么，返回空串当作认不出来
  const tidy = s => { s = s.replace(/^([-+]?\d{1,3})((?:\s\d{3})+)(?=$|\.)/, (m, a, b) => a + b.replace(/\s/g, '')).replace(/([\d.])\s+10\s*(?=\^\s*[-+]?\d|[-+]\d)/g, '$1*10'); return /[\d.)]\s+[\d.(]/.test(s) ? '' : s.replace(/\s+/g, ''); };
  function num(str) {
    if (typeof str === 'number') { if (!isFinite(str)) return null; const c = sfOf(String(str)); return { v: str, sf: c.sf, pt: c.pt, raw: String(str), tex: /e/.test(String(str)) || str && Math.abs(str) < .001 ? N(str, c.sf) : String(str) }; }
    let s = tidy(norm(str).replace(/(\d)\s*,\s*(?=\d{3}(\D|$))/g, '$1')); if (!s) return null;
    s = s.replace(/^\*?10\^?([-+]?\d+)$/, (m, e) => /\^/.test(m) || /^10[-+]/.test(m) ? '1e' + e : m).replace(/\*10\^?([-+]\d+)/g, 'e$1').replace(/\*10\^(\d+)/g, 'e$1').replace(/([^\d.]|^)10\^([-+]?\d+)/g, '$11e$2');
    let m = /^([-+]?(?:\d+\.?\d*|\.\d+))(?:e([-+]?\d+))?$/i.exec(s);
    if (m) { const v = +(m[1] + 'e' + (m[2] || 0)); if (!isFinite(v)) return null; const c = sfOf(m[1]), base = m[1].replace(/^\+/, '').replace(/^(-?)\./, '$10.').replace(/\.$/, ''); return { v, sf: c.sf, pt: c.pt || m[2] != null, raw: base + (m[2] ? 'e' + +m[2] : ''), tex: m[2] != null && +m[2] ? (+base === 1 && !/\./.test(base) ? '' : base + '\\times') + `10^{${+m[2]}}` : v && Math.abs(v) < .001 ? N(v, c.sf) : base }; }
    m = /^([-+]?(?:\d+\.?\d*|\.\d+))%$/.exec(s); if (m) { const c = sfOf(m[1]); return { v: +m[1] / 100, sf: c.sf, pt: true, raw: m[1] + '%', tex: N(+m[1] / 100, c.sf), pct: 1 }; }
    const f = /^([-+]?)(\d+)\/(\d+)$/.exec(s); if (f && +f[3]) return { v: +(f[1] + f[2]) / f[3], sf: 9, pt: true, raw: s, tex: `${f[1] === '-' ? '-' : ''}\\tfrac{${f[2]}}{${f[3]}}`, exact: 1 };
    const e = expr(s); return e && isFinite(e.v) ? { v: e.v, sf: Math.min(6, e.sf), pt: true, raw: s, tex: N(e.v, Math.min(6, Math.max(3, e.sf))) } : null;
  }
  /* 四则运算，顺便按有效数字的规则记位数：加减看小数位，乘除看位数。算式错了返回 null */
  function expr(src, log) {
    const s = tidy(norm(src)).replace(/\*10\^\(?([-+]?\d+)\)?/g, 'e$1'); let i = 0; if (!s || /[^\d.e+\-*/^()]/i.test(s)) return null; let bad = false;
    const mk = (v, sf, dp, ex) => ({ v, sf, dp, ex }), lead = x => x ? digits(x).e : 0;
    const atom = () => { if (s[i] === '(') { i++; const r = sum(); if (s[i++] !== ')') bad = true; return r; } if (s[i] === '-') { i++; const r = pow(); return mk(-r.v, r.sf, r.dp, r.ex); } if (s[i] === '+') i++; const m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(s.slice(i)); if (!m) { bad = true; return mk(NaN, 0, 0); } i += m[0].length; const v = +m[0], c = sfOf(m[1]), ex = !m[1].includes('.') && !m[2]; return mk(v, ex ? 99 : c.sf, ex ? 99 : (m[1].split('.')[1] || '').length - +(m[2] || 'e0').slice(1), ex); };
    const pow = () => { const a = atom(); if (s[i] === '^') { i++; const b = atom(); return mk(Math.pow(a.v, b.v), a.sf, a.sf - 1 - lead(Math.pow(a.v, b.v)), a.ex); } return a; };
    const prod = () => { let a = pow(); while (!bad && (s[i] === '*' || s[i] === '/')) { const o = s[i++], b = pow(), v = o === '*' ? a.v * b.v : a.v / b.v, sf = Math.min(a.sf, b.sf); a = mk(v, sf, sf > 90 ? 99 : sf - 1 - lead(v), sf > 90); if (log) log.push(['m', v, sf]); } return a; };
    const sum = () => { let a = prod(); while (!bad && (s[i] === '+' || s[i] === '-')) { const o = s[i++], b = prod(), v = o === '+' ? a.v + b.v : a.v - b.v, dp = Math.min(a.dp, b.dp); a = mk(v, dp > 90 ? 99 : Math.max(1, dp + 1 + lead(v)), dp, dp > 90); if (log) log.push(['a', v, dp]); } return a; };
    const r = sum(); return bad || i < s.length ? null : r;
  }
  function base(x) { const c = x.us && x.u1 && x.us[x.u1], p = c && x.v1 == null && num(x.v); if (!p) return; const y = p.v * c[1] + (c[2] || 0); x.v1 = String(x.v); x.v = fixed(y, c[2] ? Math.max(2, (p.raw.split('.')[1] || '').length) : Math.max(0, p.sf - 1 - (y ? digits(y).e : 0))); }
  const list = s => Array.isArray(s) ? s.map(num) : norm(s).replace(/\s*\*\s*/g, '*').split(/[\s,;、|\n]+/).filter(Boolean).map(num);

  /* ---------- 化学式和方程式 ---------- */
  const AW = {}; ('H 1.008 He 4.0026 Li 6.94 Be 9.0122 B 10.81 C 12.011 N 14.007 O 15.999 F 18.998 Ne 20.180 Na 22.990 Mg 24.305 Al 26.982 Si 28.085 P 30.974 S 32.06 Cl 35.45 Ar 39.95 K 39.098 Ca 40.078 Sc 44.956 Ti 47.867 V 50.942 Cr 51.996 Mn 54.938 Fe 55.845 Co 58.933 Ni 58.693 Cu 63.546 Zn 65.38 Ga 69.723 Ge 72.630 As 74.922 Se 78.971 Br 79.904 Kr 83.798 Rb 85.468 Sr 87.62 Y 88.906 Zr 91.224 Nb 92.906 Mo 95.95 Ag 107.87 Cd 112.41 In 114.82 Sn 118.71 Sb 121.76 Te 127.60 I 126.90 Xe 131.29 Cs 132.91 Ba 137.33 La 138.91 Ce 140.12 W 183.84 Pt 195.08 Au 196.97 Hg 200.59 Tl 204.38 Pb 207.2 Bi 208.98 Th 232.04 U 238.03 Pd 106.42 Ru 101.07 Rh 102.91 Os 190.23 Ir 192.22').split(' ').forEach((x, i, a) => { if (i % 2 === 0) AW[x] = +a[i + 1]; });
  // Ac 当醋酸根用；A、D、L、M、X 是题里的代号，能写进方程式，没有质量
  AW.Ac = 59.045; const FAKE = ['A', 'D', 'L', 'M', 'X']; FAKE.forEach(k => { AW[k] = NaN; });
  const SUBN = { '₀': 0, '₁': 1, '₂': 2, '₃': 3, '₄': 4, '₅': 5, '₆': 6, '₇': 7, '₈': 8, '₉': 9, '₊': '+', '₋': '-' };
  // 'SO4^2-'、'Fe3+'、'CuSO4·5H2O' → {a:{元素:个数}, z, tex}；读不出来返回 null
  function formula(src) {
    let s = String(src).trim().replace(/[₀-₉]/g, c => SUBN[c]).replace(/[（［【\[]/g, '(').replace(/[）］】\]]/g, ')').replace(/[·•．*]/g, '.').replace(/[−–]/g, '-').replace(/[⁰¹²³⁴-⁹⁻⁺]+/g, m => '^' + [...m].map(c => SUP[c]).join('')).replace(/_\{?(\d+)\}?/g, '$1').replace(/\^\{([^}]*)\}/g, '^$1').replace(/\s+/g, ''); if (!s) return null;
    if (/^e\^?-?$/.test(s)) return { a: {}, z: -1, tex: 'e^-', s: 'e-' };
    let z = 0; const c = /\^(\d*)([+-])$|\^([+-])(\d*)$/.exec(s) || /([A-Za-z)])(\d*)([+-])$/.exec(s);
    if (c) { if (s[c.index] === '^') { z = (c[2] || c[3]) === '-' ? -1 : 1; z *= +(c[1] || c[4] || 1) || 1; s = s.slice(0, c.index); } else { let k = c[2]; z = c[3] === '-' ? -1 : 1; const single = /^[A-Z][a-z]?$/.test(s.slice(0, c.index + 1)); if (single) { z *= +(k || 1); k = ''; } else if (k.length > 1) { z *= +k.slice(-1); k = k.slice(0, -1); } s = s.slice(0, c.index + 1) + k; } }
    const a = {}; let ok = true;
    s.split('.').forEach((part, q) => { let i = 0, mul = 1; if (q) { const m = /^\d+/.exec(part); if (m) { mul = +m[0]; i = m[0].length; } }
      const grp = k => { let r = {}; while (i < part.length) { if (part[i] === '(') { i++; const g = grp(1); if (part[i++] !== ')') { ok = false; return r; } const m = /^\d+/.exec(part.slice(i)); const n = m ? +m[0] : 1; if (m) i += m[0].length; for (const e in g) r[e] = (r[e] || 0) + g[e] * n; continue; } if (part[i] === ')') { if (k) return r; ok = false; return r; } const m = /^([A-Z][a-z]?)(\d*)/.exec(part.slice(i)); if (!m) { ok = false; return r; } let el = m[1], cn = m[2]; if (!(el in AW) && el.length > 1 && el[0] in AW) { el = el[0]; cn = ''; i++; } else i += m[0].length; if (!(el in AW)) { ok = false; return r; } r[el] = (r[el] || 0) + (cn ? +cn : 1); } return r; };
      const g = grp(0); for (const e in g) a[e] = (a[e] || 0) + g[e] * mul; });
    if (!ok || !Object.keys(a).length) return null;
    return { a, z, s: s.replace(/\./g, '·') + (z ? '^' + (Math.abs(z) > 1 ? Math.abs(z) : '') + (z > 0 ? '+' : '-') : ''), tex: ftex(s) + (z ? `^{${Math.abs(z) > 1 ? Math.abs(z) : ''}${z > 0 ? '+' : '-'}}` : '') };
  }
  const ftex = s => s.replace(/\./g, '\\cdot ').replace(/([A-Za-z)])(\d+)/g, (_, a, b) => b.length > 1 ? `${a}_{${b}}` : `${a}_${b}`);
  const mass = src => { const f = formula(src); if (!f) return null; let m = 0; for (const e in f.a) m += AW[e] * f.a[e]; return isFinite(m) ? Math.round(m * 100 + 1e-6) / 100 : null; };
  // 'N2(g) + 3H2(g) = 2NH3(g)' → [{f 化学式, st 状态, nu 带符号的系数, tex, key}]。物质之间的加号两边要有空格，或者前面是状态括号
  function equation(src) {
    let s = String(src).replace(/<=>|⇌|⇄|→|⟶|⇒|->|-->|＝|→|=>/g, '=').replace(/（/g, '(').replace(/）/g, ')').replace(/＋/g, '+').replace(/\\[a-z]+/g, ' ').replace(/[↑↓]/g, '').trim(); const sides = s.split('='); if (sides.length !== 2 || !sides[0].trim() || !sides[1].trim()) throw new Error('方程式要写成“N2(g) + 3H2(g) = 2NH3(g)”，中间一个等号');
    const out = []; sides.forEach((side, k) => (/\s\+\s/.test(side) ? side.split(/\s+\+\s+/) : side.replace(/\)\s*\+/g, ') + ').split(/\s+\+\s*|\+\s+|([a-z0-9)])\+(?=[A-Z\d(])/).reduce((a, y, i) => { if (i % 2) a[a.length - 1] += y || ''; else a.push(y); return a; }, [])).forEach(q => {
      q = q.trim(); if (!q) return; const m = /^(\d+\/\d+|\d+\.\d+|\d+)?\s*(.+?)\s*(?:\((g|l|s|aq|cr|石墨|金刚石)\s*(?:,\s*石墨)?\)|，?\s*(石墨))?$/.exec(q), c = m[1] ? (/\//.test(m[1]) ? m[1].split('/').reduce((a, b) => a / b) : +m[1]) : 1, f = formula(m[2]); if (!f) throw new Error(`“${q}”认不出来，化学式要区分大小写，状态写成 (g) (l) (s) (aq)`); const st = m[3] || m[4] || '';
      out.push({ f, st, c, nu: k ? c : -c, tex: `\\ch{${f.tex}${st ? `(${/[一-龥]/.test(st) ? `\\text{${st}}` : st})` : ''}}`, ct: ctex(m[1] || ''), key: f.s + (st ? `(${st === '石墨' || st === 'cr' ? 's' : st})` : ''), name: f.s + (st ? `(${st})` : '') });
    }));
    const el = {}; let z = 0; out.forEach(x => { z += x.nu * x.f.z; for (const e in x.f.a) el[e] = (el[e] || 0) + x.nu * x.f.a[e]; }); const off = Object.keys(el).filter(e => Math.abs(el[e]) > 1e-9); out.bad = out.some(x => FAKE.some(k => x.f.a[k])) ? '' : off.length ? `方程式没有配平，${off.join('、')} 两边不等` : Math.abs(z) > 1e-9 ? '方程式两边电荷不等' : '';
    const side = p => out.filter(x => p ? x.nu > 0 : x.nu < 0).map(x => x.ct + x.tex).join('+'); out.tex = r => `${side(0)}${r || '='}${side(1)}`; out.L = out.filter(x => x.nu < 0); out.R = out.filter(x => x.nu > 0); return out;
  }
  const ctex = c => /\//.test(c) ? `\\tfrac{${c.split('/')[0]}}{${c.split('/')[1]}}` : c && +c !== 1 ? c : '';
  const chem = s => { const m = /^(.*?)\((g|l|s|aq)\)$/.exec(String(s).trim()), f = formula(m ? m[1] : s); return f ? `\\ch{${f.tex}${m ? `(${m[2]})` : ''}}` : `\\text{${String(s).replace(/[\\{}$^_%&#]/g, '')}}`; };

  /* ---------- 单位 ---------- */
  const unit = u => !u ? '' : u === '°' ? '{}^\\circ' : u === '℃' ? '\\,{}^\\circ\\mathrm{C}' : u === '%' ? '\\%' : `\\unit{${u.replace(/·/g, '\\cdot ')}}`;
  const uplain = u => u ? plain('$' + unit(u) + '$').trim() : '';

  /* ---------- TeX → 能粘到别处的纯文字 ---------- */
  const UP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ', '⊖': '⊖', "'": '′', '′': '′', '*': '*' }, DN = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
  const SYM = { times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', ge: '≥', geq: '≥', geqslant: '≥', le: '≤', leq: '≤', leqslant: '≤', ne: '≠', neq: '≠', approx: '≈', sim: '~', ll: '≪', gg: '≫', to: ' → ', rightarrow: ' → ', longrightarrow: ' → ', rightleftharpoons: ' ⇌ ', Rightarrow: ' ⇒ ', Longrightarrow: ' ⇒ ', infty: '∞', sum: 'Σ', prod: 'Π', alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', lambda: 'λ', mu: 'μ', nu: 'ν', Pi: 'Π', pi: 'π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', varphi: 'φ', phi: 'φ', Omega: 'Ω', theta: 'θ', chi: 'χ', eta: 'η', xi: 'ξ', kappa: 'κ', omega: 'ω', psi: 'ψ', zeta: 'ζ', ominus: '⊖', circ: '°', ln: 'ln', lg: 'lg', log: 'log', exp: 'exp', max: 'max', min: 'min', cos: 'cos', sin: 'sin', prime: '′', downarrow: '↓', uparrow: '↑', therefore: '∴', because: '∵', cdots: '…', ldots: '…', dots: '…', quad: '  ', qquad: '   ', ',': '', ';': ' ', ':': ' ', '!': '', ' ': ' ', '%': '%', '{': '{', '}': '}', '|': '‖', '#': '#', '&': '&', '_': '_', '$': '$', st: '⊖', d: 'd', e: 'e', rH: 'ΔrHm', rHs: 'ΔrHm⊖', rS: 'ΔrSm', rSs: 'ΔrSm⊖', rG: 'ΔrGm', rGs: 'ΔrGm⊖', fHs: 'ΔfHm⊖', fGs: 'ΔfGm⊖', cHs: 'ΔcHm⊖', Sms: 'Sm⊖', Ks: 'K⊖', ps: 'p⊖', cs: 'c⊖', Ea: 'Ea', nuB: 'νB', lbrace: '{', rbrace: '}', langle: '⟨', rangle: '⟩', vert: '|', mid: '|', square: '□', bullet: '·', star: '*', ast: '*', equiv: '≡', propto: '∝', longleftrightarrow: ' ⇌ ', hbar: 'ℏ', in: '∈', cup: '∪', checkmark: '√' };
  const wide = s => [...s.replace(/[\u0300-\u036f]/g, '')].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? 2 : 1), 0);
  function t2p(tex) {
    let i = 0; const phi = !(root.App && root.App.set && !root.App.set.phi);
    const arg = c => { while (tex[i] === ' ') i++; if (tex[i] === '{') { i++; const s = seq('}', c); i++; return s; } if (tex[i] === '\\') return one(c); return tex[i++] || ''; };
    const wrap = s => /^[-√]?[\w.\u00b7¹²³⁰-⁹₀-₉⁺⁻⊖α-ωΑ-Ω′%\u0304]*$/.test(s) && !/·/.test(s) || /^[\wα-ωΔ⊖₀-₉]*(\((?:[^()]|\([^()]*\))*\)|\[[^\[\]]*\])$/.test(s) && !/^[^([]*[=]/.test(s) ? s : `(${s})`;
    function one(c) {
      i++; let m = /^[A-Za-z]+/.exec(tex.slice(i)); const n = m ? m[0] : tex[i]; i += n.length; if (m) while (tex[i] === ' ') i++;
      if (n === '\\') return '\n'; if (/^[dt]?frac$/.test(n)) { const pre = /\\(?:ln|lg|cos|sin|log(?:_\w|_\{\w+\})?)\s*$/.test(tex.slice(0, i - n.length - 1)), a = arg(c), j = i, b = arg(c), one = /^\{?\s*(?:\\Delta\s*)?(?:\\bar\s*(?:\w|\{\w\})|\\[A-Za-z]+|[A-Za-z]|[\d.]+)(?:\s*[_^](?:\{(?:[^{}]|\{[^{}]*\})*\}|\\\w+|.))*'*\s*\}?$/.test(tex.slice(j, i)), B = wrap(b), s = `${wrap(a)}/${one || /^\(.*\)$/.test(B) || /\(|^\[[^\]]*\]$/.test(B) && !/^\d/.test(B) ? B : `(${B})`}`, nx = tex.slice(i).replace(/^(?:\s|\\,)+/, ''); return /^(?:[A-Za-z0-9\[(]|\\(?!times|cdot|unit|right|big|[lg]eq?(?![a-z])|ne|approx|quad|pm|end|to|sim|text|qquad|[,;:!\\])[A-Za-z])/.test(nx) || pre ? `(${s})` : s; }
      if (n === 'sqrt') { let k = ''; if (tex[i] === '[') { const j = tex.indexOf(']', i); k = tex.slice(i + 1, j); i = j + 1; } return (k === '3' ? '∛' : k && k !== '2' ? k + '次√' : '√') + (a => /^[\wα-ω]$|^\d+$/.test(a) ? a : `(${a})`)(arg(c)); }
      if (n === 'unit') return ' ' + arg(c); if (n === 'ch') return arg(1); if (/^(mathrm|text|mathit|mathbf|mathsf|operatorname|boldsymbol|textbf|hbox|mbox|boxed|bm)$/.test(n)) return n === 'text' ? raw() : arg(c); if (n === 'bar' || n === 'overline') { const a = arg(c); return [...a].length === 1 ? a + '\u0304' : `平均${a}`; } if (n === 'xrightarrow' || n === 'xlongequal') { if (tex[i] === '[') i = tex.indexOf(']', i) + 1; const a = arg(c).trim(); return a ? ` →(${a}) ` : ' → '; }
      if (n === 'left' || n === 'right' || /^[bB]ig+[lrm]?$/.test(n)) { if (tex[i] === '.') { i++; return ''; } if (tex[i] === '\\') return one(c); return tex[i++]; } if (/^(displaystyle|textstyle|limits|nolimits|hline|tfrac)$/.test(n)) return '';
      if (n === 'begin') { const e = arg(); if (e === 'array') arg(); const end = `\\end{${e}}`, j = tex.indexOf(end, i), body = tex.slice(i, j); i = j + end.length; const rows = body.split('\\\\').map(r => r.replace(/\\hline/g, '').trim()).filter(Boolean).map(r => r.split('&').map(x => t2p(x).trim())), w = []; rows.forEach(r => r.forEach((x, k) => { w[k] = Math.max(w[k] || 0, wide(x)); })); return '\n' + rows.map(r => r.map((x, k) => x + ' '.repeat(k < r.length - 1 ? w[k] - wide(x) + 2 : 0)).join('')).join('\n') + '\n'; }
      if (n === 'ph') return phi ? 'φ' : 'E'; if (/^(ln|lg|cos|sin)$/.test(n) && /^[\da-z]/.test(tex.slice(i))) return n + ' '; return SYM[n] != null ? SYM[n] : n;
    }
    const raw = () => { while (tex[i] === ' ') i++; let d = 0, s = ''; do { const c = tex[i++]; if (c === '{') { if (d++) s += c; } else if (c === '}') { if (--d) s += c; } else s += c; } while (d && i < tex.length); return s; };
    function seq(end, c) {
      let o = ''; while (i < tex.length && tex[i] !== end) {
        const x = tex[i]; if (x === '{') { i++; o += seq('}', c); i++; } else if (x === '\\') o += one(c); else if (x === ' ') i++;
        else if (x === '^') { i++; const a = arg(0).trim(); o += a === '°' ? '°' : [...a].every(k => UP[k]) ? [...a].map(k => UP[k]).join('') : a === '⊖′' || a === '′' ? a : `^${[...a].length > 1 ? `(${a})` : a}`; }
        else if (x === '_') { i++; const a = arg(c).trim(); o += [...a].every(k => DN[k]) ? [...a].map(k => DN[k]).join('') : /^[\w⁰-⁹₀-₉⁺⁻]+$/.test(a) ? a.replace(/\d/g, k => DN[k]) : `(${a})`; }
        else if (x === '~') { i++; o += ' '; } else if (x === '=' || c && x === '+') { i++; o += ` ${x} `; } else if (x === '-') { i++; o += '−'; } else if (x === '<' || x === '>') { i++; o += ` ${x} `; } else { i++; o += x; }
      } return o;
    }
    return seq('').replace(/° ?C\b/g, '℃').replace(/([≈≥≤≠≪≫])/g, ' $1 ').replace(/[^\S\n]{2,}(?=[^\s])/g, m => m.length > 3 ? m : ' ');
  }
  const t2 = s => { const hasArr = /\\begin/.test(s), r = t2p(s); return hasArr ? r : r.trim(); };
  const plain = s => String(s == null ? '' : s).replace(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g, (_, a, b) => t2(a || b)).replace(/[ \t]+([，。；、])/g, '$1').replace(/\n{2,}/g, '\n');

  /* ---------- 算 ---------- */
  const blank = v => v == null || typeof v === 'string' && !v.trim() || Array.isArray(v) && !v.length;
  const bad = (msg, k) => Object.assign(new Error(msg), { k });
  // 选项可以带第三项 {键: 值}：选了它，那几个输入框的例题数跟着换
  const alt = (t, v) => { const m = {}; (t.in || []).forEach(x => { if (x.opt) { const h = x.opt.find(p => String(p[0]) === String(v[x.k] === undefined ? x.v : v[x.k])); if (h && h[2]) Object.assign(m, h[2]); } }); return m; };
  function run(id, vals, o = {}) {
    const t = T[id]; if (!t) throw new Error('没有这个模板：' + id); vals = vals || {}; const v = {}, P = Object.create(null), filled = [], ins = t.in || [], set = root.App && root.App.set;
    let al = {}; const dv = x => x.k in al ? al[x.k] : x.v, val = x => { if (vals[x.k] !== undefined) return vals[x.k]; if (x.opt || x.type || o.quiet) return dv(x); if (!x.may && !(x.on && !x.on(v))) filled.push(x.k); return dv(x); };
    ins.filter(x => x.opt).forEach(x => { const a = vals[x.k] === undefined ? x.v : vals[x.k], h = x.opt.find(p => String(p[0]) === String(a)) || x.opt.find(p => p[1] === a); if (!h) throw bad(`“${x.t}”只能从这几样里选：${x.opt.map(p => p[1]).join('、')}`, x.k); v[x.k] = h[0]; }); al = alt(t, v);
    for (const x of ins) {
      if (x.opt) continue; if (x.on && !x.on(v)) { v[x.k] = null; continue; } const a = val(x);
      if (x.type === 'text') { v[x.k] = a == null ? '' : String(a).replace(/\$/g, '').trim(); P[x.k] = { raw: v[x.k], tex: v[x.k], sf: 9 }; if (!v[x.k] && !x.may && x.need) throw bad(`还差：${x.t}`, x.k); continue; }
      if (x.type === 'list') { const L = blank(a) ? [] : list(a), w = L.findIndex(p => !p); if (w >= 0) throw bad(`${x.t}里第 ${w + 1} 个数认不出来，数和数之间空一格`, x.k); if (!L.length && !x.may) throw bad(`还差：${x.t}`, x.k); v[x.k] = L.map(p => p.v); P[x.k] = { list: L, sf: Math.min(9, ...L.filter(p => p.v).map(p => p.pt ? p.sf : Math.max(3, p.sf))), dp: Math.max(0, ...L.map(p => (p.raw.split('e')[0].split('.')[1] || '').length - +(p.raw.split('e')[1] || 0))) }; continue; }
      if (blank(a)) { if (x.may) { v[x.k] = null; continue; } throw bad(`还差：${x.t}`, x.k); }
      let p = num(a); if (!p && (x.sm || /g·mol/.test(x.u || ''))) { const m = mass(a); if (m) p = Object.assign(num(m.toFixed(2)), { of: a }); } if (!p) throw bad(`“${String(a).slice(0, 16)}”认不出来，${/[\d.]\s+[\d.]/.test(norm(a)) ? '两个数中间有空格，是不是漏了乘号？' : ''}写成 0.10、1.8e-5 或 1.8×10^-5`, x.k);
      if (p.pct && x.u === '%') p = Object.assign({}, p, { v: +(p.v * 100).toPrecision(12), tex: p.raw.slice(0, -1), pct: 0 }); const ui = o.units && o.units[x.k], c = ui != null && x.us && x.us[ui]; if (c && (c[1] !== 1 || c[2])) { const y = p.v * c[1] + (c[2] || 0), was = p; p = Object.assign({}, p, { src: was.tex + unit(c[0]), v: +y.toPrecision(14), tex: c[2] ? fixed(y, Math.max(2, (was.raw.split('.')[1] || '').length)) : N(y, Math.max(1, Math.min(9, was.sf))), conv: `${x.sym || x.t}=${c[2] ? `(${was.tex}+${c[2]})` : was.tex + unit(c[0])}${c[2] ? unit(x.u) : ''}`, pct: 0 }); }
      v[x.k] = p.v; P[x.k] = p; P[x.k].u = x.u;
    }
    const E = o.env || {}, env = {
      c592: +(E.c592 || (set && set.c592) || .0592), phi: E.phi != null ? !!E.phi : !(set && set.phi === 0), sig: o.sig || 0,
      n(...ks) { if (o.sig) return o.sig; let m = 9; ks.forEach(k => { const p = typeof k === 'number' ? { sf: k, pt: 1 } : P[k]; if (!p || v[k] === null || p.exact) return; m = Math.min(m, p.list ? p.sf : p.pt ? p.sf : Math.max(p.sf, 3)); }); return m === 9 ? 3 : Math.max(2, Math.min(4, m)); },
      x: k => P[k] && !P[k].list ? P[k].tex : '', q: k => P[k] ? P[k].tex + unit(P[k].u) : '', raw: k => P[k], sf: k => P[k] ? P[k].sf : 0
    };
    ins.forEach(x => { if (/^\\mathrm\{pH\}/.test(x.sym || '') && (v[x.k] > 16 || v[x.k] < -2)) throw bad('pH 一般在 0 到 14 之间，这个数填错了', x.k); if (v[x.k] > 100 && (x.u === 'mol·L^{-1}' || (x.us || []).some(u => u[0] === 'mol·L^{-1}' && u[1] === 1))) throw bad('浓度不会超过 100 mol·L⁻¹，看看指数的负号和单位有没有漏', x.k); });
    const r = t.run(v, env); if (!r || !Array.isArray(r.ans)) throw new Error('这一题没有算出来'); if (r.ans.some(a => typeof a.val === 'number' && !isFinite(a.val))) throw new Error('这组数算不出有意义的结果，看看有没有填错');
    const out = Object.assign({}, r, { ans: r.ans, steps: (r.steps || []).slice() });
    // 第六章以后的模板没有自己写已知，在这里补上
    if (t.ch > 5 && !/^已知/.test(out.steps[0] || '')) {
      const used = {}, L = [];
      ins.forEach(x => {
        const p = P[x.k]; if (x.opt || x.type || !x.sym || v[x.k] == null || !p || x.k === 'end' || !v[x.k] && /^\\lg/.test(x.sym) || v[x.k] === 1 && /倍数|1 mol/.test(x.t)) return;
        L.push(`$${used[x.sym] ? `\\text{${x.t}}` : x.sym}=${p.src || p.tex + unit(x.u)}$`); used[x.sym] = 1;
      });
      if (L.length) out.steps.unshift('已知：' + L.join('，') + '。');
    }
    // 学生最常填错的两处：开尔文当摄氏度填，毫伏当伏填
    const odd = ins.map(x => {
      const p = P[x.k], y = v[x.k]; if (!p || y == null || x.type || x.opt) return '';
      if (x.u === 'K' && x.us) {
        const c = o.units && x.us[o.units[x.k]]; if (!c) return '';
        if (c[2] && y > 545 && y < 597) return `${x.t}是按 $${fixed(y - c[2], 1).replace(/\.0$/, '')}\\,{}^\\circ\\mathrm{C}$ 算的，题目给的要是开尔文，把单位换成 K。`;
        if (!c[2] && y > 0 && y <= 100) return `${x.t}是按 $${p.tex}\\unit{K}$ 算的，题目给的要是摄氏度，把单位换成 ℃。`;
        return '';
      }
      return x.u === 'V' && Math.abs(y) > 5 ? `${x.t}填了 $${p.tex}\\unit{V}$，电极电势一般在 $-3$ 到 $3\\unit{V}$ 之间，看看是不是把毫伏当成了伏。` : '';
    }).filter(Boolean);
    if (odd.length) out.warn = [...new Set(odd), r.warn].filter(Boolean).join(''); const cv = ins.filter(x => P[x.k] && P[x.k].conv).map(x => `$${P[x.k].conv}=${P[x.k].tex}${unit(x.u)}$`); const at = /^已知/.test(out.steps[0] || '') ? 1 : 0; if (cv.length) out.steps.splice(at, 0, '换单位：' + cv.join('，') + '。');
    const ofs = ins.filter(x => P[x.k] && P[x.k].of).map(x => `$M(${chem(P[x.k].of)})=${P[x.k].tex}${unit(x.u)}$`); if (ofs.length) out.steps.splice(at, 0, '由化学式算摩尔质量：' + ofs.join('，') + '。');
    if (filled.length && Object.keys(vals).length) out.filled = filled; out.v = v;
    out.text = [t.t, ...out.steps.map(plain), '答：' + out.ans.map(a => { const s = plain('$' + a.tex + '$').trim(); return a.t && !new RegExp('^' + a.t.replace(/[^\w一-龥]/g, '.')).test(s) && /[一-龥]/.test(a.t) ? `${a.t} ${s}` : s; }).join('；') + '。', out.check ? '验算：' + plain(out.check).replace(/^验算[：:]?/, '') : '', out.warn ? '注意：' + plain(out.warn).replace(/^注意[：:]?/, '') : '', out.filled ? '没给的量按例题的数代了：' + out.filled.map(k => { const x = ins.find(y => y.k === k); return `${x.t} ${plain('$' + env.q(k) + '$').trim()}`; }).join('，') : ''].filter(Boolean).join('\n');
    return out;
  }

  /* ---------- 找模板 ---------- */
  const low = s => String(s || '').toLowerCase().replace(/阿伦尼乌斯|阿累尼乌斯/g, '阿仑尼乌斯').replace(/凯式/g, '凯氏').replace(/ph\s*值/g, 'ph');
  function find(q) {
    const w = low(q).split(/[\s，,、]+/).filter(Boolean); if (!w.length) return Solve.list(); const out = [];
    order.forEach((id, i) => { const t = T[id], A = low(t.t), B = low(`${t.kw || ''} ${id} ${(t.in || []).map(x => x.t).join(' ')}`), C = low(t.say); let s = 0, hit = 0; w.forEach(x => { let g = A.includes(x) ? 10 + (A.startsWith(x) ? 3 : 0) : B.includes(x) ? 5 : C.includes(x) ? 4 : 0; if (!g && x.length > 1) { let k = 0; for (let j = 0; j < x.length - 1; j++) { const b = x.slice(j, j + 2); if (A.includes(b)) k += 2; else if (B.includes(b) || C.includes(b)) k += 1; } g = k / (x.length - 1) * 2.4; if (g < 1.2) g = 0; } if (g) hit++; s += g; }); if (hit === w.length || s >= 4 && hit * 2 >= w.length) out.push([s + hit * 4 - i * 1e-4, t]); });
    out.sort((a, b) => b[0] - a[0]); const top = out.length ? out[0][0] : 0; return out.filter(x => x[0] > top * .34).map(x => x[1]);
  }

  Object.assign(Solve, { run, find, plain, num, expr, list2: list, formula, mass, equation, chem, unit, uplain, N, fixed, round, par, AW });
  root.Solve = Solve; if (typeof module !== 'undefined' && module.exports) module.exports = Solve;

  /* ==================== 界面：#solve 和 #solve-<id> ====================
     hx-solve：{last 最后开的模板, ch 列表停在第几章, d:{模板:{v 填的字, u 第几个单位, sig 位数, t 分钟数}}, keep:[{k, id, v, u, sig, a 答案的纯文本, note, t}]}
     d 是草稿，改一个字就记；keep 是读者自己存下的题。 */
  const App = root.App; if (!App || !App.screen) return;
  const { $, $$, esc, LS } = App, KEY = 'hx-solve', now = () => Math.floor(Date.now() / 60000), wideScreen = () => innerWidth >= 1000;
  const CHN = ['', '第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '第七章', '第八章', '第九章', '第十章', '第十一章', '第十二章'];
  const load = () => { const x = LS.get(KEY, null), o = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; return { last: T[o.last] ? o.last : '', ch: +o.ch || 0, d: o.d && typeof o.d === 'object' ? o.d : {}, keep: Array.isArray(o.keep) ? o.keep.filter(k => k && k.id) : [] }; };
  let S = load(), warned = 0, el = null, cur = null, out = null, tm = 0, tm2 = 0, opened = 0, repaint = () => { };
  const store = () => { if (LS.set(KEY, S) || warned) return !warned; warned = 1; App.toast('这台设备的存储满了，刷新以后填的数会丢'); return false; };
  const exv = x => x.v == null ? '' : Array.isArray(x.v) ? x.v.join('  ') : typeof x.v === 'number' ? num(x.v).raw.replace(/e(-?\d+)/, '×10^$1') : String(x.v);
  const E10 = s => typeof s === 'string' ? s.replace(/^(-?\d+(?:\.\d+)?)e(-?)0*(\d+)$/i, '$1×10^$2$3') : s;
  const example = t => { const v = {}, u = {}; (t.in || []).forEach(x => { v[x.k] = x.type || x.opt ? exv(x) : E10(x.u1 && x.v1 != null ? x.v1 : exv(x)); if (x.us) u[x.k] = x.u1 || 0; }); return { v, u, sig: 0 }; };
  const typed = (x, s) => { const h = x.opt.find(p => String(p[0]) === String(s)) || x.opt[0]; return h[0]; };
  const opts = (t, d) => { const v = {}; t.in.forEach(x => { if (x.opt) v[x.k] = typed(x, d.v[x.k]); }); return v; };
  const shown = (t, d) => { const v = opts(t, d); return t.in.filter(x => !x.on || x.on(v)); };
  const calc = (t, d) => { const v = {}; t.in.forEach(x => { const a = d.v[x.k]; v[x.k] = a == null ? '' : a; }); return run(t.id, v, { units: d.u, sig: d.sig }); };
  const same = (t, d) => { const e = example(t); return t.in.every(x => String(d.v[x.k] == null ? '' : d.v[x.k]) === e.v[x.k] && (!x.us || +(d.u[x.k] || 0) === e.u[x.k])); };
  const whole = s => String(s).replace(/(?<![\d.{])(\d[\d.]*)\\times ?10\^\{(-?\d+)\}/g, '{$1\\times10^{$2}}').replace(/(,|\\\|)\\ /g, '$1\\ \\allowbreak ');   // 一个数不在乘号后面折行，一串数在逗号后面折，电池符号在盐桥后面折
  // 行内公式只许在等号、不等号前面断开，乘号两边和不等号后面不断，数和 ×10ⁿ、单位就不会拆成两行
  const REL = /^\\(?:ge|geq|geqslant|le|leq|leqslant|ne|neq|approx|ll|gg|sim)(?![A-Za-z])/;
  const glue = m => { if (/\\begin/.test(m)) return m; const e = m.split('='); if (!/frac|allowbreak/.test(m) && t2(m).length <= (e.length === 2 && t2(e[0]).length <= 16 && !e[1].includes('+') ? 32 : 24)) return `{${m}}`;   /* 短式子整条不断，不留下半个等号；“符号＝一个数”再放宽一点，不把符号和它的数拆在两行 */ let o = '', d = 0, i = 0; while (i < m.length) { const c = m[i]; if (c === '\\') { const w = (/^\\(?:[A-Za-z]+|.)/.exec(m.slice(i)) || [c])[0]; i += w.length; o += d ? w : REL.test(w) ? '\\allowbreak' + w + '\\nobreak ' : w === '\\times' || w === '\\cdot' ? w + '\\nobreak ' : w; continue; } if (c === '{') d++; if (c === '}') d--; o += !d && (c === '=' || c === '<' || c === '>') ? '\\allowbreak ' + c + '\\nobreak ' : c; i++; } return o; };
  const texl = s => tex(root.renderMathInElement ? String(s).replace(/\$\$[\s\S]+?\$\$|\$([^$]+)\$/g, (a, b) => b == null ? a : '$' + glue(b) + '$') : s);
  const tex = s => root.renderMathInElement ? esc(whole(s)) : esc(plain(s)).replace(/\n/g, '<br>');
  const setTex = (n, html) => { n.innerHTML = html; if (root.renderMathInElement) App.texNow(n); };
  // 一行小字概括这道题填了什么
  const brief = (t, d) => shown(t, d).filter(x => !x.opt && !blank(d.v[x.k])).slice(0, 3).map(x => { const s = String(d.v[x.k]).replace(/\s+/g, ' ').replace(/(\d)[eE]([-+]?\d+)/g, (_, a, e) => a + '×10' + [...String(+e)].map(c => UP[c] || c).join('')); return x.type ? s.slice(0, 34) : `${x.t} ${s.replace(/\^(-?\d+)/, (_, e) => [...e].map(c => UP[c] || c).join(''))} ${x.us ? uplain(x.us[d.u[x.k] || 0][0]) : uplain(x.u)}`.trim(); }).join('，');

  App.screen('solve', {
    mount(r) {
      el = r; r.innerHTML = `<div class="b1"></div><div class="cols"><div class="lst"><div class="sr"><input class="field q" type="search" enterkeyhint="search" autocomplete="off" aria-label="找题型" placeholder="找题型，比如 缓冲 加酸"></div><div class="now"></div><div class="sv"></div><nav class="strip chs" aria-label="按章"></nav><div class="ls"></div></div><article class="wk" aria-live="off"></article></div>`;
      $('.b1', r).append(App.bar({ sub: 'quiz', at: 'solve', title: '解题机' }));
      const q = $('.q', r); let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(catalog, 120); }); q.addEventListener('search', catalog);
      r.addEventListener('click', click); r.addEventListener('input', input); r.addEventListener('change', change); r.addEventListener('focusin', keys); r.addEventListener('focusout', settle);
      r.addEventListener('pointerdown', e => { if (e.target.closest('.ks')) e.preventDefault(); });
      addEventListener('restore', () => { S = load(); warned = 0; cur = null; if (App.cur() === 'solve') show(App.hash().slice(6)); });
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { if (App.cur() === 'solve') fit(); });
      addEventListener('set', () => { if (cur && App.cur() === 'solve') compute(1); });
      if (!root.renderMathInElement) App.katex().then(() => { if (cur && App.cur() === 'solve') open(cur.id, 1); }, () => { });
    },
    enter(arg) { return show(arg); },
    leave() { clearTimeout(tm); clearTimeout(tm2); tm = 0; if (cur) store(); },
    ink() { if (cur) { fit(); repaint(); } if (wideScreen() && !cur) show(''); }
  });

  function show(arg) {
    if (arg && !T[arg]) { App.toast('没有这一类题，从下面挑一个'); arg = ''; }
    el.dataset.at = arg ? 'work' : 'list'; if (arg) { S.ch = T[arg].ch; open(arg); } if (!arg && wideScreen()) { if (S.ch == null) S.ch = T[S.last && T[S.last] ? S.last : first()].ch; open(S.last || first(), 0, 1); } hero(); saved(); catalog(); if (arg) $$('.li[aria-current]', el).forEach(a => a.removeAttribute('aria-current')); mark();
  }
  const first = () => T['ph-weak-acid'] ? 'ph-weak-acid' : order[0];
  const mark = () => $$('.ls .li', el).forEach(a => a.dataset.id === (cur && cur.id) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));

  /* ---------- 目录 ---------- */
  function hero() {
    const n = $('.now', el), id = S.last || first(), t = T[id]; if (!t) { n.innerHTML = ''; return; } const d = S.d[id] || example(t); let r = null; try { r = calc(t, d); } catch (e) { }
    const mine = S.last && !same(t, d); n.innerHTML = `<a class="box2 pad" href="#solve-${id}"><small>${mine ? '上次算到这里' : S.last ? '上次打开的' : '举个例子'}</small><b>${esc(t.t)}</b><span class="big"></span><span class="bf">${esc(brief(t, d))}</span><em>${mine ? '接着算' : '换成你的数'}</em></a>`;
    setTex($('.big', n), r ? tex('$' + r.ans[0].tex + '$') : '<i class="dim">还差几个数</i>'); big();
  }
  function saved() {
    const n = $('.sv', el); if (!S.keep.length) { n.innerHTML = ''; return; } const all = n.dataset.all === '1', L = all ? S.keep : S.keep.slice(0, 3);
    n.innerHTML = `<h2>存着的题</h2>${L.map(k => { const t = T[k.id]; return `<div class="kp"><button class="li" type="button" data-open="${esc(k.k)}"${t ? '' : ' disabled'}><b>${esc(k.note || (t ? t.t : '这类题现在没有了'))}<small>${esc(k.note && t ? t.t + '，' + k.a : k.a || '')}</small></b></button>${App.ib('trash', '丢掉这道题', `data-drop="${esc(k.k)}"`)}</div>`; }).join('')}${S.keep.length > 3 ? `<button class="txt" type="button" data-all>${all ? '收起来' : `全部 ${S.keep.length} 道`}</button>` : ''}`; Ink.icons(n);
  }
  const row = t => `<a class="li" href="#solve-${t.id}" data-id="${t.id}"><b>${esc(t.t)}<small>${esc(t.say || '')}</small></b></a>`;
  function catalog() {
    const q = $('.q', el).value.trim(), ls = $('.ls', el), chs = $('.chs', el); el.classList.toggle('fd', !!q);
    if (q) { const r = find(q); ls.innerHTML = r.length ? r.slice(0, 30).map(row).join('') : `<p class="none">没找到“${esc(q.slice(0, 20))}”。换个说法试试，写要求的量最容易找到，比如 沸点、活化能、置信区间。</p><p><button class="box-b" type="button" data-askq>拿这句去提问</button></p>`; mark(); return; }
    const has = [...new Set(order.map(id => T[id].ch))].sort((a, b) => a - b); if (!has.includes(S.ch)) S.ch = has[0];
    chs.innerHTML = has.map(c => `<button type="button" role="tab" aria-selected="${c === S.ch}" data-ch="${c}">${CHN[c] || '其他'}</button>`).join(''); const c = App.CH[S.ch], L = Solve.list(S.ch);
    ls.innerHTML = `<h2>${esc(c ? c.name || c.short : '')}<small>${L.length} 类题</small></h2>${L.map(row).join('')}`; const on = $('[aria-selected="true"]', chs); if (on && chs.scrollWidth > chs.clientWidth) chs.scrollLeft = on.offsetLeft - chs.clientWidth / 2 + on.offsetWidth / 2; mark();
  }

  /* ---------- 一道题 ---------- */
  // 第一个用 e 写数的框下面说一句 e 是什么意思
  const ESHOW = /\d[eE][-+]?\d/, hints = x => { const f = cur && shown(cur.t, cur.d).find(y => !y.opt && ESHOW.test(String(example(cur.t).v[y.k]) + ' ' + (y.type ? '' : cur.d.v[y.k] || ''))), m = f === x && /([\d.]*\d)[eE]([-+]?\d+)/.exec(ESHOW.test(cur.d.v[x.k]) ? cur.d.v[x.k] : example(cur.t).v[x.k]); return (x.hint ? `<span>${tex(x.hint)}</span>` : '') + (m ? `<span>${m[0]} 就是 ${tex(`$${m[1]}\\times10^{${+m[2]}}$`)}，写成 ${m[1]}×10^${+m[2]} 也认得</span>` : ''); };
  function field(x, d) {
    const id = 'sv-' + x.k, v = d.v[x.k] == null ? '' : d.v[x.k], lab = `<label for="${id}">${tex(x.t)}${x.sym && !x.t.endsWith(plain('$' + x.sym + '$').trim()) ? ` <i>${tex('$' + x.sym + '$')}</i>` : ''}${x.may ? '<small>可以空着</small>' : ''}</label>`; let c;
    if (x.opt) { const len = x.opt.reduce((a, p) => a + wide(plain(p[1])) + 2, 0); c = x.opt.length <= 4 && len <= 36 ? `<div class="seg" role="radiogroup" aria-label="${esc(x.t)}">${x.opt.map(p => `<button type="button" role="radio" aria-checked="${String(p[0]) === String(typed(x, v))}" data-set="${x.k}" data-v="${esc(p[0])}">${esc(plain(p[1]))}</button>`).join('')}</div>` : `<select class="field" id="${id}" data-k="${x.k}">${x.opt.map(p => `<option value="${esc(p[0])}"${String(p[0]) === String(typed(x, v)) ? ' selected' : ''}>${esc(plain(p[1]))}</option>`).join('')}</select>`; }
    else if (x.type) c = `<textarea class="field" id="${id}" data-k="${x.k}" rows="${x.big ? Math.max(2, (n => n > 1 ? n + 1 : n)(String(v).split('\n').length)) : 1}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="${id}-e">${esc(v)}</textarea>`;
    else c = `<div class="nf"><input class="field" id="${id}" data-k="${x.k}" inputmode="decimal" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="${id}-e" value="${esc(v)}">${x.us ? `<select class="un" data-u="${x.k}" aria-label="${esc(x.t)}的单位">${x.us.map((u, i) => `<option value="${i}"${i === +(d.u[x.k] || 0) ? ' selected' : ''}>${esc(uplain(u[0]) || u[0])}</option>`).join('')}</select>` : x.u ? `<span class="un">${esc(uplain(x.u))}</span>` : ''}${x.pick ? `<button class="txt pk" type="button" data-pick="${x.k}">查表</button>` : ''}</div>`;
    return `<div class="f${x.type || x.opt ? ' w' : ''}" data-f="${x.k}">${lab}${c}<p class="er" id="${id}-e" role="alert">${hints(x)}</p>${x.type && x.pick ? `<button class="txt pk" type="button" data-pick="${x.k}">${x.big ? '挑一条现成的' : '查表'}</button>` : ''}</div>`;
  }
  function open(id, again, aside) {
    const t = T[id]; if (cur && cur.id === id && !again) { if (!aside) S.last = id; return; } const d = S.d[id] && S.d[id].v ? S.d[id] : example(t); d.u = d.u || {}; const e = example(t); t.in.forEach(x => { if (d.v[x.k] == null) d.v[x.k] = e.v[x.k]; });
    cur = { id, t, d }; out = null; opened = 1; if (!aside) { S.last = id; }
    const w = $('.wk', el); w.classList.remove('cov', 'prac', 'no'); const n = (t.n || []).filter(k => App.G.nodes[k]), qs = n.filter(k => App.learn.of(k).length);
    w.innerHTML = `<div class="b2"></div><div class="two"><div class="lf"><p class="say">${esc(t.say || '')}</p><section class="res box2" aria-live="polite" aria-label="结果"><div class="as"></div><p class="wn" hidden></p></section><section class="pr box2" aria-live="polite" hidden></section><p class="eg"></p>${PR[id] ? '<p class="pb"><button class="box-b" type="button" data-pr="new">换一组数，我先算</button></p>' : ''}<form class="fs" novalidate></form><div class="f w dg"><label>有效数字</label><div class="seg" role="radiogroup" aria-label="结果留几位有效数字">${[0, 2, 3, 4, 5].map(k => `<button type="button" role="radio" data-sig="${k}" aria-checked="${k === (d.sig || 0)}">${k || '自动'}</button>`).join('')}</div></div></div><div class="rt"><h2>写在卷子上</h2><p class="cv dim">先自己算。对过答案以后，这里写出每一步。</p><div class="st prose"></div><p class="ck dim"></p><p class="row ac"><button class="stamp" type="button" data-copy>复制抄写版</button><button class="box-b" type="button" data-keep>存着</button><span class="tx"><button class="txt" type="button" data-look>看抄写版</button><button class="txt" type="button" data-ask>拿去提问</button></span></p>${n.length ? `<h2>用到的</h2><p class="cp">${App.chips(n)}</p>` : ''}${qs.length ? `<h2>同类的题</h2><p class="cp">${qs.slice(0, 5).map(k => `<a class="chip" href="#quiz-n-${k}"><span>${App.f(App.G.nodes[k].t)}　${App.learn.of(k).length} 道</span></a>`).join('')}</p>` : ''}${t.ex ? `<p class="dim">例题里的数取自${esc(t.ex)}。</p>` : ''}</div></div>`;
    $('.b2', w).append(App.bar({ title: t.t, back: 1, right: [App.ib('undo', '换回例题的数', 'data-eg'), App.ib('star', '存着', 'data-keep')] })); form(); Ink.icons(w); compute(1);
  }
  function form() { const f = $('.fs', el); f.innerHTML = shown(cur.t, cur.d).map(x => field(x, cur.d)).join(''); f.onsubmit = e => { e.preventDefault(); const a = document.activeElement; if (a) a.blur(); }; if (root.renderMathInElement) App.texNow(f); $$('textarea', f).forEach(grow); }
  const grow = a => { a.style.height = 'auto'; a.style.height = Math.max(48, a.scrollHeight + 2) + 'px'; };
  // 有些题的结果按小数位定（焓变、电势、pH）或者是整数，有效数字怎么选都一样，那一行就收起来
  const SG = {}, sigOn = (t, d) => { const k = t.id + JSON.stringify(opts(t, d)); if (SG[k] == null) try { const f = sig => JSON.stringify(calc(t, { v: d.v, u: d.u, sig }).ans.map(a => a.tex)); SG[k] = f(2) !== f(5); } catch (e) { return true; } return SG[k]; };
  const half = s => /(?:[-+*/^(.,×÷eE−]|10\^?)$/.test(String(s).trim());   // 数还没打完

  function compute(force) {
    clearTimeout(tm); tm = 0; if (!cur) return; const { t, d } = cur, w = $('.wk', el), as = $('.as', w), box = $('.res', w), ex = same(t, d); $$('.f.bad', w).forEach(f => { f.classList.remove('bad'); const p = $('.er', f), x = t.in.find(y => y.k === f.dataset.f); setTex(p, x ? hints(x) : ''); });
    $('.eg', w).innerHTML = ex ? '这里先填了一道例题，把数换成你的。<button class="txt" type="button" data-clear>清空</button>' : '<button class="txt" type="button" data-clear>清空</button><button class="txt" type="button" data-eg>换回例题的数</button>';
    const miss = shown(t, d).filter(x => !x.opt && !x.may && (x.type !== 'text' || x.need) && blank(d.v[x.k])); let err = null, r = null;
    if (!miss.length) try { r = calc(t, d); } catch (e) { err = e; if (!e || !/[一-龥]/.test(e.message)) { console.error(e); err = new Error('这组数算不下去，看看有没有填错'); } }
    const act = document.activeElement, typing = act && act.dataset && act.dataset.k; if (err && typing && half(act.value) && !force) { box.classList.add('old'); return; } box.classList.remove('old'); out = r;
    const wn = $('.wn', w), st = $('.st', w), ck = $('.ck', w); w.classList.toggle('no', !r); $$('[data-copy],[data-look],[data-keep].box-b,[data-ask]', w).forEach(b => { b.disabled = !r; });
    if (r) $('.dg', w).hidden = !sigOn(t, d);
    if (!r) {
      wn.hidden = true; if (miss.length) as.innerHTML = `<p class="wt">还差 ${miss.map(x => esc(plain(x.t))).join('、')}</p>`;
      else { setTex(as, `<p class="wt">${tex(err.message)}</p>`); const f = $(`[data-f="${err.k || 'eq'}"]`, w); if (f) f.classList.add('bad'); }
      st.innerHTML = '<p class="dim">数填齐以后，这里写出每一步。</p>'; ck.textContent = ''; return;
    }
    setTex(as, r.ans.map((a, i) => `<p class="${i ? 'a2' : 'a1'}">${/[一-龥]/.test(a.t || '') ? `<small>${tex(a.t)}</small>` : ''}<span>${tex('$' + a.tex + '$')}</span></p>`).join('')); if (as.children.length > 7) as.classList.add('many'); else as.classList.remove('many'); fit();
    wn.hidden = !r.warn; if (r.warn) setTex(wn, texl(r.warn));
    const paint = () => { tm2 = 0; if (out !== r) return; setTex(st, r.steps.map(s => `<p>${texl(s)}</p>`).join('')); $$('p', st).forEach((p, i) => { const over = () => p.scrollWidth > p.clientWidth + 2, fz = lo => { const k = p.clientWidth / p.scrollWidth; if (k > lo) p.style.fontSize = Math.floor(165 * k * .99) / 10 + 'px'; if (!over()) return true; p.style.fontSize = ''; return false; }; if (!over() || fz(.91)) return; setTex(p, tex(r.steps[i])); if (!over() || fz(.85)) return; if (root.FitWide) { $$('.katex', p).forEach(k => FitWide.ease(k, 1)); if (!over() || fz(.75)) return; } p.classList.add('sc'); }); setTex(ck, r.check ? texl('验算：' + r.check.replace(/^验算[：:]/, '')) : ''); };
    repaint = paint; clearTimeout(tm2); if (force) paint(); else tm2 = setTimeout(paint, 60);
  }
  function shrink(n, top) { if (!n) return; n.style.fontSize = top + 'px'; const have = n.parentElement.clientWidth - (parseFloat(getComputedStyle(n.parentElement).paddingLeft) + parseFloat(getComputedStyle(n.parentElement).paddingRight)), need = n.scrollWidth; if (have > 0 && need > have) n.style.fontSize = Math.max(16, Math.floor(top * have / need * .98)) + 'px'; }
  // 缩到最小还放不下的（多半是方程式）就折行
  function wrapTo(n, box, size) { if (n && box.clientWidth && n.getBoundingClientRect().width > box.clientWidth + 1) { n.classList.add('wr'); n.style.fontSize = size + 'px'; } }
  function fit() { $$('.as p', el).forEach((p, i) => { const s = $('span', p); if (!s) return; s.classList.remove('wr'); shrink(s, i ? 20 : 34); wrapTo(s, p, i ? 17 : 21); if (root.FitWide && p.scrollWidth > p.clientWidth + 1) $$('.katex', s).forEach(k => FitWide.ease(k)); }); big(); }
  function big() { const b = $('.now .big', el); if (!b) return; b.classList.remove('wr'); shrink(b, 30); const c = getComputedStyle(b.parentElement); wrapTo(b, { clientWidth: b.parentElement.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) }, 20); }

  /* ---------- 换一组数，我先算：第六、七章的十个模板 ----------
     g() 出一组数，返回这个模板要填的值；q(结果) 返回要答的几项：
       {t 问什么, v 答案, abs 允许差多少 | rel 允许差几成, u 单位} 填数；{t, pick:[...], v} 挑一个；{coef} 填系数 */
  const any = a => a[Math.floor(Math.random() * a.length)], two = (lo, hi) => { const s = (lo * Math.pow(hi / lo, Math.random())).toPrecision(2); return /e\+/.test(s) ? String(+s) : s; }, dec = (x, w) => (x + (Math.random() * 2 - 1) * w).toFixed(2);
  const an = (r, t) => r.ans.find(a => a.t === t) || r.ans[0], SALT = ['AgCl', 'AgBr', 'AgI', 'Ag2CrO4', 'BaSO4', 'CaF2', 'PbI2', 'CaSO4', 'PbSO4'], cuw = 'mol·L^{-1}';
  const BAL = ['MnO4- + H2C2O4 = Mn2+ + CO2', 'MnO4- + Fe2+ = Mn2+ + Fe3+', 'MnO4- + H2O2 = Mn2+ + O2', 'MnO4- + SO3^2- + H+ = Mn2+ + SO4^2-', 'MnO4- + SO3^2- + H2O = MnO2 + SO4^2- + OH-', 'MnO4- + SO3^2- + OH- = MnO4^2- + SO4^2-', 'MnO4- + Cl- = Mn2+ + Cl2', 'MnO4- + NO2- = Mn2+ + NO3-', 'Cr2O7^2- + Fe2+ = Cr3+ + Fe3+', 'Cr2O7^2- + I- = Cr3+ + I2', 'Cr2O7^2- + H2S = Cr3+ + S', 'Cr2O7^2- + SO3^2- = Cr3+ + SO4^2-', 'Cr2O7^2- + C2H5OH = Cr3+ + CH3COOH', 'I2 + S2O3^2- = I- + S4O6^2-', 'IO3- + I- = I2', 'BrO3- + Br- = Br2', 'Cl2 + OH- = ClO3- + Cl-', 'Cl2 + OH- = ClO- + Cl-', 'Cr(OH)4- + H2O2 + OH- = CrO4^2- + H2O', 'PbO2 + Mn2+ = Pb2+ + MnO4-', 'Cu + NO3- = Cu2+ + NO', 'Cu + HNO3 = Cu(NO3)2 + NO + H2O', 'Cu + HNO3 = Cu(NO3)2 + NO2 + H2O', 'Zn + HNO3 = Zn(NO3)2 + NH4NO3 + H2O', 'MnO2 + HCl = MnCl2 + Cl2 + H2O', 'Fe3+ + Sn2+ = Fe2+ + Sn4+', 'Fe3+ + H2S = Fe2+ + S', 'Ag + NO3- = Ag+ + NO'];
  const OXI = ['K2Cr2O7 Cr', 'KMnO4 Mn', 'K2MnO4 Mn', 'MnO2 Mn', 'S2O3^2- S', 'S4O6^2- S', 'SO3^2- S', 'H2SO4 S', 'H2S S', 'Fe3O4 Fe', 'FeSO4 Fe', 'KO2 O', 'H2O2 O', 'Na2O2 O', 'OF2 O', 'NaH H', 'CaH2 H', 'HClO Cl', 'KClO3 Cl', 'HClO4 Cl', 'NH4+ N', 'NO3- N', 'NO2- N', 'N2O N', 'H2C2O4 C', 'CH4 C', 'C2H5OH C', 'PbO2 Pb', 'CrO4^2- Cr', 'IO3- I'];
  const PR = {
    'ksp-s': { g: () => { const sub = any(SALT.concat('Mg(OH)2')); if (Math.random() < .5) return { sub, ask: 's' }; return { sub, ask: 'K', su: 'mol', s: run('ksp-s', { sub, ask: 's' }, { sig: 3, quiet: 1 }).ans[0].val.toExponential(2).replace('e+', 'e') }; }, q: r => [{ t: r.ans[0].t, v: r.ans[0].val, rel: .04, u: r.ans[0].t === '溶解度' ? cuw : '' }] },
    'ksp-common': { g: () => ({ sub: any(SALT.slice(0, 7)), ion: any(['A', 'M']), ask: 's', c: two(.005, .2) }), q: r => [{ t: '溶解度', v: r.ans[0].val, rel: .05, u: cuw }] },
    'ksp-mix': { g: () => ({ sub: any(['AgCl', 'Ag2CrO4', 'BaSO4', 'PbI2', 'CaSO4', 'CaF2']), c1: two(2e-4, .02), V1: two(10, 50), c2: two(2e-4, .02), V2: two(10, 50) }), q: r => [{ t: '有没有沉淀', pick: ['有沉淀', '没有沉淀'], v: /没|不/.test(an(r, '判断').tex) ? '没有沉淀' : '有沉淀' }, { t: '离子积 Q', v: an(r, '离子积').val, rel: .06 }] },
    'ksp-frac': { g: () => { let p = any([['AgI', 'AgCl'], ['AgBr', 'AgCl'], ['AgCl', 'Ag2CrO4'], ['AgBr', 'Ag2CrO4'], ['BaSO4', 'CaSO4'], ['PbSO4', 'CaSO4']]); if (Math.random() < .5) p = [p[1], p[0]]; return { s1: p[0], s2: p[1], c1: two(.005, .1), c2: two(.005, .1) }; }, q: (r, v) => { const f = plain('$' + an(r, '先沉淀').tex + '$').trim(), n = x => plain('$' + chem(x) + '$').trim(); return [{ t: '谁先沉淀', pick: [n(v.s1), n(v.s2)], v: f }, { t: '第二种开始沉淀时，先沉淀的那种离子还剩', v: an(r, '第一种的残留').val, rel: .06, u: cuw }]; } },
    'ksp-oh': { g: () => ({ sub: any(['Fe(OH)3', 'Mg(OH)2', 'Al(OH)3', 'Cr(OH)3', 'Zn(OH)2', 'Cu(OH)2', 'Fe(OH)2']), c: two(.005, .2), two: 'no' }), q: r => [{ t: '开始沉淀的 pH', v: r.ans[0].val, abs: .04 }, { t: '沉淀完全的 pH', v: r.ans[1].val, abs: .04 }] },
    nernst: { g: () => { const a = two(.001, 1), b = two(.001, 1); return Object.assign({ ask: 'E', pH: '' }, any([{ cp: 'Fe3+/Fe2+', cs: `Fe3+ ${a}, Fe2+ ${b}` }, { cp: 'Cu2+/Cu', cs: `Cu2+ ${a}` }, { cp: 'Zn2+/Zn', cs: `Zn2+ ${a}` }, { cp: 'Ag+/Ag', cs: `Ag+ ${a}` }, { cp: 'Sn4+/Sn2+', cs: `Sn4+ ${a}, Sn2+ ${b}` }, { cp: 'MnO4-/Mn2+', cs: `MnO4- ${a}, Mn2+ ${b}`, pH: dec(2.5, 2) }, { cp: 'Cr2O7^2-/Cr3+', cs: `Cr2O7^2- ${a}, Cr3+ ${b}`, pH: dec(2, 1.5) }])); }, q: r => [{ t: '电极电势', v: r.ans[0].val, abs: .004, u: 'V' }] },
    'redox-k': { g: () => ({ eq: any(['Zn + Cu2+ = Zn2+ + Cu', 'Fe3+ + I- = Fe2+ + I2', 'Fe3+ + Sn2+ = Fe2+ + Sn4+', 'MnO4- + Fe2+ + H+ = Mn2+ + Fe3+ + H2O', 'Cr2O7^2- + Fe2+ + H+ = Cr3+ + Fe3+ + H2O', 'Cu + Ag+ = Cu2+ + Ag', 'Fe + Cu2+ = Fe2+ + Cu', 'Zn + H+ = Zn2+ + H2', 'Cu + Fe3+ = Cu2+ + Fe2+']), ask: 'K' }), q: r => [{ t: '平衡常数的对数 lgK', v: r.ans[0].val, rel: .012 }] },
    'redox-sp': { g: () => { const [E1, n1, E2, n2] = any([[1.44, 1, .68, 1], [.7, 1, .14, 2], [1.44, 1, .14, 2]]); return { kind: 's', E1: dec(E1, .08), n1: String(n1), E2: dec(E2, .06), n2: String(n2), In: '' }; }, q: r => [{ t: '计量点电势', v: r.ans[0].val, abs: .007, u: 'V' }] },
    balance: { g: () => ({ eq: any(BAL), med: 'auto', way: 'half' }), q: r => [{ coef: r.coef }], w: 1 },
    oxid: { g: () => ({ f: any(OXI) }), q: (r, v, el) => [{ t: el + ' 的氧化数', v: r.ans.find(a => a.t === el).val, abs: .03, sg: 1 }], w: 1 }
  };
  // 出一组能算、不带提醒的数；最多试三十次
  function makePr(id) {
    const p = PR[id], t = T[id], old = cur && cur.pr && cur.pr.key; for (let i = 0; i < 30; i++) { try { const g = p.g(); let el = ''; if (id === 'oxid') [g.f, el] = g.f.split(' '); const key = JSON.stringify(g) + el; if (key === old) continue; const d = example(t); Object.assign(d.v, g); Object.keys(d.u).forEach(k => { d.u[k] = t.in.find(x => x.k === k).u1 || 0; }); const r = calc(t, d); if (r.warn && !p.w && i < 20) continue; const q = p.q(r, g, el); if (q.some(x => !x.coef && !x.pick && !isFinite(x.v))) continue; return { d, q, key }; } catch (e) { } } return null;
  }
  function newPr() { const m = makePr(cur.id); if (!m) { App.toast('这一组没有出成，再点一次'); return; } const was = cur.pr ? cur.pr.was : cur.d; clearTimeout(tm); tm = 0; cur.d = m.d; cur.pr = { was, q: m.q, key: m.key, open: 0 }; form(); compute(1); drawPr(); const s = $('.say', el); if (s && s.getBoundingClientRect().top < 0) s.scrollIntoView(); }
  function quitPr(mute) { const p = cur.pr; if (!p) return; cur.pr = null; cur.d = p.was; form(); if (!mute) compute(1); drawPr(); }
  function drawPr() {
    const w = $('.wk', el), n = $('.pr', w), p = cur.pr; w.classList.toggle('cov', !!p && !p.open); w.classList.toggle('prac', !!p); n.hidden = !p; $('.fs', w).inert = !!p; if (!p) { n.innerHTML = ''; return; }
    if (p.open) { n.innerHTML = `<p class="vd" data-ok="${p.ok ? 1 : 0}">${p.ok ? '对了。步骤在下面，对一对写法。' : '答案和步骤都摊开了，找一找是从哪一步岔开的。'}</p><p class="row"><button class="stamp" type="button" data-pr="new">再来一组</button><button class="txt" type="button" data-pr="quit">不练了</button></p>`; return; }
    const co = q => { const L = q.coef.map((c, i) => [c, i]), sd = k => L.filter(([c]) => k * c.nu > 0).map(([c, i]) => `<span class="cf"><input class="field" data-pa="${i}" inputmode="numeric" autocomplete="off" aria-label="${esc(plain('$' + c.tex + '$').trim())} 的系数">${tex('$' + c.tex + '$')}</span>`).join('<i>+</i>'); return `<p class="dim">缺的水、H⁺、OH⁻ 已经补上，填最简的整数系数，空着算 1。</p><div class="cfs">${sd(-1)}<i>=</i>${sd(1)}</div>`; };
    n.innerHTML = `<form novalidate><h3>题目的数在下面，先自己算</h3>${p.q.map((q, i) => q.coef ? co(q) : q.pick ? `<div class="pq"><span>${esc(q.t)}</span><div class="seg" role="radiogroup" aria-label="${esc(q.t)}">${q.pick.map(o => `<button type="button" role="radio" aria-checked="false" data-pp="${i}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>` : `<div class="pq"><label for="sp-${i}">${esc(q.t)}</label><div class="nf"><input class="field" id="sp-${i}" data-pa="${i}" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="${q.sg ? 'text' : 'decimal'}">${q.u ? `<span class="un">${esc(uplain(q.u))}</span>` : ''}</div></div>`).join('')}<p class="vd" role="alert"></p><p class="row"><button class="stamp">对答案</button><button class="txt" type="button" data-pr="show">看步骤</button><button class="txt" type="button" data-pr="quit">不练了</button></p></form>`;
    if (root.renderMathInElement) App.texNow(n); $('form', n).onsubmit = e => { e.preventDefault(); checkPr(); };
  }
  function checkPr() {
    const p = cur.pr, n = $('.pr', el), say = $('.vd', n), out = []; let lack = '';
    p.q.forEach((q, i) => {
      if (q.coef) { const v = $$('[data-pa]', n).map(a => a.value.trim() ? num(a.value) : { v: 1 }); if ($$('[data-pa]', n).every(a => !a.value.trim())) { lack = '先填系数'; return; } const at = $$('[data-pa]', n).map(a => +a.dataset.pa), k = v.map((x, j) => x && x.v / Math.abs(q.coef[at[j]].nu)); if (v.some(x => !x)) { lack = '系数只填整数'; return; } if (k.every(x => Math.abs(x - k[0]) < 1e-6)) { if (Math.abs(k[0] - 1) > 1e-6) out.push('比例对了，再约成最简的整数'); return; } const el2 = {}; let z = 0; at.forEach((a, j) => { const c = q.coef[a], f = formula(c.s), y = v[j].v * Math.sign(c.nu); if (!f) return; z += y * f.z; for (const e in f.a) el2[e] = (el2[e] || 0) + y * f.a[e]; }); const off = Object.keys(el2).filter(e => Math.abs(el2[e]) > 1e-6); out.push(off.length ? `${off.join('、')} 两边的个数还不相等` : Math.abs(z) > 1e-6 ? '原子都平了，两边的电荷还不相等' : '两边虽然相等，得失电子没有对上，用半反应再核一遍'); return; }
      if (q.pick) { const b = $(`[data-pp="${i}"][aria-checked="true"]`, n); if (!b) { lack = lack || `先选“${q.t}”`; return; } if (b.dataset.v !== q.v) out.push(`“${q.t}”选得不对`); return; }
      const a = $(`[data-pa="${i}"]`, n), x = num(a.value); if (!a.value.trim()) { lack = lack || `还差“${q.t}”`; return; } if (!x) { lack = lack || `“${a.value.slice(0, 16)}”认不出来，写成 0.10 或 1.8×10^-5`; return; } const df = Math.abs(x.v - q.v); if (df <= (q.abs || q.rel * Math.abs(q.v)) * 1.0001) return; const k = q.v && x.v / q.v;
      out.push(`“${q.t}”不对${Math.abs(x.v + q.v) <= (q.abs || q.rel * Math.abs(q.v)) ? '，差一个正负号' : q.rel && k > 0 && (k > 5 || k < .2) ? '，数量级就差了，查一查指数和单位' : q.abs ? df < q.abs * 4 ? '，很接近，可能是中间修约得太早' : '' : Math.abs(k - 1) < .15 ? '，很接近，可能是中间修约得太早' : ''}`);
    });
    if (lack) { say.dataset.ok = 0; say.textContent = lack + '。'; return; } if (out.length) { say.dataset.ok = 0; say.textContent = out.join('；') + '。改好再对一次。'; p.miss = 1; return; } p.open = 1; p.ok = 1; drawPr(); fit(); repaint();
  }

  /* ---------- 动手 ---------- */
  const later = ms => { clearTimeout(tm); tm = setTimeout(() => { compute(); keepDraft(); }, ms); };
  function keepDraft() { if (!cur || cur.pr) return; const { id, t, d } = cur; if (same(t, d) && !d.sig) delete S.d[id]; else { d.t = now(); S.d[id] = d; const ks = Object.keys(S.d); if (ks.length > 60) ks.sort((a, b) => (S.d[a].t || 0) - (S.d[b].t || 0)).slice(0, ks.length - 60).forEach(k => delete S.d[k]); } store(); }
  function input(e) { const k = e.target.dataset.k; if (!k || !cur || e.target.tagName === 'SELECT') return; cur.d.v[k] = e.target.value; if (e.target.tagName === 'TEXTAREA') grow(e.target); later(180); }
  function change(e) { const a = e.target; if (!cur) return; if (a.dataset.u) { cur.d.u[a.dataset.u] = +a.value; later(0); } else if (a.tagName === 'SELECT' && a.dataset.k) choose(a.dataset.k, a.value); }
  function choose(k, v) { const { t, d } = cur, was = shown(t, d).map(x => x.k).join(), e = example(t).v, al = () => { const m = alt(t, opts(t, d)); t.in.forEach(x => { if (x.k in m && !x.type) m[x.k] = E10(m[x.k]); }); return m; }, a = al(); d.v[k] = v; const b = al(); let sw = 0; new Set([...Object.keys(a), ...Object.keys(b)]).forEach(j => { const o = j in a ? a[j] : e[j], n = j in b ? b[j] : e[j]; if (o !== n && d.v[j] === o) { d.v[j] = n; sw = 1; } }); if (sw || shown(t, d).map(x => x.k).join() !== was) form(); else $$(`[data-set="${k}"]`, el).forEach(b => b.setAttribute('aria-checked', b.dataset.v === String(v))); compute(1); keepDraft(); }
  function settle(e) { const n = e.relatedTarget; if (e.target.dataset && e.target.dataset.k && cur) { if (tm || $('.res.old', el)) { compute(1); keepDraft(); } if (!n || !n.closest || !n.closest('.ks')) setTimeout(() => { const a = document.activeElement; if (!a || !a.dataset || !a.dataset.k) $$('.ks', el).forEach(x => x.remove()); }, 0); } }
  // 手机的数字键盘上常常没有负号和幂，在输入框下面补一排
  const KS = { n: ['×10^', '−', '/', '清掉'], list: ['空格', '换行', '×10^', '清掉'], text: ['=', ' + ', '^', '(g)', '(aq)', '(s)', '(l)', '清掉'] };
  function keys(e) { const a = e.target; $$('.ks', el).forEach(x => x.remove()); if (cur && a.dataset && a.dataset.pa && a.closest('.nf') && matchMedia('(pointer: coarse)').matches) { const q = cur.pr && cur.pr.q[+a.dataset.pa], b = document.createElement('div'); b.className = 'ks'; b.innerHTML = (q && q.sg ? ['+', '−', '/', '清掉'] : KS.n).map(k => `<button type="button" tabindex="-1" data-key="${esc(k)}">${esc(k)}</button>`).join(''); a.closest('.nf').after(b); return; } if (!a.dataset || !a.dataset.k || a.tagName === 'SELECT' || !matchMedia('(pointer: coarse)').matches || !cur) return; const x = cur.t.in.find(y => y.k === a.dataset.k), L = x.keys || KS[x.type || 'n'], b = document.createElement('div'); b.className = 'ks'; b.innerHTML = L.map(k => `<button type="button" tabindex="-1" data-key="${esc(k)}">${esc(k.trim() || k)}</button>`).join(''); const h = a.closest('.nf') || a; h.after(b); }
  function press(k) { const a = document.activeElement; if (!a || !a.dataset || !a.dataset.k && !a.dataset.pa) return; if (k === '清掉') a.value = ''; else a.setRangeText({ '空格': ' ', '换行': '\n', '−': '-' }[k] || k, a.selectionStart, a.selectionEnd, 'end'); a.dispatchEvent(new Event('input', { bubbles: true })); }
  function reset(v) { if (cur.pr) quitPr(1); const was = { v: Object.assign({}, cur.d.v), u: Object.assign({}, cur.d.u), sig: cur.d.sig, t: now() }, id = cur.id; cur.d = Object.assign(example(cur.t), v ? {} : { sig: cur.d.sig }); if (!v) cur.t.in.forEach(x => { if (!x.opt) cur.d.v[x.k] = ''; else cur.d.v[x.k] = was.v[x.k]; }); form(); compute(1); keepDraft(); return () => { if (!cur || cur.id !== id) { S.d[id] = was; store(); App.go('solve-' + id); return; } cur.d = was; form(); compute(1); keepDraft(); }; }
  function table(k) {
    const x = cur.t.in.find(y => y.k === k), id = cur.id, s = App.sheet({ title: plain(x.t), body: `<ul class="pkl">${x.pick.map((p, i) => `<li><button type="button" data-i="${i}" style="display:flex;width:100%;min-height:48px;align-items:center;justify-content:space-between;gap:14px;text-align:left;border-bottom:1px solid var(--rule)"><span class="fx" style="white-space:normal;font-size:17px">${/\$/.test(p[0]) ? tex(p[0]) : App.f(p[0])}</span><span style="text-align:right">${x.type ? '' : `${tex('$' + num(p[1]).tex + '$')} <small class="dim">${esc(uplain(x.u))}</small>`}</span></button></li>`).join('')}</ul>` });
    s.body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; s.close(); if (!cur || cur.id !== id) return; const v = x.pick[+b.dataset.i][1]; cur.d.v[k] = x.type ? v : E10(typeof v === 'number' && v > 0 && v < .001 ? v.toExponential() : typeof v === 'number' ? exv({ v }) : v); if (x.us) cur.d.u[k] = 0; form(); compute(1); keepDraft(); });
  }
  async function copy() {
    if (!out) return; const s = out.text; let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch (e) { const a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch (e2) { } a.remove(); }
    if (ok) App.toast('抄写版复制好了', '看一眼', look); else { look(); App.toast('这里不让自动复制，长按下面的字全选'); }
  }
  const look = () => { if (!out) return; const s = App.sheet({ title: '抄写版', body: `<pre style="font:16px/1.8 var(--sys);white-space:pre-wrap;user-select:text;-webkit-user-select:text">${esc(out.text)}</pre><p><button class="stamp" type="button">复制</button></p>` }); $('.stamp', s.body).onclick = () => { s.close(); copy(); }; };
  function keep() {
    if (!out || !cur) { App.toast('数还没填齐，算出来再存'); return; } const { id, d } = cur, v = {}; shown(cur.t, d).forEach(x => { v[x.k] = d.v[x.k]; }); const a = plain('$' + out.ans[0].tex + '$').trim(), key = JSON.stringify([id, v, d.u]), old = S.keep.find(k => JSON.stringify([k.id, k.v, k.u]) === key); if (old) { App.toast('这道已经存着了'); return; }
    const k = { k: now().toString(36) + Math.random().toString(36).slice(2, 5), id, v, u: Object.assign({}, d.u), sig: d.sig || 0, a, t: now() }; S.keep.unshift(k); if (S.keep.length > 200) S.keep.length = 200; if (!store()) { S.keep.shift(); return; } saved(); App.toast('存着了，在解题机首页', '写个名字', () => name(k));
  }
  function name(k) { const s = App.sheet({ title: '给这道题写个名字', body: '<form><input class="field" maxlength="40" aria-label="名字" placeholder="比如 第三次小测第 5 题"><p style="margin-top:14px"><button class="stamp">写好了</button></p></form>' }), i = $('input', s.body); i.value = k.note || ''; setTimeout(() => i.focus(), 60); $('form', s.body).onsubmit = e => { e.preventDefault(); k.note = i.value.trim(); store(); saved(); s.close(); }; }
  function click(e) {
    const b = e.target.closest('button,a'); if (!b) return; const D = b.dataset;
    if (D.pr) { if (D.pr === 'new') newPr(); else if (D.pr === 'quit') quitPr(); else { cur.pr.open = 1; cur.pr.ok = 0; drawPr(); fit(); repaint(); } } else if (D.pp != null) $$(`[data-pp="${D.pp}"]`, el).forEach(x => x.setAttribute('aria-checked', x === b)); else if (D.ch) { S.ch = +D.ch; store(); catalog(); } else if (D.key) press(D.key); else if (D.set) choose(D.set, D.v); else if (D.sig != null) { cur.d.sig = +D.sig; $$('[data-sig]', el).forEach(x => x.setAttribute('aria-checked', x === b)); compute(1); keepDraft(); }
    else if (D.pick) table(D.pick); else if (D.copy != null) copy(); else if (D.look != null) look(); else if (D.keep != null) keep(); else if (D.clear != null) App.toast('清空了', '恢复', reset(0)); else if (D.eg != null) { if (same(cur.t, cur.d)) App.toast('现在就是例题的数'); else App.toast('换回例题了', '恢复', reset(1)); }
    else if (D.ask != null) { if (out) App.ask({ text: '', about: `我在解题机里算这道题：\n${out.text}\n` }); } else if (D.askq != null) App.ask({ text: $('.q', el).value.trim() });
    else if (D.all != null) { const n = $('.sv', el); n.dataset.all = n.dataset.all === '1' ? '' : '1'; saved(); }
    else if (D.open) { const k = S.keep.find(x => x.k === D.open); if (!k || !T[k.id]) return; const t = T[k.id]; S.d[k.id] = { v: Object.assign(example(t).v, k.v), u: Object.assign({}, k.u), sig: k.sig || 0, t: now() }; cur = null; store(); App.go('solve-' + k.id); }
    else if (D.drop) { const i = S.keep.findIndex(x => x.k === D.drop); if (i < 0) return; const [k] = S.keep.splice(i, 1); store(); saved(); App.toast('丢掉了', '恢复', () => { S.keep.splice(i, 0, k); store(); saved(); }); }
  }
})(typeof window !== 'undefined' ? window : globalThis);
