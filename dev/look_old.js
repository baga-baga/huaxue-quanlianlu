const {open}=require('./lib.js');
(async()=>{
 const {b,p,errs}=await open('http://127.0.0.1:8801/',{w:390,h:844,dpr:1});
 const shot=async(n,full)=>p.screenshot({path:'dev/shots/old_'+n+'.png',fullPage:!!full});
 await p.waitForTimeout(800); await shot('home'); await shot('home_full',true);
 for(const [n,h] of [['map','#map'],['s73','#s73-potential'],['sheet','#sheet'],['quiz','#quiz'],['asks','#asks'],['search','#search']]){ await p.goto('http://127.0.0.1:8801/'+h); await p.waitForTimeout(1500); await shot(n); }
 console.log(errs.join('\n')||'no errors');
 await b.close();
})();
