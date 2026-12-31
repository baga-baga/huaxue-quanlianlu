# 写一章的规矩（给写章节的人看，也给以后接手的人看）

这是《无机及分析化学》（南京大学出版社 2023 年版，许兴友等主编）的第一性原理全链路页面。课本只定范围和先后，正文全部自己从头推着写，不贴书页、不照抄课本句子。读者是没学明白的大一学生，他判断不了对错，所以对错由写的人负责。

## 1. 只动自己的文件

- 只写自己这一章的 `src/<节 id>.sec` 和 `src/<节 id>.widgets.js`。
- 不改 `src/sections.json`、`src/macros.json`、`src/index.template.html`、`tools/*`、`site/*`、别的章的文件。缺宏就直接写 TeX。
- 节的 id、line、num 以 `tools/PLAN.md` 为准，不改；title 和 short 可以自己起得更好。
- 别章要引用的站点 id（PLAN.md 的“接口站”）必须原样提供，kind 也不能变。

## 2. 一张卡怎么写

格式照 `src/s24-equilibrium.sec`，语法说明在 `tools/build.js` 开头。要点：

- 站点种类。起点类：`def` 定义与约定、`law` 实验定律、`bor` 从别的学科借来的结论（量子力学、统计、电磁学、数学）、`emp` 经验规则、`mod` 模型。除 `def` 外都要写 `@basis`（凭什么认它、管到哪里为止），不写 `@proof`。推出类：`thm` `cor` `prop` `form` `meth`，必须有 `deps` 和 `@proof`，`@proof` 里每一步以 `:: ` 开头，结尾放 `∎`。id 的前缀必须等于 kind，形如 `form-buffer-ph`。
- 每张卡必有 `@note`（一句话，搜索和预览用，不放 TeX）、`@motive`（为什么需要它，从一个具体的麻烦讲起）、`@stmt`。推出类尽量有 `@idea`（怎么想到这样推）。`@role` 写它后面被谁用。
- `deps` 只写推导里真正用到的前置站，而且必须排在它前面；卡片正文里要用 `[[id]]` 链接到每一个 dep（构建会警告没链接的 dep）。`adeps` 是只在旁证、例子里用到的站。
- 每一站都必须能一路追溯到起点类的站。推不出来的东西不许假装推出来：要么老实标成 `law` / `emp` / `mod` / `bor` 并写清依据，要么用 `@cited` 说明为什么这里不给完整推导。
- 课本这个层次通常不推、这里补上的步骤，用 `| added` 标成“书外补充”，或者包在 `@added … @/added` 里。
- tier：`core` 主干（每节两三张，上首页地铁图）、`main` 一般、`local` 局部小结论、`extra` 选学。
- 例题用 `@example 例 … @solve … @/example`，解答分“怎么想到的 / 解 / 回头看”三段。第 3 章起手里没有课本例题，例题自己编，标号写“例 1”“例 2”，不要冒充课本的例题号。
- 节的结构：`@intro`（这一节在全图里的位置、`@chain` 主链、本节你会拿到什么）→ 若干 `## 小标题 {#sNN-anchor}` 下的卡片 → `@summary`。小标题顺序跟课本目录走。
- 第 3 章到第 12 章每一节的 `@section` 行都加 `| toc`（页面会自动放一段“照目录写的，没对过原文”的说明）。正文里不要写“课本说”“课本表 x-x”这类话，因为没看过原文。

## 3. 内容上的要求

- 第一性原理：先问“这东西为什么非有不可”，再给定义；公式一步一步推出来，每一步说明用了哪一站；近似要说清楚条件和误差有多大（比如最简式什么时候能用，给出判别式并说明它是怎么来的）。
- 后面四章的平衡常数（Ka、Ksp、E° 与 K、K稳）都要接回第 2 章的 `def-k-standard`、`thm-k-gibbs`、`thm-q-criterion`、`thm-multi-eq`、`thm-isotherm`，不要另起炉灶。
- 所有数字用脚本算过再写（python3 或 node 都行）：例题的每个中间结果、图里的曲线、练手题的答案。常数取通行的手册值（比如 HAc 的 Ka = 1.76×10⁻⁵，NH₃ 的 Kb = 1.77×10⁻⁵，Kw = 1.0×10⁻¹⁴，F = 96485 C·mol⁻¹，R = 8.314），同一个常数全章只用一个值。拿不准的数据宁可不写具体数字。
- 描述性的章节（第 9–12 章的大部分）不许写成罗列。每条性质尽量回到结构（第 3 章）、热力学和四大平衡（第 2、5–8 章）去解释“为什么是这样”；确实只能记的，标成 `law` 或 `emp` 并说依据。
- 篇幅以 PLAN.md 里的上限为准。字花在推导和“为什么”上，别注水，别把同一句话换个说法再讲一遍。

## 4. 文字

