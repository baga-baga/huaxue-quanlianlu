// node tools/chem/pair.js A:mL B:mL [C:mL …] [t=80] [slow]   what the bench would show, step by step
const C=require(process.env.CHEM||'../../web/assets/chem.js')(require(process.env.DATA||'../../web/assets/chem-data.js'));
const name=id=>id==='H2O'?'H_2O':(C.byId[id]||{f:id}).f;
const plain=f=>f.replace(/_\{?(\d+)\}?/g,(m,d)=>[...d].map(x=>'₀₁₂₃₄₅₆₇₈₉'[x]).join('')).replace(/\^\{?(\d*)([+-])\}?/g,(m,d,g)=>[...d].map(x=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]).join('')+(g==='+'?'⁺':'⁻'));
const eq=q=>{const f=([k,i])=>(k>1?k+' ':'')+plain(name(i))+(C.byId[i]&&C.byId[i].gas?'↑':C.byId[i]&&C.kind(i)==='s'?'↓':'');return q.l.map(f).join(' + ').replace(/[↑↓]/g,'')+' = '+q.r.map(f).join(' + ');};
module.exports={C,eq,plain,name};
if(require.main===module){const a=process.argv.slice(2),o={slow:a.includes('slow'),air:a.includes('air')};a.forEach(x=>{if(/^t=/.test(x))o.temp=+x.slice(2)});const v=C.vessel();
for(const x of a.filter(x=>x.includes(':'))){const [i,m]=x.split(':');const r=(a.includes('mix')?C.mix:C.pour)(v,i,+m,o),e=r.st.eq;console.log(`\n+ ${C.reag(i).nm} ${m}   pH ${e?e.pH.toFixed(2):'-'} ${e&&!e.ok?'NOT OK':''}\n  ${r.text}  [${r.look.cn} ${r.look.rgb}]${r.look.solids.map(s=>' '+s.id+' '+(s.n*1e3).toPrecision(3)+'mmol').join('')}`);r.eqs.forEach(q=>console.log('    '+eq(q)+'   ξ '+(q.xi*1e3).toPrecision(3)+' mmol'));r.st.redox.forEach(q=>console.log('    redox',q.key,q.a,q.b,'xi',(q.xi*1e3).toPrecision(3),'ΔE',q.d0&&q.d0.toFixed(2)));if(r.st.pending.length)console.log('    later:',r.st.pending.map(p=>p.key+' '+p.after+'s').join('  '));}}
