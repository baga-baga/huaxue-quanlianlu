__secLoaded("s125-chromatography", "<div class=\"callout warn toc-note\"><span class=\"lab\">没对过原文</span><p>课本这一章的正文没有公开，这里照出版社公布的目录、页码和二维码清单写，例题和数据没有逐条对过课本。数据用手册值，末位可能和课本附录不同。</p></div>\n<div class=\"sec-intro\">\n<h3 id=\"s125-chromatography-h1\">这一节在全图里的位置</h3>\n<p>层析就是第 9 章的色谱，只是用来分离，不一定接检测器。组分在固定相和流动相之间分配，分配系数（<a href=\"#def-partition-coefficient-chrom\">色谱法与分配系数 K</a>）大的走得慢。第 9 章在柱子里看的是保留时间，这一节在一张纸或一块薄板上看的是斑点走了多远，换成距离以后，<a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a> 的推理一步不改就给出比移值的公式。</p>\n<div class=\"chain\"><a href=\"#def-planar-chromatography\">纸层析、薄层层析与比移值 R f</a><span class=\"arr\">→</span><a href=\"#form-rf-k\">比移值与分配系数：R f = 1/(1 + K·V s/V m)</a><span class=\"arr\">→</span><a href=\"#meth-column-chromatography\">柱层析</a></div>\n<p><b>本节你会拿到</b></p>\n<ul>\n<li>纸层析和薄层层析的固定相、流动相各是什么，靠分配还是靠吸附，比移值怎样量，斑点怎样显色和定量。</li>\n<li>比移值与分配系数的关系 $R_{\\mathrm f}=1/(1+KV_s/V_m)$，以及由它看出的极性规律。</li>\n<li>柱层析的做法，吸附剂的活性与含水量的关系，洗脱剂的选择。</li>\n</ul></div>\n<h2 id=\"s125-planar\">12.5.1 纸层析和薄层层析</h2>\n<article class=\"node\" id=\"def-planar-chromatography\" data-kind=\"def\" data-title=\"纸层析、薄层层析与比移值 R_f\" data-deps=\"def-partition-coefficient-chrom\">\n<div class=\"motive\"><p>柱色谱要用泵和检测器。只想知道一个混合物里有几种成分、某种成分在不在，有更简单的做法：把试液点在一张纸上，让溶剂从下往上爬，各组分被溶剂带着走不同的距离，分成几个斑点。</p></div>\n<div class=\"stmt\"><p><b>纸层析</b>以滤纸为载体，纤维素上的羟基以氢键吸着的水为固定相（风干的滤纸也含有这部分水），与水不相溶或部分相溶的有机溶剂为流动相，组分靠在两相中<a href=\"#def-partition-coefficient-chrom\">分配系数</a>的不同而分离。</p>\n<p><b>薄层层析</b>把硅胶、氧化铝等吸附剂均匀地涂在玻璃板上成一薄层作固定相，有机溶剂作流动相，组分主要靠在吸附剂表面吸附能力的不同而分离。</p>\n<p>操作时在纸条或薄板下端约一两厘米处点上试液，这条线叫原点。把下端浸入流动相（<b>展开剂</b>），展开剂靠毛细作用上升，带动各组分移动。展开剂前沿接近上端时取出，标出前沿，晾干后显色。组分移动的程度用<b>比移值</b>表示：\n$$R_{\\mathrm f}=\\frac{a}{b},$$\n$a$ 是原点到斑点中心的距离，$b$ 是原点到溶剂前沿的距离。斑点走不到前沿的前面，所以 $0\\le R_{\\mathrm f}\\le1$：留在原点不动的组分 $R_{\\mathrm f}=0$，完全随前沿走的组分 $R_{\\mathrm f}=1$。</p></div>\n<div class=\"remark\"><p><b>显色。</b> 有颜色的组分直接可见；无色的用显色剂显色，例如氨基酸喷茚三酮后加热显紫色，许多有机物用碘蒸气熏后显黄棕色，或者在含荧光剂的薄板上用紫外灯照看暗斑。</p>\n<p><b>定性。</b> $R_{\\mathrm f}$ 受展开剂的组成、温度、纸或吸附剂的种类和含水量、展开缸里溶剂蒸气是否饱和等条件影响，不同实验室的数值难以直接比较。鉴定时把标准物质和试样点在同一张纸或同一块板上展开，比较两者的 $R_{\\mathrm f}$。</p>\n<p><b>定量。</b> 准确的做法是把斑点剪下或刮下，用溶剂把组分洗脱下来，再用分光光度法等测定。也可以在板上直接比较：与一系列已知量的标准斑点比面积和颜色深浅（半定量），或用薄层扫描仪测量斑点对光的吸收。</p></div>\n<div class=\"role\"><p><a href=\"#form-rf-k\">比移值与分配系数：R_f = 1/(1 + K·V_s/V_m)</a> 把 $R_{\\mathrm f}$ 和分配系数联系起来。</p></div>\n</article>\n<article class=\"node\" id=\"form-rf-k\" data-kind=\"form\" data-title=\"比移值与分配系数：R_f = 1/(1 + K·V_s/V_m)\" data-deps=\"def-planar-chromatography prop-retention-k\">\n<div class=\"motive\"><p><a href=\"#def-planar-chromatography\">比移值</a> $R_{\\mathrm f}$ 是在纸上量出来的距离之比，分配系数是一个平衡常数。层析为什么能分离，要靠两者之间的关系来说明，这和 <a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a> 把保留时间与分配系数接起来是同一个问题。</p></div>\n<div class=\"stmt\"><p>设层析介质中固定相和流动相的体积分别为 $V_s$、$V_m$，组分的分配系数为 $K$，$k=KV_s/V_m$。则\n$$R_{\\mathrm f}=\\frac{1}{1+k}=\\frac{1}{1+K\\,V_s/V_m}.$$\n由此，两组分的分配系数之比为\n$$\\frac{K_2}{K_1}=\\frac{1/R_{\\mathrm f2}-1}{1/R_{\\mathrm f1}-1}.$$</p></div>\n<div class=\"idea\"><p><a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a> 证明了组分的平均移动速度是流动相的 $1/(1+k)$。时间相同，距离之比就是速度之比。</p></div>\n<div class=\"proof\"><p class=\"step\">分配处处达到平衡时，按 <a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a>，组分在流动相中的物质的量占 $n_m/(n_m+n_s)=1/(1+k)$。</p>\n<p class=\"step\">组分分子在流动相中时随展开剂以相同的速度前进，在固定相中时不动。一个分子在一段时间里有 $1/(1+k)$ 的时间在流动相中，它的平均速度就是展开剂速度的 $1/(1+k)$。</p>\n<p class=\"step\">斑点中心和溶剂前沿从原点同时出发，走过的时间相同，距离之比等于速度之比：$R_{\\mathrm f}=a/b=1/(1+k)$。</p>\n<p class=\"step\">对两个组分分别写 $1/R_{\\mathrm f}-1=K\\,V_s/V_m$，相除消去 $V_s/V_m$，得 $K_2/K_1$。<span class=\"qed\">∎</span></p></div>\n<div class=\"remark\"><p>由这个关系可以看出极性的规律。纸层析的固定相是水，极性大、能与水形成氢键的组分在水中分配得多，$K$ 大，$R_{\\mathrm f}$ 小。硅胶薄层表面有大量羟基，极性组分被吸附得牢，$R_{\\mathrm f}$ 也小；换用极性大的展开剂，它与组分争夺吸附位置，各组分的 $R_{\\mathrm f}$ 都增大。$R_{\\mathrm f}$ 在 $0.2\\sim0.8$ 之间最好用，太靠近原点或前沿，斑点挤在一起，测量误差也大。推导假定展开剂各处都以前沿的速度前进、分配处处达到平衡。实际的纸或薄板上，前沿附近的展开剂比后面少，量出的 $R_{\\mathrm f}$ 比 $1/(1+k)$ 略小，这个公式用来看趋势和估算比值。</p></div>\n<div class=\"role\"><p>下面的图画出这条曲线和对应的纸条。<a href=\"#meth-column-chromatography\">柱层析</a> 把同样的分配搬进柱子。</p></div>\n</article>\n<div class=\"example\"><div class=\"ex-q\"><p><b>例 4</b>　两种组分在同一张滤纸上展开，溶剂前沿离原点 $12.0\\unit{cm}$，两斑点中心离原点分别为 $4.8\\unit{cm}$ 和 $7.2\\unit{cm}$。(1) 求两者的 $R_{\\mathrm f}$；(2) 求两者分配系数之比；(3) 若改用 $15.0\\unit{cm}$ 的展开距离，两斑点中心相距多远？</p></div><div class=\"ex-a hide\"><p><b>怎么想到的</b>　条件不变时 $R_{\\mathrm f}$ 不变，改变的只是前沿走的距离。</p>\n<p><b>解</b>　(1) $R_{\\mathrm f1}=4.8/12.0=0.40$，$R_{\\mathrm f2}=7.2/12.0=0.60$。</p>\n<p>(2) $R_{\\mathrm f}$ 小的分配系数大，\n$$\\frac{K_1}{K_2}=\\frac{1/0.40-1}{1/0.60-1}=\\frac{1.50}{0.667}=2.25.$$</p>\n<p>(3) 斑点间距 $=(0.60-0.40)\\times15.0=3.0\\unit{cm}$，原来是 $2.4\\unit{cm}$。</p>\n<p><b>回头看</b>　分配系数相差一倍多，$R_{\\mathrm f}$ 只差 $0.20$。展开距离加长能拉开斑点间距，但斑点在展开过程中也在扩散变大，加长距离的效果有限，与第 9 章分离度只随柱长的平方根增加是同一个道理。</p></div></div>\n<div class=\"widget\" data-w=\"c12-rf\" data-title=\"比移值和分配系数\" data-caption=\"左边黑线是比移值 Rf = 1/(1 + K·Vs/Vm) 随 lg K 的变化，红点、蓝点是两个组分；右边是展开 10.0 cm 后的纸条，灰色虚线是原点，绿色虚线是溶剂前沿，斑点按各自的 Rf 画在纸条上。拖动滑块改变两个组分的 lg K 和固定相与流动相的体积比 Vs/Vm。\"></div>\n<h2 id=\"s125-column\">12.5.2 柱层析</h2>\n<article class=\"node\" id=\"meth-column-chromatography\" data-kind=\"meth\" data-title=\"柱层析\" data-deps=\"form-rf-k prop-retention-k\">\n<div class=\"motive\"><p>纸和薄板能装的试样只有微克到毫克，想把几克混合物分开、拿到纯的组分，要把固定相装进一根粗柱子。</p></div>\n<div class=\"stmt\"><p>在玻璃柱中装入氧化铝、硅胶等吸附剂作固定相（吸附柱层析），或装入吸着固定液的担体，以固定液为固定相（分配柱层析）。流动相都是液体，叫洗脱剂。把试样溶液加在柱顶，再用洗脱剂不断冲洗。各组分在柱中以不同的速度下移，分配系数小的先流出柱子，在柱下分段收集。</p>\n<p>吸附剂的吸附能力叫<b>活性</b>，主要由含水量决定：含水越多，活性越低。通常把活性分成 Ⅰ 到 Ⅴ 级，Ⅰ 级含水最少，活性最高。吸附剂用前加热除去水分叫活化（硅胶薄层板一般在 $110\\,{}^\\circ\\mathrm C$ 左右烘干），加入一定量的水又可以把活性降下来。</p>\n<p>在硅胶、氧化铝这类极性吸附剂上，洗脱剂的洗脱能力随极性增大而增强，常见的大致顺序是</p>\n<p>石油醚 $&lt;$ 苯 $&lt;$ 三氯甲烷 $&lt;$ 乙醚 $&lt;$ 乙酸乙酯 $&lt;$ 丙酮 $&lt;$ 乙醇 $&lt;$ 甲醇 $&lt;$ 水。</p>\n<p>分离极性大的组分，宜用活性较低的吸附剂和极性较大的洗脱剂；分离极性小的组分则相反。</p></div>\n<div class=\"proof\"><p class=\"step\">组分在柱中的平均移动速度是洗脱剂流速的 $1/(1+k)$，这与 <a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a>、<a href=\"#form-rf-k\">比移值与分配系数：R_f = 1/(1 + K·V_s/V_m)</a> 的推理相同。$k$ 与 $K$ 成正比，分配系数小的组分走得快，先流出。</p>\n<p class=\"step\">吸附剂表面的极性基团通过<a href=\"#mod-intermolecular-forces\">分子间力</a>和<a href=\"#mod-hydrogen-bond\">氢键</a>吸附组分，也吸附洗脱剂分子，两者争夺同一批吸附位置。洗脱剂极性越大，它占去的位置越多，组分越容易被冲下来，所以洗脱能力随极性增强。水的极性最大，又能与表面羟基形成氢键，吸附剂里的水占住的正是吸附力最强的位置，所以含水量决定活性。</p>\n<p class=\"step\">极性大的组分本来就吸附得牢，$K$ 很大，吸附剂活性高、洗脱剂极性小时它几乎不动；反过来，极性小的组分在活性低的吸附剂和极性大的洗脱剂里 $K$ 太小，随洗脱剂一冲而下，组分之间来不及分开。两种情形都要把 $K$ 调到适中。<span class=\"qed\">∎</span></p></div>\n<div class=\"remark\"><p><b>操作要点。</b> 课本第 372 页有柱层析的视频二维码，下面几条可以对照着看。装柱常用湿法：把吸附剂和洗脱剂调成糊状，一次倒进柱里，边放液边轻敲柱身，让吸附剂自然沉实。柱里不能有气泡和裂缝，液体会抄近路从那里流走，谱带就变得歪斜。吸附剂的上表面要平，盖一小片滤纸或一层砂子，免得加液时冲乱。试样溶在尽量少的弱极性溶剂里，等液面降到吸附剂表面时一次加进去，开始的那一条越窄，流出的谱带越窄。从装柱到收完，液面都不能降到吸附剂表面以下，柱子一干就会开裂进气。洗脱先用极性小的溶剂，再逐步加大极性，吸附得松和吸附得紧的组分就先后下来。流出液按固定的体积分段接收，再用薄层层析（<a href=\"#def-planar-chromatography\">纸层析、薄层层析与比移值 R_f</a>）检查哪几段是同一种组分。</p></div>\n<div class=\"role\"><p>柱层析在柱下接上检测器、换成细颗粒填料和高压泵，就是第 9 章的高效液相色谱。</p></div>\n</article>\n<div class=\"widget\" data-w=\"c12-drill-rf\" data-title=\"练手：比移值、回收率和分离因数\" data-caption=\"随机出题：由斑点和前沿的距离求比移值，由比移值求斑点的位置，由分配系数求比移值，由两个比移值求分配系数之比，求分离后的回收率和分离因数。比移值差 0.01 以内、回收率差 0.1 个百分点以内算对，其余相对误差 2% 以内算对。\"></div>\n<div class=\"sec-summary\">\n<h2 id=\"s125-chromatography-h2\">本节小结</h2>\n<p><a href=\"#def-planar-chromatography\">纸层析、薄层层析与比移值 R_f</a> 用距离之比 $R_{\\mathrm f}$ 描述组分走了多远。<a href=\"#form-rf-k\">比移值与分配系数：R_f = 1/(1 + K·V_s/V_m)</a> 由第 9 章的 <a href=\"#prop-retention-k\">保留时间由分配系数决定：t_R = t_M(1 + k)</a> 直接得到 $R_{\\mathrm f}=1/(1+KV_s/V_m)$：分配系数决定比移值，极性规律也从这里读出。<a href=\"#meth-column-chromatography\">柱层析</a> 把同一个分配过程放进柱子，用来制备纯组分；吸附剂的活性（含水量）和洗脱剂的极性是调节分配系数的两个手段。</p></div>\n", function (W) {
W('c12-rf', function (el, Plot) {
  const B = 10.0;   // solvent front distance on the strip, cm
  let lg1 = -0.2, lg2 = 0.4, ratio = 0.5;
  const p = Plot.make(el, { x: [-3.3, 5.0], y: [-0.2, 1.14], height: 330, axes: false, grid: false });
  const ctl = Plot.controls(el), out = Plot.readout(el);
  const fmtLg = v => v.toFixed(2).replace('-', '−');
  ctl.slider({ label: '组分 1（红）的 lg K', min: -1.5, max: 1.5, step: 0.05, value: lg1, fmt: fmtLg }, v => { lg1 = v; p.redraw(); });
  ctl.slider({ label: '组分 2（蓝）的 lg K', min: -1.5, max: 1.5, step: 0.05, value: lg2, fmt: fmtLg }, v => { lg2 = v; p.redraw(); });
  ctl.slider({ label: '体积比 Vs / Vm', min: 0.1, max: 2, step: 0.05, value: ratio, fmt: v => v.toFixed(2) }, v => { ratio = v; p.redraw(); });
  const tx = { size: 12 };
  p.draw = g => {
    const Rf = lg => 1 / (1 + Math.pow(10, lg) * ratio);
    const lab = (x, y, s, op) => g.text(x, y, s, Object.assign({ color: g.c.muted }, tx, op));
    // left: R_f against lg K
    for (let x = -2; x <= 2; x++) { g.line(x, 0, x, 1, { color: g.c.grid, width: 1 }); lab(x, 0, String(x).replace('-', '−'), { dy: 13, align: 'center' }); }
    for (let y = 0; y <= 1.0001; y += 0.25) { g.line(-2, y, 2, y, { color: g.c.grid, width: 1 }); lab(-2, y, y.toFixed(2), { dx: -5, align: 'right', dy: 0 }); }
    g.line(-2, 0, 2, 0, { color: g.c.muted, width: 1.5 }); g.line(-2, 0, -2, 1.05, { color: g.c.muted, width: 1.5 });
    lab(2, 0, 'lg K', { dy: 28, align: 'right' });
    lab(-2, 1.05, '比移值 Rf', { dx: 4, dy: -6 });
    g.fn(Rf, { color: g.c.ink, width: 2.2, from: -2, to: 2 });
    const r1 = Rf(lg1), r2 = Rf(lg2);
    // right: the paper strip, same vertical scale (origin at 0, front at 1)
    const X0 = 2.75, X1 = 4.05, XC = 3.4;
    g.rect(X0, -0.08, X1 - X0, 1.17, { fill: g.c.grid, alpha: 0.35, stroke: g.c.muted, width: 1.2 });
    g.line(X0, 0, X1, 0, { color: g.c.muted, width: 1.4, dash: true });
    g.line(X0, 1, X1, 1, { color: g.c.green, width: 1.6, dash: true });
    lab(X1, 0, '原点', { dx: 5, dy: 0 });
    g.text(X1, 1, '前沿', Object.assign({ color: g.c.green, dx: 5, dy: 0 }, tx));
    [[lg1, r1, g.c.red, -0.25], [lg2, r2, g.c.blue, 0.25]].forEach(([lg, r, c, off]) => {
      g.line(lg, r, XC + off, r, { color: c, width: 1.2, dash: [3, 4], alpha: 0.7 });
      const pts = []; for (let i = 0; i < 40; i++) { const t = i / 40 * 2 * Math.PI; pts.push([XC + off + 13 * g.px * Math.cos(t), r + 8 * g.py * Math.sin(t)]); }
      g.poly(pts, { fill: c, alpha: 0.55, stroke: c, width: 1.2 });
      if (lg >= -2 && lg <= 2) g.dot(lg, r, { color: c, r: 5.5 });
    });
    const d = Math.abs(r1 - r2) * B, k1 = Math.pow(10, lg1) * ratio, k2 = Math.pow(10, lg2) * ratio;
    out.html(['组分 1：', { tex: 'k=K\\,V_s/V_m=' + k1.toPrecision(3) }, '，', { tex: 'R_{\\mathrm f}=' + r1.toFixed(2) }, '，斑点离原点 ' + (r1 * B).toFixed(1) + ' cm。',
      '\n', '组分 2：', { tex: 'k=' + k2.toPrecision(3) }, '，', { tex: 'R_{\\mathrm f}=' + r2.toFixed(2) }, '，斑点离原点 ' + (r2 * B).toFixed(1) + ' cm。',
      '\n', '两个分配系数之比 ' + (rK => rK >= 100 ? rK.toFixed(0) : rK.toPrecision(3))(Math.pow(10, Math.abs(lg2 - lg1))) + '，斑点中心相距 ' + d.toFixed(1) + ' cm' + (d < 1 ? '，斑点本身有大小，可能连成一片。' : '。')]);
  };
  p.redraw();
});

W('c12-drill-rf', function (el, Plot) {
  const T = Plot.sciTex;
  Plot.drill(el, () => {
    const kind = Plot.pick(['rf', 'pos', 'rfK', 'ratio', 'recovery', 'sep']);
    if (kind === 'rf') {
      const b = Plot.pick([8.0, 10.0, 12.0, 15.0]), a = +(b * Plot.pick([0.18, 0.25, 0.32, 0.45, 0.56, 0.63, 0.72, 0.85])).toFixed(1);
      return {
        q: ['纸层析展开后，溶剂前沿离原点 ', { tex: b.toFixed(1) + '\\,\\mathrm{cm}' }, '，某斑点中心离原点 ', { tex: a.toFixed(1) + '\\,\\mathrm{cm}' }, '。它的比移值是多少？'],
        ans: a / b, abs: 0.01, unit: '',
        sol: [{ tex: 'R_{\\mathrm f}=a/b=' + a.toFixed(1) + '/' + b.toFixed(1) + '=' + (a / b).toFixed(2) }, '。']
      };
    }
    if (kind === 'pos') {
      const rf = Plot.pick([0.22, 0.35, 0.41, 0.58, 0.66, 0.74]), b = Plot.pick([10.0, 12.0, 14.0, 16.0]);
      return {
        q: ['某组分在一定条件下的 ', { tex: 'R_{\\mathrm f}=' + rf.toFixed(2) }, '。在同样条件下展开到溶剂前沿离原点 ', { tex: b.toFixed(1) + '\\,\\mathrm{cm}' }, '，它的斑点中心离原点多远？'],
        ans: rf * b, tol: 0.02, unit: 'cm',
        sol: [{ tex: 'a=R_{\\mathrm f}\\,b=' + rf.toFixed(2) + '\\times' + b.toFixed(1) + '=' + (rf * b).toFixed(2) + '\\,\\mathrm{cm}' }, '。']
      };
    }
    if (kind === 'rfK') {
      const K = Plot.pick([0.5, 0.8, 1.2, 2.0, 3.0, 5.0]), r = Plot.pick([0.2, 0.3, 0.5, 0.6]), rf = 1 / (1 + K * r);
      return {
        q: ['某组分在纸层析中的分配系数（固定相浓度与流动相浓度之比）', { tex: 'K=' + K }, '，固定相与流动相的体积比 ', { tex: 'V_s/V_m=' + r }, '。求它的比移值。'],
        ans: rf, abs: 0.01, unit: '',
        sol: [{ tex: 'R_{\\mathrm f}=\\dfrac{1}{1+K\\,V_s/V_m}=\\dfrac{1}{1+' + K + '\\times' + r + '}=' + rf.toFixed(2) }, '。']
      };
    }
    if (kind === 'ratio') {
      let r1, r2;
      do { r1 = Plot.pick([0.20, 0.25, 0.30, 0.38, 0.45]); r2 = Plot.pick([0.50, 0.55, 0.62, 0.70, 0.80]); } while (r2 - r1 < 0.1);
      const ratio = (1 / r1 - 1) / (1 / r2 - 1);
      return {
        q: ['同一张滤纸上，组分 A 的 ', { tex: 'R_{\\mathrm f}=' + r1.toFixed(2) }, '，组分 B 的 ', { tex: 'R_{\\mathrm f}=' + r2.toFixed(2) }, '。A 与 B 的分配系数之比 ', { tex: 'K_{\\mathrm A}/K_{\\mathrm B}' }, ' 是多少？'],
        ans: ratio, tol: 0.02, unit: '',
        sol: ['每个组分都有 ', { tex: '1/R_{\\mathrm f}-1=K\\,V_s/V_m' }, '，相除消去体积比：', '\n', { tex: '\\dfrac{K_{\\mathrm A}}{K_{\\mathrm B}}=\\dfrac{1/' + r1.toFixed(2) + '-1}{1/' + r2.toFixed(2) + '-1}=\\dfrac{' + (1 / r1 - 1).toFixed(3) + '}{' + (1 / r2 - 1).toFixed(3) + '}=' + ratio.toFixed(2) }, '。']
      };
    }
    if (kind === 'recovery') {
      const m0 = Plot.pick([20.00, 25.00, 50.00]), loss = Plot.pick([0.004, 0.012, 0.025, 0.06, 0.08]), m = +(m0 * (1 - loss)).toFixed(2);
      return {
        q: ['试样中含被测组分 ', { tex: m0.toFixed(2) + '\\,\\mathrm{mg}' }, '，经分离后测得 ', { tex: m.toFixed(2) + '\\,\\mathrm{mg}' }, '。回收率是百分之几？'],
        ans: 100 * m / m0, abs: 0.1, unit: '%',
        sol: [{ tex: 'R=\\dfrac{' + m.toFixed(2) + '}{' + m0.toFixed(2) + '}\\times100\\%=' + (100 * m / m0).toFixed(2) + '\\%' }, '。只考虑分离的损失，测定结果的相对误差是 ' + (100 * m / m0 - 100).toFixed(2).replace('-', '−') + '%。']
      };
    }
    const mA0 = Plot.pick([10.0, 20.0, 40.0]), mB0 = Plot.pick([10.0, 20.0, 200.0]);
    const mA = +(mA0 * Plot.pick([0.990, 0.995, 0.998])).toPrecision(4), mB = +(mB0 * Plot.pick([2e-3, 5e-3, 1e-2, 2e-2])).toPrecision(2);
    const RA = mA / mA0, RB = mB / mB0, S = RB / RA;
    return {
      q: ['试样含被测组分 A ', { tex: mA0.toFixed(1) + '\\,\\mathrm{mg}' }, '、干扰组分 B ', { tex: mB0.toFixed(1) + '\\,\\mathrm{mg}' }, '。分离后 A 的部分中测得 A ', { tex: mA + '\\,\\mathrm{mg}' }, '，混有 B ', { tex: mB + '\\,\\mathrm{mg}' }, '。求分离因数 ', { tex: 'S_{\\mathrm{B/A}}' }, '。'],
      ans: S, tol: 0.02, unit: '',
      sol: [{ tex: 'R_{\\mathrm A}=' + mA + '/' + mA0.toFixed(1) + '=' + RA.toFixed(4) }, '，', { tex: 'R_{\\mathrm B}=' + mB + '/' + mB0.toFixed(1) + '=' + T(RB, 3) }, '，', '\n', { tex: 'S_{\\mathrm{B/A}}=R_{\\mathrm B}/R_{\\mathrm A}=' + T(S, 3) }, '。']
    };
  });
});

});
