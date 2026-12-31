# 化学全书重做：分工说明

> **壳子要点**：`Ink.still` 现在平时是假、系统要求少动画时为真，写 `Ink.still` 或 `Ink.still.matches` 都行；`#why` 单独也能进；公式库三秒没来就先开屏，来了自动补排；`App.learn.wrong()` 的规矩和错题本一样，连着答对两次才离开；久放的站掌握度会往下掉，不会再反过来涨；`Glass.tube` 白天带液体不再报错；`.scr` 横向裁切；提示条按钮不折行；备份恢复后 window 上有 `restore` 事件，自己在内存里存了 `hx-` 数据的屏要听它。
>
> **化学内核要点**：试剂 97 瓶（多了氯化锶、硫化铵、硫代乙酰胺、浓硫氰酸铵、硫氰酸汞铵、铝试剂），数目别写死，用 `Chem.D.reagent.length`。说法上的变化：两种气体合成一句；倒进去的固体反应完会说“大理石全部溶解”，没反应就说看不出变化；杯里已有同色沉淀时说“白色沉淀增多”；极少量的变化不再列方程式；指示剂滴进无色溶液说“溶液显红色”；70 ℃ 不再算煮沸。`Chem.mix(v,id,mL,{quick:1})` 只算样子不写方程式，快一倍多。`pending` 里的等待最长 120 秒；`redox` 日志里有的项没有 A、B；酚酞是二元酸；高锰酸钾滴草酸，第一滴要等一会儿才褪色。

读者是大一学生，主要用安卓手机（屏宽 360–412）。课本是南京大学出版社《无机及分析化学》（许兴友主编，2023），范围和章节顺序以它为准，十二章。
这次把一本网页书改成一间实验室：试剂架（首页，十二瓶试剂就是十二章，液面和标签等级是掌握程度）、实验台（九十种试剂随便倒，现象当场算出来）、书、刷题、提问。

## 目录和归属

`web/` 是手写源码，`tools/build.js` 把它连同内容拷成 `docs/`。你只能改分给你的文件，别人的一个字也不动；要壳子加东西，写进返回结果的 needs。
壳子（已写好，别改）：`web/index.html`、`web/assets/{app.css, core.js, ink.js, glass.js, chem.js, chem-data.js, fonts.css}`。
数据（别改）：`src/`、`docs/data`、`docs/content`。旧站在 `old-site/`，只供移植时参考。

每个屏幕一个 js 加一个 css，css 选择器都以 `#s-<屏>` 开头。骨架：

```js
/* titr.js：滴定台 */
(function () {
  'use strict'; const { $, $$, esc, G, LS } = App;
  App.screen('titr', {
    mount(root) { root.append(App.bar({ sub: 'lab', at: 'titr', title: '滴定台' })); … },   // 只跑一次
    enter(arg, { hash, back, again, from }) { },   // 每次进来；arg 是地址里 titr- 后面那截；自己管滚动就 return true。back：按返回键、前进键回到待过的那一页也算
    leave() { },                                   // 停掉动画、定时器、请求
    ink() { }                                      // 换主题、换宽度、字体到了：把画布重画一遍
  });
})();
```

## 地址（只用字母数字连字符）

`#home` `#lab` `#lab-x-<实验>` `#lab-s-<节>` `#lab-m-<任务>` `#lab-r-<试剂 id>`；`#titr` `#titr-<种类>`；`#sleuth` `#sleuth-<关>`；`#rig` `#rig-<装置>` `#rig-w-<互动图 id>`；
`#book` 目录，`#<节 id>` `#<站 id>` `#s12-gas-h3` 都归书；`#map` `#search` `#sheet` `#audit` `#audit/<节>` 归 refs；`#why-<站 id>`；
`#quiz` `#quiz-c7`（第七章） `#quiz-<节 id>` `#quiz-n-<站 id>` `#quiz-due` `#quiz-wrong` `#quiz-mine` `#quiz-mock` `#quiz-map`（摸底）；`#solve` `#solve-<模板>`；`#ask` `#ask-photo` `#asks`；`#el` `#el-Fe`；`#model` `#model-<id>`。

## 壳子给的东西（window.App）

