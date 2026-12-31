// node tools/chem/matrix.js → every pair of reagents (and three-step follow-ups with acid, base, ammonia): solver failures,
// unbalanced equations, slow cases, negative amounts. Writes matrix.tsv (what the bench says for every pair) for reviewers.
const {C,eq}=require('./pair.js'),fs=require('fs');
const amt=r=>r.pure?.2:r.drop?.15:/c$/.test(r.id)?3:3;
const bad={fail:[],bal:[],slow:[],neg:[]},rows=[];let n=0,tot=0;
const col=id=>id==='H2O'?{H:2,O:1}:C.atoms(C.byId[id].f);
function check(tag,r){n++;const e=r.st.eq;if(!e)return;if(!e.ok)bad.fail.push(tag+' res '+e.res);
 for(const k in r.st.n)if(r.st.n[k]<-1e-9)bad.neg.push(tag+' '+k+' '+r.st.n[k]);
 for(const q of r.eqs){const s={};q.l.forEach(([k,i])=>{const a=col(i);for(const x in a)s[x]=(s[x]||0)-k*a[x]});q.r.forEach(([k,i])=>{const a=col(i);for(const x in a)s[x]=(s[x]||0)+k*a[x]});const w=Object.keys(s).filter(x=>Math.abs(s[x])>1e-9);if(w.length)bad.bal.push(tag+'  '+eq(q)+'  '+w.map(x=>x+':'+s[x]).join(','));}}
const R=C.D.reagent;
for(let i=0;i<R.length;i++)for(let j=0;j<R.length;j++){if(i===j)continue;const a=R[i],b=R[j];if(a.pure&&b.pure)continue;const v=C.vessel(),t0=process.hrtime.bigint();
 const go=(id,m,o)=>C.mix(v,id,m,o);
 try{ if(a.pure){go('H2O',3);} go(a.id,amt(a));const r=go(b.id,amt(b));const ms=Number(process.hrtime.bigint()-t0)/1e6;tot+=ms;if(ms>150)bad.slow.push(`${a.id}+${b.id} ${ms.toFixed(0)}ms`);check(a.id+'+'+b.id,r);
  rows.push([a.id,b.id,a.nm,b.nm,r.st.eq?r.st.eq.pH.toFixed(1):'',r.text,r.eqs.map(eq).join(' ; '),r.st.pending.map(p=>p.key+'@'+p.after).join(' ')].join('\t'));
 }catch(e){bad.fail.push(a.id+'+'+b.id+' THROW '+e.message);}
}
fs.writeFileSync(require('os').tmpdir()+'/matrix.tsv',rows.join('\n'));
console.log('pairs',n,'avg ms',(tot/n).toFixed(1));for(const k in bad){console.log(k,bad[k].length);bad[k].slice(0,40).forEach(x=>console.log('   ',x));}
