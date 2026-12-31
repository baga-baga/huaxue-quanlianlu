// 装进页面：记住“眼前这个字”，换了摆法、重新排过、整页刷新以后再去找它。
// 先认同一个字；字没了就认同一格（表里）或同一段（表外），再按原来在格子、段落里的比例折算
module.exports.install = () => {
  const vis = e => { const d = e.cloneNode(true); d.querySelectorAll('.katex-mathml,.tcl').forEach(x => x.remove()); return d.textContent.replace(/[\s\u200b\u00a0]+/g, ''); };
  const docNow = () => [...document.querySelectorAll('#s-book .doc')].find(d => d.offsetParent);
  const chr = (n, o) => { const r = document.createRange(); const k = Math.min(o, n.textContent.length - 1); r.setStart(n, Math.max(0, k)); r.setEnd(n, Math.max(0, k) + 1); const b = r.getBoundingClientRect(); return b.height ? b.top : null; };
  const near = n => { const e = n.nodeType === 1 ? n : n.parentElement; return e.closest('td,th,.tcv,.tch') || e.closest('.katex-display') || e.closest('button,.w-cap,.w-read,p,li,h2,h3,.w-body') || e; };
  const kind = b => b.matches('td,th,.tcv,.tch') ? 'cell' : b.matches('.katex-display') ? 'disp' : 'par';
  const key = b => b.matches('.katex-display') ? ((b._one || b).querySelector('annotation') || b).textContent.replace(/\s+/g, '') : vis(b);
  const list = (doc, k) => [...doc.querySelectorAll(k === 'cell' ? 'td,th,.tcv,.tch' : k === 'disp' ? '.katex-display' : 'button,.w-cap,.w-read,p,li,h2,h3,.w-body')].filter(e => e.getClientRects().length);
  window.__mark = (ys = [100, 130, 160, 200, 250, 300], x = 40) => {
    const doc = docNow(); for (const y of ys) { const r = document.caretRangeFromPoint(x, y); if (!r) continue; const n = r.startContainer; if (n.nodeType !== 3 || !doc.contains(n) || !n.textContent.trim()) continue; const top = chr(n, r.startOffset); if (top == null) continue; const b = near(n), K = key(b); if (!K) continue; const br = b.getBoundingClientRect(), k = kind(b), all = list(doc, k).filter(e => key(e) === K), tr = n.parentElement.closest('tr,.tc');
      return window.__a = { n, o: r.startOffset, y: Math.round(top), f: (top - br.top) / Math.max(1, br.height), k, K, nth: all.indexOf(b), same: all.length, t: n.textContent.slice(Math.max(0, r.startOffset - 4), r.startOffset + 14).trim(), head: tr && tr.firstElementChild ? vis(tr.firstElementChild) : '', node: (n.parentElement.closest('.node[id]') || {}).id || '', sy: scrollY }; }
    return null; };
  window.__info = () => { const a = window.__a; return a && { y: a.y, t: a.t, k: a.k, head: a.head.slice(0, 16), same: a.same, node: a.node, sy: Math.round(a.sy) }; };
  window.__save = () => { const a = window.__a; return a && { y: a.y, f: a.f, k: a.k, K: a.K, nth: a.nth, same: a.same, t: a.t, head: a.head }; };
  window.__find = a0 => { const a = a0 || window.__a, doc = docNow(); if (!a || !doc) return null; if (a.n && a.n.isConnected && a.n.parentElement.getClientRects().length) { const t = chr(a.n, a.o); if (t != null) return { y: Math.round(t), by: '同一个字' }; }
    const L = list(doc, a.k).filter(e => key(e) === a.K); if (!L.length) return { y: null, by: '找不到' }; let e = L.length === a.same ? L[a.nth] : L[0]; if (a.k === 'cell' && L.length > 1 && a.head) { const z = L.find(c => { const r = c.closest('tr,.tc'); return r && r.firstElementChild && vis(r.firstElementChild) === a.head; }); if (L.length !== a.same && z) e = z; }
    const r = e.getBoundingClientRect(); return { y: Math.round(r.top + a.f * r.height), by: a.k === 'cell' ? '同一格' : a.k === 'disp' ? '同一条公式' : '同一段' }; };
};
