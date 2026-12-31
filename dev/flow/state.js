// 在页面里跑：把眼前这节里每张表、每条公式现在的样子抄下来
module.exports.state = () => {
  const doc = [...document.querySelectorAll('#s-book .doc')].find(d => d.offsetParent), at = e => (e.closest('.node[id]') || e.closest('[id]') || {}).id || '';
  const vis = e => { const d = e.cloneNode(true); d.querySelectorAll('.katex-mathml').forEach(x => x.remove()); return d.textContent.replace(/[\s\u200b\u00a0]+/g, ''); };
  const cls = e => [...e.classList].sort().join(' ');
  return {
    T: [...doc.querySelectorAll('.tbl')].map((e, i) => { const t = e.querySelector('table'); return { i, at: at(e), cls: cls(e), t0: !!e._t0, sty: e.getAttribute('style') || '', tsty: t ? t.getAttribute('style') || '' : '', txt: vis(e), ann: [...e.querySelectorAll('annotation')].map(a => a.textContent).join('¦'), sw: e.scrollWidth, cw: e.clientWidth, h: Math.round(e.getBoundingClientRect().height), aria: (e.getAttribute('role') || '') + '|' + (e.getAttribute('aria-label') || '') + '|' + (e.getAttribute('tabindex') || ''), show: !!e.offsetParent }; }),
    F: [...doc.querySelectorAll('.katex-display')].map((e, i) => ({ i, at: at(e), cls: cls(e), one: !!e._one, sty: e.getAttribute('style') || '', txt: vis(e), ann: [...e.querySelectorAll('annotation')].map(a => a.textContent).join('¦'), k: e.querySelectorAll(':scope > .katex').length, br: e.querySelectorAll('br').length, sw: e.scrollWidth, cw: e.clientWidth, h: Math.round(e.getBoundingClientRect().height), show: !!e.offsetParent })),
    I: [...doc.querySelectorAll('.katex')].filter(k => !k.closest('.katex-display,.widget')).map((k, i) => ({ i, at: at(k), cls: cls(k), txt: vis(k), ann: (k.querySelector('annotation') || {}).textContent || '', cell: !!k.closest('td,th,.tcs'), w: Math.round(k.getBoundingClientRect().width) }))
  };
};
