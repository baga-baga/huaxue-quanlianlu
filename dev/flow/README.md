# 走流程的测试脚本

先开本地站点：`node dev/live.js`，地址 http://127.0.0.1:8800/ 。脚本在自己的目录里读写，截图和 json 也落在这里。

书这一屏的几个脚本要先有 `scan-360.json`，跑一次 `node dev/flow/scan.js 360` 就有。正文或排版改过以后要重跑。

| 脚本 | 查什么 | 怎么跑 |
|---|---|---|
| scan.js | 360 宽时每张表、每条公式用了哪种摆法 | `node dev/flow/scan.js 360` |
| rot1b.js | 竖屏转横屏再转回来，排版变回原样 | `node dev/flow/rot1b.js` |
| pos3.js | 在改过摆法的表里停住，退回、点标签、刷新以后还在不在那一行 | `node dev/flow/pos3.js 's61'` |
| row7.js | 选中表格的一行，点“问一句”，再点“回到原文”，落没落到那一行 | `node dev/flow/row7.js 's61' light all` |
| multi16.js | 一次选几行、选整张表 | `node dev/flow/multi16.js 's61' light` |
| open13.js | 从没打开过的节，直接翻到那一句 | `node dev/flow/open13.js` |
| flow10b.js | 选中、提问、回答、回到原文，整趟走完 | `node dev/flow/flow10b.js` |
| quiz-all.js | 题库里每道题连选项和解析，在真的刷题屏里排一遍 | `node dev/flow/quiz-all.js 360 0 4`，第二、三个数是第几份、共几份 |
| tpl2.js | 每个解题模板填上例子以后的步骤 | `node dev/flow/tpl2.js 360` |
| ask1.js | 回答里的长公式和宽表 | `node dev/flow/ask1.js 360 light A` |
| asktbl.js | 回答一边吐字，表格一边长，会不会跳 | `node dev/flow/asktbl.js 360` |
| askfont.js | 公式字体晚到，排版会不会停在错的地方 | `node dev/flow/askfont.js 360 1500` |
| keepq.js、minelist.js、oldsaved.js | 拍题存进错题本，再打开，公式还在不在 | `node dev/flow/keepq.js 360 - a` |

提问屏的脚本用的是 `dev/claude-stub.js`，一个假的 Claude，只走流程，不看答得对不对。