- 图谱 `G`：`G.sections[{id,line,num,title,short,nodes[站 id],toc?}]`，`G.sec[id]`，`G.nodes[id]={k 种类,t 标题,s 所在节,tier core|main|local|extra,d [依赖],no,note,ad?}`，`G.rev[id]` 谁用到它，`G.order` 全书顺序，`G.w=[[互动图 id,节,标题]]`，`G.x[站]=[实验 id]`，`G.q[节]=[[题号数字,难度 1–3,'c'|'j','站 站']]`。站的种类名 `App.KIND[k]`。十二章 `App.CH[n]={n,short,f 标签上的式子,col 颜色,name,full,secs}`，0 是地基。`App.chapOf(id)` `App.title(id)`。
- 取数据：`await App.data('st')`（站的陈述 HTML）、`'why'`（`{站:{ask 问句,w 一句话理由,by:{依赖站:它在这里起什么作用}}}`）、`'exps'`、`'search'`、`'audit'`；`await App.quiz(节)` 题目；`await App.sec(节)` `{html,wfn}`；`await App.chem()` 化学内核；`await App.solve()` 解题机；`App.load(url)` 加载脚本，带缓存。
- 公式：`App.f('SO_4^{2-}')` 把化学式变成 HTML（界面、标签用它，外面套 class `fx`）；`App.plain()` 变成纯文本上下标；`$…$` 写在 HTML 里再 `await App.tex(el)` 排版，正文、题目、步骤里的数学都走它；数字 `App.sci(1.8e-5,2)`、`App.texsci()`。电极电势一律写 `\ph`、`\ph\st`，它会按设置显示成 φ 或 E；电动势写 `E`。标准态记号 `\st`。其余宏见 `src/macros.json`。
- 导航：`App.go('s73-potential')`、`App.back()`；顶栏 `App.bar({title, back:1, right:[App.ib('find','搜索','data-find')]})`，和别的屏并排时 `App.bar({sub:'lab'|'quiz', at:'titr', title})`。
- 弹层 `const s=App.sheet({title, body:HTML 或节点})`，`s.body`、`s.close()`；提示条 `App.toast('撤掉了','恢复',fn)`；瞄一眼某站 `App.peek(id)`，或者给元素写 `data-peek="站"`；站的小签 `App.chips([ids])`。
- 窄屏排版 `FitWide`（fit.js）：`App.tex`、`App.texNow` 画完公式会自己交给它，长公式进了视野就断行，转屏重量。表格写成 `<div class="tbl"><table>…</table></div>`，样子在 app.css 的 `:is(#s-book, #s-ask, .peek)` 里；书和站卡里的表自动摆，提问屏等表写完再调 `FitWide.see(表)`。别的屏要放表，把屏的 id 加进那个 `:is()`。断过行的公式把原件记在元素的 `_k` 上，独立公式的整条源码记在 `data-tex` 上，重新量之前先放回原件。
- 掌握程度 `App.learn`：答一题记一条 `log(题号, 选了什么, 对不对)`；`chap(n)` `sec(id)` 给 `{m 0–1, seen, last 分钟数, read, fresh 没碰过}`，`node(id)` 给 `{m,bad,…}` 或 null；`grade(chap)` 给 `{k,name,col}`，`App.gradeTag(chap)` 给等级小标签；`due()` `wrong()` `days()` `next()` `root(站)` `of(站)`。读过一站 `App.mark(id,true)`，`App.done` 是集合。自己拍的题 `App.mine.{list,get,add,del}`，题号以 `my-` 开头，和题库一样进 `learn`。变化时 window 上有 `learn` 事件。
- 设置 `App.set.{phi 1 写 φ 0 写 E, c592 '0.0592'|'0.059', exam 'YYYY-MM-DD', guess 先猜后看}`，`App.put(k,v)`。
- 存储 `LS.get/set/del`，新键一律 `hx-` 开头；旧键 `hx-done hx-chal hx-quiz hx-quiz-scope hx-asks hx-ask-set` 的格式不许变。输入框 `App.keep(el,'键')`，打了一半的字下次还在。
- AI `const ai=await App.ai()`，没有就是 null，界面照样能用；想把一段话交给提问屏：`App.ask({text, about, images, send:true})`。

## 画（window.Glass 画玻璃仪器，window.Ink 画其余的线）

`Glass` 是手绘墨线的玻璃：`bottle beaker tube flask burette wash stand claw dropper probe …`，`Glass.fit` 起画布，选项和返回值写在 `glass.js` 开头和各函数上方，用前读那一段。液体颜色是真的，墨线随主题自动变粉笔。
`Ink.fit(cv,w,h)` 得到按屏幕密度缩放好的 2D 上下文；`Ink.pen(g, Glass.path().M(x,y).L(x,y)…, {w})` 手绘线，`Ink.line(g,w,h,g=>{…})` 让夜里的一组线带粉笔质感；`Ink.icon(cv,色)`、HTML 里写 `<canvas data-icon="find">` 后 `Ink.icons(root)`（整屏来要时会跳过书的正文：那里没露面的段落不排版，量一下按钮就逼浏览器把整节排一遍，所以各段露面时自己要），现有图标 find shelf cup book pen ask undo dump back next down close menu more check cross star cam photo send stop heat clock air swap gear link copy lock play pause trash flag；`Ink.axes(g,{x,y,w,h,xr,yr,xs,ys,xl,yl,grid})` 坐标轴，返回 `x() y() ix() iy()`；`Ink.curve(g,点,{w,color,dash,live})`，拖动时 `live:1`；`Ink.lead(g,x0,y0,x1,y1)` 引线；`Ink.bench Ink.shelf Ink.paper`；颜色 `Ink.css(Ink.C.ink)`，有 `paper ink ink2 rule slab red blue green`；`Ink.still` 为真表示系统要求少动画，直接画终态。

