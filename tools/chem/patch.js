// node tools/chem/patch.js fix.json     the only way agents change web/assets/chem-data.js (several work on it at the same time)
// fix.json: [{old:"exact text, one or more whole lines", new:"what replaces it", why:"…", by:"agent name"}, {after:"exact line", new:"lines to insert below it", …}]
// All operations of one file go in together or not at all. Each text to find must occur exactly once. The result must load in
// chem.js, keep every half reaction balanced and survive a short fuzz run; otherwise nothing is written and the reason is printed.
const fs=require('fs'),path=require('path'),cp=require('child_process'),root=path.join(__dirname,'../..'),file=path.join(root,'web/assets/chem-data.js'),lock=path.join(root,'web/assets/.chem-data.lock'),log=path.join(root,'notes/chem/changes.tsv');
const sleep=ms=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
let ops=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));if(!Array.isArray(ops))ops=[ops];
let got=false;for(let i=0;i<600&&!got;i++){try{fs.mkdirSync(lock);got=true;}catch(e){try{if(Date.now()-fs.statSync(lock).mtimeMs>60000)fs.rmdirSync(lock);}catch(x){}sleep(200);}}if(!got){console.error('locked too long, try again');process.exit(1);}
let code=0;const tmp=path.join(root,'web/assets/chem-data.new.'+process.pid+'.js');
try{let s=fs.readFileSync(file,'utf8');
 ops.forEach((o,i)=>{const k=o.old||o.after;if(!k||typeof o.new!=='string')throw new Error(`op ${i}: needs old|after and new`);const n=s.split(k).length-1;if(n!==1)throw new Error(`op ${i}: text found ${n} times, must be exactly once: ${k.slice(0,120)}`);s=o.old?s.replace(k,()=>o.new):s.replace(k,()=>k+'\n'+o.new);});
 fs.writeFileSync(tmp,s);
 const t=cp.spawnSync('node',[path.join(__dirname,'selfcheck.js'),tmp],{encoding:'utf8',timeout:60000});if(t.status!==0)throw new Error('self-check failed:\n'+(t.stdout+t.stderr).slice(0,1800));
 fs.renameSync(tmp,file);fs.appendFileSync(log,ops.map(o=>[new Date().toISOString(),o.by||'?',(o.old||'after '+o.after).replace(/\s+/g,' ').slice(0,200),o.new.replace(/\s+/g,' ').slice(0,300),(o.why||'').replace(/\s+/g,' ')].join('\t')).join('\n')+'\n');console.log(`applied ${ops.length} change(s)`);
}catch(e){console.error('NOT applied. '+e.message);code=1;try{fs.unlinkSync(tmp);}catch(x){}}
fs.rmdirSync(lock);process.exit(code);
