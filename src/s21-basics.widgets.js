W('work-path', function (el, Plot) {
  const p = Plot.make(el, { x: [-0.16, 2.5], y: [-0.25, 2.5], height: 350, xlabel: 'V / L', ylabel: 'p / (100 kPa)', xstep: 0.5, ystep: 0.5 });
  const ctl = Plot.controls(el);
  const out = Plot.readout(el);
  let N = 1;
  ctl.slider({ label: '外压分几步降', min: 1, max: 40, step: 1, value: 1, fmt: v => v + ' 步' }, v => { N = Math.round(v); p.redraw(); });
  ctl.note('1 步 = 一下子降到 100 kPa');
  p.draw = g => {
    let w = 0, V0 = 1;
    for (let k = 1; k <= N; k++) {
      const pk = 2 - k / N, Vk = 2 / pk;
      g.rect(V0, 0, Vk - V0, pk, { fill: g.c.accent, alpha: 0.28, stroke: g.c.accent, width: N > 12 ? 1 : 1.6 });
      w += pk * (Vk - V0); V0 = Vk;
    }
    g.fn(V => 2 / V, { color: g.c.muted, dash: true, from: 0.82, to: 2.4, width: 1.6 });
    g.text(1.3, 2 / 1.3, 'pV = 常数', { color: g.c.muted, dx: 8, dy: -12 });
    g.dot(1, 2, { color: g.c.red, label: '始态', dy: -12 });
    g.dot(2, 1, { color: g.c.blue, label: '终态', dy: -12 });
    const lim = 200 * Math.log(2);
    out.html(['气体对外做功 ', { tex: '-W=' + (w * 100).toFixed(1) + '\\,\\mathrm{J}' }, '　步数无穷多时的上限是 ' + lim.toFixed(1) + ' J。始末态没变，功却跟着步数变。']);
  };
});
