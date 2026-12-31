# 交接：《无机及分析化学全链路》

2026 年 12 月 22 日整体重做过一次，当天夜里又对着课本公开的部分补过一轮。这个仓库从 claude.ai 上那一版（2026 年 12 月 23 日，构建号 1s105d）取出来，源码已经拆开放好，构建结果和那一版比，只有提问屏系统提示里的一句话和版本号不同。

重做之前的旧外壳、更早的草稿没有放进来，还留在原来的 artifact 里。

## 内容的规矩

1. 课本是南京大学出版社 2023 年 7 月版《无机及分析化学》，许兴友、许冬冬、刘英红主编。书定范围和顺序，不搬书页原文；别的版本才有的知识点不算数。
2. 内容从实验定律和定义一步步推出来，书里跳过的台阶补上，标明“书外补充”。
3. 公开能读到的原文只有绪论和第 1、2 章，已经逐页对过。第 3 到 12 章公开的只有目录、小节名、页码和二维码的名字，照着补了漏，正文没有对过，那些节用 `toc` 标着，页面上有一行小字说明。“对着课本看”里拍书页比出来的结果可以整段复制，照着改对应的节。
4. 常数、现象、方程式都要自己算过或者有测试。
5. 电极电势写 φ，电动势写 E；0.059 和 0.0592 都有人用。两样都能在设置里选。

## 现在是什么样

首页是试剂架，十二瓶试剂就是十二章，液面和标签上的等级是掌握程度。底下五个标签：试剂架、实验台、书、刷题、提问。每一屏一个 js 加一个 css，都在 `assets/`，没有打包，直接就是源码：

| 屏 | 地址 | 文件 |
|---|---|---|
| 试剂架、设置、备份 | `#home` | home.js |
| 实验台、书上的实验、闯关 | `#lab` | lab.js、lab-m.js |
| 滴定台 | `#titr` | titr.js |
| 盲样 | `#sleuth` | sleuth.js |
| 装置和 70 张互动图 | `#rig` | rigs.js、plot.js |
| 书 | `#book`、`#<节>`、`#<站>` | book.js |
| 依赖图、搜索、公式页、复核记录 | `#map` `#search` `#sheet` `#audit` | refs.js、map.js |
| 追问 | `#why-<站>` | why.js |
| 刷题 | `#quiz` | drill.js |
| 解题机 | `#solve` | solve.js、solve-a.js、solve-b.js |
| 提问、拍题 | `#ask` `#asks` | ask.js |
| 周期表 | `#el` | elem.js |
| 立体模型 | `#model` | model.js |

“对着课本看”是书里每一节标题旁的按钮：页码、课本小标题对应哪几站、二维码在哪页，数据是 `src/book.json`（构建成 `data/book.js`），由 `notes/book/mkbook.py` 生成，来历和规矩写在 `notes/book/README.md`。弹层在 book.js，按页码搜索在 refs.js，拍书页来对在 ask.js（设置存在 `hx-ask-book`）。

公用的壳子：core.js（路由、按需加载、弹层、掌握程度、设置）、ink.js（手绘线和图标）、glass.js（玻璃仪器）、fit.js（窄屏上长公式断行、宽表格换摆法）、app.css。它们给各屏什么、各屏该守什么规矩，写在 `SPEC.md`，动手前先读。

化学内核是 `assets/chem.js` 加 `assets/chem-data.js`。酸碱、配位、沉淀、气体合成一个凸优化来解，答案唯一；氧化还原是半反应表加上“哪一对真的反应、要不要加热、多久”的开关；颜色从吸收谱带按比尔定律算；看到什么、方程式怎么写，都从反应前后的量反推。常数用 `notes/audit/_cross.md` 里全书统一的那套，出处标在每行末尾。

内容在 `src/`：`<节>.sec` 是正文，`<节>.widgets.js` 是互动图，`q/<节>.json` 是题，`why/<节>.json` 是每站一句理由，`exps/*.json` 是书上的实验。写法见 `tools/WRITING.md`、`tools/AUDIT.md`、`tools/build.js` 开头。

## 把工地搭起来

1. `npm install`。
2. `npm run dev` 开发服务器，`http://127.0.0.1:8800/`，改 `web/assets` 直接刷新，不用构建；改了 `src/` 先 `npm run build`。
3. 要在浏览器里测界面，另装 Playwright：`npm i --no-save playwright && npx playwright install chromium`。

`tools/AUDIT.md`、`tools/WRITING.md` 和 `notes/` 里还留着当时那台机器的路径，看的时候换成仓库根目录。

## 改完要跑什么

- `node tools/build.js`：编译内容，检查依赖链、链接和每个公式，然后把 `web/` 拷进 `docs/`。必须零错误。
- `node tools/qcheck.js`：题库格式、答案分布、站的 id。
- 动了内核或常数：`bash tools/chem/t.sh`（从书稿抽出来的一千多条现象）、`node tools/chem/selfcheck.js`（配平、谱带、试剂）、`node tools/chem/fuzz.js 300 1`（随机倒，查守恒和配平）、`node tools/chem/missions-test.js`、`node tools/chem/exps-test.js`、`node tools/sleuth-test.js`、`node tools/titr-test.js`。
- 动了解题机、周期表、模型：`node tools/solve-test.js`、`node tools/elem-test.js`、`node tools/model-test.js`。
- 改了哪一屏里写死的跳转，或者删改了模板、实验、互动图：`node tools/links-check.js`，查每个去处是不是都还在。
- 动了界面：`node dev/check.js <地址>`（五种宽度加夜间），整站 `node tools/smoke.js w=360`、`node tools/smoke.js w=390 dark=1`。
- 动了正文里的公式、表格，或者 fit.js：`node tools/fit-test.js w=360`，看有没有要横划的、有没有丢字串格；站卡另有 `node tools/cards-test.js 360`，546 张逐张打开看有没有超宽。提问屏回答里的表、实验台“为什么”里的算式也归它管，改完各打开一个看看。
- 界面上添了新字：`python3 tools/fonts.py <放字体原件的目录>`，否则新字会落到系统字体。原件是 LXGW WenKai 的 Regular 和 Medium，存成 cn-r.ttf、cn-m.ttf。
- 改了中文：`node tools/ui-strings.js plain` 抽出来过一遍。

## 更新到 claude.ai 上的页面

页面的 slug 是 `045b7822-1341-4688-985f-51d1ca589225`，只有主人能打开。`publish_files` 发到同一个 slug，先 `get_artifact` 拿当前版本号当 `base_version`，`docs/` 里的文件一次发完，免得新旧混着；`docs/.nojekyll` 不用发。能力声明是 `{"sample":{"images":true}}`，少了它拍题收不到照片。`tools/pack-source.js`、`tools/publish-list.js` 是没有仓库时把源码也存进 artifact 用的。

localStorage 的旧键 `hx-done`、`hx-chal`、`hx-quiz`、`hx-quiz-scope`、`hx-asks`、`hx-ask-set` 和所有站、节的 id 都不许改，已有的学习进度靠它们。
