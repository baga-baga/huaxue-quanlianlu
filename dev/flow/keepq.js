// real route: a graded answer with a multi-line derivation -> 存进错题本 -> 刷题里的“自己拍的题”. node keepq.js <w> <patch|-> <tag>
const { openP } = require('./lib2.js'), stub = require('../claude-stub.js'); const [w, pf, tag] = process.argv.slice(2); const T = String.raw;
const TEXT = T`【答案】1 $\ph=1.32\unit{V}$
## 1
答案：$\ph=1.32\unit{V}$
题目：298.15 K，$c(\ch{MnO_4^-})=c(\ch{Mn^{2+}})=0.10\unit{mol\cdot L^{-1}}$，pH = 2.00，求 $\ph(\ch{MnO_4^-/Mn^{2+}})$。
步骤：
1. 从等温方程推出能斯特方程：
$$\begin{aligned}
\Delta_rG_m&=\Delta_rG_m\st+RT\ln Q\\
-nF\ph&=-nF\ph\st+RT\ln\frac{c(\ch{Mn^{2+}})/c\st}{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}
\end{aligned}$$
2. 代入：
$$
\ph=1.507\unit{V}+\frac{0.0592\unit{V}}{5}\times\lg\frac{0.10\times(1.0\times10^{-2})^8}{0.10}=1.507\unit{V}-0.189\unit{V}=1.318\unit{V}
$$
3. 结果：$\ph=1.32\unit{V}$
依据：[[form-nernst-298]]
易错：$\ch{H^+}$ 的指数是 8，最容易漏`;
(async () => { const x = await openP('http://127.0.0.1:8800/#ask', { w: +w, h: 760, dpr: 2, stub: stub.src({ text: TEXT, step: 10, chunk: 60, think: 60 }) }, pf && pf !== '-' ? require(pf) : {}), p = x.p; await p.waitForTimeout(900);
  await p.fill('#s-ask .pen textarea', '这题怎么做'); await p.click('#s-ask .send'); await p.waitForFunction(() => document.querySelector('#s-ask .end'), null, { timeout: 60000 }); await p.waitForTimeout(500); await p.click('#s-ask [data-a="keep"]'); await p.waitForTimeout(500);
  const S = await p.evaluate(() => { const k = Object.keys(localStorage).filter(k => /mine/.test(k)); return k.map(k => k + ': ' + localStorage[k].slice(0, 1500)); }); console.log(S.join('\n')); await p.evaluate(async () => { location.hash = 'quiz-mine-go'; await new Promise(r => setTimeout(r, 1300)); }); await p.evaluate(async () => { const b = [...document.querySelectorAll('#s-quiz button')].filter(e => e.offsetParent && /看答案|看解析|翻过来|对答案|看/.test(e.textContent)); if (b[0]) b[0].click(); await new Promise(r => setTimeout(r, 900)); });
  const r = await p.evaluate(() => { const D = document.querySelector('#s-quiz .do'); const raw = []; const W = document.createTreeWalker(D, NodeFilter.SHOW_TEXT); let n; while ((n = W.nextNode())) if (/\\[a-z]+|\$\$/.test(n.textContent) && !n.parentElement.closest('.katex')) raw.push(n.textContent.trim().slice(0, 80)); return { hash: location.hash, 没排成的: raw, 展示式: D.querySelectorAll('.katex-display').length, 页宽: document.documentElement.scrollWidth, 高: document.documentElement.scrollHeight }; }); console.log(JSON.stringify(r, null, 1)); await p.setViewportSize({ width: +w, height: Math.min(2200, r.高 + 20) }); await p.waitForTimeout(500); await p.screenshot({ path: `${__dirname}/kq-${tag}-${w}.png` }); console.log(x.errs); await x.b.close(); })();