样式零件在 `app.css`：`.stamp`（实心章，一屏最多一个）`.box-b` `.txt` `.seg` `.strip` `.chip` `.field` `.box` `.box2` `.hr` `.grade` `.prose` `.row` `.dim`。变量 `--kai`（楷体，用于标题、按钮、标签、图注）`--sys`（两行以上的正文）`--fs-*` `--pad` `--red` `--green` `--ink-2` `--rule`。零件长相见 `#home` 的旧版 `dev/kit/home.js`。

## 样子

白天是刚印好的墨线插图，夜里同一间屋子变成黑板粉笔。整页只有墨色；颜色只留给真东西（溶液、沉淀、火焰、试纸）、红笔的对错、试剂等级标签。图用引线把名字直接标在旁边，不做图例。每屏有一样主角，占首屏三到五成。
不要：圆角卡片堆叠、彩色左边条、阴影、渐变、毛玻璃、表情符号、01/02/03、口号式标题、一排一样的图标卡。手机上一只手拇指能完成主要操作；点的东西不小于 44px；字不小于 13px；360 宽不横滚；桌面 1280 宽要像样，别只是拉宽。
动画给动作服务（倒、滴、沉、翻），停下就不再占 CPU；`leave()` 之后没有任何循环在跑。

## 字

给一个大一学生看的中文，短、准、像助教在旁边说。不写“不是 A 而是 B”、不自问自答、不用“说白了”“值得注意的是”“真正的”、不喊口号、不夸、不用感叹号。按钮写动作（倒进去、离心、再来一题）。错误提示说清发生了什么、怎么办。化学内容要对：常数和书里一致（`notes/audit/_cross.md` 有清单），拿不准的查 `src/` 原文；不许为了热闹编现象。
写完把界面上的中文抽出来跑一遍 `python3 /root/.claude/plugins/synced/7095f524-a9e1-40a0-9b68-2141a2314661_b4846a59-4b76-42c3-a3a0-98ec7e7a94eb/kang-bagu/skills/kang-bagu/scripts/scan_bagu.py -`，“必改”清零。

## 页面限制（产物在 claude.ai 里打开）

外部脚本只能来自 cdnjs 或 jsdelivr，尽量不用；不许向别的网站发请求；没有 alert/confirm/print，剪贴板只能写；`<input type=file>` 可以用。脚本可能在很慢的手机上跑：进屏 300 ms 内要有东西，单次重画不超过 16 ms，大计算切开。从 AI、地址、存储来的字符串都要 `esc()`。没有网或没有 AI 时，除了提问都能用。

## AI 接口（照平台文档抄的，10:40 核对过）

`const sample = await App.ai()`，null 表示这里用不了，相关按钮藏起来。`await sample(输入, 选项)` 得到 `{text, truncated, sources?}`，`sample.json` 直接得到值。输入是字符串，或 `[{role:'user'|'assistant', content:字符串}]`，最后一条必须是 user；它不记事，说明、资料、格式每次都要带上。
选项：`onText({text, delta})`，`text` 是到目前为止的整段，直接赋值，正文出来之前会是 "Thinking..."；`signal` 每次新建一个 AbortController；`tools:[{name, description, inputSchema, execute(input)}]`，execute 返回小数据或抛错，用了 tools 就不能带 cache；`images: Blob[]`，先看 `(await sample.limits()).images`；`webSearch:true` 只在 `(await sample.limits()).webSearch` 为真时可用，且不能和 tools 同用；`cache:false` 用于对话；`modelTier` quick|default|complex，quick 只配拿来打标签；只有读者自己点名时才传 `model` 和 `effort`（low|medium|high），用不了会退回 `modelTier`，看返回的 `modelApplied`。
出错时 `{code, message, text?}`：`not_granted` 就把入口藏起来，`rate_limited` 就停下来说清楚，永远不循环重试。第一次调用会弹授权，所以只在点按之后调用。AI 返回的内容一律当纯文字处理再排版。

## 怎么试

开发服务器一直开着，`http://127.0.0.1:8800/#<地址>`，改完 `web/assets` 直接刷新，不用构建（别停它，别另开）。
- `node dev/check.js <地址> out=<目录> js='页面里跑的代码' set='{"hx-log":[…]}'`：五种宽度和夜间各开一次，报页面错误、横向溢出、小字、小按钮、被截断的字，存截图。加 `only=390 dark=0` 只跑一种。
- 交互用自己的 Playwright 脚本，`const {open}=require('../dev/lib.js')`；点按、拖动、连点、中途离开再回来、刷新后状态还在，都要试。
- 截图要自己看，亮和暗、390 和 1280 至少各看一次成品。临时文件放 `系统临时目录`。
- 一条命令别超过一分钟。只停自己开的进程。

省着读：旧文件只读要移植的那几段，别整本打印；截图一次一张，总数二十张以内；写好的文件不用重读。

## 返回

照结构返回：做完了哪些、实际跑过哪些检查和结果、没做的、要壳子配合的。没跑过的不许说通过。
