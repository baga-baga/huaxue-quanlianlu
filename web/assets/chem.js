/* chem.js — the chemistry core: one equilibrium solver for acids, complexes, precipitates and gases, plus a redox stage.
   No DOM. Browser: window.Chem (needs window.ChemData from chem-data.js first). Node: require('./chem.js')(require('./chem-data.js')).

   Model. Every dissolved species is a product of powers of the free concentrations of a few components (H+, metal ions,
   ligands …):  ln c_i = ln β_i + Σ ν_ij x_j,  x_j = ln [component j].  Water has activity 1, so OH- is "H to the power -1".
   Equilibrium is the minimum of the convex function  Φ(x) = Σ w_i c_i − Σ T_j x_j  under  a_s·x ≤ ln K_s  for every solid s
   (saturation). Its gradient is the mass balance; the multipliers of the active constraints are the amounts of solid.
   Convex means one answer, whatever the starting point. A log-barrier Newton walk guesses which solids are present; an active-set
   walk then makes it exact: the saturated solids are eliminated from the unknowns, the rest is solved by a damped Newton, a solid
   with a negative amount is dropped, a violated saturation is added, until neither is left. Concentrations, not activities, as in
   the textbook. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make; else root.Chem = make(root.ChemData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const LN10 = Math.LN10, F_RT = 0.05916;   // V per decade at 298.15 K (the text rounds it to 0.0592)
  const pKw = 14, KW = -pKw * LN10, HW = 55.8;   // HW: enthalpy of H2O = H+ + OH-, kJ/mol; a dH in the data belongs to the formula as written there

  /* ---------- compile the data ---------- */
  const comp = D.comp, aq = [], solids = [], gases = D.gas || [], couples = D.couple || [];
  const byId = Object.create(null);
  // "OH" may be used in a formula: it stands for −1 H and a factor Kw
  function norm(of, lgK) { const o = {}; let k = lgK * LN10; Object.keys(of).forEach(c => { if (c === 'OH') { o.H = (o.H || 0) - of.OH; k += of.OH * KW; } else o[c] = (o[c] || 0) + of[c]; }); Object.keys(o).forEach(c => { if (!comp[c]) throw new Error('unknown component ' + c); if (!o[c]) delete o[c]; }); return { of: o, lnb: k }; }
  Object.keys(comp).forEach(c => { const s = Object.assign({ id: c, of: { [c]: 1 }, lnb: 0, free: true }, comp[c]); aq.push(s); byId[c] = s; });
  D.aq.forEach(r => { const n = norm(r.of, r.lg), s = Object.assign({}, r, { of: n.of, lnb: n.lnb }); if (r.of.OH) s.dH = (r.dH || 0) + HW * r.of.OH; if (byId[s.id]) throw new Error('duplicate species ' + s.id); aq.push(s); byId[s.id] = s; });
  // solid: pK = −lg Ksp for the dissolution written with the ions in `of`;  a·x ≤ −pK·ln10 (after OH → −H)
  D.solid.forEach(r => { const o = {}; let k = -(r.pK) * LN10; Object.keys(r.of).forEach(c => { if (c === 'OH') { o.H = (o.H || 0) - r.of.OH; k -= r.of.OH * KW; } else o[c] = (o[c] || 0) + r.of[c]; }); Object.keys(o).forEach(c => { if (!comp[c]) throw new Error('unknown component ' + c + ' in ' + r.id); }); const s = Object.assign({}, r, { formula: r.of, of: o, lnK: k }); if (r.of.OH) s.dH = (r.dH || 0) - HW * r.of.OH; if (byId[s.id]) throw new Error('duplicate species ' + s.id); solids.push(s); byId[s.id] = s; });

  // gas: {id, sp: dissolved species, sat: mol/L at 1 atm}. Leaving the solution is one more saturation limit: [sp] ≤ sat
  gases.forEach(r => { const q = byId[r.sp]; if (!q) throw new Error('unknown gas species ' + r.sp); const s = Object.assign({}, r, { gas: true, of: q.of, lnK: Math.log(r.sat) - q.lnb }); if (byId[s.id]) throw new Error('duplicate species ' + s.id); solids.push(s); byId[s.id] = s; });

  // a sol: the same solid so finely divided that it stays in the water and colours it
  Object.keys(D.sol || {}).forEach(i => { const q = D.sol[i]; byId[q.id] = { id: q.id, f: q.f, nm: q.nm, of: byId[i].of, sol: i }; });

  /* ---------- small dense linear solve (Gauss with partial pivoting) ---------- */
  function solveLin(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i, m = Math.abs(A[i][i]); for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > m) { m = Math.abs(A[r][i]); p = r; }
      if (!(m > 1e-290)) return null;
      if (p !== i) { const t = A[p]; A[p] = A[i]; A[i] = t; const u = b[p]; b[p] = b[i]; b[i] = u; }
      for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; if (!f) continue; for (let c = i; c < n; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; }
    }
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= A[i][c] * b[c]; b[i] = s / A[i][i]; }
    return b.every(isFinite) ? b : null;
  }

  // Newton step −H⁻¹g for a positive definite H whose entries may differ by many powers of ten: scaled to a unit diagonal first
  function newton(H, g) {
    const n = g.length, u = new Array(n), M = [], b = new Array(n);
    for (let a = 0; a < n; a++) u[a] = H[a][a] > 1e-290 ? 1 / Math.sqrt(H[a][a]) : 1e140;
    for (let a = 0; a < n; a++) { const r = new Array(n); for (let c = 0; c < n; c++) r[c] = H[a][c] * u[a] * u[c]; r[a] = (r[a] || 1) * (1 + 1e-14); M.push(r); b[a] = -g[a] * u[a]; }
    const d = solveLin(M, b); return d && d.map((v, a) => v * u[a]);
  }

  /* ---------- equilibrium at fixed totals ----------
     T: {component: mol/L} (H relative to water: acid +, base −).  o: {temp °C, org: litres of organic phase per litre of water, no:[solid ids kept from forming], x0: warm start}
     → {c:{species: mol/L}, s:{solid: mol per litre}, x:{component: ln free}, pH, ok, it} */
  // base that is there beyond the strong acid, mol/L; ≤ 0: nothing but the water itself takes up protons
  const BASE = { NH3: 1, Ac: 1, CO3: 2, SO3: 2, S: 2, PO4: 2, SiO3: 2, B: 1, F: 1, NO2: 1, ClO: 1, Ox: 2, Y: 4, S2O3: 1, TAA: 1, Dmg: 1, FC2: 0 };
  const alkali = T => { let a = -(T.H || 0); for (const c in BASE) if (T[c] > 0) a += BASE[c] * T[c]; return a; };
  function equil(T, o) {
    let r = equil0(T, o); const hot = !!(o && o.temp >= 60), base = (o && o.no) || [];
    // solids that are too slow to appear below a certain pH (phmin; bar: {component: [mol/L, pH]} raises that limit while a masking partner is there). Such a solid comes out only until its own acid has brought the pH
    // down to that value. Taken from the highest limit down: each one is either left out or, at most one, let out in part.
    const shy = o && !hot ? alkali(T) < .8 * (T.Fe3 || 0) + 1e-5 : false, least = i => { const s = byId[i]; if (s.hyd && shy && !(o.keep && o.keep[i])) return 99; let m = s.phmin == null || hot && !s.firm || o && (o.keep && o.keep[i] || s.late && o.slow) ? -99 : s.phmin; if (s.bar) for (const c in s.bar) if (T[c] > s.bar[c][0]) m = Math.max(m, s.bar[c][1]); return m; };
    const bound = q => Object.keys(q.s).filter(i => q.pH < least(i) - 1e-6).sort((a, b) => least(b) - least(a))[0];
    const out = []; for (let id = bound(r); id && out.length < 8; id = bound(r)) {
      out.push(id); const of = byId[id].of, lim = least(id), no = base.concat(out, solids.filter(s => (s.phmin || s.bar) && s.id !== id && least(s.id) > lim).map(s => s.id)), full = r.s[id];   // at this pH those with a higher limit are not there either
      const at = (y, w) => { const N = Object.assign({}, T); for (const c in of) N[c] = (N[c] || 0) - y * of[c]; return equil0(N, Object.assign({}, o, { no, x0: w.x, act: Object.keys(w.s).filter(i => i !== id) })); };
      let e = at(0, r); if (e.pH <= lim) { r = no.length > base.length + out.length ? equil0(T, Object.assign({}, o, { no: base.concat(out), x0: e.x })) : e; continue; }
      let lo = 0, hi = full, a = e.pH - lim, b = Math.min(-1e-9, r.pH - lim), y = 0, side = 0;
      for (let k = 0; k < 24; k++) { y = (lo * b - hi * a) / (b - a); if (!(y > lo && y < hi) || k % 5 === 4) y = (lo + hi) / 2; e = at(y, e); const d = e.pH - lim; if (Math.abs(d) < 1e-4) break; if (d > 0) { lo = y; a = d; if (side === 1) b /= 2; side = 1; } else { hi = y; b = d; if (side === -1) a /= 2; side = -1; } }
      e.s[id] = y; r = e; no.forEach(i => { if (!out.includes(i) && !base.includes(i)) out.push(i); }); break;
    }
    if (out.length) { r.T = Object.assign({}, T); r.meta = out; } return r;
  }
  function equil0(T, o) {
    o = o || {};
    const tK = (o.temp == null ? 25 : o.temp) + 273.15, vh = (1 / 298.15 - 1 / tK) / 8.314e-3;   // van 't Hoff factor, kJ/mol
    const J = ['H']; Object.keys(T).forEach(c => { if (c !== 'H' && T[c] > 1e-16 && !comp[c].inert) J.push(c); });
    const n = J.length, at = {}; J.forEach((c, k) => at[c] = k);
    const has = of => { for (const c in of) if (at[c] === undefined) return false; return true; };
    const S = [], A = [];
    aq.forEach(s => { if (has(s.of)) { let l = s.lnb + (s.dH ? s.dH * vh : 0); if (s.org) { if (!(o.org > 0)) return; l += Math.log(o.org); } S.push({ s, l, j: Object.keys(s.of).map(c => at[c]), v: Object.keys(s.of).map(c => s.of[c]) }); } });
    solids.forEach(s => { if (has(s.of) && !(o.no && o.no.includes(s.id)) && !(s.hot && !(o.temp >= s.hot) && !(o.keep && o.keep[s.id])) && !(s.aged && !(o.keep && o.keep[s.id]))) A.push({ s, b: s.boil && tK > 273.15 + (s.boilT || 70) ? Math.log(s.boil) - byId[s.sp].lnb : s.lnK + (s.dH ? s.dH * vh : 0) - (s.ace ? s.ace * LN10 * (T.Ace || 0) / 13.6 : 0), j: Object.keys(s.of).map(c => at[c]), v: Object.keys(s.of).map(c => s.of[c]) }); });
    const t = J.map(c => T[c] || 0), scale = Math.max(1e-7, ...t.map(Math.abs));
    const x = new Array(n);
    const c = new Array(S.length), sl = new Array(A.length);
    const evalC = y => { let phi = 0; for (let i = 0; i < S.length; i++) { const q = S[i]; let l = q.l; for (let k = 0; k < q.j.length; k++) l += q.v[k] * y[q.j[k]]; c[i] = Math.exp(l); phi += c[i]; } for (let k = 0; k < n; k++) phi -= t[k] * y[k]; return phi; };
    const slack = y => { let m = Infinity; for (let i = 0; i < A.length; i++) { const q = A[i]; let l = q.b; for (let k = 0; k < q.j.length; k++) l -= q.v[k] * y[q.j[k]]; sl[i] = l; if (l < m) m = l; } return m; };
    // start: guess pH from the acid total, everything else dilute enough to be unsaturated
    x[0] = t[0] > 1e-7 ? Math.log(t[0]) : t[0] < -1e-7 ? KW - Math.log(-t[0]) : KW / 2;
    if (o.x0) J.forEach((k, i) => { x[i] = o.x0[k] != null && o.x0[k] > -160 && o.x0[k] < 4 ? o.x0[k] : i ? Math.log(t[i]) - 3 : x[0]; }); else for (let k = 1; k < n; k++) x[k] = Math.log(t[k]) - 2;
    if (!(o.act && o.x0)) for (let g = 0; g < 400 && slack(x) <= 1e-3; g++) for (let k = 1; k < n; k++) x[k] -= 1.5;
    let it = 0, act = o.act && o.x0 ? A.map((q, i) => i).filter(i => o.act.includes(A[i].s.id)) : null;
    if (!act) {
      let mu = scale * 1e-1; const muEnd = scale * (A.length ? 1e-9 : 1e-13);
      const bar = y => { const m = slack(y); if (!(m > 0)) return Infinity; let f = evalC(y); if (!isFinite(f)) return Infinity; for (let i = 0; i < A.length; i++) f -= mu * Math.log(sl[i]); return f; };
      for (; ;) {
        for (let k = 0; k < 60; k++) {
          it++;
          const f0 = bar(x), g = new Array(n), H = [];
          for (let a = 0; a < n; a++) { g[a] = -t[a]; H.push(new Array(n).fill(0)); }
          for (let i = 0; i < S.length; i++) { const q = S[i], ci = c[i]; if (ci < 1e-300) continue; for (let a = 0; a < q.j.length; a++) { g[q.j[a]] += q.v[a] * ci; for (let b = 0; b < q.j.length; b++) H[q.j[a]][q.j[b]] += q.v[a] * q.v[b] * ci; } }
          for (let i = 0; i < A.length; i++) { const q = A[i], w = mu / sl[i], w2 = w / sl[i]; for (let a = 0; a < q.j.length; a++) { g[q.j[a]] += q.v[a] * w; for (let b = 0; b < q.j.length; b++) H[q.j[a]][q.j[b]] += q.v[a] * q.v[b] * w2; } }
          for (let a = 0; a < n; a++) if (H[a][a] < Math.abs(g[a]) / 8) H[a][a] = Math.abs(g[a]) / 8;   // far too dilute: walk, do not leap
          const d = newton(H, g); if (!d) break;
          let big = 0, dec = 0; for (let a = 0; a < n; a++) { big = Math.max(big, Math.abs(d[a])); dec += g[a] * d[a]; }
          let st = big > 6 ? 6 / big : 1; const y = new Array(n);
          for (let l = 0; l < 50; l++) { for (let a = 0; a < n; a++) y[a] = x[a] + st * d[a]; const f = bar(y); if (f <= f0 + 1e-4 * st * dec + 1e-15 * Math.abs(f0)) break; st *= .5; }
          for (let a = 0; a < n; a++) x[a] = y[a];
          if (big * st < 1e-3) break;
        }
        if (mu <= muEnd) break; mu = Math.max(muEnd, mu * (A.length ? 1e-2 : 1e-13));
      }
      slack(x); act = A.map((q, i) => i).filter(i => mu / sl[i] > scale * 1e-7 || sl[i] < 1e-7);
      for (let a = 1; a < n; a++) if (!(x[a] > Math.log(t[a]) - 160)) x[a] = Math.log(t[a]) - 3;
    }

    /* the saturated solids `act` held exactly saturated: each fixes one unknown (x_p = k_p − Σ e_pf x_f), what is left is the same
       kind of problem in the free unknowns. Returns {x, n: amounts of the solids} or {dep: [solid, combination of the others]} */
    const fixed = (W, x0) => {
      const R = W.map(i => { const r = new Array(n).fill(0); A[i].j.forEach((k, a) => { r[k] = A[i].v[a]; }); return { r, b: A[i].b, m: W.map(q => q === i ? 1 : 0) }; }), piv = [];
      for (let z = 0; z < R.length; z++) {
        let k = -1, m = 1e-9; for (let a = 1; a < n; a++) if (!piv.includes(a) && Math.abs(R[z].r[a]) > m) { m = Math.abs(R[z].r[a]); k = a; } if (k < 0 && Math.abs(R[z].r[0]) > 1e-9 && !piv.includes(0)) k = 0;
        if (k < 0) return { dep: [z, R[z].m] };
        const f = R[z].r[k]; R[z].r = R[z].r.map(v => v / f); R[z].b /= f; R[z].m = R[z].m.map(v => v / f);
        for (let y = 0; y < R.length; y++) if (y !== z && R[y].r[k]) { const g = R[y].r[k]; R[y].r = R[y].r.map((v, a) => { const w = v - g * R[z].r[a]; return Math.abs(w) < 1e-12 ? 0 : w; }); R[y].b -= g * R[z].b; R[y].m = R[y].m.map((v, a) => v - g * R[z].m[a]); }
        piv.push(k);
      }
      const free = []; for (let a = 0; a < n; a++) if (!piv.includes(a)) free.push(a); const F = free.length;
      const tr = free.map(f => { let v = t[f], m = Math.abs(v); R.forEach((r, z) => { const u = r.r[f] * t[piv[z]]; v -= u; m = Math.max(m, Math.abs(u)); }); return Math.abs(v) < 1e-14 * m ? 0 : v; });
      const q = S.map(s => { let l = s.l; const v = new Array(F).fill(0); s.j.forEach((k, a) => { const z = piv.indexOf(k); if (z < 0) v[free.indexOf(k)] += s.v[a]; else { l += s.v[a] * R[z].b; for (let f = 0; f < F; f++) v[f] -= s.v[a] * R[z].r[free[f]]; } }); const j = [], w = []; v.forEach((u, f) => { if (Math.abs(u) > 1e-12) { j.push(f); w.push(u); } }); return { l, j, v: w }; });
      const e = new Array(S.length), phi = z => { let p = 0; for (let i = 0; i < q.length; i++) { let l = q[i].l; for (let a = 0; a < q[i].j.length; a++) l += q[i].v[a] * z[q[i].j[a]]; e[i] = Math.exp(l); p += e[i]; } for (let f = 0; f < F; f++) p -= tr[f] * z[f]; return p; };
      const z = free.map(f => x0[f]); let ok = !F, p0 = phi(z), near = 0;
      for (let k = 0; k < 200 && F; k++) {
        it++; const g = tr.map(v => -v), sum = tr.map(Math.abs), H = []; for (let f = 0; f < F; f++) H.push(new Array(F).fill(0));
        for (let i = 0; i < q.length; i++) { const ci = e[i]; if (ci < 1e-300) continue; const { j, v } = q[i]; for (let a = 0; a < j.length; a++) { const u = v[a] * ci; g[j[a]] += u; sum[j[a]] += Math.abs(u); for (let b = 0; b < j.length; b++) H[j[a]][j[b]] += u * v[b]; } }
        let w = 0; for (let f = 0; f < F; f++) if (sum[f] > 0) w = Math.max(w, Math.abs(g[f]) / sum[f]);
        for (let f = 0; f < F; f++) if (H[f][f] < Math.abs(g[f]) / 8) H[f][f] = Math.abs(g[f]) / 8;   // far too dilute: walk, do not leap
        const d = newton(H, g); if (!d) break; let big = 0, dec = 0; for (let f = 0; f < F; f++) { big = Math.max(big, Math.abs(d[f])); dec += g[f] * d[f]; }
        if (w < 1e-13 || big < 1e-12 || near > 6 && w < 1e-9) { ok = true; if (big < 1e-3) for (let f = 0; f < F; f++) z[f] += d[f]; break; }
        let st = big > 8 ? 8 / big : 1; const y = new Array(F), at = s => { for (let f = 0; f < F; f++) y[f] = z[f] + s * d[f]; return phi(y); };
        // so close to the minimum that Φ can no longer tell better from worse: plain Newton steps
        if (-dec < 1e-10 * Math.abs(p0) || -dec < 1e-300) near++;
        else { let p = at(st); if (p <= p0 && k < 60 && big > .5) for (let u = 0; u < 6; u++) { const p2 = at(st * 2); if (p2 < p) { p = p2; st *= 2; } else break; } else for (let l = 0; l < 50 && !(p <= p0 + 1e-4 * st * dec + 4e-16 * Math.abs(p0)); l++) { st *= .5; p = at(st); } }
        for (let f = 0; f < F; f++) z[f] += st * d[f]; p0 = phi(z);
      }
      const X = new Array(n); free.forEach((f, a) => { X[f] = z[a]; }); piv.forEach((p, r) => { let v = R[r].b; for (let f = 0; f < F; f++) v -= R[r].r[free[f]] * z[f]; X[p] = v; });
      phi(z); let N = []; if (W.length) { const M = piv.map(p => W.map(i => { const k = A[i].j.indexOf(p); return k < 0 ? 0 : A[i].v[k]; })), r = piv.map(p => { let v = t[p]; for (let i = 0; i < S.length; i++) { const k = S[i].j.indexOf(p); if (k >= 0) v -= S[i].v[k] * e[i]; } return v; }); N = solveLin(M, r) || []; }
      return { x: X, n: N, ok };
    };
    let ns = {}, good = false, best = null; const seen = {};
    for (let k = 0; k < 120; k++) {
      const key = act.slice().sort((a, b) => a - b).join(); seen[key] = (seen[key] || 0) + 1;
      const r = fixed(act, best || x);
      if (r.dep) { const w = r.dep[1], j = r.dep[0]; let out = -1, m = Infinity; w.forEach((v, i) => { if (i !== j && v < 0) { const h = Math.max(0, (act.amt && act.amt[act[i]]) || 0) / -v; if (h < m) { m = h; out = i; } } }); const amt = act.amt; act = act.filter((v, i) => i !== (out < 0 ? j : out)); act.amt = amt; continue; }
      best = r.x; if (!r.ok && k > 40) break;
      let low = -scale * 1e-13, drop = -1; r.n.forEach((v, i) => { if (v < low) { low = v; drop = i; } });
      if (drop >= 0) { act = act.filter((v, i) => i !== drop); continue; }
      slack(best); let over = -1, m = -1e-9; for (let i = 0; i < A.length; i++) if (!act.includes(i) && sl[i] < m) { m = sl[i]; over = i; }
      if (over < 0) { good = r.ok; for (let a = 0; a < n; a++) x[a] = best[a]; act.forEach((i, z) => { if (r.n[z] > 0) ns[A[i].s.id] = r.n[z]; }); break; }
      const amt = {}; act.forEach((i, z) => { amt[i] = r.n[z]; }); act = act.concat(over); act.amt = amt;
    }
    if (!good && o.act) { const q = Object.assign({}, o); delete q.act; delete q.x0; return equil0(T, q); }
    if (!good && best) for (let a = 0; a < n; a++) x[a] = best[a];
    evalC(x);
    const out = { c: {}, s: ns, x: {}, pH: -x[0] / LN10, ok: good, it, T: Object.assign({}, T) };
    S.forEach((q, i) => { out.c[q.s.id] = c[i]; }); J.forEach((k, i) => { out.x[k] = x[i]; });
    Object.keys(T).forEach(k => { if (comp[k].inert && T[k] > 0) out.c[k] = T[k]; });
    let worst = 0; J.forEach((k, a) => { let v = -t[a]; for (let i = 0; i < S.length; i++) { const z = S[i].j.indexOf(a); if (z >= 0) v += S[i].v[z] * c[i]; } for (const id in ns) v += (byId[id].of[k] || 0) * ns[id]; worst = Math.max(worst, Math.abs(v) / scale); }); out.res = worst;
    return out;
  }

  /* ---------- redox: half reactions and which pairs really react ----------
     couple: {id, ox:{species:k}, red:{species:k}, n, h, E0}  for  ox + h H+ + n e- → red + water, written with the species of
     the usual tables. Here each is turned into components once; the formation constants go into E0.
     Whether a pair reacts at a useful speed is kinetics, which no constant tells: D.rx[oxidant couple][reductant couple] is a
     list of conditions {heat, ph:[lo,hi], min:{component: mol/L}, max:{…}, cat:{…}, slow: seconds (gone when hot), lag: seconds even when hot,
     with: a solid that must be there, no: one that must not, last: 1 after the others, −1 before them}.
     No entry, no reaction. */
  const cp = Object.create(null);
  couples.forEach(k => {
    let q = 0, h = k.h || 0; const side = (m, sg) => { const o = {}; Object.keys(m).forEach(id => { const s = byId[id]; if (!s) throw new Error('couple ' + k.id + ': unknown species ' + id); q += sg * m[id] * s.lnb; Object.keys(s.of).forEach(c => { if (c === 'H') h += sg * m[id] * s.of.H; else o[c] = (o[c] || 0) + m[id] * s.of[c]; }); }); return o; };
    const ox = side(k.ox, 1), red = side(k.red, -1);   // H inside a species on the oxidised side counts as H+ taken up
    cp[k.id] = { id: k.id, k, ox, red, n: k.n, h, E0: k.E0 + F_RT / k.n * q / LN10 };
  });
  const lnA = (r, c) => comp[c].phase ? 0 : comp[c].inert ? Math.log(Math.max(r.T[c] || 0, 1e-100)) : (r.x[c] != null ? r.x[c] : -230);   // −230: not there at all
  function potential(k, r) { if (typeof k === 'string') k = cp[k]; let q = 0; for (const c in k.ox) q += k.ox[c] * lnA(r, c); for (const c in k.red) q -= k.red[c] * lnA(r, c); return k.E0 + F_RT / k.n * (q / LN10 - k.h * r.pH); }
  const gcd = (a, b) => b ? gcd(b, a % b) : a, here = (r, m) => Object.keys(m).every(c => (r.T[c] || 0) > 1e-9);
  // every reaction (redox pair or an entry of D.extra) that could run now: {key, dT, drive(eq), slow, A, B, a, b}
  function processes(r, o) {
    const out = [], rx = D.rx || {}, hot = o.temp >= 60;
    const klass = t => t < 1 ? 0 : t < 6 ? 1 : t < 15 ? 2 : t < 50 ? 3 : 4, pass = g => !(g.heat && !hot) && !(g.with && !(r.s[g.with] > 1e-9)) && !(g.no && r.s[g.no] > 1e-9) && !(g.max && Object.keys(g.max).some(c => (r.T[c] || 0) > g.max[c])) && !(g.ph && (r.pH < g.ph[0] || r.pH > g.ph[1])) && !(g.min && Object.keys(g.min).some(c => (r.T[c] || 0) < g.min[c])) && !(g.cat && Object.keys(g.cat).some(c => (r.T[c] || 0) < g.cat[c]));
    for (const a in rx) {
      const A = cp[a]; if (!A) throw new Error('rx: unknown couple ' + a); if (!here(r, A.ox)) continue;
      for (const b in rx[a]) {
        const B = cp[b]; if (!B) throw new Error('rx: unknown couple ' + b); if (!here(r, B.red)) continue;
        const g = rx[a][b].find(pass); if (!g) continue;
        const d = potential(A, r) - potential(B, r); if (!(d > 1e-3)) continue;
        const m = gcd(A.n, B.n), na = B.n / m, nb = A.n / m, dT = {}, put = (q, f) => { for (const c in q) dT[c] = (dT[c] || 0) + f * q[c]; };
        put(A.ox, -na); put(A.red, na); put(B.red, -nb); put(B.ox, nb); dT.H = (dT.H || 0) - na * A.h + nb * B.h;
        // a reaction bound to a pH window stops at its edge (acid used up: too slow to go on)
        const lo = g.ph && dT.H > 0 ? g.ph[0] : -9, hi = g.ph && dT.H < 0 ? g.ph[1] : 99, drive = e => Math.min(potential(A, e) - potential(B, e), .2 * (e.pH - lo), .2 * (hi - e.pH));
        const p = { key: a + '|' + b, A, B, a: na, b: nb, dT, d, slow: g.lag || (hot ? 0 : g.slow || 0), last: g.last, max: g.cap, cap: g.cap, drive };
        if (Object.keys(dT).some(c => dT[c] > 0 && c !== 'H' && !(r.T[c] > 0))) {   // a product is missing yet: judge by the potentials after one per cent of conversion
          let max = Infinity; for (const c in dT) if (c !== 'H' && dT[c] < 0) max = Math.min(max, (r.T[c] || 0) / -dT[c]); if (!(max > 0) || !isFinite(max)) continue;
          const N = Object.assign({}, r.T); for (const c in dT) N[c] = (N[c] || 0) + .01 * max * dT[c]; const e = equil(N, Object.assign({}, o, { x0: r.x, act: Object.keys(r.s) })); p.d = potential(A, e) - potential(B, e); if (!(drive(e) > 1e-3)) continue;
        } else if (!(drive(r) > 1e-3)) continue;
        out.push(p);
      }
    }
    (D.extra || []).forEach(x => { if (!here(r, x.from) || !pass(x) || x.solid && !(r.s[x.solid] > 1e-9)) return; const dT = {}; for (const c in x.from) dT[c] = -x.from[c]; for (const c in x.to) dT[c] = (dT[c] || 0) + x.to[c]; const drive = x.acid ? e => x.ph[1] + .3 - e.pH : () => 1; out.push({ key: x.id, x, dT, d: drive(r), slow: x.lag || (hot ? 0 : x.slow || 0), max: x.solid ? r.s[x.solid] : Infinity, drive }); });
    return out.sort((p, q) => klass(p.slow) - klass(q.slow) || (p.last || 0) - (q.last || 0) || q.d - p.d);
  }
  // one reaction run to equilibrium, or until something is used up; returns the new totals
  function react(p, T, r, o) {
    const dT = p.dT; let max = p.max || Infinity; for (const c in dT) if (c !== 'H' && dT[c] < 0) max = Math.min(max, (T[c] || 0) / -dT[c]);
    if (!(max > 0) || !isFinite(max)) return null;
    let x0 = r.x, act = Object.keys(r.s);
    const at = z => { const xi = max * z, N = Object.assign({}, T); for (const c in dT) { N[c] = (N[c] || 0) + xi * dT[c]; if (c !== 'H' && N[c] < 1e-17) N[c] = 0; } const e = equil(N, Object.assign({}, o, { x0, act })); if (e.ok) { x0 = e.x; act = Object.keys(e.s); } return { N, e, xi, d: p.drive(e) }; };
    const f = s => 1 / (1 + Math.pow(10, -s)), hi = at(1 - 1e-12); if (hi.d > 0) return Object.assign(at(1), { full: true });
    let lo = -13, up = 12, dl = p.d, du = hi.d, best = hi, side = 0;   // regula falsi (Illinois) on logit(extent)
    for (let k = 0; k < 40; k++) {
      let m = k % 4 === 3 ? (lo + up) / 2 : (lo * du - up * dl) / (du - dl); if (!(m > lo && m < up)) m = (lo + up) / 2;
      const y = at(f(m)); best = y; if (Math.abs(y.d) < 1e-6) break;
      if (y.d > 0) { lo = m; dl = y.d; if (side === 1) du /= 2; side = 1; } else { up = m; du = y.d; if (side === -1) dl /= 2; side = -1; }
      if (up - lo < 1e-8) break;
    }
    return Object.assign(best, { full: false });
  }

  /* ---------- a vessel and what it settles to ----------
     vessel: {V: litres of water, T: {component: mol}, temp: °C, org: litres of CCl4, keep: {solid: 1} formed while hot}
     settle(v, {slow}) changes v.T in place (redox products, gas gone) and returns the state:
     {eq, n:{species or solid: mol}, gas:{id: mol}, redox:[{A,B,a,b,xi}], pending:[{key, after}], V, temp} */
  const vessel = o => Object.assign({ V: 0, T: {}, temp: 25, org: 0, keep: {} }, o);
  const reag = id => typeof id === 'string' ? D.reagent.find(r => r.id === id) : id;
  const conc = v => { const c = { H: 0 }; Object.keys(v.T).forEach(k => { c[k] = v.T[k] / v.V; }); return c; };
  function add(v, id, amt) {   // amt: millilitres of a solution, grams of a solid
    const rg = reag(id); if (!rg) throw new Error('unknown reagent ' + id);
    if (rg.org) { v.org += amt / 1000; return v; }
    const f = rg.pure ? amt / rg.g : amt / 1000; Object.keys(rg.of).forEach(c => { v.T[c] = (v.T[c] || 0) + rg.of[c] * f; }); if (!rg.pure) v.V += amt / 1000;
    return v;
  }
  function amounts(v, e, written) {   // mol of everything; written: in the form a textbook equation uses (D.as, lumped species taken apart)
    const n = {}, W = written ? Object.assign({}, D.as) : {}; if (written) (D.asIf || []).forEach(q => { if ((e.c[q.c] || 0) >= q.min) delete W[q.id]; if ((e.c[q.c] || 0) >= q.min && q.to) W[q.id] = q.to; }); const put = (id, q) => { if (W[id]) for (const c in W[id]) put(c, q * W[id][c]); else n[id] = (n[id] || 0) + q; };
    for (const id in e.c) { const q = e.c[id] * v.V; if (written && byId[id].lump) for (const c in byId[id].of) put(c, q * byId[id].of[c]); else put(id, q); }
    for (const id in e.s) { const q = e.s[id] * v.V; if (written && byId[id].lump) for (const c in byId[id].of) put(c, q * byId[id].of[c]); else put(id, q); } return n;
  }
  function settle(v, opt) {
    if (!(v.V > 0)) return { eq: null, n: Object.assign({}, v.T), w: Object.assign({}, v.T), gas: {}, redox: [], pending: [], V: 0, temp: v.temp };
    const o = Object.assign({ temp: v.temp, org: v.org ? v.org / v.V : 0, keep: v.keep }, opt), log = {}, gas = {}, skip = {}; let pending = [];
    /* co2: some carbon dioxide out of the air */ const T0 = conc(v), AIR = 2; let co2 = 0; if (o.air) T0.O2 = (T0.O2 || 0) + AIR; let T = T0, e = equil(T, o.warm ? Object.assign({}, o, { x0: o.warm.x, act: Object.keys(o.warm.s) }) : o);   // o.warm: the state before, a good place to start; o.air: open to the air, oxygen never runs out
    for (let k = 0; k < 40; k++) {
      let moved = false;
      for (const id in e.s) if (byId[id].gas && e.s[id] > 1e-9 && !(o.air && id === 'O2g')) { gas[id] = (gas[id] || 0) + e.s[id] * v.V; const q = byId[id].of; for (const c in q) T[c] -= e.s[id] * q[c]; moved = true; }
      if (moved) e = equil(T, o);
      let T1 = T, e1 = e, back = null; if (o.redox !== false) for (const id in D.frozen || {}) if (e.s[id] > 1e-9 && Object.keys(D.frozen[id]).some(c => (T[c] || 0) < D.frozen[id][c])) { back = back || {}; for (const c in byId[id].of) back[c] = (back[c] || 0) + e.s[id] * byId[id].of[c]; }
      if (back) { T1 = Object.assign({}, T); for (const c in back) { T1[c] -= back[c]; if (c !== 'H' && T1[c] < 1e-15) T1[c] = 0; } e1 = equil(T1, o); }
      const ps = o.redox === false ? [] : processes(e1, o); let did = false; pending = [];
      for (const p of ps) {
        if (p.slow && !o.slow) { pending.push({ key: p.key, after: p.slow }); continue; }
        if (skip[p.key] > (p.cap ? 0 : 6)) continue; const w = react(p, T1, e1, o); skip[p.key] = (skip[p.key] || 0) + 1; if (!w || !(w.xi > 1e-9)) continue;
        const l = log[p.key] || (log[p.key] = { key: p.key, A: p.A && p.A.id, B: p.B && p.B.id, a: p.a, b: p.b, xi: 0, d0: p.d, note: p.x && p.x.note }); l.xi += w.xi * v.V; l.full = w.full; T = w.N; e = w.e; if (back) { T = Object.assign({}, T); for (const c in back) T[c] = (T[c] || 0) + back[c]; e = equil(T, o); } did = true; break;
      }
      if (!did && !moved) break;
    }
    let used = 0; if (o.air) { used = Math.max(0, AIR - (T.O2 || 0)) * v.V; T = Object.assign({}, T, { O2: 0 }); delete T.O2; e = equil(T, o); if (!Object.keys(log).length && e.pH > 8.2) { co2 = 8e-6; T.CO3 = (T.CO3 || 0) + co2 / v.V; T.H += 2 * co2 / v.V; e = equil(T, o); } }
    Object.keys(T).forEach(c => { v.T[c] = T[c] * v.V; }); if (o.air) delete v.T.O2; for (const id in e.s) if (byId[id].hot || byId[id].aged || byId[id].hyd) v.keep[id] = 1; if (o.slow || o.temp >= 50) solids.forEach(s => { if (s.aged && e.s[s.aged] > 1e-9) v.keep[s.id] = 1; });
    const sol = colloid(v, e, o); if (sol) v.keep.sol = 1; else if (v.keep.sol) delete v.keep.sol;
    const as = n => { if (sol && n[sol]) { n[D.sol[sol].id] = n[sol]; delete n[sol]; } return n; };
    return { eq: e, n: as(amounts(v, e)), w: as(amounts(v, e, 1)), gas, air: used, co2, redox: Object.values(log), pending, V: v.V, temp: v.temp, sol };
  }

  /* D.sol: {solid: {id: the name it goes by while finely divided, hot, ph, max (mol/L), I (ionic strength it stands), ion (mol/L of a doubly charged counter-ion)}} */
  function colloid(v, e, o) {
    for (const id in D.sol || {}) {
      const q = D.sol[id], n = e.s[id]; if (!(n > 1e-6) || n > q.max || e.pH < q.ph[0] || e.pH > q.ph[1] || Object.keys(e.s).some(i => i !== id && !byId[i].gas && e.s[i] > VIS)) continue; if (q.hot ? !(v.temp >= q.hot || v.keep.sol) : o && (o.slow || v.temp >= 60) || v.keep.gel) { if (!q.hot) v.keep.gel = 1; continue; }
      let I = 0, two = 0; for (const c in e.c) { const z = byId[c].z || 0; I += .5 * e.c[c] * z * z; if (z < -1 && q.ion) two += e.c[c]; } if (I > q.I || q.ion && two > q.ion) continue; return id;
    } return null;
  }

  /* the hands of the bench. copy: an independent vessel. take: draws ml out of a shaken vessel (what is left stays in v). split: the
     centrifuge → {liq, sol}, the clear liquid and the solid still wet with WET litres of pure water; v itself is not changed. */
  const WET = 2e-4, copy = v => ({ V: v.V, T: Object.assign({}, v.T), temp: v.temp, org: v.org, keep: Object.assign({}, v.keep), last: v.last });
  function take(v, ml) { const f = v.V > 0 ? Math.min(1, ml / 1000 / v.V) : 0, w = copy(v); w.last = null; w.V = v.V * f; v.V -= w.V; w.org = v.org * f; v.org -= w.org; for (const c in v.T) { w.T[c] = v.T[c] * f; v.T[c] -= w.T[c]; } if (v.V > 0) v.last = settle(v, { redox: false }); if (w.V > 0) w.last = settle(w, { redox: false }); return w; }
  function split(v) {
    const e = v.V > 0 && equil(conc(v), { temp: v.temp, org: v.org ? v.org / v.V : 0, keep: v.keep }), liq = copy(v), sol = Object.assign(copy(v), { V: WET, T: { H: 0 }, org: 0 }); if (!e) return { liq, sol };
    liq.T = { H: 0 }; for (const id in e.c) for (const c in byId[id].of) liq.T[c] = (liq.T[c] || 0) + e.c[id] * v.V * byId[id].of[c];
    const fine = colloid(v, e, null); for (const id in e.s) { const to = id === fine ? liq : sol; for (const c in byId[id].of) to.T[c] = (to.T[c] || 0) + e.s[id] * v.V * byId[id].of[c]; } for (const c in v.T) if (comp[c] && comp[c].phase) { sol.T[c] = v.T[c]; delete liq.T[c]; }
    liq.last = settle(liq, { redox: false }); sol.last = settle(sol, { redox: false }); return { liq, sol };
  }

  /* ---------- net ionic equations read off from what really changed ----------
     before, after: {species: mol} (gas included in after). Peel off the largest balanced reaction, subtract it, repeat.
     Each result: {l:[[k,id]…], r:[[k,id]…], xi: mol}. 'H2O' may appear on either side. */
  const parsed = {};
  function atoms(f) {   // formula string → {element: count, '±': charge}
    if (parsed[f]) return parsed[f]; const o = {}; let s = f.replace('(胶体)', '').replace(/\\cdot|·/g, '+').replace(/_\{?(\d+)\}?/g, '$1'); const ch = s.match(/\^\{?(\d*)([+-])\}?(?=$|\+|_\{)/); let z = 0; if (ch) { z = (ch[1] ? +ch[1] : 1) * (ch[2] === '+' ? 1 : -1); s = s.replace(ch[0], ''); }
    s.split('+').forEach(part => { const m = part.match(/^(\d+)(.*)$/), k = m ? +m[1] : 1, st = [{}]; const re = /([A-Z](?=[a-z]{3})|[A-Z][a-z]?|[a-z]{3,}|[\u4e00-\u9fff]+)(\d*)|([([])|([)\]])(\d*)/g; let q; while ((q = re.exec(m ? m[2] : part))) { if (q[1]) st[st.length - 1][q[1]] = (st[st.length - 1][q[1]] || 0) + (q[2] ? +q[2] : 1); else if (q[3]) st.push({}); else { const t = st.pop(), u = st[st.length - 1]; for (const a in t) u[a] = (u[a] || 0) + t[a] * (q[5] ? +q[5] : 1); } } for (const a in st[0]) o[a] = (o[a] || 0) + k * st[0][a]; });
    o['±'] = z; return parsed[f] = o;
  }
  // charge and make-up from the component list, so that it also works for species without a chemical formula (indicators …)
  const make = id => id === 'H2O' ? { of: { W: 1 } } : byId[id];
  function nullVec(cols) {   // one-dimensional null space of a matrix given by columns ({row: value}); null if not exactly 1-D
    const rowsK = [...new Set(cols.flatMap(c => Object.keys(c)))], M = rowsK.map(k => cols.map(c => c[k] || 0)), n = cols.length, piv = []; let r = 0;
    for (let c = 0; c < n && r < M.length; c++) { let p = -1, m = 1e-9; for (let i = r; i < M.length; i++) if (Math.abs(M[i][c]) > m) { m = Math.abs(M[i][c]); p = i; } if (p < 0) continue;[M[r], M[p]] = [M[p], M[r]]; const d = M[r][c]; for (let j = 0; j < n; j++) M[r][j] /= d; for (let i = 0; i < M.length; i++) if (i !== r && Math.abs(M[i][c]) > 1e-12) { const f = M[i][c]; for (let j = 0; j < n; j++) M[i][j] -= f * M[r][j]; } piv.push(c); r++; }
    if (piv.length !== n - 1) return null; const free = [...Array(n).keys()].find(c => !piv.includes(c)), v = new Array(n).fill(0); v[free] = 1; piv.forEach((c, i) => { v[c] = -M[i][free]; });
    for (let k = 1; k <= 60; k++) if (v.every(a => Math.abs(a * k - Math.round(a * k)) < 1e-6)) return v.map(a => Math.round(a * k)); return null;
  }
  // Σ base·cols + Σ x·ex = 0 solved exactly for x; null when there is no exact or no unique answer
  function solveFor(cols, base, ex) {
    const rows = [...new Set(cols.concat(ex).flatMap(c => Object.keys(c)))], n = ex.length, M = rows.map(k => ex.map(c => c[k] || 0).concat(-cols.reduce((t, c, i) => t + base[i] * (c[k] || 0), 0))); let r = 0;
    for (let c = 0; c < n; c++) { let p = -1, m = 1e-9; for (let i = r; i < M.length; i++) if (Math.abs(M[i][c]) > m) { m = Math.abs(M[i][c]); p = i; } if (p < 0) return null;[M[r], M[p]] = [M[p], M[r]]; const d = M[r][c]; for (let j = c; j <= n; j++) M[r][j] /= d; for (let i = 0; i < M.length; i++) if (i !== r && M[i][c]) { const f = M[i][c]; for (let j = c; j <= n; j++) M[i][j] -= f * M[r][j]; } r++; }
    return M.slice(n).every(a => Math.abs(a[n]) < 1e-6) ? M.slice(0, n).map(a => a[n]) : null;
  }
  const dye = id => /_\{[\u4e00-\u9fff]/.test(byId[id].f || '');   // an acid-base indicator: only a label, nothing an equation could be balanced with
  const change = (before, after) => { const d = {}; new Set([...Object.keys(before), ...Object.keys(after)]).forEach(id => { if (byId[id] && !dye(id)) { const q = (after[id] || 0) - (before[id] || 0), k = byId[id].org ? Object.keys(byId[id].of)[0] : id; if (q) d[k] = (d[k] || 0) + q; } }); for (const k in d) if (Math.abs(d[k]) < 1e-15) delete d[k]; return d; };
  const col = id => id === 'H2O' ? { H: 2, O: 1 } : atoms(byId[id].f);
  /* a redox step whose extent is known is written first, with the forms its elements were taken from and ended up in; the rest
     (precipitation, neutralisation) is left in d. Returns null when an intermediate has already gone on to something else. */
  function redoxAll(p, d, pH) {
    const A = cp[p.A], B = cp[p.B];
    for (const [m, other] of [[B.red, B.ox], [A.ox, A.red]]) {
      const c = Object.keys(m).find(c => !(c in other) && c !== 'H'); if (!c) continue;
      const L = Object.keys(d).filter(i => byId[i].of[c] && d[i] < 0).map(i => [i, -d[i] * byId[i].of[c]]), tot = L.reduce((t, x) => t + x[1], 0), M = L.filter(x => x[1] > tot * .06);
      if (M.length < 2 || !M.some(x => kind(x[0]) === 's')) continue;
      const s = M.reduce((t, x) => t + x[1], 0), out = []; for (const [i, a] of M) { const q = redoxEq(Object.assign({}, p, { xi: p.xi * a / s, pick: { [c]: i } }), d, pH); if (!q) return null; out.push(q); } return out;
    }
    const q = redoxEq(p, d, pH); return q && [q];
  }
  function redoxEq(p, d, pH) {
    const A = cp[p.A], B = cp[p.B], seed = [], amt = [], n = [[A.ox, A.red, -p.a], [A.red, A.ox, p.a], [B.red, B.ox, -p.b], [B.ox, B.red, p.b]];
    for (const [m, other, k] of n) for (const c in m) {
      if (c in other || c === 'H') continue; const sg = Math.sign(k), need = Math.abs(k) * m[c] * p.xi, L = Object.keys(d).filter(i => byId[i].of[c] && Math.sign(d[i]) === sg).sort((x, y) => Math.abs(d[y]) * byId[y].of[c] - Math.abs(d[x]) * byId[x].of[c]);
      if (!L.length) return null; let i = sg < 0 && p.pick && p.pick[c] || L[0]; const sum = L.reduce((t, x) => t + Math.abs(d[x]) * byId[x].of[c], 0); if (sum < need * .6) return null;
      if (sg > 0 && kind(i) === 'aq' && i !== c && kind(c) === 'aq' && !(A.id === 'I2/I' && B.id === 'Fe3/Fe2') && Object.keys(byId[i].of).some(x => x === 'PO4' || x === 'F' || x === 'SCN')) i = c;
      if (sg > 0 && kind(i) === 's' && !comp[i]) { const w = L.find(x => kind(x) === 'aq' && d[x] * byId[x].of[c] > sum * .4); if (w) i = w; }
      const at = seed.indexOf(i), n1 = need / byId[i].of[c] * sg; if (at < 0) { seed.push(i); amt.push([i, n1]); } else if (byId[i].free || k !== n[0][2] && k !== n[1][2] || Object.keys(m).length === 1) amt[at][1] += n1;
    }
    const pool = Object.keys(d).filter(i => !seed.includes(i) && i !== 'H' && i !== 'OH' && Math.abs(d[i]) > p.xi * .2).sort((x, y) => Math.abs(d[y]) - Math.abs(d[x])), first = pH > 9.5 ? ['OH'] : ['H'], last = pH < 7 ? ['H', 'OH'] : ['OH', 'H'];
    const base = seed.map((x, i) => amt[i][1] / p.xi);   // per unit of reaction, exact
    for (const extra of [[], ...first.map(x => [x]), ...pool.slice(0, 5).map(x => [x]), ...last.map(x => [x]), ...pool.slice(0, 5).flatMap((x, i) => last.concat(pool.slice(i + 1, 5)).map(y => [x, y]))]) {
      const ex = extra.concat('H2O'), q = solveFor(seed.map(col), base, ex.map(col)); if (!q || extra.some((x, i) => Math.abs(q[i]) < 1e-9)) continue;
      if (extra.some((x, i) => x !== 'H' && x !== 'OH' && Math.sign(q[i]) !== Math.sign(d[x]))) continue; if (pH >= 6.5 && pH <= 9.5 && extra.length === 1 && extra[0] === 'H' && (q[0] < 0 || p.basic) && !p.h) { p = Object.assign({}, p, { h: 1 }); const w = solveFor(seed.map(col), base, ['OH', 'H2O'].map(col)); if (w) { ex[0] = 'OH'; q[0] = w[0]; q[1] = w[1]; } }
      const S = seed.concat(ex), all = base.concat(q); let k = 1; while (k <= 60 && !all.every(a => Math.abs(a * k - Math.round(a * k)) < 1e-6)) k++; if (k > 60) continue;
      let v = all.map(a => Math.round(a * k)); const g = v.reduce((a, b) => gcd(Math.abs(b), a), 0) || 1; v = v.map(a => a / g);
      const xi = p.xi * g / k, l = [], r = []; S.forEach((x, i) => { const c = v[i]; if (c < 0) l.push([-c, x]); else if (c > 0) r.push([c, x]); if (x !== 'H2O') { d[x] = (d[x] || 0) - c * xi; if (Math.abs(d[x]) < 1e-12) delete d[x]; } }); return { l, r, xi };
    }
    return null;
  }
  function explain(id, d) {
    if (!(Math.abs(d[id]) > 1e-9)) return null; const S = [id], ids = Object.keys(d).filter(i => i !== id && Math.abs(d[i]) > .05 * Math.abs(d[id])).sort((a, b) => (kind(b) === 's') - (kind(a) === 's') || Math.abs(d[b]) - Math.abs(d[a]));
    for (const i of ids) {
      S.push(i); if (S.length > 9) return null; const v = nullVec(S.concat('H2O').map(col)); if (!v) continue; const sg = Math.sign(v[0] || 0) === Math.sign(d[id]) ? 1 : -1;
      if (!v[0] || !S.every((s, k) => !v[k] || Math.sign(v[k] * sg) === Math.sign(d[s]))) { S.pop(); continue; }
      let xi = Infinity; const l = [], r = []; S.concat('H2O').forEach((s, k) => { const c = v[k] * sg; if (!c) return; if (s !== 'H2O') xi = Math.min(xi, d[s] / c); if (c < 0) l.push([-c, s]); else r.push([c, s]); }); return { l, r, xi };
    } return null;
  }
  function netEq(d, lim) {
    const ab = f => Math.max(0, ...Object.keys(d).filter(f).map(i => Math.abs(d[i]))), acid = i => i !== 'H' && i !== 'OH' && i !== 'NH3' && i !== 'NH4', out = []; let top = ab(acid); if (!(top > 1e-8)) top = ab(() => true); if (!(top > 1e-9)) return out;
    const wt = i => Math.abs(d[i]) * (kind(i) === 's' ? 4 : 1);   // what precipitates or dissolves is explained first
    for (let round = 0; round < (lim || 5); round++) {
      const ids = Object.keys(d).filter(i => Math.abs(d[i]) > top * .012).sort((a, b) => wt(b) - wt(a)); if (ids.length < 2) break;
      const S = []; let got = null;
      for (const id of ids) {
        S.push(id); const cols = S.concat('H2O'), v = nullVec(cols.map(col)); if (!v) continue;
        const k = S.findIndex((s, i) => v[i]), sg = Math.sign(v[k]) === Math.sign(d[S[k]]) ? 1 : -1;
        if (S.every((s, i) => !v[i] || Math.sign(v[i] * sg) === Math.sign(d[s]))) { got = { v: v.map(a => a * sg), S: S.slice() }; break; }
        S.pop();
      }
      if (!got) break;
      let xi = Infinity; got.S.forEach((s, i) => { if (got.v[i]) xi = Math.min(xi, d[s] / got.v[i]); });
      const l = [], r = []; got.S.concat('H2O').forEach((s, i) => { const c = got.v[i]; if (c < 0) l.push([-c, s]); else if (c > 0) r.push([c, s]); });
      out.push({ l, r, xi }); got.S.forEach((s, i) => { d[s] -= xi * got.v[i]; if (Math.abs(d[s]) < top * 1e-9) delete d[s]; });
      if (Math.max(0, ...Object.keys(d).map(wt)) < top * .06) break;
    }
    return out;
  }

  /* ---------- colour from absorption bands (Beer–Lambert, daylight, CIE 1931 observer) ----------
     D.band[species] = [[λmax/nm, ε/(L·mol⁻¹·cm⁻¹), full width at half height/nm], …] */
  const D65 = [82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81, 109.35, 107.8, 104.79, 107.69, 104.41, 104.05, 100, 96.33, 95.79, 88.69, 90.01, 89.6, 87.7, 83.29, 83.7, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61];
  const LAM = D65.map((_, i) => 400 + 10 * i), lobe = (l, m, a, b) => { const t = (l - m) / (l < m ? a : b); return Math.exp(-.5 * t * t); };
  const CX = LAM.map(l => 1.056 * lobe(l, 599.8, 37.9, 31) + .362 * lobe(l, 442, 16, 26.7) - .065 * lobe(l, 501.1, 20.4, 26.2)), CY = LAM.map(l => .821 * lobe(l, 568.8, 46.9, 40.5) + .286 * lobe(l, 530.9, 16.3, 31.1)), CZ = LAM.map(l => 1.217 * lobe(l, 437, 11.8, 36) + .681 * lobe(l, 459, 26, 13.8));
  const W = [0, 0, 0]; LAM.forEach((_, i) => { W[0] += D65[i] * CX[i]; W[1] += D65[i] * CY[i]; W[2] += D65[i] * CZ[i]; });
  const epsAt = (id, l) => { const b = (D.band || {})[id]; if (!b) return 0; let e = 0; const k = 1e7 / l; for (const [m, em, w] of b) { const k0 = 1e7 / m, wk = 1e7 / (m - w / 2) - 1e7 / (m + w / 2), t = (k - k0) / (wk / 2.3548); e += em * Math.exp(-.5 * t * t); } return e; };
  const epsLam = {}; const epsOf = id => epsLam[id] || (epsLam[id] = LAM.map(l => epsAt(id, l)));
  const absorb = (c, path, l) => { let a = 0; for (const id in c) if ((D.band || {})[id]) a += c[id] * epsAt(id, l); return a * path; };
  const gam = v => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055)); };
  function toRGB(tr) {   // transmittance at LAM → sRGB, white light through nothing = white
    let X = 0, Y = 0, Z = 0; tr.forEach((t, i) => { const q = D65[i] * t; X += q * CX[i]; Y += q * CY[i]; Z += q * CZ[i]; }); X *= .95047 / W[0]; Y /= W[1]; Z *= 1.08883 / W[2];
    const l = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z]; const lo = Math.min(...l); if (lo < 0) for (let i = 0; i < 3; i++) l[i] = (l[i] - lo) / (1 - lo) * Math.max(Y, 1e-4) / Math.max(Y - lo, 1e-4); return l.map(gam);
  }
  /* what the eye gets from a solution in glass: a deep solution is judged at the path where a little light still comes through
     (it stays a colour, not black), some white light is always reflected, the chroma is taken down a touch.
     a: 0 clear … 1 fully coloured; thin: the colour at a seventh of the path, for rims and films */
  function color(c, path, raw) {
    const a = new Array(LAM.length).fill(0); let any = 0;
    for (const id in c) { const e = (D.band || {})[id] && epsOf(id); if (!e || !(c[id] > 1e-12)) continue; for (let i = 0; i < a.length; i++) a[i] += c[id] * e[i] * path; }
    a.forEach(v => { any = Math.max(any, v); }); const al = 1 - Math.pow(10, -any), tr = f => a.map(v => Math.pow(10, -v * f)); if (raw) return { rgb: toRGB(tr(1)), a: al };
    const lum = t => { let y = 0; t.forEach((v, i) => { y += D65[i] * v * CY[i]; }); return y / W[1]; }, show = f => { const t = toRGB(tr(f)), L = .3 * t[0] + .59 * t[1] + .11 * t[2]; return t.map(v => Math.round(Math.max(0, Math.min(255, 6 + .975 * (L + .9 * (v - L)))))); };
    let f = 1; for (let k = 0; k < 24 && lum(tr(f)) < .045; k++) f *= .8; return { rgb: show(f), thin: show(f / 7), a: al };
  }

  /* ---------- one step at the bench: what goes in, what is seen ----------
     look(state) → what an eye sees: {rgb, a, cn, by} for the water layer, {…} for the CCl4 layer, solids [{id,n,rgb,cn,look}].
     mix(v, id, amt, {slow, temp}) → {before, after, eqs, seen:[events], text} ; the vessel is changed in place. */
  const CM = 2;       // cm of solution one looks through (a test tube held slightly aslant)
  const VIS = 3e-5;   // mol per litre of solid that shows as a turbidity
  const kind = id => { const s = byId[id]; return !s ? 'aq' : s.gas ? 'g' : s.lnK !== undefined ? 's' : s.phase ? 's' : s.sol ? 'sol' : 'aq'; };
  const fam = n => !n ? '' : /紫红|粉|血红|橘红|酒红|^红/.test(n) ? '红' : /橙|黄(?!绿)|棕/.test(n) ? '黄' : /蓝绿|绿/.test(n) ? '绿' : /紫/.test(n) ? '紫' : /蓝/.test(n) ? '蓝' : n;
  function nameOf([r, g, b]) {   // sRGB → a plain colour word; '' for a grey
    const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 14) return ''; let h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    const n = h < 10 || h >= 345 ? '红色' : h < 24 ? '橙红色' : h < 38 ? '橙色' : h < 47 ? '橙黄色' : h < 66 ? '黄色' : h < 95 ? '黄绿色' : h < 156 ? '绿色' : h < 186 ? '蓝绿色' : h < 248 ? '蓝色' : h < 292 ? '紫色' : '紫红色'; return M < 120 && n === '橙色' ? '棕色' : n;
  }
  function hue(c, path, org) {
    let top = null, tm = 0, sum = 0; const am = {}; for (const id in c) { if (!(D.band || {})[id] || !!byId[id].org !== !!org || !(c[id] > 1e-12)) continue; const e = epsOf(id); let m = 0; for (let i = 2; i < 29; i++) m = Math.max(m, e[i]); const a = m * c[id] * path; am[id] = a; sum += a; if (a > tm) { tm = a; top = id; } }
    if (sum < .04 || !top) return { cn: '无色', by: null, A: sum }; let n = D.cn[top] || '有色', mixed = false;
    const blue = (am.StI || 0) + (am.StI0 || 0); if (blue > .3) { top = 'StI'; n = blue > 3 || sum > blue * 1.5 ? '深蓝色' : D.cn.StI; mixed = true; }   // starch blue covers whatever iodine colour is left
    else for (const q of D.blend || []) { const f = a => a.reduce((t, i) => t + (am[i] || 0), 0), x = f(q.a), y = f(q.b), r = y / (x + y); if (x > .02 && y > .02 && x + y > sum * .6 && r > q.r[0] && r < q.r[1]) { n = q.cn; mixed = true; break; } }
    if (!mixed) { const t2 = Object.keys(am).filter(i => fam(D.cn[i]) !== fam(D.cn[top])).sort((x, y) => am[y] - am[x])[0]; if (t2 && am[t2] > (/EBT/.test(top) ? .35 : .1) * am[top] && am[t2] > .05) { const m = nameOf(color(c, path).rgb), red = (am.FeSCN || 0) + (am.FeSCN2 || 0) + (am.FeSCN3 || 0); if (m && fam(m) !== fam(n)) { n = m === '红色' && red > .3 * sum ? '血红色' : m; mixed = true; } } }
    const bare = n.replace(/^[浅深淡亮]/, ''); if (sum < ((D.paleAt || {})[top] || .3)) n = !mixed && (D.pale || {})[top] || '淡' + bare; else if (!mixed && sum > 40 && /^(紫红|蓝|棕黄|橙黄|黄|绿|橙)色$/.test(n)) n = '深' + n; return { cn: n, by: top, A: sum };
  }
  function look(st, path) {
    path = path || CM; const solid = (id, n) => ({ id, n, rgb: byId[id].rgb || [200, 200, 200], cn: byId[id].cn || '', look: byId[id].look || '' });
    if (!st.eq) return { rgb: [255, 255, 255], a: 0, cn: '无色', solids: Object.keys(st.n).filter(i => comp[i] && comp[i].phase && st.n[i] > 1e-7).map(i => solid(i, st.n[i])) };
    const w = {}, g = {}; for (const id in st.eq.c) (byId[id].org ? g : w)[id] = st.eq.c[id]; if (st.sol) w[D.sol[st.sol].id] = st.eq.s[st.sol]; const r = Object.assign(color(w, path), hue(w, path));
    if (st.org > 0) { for (const id in g) g[id] *= st.V / st.org; r.org = Object.assign(color(g, path * .6), hue(g, path * .6, true)); }
    const S = []; if (st.sol) r.sol = st.sol; for (const id in st.eq.s) if (st.eq.s[id] > (byId[id].dye ? VIS / 20 : VIS) && !byId[id].gas && id !== st.sol) S.push(id); for (const id in st.eq.T) if (comp[id] && comp[id].phase && st.eq.T[id] > VIS / 3) S.push(id);
    const by = {}; S.forEach(id => { let k = byId[id].aged || id; const dye = S.find(i => byId[i].dye === id); if (dye) k = dye; by[k] = (by[k] || 0) + (st.eq.s[id] || st.eq.T[id]) * st.V; }); r.solids = Object.keys(by).map(id => solid(id, by[id])).sort((a, b) => b.n - a.n); return r;
  }
  const big = (a, b) => Math.hypot((a[0] - b[0]) * .3, (a[1] - b[1]) * .59, (a[2] - b[2]) * .22);
  // words for one step. m: the reagent or null; A, B: looks before and after; a: the state after
  const noun = s => comp[s.id] ? comp[s.id].nm : s.id === 'I2s' ? '碘' : /晶体/.test(s.look) ? s.look : '沉淀', metal = id => comp[id] && /0$/.test(id) && id !== 'S0';
  const list = a => { const q = [...new Set(a)]; return q.length > 1 ? q.slice(0, -1).join('、') + '和' + q[q.length - 1] : q[0]; };
  const also = a => a.length > 1 && a.slice(0, -1).some(t => /[和、]/.test(t)) ? a.slice(0, -1).join('、') + '，还有' + a[a.length - 1] : list(a);   // “白色和棕色的沉淀，还有银”, never 和…和…
  // ordinary precipitates of one colour look like one heap; metals, iodine, sulphur and crystals are told apart
  const heap = L => { const o = {}; L.forEach(s => { const k = comp[s.id] || s.id === 'I2s' || /晶体/.test(s.look) ? s.id : s.cn, g = o[k] || (o[k] = Object.assign({}, s, { key: k, n: 0, parts: {} })); if (s.n > (g.top || 0)) { g.top = s.n; ['id', 'rgb', 'cn', 'look'].forEach(f => { g[f] = s[f]; }); } g.n += s.n; g.parts[s.id] = (g.parts[s.id] || 0) + s.n; }); return Object.values(o).sort((a, b) => b.n - a.n); };
  function describe(A, B, a, m) {
    const ev = [], pureIn = m && m.pure ? Object.keys(m.of).concat(solids.filter(s => s.f === m.f).map(s => s.id)) : [], was = heap(A.solids.filter(s => !pureIn.includes(s.id))), is = heap(B.solids.filter(s => !pureIn.includes(s.id)));
    const find = (L, g) => L.find(x => x.key === g.key), ids = L => L.flatMap(g => Object.keys(g.parts)), fresh = is.filter(g => !find(was, g)), gone = was.filter(g => !find(is, g)), less = was.filter(g => { const x = find(is, g); return x && x.n < g.n * .9; }), more = is.filter(g => { const x = find(was, g); return x && g.n > x.n * 1.1; });
    const says = f => {   // what a fresh batch of solids looks like together
      const q = f.slice(0, 3), hg = q.find(s => s.id === 'Hg0'), S = q.find(s => s.id === 'S0'), rest = q.filter(s => s !== hg && s !== S), out = [];
      if (hg && rest.length) return { out: [`${/黑/.test(rest[0].cn) ? '黑色' : '灰黑色'}沉淀（${rest[0].cn}的沉淀里混着极细的汞）`], ids: ids(q) };
      const mt = rest.filter(s => metal(s.id)), cr = rest.filter(s => !metal(s.id) && (s.id === 'I2s' || /晶体/.test(s.look))), pp = rest.filter(s => !mt.includes(s) && !cr.includes(s));
      if (pp.length) { const look = pp.length === 1 || pp.every(s => s.look === pp[0].look) ? pp[0].look : '', cs = list(pp.map(s => s.cn)); out.push(`${cs}${/[和、]/.test(cs) ? '的' : ''}${look}沉淀`); } if (hg) out.push(B.solids.some(s => s.id === 'Cu0') ? '银白色的汞，盖在铜面上' : '灰黑色的细小汞珠');
      mt.forEach(s => out.push(`${s.cn}的${comp[s.id].nm}`)); cr.forEach(s => out.push(`${s.cn}的${noun(s)}`)); return { out, S, only: !out.length, ids: ids(q) };
    };
    const g = gone[0], into = g && !fresh.length && more[0], plain = s => !metal(s.id) && s.id !== 'S0' && s.id !== 'I2s';
    if (into && into.cn === g.cn) ev.push({ t: 'turn', from: ids(gone), to: ids([into]), s: `沉淀看着还是${g.cn}` });
    else if (into) ev.push({ t: 'turn', from: ids(gone), to: ids([into]), s: `${g.cn}的${noun(g)}变成了${into.cn}的${noun(into)}` });
    else if (g && fresh.length === 1 && fresh[0].cn === g.cn && plain(fresh[0])) ev.push({ t: 'turn', from: ids(gone), to: ids(fresh), s: `沉淀看着还是${fresh[0].cn}` });
    else if (g && fresh.length) { const w = says(fresh), by = ((D.via || {})[g.id] || {})[fresh[0].id]; ev.push({ t: 'turn', from: ids(gone), to: w.ids, s: w.only ? `${g.cn}的${noun(g)}溶解，析出乳白色的硫` : by ? `${g.cn}的${noun(g)}很快变成${by}，再变成${fresh[0].cn}` : `${g.cn}的${noun(g)}变成了${w.out.length ? also(w.out.map(t => /[和、]/.test(t) ? t : t.replace(/^(.*?色)(.*?)沉淀/, '$1的$2沉淀'))) : '乳白色的硫'}` }); }
    else {
      const news0 = g => { const x = find(was, g); return x ? Object.keys(g.parts).filter(i => !x.parts[i]) : []; }, pale = fresh.length === 1 && fresh[0].id === 'Hg0' && is.find(s => plain(s) && news0(s).length);
      if (pale) { ev.push({ t: 'turn', from: Object.keys(find(was, pale).parts), to: ['Hg0'].concat(news0(pale)), s: `${pale.cn}的沉淀变成了灰黑色的沉淀（里面混着极细的汞）` }); }
      else if (fresh.length) { const w = says(fresh), verb = fresh.every(s => metal(s.id) || s.id === 'I2s' || /晶体/.test(s.look)) ? '析出' : '出现'; if (w.out.length) ev.push({ t: 'ppt+', ids: w.ids, s: verb + also(w.out) }); if (w.S) ev.push({ t: 'ppt+', ids: ['S0'], s: w.only ? '溶液变浑，析出乳白色的硫' : '同时析出乳白色的硫' }); }
      if (g) ev.push({ t: 'ppt-', ids: ids(gone), s: comp[g.id] && comp[g.id].phase ? `${comp[g.id].nm}全部反应掉了` : is.length ? `${g.cn}的${noun(g)}消失` : '沉淀全部溶解' });
    }
    const news = g => { const x = find(was, g); return Object.keys(g.parts).filter(i => !x.parts[i]); };   // solids that are new in a heap which was there before
    const gel = !gone.length && !fresh.length && is.find(g => { const x = find(was, g); return x && /胶|絮/.test(g.look) && g.look !== x.look && news(g).includes(g.id); });
    if (gel) ev.push({ t: 'turn', from: Object.keys(find(was, gel).parts), to: news(gel), s: `${gel.cn}沉淀变成${gel.look}` });
    else if (more.length && !gone.length && !fresh.length) { const g = more[0], q = news(g); ev.push({ t: q.length ? 'ppt+' : 'more', ids: q.length ? q : [g.id], s: `${g.cn}的${noun(g)}增多` }); }
    if (less.length && !gone.length && !gel) { const g = less[0]; ev.push({ t: 'less', ids: [g.id], s: comp[g.id] && comp[g.id].phase ? `${comp[g.id].nm}在减少` : was.filter(x => !comp[x.id]).length > 1 ? `${g.cn}的${noun(g)}溶解了一部分` : '沉淀溶解了一部分' }); }
    if (!ev.length) { const g = is.find(g => { const q = find(was, g) ? news(g) : []; return q.reduce((t, i) => t + g.parts[i], 0) > .3 * g.n; }); if (g) ev.push({ t: 'turn', from: Object.keys(find(was, g).parts), to: news(g), s: `沉淀看着还是${g.cn}` }); }
    { const G = Object.keys(a.gas).filter(g => a.gas[g] > 2e-6).sort((x, y) => a.gas[y] - a.gas[x]).slice(0, 2), plain = G.filter(g => !byId[g].say && !byId[g].cn), smell = list(plain.map(g => byId[g].smell).filter(Boolean));
      if (plain.length) ev.push({ t: 'gas', ids: plain, n: plain.reduce((t, g) => t + a.gas[g], 0), s: '冒出气泡' + (smell ? `，有${smell}` : '') });
      G.filter(g => !plain.includes(g)).forEach(g => { const q = byId[g]; ev.push({ t: 'gas', ids: [g], n: a.gas[g], s: q.say || `放出${q.cn}气体` + (q.smell ? `，有${q.smell}` : '') }); }); }
    // a smell without bubbles: enough of a volatile substance stays dissolved, and it was not there before
    if (!ev.some(e => e.t === 'gas' && /味/.test(e.s))) gases.forEach(g => { if (g.nose && !(a.gas[g.id] > 2e-6) && a.eq && (a.eq.c[g.sp] || 0) > g.nose && !(g.noseT && a.temp < g.noseT) && !((A.c || {})[g.sp] > a.eq.c[g.sp] * .4 && !(g.noseT && A.temp < g.noseT))) ev.push({ t: 'smell', ids: [g.id], s: `闻得到${g.smell}` }); });
    if (m && m.pure) { const left = B.solids.find(s => pureIn.includes(s.id)); if (!left && m.of) ev.push({ t: 'ppt-', ids: pureIn.slice(-1), s: `${m.nm}${metal(pureIn[0]) ? '全部反应掉了' : '全部溶解'}` }); }
    const diff = big(A.rgb, B.rgb), bare = c => c.replace(/^[浅深淡亮]/, ''); if (A.lost) ev.push({ t: 'colour', from: A.lost, to: B.cn, by: B.by, s: `加进去的${A.lost}褪去` });
    if (A.cn !== B.cn && (diff > 7 || diff > 2.5 && bare(A.cn) !== bare(B.cn) || diff > 2.5 && /^亮/.test(B.cn + A.cn)) || diff > 40 && B.cn !== '无色') { const s = B.cn === '无色' ? '溶液褪成无色' : A.cn === '无色' ? `溶液显${B.cn}` : bare(A.cn) === bare(B.cn) && !/^亮/.test(B.cn + A.cn) ? (B.A > A.A ? (/^深/.test(B.cn) && !/^深/.test(A.cn) ? `溶液变成${B.cn}` : '溶液颜色变深') : '溶液颜色变浅') : `溶液由${A.cn}变成${B.cn}`; ev.push({ t: 'colour', from: A.cn, to: B.cn, by: B.by, s }); }
    if (B.org && B.org.cn !== '无色' && (!A.org || A.org.cn !== B.org.cn)) ev.push({ t: 'org', to: B.org.cn, by: B.org.by, s: `下层四氯化碳显${B.org.cn}` });
    return ev;
  }
  const say = ev => ev.map(e => e.s).join('，');

  /* the order in which a textbook writes the terms: oxidant, reductant (and what they become, in the same order); otherwise solid
     or metal first, then the other side; H+, OH-, water last */
  const isM = c => comp[c] && comp[c].z > 0 && !/^(H|Na|K|NH3)$/.test(c);
  function sortEq(q, redox) {
    const L = {}, R = {}; redox.forEach(p => { if (!p.A) return; const A = cp[p.A], B = cp[p.B]; for (const c in A.ox) if (!(c in A.red)) L[c] = Math.min(L[c] || 9, -9); for (const c in B.red) if (!(c in B.ox)) L[c] = Math.min(L[c] || 9, -8); for (const c in A.red) if (!(c in A.ox)) R[c] = Math.min(R[c] || 9, -9); for (const c in B.ox) if (!(c in B.red)) R[c] = Math.min(R[c] || 9, -8); if (Object.keys(B.red).some(c => comp[c].phase)) { for (const c in B.red) if (comp[c].phase) L[c] = -10; for (const c in B.ox) if (!(c in B.red)) R[c] = -10; } });
    const sc = (id, M, right) => { if (id === 'H2O') return 99; if (id === 'H') return 90; if (id === 'OH') return 91; const o = byId[id].of; let m = 9; for (const c in o) if (M[c] != null) m = Math.min(m, M[c]); if (m < 9) return m; const k = kind(id); if (k === 's' || k === 'sol') return 0; if (Object.keys(o).some(isM)) return right ? 1 : 1; if (k === 'g') return 2; return (byId[id].z || 0) === 0 ? 3 : byId[id].z > 0 ? 4 : 5; };
    q.l.sort((a, b) => sc(a[1], L) - sc(b[1], L)); q.r.sort((a, b) => sc(a[1], R, 1) - sc(b[1], R, 1)); return q;
  }
  const sig = q => {   // what is converted into what, protons left out; '' when no solid, gas or complex takes part
    let heavy = false; const side = a => a.map(x => x[1]).filter(i => i !== 'H2O' && i !== 'H' && i !== 'OH' && i !== 'NH3' && i !== 'NH4').map(i => { const t = kind(i); if (t === 's' || t === 'sol') { heavy = true; return i; } const c = Object.keys(byId[i].of).filter(k => k !== 'H'); if (t === 'g' || c.length > 1) heavy = true; return c.map(k => k + byId[i].of[k]).sort().join('+'); }).sort().join('|');
    const z = side(q.l) + '>' + side(q.r); return heavy ? z : '';
  };
  const rank = q => { const ids = q.l.concat(q.r).map(x => x[1]).filter(i => i !== 'H2O'); let k = 0; ids.forEach(i => { const t = kind(i); if (t === 's' || t === 'sol') k += 4; else if (t === 'g') k += 3; else { const o = byId[i].of; if (Object.keys(o).filter(c => c !== 'H').length > 1) k += 2; if ((D.band || {})[i]) k += 1; } }); return k; };
  /* A salt of a very weak acid is written with the ion it was made from although much of it is hydrolysed (S²⁻ in Na2S); a gas that
     escapes and the part still dissolved are the same substance. Both are put right before the equation is read off. */
  const HYD = [['S', 'HS'], ['PO4', 'HPO4'], ['SiO3', 'HSiO3'], ['CO3', 'HCO3'], ['SO3', 'HSO3']];
  function hyd(n) {
    const o = Object.assign({}, n); HYD.forEach(([b, a]) => { if (!byId[b] || !byId[a]) return; const k = Math.min(o[a] || 0, o.OH || 0); if (k > 0) { o[a] -= k; o.OH -= k; o[b] = (o[b] || 0) + k; } }); return o;
  }
  const isBorax = n => n.B > 1e-7 && n.H3BO3 > n.B * .6 && n.H3BO3 < n.B * 1.7;
  function borax(n) { const k = Math.min(n.B || 0, n.H3BO3 || 0) / 2; if (k > 0) { n.B -= 2 * k; n.H3BO3 -= 2 * k; n.B4O7 = (n.B4O7 || 0) + k; } return n; }
  function tidy(o, gas, made) {
    for (const g in gas) { const sp = byId[g].sp; if (sp === 'NH3' && !made) continue; if (o[sp]) { o[g] = (o[g] || 0) + o[sp]; delete o[sp]; } } return o;
  }
  const OWN = {}, own1 = id => OWN[id] || (OWN[id] = ownOf(id, 1, 25)), own = (id, amt) => { const q = own1(id), n = {}; for (const k in q.n) n[k] = q.n[k] * amt; return { n, st: q.st && Object.assign({}, q.st, { V: q.st.V * amt }) }; };
  const ownOf = (id, amt, temp) => { const w = vessel({ temp }), rg = reag(id); add(w, id, amt); const n = {}; if (rg.pure) { const q = solids.find(s => s.f === rg.f); if (q) n[q.id] = amt / rg.g; else Object.keys(rg.of).forEach(c => { n[c] = rg.of[c] * amt / rg.g; }); } else if (!rg.org) { const s = settle(w, { redox: false }); Object.assign(n, s.w); return { n, st: s }; } return { n, st: null }; };
  const EMPTY = v => ({ n: {}, w: {}, gas: {}, eq: null, V: 0, org: v ? v.org : 0 });
  function mix(v, id, amt, o) {
    o = o || {}; const rg = id ? reag(id) : null, prev = v.last || EMPTY(v), bx = isBorax(prev.w), bef0 = bx ? borax(hyd(prev.w)) : hyd(prev.w); let mine = null, bm = false;
    if (o.temp != null) v.temp = o.temp;
    if (rg) { mine = own(rg.id, amt); bm = isBorax(mine.n); const m = bm ? borax(hyd(mine.n)) : hyd(mine.n); for (const k in m) bef0[k] = (bef0[k] || 0) + m[k]; add(v, rg, amt); }
    const T1 = Object.assign({}, v.T), st = settle(v, { slow: !!o.slow, air: !!o.air, warm: o.quick && prev.eq }); st.org = v.org; if (o.quick) { v.last = st; return { st, look: look(st) }; } if (st.air) bef0.O2 = (bef0.O2 || 0) + st.air; if (st.co2) bef0.H2CO3 = (bef0.H2CO3 || 0) + st.co2;
    const aft0 = bx || bm ? borax(hyd(st.w)) : hyd(st.w), out = Object.assign({}, st.gas); if (byId.SO2g && !out.SO2g && st.eq && st.eq.c.H2SO3 > byId.SO2g.nose && aft0.H2SO3 > (bef0.H2SO3 || 0) * 1.05) out.SO2g = 0;
    if (!out.CO2g && ((aft0.H2CO3 || 0) < (bef0.H2CO3 || 0) * .98 || st.redox.some(p => p.B === 'CO2/H2Ox') || (aft0.H2CO3 || 0) / st.V > .005 && Object.keys(aft0).concat(Object.keys(bef0)).some(i => kind(i) === 's' && !comp[i] && Math.abs((aft0[i] || 0) - (bef0[i] || 0)) > .3 * aft0.H2CO3))) out.CO2g = 0;   // used up, made from oxalate, or set free while something precipitates or dissolves
    for (const g in st.gas) aft0[g] = (aft0[g] || 0) + st.gas[g]; const made = (aft0.NH3 || 0) > (bef0.NH3 || 0) * 1.05, d = change(tidy(bef0, out, made), tidy(aft0, out, made)), first = [], pHn = st.eq ? st.eq.pH : 7, basic = (bef0.OH || 0) - (bef0.H || 0) > 1e-4 * st.V;
    const d0 = Object.assign({}, d); if (d.Ag3PO4 > 0 && d.H2PO4 > 0 && d.HPO4 < 0) { d.HPO4 += d.H2PO4; d.H = (d.H || 0) + d.H2PO4; delete d.H2PO4; }   // the acid set free is written as H+
    const told = new Set(); st.redox.slice().reverse().forEach(p => { const x = !p.A && (D.extra || []).find(q => q.id === p.key), w0 = x && x.whole && [].concat(x.whole).find(w => !w.l.some(([k, i]) => i !== 'H2O' && !(w.loose ? i === 'H' || -(d[i] || 0) > .5 * k * p.xi * w.k : d[i] < 0))), w = w0 && { k: w0.k, l: w0.l, r: w0.r.map(([k, i]) => [k, Object.keys(out).find(g => byId[g].sp === i) || i]) }; if (!w) return; told.add(p); const xi = p.xi * w.k; first.push({ l: w.l.map(t => t.slice()), r: w.r.map(t => t.slice()), xi }); w.l.forEach(t => { if (t[1] !== 'H2O') d[t[1]] += t[0] * xi; }); w.r.forEach(t => { if (t[1] !== 'H2O') d[t[1]] = (d[t[1]] || 0) - t[0] * xi; }); for (const k in d) if (Math.abs(d[k]) < 1e-9) delete d[k]; });
    if (st.redox.every(p => p.A || told.has(p))) { const d2 = Object.assign({}, d), got = st.redox.filter(p => p.A).map(p => redoxAll(Object.assign({ basic }, p), d2, pHn)); if (got.every(Boolean)) { first.push(...got.flat()); for (const k in d) if (!(k in d2)) delete d[k]; Object.assign(d, d2); } }
    let eqs = first.map(q => Object.assign(q, { e: 1 })).concat(netEq(d)).map(q => Object.assign(sortEq(q, st.redox), { k: rank(q) + (q.e ? 50 : 0) })); const same = {}; eqs = eqs.filter(q => { const key = JSON.stringify([q.l, q.r]); if (same[key]) { same[key].xi += q.xi; return false; } same[key] = q; return q.k > 0 || q.xi > 1e-5; }).sort((a, b) => b.k - a.k || b.xi - a.xi);
    { const at = {}, size = q => q.l.length + q.r.length + (q.l.some(x => x[1] === 'OH') ? 3 : 0); eqs.slice().sort((a, b) => b.xi - a.xi).forEach((q, i) => { let z = (q.e ? '*' : '') + sig(q); if (z.length < 2) z = '#' + i; const w = at[z]; if (!w) at[z] = q; else if (size(q) < size(w) && q.xi > .1 * w.xi) { q.xi += w.xi; at[z] = q; } else w.xi += q.xi; }); eqs = Object.values(at).sort((a, b) => b.k - a.k || b.xi - a.xi); }
    // before: the old contents seen in the new volume, plus the colour the reagent brings, so that mere dilution is not reported
    const A0 = look(prev), B = look(st); let A = A0, M1 = A0;
    if (st.eq) {
      const mixOf = own => { const c = {}; if (prev.eq) for (const k in prev.eq.c) c[k] = prev.eq.c[k] * prev.V / st.V; if (own && mine && mine.st && mine.st.eq) for (const k in mine.st.eq.c) c[k] = (c[k] || 0) + mine.st.eq.c[k] * mine.st.V / st.V; const w = {}; for (const k in c) if (!byId[k].org) w[k] = c[k]; return Object.assign({}, A0, color(w, CM), hue(w, CM), { c, temp: prev.eq ? prev.temp : 25 }); };
      M1 = mixOf(1); A = Object.assign(mixOf(0), { c: M1.c });
      if (rg && !rg.pure && mine.st && mine.st.eq && st.redox.length) { const c = {}; for (const k in mine.st.eq.c) if (!byId[k].org) c[k] = mine.st.eq.c[k] * mine.st.V / st.V; const h = hue(c, CM), left = VIVID.reduce((t, i) => t + (st.eq.c[i] || 0), 0), had = VIVID.reduce((t, i) => t + (c[i] || 0), 0); if (h.A > .6 && VIVID.includes(h.by) && left < .15 * had && A.by !== h.by) A.lost = h.cn; }   // KMnO4 that fades as it goes in
    }
    const seen = describe(A, B, st, rg); v.last = st;
    // drop what is too small to matter, and a solid too little to be seen
    const nA = {}, nB = {}; A0.solids.forEach(x => { nA[x.id] = x.n; }); B.solids.forEach(x => { nB[x.id] = x.n; }); const moved = i => Math.abs((nB[i] || 0) - (nA[i] || 0)) > .1 * Math.max(nB[i] || 0, nA[i] || 0), both = q => q.l.concat(q.r).filter(x => x[1] !== 'H2O');
    const top = eqs.length ? Math.max(...eqs.filter(q => q.k).map(q => q.xi), 0) : 0, faint = q => both(q).some(x => kind(x[1]) === 's' && !(x[1] in nB) && !(x[1] in nA) && !(rg && rg.pure && rg.of[x[1]]));
    const sees = q => q.xi / st.V > VIS * 8 && both(q).some(x => kind(x[1]) === 's' && moved(x[1])) || both(q).some(x => kind(x[1]) === 'sol');   // a solid that visibly grows or shrinks always gets its equation
    const shows = q => both(q).some(([k, i]) => (i === B.by || i === M1.by || i === A.by || B.org && i === B.org.by) && k * q.xi > .2 * Math.max(bef0[i] || 0, aft0[i] || 0));   // it makes or uses up what gives the colour
    // the share of the scarcest reactant that is converted; next to nothing is no reaction to a student
    const share = q => Math.max(...q.l.map(([k, id]) => { if (id === 'H2O') return 0; if (id === 'H' || id === 'OH') return bef0[id] > 1e-5 * st.V && !(rg && bef0[id] < .02 * Math.max(...Object.values(mine.n))) ? k * q.xi / bef0[id] : 0; const of = byId[id].of, c = Object.keys(of).filter(c => c !== 'H'); return c.length ? Math.max(...c.map(c => T1[c] > 0 ? k * q.xi * of[c] / T1[c] : 1)) : 1; }));
    const lit = seen.some(e => e.t === 'colour' || e.t === 'org'); eqs = eqs.filter(q => (q.xi > top * .03 || sees(q) || lit && shows(q)) && q.xi > 2e-8 && !(faint(q) && q.xi / st.V < VIS) && (q.e || sees(q) || share(q) > (seen.length ? .03 : .12) || lit && shows(q))); if (eqs.some(q => q.k > 2)) eqs = eqs.filter(q => q.k > 1 || q.xi > top * .1 || sees(q));
    // what is seen to appear or go must have its equation, however little of it there is beside the rest
    { const has = i => eqs.some(q => both(q).some(x => x[1] === i)), want = seen.filter(e => e.ids && /^(ppt|turn)/.test(e.t)).flatMap(e => e.ids.concat(e.from || [])).filter(i => kind(i) === 's' && !comp[i]); if (lit) want.push(...[B.by, A.by, M1.by].filter(i => i && Math.abs(d0[i] || 0) > .2 * Math.max(bef0[i] || 0, aft0[i] || 0)));
      if (!st.redox.length) want.forEach(i => { if (has(i) || !d0[i]) return; const q = explain(i, d0); if (q && q.xi > 2e-8) eqs.unshift(Object.assign(sortEq(q, []), { k: rank(q) })); }); }
    if (rg && !seen.length) eqs = eqs.filter(q => q.k > 1 || q.xi > .02 * Math.max(...Object.values(mine.n)) || q.l.some(([k, i]) => i !== 'H2O' && i !== 'H' && i !== 'OH' && Object.keys(byId[i].of).some(c => c !== 'H' && k * q.xi * byId[i].of[c] > .3 * T1[c])));
    { const c = eqs.find(q => q.l.some(x => kind(x[1]) === 'sol')); if (c) eqs = eqs.filter(q => q === c || !q.r.some(x => c.r.some(y => y[1] === x[1] && kind(y[1]) === 's'))); }
    // a gas driven out by heat alone, iodine taken up by iodide: nothing else changes, so the search above has nothing to hold on to
    for (const [g, sp] of [['CO2g', 'H2CO3'], ['SO2g', 'H2SO3']]) if (st.gas[g] > 2e-6 && !eqs.some(q => both(q).some(x => x[1] === g))) eqs.push({ l: [[1, sp]], r: [[1, g], [1, 'H2O']], xi: st.gas[g], k: 3 });
    if (!eqs.length && lit && st.eq && prev.eq) { const had = (prev.eq.c.I3 || 0) * prev.V + (mine && mine.st && mine.st.eq ? (mine.st.eq.c.I3 || 0) * mine.st.V : 0), now = st.eq.c.I3 * st.V; if (now > 2 * had && now > 2e-7) eqs.push({ l: [[1, 'I2'], [1, 'I']], r: [[1, 'I3']], xi: now - had, k: 2 }); }
    if (eqs.some(q => q.r.some(x => x[1] === 'CO2g')) && !seen.some(e => e.t === 'gas') && aft0.CO2g / st.V > .004) seen.push({ t: 'gas', ids: ['CO2g'], n: aft0.CO2g, s: '冒出少量气泡' });
    if (!st.eq) return { id, amt, prev, st, look: B, before: A0, eqs: [], seen: [], text: (x => x.length ? `杯底是${list(x)}，还没有溶液。` : '杯子里还没有溶液。')(D.reagent.filter(p => p.pure && Object.keys(p.of).every(c => v.T[c] > 0)).map(p => p.nm)) };
    return { id, amt, prev, st, look: B, before: A, eqs, seen, notes: [...new Set(st.redox.map(p => p.note).filter(Boolean))], text: seen.length ? say(seen) + '。' : !prev.eq ? `杯里是${B.cn}的溶液${st.eq ? gases.filter(g => g.nose && !g.noseT && st.eq.c[g.sp] > g.nose).map(g => `，闻得到${g.smell}`).join('') : ''}。` : '看不出变化。' };
  }
  /* the same, poured in slowly: ten portions, so that a precipitate that comes and goes again is noticed.
     → what mix returns for the whole step, plus steps:[…] and passing:{ids, s, eqs} when something appeared only on the way */
  const VIVID = ['MnO4', 'I2', 'I3', 'Br2'], PART = [.02, .03, .05, .1, .1, .15, .15, .2, .2];
  function pour(v, id, amt, o) {
    const rg = reag(id); if (rg.pure || rg.org || !v.last || !v.last.eq) return mix(v, id, amt, o);
    const copy = v => ({ V: v.V, T: Object.assign({}, v.T), temp: v.temp, org: v.org, keep: Object.assign({}, v.keep), last: v.last }), w = copy(v), v0 = v.last, steps = []; let hold = null, sum = 0;
    const R = mix(v, id, amt, o), had = {}; R.before.solids.forEach(s => { had[s.id] = 1; }); R.look.solids.forEach(s => { had[s.id] = 1; });
    const sour = q => q && q.eq && q.eq.pH < 8, acidic = sour(v0) && sour(own1(rg.id).st);   // neither side is alkaline: a hydroxide would have to come from hydrolysis alone, and that is too slow to see
    for (const f of PART) { const was = hold ? null : copy(w), q = mix(w, id, amt * f, Object.assign({}, o, { temp: null, quick: 1 })); sum += f; steps.push({ f: sum, look: q.look, pH: q.st.eq.pH }); q.look.solids.forEach(s => { if (s.id !== 'I2s' && !had[s.id] && !(acidic && byId[s.id].of && byId[s.id].of.H < 0) && (!hold || s.n > hold.n)) hold = { n: s.n, s, V: w.V, f: sum, was: was || hold && hold.was, amt: was ? amt * f : hold && hold.amt }; }); }
    R.steps = steps; if (hold && hold.n / hold.V > VIS * 6 && !R.look.solids.concat(R.before.solids).some(x => big(x.rgb, hold.s.rgb) < 22)) { const s = hold.s, first = mix(hold.was, id, hold.amt, Object.assign({}, o, { temp: null })); if (first.st.redox.length || R.st.sol === s.id) return R; R.passing = { ids: [s.id], s: `滴加时先出现${metal(s.id) ? `${s.cn}的${comp[s.id].nm}` : `${s.cn}${s.look && !/晶体/.test(s.look) ? s.look : ''}沉淀`}，继续加又消失`, eqs: first.eqs.filter(e => e.r.some(x => x[1] === s.id)) }; R.text = R.passing.s + (R.seen.length ? '，最后' + say(R.seen) : '') + '。'; }
    return R;
  }

  return { D, comp, aq, solids, gases, couples, byId, cp, equil, potential, processes, react, vessel, add, settle, copy, take, split, amounts, reag, conc, atoms, netEq, look, mix, pour, describe, kind, sortEq, absorb, epsAt, color, hue, LAM, toRGB, pKw, LN10, F_RT, VIS };
});