- 简体中文，完整的句子，像一个讲得清楚的学长在讲。不用“不是 A 而是 B”“说白了”“值得注意的是”“这就是……”这类空话，不自问自答，不在段尾放金句，不用破折号串句子，不用箭头链代替句子。
- 毒舌只放在 `@box tease 小毒舌` 里，一节最多两处，损的是具体的常见错误，不许人身攻击，化学判断必须对。
- TeX：行内 `$…$`，独立 `$$…$$`，`<` `>` 直接写。化学式用 `\ch{H_2SO_4}`（它只是 `\mathrm`），箭头写在外面：`\ch{A + B}\to\ch{C}`、`\rightleftharpoons`，不要写 `->`。单位用 `\unit{mol\cdot L^{-1}}`。度用 `{}^\circ\mathrm{C}`。带上下标的宏（`\rGs` `\rHs` `\Sms` `\Ks` 等，见 `src/macros.json`）后面不要再接 `_x`。数学里的汉字会自动包 `\text{}`。
- 表格用 `<div class="tbl"><table>…</table></div>`，列表用 `<ul><li>`。
- 手机上放不下的公式和表格由 `web/assets/fit.js` 自动处理：公式在等号、加减号、乘号后面断行，`\quad` 隔开的几句各占一行；表格先缩字，再放不下就行列对调，或者一行摊成一小块。所以正文指着表说话要说名字（“醋酸的 pH”“沉淀完全时的 pH”），别说“第三列”“最后一行”。一张表不许对调，就在 `<div class="tbl">` 上加 `data-keep`。
- 断不开的长东西要自己留断点：整条式子套在一个根号里、`\ch{…}` 里一长串不带加号的结构式，在 360 宽会超出去。改写成几步，或者插 `\allowbreak`。

## 5. 互动图和练手题

- 图放在正文里：`<div class="widget" data-w="名字" data-title="…" data-caption="…"></div>`，代码写在同名的 `.widgets.js` 里：`W('名字', function (el, Plot) {…});`。API 见 `src/s24-equilibrium.widgets.js` 和 `site/assets/plot.js`（`Plot.make`、`Plot.controls`、`Plot.readout`，画图用 `g.fn g.curve g.line g.arrow g.poly g.rect g.circle g.dot g.text g.tex g.fillBetween g.vline g.hline`，颜色只用 `g.c.ink ink2 muted grid accent red orange green blue violet teal`）。widget 名字全站唯一，以章号打头最稳，比如 `c5-titration-curve`。
- 图要回答一个具体问题（拖这个滑块能看懂什么），标题和说明文字里的“红点、绿色区域”必须和画出来的颜色一致。坐标范围留出负方向的余量，别让刻度数字被裁掉；900 px 和 380 px 两个宽度都要看。
- 练手题：`Plot.drill(el, () => ({ q, ans, tol 或 abs, unit, sol }))`，样子见 `src/s25-kinetics.widgets.js` 里的 `drill-kinetics`。`q`、`sol` 是字符串和 `{tex:'…'}` 混排的数组，`'\n'` 换行；`ans` 是数；`tol` 是相对误差（默认 0.02），`abs` 是绝对误差（pH 用 `abs: 0.02`）。`Plot.pick(数组)` 随机取一个，`Plot.sciTex(数)` 把数写成 TeX。出题时数字要落在合理范围，近似公式的适用条件要满足，答案别出现 0 或负的浓度。说明文字里不要出现站点 id。
- 每章的图和练手题数量见 PLAN.md。

## 6. 交之前自己查

```
cd /mnt/project-files/huaxue-site
BASE=s00-base,s10-preview,s21-basics,s22-thermochem,s23-direction,s24-equilibrium,s25-kinetics,s26-application
MY=<自己这章的节 id，逗号分隔>
SECTIONS=$BASE,$MY ALLOW_MISSING=1 OUT_DIR=/tmp/site-chN node tools/build.js      # 必须 0 error；warning 只许剩“引用了别章接口站”这一类
SITE_DIR=/tmp/site-chN ONLY=$MY node tools/smoke.js                               # katexErr 0、widgetErr []、non-finite 0、ERRORS 0，drill 的 bad 为 0
SITE_DIR=/tmp/site-chN ONLY=$MY WIDTH=380 node tools/smoke.js
SITE_DIR=/tmp/site-chN ONLY=$MY SHOTS=/tmp/shots-chN node tools/render.js         # 然后用 Read 看每一张 PNG（900 和 WIDTH=380 各一遍）
python3 /root/.claude/skills/synced/7095f524-a9e1-40a0-9b68-2141a2314661_b4846a59-4b76-42c3-a3a0-98ec7e7a94eb/kang-bagu/scripts/scan_bagu.py src/<节>.sec   # 改掉“必改”和真的空话；加粗、冒号、括号的超量在教材正文里属于结构，不用硬改
```

（如果别章的文件已经写好，可以把它们的节 id 也加进 `SECTIONS`，这样跨章引用能真的验到。）

写完通读一遍自己的章：推导有没有跳步、有没有循环论证、符号前后是否一致、数字是否和脚本一致。

## 7. 交回来的报告（纯文字，短）

每节的站点数、图和练手题的名字；提供了哪些接口站；用到了别章的哪些站（含还没写出来的）；数据取自哪一套通行值；哪些地方拿不准、哪些没验证；构建和冒烟测试的最后几行输出。
