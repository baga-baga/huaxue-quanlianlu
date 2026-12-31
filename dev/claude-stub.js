/* claude-stub.js：假的 window.claude，照 sample 的类型说明做，试提问屏用。只在开发时注入，不进产物。
   Playwright：open(url, { stub: require('./claude-stub.js').src({ err: 'rate_limited' }) })
   控制台：   粘贴整个文件，再 STUB.set({...})。页面运行中也能改 STUB.*，下一次调用生效。
   选项  off 关掉（use 得到 null）        wait 毫秒后 use 才有结果
         err 'not_granted' 等，直接失败    after 吐了多少字以后才失败（配合 err）   reason 'usage_limit'
         tools false 不支持工具            images false 不支持照片                  maxImages
         think 毫秒，第一个字之前          step 毫秒，两次吐字之间                  chunk 每次几个字
         truncated 写一半就到上限          fallback 指名的型号用不上                text 自己给回答
   STUB.calls 记下每次调用的输入、选项、工具来回，拿来断言。 */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = { src: o => `(${make})(window,${JSON.stringify(o || {})})` }; else make(root, root.STUB_OPT || {}); })(typeof window === 'undefined' ? null : window, function (window, opt) {
  const S = window.STUB = Object.assign({ off: false, wait: 0, err: '', after: 0, reason: '', tools: true, images: true, maxImages: 5, think: 120, step: 12, chunk: 14, truncated: false, fallback: false, text: '' }, opt, { calls: [], running: 0, set(o) { Object.assign(S, o); return S; } });
  const T = String.raw, bad = m => ({ code: 'invalid_request', message: m }), nap = (ms, sig) => new Promise((ok, no) => { const t = setTimeout(ok, ms); if (sig) sig.addEventListener('abort', () => { clearTimeout(t); no({ code: 'cancelled', message: 'aborted' }); }, { once: true }); });
  const QUIZ = T`【答案】1 B；2 错；3 $\ph=1.32\unit{V}$；4 AC
## 1
答案：B
题目：在含有 $\ch{AgCl}$ 沉淀的试管里加入足量氨水，下列说法正确的是
- A 错：沉淀变成棕黑色的 $\ch{Ag_2O}$ 并留在管底｜氨水过量时 $\ch{Ag^+}$ 被 $\ch{NH_3}$ 配位，浓度低到析不出 $\ch{Ag_2O}$
- B 对：沉淀溶解，得到无色溶液｜生成 $\ch{[Ag(NH_3)_2]^+}$，溶液里 $Q<\ch{K}_{sp}^{\ominus}$，沉淀不断溶解
- C 错：沉淀不溶，因为 $K_{sp}^{\ominus}$ 很小｜配位反应把 $\ch{Ag^+}$ 不断拿走，溶解平衡会右移
- D 错：放出氯气｜这里没有元素变价，$\ch{Cl^-}$ 仍是 $\ch{Cl^-}$
依据：[[ID1]] [[lab:agcl-nh3]]
易错：只看溶度积小就说不溶，忘了还有配位
## 2
答案：错
题目：溶度积大的难溶电解质，溶解度一定大。
理由：类型相同（比如都是 AB 型）才能直接比。$\ch{AgCl}$ 的 $K_{sp}^{\ominus}$ 比 $\ch{Ag_2CrO_4}$ 大，溶解度却小。
依据：[[prop-ksp-compare]]
## 3
答案：$\ph=1.32\unit{V}$
题目：298.15 K，$c(\ch{MnO_4^-})=c(\ch{Mn^{2+}})$，pH = 2.00，求 $\ph(\ch{MnO_4^-/Mn^{2+}})$。已知 $\ph\st=1.507\unit{V}$。
步骤：
1. 电极反应：$\ch{MnO_4^- + 8H^+ + 5e^-}\rightleftharpoons\ch{Mn^{2+} + 4H_2O}$
2. 能斯特方程：
$$\ph=\ph\st+\frac{0.0592\unit{V}}{5}\lg\frac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}$$
3. 代入：$\ph=1.507\unit{V}+\dfrac{0.0592\unit{V}}{5}\times\lg(1.0\times10^{-2.00})^8=1.507\unit{V}-0.189\unit{V}$
4. 结果：$\ph=1.32\unit{V}$
依据：[[form-nernst-298]] [[thm-nernst]]
易错：$\ch{H^+}$ 的指数是 8，最容易漏
## 4
答案：AC
题目：（多选）属于缓冲溶液的是
- A 对：$\ch{HAc}$ 和 $\ch{NaAc}$｜弱酸和它的共轭碱都在
- B 错：$\ch{HCl}$ 和 $\ch{NaCl}$｜强酸的共轭碱接不住 $\ch{H^+}$
- C 对：$\ch{NH_3}$ 和 $\ch{NH_4Cl}$｜弱碱和它的共轭酸都在
依据：[[def-buffer]]`;
  const ANS = T`【答案】1 B；2 错；3 $\ph=1.32\unit{V}$；4 AC
## 1
答案：B
理由：银离子和氨配位，沉淀溶解。
## 2
答案：错
理由：类型不同的不能直接比。
## 3
答案：$\ph=1.32\unit{V}$
理由：$1.507-\frac{0.0592}{5}\times16=1.32$。
## 4
答案：AC
理由：弱酸弱碱要和自己的共轭对象在一起。`;
  const TALK = T`先出现的棕黑色沉淀是 $\ch{Ag_2O}$，氨水过量后它又溶解，得到无色的 $\ch{[Ag(NH_3)_2]^+}$ 溶液。

氨水刚滴进去时 $\ch{NH_3}$ 不够配位，溶液里的 $\ch{OH^-}$ 先把银沉下来；继续滴，$\ch{NH_3}$ 多了，**配位**把 $\ch{Ag^+}$ 拿走：
$$\ch{Ag_2O + 4NH_3 + H_2O}=\ch{2[Ag(NH_3)_2]^+ + 2OH^-}$$

| 氨水 | 看到什么 |
|---|---|
| 少量 | 棕黑色沉淀 |
| 过量 | 沉淀消失，无色 |

依据：[[ID1]] [[lab:agcl-nh3]]`;
  async function answer(msgs, o, call) {
    const last = msgs[msgs.length - 1].content, all = msgs.map(m => m.content).join('\n'), pics = o.images ? [].concat(o.images) : []; let id1 = 'prop-ksp-compare';
    const use = async (name, input) => { const t = (o.tools || []).find(t => t.name === name); if (!t) throw new Error('没有工具 ' + name); let out; try { out = await t.execute(input, { signal: o.signal || new AbortController().signal }); const s = typeof out === 'string' ? out : JSON.stringify(out); if (s == null) throw new Error('工具什么也没返回'); if (new TextEncoder().encode(s).length > 32768) throw new Error('工具返回超过 32 KB'); } catch (e) { out = 'Error: ' + (e && e.message); } call.rounds.push({ name, input, out }); return out; };
    if (o.tools) {
      if (/存进错题本/.test(last)) await use('save_question', { q: '盐桥的作用是让电子通过', a: '错', type: 'judge', why: '盐桥里移动的是离子', n: ['def-galvanic-cell'] });
      else { const r = await Promise.all([use('find_in_book', { q: pics.length ? '沉淀 溶解 配位 氨水' : last.slice(-60) }), use('mix_reagents', { list: [['AgNO3', 3], ['氯化钠', 2], ['NH3', 5]] }), use('balance', { eq: 'MnO4^- + Fe^2+ + H^+ = Mn^2+ + Fe^3+ + H2O' })]); if (Array.isArray(r[0]) && r[0][0]) id1 = r[0][0].id; await nap(S.think, o.signal); await use('read_station', { id: id1 }); await use('solve', { q: '能斯特' }); await use('read_station', { id: '没有这一站' }); }
    }
    const t = S.text || (/只要答案。/.test(all) && pics.length ? ANS : pics.length && msgs.length < 4 ? /批改/.test(last) ? QUIZ.replace('答案：B\n', '答案：B\n你写的：C（错）\n') : QUIZ : /接着上面没写完/.test(last) ? '后面还有一句：平衡右移，沉淀溶完为止。' : TALK); return t.replace(/ID1/g, id1);
  }
  async function sample(input, o) {
    o = o || {}; const call = { input, opts: Object.assign({}, o), rounds: [], t: Date.now() }; S.calls.push(call);
    const msgs = typeof input === 'string' ? [{ role: 'user', content: input }] : input; let bytes = 0;
    if (!Array.isArray(msgs) || !msgs.length || msgs[0].role !== 'user' || msgs[msgs.length - 1].role !== 'user') throw bad('turns must start and end on user'); for (const m of msgs) { if (!/^(user|assistant)$/.test(m.role) || typeof m.content !== 'string' || !m.content.trim()) throw bad('empty or malformed turn'); bytes += new TextEncoder().encode(m.content).length; } if (bytes > 262144) throw { code: 'prompt_too_large', message: '' };
    if (o.signal && !(o.signal instanceof AbortSignal)) throw bad('signal'); if (o.onText && typeof o.onText !== 'function') throw bad('onText'); if (o.tools && o.cache) throw bad('cache with tools'); if (o.modelTier && !/^(quick|default|complex|inherit)$/.test(o.modelTier)) throw bad('modelTier');
    if (o.images) { const a = [].concat(o.images); if (!S.images) throw { code: 'images_unavailable', message: '' }; if (a.length > S.maxImages || a.some(b => !(b instanceof Blob) || !/^image\/(jpeg|png|webp|gif)$/.test(b.type))) throw { code: 'image_rejected', message: '' }; call.sizes = a.map(b => b.size); }
    if (o.tools) { if (!S.tools) throw { code: 'tools_unavailable', message: '' }; const seen = {}; for (const t of o.tools) { if (!/^[\w-]{1,128}$/.test(t.name) || seen[t.name] || !t.description || new TextEncoder().encode(t.description).length > 1024 || typeof t.execute !== 'function' || (t.inputSchema && (t.inputSchema.type !== 'object' || JSON.stringify(t.inputSchema).length > 4096))) throw bad('tool ' + t.name); seen[t.name] = 1; } }
    if (o.signal && o.signal.aborted) throw { code: 'cancelled', message: '' }; const fail = t => Object.assign({ code: S.err, message: 'stub' }, S.reason ? { reason: S.reason } : {}, t && S.err !== 'refused' ? { text: t } : {}); if (S.err && !S.after) { await nap(S.think, o.signal); throw fail(); }
    S.running++; let text = ''; try {
      await nap(S.think, o.signal); const full = await answer(msgs, o, call), stop = S.truncated ? Math.floor(full.length * .6) : full.length; await nap(S.think, o.signal);
      while (text.length < stop) { const d = full.slice(text.length, Math.min(stop, text.length + S.chunk)); text += d; if (o.onText && text.trim()) try { o.onText({ text, delta: d }); } catch (e) { console.error(e); } if (S.err && S.after && text.length >= S.after) throw fail(text); await nap(S.step, o.signal); }
      const tier = o.modelTier || 'default'; return Object.assign({ text, truncated: !!S.truncated, modelTierApplied: tier }, o.model && !S.fallback ? { modelApplied: o.model } : {});
    } catch (e) { if (e && e.code === 'cancelled' && text) e.text = text; throw e; } finally { S.running--; }
  }
  sample.limits = async () => Object.assign({ maxPromptBytes: 262144, modelTiers: ['default', 'complex', 'quick', 'inherit'] }, S.images ? { images: { maxCount: S.maxImages, maxInputBytes: 20971520, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } } : {}, S.tools ? { tools: { maxCount: 16 } } : {}); Object.freeze(sample);
  window.claude = Object.freeze({ use: async n => { await new Promise(r => setTimeout(r, S.wait)); return n === 'sample' && !S.off ? sample : null; } });
});
