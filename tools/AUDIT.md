# 复核一章的规矩（2026-12-18 起，Fable 复核轮）

背景：这个页面是《无机及分析化学》（南京大学出版社 2023 版）的第一性原理全链路学习站，读者是没学明白的大一学生，自己判断不了对错。第 2 章是样板，由主笔写成；其余各章由并行副本起草、Opus 会话审过或直接写成，用户不信任那一轮审稿。你的任务是把分给你的几节**从头独立重推一遍，改掉错的，补上缺的**。不要读 `notes/review-log.md`，不要假设前人验过任何东西。

写作规矩见 `tools/WRITING.md`（格式、站点种类、文字要求），先读它。本文件只讲复核。

## 你能动什么

- 工作目录 `/home/user/chem/work/huaxue/source`。只改分给你的节的 `src/<节 id>.sec` 和 `src/<节 id>.widgets.js`，以及你自己的复核记录 `notes/audit/<节 id>.md`。别的文件一律不动（包括 tools、sections.json、macros.json、别的节）。别的节有问题，写进复核记录的“别处的问题”里。
- 站点 id 和 kind 不改（别的节在引用）。确实需要新增站点可以加，id 前缀等于 kind。
- 不装任何软件包。katex、jsdom、numpy 都已装好；没有 scipy。
- 不联网查资料。常数用通行手册值（武汉大学《分析化学》、北师大《无机化学》附录那一套）；你记不准的具体数字，宁可改成不带具体数字的说法，或在记录里标“拿不准”，不要编。

## 逐节要查的东西

对每一节，完整读一遍 `.sec` 和 `.widgets.js`，然后：

1. **推导**。每张推出类的卡（thm cor prop form meth）自己重推：每一步是否成立、有没有偷换条件、有没有循环论证、近似的适用条件和误差说得对不对、deps 是否真的用到且够用。起点类的卡（law emp mod bor）看 `@basis` 说的适用范围对不对。
2. **数字**。例题的每个中间结果和答案、正文和表格里的每个常数和数据、图里曲线用的公式、练手题的答案和解析，全部用脚本重算。一节写一个 python 脚本一次算完，不要一个数跑一次。同一常数全章只许一个值；和第 2 章、相邻章用的值冲突的要统一（以第 2 章为准）。
3. **化学事实**。方程式配平（跑 `python3 tools/chembalance.py src/<节>.sec`，UNBAL 逐条看；配平课上故意写的未配平骨架不算错）、产物、颜色、反应条件、命名、结构、谁能溶谁不能溶、酸碱性条件。描述性的章节这是重点：每一条事实都过一遍，错的和以偏概全的都要改。
4. **图和练手题的代码**。代码算的是不是说明文字讲的那件事；颜色、图例、坐标说明和画出来的一致；滑块拉到两端不出 NaN、不出负浓度；drill 的随机参数落在公式适用范围内，答案和解析一致。
5. **讲法**。站在没学明白的学生的位置：有没有跳步、有没有没定义就用的符号、`@motive` 是不是从具体的麻烦讲起、有没有只给结论不给理由的地方。缺的补上（课本层次不讲而这里补的，标 `| added` 或 `@added`）。第 2 章 `src/s24-equilibrium.sec` 是样板，薄的地方向它看齐。
6. **范围**。超出这本书目录范围的大段内容降为 `extra` 或删；目录里有而正文漏掉的知识点补上。

改动的原则：错的必须改；不严谨、会误导的要改；只是写法偏好不同的不动。新写的文字遵守 WRITING.md 第 4 条（不用“不是 A 而是 B”“值得注意的是”这类空话，不自问自答，不用破折号串句）。篇幅可以涨，单节一般不超过原来的 1.25 倍。

## 每改完一节就落盘

```
cd /home/user/chem/work/huaxue/source
BASE=s00-base,s21-basics,s22-thermochem,s23-direction,s24-equilibrium,s25-kinetics,s26-application
MY=<你的节 id，逗号分隔>
SECTIONS=$BASE,$MY ALLOW_MISSING=1 OUT_DIR=/tmp/site-$TAG node tools/build.js 2>&1 | grep -v stations | grep -v "is not in this build" | tail   # 必须 0 error
SITE_DIR=/tmp/site-$TAG ONLY=$MY node tools/smoke.js 2>&1 | tail -4      # ERRORS 0、non-finite 0
SITE_DIR=/tmp/site-$TAG ONLY=$MY WIDTH=380 node tools/smoke.js 2>&1 | tail -3
```

（$TAG 用你自己的标签，别和别人撞目录。只有改过图的代码才需要 `SHOTS=/tmp/shots-$TAG node tools/render.js` 出图并用 Read 看改过的那张。）

构建和冒烟通过后，把这一节的文件和记录存进共享目录（这些文件只有你一个人在写）：

```
cp src/<节>.sec /mnt/project-files/huaxue-site/src/ ; [ -f src/<节>.widgets.js ] && cp src/<节>.widgets.js /mnt/project-files/huaxue-site/src/
cp notes/audit/<节>.md /mnt/project-files/huaxue-site/notes/audit/
sleep 10; cmp src/<节>.sec /mnt/project-files/huaxue-site/src/<节>.sec && echo saved
```

`cmp` 不一致就再拷一次。然后才做下一节。任何时刻被打断，已存的节都是完整可用的。

## 复核记录 `notes/audit/<节 id>.md`

每节一个文件，格式固定（后面要汇成页面上的“复核记录”和给用户的报告）：

```
# <节号> <节名>
复核：Fable，<日期>。站点 N 张，图 N 张，练手 N 组。重算的数字约 N 个，方程式 N 条。

## 改了什么
- [错误] <站点 id 或“例 3”“图 xxx”>：原来写的是……，实际应当是……。怎么验的：……
- [不严谨] ……
- [补强] ……（新增的推导步骤、例题、说明）
- [图] ……

## 查过没问题的
一两句话概括查了哪些、怎么查的。

## 拿不准、没法验证的
- ……（没有就写“无”）

## 别处的问题
- ……（别的节、引擎、工具的问题；没有就写“无”）
```

“错误”只用于确实错了的化学、数学或数字；写清楚原来的和改后的，让不懂化学的人也看得出改了什么。没有发现错误就如实写没有，不要凑数。

## 省着用

额度按天限量。每节的文件读一遍就够，后面用 Grep 和带行号的局部 Read 定位；数字一个脚本算完；Edit 一次改一处、改准；不要反复整篇重读，不要为了确认而重复构建。最后交回的报告控制在 300 字内：每节改了几处错误、几处补强，最要紧的三条，拿不准的地方，构建和冒烟的最后一行。细节都在复核记录里，报告不用重复。
