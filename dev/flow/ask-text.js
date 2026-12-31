const T = String.raw;
exports.A = T`先算出来：$\ph(\ch{MnO_4^-/Mn^{2+}})=1.32\unit{V}$，比标准值低。

能斯特方程写全是
$$\ph(\ch{MnO_4^-/Mn^{2+}})=\ph\st(\ch{MnO_4^-/Mn^{2+}})+\frac{0.0592\unit{V}}{5}\lg\frac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}$$
代入数值：
$$\ph=1.507\unit{V}+\frac{0.0592\unit{V}}{5}\times\lg\frac{0.10\times(1.0\times10^{-2})^8}{0.10}=1.507\unit{V}-0.0118\unit{V}\times16=1.507\unit{V}-0.189\unit{V}=1.318\unit{V}\approx1.32\unit{V}$$
同一溶液里的总反应：
$$\ch{2MnO_4^- + 5H_2C_2O_4 + 6H^+}=\ch{2Mn^{2+} + 10CO_2}\uparrow+\ch{8H_2O}\qquad K\st=10^{\frac{10\times(1.507+0.49)}{0.0592}}=10^{337}$$

不同 pH 的结果放在一张表里：

| pH | $c(\ch{H^+})/\unit{mol\cdot L^{-1}}$ | $\ph(\ch{MnO_4^-/Mn^{2+}})/\unit{V}$ | 能不能氧化 $\ch{Cl^-}$ | 能不能氧化 $\ch{Br^-}$ | 能不能氧化 $\ch{I^-}$ |
|---|---|---|---|---|---|
| 0 | $1.0$ | 1.507 | 能，$\ph\st(\ch{Cl_2/Cl^-})=1.358\unit{V}$ | 能 | 能 |
| 2 | $1.0\times10^{-2}$ | 1.318 | 不能 | 能 | 能 |
| 5 | $1.0\times10^{-5}$ | 1.034 | 不能 | 不能，差 0.03 V | 能 |

推导分三步：
$$\begin{aligned}
\Delta_rG_m&=\Delta_rG_m\st+RT\ln Q\\
-nF\ph&=-nF\ph\st+RT\ln\frac{c(\ch{Mn^{2+}})/c\st}{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}\\
\ph&=\ph\st+\frac{RT}{nF}\ln\frac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}\\
&=\ph\st+\frac{2.303RT}{nF}\lg\frac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}
\end{aligned}$$
$\ch{H^+}$ 的指数是 8，所以 pH 每升高 1，$\ph$ 就下降 $\frac{8}{5}\times0.0592\unit{V}=0.0947\unit{V}$。

依据：[[form-nernst-298]] [[thm-nernst]]`;
exports.Q = T`【答案】1 $\ph=1.32\unit{V}$；2 B
## 1
答案：$\ph=1.32\unit{V}$
题目：298.15 K，$c(\ch{MnO_4^-})=c(\ch{Mn^{2+}})=0.10\unit{mol\cdot L^{-1}}$，pH = 2.00，求 $\ph(\ch{MnO_4^-/Mn^{2+}})$。已知 $\ph\st=1.507\unit{V}$。
步骤：
1. 电极反应：$\ch{MnO_4^- + 8H^+ + 5e^-}\rightleftharpoons\ch{Mn^{2+} + 4H_2O}$
2. 能斯特方程：
$$\ph(\ch{MnO_4^-/Mn^{2+}})=\ph\st(\ch{MnO_4^-/Mn^{2+}})+\frac{0.0592\unit{V}}{5}\lg\frac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}$$
3. 代入：
$$\ph=1.507\unit{V}+\frac{0.0592\unit{V}}{5}\times\lg\frac{0.10\times(1.0\times10^{-2})^8}{0.10}=1.507\unit{V}-0.189\unit{V}=1.318\unit{V}\approx1.32\unit{V}$$
4. 结果：$\ph=1.32\unit{V}$
依据：[[form-nernst-298]] [[thm-nernst]]
易错：$\ch{H^+}$ 的指数是 8，最容易漏
## 2
答案：B
题目：下列配离子中稳定性最高的是
- A 错：$\ch{[Ag(NH_3)_2]^+}$｜$\lg K=7.05$
- B 对：$\ch{[Ag(CN)_2]^-}$｜$\lg K=21.1$，三者里最大
依据：[[def-galvanic-cell]]`;
module.exports.B = String.raw`滴定反应是 $\ch{MnO_4^- + 5Fe^{2+} + 8H^+ = Mn^{2+} + 5Fe^{3+} + 4H_2O}$，铁的物质的量是高锰酸钾的五倍。

反应商写成 $Q=\dfrac{[c(\ch{Mn^{2+}})/c\st]\,[c(\ch{Fe^{3+}})/c\st]^5}{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{Fe^{2+}})/c\st]^5\,[c(\ch{H^+})/c\st]^8}$，$\ch{H^+}$ 的指数最大，酸度影响最厉害。

- 电池符号：$(-)\ \ch{Pt}\mid\ch{Fe^{2+}}(c_1),\ch{Fe^{3+}}(c_2)\ \|\ \ch{MnO_4^-}(c_3),\ch{Mn^{2+}}(c_4),\ch{H^+}(c_5)\mid\ch{Pt}\ (+)$
- 元素电势图：$\ch{MnO_4^-}\ \overset{0.564}{\rule[0.5ex]{1.8em}{0.5pt}}\ \ch{MnO_4^{2-}}\ \overset{2.26}{\rule[0.5ex]{1.8em}{0.5pt}}\ \ch{MnO_2}\ \overset{0.95}{\rule[0.5ex]{1.8em}{0.5pt}}\ \ch{Mn^{3+}}\ \overset{1.51}{\rule[0.5ex]{1.8em}{0.5pt}}\ \ch{Mn^{2+}}$

算出来 $\lg K\st=\dfrac{5\times[\ph\st(\ch{MnO_4^-/Mn^{2+}})-\ph\st(\ch{Fe^{3+}/Fe^{2+}})]}{0.0592\unit{V}}=\dfrac{5\times(1.507-0.771)}{0.0592}=62.2$，反应很完全。

依据：[[thm-nernst]]`;
module.exports.C = String.raw`写成一条长的，里面有断不开的一块：

$$\ch{[Fe(C_2O_4)_3]^{3-}}\underbrace{\ch{AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA}}_{x}$$

1. 分步写在一项里：$$\varphi(\ch{MnO_4^-/Mn^{2+}})=\ph\st(\ch{MnO_4^-/Mn^{2+}})+\dfrac{0.0592\unit{V}}{5}\lg\dfrac{[c(\ch{MnO_4^-})/c\st]\,[c(\ch{H^+})/c\st]^8}{c(\ch{Mn^{2+}})/c\st}$$ 再代数。
2. 结果是 $\varphi=1.32\unit{V}$。`;
