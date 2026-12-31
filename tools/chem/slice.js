// node tools/chem/slice.js AgNO3 [CuSO4 …] [--all]   what the bench says when each reagent on the shelf is poured into 3 mL of this one
// columns: B | pH | sentence | equations | "稍后" pending slow reactions; extra lines when heating (80 °C) or waiting in air changes the outcome
const {C,eq}=require('./pair.js');const all=process.argv.includes('--all'),ids=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const amt=r=>r.pure?.2:r.drop?.15:3;
const go=(a,b,o)=>{const v=C.vessel();if(a.pure)C.mix(v,'H2O',3);C.mix(v,a.id,amt(a),{});return b.pure||b.org?C.mix(v,b.id,amt(b),o):C.pour(v,b.id,amt(b),o);};
const line=r=>`${r.text} | ${r.eqs.map(eq).concat(r.passing?r.passing.eqs.map(q=>'(途中) '+eq(q)):[]).join(' ; ')}`;
for(const id of ids){const a=C.reag(id);if(!a){console.log('no reagent '+id);continue;}console.log(`\n### ${a.nm} ${a.id} (${a.c||'固体'}) 里加入：`);const quiet=[];
 for(const b of C.D.reagent){if(b.id===id||a.pure&&b.pure)continue;const r=go(a,b,{}),t=line(r);if(!all&&r.text==='看不出变化。'&&!r.eqs.length){const h=go(a,b,{temp:80}),w=go(a,b,{slow:true,air:true});if(line(h)===t&&line(w)===t){quiet.push(b.id);continue;}}
  console.log(`${b.nm} ${b.id} | pH ${r.st.eq?r.st.eq.pH.toFixed(1):'-'} | ${t}${r.st.pending.length?' | 稍后 '+r.st.pending.map(p=>p.key+' '+p.after+'s').join(' '):''}`);const h=line(go(a,b,{temp:80}));if(h!==t)console.log(`    80°C → ${h}`);const w=line(go(a,b,{slow:true}));if(w!==t)console.log(`    放着 → ${w}`);const ai=line(go(a,b,{slow:true,air:true}));if(ai!==t&&ai!==w)console.log(`    敞口放着 → ${ai}`);}
 console.log('看不出变化也没有方程式的：'+quiet.join(' '));}
