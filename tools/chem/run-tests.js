// node tools/chem/run-tests.js [file.json …]   runs the bench on what the book says must happen. Without files: everything in tests/.
// one test: {id, sec, quote, steps:[[reagent id, mL (or g for solids), {temp,slow,air}?]…], opt:{temp,slow,air}?, expect:[{step, …}]}
//   step: 0-based index into steps (default: the last one). Kinds: ppt:"AgCl"|[any of] · noppt:true|"AgCl" · colour:"血红"|[any of]
//   gas:"CO2g" · nogas:true · says:"regex on the sentence" · passing:"AlOH3" (comes and goes again while pouring) · pH:[lo,hi]
//   eq:"Ag^+ + Cl^- = AgCl"|[all of] (LaTeX or plain, any order) · noeq:true|"regex" (no equation at all, or none that matches) · org:"紫" (colour of the CCl4 layer)
const fs=require('fs'),path=require('path'),{C,eq,name}=require('./pair.js');
const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹',SUB='₀₁₂₃₄₅₆₇₈₉';
const flat=f=>f.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]*[⁺⁻]/g,m=>'^'+[...m].map(c=>SUP.includes(c)?SUP.indexOf(c):c==='⁺'?'+':'-').join('')).replace(/[₀-₉]/g,c=>SUB.indexOf(c)).replace(/[↓↑\s{}_$\\]|\(aq\)|\(s\)|\(g\)|\(l\)/g,'').replace(/ch(?=[\[A-Z(])/g,'');
const side=t=>{const o={};t.split(/\s\+\s/).forEach(x=>{x=flat(x.trim());const m=x.match(/^(\d+)(?=[\[(A-Z])(.*)$/);const k=m?+m[1]:1,f=(m?m[2]:x).replace(/\^/g,'^');if(f)o[f]=(o[f]||0)+k;});return o;};
const canon=t=>{const [l,r]=t.split(/\s*(?:=|⇌|→|<=>|->)\s*/);const s=o=>Object.keys(o).sort().map(k=>o[k]+k).join('+');return s(side(l))+'='+s(side(r));};
const of=q=>canon(q.l.map(([k,i])=>k+' '+name(i)).join(' + ')+' = '+q.r.map(([k,i])=>k+' '+name(i)).join(' + '));
const arr=x=>Array.isArray(x)?x:[x];
function run(t){const v=C.vessel(),R=[];for(const s of t.steps){C.reag(s[0]);R.push(C.pour(v,s[0],s[1],Object.assign({},t.opt,s[2])));}
 const bad=[];for(const x of t.expect){const r=R[x.step==null?R.length-1:x.step];if(!r){bad.push('no step '+x.step);continue;}const ids=r.look.solids.map(s=>s.id);
  if(x.ppt&&!arr(x.ppt).some(i=>ids.includes(i)))bad.push(`step ${x.step}: no ${arr(x.ppt).join('/')} (solids: ${ids.join(' ')||'none'})`);
  if(x.noppt===true&&ids.length)bad.push(`step ${x.step}: still solids ${ids.join(' ')}`);if(typeof x.noppt==='string'&&ids.includes(x.noppt))bad.push(`step ${x.step}: ${x.noppt} is there`);
  if(x.colour&&!arr(x.colour).some(c=>r.look.cn.includes(c)))bad.push(`step ${x.step}: colour ${r.look.cn}, wanted ${arr(x.colour).join('/')}`);
  if(x.org&&!(r.look.org&&arr(x.org).some(c=>r.look.org.cn.includes(c))))bad.push(`step ${x.step}: CCl4 layer ${r.look.org?r.look.org.cn:'none'}, wanted ${x.org}`);
  if(x.gas&&!(r.st.gas[x.gas]>1e-6))bad.push(`step ${x.step}: no gas ${x.gas} (${Object.keys(r.st.gas).join(' ')||'none'})`);if(x.nogas&&Object.values(r.st.gas).some(q=>q>1e-6))bad.push(`step ${x.step}: gas ${Object.keys(r.st.gas)}`);
  if(x.says&&!new RegExp(x.says).test(r.text))bad.push(`step ${x.step}: says 「${r.text}」, wanted /${x.says}/`);
  if(x.passing&&!(r.passing&&arr(x.passing).some(i=>r.passing.ids.includes(i))))bad.push(`step ${x.step}: ${x.passing} never seen on the way`);
  if(x.pH&&!(r.st.eq.pH>=x.pH[0]&&r.st.eq.pH<=x.pH[1]))bad.push(`step ${x.step}: pH ${r.st.eq.pH.toFixed(2)} outside ${x.pH}`);
  for(const one of x.eq?arr(x.eq):[]){const w=canon(one),all=r.eqs.concat(r.passing?r.passing.eqs:[]);if(!all.some(q=>of(q)===w))bad.push(`step ${x.step}: equation not found: ${one}   got: ${all.map(eq).join(' ; ')||'none'}`);}
  if(x.noeq){const no=r.eqs.map(eq).filter(t=>x.noeq===true||new RegExp(x.noeq).test(t));if(no.length)bad.push(`step ${x.step}: must not be written: ${no.join(' ; ')}`);}
 }return {bad,R};}
module.exports={run,canon};
if(require.main===module){const dir=path.join(__dirname,'tests'),files=process.argv.slice(2).filter(f=>!f.startsWith('-')),v=process.argv.includes('-v');const fl=files.length?files:fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>path.join(dir,f));let n=0,k=0;
 for(const f of fl){const T=JSON.parse(fs.readFileSync(f,'utf8'));let bad=0;for(const t of T){n++;let r;try{r=run(t);}catch(e){r={bad:['THROW '+e.message]};}if(r.bad.length){k++;bad++;console.log(`✗ ${t.id} [${t.sec}] ${t.quote||''}\n    ${t.steps.map(s=>s.join(' ')).join(' → ')}${t.opt?' '+JSON.stringify(t.opt):''}`);r.bad.forEach(b=>console.log('    · '+b));}else if(v)console.log('✓ '+t.id+' '+r.R.map(x=>x.text).join(' | '));}console.log(`${path.basename(f)}: ${T.length-bad}/${T.length}`);}
 console.log(`total ${n-k}/${n}`);process.exitCode=k?1:0;}
