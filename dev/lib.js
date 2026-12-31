// Shared Playwright helper. const {open}=require('./lib.js')
// open(url,{w,h,dpr,dark,touch,stub}) -> {b,ctx,p,errs}. KaTeX is served from node_modules; Google Fonts load from the network.
const fs=require('fs');const {chromium}=require('playwright');
const NM=__dirname+'/../node_modules/katex/dist/';
async function open(url,{w=390,h=780,dpr=1,dark=false,touch=w<900,stub,theme}={}){
  const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:touch,isMobile:touch&&w<700,colorScheme:dark?'dark':'light'});
  const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push('PAGEERR '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('CONSOLE '+m.text()+' '+((m.location()||{}).url||''));});
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/KaTeX\/0\.16\.11\//,r=>{const m=/0\.16\.11\/(.+?)(\?|$)/.exec(r.request().url());const f=NM+m[1];if(!fs.existsSync(f))return r.abort();const t=f.endsWith('.css')?'text/css':f.endsWith('.js')?'text/javascript':'font/woff2';return r.fulfill({body:fs.readFileSync(f),contentType:t,headers:{'access-control-allow-origin':'*'}});});
  if(theme)await p.addInitScript(t=>{const s=()=>document.documentElement&&document.documentElement.setAttribute('data-theme',t);s();document.addEventListener('DOMContentLoaded',s);},theme);
  if(stub)await p.addInitScript(stub);
  await p.goto(url,{waitUntil:'load'});await p.waitForTimeout(300);
  return {b,ctx,p,errs};
}
module.exports={open};
