/* node tools/chem/hands-test.js [rounds=60] [seed=3]   take (sampling), split (centrifuge) and copy under random use: nothing may be created or lost,
   the clear liquid holds no solid, and putting the halves back together gives the same solids as before.
   Thioacetamide keeps giving off H2S after the split, and whatever oxidant is left eats it, so H, S and the oxidant are not compared when it is in the vessel. Gases go on leaving an open beaker, so what they are made of gets 1e-4 instead of 1e-6. */
const C = require(process.env.CHEM||'../../web/assets/chem.js')(require(process.env.DATA||'../../web/assets/chem-data.js')); const N = +(process.argv[2] || 60); let a = +(process.argv[3] || 3);
const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, pick = l => l[Math.floor(rnd() * l.length)];
const sum = (...vs) => { const o = {}; vs.forEach(v => { for (const c in v.T) o[c] = (o[c] || 0) + v.T[c]; }); return o; }; let bad = 0, n = 0, worst = 0; const t0 = Date.now();
for (let k = 0; k < N && Date.now() - t0 < 45000; k++) {
  const v = C.vessel(), log = []; const m = 2 + Math.floor(rnd() * 4); for (let i = 0; i < m; i++) { const r = pick(C.D.reagent), q = r.pure ? .1 + rnd() * .3 : pick([.05, 1, 3, 5]); log.push(r.id + ':' + q.toFixed(2)); C.mix(v, r.id, q, { temp: pick([25, 25, 80]) }); }
  if (!(v.V > 0)) continue; n++; const T0 = sum(v), fail = s => { bad++; console.log('BAD', log.join(' '), s); };
  const taa = log.some(x => /^TAA:/.test(x)), cmp = (T, what) => { for (const c in T0) { if (taa && /^(H|S|Cl|ClO|S0|SO4)$/.test(c)) continue; const d = Math.abs((T[c] || 0) - T0[c]) / (Math.abs(T0[c]) + 1e-7); worst = Math.max(worst, d); if (!(d < (/^(CO3|S|SO3|NH4|H)$/.test(c) ? 1e-4 : 1e-6))) return fail(what + ' ' + c + ' ' + T0[c] + ' → ' + T[c]); } };
  const { liq, sol } = C.split(v); cmp(sum(liq, sol), 'split'); const s1 = C.look(liq.last).solids.filter(s => s.n > 1e-7); if (s1.length) fail('solid left in the liquid: ' + s1.map(s => s.id + ' ' + s.n.toExponential(1)).join());
  const w = C.copy(v), t = C.take(w, 1); cmp(sum(w, t), 'take'); if (Math.abs(w.V + t.V - v.V) > 1e-12) fail('volume'); if (!t.last || !t.last.eq || !t.last.eq.ok) fail('sample did not settle');
}
console.log(`${n} vessels, ${bad} failures, worst drift ${worst.toExponential(1)}, ${Date.now() - t0} ms`); process.exit(bad ? 1 : 0);
