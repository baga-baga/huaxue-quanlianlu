# 无机及分析化学全链路

**网页版：[https://baga-baga.github.io/huaxue-quanlianlu/](https://baga-baga.github.io/huaxue-quanlianlu/)**

跟着南京大学出版社《无机及分析化学》（许兴友、许冬冬、刘英红主编，2023 年版）走的学习软件，在手机浏览器里打开。

- 实验台：97 瓶试剂随便往烧杯里倒，沉淀、颜色、气体、pH 和方程式当场算出来。书上的 239 个实验可以照着做，还有滴定台、盲样鉴定、原电池和碘钟。
- 书：十二章 67 节，从实验定律和定义一步步推到结论，能按课本页码查。
- 刷题：1889 道选择和判断，每个错误选项都写了错在哪一步，带错题本和模拟卷。
- 解题机、元素周期表、立体模型、公式表。
- 提问和拍题要用 Claude，只有在 claude.ai 里打开才能用。当普通网页打开时，其余功能照常。

第 1、2 章对着出版社公开的样章逐页核过。第 3 到 12 章只有目录可对，正文和课本有出入时以课本为准。

## 在电脑上跑

需要 Node.js。

```
npm install
npm run dev      # 打开 http://127.0.0.1:8800/
npm run build    # 改了 src/ 以后重新生成 docs/
npm test         # 题库格式、试剂数据、一千多条现象
```

`npm test` 最后一行应该是 `total 1087/1096`，没对上的 9 条是说法出入，记在 `notes/chem/engine-issues.md`。

## 目录

| 位置 | 里面是什么 |
|---|---|
| `docs/` | 构建好的网页。由 `npm run build` 生成，不要手改 |
| `src/` | 正文、题库、实验、互动图 |
| `web/` | 界面和化学内核的源码 |
| `tools/`、`dev/` | 构建、检查、测试脚本 |
| `notes/` | 逐节复核记录、化学内核的已知问题、课本页码对照 |
| `HANDOFF.md`、`SPEC.md`、`PROGRESS.md` | 改之前先看：怎么改、接口、做到哪了 |

## 发成网页

已经开好了，推到 `main` 以后网页会自动更新。设置在仓库的 Settings → Pages，分支是 `main`，目录是 `/docs`。免费账号把仓库改成私有，网页就会下线。

## 字体

界面用的是裁剪过的[霞鹜文楷](https://github.com/lxgw/LxgwWenKai)，按 SIL OFL 1.1 授权，许可全文在 `docs/assets/fonts/OFL.txt`。
