/* elem.js：元素周期表。
   第一段 ElemCore 不碰 DOM：118 个元素的表、电子构型、位置、峰和谷，node 里 require 就能用，自测在 tools/elem-test.js。
   第二段是书里的要点和例外；第三段是画法；第四段是屏幕。
   数据从哪来：前 54 号的第一电离能、鲍林电负性、共价半径就是书里 3.2 节那张图用的一套（常见手册值；共价半径是 Cordero 等 2008）。
   55 号以后，电离能由 NIST 的电子伏特值乘 96.485 取整，电负性是 CRC 手册的鲍林值，共价半径仍用 Cordero。
   金属半径是 12 配位的手册值，s 区照书里 10.1 的表。熔点沸点取整到 1 °C（CRC 手册；磷是白磷，s 开头的是升华温度）。
   没有公认值、只有估算值的一律空着。 */
(function (root, make) { const M = make(); if (typeof module === 'object' && module.exports) module.exports = M; else root.ElemCore = M; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // 符号|名|音|相对原子质量|第一电离能 kJ/mol|电负性|共价半径 pm|金属半径 pm|熔点 °C|沸点 °C|氧化态（带 * 的最常见）和代表物
  const RAW = `
H|氢|qīng|1.008|1312|2.20|31||-259|-253|+1* H_2O,HCl;-1 NaH
He|氦|hài|4.003|2372||28|||-269|0*
Li|锂|lǐ|6.94|520|0.98|128|152|181|1342|+1* Li_2O,LiF
Be|铍|pí|9.012|900|1.57|96|111|1287|2468|+2* BeO,BeCl_2
B|硼|péng|10.81|801|2.04|84||2077|4000|+3* H_3BO_3,BF_3
C|碳|tàn|12.011|1087|2.55|76|||s3825|+4* CO_2,CaCO_3;+2 CO;-4 CH_4
N|氮|dàn|14.007|1402|3.04|71||-210|-196|-3* NH_3,NH_4Cl;+5 HNO_3;+4 NO_2;+3 NaNO_2;+2 NO;+1 N_2O
O|氧|yǎng|15.999|1314|3.44|66||-219|-183|-2* H_2O,CaO;-1 H_2O_2,Na_2O_2;+2 OF_2
F|氟|fú|18.998|1681|3.98|57||-220|-188|-1* HF,CaF_2
Ne|氖|nǎi|20.180|2081||58||-249|-246|0*
Na|钠|nà|22.990|496|0.93|166|186|98|883|+1* NaCl,Na_2CO_3
Mg|镁|měi|24.305|738|1.31|141|160|650|1090|+2* MgO,MgCl_2
Al|铝|lǚ|26.982|578|1.61|121|143|660|2519|+3* Al_2O_3,AlCl_3
Si|硅|guī|28.085|787|1.90|111||1414|3265|+4* SiO_2,Na_2SiO_3
P|磷|lín|30.974|1012|2.19|107||44|281|+5* H_3PO_4,P_4O_{10};+3 PCl_3;-3 PH_3
S|硫|liú|32.06|1000|2.58|105||115|445|+6* H_2SO_4,SF_6;+4 SO_2,Na_2SO_3;+2 Na_2S_2O_3;-2 H_2S,ZnS
Cl|氯|lǜ|35.45|1251|3.16|102||-101|-34|-1* NaCl,HCl;+7 HClO_4;+5 KClO_3;+3 HClO_2;+1 HClO,NaClO
Ar|氩|yà|39.95|1521||106||-189|-186|0*
K|钾|jiǎ|39.098|419|0.82|203|227|63|759|+1* KCl,KOH
Ca|钙|gài|40.078|590|1.00|176|197|842|1484|+2* CaCO_3,CaO
Sc|钪|kàng|44.956|633|1.36|170|162|1541|2836|+3* Sc_2O_3
Ti|钛|tài|47.867|659|1.54|160|147|1668|3287|+4* TiO_2,TiCl_4;+3 TiCl_3
V|钒|fán|50.942|651|1.63|153|134|1910|3407|+5* V_2O_5;+4 VOSO_4;+3 VCl_3;+2 VSO_4
Cr|铬|gè|51.996|653|1.66|139|128|1907|2671|+3* CrCl_3,Cr_2O_3;+6 K_2Cr_2O_7,K_2CrO_4;+2 CrCl_2
Mn|锰|měng|54.938|717|1.55|150|127|1246|2061|+2* MnSO_4,MnS;+7 KMnO_4;+6 K_2MnO_4;+4 MnO_2;+3 Mn(OH)_3
Fe|铁|tiě|55.845|762|1.83|142|126|1538|2861|+3* FeCl_3,Fe_2O_3;+2 FeSO_4
Co|钴|gǔ|58.933|760|1.88|138|125|1495|2927|+2* CoCl_2;+3 [Co(NH_3)_6]Cl_3
Ni|镍|niè|58.693|737|1.91|124|124|1455|2913|+2* NiSO_4;+3 Ni(OH)_3
Cu|铜|tóng|63.546|745|1.90|132|128|1085|2560|+2* CuSO_4,CuO;+1 CuCl,Cu_2O
Zn|锌|xīn|65.38|906|1.65|122|134|420|907|+2* ZnSO_4,ZnO
Ga|镓|jiā|69.723|579|1.81|122|135|30|2229|+3* Ga_2O_3
Ge|锗|zhě|72.630|762|2.01|120||938|2833|+4* GeO_2,GeCl_4;+2 GeO
As|砷|shēn|74.922|947|2.18|119|||s616|+3* As_2O_3;+5 H_3AsO_4;-3 AsH_3
Se|硒|xī|78.971|941|2.55|120||221|685|+4* SeO_2;+6 H_2SeO_4;-2 H_2Se
Br|溴|xiù|79.904|1140|2.96|120||-7|59|-1* KBr,HBr;+5 KBrO_3
Kr|氪|kè|83.798|1351|3.00|116||-157|-153|0*;+2 KrF_2
Rb|铷|rú|85.468|403|0.82|220|248|39|688|+1* RbCl
Sr|锶|sī|87.62|550|0.95|195|215|777|1377|+2* SrCO_3,SrCl_2
Y|钇|yǐ|88.906|600|1.22|190|180|1522|3345|+3* Y_2O_3
Zr|锆|gào|91.224|640|1.33|175|160|1854|4406|+4* ZrO_2
Nb|铌|ní|92.906|652|1.6|164|146|2477|4741|+5* Nb_2O_5
Mo|钼|mù|95.95|684|2.16|154|139|2622|4639|+6* MoO_3,(NH_4)_2MoO_4;+4 MoS_2
Tc|锝|dé|[97]|687|1.9|147|136|2157|4262|+7* NaTcO_4;+4 TcO_2
Ru|钌|liǎo|101.07|710|2.2|146|134|2333|4147|+3* RuCl_3;+4 RuO_2;+8 RuO_4
Rh|铑|lǎo|102.91|720|2.28|142|134|1963|3695|+3* RhCl_3
Pd|钯|bǎ|106.42|804|2.20|139|137|1555|2963|+2* PdCl_2;+4 K_2[PdCl_6]
Ag|银|yín|107.87|731|1.93|145|144|962|2162|+1* AgNO_3,AgCl
Cd|镉|gé|112.41|868|1.69|144|151|321|767|+2* CdS,Cd(NO_3)_2
In|铟|yīn|114.82|558|1.78|142|167|157|2027|+3* In_2O_3;+1 InCl
Sn|锡|xī|118.71|709|1.96|139||232|2586|+4* SnO_2,SnCl_4;+2 SnCl_2
Sb|锑|tī|121.76|834|2.05|139||631|1587|+3* SbCl_3,Sb_2S_3;+5 SbCl_5
Te|碲|dì|127.60|869|2.1|138||450|988|+4* TeO_2;+6 H_6TeO_6;-2 H_2Te
I|碘|diǎn|126.90|1008|2.66|139||114|184|-1* KI,HI;+7 KIO_4;+5 KIO_3;+1 ICl
Xe|氙|xiān|131.29|1170|2.6|140||-112|-108|0*;+2 XeF_2;+4 XeF_4;+6 XeF_6
Cs|铯|sè|132.91|376|0.79|244|265|28|671|+1* CsCl
Ba|钡|bèi|137.33|503|0.89|215|217|727|1845|+2* BaCl_2,BaSO_4
La|镧|lán|138.91|538|1.10|207|188|920|3464|+3* La_2O_3
Ce|铈|shì|140.12|534|1.12|204|182|799|3443|+3* CeCl_3;+4 Ce(SO_4)_2,CeO_2
Pr|镨|pǔ|140.91|528|1.13|203|183|931|3520|+3* PrCl_3;+4 PrO_2
Nd|钕|nǚ|144.24|533|1.14|201|182|1016|3074|+3* Nd_2O_3
Pm|钷|pǒ|[145]|539||199|181|1042||+3* Pm_2O_3
Sm|钐|shān|150.36|545|1.17|198|180|1072|1794|+3* Sm_2O_3;+2 SmI_2
Eu|铕|yǒu|151.96|547||198|204|822|1529|+3* Eu_2O_3;+2 EuSO_4
Gd|钆|gá|157.25|593|1.20|196|180|1313|3273|+3* Gd_2O_3
Tb|铽|tè|158.93|566||194|178|1359|3230|+3* TbCl_3;+4 TbF_4
Dy|镝|dī|162.50|573|1.22|192|177|1412|2567|+3* Dy_2O_3
Ho|钬|huǒ|164.93|581|1.23|192|177|1472|2700|+3* Ho_2O_3
Er|铒|ěr|167.26|589|1.24|189|176|1529|2868|+3* Er_2O_3
Tm|铥|diū|168.93|597|1.25|190|175|1545|1950|+3* Tm_2O_3
Yb|镱|yì|173.05|603||187|194|824|1196|+3* Yb_2O_3;+2 YbI_2
Lu|镥|lǔ|174.97|524|1.27|187|173|1663|3402|+3* Lu_2O_3
Hf|铪|hā|178.49|659|1.3|175|159|2233|4600|+4* HfO_2
Ta|钽|tǎn|180.95|728|1.5|170|146|3017|5455|+5* Ta_2O_5
W|钨|wū|183.84|759|2.36|162|139|3414|5555|+6* WO_3,Na_2WO_4
Re|铼|lái|186.21|756|1.9|151|137|3185|5590|+7* NH_4ReO_4;+4 ReO_2
Os|锇|é|190.23|814|2.2|144|135|3033|5008|+4* OsO_2;+8 OsO_4
Ir|铱|yī|192.22|865|2.20|141|136|2446|4428|+3* IrCl_3;+4 IrO_2
Pt|铂|bó|195.08|864|2.28|136|139|1768|3825|+2* K_2[PtCl_4];+4 H_2[PtCl_6]
Au|金|jīn|196.97|890|2.54|136|144|1064|2836|+3* H[AuCl_4];+1 K[Au(CN)_2]
Hg|汞|gǒng|200.59|1007|2.00|132|151|-39|357|+2* HgCl_2,HgO;+1 Hg_2Cl_2
Tl|铊|tā|204.38|589|1.62|145|170|304|1473|+1* TlCl;+3 TlCl_3
Pb|铅|qiān|207.2|716|2.33|146|175|327|1749|+2* Pb(NO_3)_2,PbSO_4;+4 PbO_2
Bi|铋|bì|208.98|703|2.02|148||271|1564|+3* Bi(NO_3)_3,Bi_2S_3;+5 NaBiO_3
Po|钋|pō|[209]|812|2.0|140||254|962|+4* PoO_2
At|砹|ài|[210]|899|2.2|150||||-1*
Rn|氡|dōng|[222]|1037||150||-71|-62|0*
Fr|钫|fāng|[223]|393||260||||+1*
Ra|镭|léi|[226]|509|0.9|221||696||+2* RaCl_2
Ac|锕|ā|[227]|519|1.1|215||1050||+3* Ac_2O_3
Th|钍|tǔ|232.04|609|1.3|206||1750|4785|+4* ThO_2
Pa|镤|pú|231.04|568|1.5|200||1572||+5* Pa_2O_5
U|铀|yóu|238.03|598|1.38|196||1135|4131|+6* UO_2(NO_3)_2;+4 UO_2
Np|镎|ná|[237]|605|1.36|190||644|3902|+5*
Pu|钚|bù|[244]|581|1.28|187||640|3228|+4* PuO_2
Am|镅|méi|[243]|576|1.3|180||1176|2011|+3* Am_2O_3
Cm|锔|jú|[247]|578||169||1345||+3*
Bk|锫|péi|[247]|598||||986||+3*
Cf|锎|kāi|[251]|606||||900||+3*
Es|锿|āi|[252]|614||||860||+3*
Fm|镄|fèi|[257]|627||||||+3*
Md|钔|mén|[258]|635||||||+3*
No|锘|nuò|[259]|639||||||+2*
Lr|铹|láo|[266]|479||||||+3*
Rf|𬬻|lú|[267]||||||||钅卢
Db|𬭊|dù|[268]||||||||钅杜
Sg|𬭳|xǐ|[269]||||||||钅喜
Bh|𬭛|bō|[270]||||||||钅波
Hs|𬭶|hēi|[269]||||||||钅黑
Mt|鿏|mài|[278]||||||||钅麦
Ds|𫟼|dá|[281]||||||||钅达
Rg|𬬭|lún|[282]||||||||钅仑
Cn|鿔|gē|[285]||||||||钅哥
Nh|鿭|nǐ|[286]||||||||钅尔
Fl|𫓧|fū|[289]||||||||钅夫
Mc|镆|mò|[290]||||||||钅莫
Lv|𫟷|lì|[293]||||||||钅立
Ts|鿬|tián|[294]||||||||石田
Og|鿫|ào|[294]||||||||气奥`;

  /* ---------- 电子构型 ---------- */
  const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
  const GROUPS = [['1s'], ['2s', '2p'], ['3s', '3p'], ['4s', '3d', '4p'], ['5s', '4d', '5p'], ['6s', '4f', '5d', '6p'], ['7s', '5f', '6d', '7p']];
  const CAP = { s: 2, p: 6, d: 10, f: 14 }, L = { s: 0, p: 1, d: 2, f: 3 }, cap = k => CAP[k[1]];
  // 不按顺序填的（光谱测定的基态）。只写和顺序不同的亚层
  const EXC = { 24: '3d5 4s1', 29: '3d10 4s1', 41: '4d4 5s1', 42: '4d5 5s1', 44: '4d7 5s1', 45: '4d8 5s1', 46: '4d10 5s0', 47: '4d10 5s1', 57: '4f0 5d1', 58: '4f1 5d1', 64: '4f7 5d1', 78: '5d9 6s1', 79: '5d10 6s1', 89: '5f0 6d1', 90: '5f0 6d2', 91: '5f2 6d1', 92: '5f3 6d1', 93: '5f4 6d1', 96: '5f7 6d1', 103: '6d0 7p1' };
  const occ = (Z, plain) => { const o = {}; let left = Z; for (const k of ORDER) { const n = Math.min(cap(k), left); o[k] = n; left -= n; } if (!plain && EXC[Z]) EXC[Z].split(' ').forEach(t => { o[t.slice(0, 2)] = +t.slice(2); }); return o; };
  const written = ORDER.slice().sort((a, b) => a[0] - b[0] || L[a[1]] - L[b[1]]);                 // 书写时把主量子数相同的放在一起
  const NOBLE = [[86, 'Rn'], [54, 'Xe'], [36, 'Kr'], [18, 'Ar'], [10, 'Ne'], [2, 'He']];
  const str = (o, ks) => ks.filter(k => o[k] > 0).map(k => k + '^{' + o[k] + '}').join('');
  const config = (Z, plain) => { const c = NOBLE.find(c => c[0] < Z), o = occ(Z, plain), q = c ? occ(c[0]) : {}; return (c ? '[' + c[1] + ']' : '') + str(o, written.filter(k => (o[k] || 0) !== (q[k] || 0) || (!q[k] && o[k]))); };
  const unpaired = Z => { const o = occ(Z); let u = 0; for (const k of ORDER) u += o[k] <= cap(k) / 2 ? o[k] : cap(k) - o[k]; return u; };

  /* ---------- 位置 ---------- */
  const START = [1, 3, 11, 19, 37, 55, 87, 119], GR = ['IA', 'IIA', 'IIIB', 'IVB', 'VB', 'VIB', 'VIIB', 'VIII', 'VIII', 'VIII', 'IB', 'IIB', 'IIIA', 'IVA', 'VA', 'VIA', 'VIIA', '0'];
  const period = Z => START.findIndex((a, i) => Z < START[i + 1]) + 1;
  // 画在第几行第几列：镧系在第 8 行，锕系在第 9 行，都从第 3 列起
  const place = Z => {
    const p = period(Z), k = Z - START[p - 1];
    if (p === 1) return [1, k ? 18 : 1]; if (p <= 3) return [p, k < 2 ? k + 1 : k + 11]; if (p <= 5) return [p, k + 1];
    if (k < 2) return [p, k + 1]; if (k < 17) return [p + 2, k + 1]; return [p, k - 13];
  };
  const block = Z => { const [r, c] = place(Z); return r > 7 ? 'f' : c <= 2 ? 's' : c <= 10 ? 'd' : c <= 12 ? 'ds' : 'p'; };
  const valence = (Z, plain) => {
    const n = period(Z), b = block(Z), o = occ(Z, plain), d = (n - 1) + 'd', f = (n - 2) + 'f';
    return str(o, (b === 's' ? [n + 's'] : b === 'p' ? [n + 's', n + 'p'] : b === 'f' ? [f, d, n + 's', n + 'p'] : [d, n + 's']).filter(k => k in o)) || str(o, [n + 's']);
  };

  const num = s => s === '' || s == null ? null : +s;
  const E = RAW.trim().split('\n').map((l, i) => {
    const [s, n, py, m, ie, en, cov, met, mp, bp, ox] = l.split('|'), z = i + 1, e = { z, s, n, py, m, ie: num(ie), en: num(en), cov: num(cov), met: num(met), mp: num(mp), bp: null, sub: null, ox: [] };
    if (bp && bp[0] === 's') e.sub = +bp.slice(1); else e.bp = num(bp);
    if (z > 103) e.parts = ox; else ox.split(';').forEach(t => { const [q, r] = t.split(' '); const v = parseInt(q, 10); e.ox.push({ v, main: q.includes('*'), r: r ? r.split(',') : [] }); });
    e.main = (e.ox.find(x => x.main) || {}).v; if (e.main === undefined) e.main = null; e.max = e.ox.length ? Math.max(...e.ox.map(x => x.v)) : null; e.at = place(z); e.p = period(z); e.g = e.at[0] > 7 ? 'IIIB' : GR[e.at[1] - 1]; e.b = block(z); return e;
  });
  const by = Object.create(null); E.forEach(e => { by[e.s] = e; });

  // 某个温度（°C，100 kPa 左右）下是固、液还是气；没有数据就是 null
  const state = (e, T) => { if (e.sub != null) return T < e.sub ? 's' : 'g'; if (e.mp == null && e.bp == null) return null; if (e.mp != null && T < e.mp) return 's'; if (e.bp != null && T >= e.bp) return 'g'; return 'l'; };

  /* 第 Z 个电子进了哪里：add 比前一个元素多出来的亚层，cut 少掉的，rule 按能级顺序该去的 */
  const step = Z => { const a = occ(Z - 1), b = occ(Z), r = occ(Z, 1), q = occ(Z - 1, 1), add = [], cut = []; for (const k of ORDER) { const d = b[k] - (a[k] || 0); if (d > 0) add.push(k); if (d < 0) cut.push(k); } return { add, cut, rule: ORDER.find(k => r[k] > (q[k] || 0)), occ: b }; };
  // 供选的几处：按顺序该去的那个、它前面一个、后面一个，加上实际去的
  const choices = Z => { const t = step(Z), i = ORDER.indexOf(t.rule), s = new Set([ORDER[i - 1], t.rule, ORDER[i + 1], ...t.add]); if (i === 0) s.add('2p'); return ORDER.filter(k => s.has(k)); };

  /* 峰和谷：和两边最近的低处（高处）比，差得够多才算。v 是 [z, 数值] 按 z 排好，空缺处断开 */
  function peaks(v, min) {
    const up = [], dn = [], n = v.length, lone = (i, sg) => { const h = v[i][1] * sg; let need = Infinity; for (const d of [-1, 1]) { let j = i + d, low = h; while (j >= 0 && j < n && v[j][1] * sg <= h) { low = Math.min(low, v[j][1] * sg); j += d; } if (j < 0 || j >= n) { if (low === h) continue; } need = Math.min(need, h - low); } return need === Infinity ? 0 : need; };
    for (let i = 0; i < n; i++) { if ((i === 0 || v[i - 1][1] < v[i][1]) && (i === n - 1 || v[i + 1][1] <= v[i][1]) && lone(i, 1) >= min) up.push(v[i][0]); if ((i === 0 || v[i - 1][1] > v[i][1]) && (i === n - 1 || v[i + 1][1] >= v[i][1]) && lone(i, -1) >= min) dn.push(v[i][0]); }
    return { up, dn };
  }
  // Ln³⁺ 的六配位半径（香农），书里 10.5 用的就是这套
  const LN3 = [103.2, 101, 99, 98.3, 97, 95.8, 94.7, 93.8, 92.3, 91.2, 90.1, 89.0, 88.0, 86.8, 86.1];
  return { E, by, ORDER, GROUPS, cap, EXC, occ, config, valence, unpaired, period, place, block, state, step, choices, peaks, LN3, str, written };
});

/* ---------- 书里怎么说 ----------
   POINT：每个元素的要点和它的站；COLOR：离子和沉淀的颜色；EXC：周期表上的例外。化学式用 App.f 的写法，{E} 按设置显示成 φ 或 E */
(function () {
  'use strict'; if (typeof document === 'undefined') return;
  const M = ElemCore, { E, by } = M, { $, $$, esc, LS } = App;
  const POINT = {}; `
H ~ 氢原子光谱在可见区只有四条线，波数合里德伯公式。 ~ law-hydrogen-spectrum thm-rydberg
H ~ 只有一个电子，1s 电子最可能出现在离核 52.9 pm 处。 ~ prop-radial-peaks form-bohr-levels
H ~ 氢连在 N、O、F 上才形成氢键，水、氨、HF 的沸点因此反常地高。 ~ mod-hydrogen-bond prop-hydrogen-bond-effects
H ~ 标准氢电极的电势规定为零，别的电极都跟它比。 ~ def-she
He ~ 第一电离能 2372 kJ·mol⁻¹，全部元素里最大。 ~ prop-ionization-trend
He ~ 构型是 1s²，和 s 区一个样子，按性质放在 p 区的 0 族。 ~ thm-periodic-structure
He ~ 色散力最弱，−269 °C 才液化。 ~ prop-dispersion-trend
Li ~ 电离能在碱金属里最大，{E}°(Li^+/Li) 却最负，−3.04 V。Li^+ 最小，水合放热最多，把前面的亏空补上了。 ~ prop-lithium-potential
Li ~ 在空气里燃烧得到 Li_2O 和 Li_3N，得不到过氧化物。 ~ law-s-oxides
Li ~ 像镁：LiF、Li_2CO_3、Li_3PO_4 都难溶。 ~ emp-diagonal-rule emp-s-solubility
Li ~ 比煤油轻，会浮起来，所以封在石蜡里保存。 ~ prop-s-trends
Be ~ 第一电离能 900，比后面的硼还高：硼丢的是能量较高的 2p 电子。 ~ prop-ionization-trend
Be ~ 像铝：Be(OH)_2 两性，溶于过量强碱生成 [Be(OH)_4]^{2-}。 ~ emp-diagonal-rule emp-ionic-potential
Be ~ 表面有致密的氧化膜，不与水反应。 ~ prop-s-metal-reducing
Be ~ 气态 BeCl_2 是直线形，铍用 sp 杂化。 ~ prop-sp-types
B ~ 三根键以后价层只有 6 个电子，BF_3 能接受孤对电子，是路易斯酸。 ~ prop-boron-electron-deficiency
B ~ 硼酸是一元弱酸，质子来自水分子，K_a = 5.8×10⁻¹⁰。 ~ prop-boron-electron-deficiency
B ~ 第一电离能 801，低于前面的铍 900。 ~ prop-ionization-trend
C ~ 金刚石里碳是 sp³，石墨层内是 sp²。石墨层间只有分子间力，所以软。 ~ prop-mixed-crystal prop-molecular-atomic-crystal
C ~ CO 剧毒，能从 PdCl_2 溶液里还原出黑色的钯，用来检出它。 ~ prop-carbon-silicon
C ~ 难溶碳酸盐的酸式盐较易溶，碳酸钠却比碳酸氢钠易溶。 ~ prop-carbon-silicon
C ~ 碳酸盐受热分解的难易，跟阳离子的大小走。 ~ prop-carbonate-stability
N ~ 第一电离能 1402，比后面的氧高：2p³ 三个电子各占一个轨道。 ~ prop-ionization-trend emp-hund
N ~ 硝酸根的氧化性随酸度降低而减弱，中性溶液里几乎没有。 ~ prop-nitrate-oxidation
N ~ 亚硝酸是弱酸，能把 I^- 氧化成 I_2，遇 MnO_4^- 又成了还原剂。 ~ law-nitrogen-compounds
N ~ NH_4^+ 加碱微热放出氨；遇奈斯勒试剂生成红棕色沉淀。 ~ prop-cation-tests
O ~ 第一电离能 1314，比氮低：2p 上第四个电子只能和别人挤一个轨道。 ~ prop-ionization-trend emp-hund
O ~ O_2 有两个未成对电子，键级是 2。 ~ prop-o2-paramagnetic
O ~ H_2O_2 里氧是 −1 价，既作氧化剂也作还原剂，还会歧化。 ~ prop-ozone-peroxide
O ~ 吸引电子太强，到不了族数对应的 +6 价。 ~ thm-periodic-structure
F ~ 电负性 3.98，全表最大，没有正氧化态。 ~ def-electronegativity thm-periodic-structure
F ~ F_2 是最强的氧化剂，{E}° = 2.87 V，靠的是 F^- 水合放热多。 ~ prop-halogen-oxidizing
F ~ HF 是弱酸，沸点反常地高，能腐蚀玻璃，要用塑料瓶装。 ~ law-hydrogen-halides
F ~ 氟磷灰石比羟基磷灰石耐酸；饮水含氟不超过 1.0 mg/L。 ~ prop-fluorapatite emp-dose-response
Ne ~ 2s²2p⁶ 填满，第一电离能 2081，是第二周期最高的。 ~ prop-ionization-trend
Ne ~ 单原子分子，之间只有色散力，−246 °C 沸腾。 ~ prop-dispersion-trend
Na ~ I_2 是 I_1 的九倍多，再拿就要动内层，所以只有 +1 价。 ~ def-ionization-energy prop-s-metal-reducing
Na ~ 在空气里燃烧得到淡黄色的 Na_2O_2，它吸收 CO_2 放出氧气，用在呼吸面具里。 ~ law-s-oxides
Na ~ 焰色黄，589.0 nm。钠到处都有，它的黄光会盖住钾的浅紫色。 ~ law-flame-color
Na ~ 鉴定用醋酸铀酰锌，得淡黄色结晶。 ~ prop-cation-tests
Mg ~ 冷水里几乎不反应，难溶的 Mg(OH)_2 盖在表面；换热水或加铵盐就快了。 ~ prop-s-metal-reducing
Mg ~ 碱性溶液里加镁试剂，得天蓝色沉淀。 ~ prop-cation-tests
Mg ~ 不显焰色，主要谱线在紫外区。 ~ law-flame-color
Mg ~ 和钙一起造成水的硬度。 ~ prop-hard-water
Al ~ Al(OH)_3 两性，溶于酸，也溶于过量强碱。 ~ prop-amphoteric-hydroxide
Al ~ Al(OH)_3 不溶于过量氨水，靠这一点和 Zn^{2+} 分开。 ~ prop-ammine-complexes
Al ~ 第四电离能一下跳到 11577，所以停在 +3 价。 ~ def-ionization-energy
Al ~ 弱酸性溶液里加铝试剂，微热，得红色絮状沉淀。 ~ prop-cation-tests
Si ~ SiO_2 是原子晶体，溶于强碱和氢氟酸。 ~ prop-carbon-silicon prop-molecular-atomic-crystal
Si ~ 禁带约 1.1 eV，受热或光照时少量电子跃过去，是半导体。 ~ mod-band-theory
Si ~ 硅酸比碳酸还弱，往水玻璃里通 CO_2 就析出来。 ~ prop-carbon-silicon
P ~ 白磷是 P_4 分子，会自燃，保存在水里；红磷是链状大分子，稳定得多。 ~ law-phosphorus-group
P ~ 磷酸三级 pK_a 是 2.12、7.21、12.66，每级差五个单位左右。 ~ emp-pauling-oxoacid
P ~ PO_4^{3-} 在硝酸里加过量钼酸铵，得黄色沉淀。 ~ prop-anion-tests-precip
P ~ 第一电离能 1012，高于后面的硫，和氮氧那处一个道理。 ~ prop-ionization-trend
S ~ SO_2 遇 H_2S 归中成硫；S_2O_3^{2-} 遇酸歧化成硫和 SO_2。 ~ prop-sulfur-oxidation-states
S ~ 金属硫化物的颜色和溶解性各不相同，能用来分离离子。 ~ prop-sulfide-colors def-h2s-system
S ~ S_2O_3^{2-} 遇碘变成 S_4O_6^{2-}，反应定量；它还能溶解卤化银。 ~ prop-sulfur-reagents
Cl ~ Cl_2 在冷碱里歧化成 ClO^- 和 Cl^-，在热碱里到 ClO_3^-。 ~ prop-chlorine-oxoacids
Cl ~ 电子亲和能 349，比氟还大，全表最大。 ~ def-electron-affinity
Cl ~ 含氧酸里氧化数越高酸性越强，HClO 最弱，HClO_4 最强。 ~ prop-chlorine-oxoacids emp-pauling-oxoacid
Cl ~ Cl^- 加 Ag^+ 得白色沉淀，溶于氨水，酸化又出来。 ~ prop-anion-tests-precip
Ar ~ 单原子分子，既不成键也没有极性，冷到 −186 °C 照样液化，靠的是色散力。 ~ mod-intermolecular-forces
K ~ 第 19 个电子进了 4s，没有进 3d，第四周期从这里开始。 ~ emp-energy-levels thm-periodic-structure
K ~ 比钠还轻：质量增加得少，半径却大了一截。 ~ prop-s-trends
K ~ 在空气里燃烧得到橙黄色的超氧化物 KO_2。 ~ law-s-oxides
K ~ 焰色浅紫，要透过蓝色钴玻璃看。 ~ law-flame-color
K ~ 鉴定用 Na_3[Co(NO_2)_6]，得黄色沉淀，先把 NH_4^+ 赶掉。 ~ prop-cation-tests
Ca ~ 焰色砖红；加草酸铵得白色 CaC_2O_4，不溶于醋酸，溶于盐酸。 ~ law-flame-color prop-cation-tests
Ca ~ 硬水里主要是 Ca^{2+} 和 Mg^{2+}，暂时硬水煮一煮就软。 ~ prop-hard-water
Ca ~ {E}° 比钠还负，和水反应却比钠平稳：熔点高，Ca(OH)_2 又只是微溶。 ~ prop-s-metal-reducing
Ca ~ 骨头和牙里是羟基磷灰石。 ~ prop-fluorapatite emp-dose-response
Sc ~ 3d 从它开始填。从它起，3d 的能量降到 4s 以下。 ~ emp-energy-levels
Sc ~ Sc^{3+} 是 3d⁰，没有电子可以跃迁，无色。 ~ prop-complex-color prop-d-block-general
Ti ~ TiCl_4 是无色液体，遇水剧烈水解，在潮湿空气里冒白烟。 ~ prop-titanium-compounds
Ti ~ Ti^{3+} 紫红，是较强的还原剂，空气就能氧化它，要现用现配。 ~ prop-titanium-compounds
Ti ~ TiO^{2+} 遇 H_2O_2 变橙黄，用来鉴定钛或过氧化氢。 ~ prop-titanium-compounds
Ti ~ [Ti(H_2O)_6]^{3+} 只有一个 d 电子，吸收 493 nm 的光，最适合拿来算分裂能。 ~ prop-complex-color
V ~ 最高氧化态 +5，正好是族数。 ~ prop-d-block-general
V ~ V_2O_5 是接触法制硫酸的催化剂。 ~ prop-d-block-general
Cr ~ 酸里 Cr(VI) 是强氧化剂，碱里 Cr(III) 成了还原剂，酸度一变方向就反。 ~ prop-chromium-redox
Cr ~ CrO_4^{2-} 黄，Cr_2O_7^{2-} 橙，加酸加碱来回变。 ~ prop-chromium-redox
Cr ~ Cr(OH)_3 灰绿，两性。 ~ prop-chromium-redox prop-amphoteric-hydroxide
Cr ~ 酸化后加 H_2O_2 和乙醚，乙醚层显蓝色，是 CrO_5。 ~ prop-chromium-redox prop-cation-tests
Cr ~ 构型 3d⁵4s¹，6 个未成对电子，前四周期里最多。 ~ meth-electron-configuration emp-hund
Mn ~ +2 到 +7 都有。酸里 Mn^{2+} 最稳定，碱里 MnO_2 最稳定。 ~ prop-manganese-oxidation-states
Mn ~ MnO_4^- 的还原产物看酸度：强酸里 Mn^{2+}，近中性 MnO_2，浓碱里 MnO_4^{2-}。 ~ prop-manganese-oxidation-states
Mn ~ 硝酸里加 NaBiO_3，出现紫红色就是有 Mn^{2+}。 ~ prop-cation-tests law-phosphorus-group
Mn ~ Mn^{2+} 是高自旋 3d⁵，跃迁要翻转自旋，颜色极浅。 ~ prop-complex-color
Fe ~ Fe^{2+} 在空气里会被氧化，配溶液时加酸，再放一枚铁钉。 ~ prop-iron-ions
Fe ~ Fe^{3+} 遇 SCN^- 显血红，遇黄血盐得普鲁士蓝；Fe^{2+} 遇赤血盐也得深蓝沉淀。 ~ prop-iron-ions prop-cation-tests
Fe ~ Fe^{3+} 水解像个中强酸，溶液要加酸保存。 ~ prop-iron-ions
Fe ~ 失电子先失 4s：Fe^{2+} 是 3d⁶，Fe^{3+} 是 3d⁵。 ~ meth-electron-configuration
Fe ~ Fe^{2+} 和邻二氮菲生成橘红色配合物，用来做分光光度测定。 ~ meth-color-reaction
Co ~ 水里 Co^{3+} 能把水氧化，稳定的是粉红的 Co^{2+}。 ~ prop-iron-cobalt-nickel
Co ~ 加了氨水就反过来：Co(III) 的氨配合物稳得多，Co(II) 的会被空气氧化。 ~ prop-iron-cobalt-nickel
Co ~ 浓 SCN^- 加丙酮，显蓝色；有 Fe^{3+} 时先用 F^- 掩蔽。 ~ prop-cation-tests
Co ~ 维生素 B₁₂ 的中心原子。 ~ emp-dose-response
Ni ~ 氨性溶液里加丁二酮肟，得鲜红色沉淀。 ~ prop-cation-tests
Ni ~ 主要是 +2 价。黑色的 Ni(OH)_3 能把盐酸氧化出氯气。 ~ prop-iron-cobalt-nickel
Ni ~ 溶于过量氨水，得蓝紫色的 [Ni(NH_3)_6]^{2+}。 ~ prop-ammine-complexes
Cu ~ Cu^+ 在水里歧化，CuCl、CuI 却很稳定。 ~ prop-copper-oxidation-states
Cu ~ Cu^{2+} 能把 I^- 氧化成 I_2，自己成了 CuI，间接碘量法测铜就靠它。 ~ prop-copper-oxidation-states meth-iodometry
Cu ~ 加氨水先得浅蓝的 Cu(OH)_2，过量变深蓝的 [Cu(NH_3)_4]^{2+}。 ~ prop-copper-compounds prop-ammine-complexes
Cu ~ Cu(OH)_2 加热到 80 °C 左右就脱水，变成黑色的 CuO。 ~ prop-copper-compounds
Cu ~ 构型 3d¹⁰4s¹，3d 全满。 ~ meth-electron-configuration emp-hund
Zn ~ Zn(OH)_2 溶于过量强碱，也溶于氨水。 ~ prop-zinc-group-compounds prop-amphoteric-hydroxide
Zn ~ Zn^{2+} 是 3d¹⁰，没有空位可以跃迁，无色。 ~ prop-d-block-general prop-complex-color
Zn ~ 第一电离能 906，钙只有 590：3d¹⁰ 挡不住多出来的 10 个核电荷。 ~ prop-ds-vs-s
Zn ~ ZnS 白色，溶于稀盐酸。 ~ prop-sulfide-colors
Ga ~ 第一电离能 579，和上面的铝 578 几乎相等：中间隔着十个 3d 元素，核电荷多了 18。 ~ prop-ionization-trend
Ga ~ 电负性 1.81，比铝的 1.61 还大。 ~ prop-electronegativity-trend
Ge ~ 电负性 2.01，高过上面的硅 1.90，原因和镓一样。 ~ prop-electronegativity-trend
Ge ~ 禁带约 0.7 eV，半导体。 ~ mod-band-theory
As ~ As_2O_3 就是砒霜，剧毒，两性偏酸。 ~ law-phosphorus-group
As ~ As_2S_3 黄色，不溶于稀酸。 ~ prop-sulfide-colors
As ~ As(III) 和酶上相邻的两个巯基结合，毒性大于 As(V)。 ~ prop-heavy-metal-chelation
Se ~ 34 号，最外层 4s²4p⁴，和氧、硫同族。 ~ thm-periodic-structure
Se ~ 谷胱甘肽过氧化物酶里有它。适宜的摄入范围很窄。 ~ emp-dose-response
Br ~ 氯水把 Br^- 氧化成 Br_2，四氯化碳层显橙黄。 ~ prop-halogen-oxidizing prop-anion-tests-redox
Br ~ 和 Cl^-、I^- 混在一起时怎么分，有一套办法。 ~ meth-halide-mixture
Br ~ AgBr 浅黄，见光分解，照相底片用的就是它。 ~ prop-silver-compounds
Br ~ HBr 不能用浓硫酸制，会被氧化成 Br_2，要改用浓磷酸。 ~ law-hydrogen-halides
Kr ~ 沸点 −153 °C。稀有气体越往下越重，色散力越强，沸点越高。 ~ prop-dispersion-trend
Rb ~ 焰色紫红；遇水爆炸。 ~ law-flame-color prop-s-metal-reducing
Rb ~ 本生和基尔霍夫用分光镜看焰色，从新谱线里发现了它和铯。 ~ law-flame-color
Sr ~ 焰色洋红。 ~ law-flame-color
Sr ~ SrSO_4 的 K_{sp} 是 3.4×10⁻⁷，比 CaSO_4 难溶，比 BaSO_4 易溶。 ~ emp-s-solubility
Y ~ Y^{3+} 半径 90.0 pm，和 Ho^{3+} 几乎一样，总和重镧系元素长在一起。 ~ prop-lanthanide-contraction
Zr ~ 金属半径 160 pm，下面的铪是 159 pm，两个几乎分不开。 ~ prop-radius-trend prop-lanthanide-contraction
Nb ~ 构型 4d⁴5s¹，是例外，以光谱实验为准。 ~ meth-electron-configuration
Nb ~ 和下面的钽半径几乎相同，成对共生。 ~ prop-lanthanide-contraction
Mo ~ 构型 4d⁵5s¹，和铬一样半充满。 ~ meth-electron-configuration
Mo ~ MoO_4^{2-} 几乎没有氧化性。同族往下，高氧化态越来越稳定。 ~ prop-d-block-general
Mo ~ 钼酸铵在硝酸里遇 PO_4^{3-} 得黄色沉淀。 ~ prop-anion-tests-precip
Ru ~ VIII 族里只有它和锇能到 +8 价。 ~ thm-periodic-structure
Ru ~ 构型 4d⁷5s¹，是例外。 ~ meth-electron-configuration
Rh ~ 构型 4d⁸5s¹，是例外。 ~ meth-electron-configuration
Pd ~ 构型 4d¹⁰，5s 上一个电子也没有，只有四个电子层，仍排在第五周期。全表只有它这样。 ~ thm-periodic-structure
Pd ~ CO 能从 PdCl_2 溶液里把它还原成黑色的钯。 ~ prop-carbon-silicon
Ag ~ AgCl 溶于氨水；AgBr 要用 Na_2S_2O_3；AgI 要用 KCN。 ~ prop-silver-compounds
Ag ~ Ag^+ 加碱得不到 AgOH，得棕黑色的 Ag_2O。 ~ prop-silver-compounds
Ag ~ 银氨溶液被葡萄糖还原，在玻璃上镀出银镜。 ~ prop-silver-compounds
Ag ~ 铬酸钾作指示剂，砖红色的 Ag_2CrO_4 出来就到终点。 ~ meth-mohr
Cd ~ Cd(OH)_2 不溶于过量强碱，溶于过量氨水，和锌就差在前一条。 ~ prop-zinc-group-compounds
Cd ~ CdS 黄色，不溶于稀酸，溶于浓盐酸。 ~ prop-sulfide-colors
Cd ~ 会占据含锌酶的位置，在肾里蓄积。 ~ prop-heavy-metal-chelation
In ~ 第一电离能 558，高于锶 550。IIA 到 IIIA 的回落到第五周期就没有了。 ~ prop-ionization-trend
Sn ~ Sn^{2+} 是还原剂，把 HgCl_2 先还原成白色的 Hg_2Cl_2，再还原成黑色的汞。 ~ prop-tin-lead-redox prop-zinc-group-compounds
Sn ~ 配 SnCl_2 先用浓盐酸溶解，再放几粒锡。 ~ prop-tin-lead-redox
Sb ~ Sb_2S_3 橙色；SbCl_3 遇水水解出白色的碱式盐。 ~ prop-sulfide-colors law-phosphorus-group
Sb ~ Sb_2O_3 两性，夹在偏酸的 As_2O_3 和碱性的 Bi_2O_3 中间。 ~ law-phosphorus-group
Te ~ 第一电离能 869，高于锑 834。VA 到 VIA 的回落到第五周期也没有了。 ~ prop-ionization-trend
I ~ I_2 遇 S_2O_3^{2-} 褪色，反应定量，碘量法用它。 ~ prop-sulfur-reagents meth-iodometry
I ~ I^- 在卤离子里还原性最强，Fe^{3+}、Cu^{2+} 都能氧化它。 ~ prop-halogen-oxidizing prop-iron-ions
I ~ 缺碘会得甲状腺肿，吃多了也不行。 ~ emp-dose-response
Xe ~ XeF_2 直线形，XeF_4 平面正方形，数电子对就能判断。 ~ meth-vsepr thm-polarity-geometry
Cs ~ 第一电离能 376，最小；电负性也最小，金属性最强。 ~ prop-ionization-trend prop-electronegativity-trend
Cs ~ 熔点 28 °C，放在手心里就化。 ~ prop-s-trends
Cs ~ 焰色蓝。 ~ law-flame-color
Cs ~ CsCl 型晶体里，每个离子周围有 8 个异号离子。 ~ def-ionic-crystal-types
Ba ~ BaSO_4 的 K_{sp} 是 1.08×10⁻¹⁰，也不溶于酸，用来检 SO_4^{2-}、做重量分析。 ~ emp-s-solubility prop-anion-tests-precip
Ba ~ 加 K_2CrO_4 得黄色 BaCrO_4，不溶于醋酸，也不溶于 NaOH。 ~ prop-cation-tests
Ba ~ 焰色黄绿。 ~ law-flame-color
La ~ 构型 5d¹6s²，第 57 个电子没进 4f，是例外。 ~ meth-electron-configuration
La ~ La^{3+} 半径 103.2 pm，镧系收缩从它数起。 ~ prop-lanthanide-contraction
Ce ~ Ce^{4+} 是 4f⁰，强氧化剂，能滴定 Fe^{2+}；镧系的 +4 价离子只有它能在水里站住。 ~ prop-lanthanide-oxidation-states
Ce ~ 构型 4f¹5d¹6s²，是例外。 ~ meth-electron-configuration
Pr ~ 有 +4 价，只见于氧化物、氟化物这样的固体。 ~ prop-lanthanide-oxidation-states
Pr ~ Pr^{3+} 是 4f²，绿色，和 4f¹² 的 Tm^{3+} 颜色相近。 ~ law-lanthanide-ions
Nd ~ Nd^{3+} 是 4f³，淡紫红，钕玻璃就是这个颜色。 ~ law-lanthanide-ions
Pm ~ 镧系里只有它没有稳定同位素。 ~ prop-lanthanide-oxidation-states
Sm ~ 有 +2 价，是还原剂，不如铕的稳定。 ~ prop-lanthanide-oxidation-states
Sm ~ Sm^{3+} 是 4f⁵，淡黄。 ~ law-lanthanide-ions
Eu ~ Eu^{2+} 是半满的 4f⁷，在镧系的 +2 价离子里最稳定，性质像 Sr^{2+}、Ba^{2+}。 ~ prop-lanthanide-oxidation-states
Eu ~ 成金属时只交出两个 6s 电子，金属键弱，半径比左右邻居大一截。 ~ prop-lanthanide-contraction
Gd ~ 构型 4f⁷5d¹6s²，4f 半满，是例外。 ~ meth-electron-configuration
Gd ~ Gd^{3+} 是 4f⁷，只有 +3 价，无色，7 个未成对电子。 ~ prop-lanthanide-oxidation-states law-lanthanide-ions
Tb ~ 有 +4 价，再丢一个电子就成半满的 4f⁷，只见于固体。 ~ prop-lanthanide-oxidation-states
Dy ~ Dy^{3+} 和 Ho^{3+} 的磁矩最大，约 10.6 玻尔磁子。 ~ law-lanthanide-ions
Ho ~ Ho^{3+} 半径 90.1 pm，和 Y^{3+} 的 90.0 pm 一样大。 ~ prop-lanthanide-contraction
Er ~ Er^{3+} 是 4f¹¹，粉红。 ~ law-lanthanide-ions
Tm ~ Tm^{3+} 是 4f¹²，绿色，和 4f² 的 Pr^{3+} 相近。 ~ law-lanthanide-ions
Yb ~ Yb^{2+} 是全满的 4f¹⁴，所以有 +2 价，是还原剂。 ~ prop-lanthanide-oxidation-states
Yb ~ 和铕一样只交出两个电子成金属键，半径偏大。 ~ prop-lanthanide-contraction
Lu ~ Lu^{3+} 半径 86.1 pm，比 La^{3+} 小了 17 pm，这就是镧系收缩的总数。 ~ prop-lanthanide-contraction
Lu ~ 离子交换分离镧系时，它最小，最先流出来。 ~ law-lanthanide-ions
Hf ~ 金属半径 159 pm，和上面的锆 160 pm 几乎一样，镧系收缩把多出来的一层抵掉了。 ~ prop-lanthanide-contraction prop-radius-trend
Ta ~ 和上面的铌半径几乎相同，成对共生。 ~ prop-lanthanide-contraction
W ~ 熔点约 3400 °C，金属里最高，每个原子能拿出的价电子多。 ~ mod-metallic-bond
W ~ WO_4^{2-} 几乎没有氧化性。 ~ prop-d-block-general
Os ~ 能到 +8 价，和钌一样。 ~ thm-periodic-structure
Pt ~ 构型 5d⁹6s¹，是例外。 ~ meth-electron-configuration
Pt ~ 不参加反应又能导电，常作惰性电极。 ~ def-galvanic-cell def-she
Pt ~ [PtCl_4]^{2-} 是平面正方形。 ~ mod-vb-complex
Au ~ 不溶于硝酸，溶于王水：Cl^- 把 Au^{3+} 变成 [AuCl_4]^-，电势降下来，硝酸就够用了。 ~ prop-nitrate-oxidation
Au ~ 第一电离能 890，比铜 745、银 731 都大。铜族越往下越不活泼。 ~ prop-ds-vs-s
Au ~ 构型 5d¹⁰6s¹，5d 全满。 ~ meth-electron-configuration
Hg ~ 汞(I) 总是成对，写作 Hg_2^{2+}。它本身不歧化，Hg^{2+} 被拿走时才歧化。 ~ prop-mercury-oxidation-states
Hg ~ Hg^{2+} 加碱得黄色的 HgO，得不到 Hg(OH)_2。 ~ prop-zinc-group-compounds
Hg ~ HgI_2 橙红，I^- 过量又溶掉，成无色的 [HgI_4]^{2-}，奈斯勒试剂就是它。 ~ prop-zinc-group-compounds
Hg ~ HgS 黑色，连硝酸也不溶，要用王水。 ~ prop-sulfide-colors
Tl ~ 惰性电子对效应：+1 价比 +3 价稳定。 ~ emp-inert-pair
Pb ~ 惰性电子对效应：Pb^{2+} 稳定，PbO_2 是强氧化剂，能从浓盐酸里放出氯气。 ~ emp-inert-pair prop-tin-lead-redox
Pb ~ 醋酸溶液里加 K_2CrO_4，得黄色 PbCrO_4，它溶于 NaOH，BaCrO_4 不溶。 ~ prop-cation-tests
Pb ~ 硝酸铅受热分解成 PbO、NO_2 和 O_2。 ~ prop-nitrate-oxidation
Pb ~ 铅中毒用依地酸钙钠，EDTA 抓铅比抓钙牢得多。 ~ prop-heavy-metal-chelation
Bi ~ NaBiO_3 是强氧化剂，能把 Mn^{2+} 氧化成 MnO_4^-。 ~ emp-inert-pair law-phosphorus-group
Bi ~ BiCl_3 遇水析出白色的 BiOCl，配溶液先加浓盐酸。 ~ law-phosphorus-group
Po ~ 简单立方堆积，空间利用率只有 52.36%，极少见。 ~ form-packing-efficiency
Ra ~ 用 BaSO_4 共沉淀，能把痕量的 Ra^{2+} 带下来。 ~ meth-coprecipitation
Th ~ 半衰期长达几十亿年以上，地壳里还找得到。 ~ prop-lanthanide-oxidation-states
Th ~ 最高氧化态 +4，等于价电子总数。 ~ prop-lanthanide-oxidation-states
Pa ~ 最高氧化态 +5，等于价电子总数。 ~ prop-lanthanide-oxidation-states
U ~ 常见 +6 价，黄色的铀酰离子 UO_2^{2+}。铀以后的元素几乎全靠人工合成。 ~ prop-lanthanide-oxidation-states
Am ~ 锕系从它起以 +3 价为主，和镧系相像。 ~ prop-lanthanide-oxidation-states
`.trim().split('\n').forEach(l => { const [s, t, n] = l.split(' ~ '); (POINT[s] = POINT[s] || []).push([t, n.split(' ')]); });
  // 书里没有单讲的元素，给同一块地方的通性
  const general = e => {
    if (e.z > 88 && e.b === 'f') return [[e.z > 95 ? '锕系，有放射性，靠人工合成。这一段以 +3 价为主。' : '锕系，有放射性。', ['prop-lanthanide-oxidation-states']]];
    if (e.z > 103) return [['人工合成的元素，寿命很短，性质大多来自推算，这里不列数值。', ['thm-periodic-structure']]];
    if (e.b === 'f') return [['镧系，常见 +3 价，和左右邻居性质几乎一样。', ['prop-lanthanide-oxidation-states', 'prop-lanthanide-contraction']]];
    if (e.b === 'd') return [['书里没有单讲它。d 区的通性用得上：氧化态多变，离子有颜色，容易成配合物。', ['prop-d-block-general']]];
    if (e.b === 's') return [['书里没有单讲它，可以照同族往下推。', ['prop-s-trends', 'prop-s-metal-reducing']]];
    return [['书里没有单讲它，可以照同族往下推。', ['thm-periodic-structure', e.g === '0' ? 'prop-dispersion-trend' : 'emp-inert-pair']]];
  };

  /* 溶液写“内核里的物种*浓度”，颜色现算；书里有、内核没有的写“式子=名称=r,g,b”。| 后面是沉淀 */
  const COLOR = {
    Cl: 'Cl2*.09|AgCl', Br: 'Br2*.05|AgBr', I: 'I3*.004 StI*.0004|AgI PbI2 HgI2', S: '|ZnS CdS CuS MnS', Ti: 'Ti^{3+}=紫红色=150,60,140 TiO^{2+} 加 H_2O_2=橙黄色=240,150,40|',
    Cr: 'Cr3*.08 CrOH4*.05 CrO4*.02 Cr2O7*.02 CrO5*.004|CrOH3 BaCrO4', Mn: 'Mn^{2+}=浅粉红色=250,232,234 MnO4*.0006 MnO42*.002|MnOH2 MnS', Fe: 'Fe2*.5 FeOH*.03 FeSCN2*.0006 FePhen*.0004|FeOH2 FeOH3 PB', Co: 'Co2*.15 CoN6*.05 CoCl4*.004|CoOH2 CoOH3', Ni: 'Ni*.3 NiN6*.12|NiOH2 NiOH3 NiDmg',
    Cu: 'Cu*.1 CuN4*.02 CuCl4*.05|CuOH2 CuO Cu2O CuI', Ag: '|AgCl AgBr AgI Ag2CrO4 Ag2O', Zn: '|ZnOH2 ZnS', Cd: '|CdOH2 CdS', Hg: '|HgO HgI2 HgS Hg2Cl2', Pb: '|PbCrO4 PbI2 PbS PbCl2', Bi: 'BiI4*.004|BiOCl Bi2S3', Sn: '|SnS SnS2 SnOH2', Ba: '|BaSO4 BaCrO4', Ca: '|CaCO3 CaOx', Mg: '|MgOH2 MgL', Al: '|AlOH3', K: '|KCoN', P: '|Ag3PO4', Ce: 'Ce4*.05|',
    Pr: 'Pr^{3+}=绿色=176,216,150|', Nd: 'Nd^{3+}=淡紫红色=222,190,226|', Sm: 'Sm^{3+}=淡黄色=248,240,190|', Dy: 'Dy^{3+}=淡黄色=248,242,200|', Er: 'Er^{3+}=粉红色=248,196,206|', Tm: 'Tm^{3+}=绿色=200,226,184|', U: 'UO_2^{2+}=黄色=236,216,70|', As: 'As_2S_3=黄色=240,206,50=s|', Sb: 'Sb_2S_3=橙色=226,108,30=s|'
  };
  const PALE = { H: '', Li: 'Li^+', Na: 'Na^+', K: 'K^+', Rb: 'Rb^+', Cs: 'Cs^+', Be: 'Be^{2+}', Mg: 'Mg^{2+}', Ca: 'Ca^{2+}', Sr: 'Sr^{2+}', Ba: 'Ba^{2+}', Al: 'Al^{3+}', Zn: 'Zn^{2+}', Cd: 'Cd^{2+}', Hg: 'Hg^{2+} 和 Hg_2^{2+}', Ag: 'Ag^+', Pb: 'Pb^{2+}', Sn: 'Sn^{2+}', Bi: 'Bi^{3+}', Sc: 'Sc^{3+}', La: 'La^{3+}', Gd: 'Gd^{3+}', Lu: 'Lu^{3+}', F: 'F^-', Cl: 'Cl^-', Br: 'Br^-', I: 'I^-', S: 'S^{2-}、SO_4^{2-}', P: 'PO_4^{3-}', N: 'NO_3^-、NH_4^+', C: 'CO_3^{2-}' };
  const FLAME = { Li: ['红', [222, 44, 40], '670.8 nm'], Na: ['黄', [250, 190, 30], '589.0 nm'], K: ['浅紫', [190, 150, 226]], Rb: ['紫红', [176, 50, 120]], Cs: ['蓝', [80, 110, 226]], Ca: ['砖红', [214, 84, 46]], Sr: ['洋红', [220, 30, 84]], Ba: ['黄绿', [170, 206, 60]] };
  const MODEL = { H: ['1s', '1s 轨道'], Be: ['becl2', 'BeCl_2 直线形'], B: ['bf3', 'BF_3 平面三角形'], C: ['ch4', 'CH_4 正四面体'], N: ['nh3', 'NH_3 三角锥'], O: ['h2o', 'H_2O，V 形'], Na: ['nacl', 'NaCl 晶胞'], Mg: ['hcp', '六方最密堆积'], P: ['pcl5', 'PCl_5 三角双锥'], S: ['sf6', 'SF_6 正八面体'], Cl: ['clf3', 'ClF_3，T 形'], Ca: ['caf2', 'CaF_2 晶胞'], Fe: ['bcc', '体心立方堆积'], Cu: ['fcc', '面心立方堆积'], Zn: ['zns', 'ZnS 晶胞'], Br: ['brf5', 'BrF_5 四方锥'], I: ['i3', 'I_3^- 直线形'], Xe: ['xef4', 'XeF_4 平面正方形'], Cs: ['cscl', 'CsCl 晶胞'], Po: ['sc', '简单立方堆积'] };

  /* 周期表上的例外：ring 是红笔圈的几处，say 一两句话，n 是相关的站 */
  const PROP = {
    ie: { t: '第一电离能', u: 'kJ·mol⁻¹', sym: 'I_1', f: v => v, say: '墨面越高，第一个电子越难拿走。从左到右总的往上走，到稀有气体最高，换行就跌回谷底。第二、三周期中间各有两处回落。', x: [
      { t: '氮和氧', ring: [[7, 8], [15, 16]], say: '氧 1314，比前面的氮 1402 低。氮的三个 2p 电子各占一个轨道，氧的第四个只能和别人挤，排斥大，容易丢。磷和硫同理。', n: ['prop-ionization-trend', 'emp-hund'] },
      { t: '铍和硼', ring: [[4], [5], [12], [13]], say: '硼 801，比前面的铍 900 低。铍丢的是 2s 电子，硼丢的是 2p 电子，2p 能量高，还被 2s² 挡着。镁和铝同理。', n: ['prop-ionization-trend', 'prop-penetration'] },
      { t: '铝和镓', ring: [[13, 31]], say: '往下一格本该变小，镓 579 却和铝 578 几乎相等。中间多了十个 3d 元素，3d 电子挡不严，镓的最外层被拉得更紧。', n: ['prop-ionization-trend', 'emp-slater'] },
      { t: '金和汞', ring: [[79, 80]], say: '同族往下本该变小，金 890 却比铜 745、银 731 都大，汞 1007 也高过镉 868。它们前面多填了一层 4f，屏蔽差，6s 电子被拉得很紧。', n: ['prop-ds-vs-s', 'prop-lanthanide-contraction'] },
      { t: '第五周期不回落', ring: [[38], [49], [51, 52]], say: '铟 558 高过锶 550，碲 869 高过锑 834，前两处反常到这里都没有了。轨道变大，成对电子的排斥变弱。', n: ['prop-ionization-trend'] }] },
    en: { t: '电负性', u: '', sym: 'χ', f: v => v.toFixed(2), say: '墨面越高，成键时越能把电子拉过来。右上角最高，左下角最低。', x: [
      { t: '最高和最低', ring: [[9], [55]], say: '氟 3.98 最高，铯 0.79 最低，一个在右上，一个在左下。非金属一般在 2.0 以上，硅 1.90 就在线下。', n: ['def-electronegativity', 'prop-electronegativity-trend'] },
      { t: '镓和锗', ring: [[31, 32]], say: '镓 1.81 高过铝 1.61，锗 2.01 高过硅 1.90。它们排在十个 3d 元素后面，有效核电荷偏大。', n: ['prop-electronegativity-trend'] },
      { t: '空着的几格', ring: [[2, 18]], say: '氦、氖、氩没有公认的鲍林电负性，所以空着。鲍林的数要从键能推，没有键就没有数。', n: ['def-electronegativity'] }] },
    cov: { t: '原子半径', u: 'pm', sym: 'r', f: v => v, say: '这里用共价半径。从左到右变小，每开一个新电子层就跳上去一截。', x: [
      { t: '镧系收缩', ring: [[57, 71], [40, 72]], say: '从镧到镥，电子填在里面的 4f 上，外层被一点点拉近，207 缩到 187 pm。结果铪和上面的锆一样大，都是 175。', n: ['prop-lanthanide-contraction', 'prop-radius-trend'] },
      { t: '过渡元素', ring: [[21, 30]], say: '新电子填在里一层的 3d，挡掉了大半核电荷，所以缩得慢；镍 124 到铜 132，d 层填满时还回升了一点。', n: ['prop-radius-trend', 'emp-slater'] },
      { t: '钠到氯', ring: [[11, 12], [13, 17]], say: '同一层里每多一个电子，有效核电荷就多 0.65，钠 166 一路缩到氯 102。', n: ['prop-radius-trend', 'emp-slater'] }] },
    ox: { t: '氧化态', u: '', sym: '', f: v => sg(v), say: '字是最常见的氧化态，墨面的高低是最高氧化态。', x: [
      { t: '钪到锰', ring: [[21, 25]], say: '最高氧化态从 +3 升到 +7，正好是族数，3d 和 4s 电子全拿出来了。锰以后 3d 电子被拉得太紧，最高氧化态降下来。', n: ['prop-d-block-general', 'thm-periodic-structure'] },
      { t: '铊、铅、铋', ring: [[81, 83]], say: '最常见的比族数小 2。6s² 那一对电子不肯出来，叫惰性电子对效应，所以 PbO_2 和 NaBiO_3 都是强氧化剂。', n: ['emp-inert-pair', 'prop-tin-lead-redox'] },
      { t: '氧和氟', ring: [[8, 9]], say: '吸引电子的能力太强，氧到不了 +6，氟没有正氧化态。', n: ['thm-periodic-structure'] },
      { t: '钌和锇', ring: [[44], [76]], say: 'VIII 族里只有这两个能到 +8 价。', n: ['thm-periodic-structure'] },
      { t: '铈、铕、镱', ring: [[58], [63], [70]], say: '镧系都是 +3 价，铈还能到 +4（4f⁰），铕和镱还能停在 +2（4f⁷、4f¹⁴）。', n: ['prop-lanthanide-oxidation-states'] }] },
    b: { t: '分区', u: '', sym: '', f: v => v + ' 区', say: '看最后一个电子填进哪种亚层。镧系、锕系排在下面两行。', x: [
      { t: '铬和铜', ring: [[24], [29]], say: '铬是 3d⁵4s¹，铜是 3d¹⁰4s¹，4s 上让出一个，3d 正好半满、全满。', n: ['meth-electron-configuration', 'emp-hund'] },
      { t: '钯', ring: [[46]], say: '4d¹⁰，5s 上没有电子，只有四个电子层，仍排在第五周期。全表只有它这样。', n: ['thm-periodic-structure'] },
      { t: '氦', ring: [[2]], say: '构型是 1s²，按性质和稀有气体放在一起，归 p 区。', n: ['thm-periodic-structure'] },
      { t: 'ds 区', ring: [[29, 80]], say: 'IB、IIB 两族的 d 亚层已经满了，单列一区。性质也和 d 区不同，锌、镉只有 +2 价。', n: ['thm-periodic-structure', 'prop-ds-vs-s'] },
      { t: '镧、铈、钆', ring: [[57, 58], [64]], say: '4f 和 5d 能量太近，这三个都有一个电子留在 5d 上。', n: ['meth-electron-configuration'] }] },
    st: { t: '状态', u: '', sym: '', f: v => ({ s: '固体', l: '液体', g: '气体' })[v] || '没有数据', say: '满格是固体，半格带波纹是液体，几个点是气体。空着的没有数据。拖上面的温度看谁先化。', x: [
      { t: '卤素', ring: [[9, 53]], say: '25 °C 时氟、氯是气体，溴是液体，碘是固体。结构相似，越往下越重，色散力越强。', n: ['prop-dispersion-trend'] },
      { t: '溴和汞', ring: [[35], [80]], say: '25 °C 时单质是液体的只有这两个。汞到 −39 °C 才凝固。', n: ['prop-dispersion-trend', 'mod-metallic-bond'] },
      { t: '铯和镓', ring: [[55], [31]], say: '铯 28 °C 熔化，镓 30 °C，放在手心里就化。', n: ['prop-s-trends'] },
      { t: '钨', ring: [[74]], say: '约 3400 °C 才熔化，金属里最高。', n: ['mod-metallic-bond'] }] }
  };
  const CURVE = { ie: ['第一电离能', 'kJ·mol⁻¹', 11, 500, [0, 2900]], en: ['电负性', '', .06, 1, [.4, 4.4]], cov: ['共价半径', 'pm', 5, 50, [0, 290]], met: ['金属半径', 'pm', 5, 50, [60, 290]], mp: ['熔点', '°C', 160, 1000, [-800, 4200]] };
  const sg = v => v == null ? '' : v > 0 ? '+' + v : v < 0 ? '−' + -v : '0', dash = v => String(v).replace(/^-/, '−'), CN = '零一二三四五六七';
  const T = s => App.f(s.replace(/\{E\}/g, App.set.phi ? 'φ' : 'E'));

  /* ---------- 记住的东西 ----------
     hx-el：seen 打开过元素页没有，p 上色的性质，z 选中的元素，big 放大没有，T 温度，c 曲线画什么，done 已经猜过的元素 */
  const S = {}, load = () => { const s = LS.get('hx-el', {}) || {}; Object.assign(S, { p: PROP[s.p] ? s.p : 'ie', z: E[s.z - 1] ? s.z : 7, big: s.big ? 1 : 0, T: typeof s.T === 'number' && s.T >= -273 && s.T <= 6000 ? s.T : 25, c: CURVE[s.c] ? s.c : 'ie', done: s.done && typeof s.done === 'object' ? s.done : {}, seen: s.seen ? 1 : 0 }); }; load();
  let st = 0; const flush = () => { if (st) { clearTimeout(st); st = 0; LS.set('hx-el', S); } }, save = () => { clearTimeout(st); st = setTimeout(flush, 200); };
  let box, tv, pv, xi = 0, view = null, tabY = 0, sliding = 0, anim = 0;
  const { path, area, css, clamp } = Glass, TAU = Math.PI * 2;
  const fam = () => getComputedStyle(document.documentElement).getPropertyValue('--kai');
  // 画布最多两倍半密度：放大的大表有一百万个格点，再密旧手机吃不消
  const fit = (cv, w, h, top = 3) => { const d = Math.min(Ink.dark ? 2 : top, window.devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } cv.style.width = w + 'px'; cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return g; };

  // 旧手机的字库里没有后来造的字，会显示成方框：先画一下看看，缺字就用拆开的写法
  const seenGlyph = {}; let tofu;
  const glyph = c => { if (c in seenGlyph) return seenGlyph[c]; const cv = document.createElement('canvas'); cv.width = cv.height = 24; const g = cv.getContext('2d', { willReadFrequently: true }), dr = s => { g.clearRect(0, 0, 24, 24); g.font = '20px ' + fam(); g.textBaseline = 'top'; g.fillText(s, 1, 1); return g.getImageData(0, 0, 24, 24).data.join(); }; tofu = tofu || [dr('\u{10FFFE}'), dr('\u{3FFFD}'), dr('')]; return seenGlyph[c] = !tofu.includes(dr(c)); };
  const nameOf = e => e.parts && !glyph(e.n) ? '〔' + e.parts + '〕' : e.n;

  /* ---------- 大表 ---------- */
  let geo = null, H0 = null; const grids = [];
  const LVL = { ie: e => e.ie == null ? 0 : (e.ie - 300) / 2090, en: e => e.en == null ? 0 : (e.en - .45) / 3.65, cov: e => e.cov == null ? 0 : (e.cov - 5) / 262, ox: e => e.max == null ? 0 : Math.max(0, e.max) / 8.4 };
  const val = (e, p = S.p) => p === 'ox' ? e.main : p === 'st' ? M.state(e, S.T) : e[p];
  function layout() {
    const W = tv.clientWidth, wide = W >= 700, big = S.big && !wide, pad = wide ? parseFloat(getComputedStyle(box).getPropertyValue('--pad')) || 28 : 5;
    const cw = big ? 52 : Math.min(68, (W - pad * 2) / 18), ch = big ? 56 : wide ? Math.min(56, cw * 1.12) : clamp(cw * 2.25, 40, 50), gap = wide ? 14 : 8, y0 = 5;
    geo = { cw, ch, gap, x0: pad, y0, big, W: big ? cw * 18 + pad * 2 : W, H: y0 * 2 + ch * 9 + gap, k: cw > 45 ? 2 : cw > 32 ? 1 : 0 };
    if (!big && cw * 18 + pad * 2 < W) geo.x0 = (W - cw * 18) / 2;
    tv.classList.toggle('is-big', !!big); return geo;
  }
  const yOf = r => geo.y0 + (r - 1) * geo.ch + (r > 7 ? geo.gap : 0), xOf = c => geo.x0 + (c - 1) * geo.cw;
  const SLOT = [[6, 3, '镧系', 57], [7, 3, '锕系', 89]];
  // 格线：相同的一段连成一笔，画一次存着
  function grid() {
    const key = [geo.W, geo.cw, geo.ch, Ink.dark, window.devicePixelRatio].join(); const slot = geo.big ? 1 : 0, old = grids[slot]; if (old && old.key === key) return old.cv;   // 全表和放大各存一张
    const gridCv = old ? old.cv : document.createElement('canvas'); grids[slot] = { key, cv: gridCv }; const g = fit(gridCv, geo.W, geo.H, geo.big ? 2 : 3), on = new Set(); E.forEach(e => on.add(e.at.join())); SLOT.forEach(s => on.add(s[0] + ',' + s[1]));
    const has = (r, c) => on.has(r + ',' + c), runs = [];
    for (let r = 1; r <= 10; r++) { let a = 0; for (let c = 1; c <= 19; c++) { const q = c < 19 && (has(r, c) || (r !== 8 && has(r - 1, c))); if (q && !a) a = c; if (!q && a) { runs.push([xOf(a), r === 8 ? yOf(8) : yOf(r), xOf(c), r === 8 ? yOf(8) : yOf(r)]); a = 0; } } }
    { const y = yOf(7) + geo.ch; runs.push([xOf(1), y, xOf(19), y]); }                                             // 第七行的下沿
    for (const [r0, r1] of [[1, 7], [8, 9]]) for (let c = 1; c <= 19; c++) { let a = 0; for (let r = r0; r <= r1 + 1; r++) { const q = r <= r1 && (has(r, c) || has(r, c - 1)); if (q && !a) a = r; if (!q && a) { runs.push([xOf(c), yOf(a), xOf(c), yOf(r - 1) + geo.ch]); a = 0; } } }
    Ink.line(g, geo.W, geo.H, g => runs.forEach((q, i) => Ink.pen(g, path().M(q[0], q[1]).L(q[2], q[3]), { w: Ink.dark ? .9 : 1.1, tip: [1, 1], wob: .16, seed: i + 3 }))); return gridCv;
  }
  function paint(t = 1) {
    if (!geo) return; const { cw, ch, k } = geo, cv = $('.la', tv), g = fit(cv, geo.W, geo.H, geo.big ? 2 : 3), C = Ink.C, F = fam(), lv = LVL[S.p], tone = Ink.dark ? .24 : .15, now = [];
    const rows = [[], []]; g.lineWidth = 1;
    E.forEach((e, i) => {
      const x = xOf(e.at[1]), y = yOf(e.at[0]); let h = 0;
      if (lv) { const a = clamp(lv(e)); h = H0 ? H0[i] + (a - H0[i]) * t : a * t; now[i] = h; h *= ch - (k ? 3 : 20); if (h > .6) { g.fillStyle = css(C.ink, tone); g.fillRect(x, y + ch - h, cw, h); g.fillStyle = css(C.ink, k ? .5 : 1); g.fillRect(x, y + ch - h - .8, cw, k ? 1.2 : 1.7); } }
      else if (S.p === 'b') hatch(g, x, y, cw, ch, e.b);
      else {
        const q = M.state(e, S.T);
        if (q === 's') { g.fillStyle = css(C.ink, tone); g.fillRect(x, y, cw, ch); }
        else if (q === 'l') { const y0 = y + ch * .56; g.beginPath(); g.moveTo(x, y0); for (let j = 0; j <= 12; j++) g.lineTo(x + cw * j / 12, y0 + Math.sin(j / 12 * TAU * 2) * 1.5); g.lineTo(x + cw, y + ch); g.lineTo(x, y + ch); g.closePath(); g.fillStyle = css(C.ink, tone * 2.6); g.fill(); g.beginPath(); for (let j = 0; j <= 12; j++) g[j ? 'lineTo' : 'moveTo'](x + cw * j / 12, y0 + Math.sin(j / 12 * TAU * 2) * 1.5); g.strokeStyle = css(C.ink); g.lineWidth = 1.5; g.stroke(); }
        else if (q === 'g') { g.fillStyle = css(C.ink); [[.2, .9], [.5, .8], [.8, .9], [.32, .68], [.68, .66]].forEach(([a, b]) => { g.beginPath(); g.arc(x + cw * a, y + ch * b, 1.15, 0, TAU); g.fill(); }); }
      }
    });
    if (lv) H0last = now;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grid(), 0, 0); g.restore();
    g.fillStyle = css(C.ink); g.textBaseline = 'alphabetic'; const s1 = k === 2 ? 21 : k ? 17 : geo.cw < 20 ? 13 : 13.5;
    E.forEach(e => {
      const x = xOf(e.at[1]), y = yOf(e.at[0]); let v = '';
      if (S.p === 'ox') v = sg(e.main); else if (k === 2 && lv) { const w = val(e); v = w == null ? '' : PROP[S.p].f(w); } else if (k === 2 && S.p === 'b') v = nameOf(e); else if (k === 2) v = nameOf(e);
      g.fillStyle = css(C.ink);
      if (k) { if (lv) { g.strokeStyle = css(C.paper, .92); g.lineWidth = 3.4; g.lineJoin = 'round'; } g.textAlign = 'left'; g.font = `400 13px ${F}`; g.fillText(e.z, x + 4, y + 14); g.textAlign = 'center'; g.font = `700 ${s1}px ${F}`; { const X = x + cw / 2 + (k === 2 ? 5 : 3), Y = y + (k === 2 ? 32 : 30); if (lv) g.strokeText(e.s, X, Y); g.fillText(e.s, X, Y); } if (v !== '' && (k === 2 || S.p === 'ox')) { g.font = `400 13px ${F}`; if (lv) g.strokeText(v, x + cw / 2, y + ch - (k === 2 ? 7 : 3)); g.fillText(v, x + cw / 2, y + ch - (k === 2 ? 7 : 3)); } }
      else { g.textAlign = 'center'; g.font = `700 ${s1}px ${F}`; g.fillText(e.s, x + cw / 2, y + 15); if (v) { g.font = `400 13px ${F}`; if (lv) { g.strokeStyle = css(C.paper, .95); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(v, x + cw / 2, y + 31); } g.fillText(v, x + cw / 2, y + 31); } }
    });
    g.fillStyle = css(C.ink2); g.textAlign = 'center'; g.font = `400 13px ${F}`; SLOT.forEach(([r, c, t]) => { const x = xOf(c) + cw / 2, y = yOf(r); if (cw > 30) g.fillText(t, x, y + ch / 2 + 5); else { g.fillText(t[0], x, y + ch / 2 - 3); g.fillText(t[1], x, y + ch / 2 + 12); } });
    if (S.p === 'b') { g.fillStyle = css(C.ink); g.font = `700 ${k ? 17 : 15}px ${F}`; g.textAlign = 'left'; const lab = (t, c, r) => g.fillText(t, xOf(c) + 3, yOf(r) - 6); lab('s 区', 2, 2); lab('d 区', 3, 4); lab('ds 区', 11, 4); lab('p 区', 13, 2); g.textAlign = 'right'; g.fillText('f 区', xOf(3) - 6, yOf(9) + 5); }
  }
  let H0last = null;
  function hatch(g, x, y, w, h, b) {
    if (b === 'p') return; g.save(); g.beginPath(); g.rect(x, y + h * .46, w, h * .54); g.clip(); g.strokeStyle = css(Ink.C.ink, Ink.dark ? .6 : .55); g.lineWidth = .9; g.beginPath();
    const s = b === 's' ? 4 : b === 'f' ? 5.5 : 5;
    if (b === 's' || b === 'ds') for (let i = -h; i < w + h; i += s) { const a = Math.ceil((x + i) / s) * s; g.moveTo(a, y + h); g.lineTo(a + h, y); }
    if (b === 'd' || b === 'ds') for (let j = Math.ceil(y / s) * s; j < y + h; j += s) { g.moveTo(x, j); g.lineTo(x + w, j); }
    if (b === 'f') for (let j = Math.ceil(y / s) * s; j < y + h; j += s) for (let i = Math.ceil(x / s) * s; i < x + w; i += s) { g.moveTo(i, j); g.lineTo(i + 1.6, j); }
    g.stroke(); g.restore();
  }
  // 选中的格子和红笔圈
  function mark() {
    if (!geo) return; const g = fit($('.lb', tv), geo.W, geo.H, geo.big ? 2 : 3), { cw, ch } = geo, e = E[S.z - 1], x = xOf(e.at[1]), y = yOf(e.at[0]), ex = PROP[S.p].x[xi];
    if (ex) Ink.line(g, geo.W, geo.H, g => {
      g.fillStyle = css(Ink.C.red);
      ex.ring.forEach((r, i) => { let a = 99, b = 99, c = 0, d = 0; r.forEach(z => { const [q, p] = E[z - 1].at; a = Math.min(a, p); c = Math.max(c, p); b = Math.min(b, q); d = Math.max(d, q); }); const x0 = xOf(a) - 3, x1 = xOf(c + 1) + 3, y0 = yOf(b) - 3, y1 = yOf(d) + ch + 3, X = (x0 + x1) / 2, Y = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2, p = path(); const f = v => Math.sign(v) * Math.pow(Math.abs(v), .42), n = Math.max(40, Math.round((rx + ry) / 3)); for (let j = 0; j <= n; j++) { const t = -2.1 + j / n * (TAU + .28), s = 1 + j / n * .02; p[j ? 'L' : 'M'](X + rx * f(Math.cos(t)) * s, Y + ry * f(Math.sin(t)) * s); } Ink.pen(g, p, { w: 2.1, press: [.7, 1.1, 1, 1.2, .7], tip: [5, 9], wob: .7, seed: 31 + i }); });
    });
    Ink.line(g, geo.W, geo.H, g => Ink.pen(g, path().M(x, y).L(x + cw, y).L(x + cw, y + ch).L(x, y + ch).L(x, y), { w: 3.2, tip: [0, 0], wob: .15, seed: 2 }));
  }
  function card() {
    const e = E[S.z - 1], P = PROP[S.p], c = $('.card', tv), v = val(e), w = geo.cw * 10, big = geo.k === 2; c.href = '#el-' + e.s;
    c.style.cssText = `left:${geo.x0 + geo.cw * 2 + 5}px;top:${geo.y0}px;width:${geo.big ? 240 : w - 10}px;height:${geo.ch * 3 - (S.p === 'b' ? 24 : 5)}px`; c.classList.toggle('lg', big);
    const none = S.p === 'en' ? '没有公认的数' : S.p === 'ox' ? (e.z > 103 ? '没有数据' : '—') : '没有可靠的数', u = P.u, t = v == null ? none : S.p === 'ox' ? `<q>最常见 ${sg(v)}</q>` + (e.max > 0 && e.max !== v ? ` <q>最高 ${sg(e.max)}</q>` : '') : S.p === 'b' ? T(M.valence(e.z)) : S.p === 'st' ? P.f(v) : `<b>${P.f(v)}</b>${u ? ' ' + u : ''}`;
    c.innerHTML = `<span class="sy">${e.s}</span><span class="tx"><i>${e.z} 号　${esc(nameOf(e))}</i><em>${S.p === 'st' && !v ? '样品太少，测不出' : t}</em></span><u>看这个元素</u>`; c.setAttribute('aria-label', `${e.z} 号元素${e.n}，${P.t}，打开这一页`); ride();
  }
  // 放大以后表能横拖，中间那块大字跟着走，免得被拖出屏外
  const ride = () => { const a = geo.x0 + geo.cw * 2 + 5; if (geo.big) $('.card', tv).style.left = clamp($('.pan', tv).scrollLeft + 10, a, a + geo.cw * 10 - 250) + 'px'; };
  const hit = (x, y) => { for (const [r, c, , z] of SLOT) if (x >= xOf(c) && x < xOf(c + 1) && y >= yOf(r) && y < yOf(r) + geo.ch) return z; let best = null, bd = 1e9; for (const e of E) { const dx = Math.max(0, Math.abs(x - xOf(e.at[1]) - geo.cw / 2) - geo.cw / 2), dy = Math.max(0, Math.abs(y - yOf(e.at[0]) - geo.ch / 2) - geo.ch / 2), d = dx * dx + dy * dy; if (d < bd) { bd = d; best = e.z; } } return bd < 200 ? best : null; };
  function pick(z, from) { if (!z || z === S.z) return; S.z = z; save(); mark(); card(); if (from !== 'curve') follow(); curve(); }

  function setProp(p, quiet) {
    const was = LVL[S.p] ? H0last : null; S.p = p; xi = 0; save(); $$('.props button', tv).forEach(b => b.setAttribute('aria-selected', b.dataset.p === p)); words(); mark(); card();
    if (CURVE[p] && S.c !== p) { S.c = p; follow(); curveWords(); setTimeout(curve, 300); }                 // 曲线在下面，等墨面升完再画
    H0 = LVL[p] ? was : null; cancelAnimationFrame(anim); if (quiet || Ink.still.matches || !LVL[p]) { H0 = null; return paint(1); }
    const t0 = performance.now(); (function f() { const t = clamp((performance.now() - t0) / 260); paint(1 - Math.pow(1 - t, 3)); if (t < 1) anim = requestAnimationFrame(f); else H0 = null; })();
  }
  function words() {
    const P = PROP[S.p]; $('.say', tv).textContent = P.say; $('.temp', tv).hidden = S.p !== 'st'; if (S.p === 'st') temp();
    $('.exs', tv).innerHTML = P.x.map((x, i) => `<button type="button" role="tab" data-x="${i}" aria-selected="${i === xi}">${x.t}</button>`).join(''); exWords();
  }
  const exWords = () => { const x = PROP[S.p].x[xi]; $('.exw', tv).innerHTML = `<p>${T(x.say)}</p><p>${App.chips(x.n)}</p>`; };
  // 温度滑杆不是匀的：低温那头拉得开，一半的元素在 1000 °C 以下就化了
  const u2T = u => Math.round(-273 + 6273 * Math.pow(u / 1000, 2.2)), T2u = t => Math.round(Math.pow((t + 273) / 6273, 1 / 2.2) * 1000);
  function temp() { const c = { s: 0, l: 0, g: 0 }; E.forEach(e => { const q = M.state(e, S.T); if (q) c[q]++; }); $('.temp b', tv).textContent = dash(S.T) + ' °C'; $('.temp output', tv).textContent = `固体 ${c.s}，液体 ${c.l}，气体 ${c.g}`; const r = $('.temp input', tv); if (document.activeElement !== r) r.value = T2u(S.T); $('.temp button', tv).disabled = S.T === 25; }

  function tableEvents() {
    const el = $('.tab', tv); let down = null, lock = 0, tm = 0, before = 0, moved = 0;
    const at = ev => { const r = el.getBoundingClientRect(); return hit(ev.clientX - r.left, ev.clientY - r.top); };
    el.addEventListener('pointerdown', ev => { if (ev.target.closest('.card') || ev.button) return; before = S.z; down = { x: ev.clientX, y: ev.clientY, z: at(ev) }; moved = 0; lock = 0; if (!geo.big && ev.pointerType !== 'mouse') { pick(down.z); tm = setTimeout(() => { if (down) lock = 1; }, 170); } });
    el.addEventListener('pointermove', ev => {
      if (ev.pointerType === 'mouse' && !down) { if (!geo.big && !ev.target.closest('.card')) { const z = at(ev), c = E[S.z - 1].at; if (z && z !== S.z) pick(z); } return; }
      if (!down) return; const dx = Math.abs(ev.clientX - down.x), dy = Math.abs(ev.clientY - down.y); if (dx > 7 || dy > 7) moved = 1; if (geo.big) return; if (dx > 8 && dx > dy) lock = 1; if (lock || ev.pointerType === 'mouse') pick(at(ev));
    });
    el.addEventListener('touchmove', ev => { if (lock && ev.cancelable) ev.preventDefault(); }, { passive: false });
    const end = ok => ev => { if (!down) return; clearTimeout(tm); const d = down; down = null; lock = 0; if (!ok) { if (!geo.big) { S.z = before; mark(); card(); curve(); } return; } if (moved || !d.z) return; if (d.z === before || (ev.pointerType === 'mouse' && d.z === S.z && !geo.big)) return App.go('el-' + E[d.z - 1].s); if (geo.big || ev.pointerType === 'mouse') pick(d.z); };
    el.addEventListener('pointerup', end(true)); el.addEventListener('pointercancel', end(false));
    el.addEventListener('contextmenu', ev => { if (lock) ev.preventDefault(); });
    el.addEventListener('keydown', ev => { const e = E[S.z - 1], [r, c] = e.at, K = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key]; if (ev.key === 'Enter' && ev.target === el) return App.go('el-' + e.s); if (!K) return; ev.preventDefault(); let a = r, b = c; for (let i = 0; i < 18; i++) { a += K[0]; b += K[1]; const q = E.find(x => x.at[0] === a && x.at[1] === b); if (q) return pick(q.z); } if (K[1] && E[S.z - 1 + K[1]]) pick(S.z + K[1]); });
  }

  /* ---------- 性质曲线 ---------- */
  let v0 = 0, cg = null;
  const series = k => { const out = []; let seg = []; E.forEach(e => { if (e[k] == null) { if (seg.length) out.push(seg); seg = []; } else seg.push([e.z, e[k]]); }); if (seg.length) out.push(seg); return out; }, SER = {}, PK = {};
  const ser = k => SER[k] = SER[k] || series(k), pks = k => PK[k] || (PK[k] = M.peaks(E.filter(e => e[k] != null).map(e => [e.z, e[k]]), CURVE[k][2]));
  function cgeo() { const W = $('.crv', tv).clientWidth, H = W > 700 ? 300 : 236, w = W - 46 - 14, span = clamp(w / 9, 22, 118); cg = { W, H, x: 46, y: 24, w, h: H - 24 - 30, span, all: span >= 117.5 }; v0 = clamp(v0, 0, 119 - span); }
  function follow() { if (!cg) return; if (S.z < v0 + 2 || S.z > v0 + cg.span - 2) v0 = clamp(S.z - cg.span / 2, 0, 119 - cg.span); }
  function curve(live) {
    if (!tv || tv.hidden || !cg) return; const k = S.c, [name, u, , ys, yr] = CURVE[k], { W, H, x, y, w, h, span } = cg, g = fit($('.cv', tv), W, H), C = Ink.C, F = fam();
    const ax = Ink.axes(g, { x, y, w, h, xr: [v0, v0 + span], yr, ys, grid: 1, fmty: dash, yl: name + (u ? ' / ' + u : '') }), X = ax.x, Y = ax.y;
    g.save(); g.beginPath(); g.rect(x, 0, w + 6, H); g.clip(); g.font = `400 13px ${F}`; g.textAlign = 'center'; g.textBaseline = 'top';
    for (let p = 1; p <= 7; p++) { const a = [1, 3, 11, 19, 37, 55, 87, 119][p - 1], b = [1, 3, 11, 19, 37, 55, 87, 119][p], l = Math.max(X(a - .5), x), r = Math.min(X(b - .5), x + w); if (a > 1 && X(a - .5) > x) { g.fillStyle = css(C.ink2, .55); for (let q = y; q < y + h; q += 7) g.fillRect(X(a - .5) - .5, q, 1, 3.4); } if (r - l > 58) { g.fillStyle = css(C.ink2); g.fillText('第' + CN[p] + '周期', (l + r) / 2, y + h + 8); } else if (r - l > 15) { g.fillStyle = css(C.ink2); g.fillText(CN[p], (l + r) / 2, y + h + 8); } }
    const vis = s => { const o = s.filter((q, i) => { const n = s[i + 1], m = s[i - 1]; return (n ? n[0] : q[0]) >= v0 - 1 && (m ? m[0] : q[0]) <= v0 + span + 1; }); return o.map(q => [X(q[0]), Y(q[1])]); };
    for (const s of ser(k)) { const p = vis(s); if (p.length > 1) Ink.curve(g, p, { w: 2, live }); g.fillStyle = css(C.ink); for (const [a, b] of p) { g.beginPath(); g.arc(a, b, 1.9, 0, TAU); g.fill(); } }
    const q = pks(k), used = []; g.font = `700 14px ${F}`;
    const put = (z, up) => { const a = X(z), b = Y(E[z - 1][k]) + (up ? -9 : 9), m = g.measureText(E[z - 1].s).width / 2 + 2, bx = [a - m, up ? b - 13 : b, a + m, up ? b : b + 14]; if (a < x || a > x + w || used.some(c => c[0] < bx[2] && c[2] > bx[0] && c[1] < bx[3] && c[3] > bx[1])) return; used.push(bx); g.textBaseline = up ? 'alphabetic' : 'top'; g.fillStyle = css(C.ink); g.fillText(E[z - 1].s, a, up ? b : b + 1); };
    const se = E[S.z - 1], sv = se[k]; if (sv != null) { const a = X(se.z), b = Y(sv); used.push([a - 7, b - 7, a + 7, b + 7]); put(S.z, !q.dn.includes(S.z)); }
    const rank = up => (a, b) => (E[b - 1][k] - E[a - 1][k]) * (up ? 1 : -1); q.up.slice().sort(rank(1)).forEach(z => put(z, 1)); q.dn.slice().sort(rank(0)).forEach(z => put(z, 0));
    if (sv != null && S.z >= v0 && S.z <= v0 + span) { const a = X(se.z), b = Y(sv); g.fillStyle = css(C.ink, .6); for (let r = b + 9; r < y + h; r += 5) g.fillRect(a - .5, r, 1, 2.6); g.fillStyle = css(C.paper); g.beginPath(); g.arc(a, b, 6.4, 0, TAU); g.fill(); g.strokeStyle = css(C.ink); g.lineWidth = 2.4; g.beginPath(); g.arc(a, b, 5.6, 0, TAU); g.stroke(); }
    g.restore();
    const mi = $('.mi', tv); mi.hidden = cg.all; if (!cg.all) { const h = 44, g = fit(mi, W, h), MX = z => x + z / 119 * w, MY = v => 38 - (v - yr[0]) / (yr[1] - yr[0]) * 32; g.fillStyle = css(C.ink, Ink.dark ? .16 : .08); g.fillRect(MX(v0), 2, span / 119 * w, h - 4); g.strokeStyle = css(C.ink2); g.lineWidth = 1.1; for (const s of ser(k)) { g.beginPath(); s.forEach(([z, v], i) => g[i ? 'lineTo' : 'moveTo'](MX(z), MY(v))); g.stroke(); } g.fillStyle = css(C.ink); g.fillRect(MX(v0) - .8, 2, 1.8, h - 4); g.fillRect(MX(v0 + span) - 1, 2, 1.8, h - 4); if (sv != null) { g.beginPath(); g.arc(MX(se.z), MY(sv), 3, 0, TAU); g.fill(); } }
    const rd = $('.rd', tv), key = k + S.z; if (rd.dataset.k !== key) { rd.dataset.k = key; rd.innerHTML = `<span>${se.z} 号${esc(nameOf(se))} ${sv == null ? (k === 'mp' && se.sub != null ? `不熔化，${se.sub} °C 升华` : '没有可靠的数') : `<b>${k === 'en' ? sv.toFixed(2) : dash(sv)}</b> ${u}`}</span><a class="txt" href="#el-${se.s}">看这个元素</a>`; }
  }
  const CW = {
    ie: ['大峰是稀有气体，深谷是碱金属。上坡路上的小尖是铍、氮、镁、磷，后一个元素反而低。', ['prop-ionization-trend']], en: ['每个周期从左往右爬，峰在卤素。曲线断开的地方没有公认的数。', ['prop-electronegativity-trend']], cov: ['峰是碱金属：每开一个新电子层就跳上去。57 到 71 号一路缓缓往下，是镧系收缩。', ['prop-radius-trend', 'prop-lanthanide-contraction']],
    met: ['57 到 71 号本来平缓地降，铕和镱冒出两个尖：它们成金属键时只交出两个电子。非金属没有这一项。', ['prop-lanthanide-contraction', 'mod-metallic-bond']], mp: ['峰在每个周期中段。能拿出来成键的价电子多，金属就难熔，第六周期的峰是钨；硼和硅是原子晶体。', ['mod-metallic-bond', 'prop-molecular-atomic-crystal']]
  };
  function curveWords() { $$('.cs button', tv).forEach(b => b.setAttribute('aria-selected', b.dataset.c === S.c)); const [s, n] = CW[S.c]; $('.cw', tv).innerHTML = `<p>${s}</p><p>${App.chips(n)}</p>`; }
  function curveEvents() {
    const cv = $('.cv', tv), mi = $('.mi', tv); let d = null, q = 0; const draw = live => { if (q) return; q = requestAnimationFrame(() => { q = 0; curve(live); }); };
    cv.addEventListener('pointerdown', ev => { d = { x: ev.clientX, v: v0, m: 0 }; cv.setPointerCapture(ev.pointerId); });
    cv.addEventListener('pointermove', ev => { if (!d) return; const dx = ev.clientX - d.x; if (Math.abs(dx) > 5) d.m = 1; if (d.m && !cg.all) { v0 = clamp(d.v - dx / cg.w * cg.span, 0, 119 - cg.span); draw(1); } else if (d.m) near(ev); });
    const near = ev => { const r = cv.getBoundingClientRect(), z = Math.round(v0 + (ev.clientX - r.left - cg.x) / cg.w * cg.span); let b = null; for (let i = 0; i < 6 && !b; i++) for (const c of [z - i, z + i]) if (E[c - 1] && E[c - 1][S.c] != null) { b = c; break; } if (b) pick(b, 'curve'); };
    cv.addEventListener('pointerup', ev => { if (!d) return; const m = d.m; d = null; if (!m) near(ev); else draw(0); }); cv.addEventListener('pointercancel', () => { d = null; draw(0); });
    let e = 0; const mv = ev => { const r = mi.getBoundingClientRect(); v0 = clamp((ev.clientX - r.left - cg.x) / cg.w * 119 - cg.span / 2, 0, 119 - cg.span); draw(1); };
    mi.addEventListener('pointerdown', ev => { e = 1; mi.setPointerCapture(ev.pointerId); mv(ev); }); mi.addEventListener('pointermove', ev => { if (e) mv(ev); }); const up = () => { if (e) { e = 0; draw(0); } }; mi.addEventListener('pointerup', up); mi.addEventListener('pointercancel', up);
  }

  function buildTable() {
    tv = document.createElement('div'); tv.className = 'tv'; tv.hidden = true;
    tv.append(App.bar({ title: '元素周期表', back: 1, right: [App.ib('find', '搜索', 'data-find')] }));
    tv.insertAdjacentHTML('beforeend', `<div class="strip props" role="tablist" aria-label="按什么上色">${Object.keys(PROP).map(k => `<button type="button" role="tab" data-p="${k}" aria-selected="${k === S.p}">${PROP[k].t}</button>`).join('')}</div>
      <div class="pan"><div class="tab" tabindex="0" role="group" aria-label="周期表，方向键换元素，回车打开"><canvas class="la" aria-hidden="true"></canvas><canvas class="lb" aria-hidden="true"></canvas><a class="card" aria-live="polite"></a></div></div>
      <div class="temp" hidden><label><b></b><input type="range" min="0" max="1000" step="1" aria-label="温度"></label><p><output></output><button class="txt" type="button">回到 25 °C</button></p></div>
      <div class="under"><div><p class="say"></p><p class="tip">${matchMedia('(hover: hover)').matches ? '指着一格看数，点一下打开。' : '点一格看数，再点打开；按住能滑着看。'}</p></div><button class="txt zoom" type="button"></button></div>
      <div class="low"><section class="exc"><h2>红笔圈出来的</h2><div class="strip exs" role="tablist" aria-label="例外"></div><div class="exw" aria-live="polite"></div></section>
      <section class="crv"><h2>连成曲线</h2><div class="strip cs" role="tablist" aria-label="曲线画什么">${Object.keys(CURVE).map(k => `<button type="button" role="tab" data-c="${k}" aria-selected="${k === S.c}">${CURVE[k][0]}</button>`).join('')}</div>
      <canvas class="cv" role="img" aria-label="性质随原子序数的变化"></canvas><canvas class="mi" aria-hidden="true"></canvas><p class="rd" aria-live="polite"></p><div class="cw"></div></section></div>`);
    tv.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return; if (b.dataset.p) { if (b.dataset.p !== S.p) setProp(b.dataset.p); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
      else if (b.dataset.x) { xi = +b.dataset.x; $$('.exs button', tv).forEach((q, i) => q.setAttribute('aria-selected', i === xi)); exWords(); mark(); const z = PROP[S.p].x[xi].ring[0][0]; if (geo.big) toCell(z); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
      else if (b.dataset.c) { S.c = b.dataset.c; save(); curveWords(); curve(); b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
      else if (b.classList.contains('zoom')) { S.big = S.big ? 0 : 1; save(); drawTable(1); if (S.big) toCell(S.z); }
      else if (b.closest('.temp')) { S.T = 25; save(); $('.temp input', tv).value = T2u(25); temp(); paint(); card(); }
    });
    let rq = 0; $('.temp input', tv).addEventListener('input', ev => { S.T = u2T(+ev.target.value); if (Math.abs(S.T - 25) < 4) S.T = 25; save(); temp(); if (!rq) rq = requestAnimationFrame(() => { rq = 0; paint(); card(); }); });
    box.append(tv); tableEvents(); curveEvents(); $('.pan', tv).addEventListener('scroll', () => { if (geo && geo.big) ride(); }, { passive: true });
  }
  const toCell = z => { const p = $('.pan', tv); p.scrollLeft = xOf(E[z - 1].at[1]) - p.clientWidth / 2 + geo.cw / 2; };
  function drawTable(same) { layout(); $('.tab', tv).style.cssText = `width:${geo.W}px;height:${geo.H}px`; const z = $('.zoom', tv); z.hidden = tv.clientWidth >= 700; z.textContent = S.big ? '看全表' : '放大'; cancelAnimationFrame(anim); H0 = null; paint(); mark(); card(); if (!same) { cgeo(); follow(); curve(); } }

  /* ---------- 元素页 ---------- */
  const near = e => { const q = (r, c) => E.find(x => x.at[0] === r && x.at[1] === c), [r, c] = e.at, up = r === 8 ? null : q(r - 1, c), dn = r === 7 ? null : q(r + 1, c); return [E[e.z - 2], E[e.z], up, dn]; };
  const icon = (n, a = '') => `<canvas data-icon="${n}" ${a}></canvas>`;
  const nb = e => { const a = E[e.z - 2], b = E[e.z]; return `<nav class="nb" aria-label="左右邻居">${a ? `<a href="#el-${a.s}" data-to="${a.z}" data-top>${icon('back')}<span>${a.z} ${esc(nameOf(a))} ${a.s}</span></a>` : '<span></span>'}${b ? `<a href="#el-${b.s}" data-to="${b.z}" data-top><span>${b.z} ${esc(nameOf(b))} ${b.s}</span>${icon('next')}</a>` : '<span></span>'}</nav>`; };
  const posText = e => `第${CN[e.p]}周期，${e.g} 族，${e.b} 区`;

  function buildPage() {
    pv = document.createElement('div'); pv.className = 'pv'; pv.hidden = true;
    const bar = App.bar({ title: '元素', back: 1, right: ['<a class="txt" href="#el">周期表</a>', App.ib('find', '搜索', 'data-find')] }); const b = $('[data-back]', bar); b.removeAttribute('data-back'); b.dataset.up = '1';
    pv.append(bar); pv.insertAdjacentHTML('beforeend', '<div class="pg"></div>'); box.append(pv);
    pv.addEventListener('click', ev => {
      const a = ev.target.closest('a,button'); if (!a) return; const d = a.dataset;
      if ('up' in d) return goUp(); if (a.getAttribute('href') === '#el' && inner && !ev.ctrlKey && !ev.metaKey) { ev.preventDefault(); return history.back(); }
      if (d.to) { if (ev.ctrlKey || ev.metaKey) return; ev.preventDefault(); return slide(+d.to, 'top' in d); }
      if (d.prop) { if (PROP[d.prop]) { S.p = d.prop; xi = 0; } if (CURVE[d.prop]) S.c = d.prop; save(); toCurve = !PROP[d.prop]; tabY = 0; return inner ? history.back() : App.go('el'); }
      if (d.k) return answer(d.k, a); if ('show' in d) return finish(); if ('more' in d) { $$('[hidden]', a.parentElement).forEach(x => { x.hidden = false; }); return a.remove(); }
      if ('again' in d) return start(1); if ('run' in d) return run(); if ('retry' in d) return chemPart(view.e, ++token);
    });
    swipe();
  }
  let toCurve = false, token = 0, base = false, inner = false;
  const goUp = () => { if (inner || base) return history.back(); swap('el'); };
  // 换地址但不添历史：左右滑十个元素，按一次返回还是回到周期表
  const swap = h => { try { location.replace(location.href.split('#')[0] + '#' + h); } catch (e) { App.go(h); } };
  function slide(z, top) { if (!E[z - 1] || !view || z === view.e.z) return; sliding = z > view.e.z ? 1 : -1; if (top) sliding *= 2; swap('el-' + E[z - 1].s); }

  const heap = pts => { const out = []; pts.forEach(([t, n]) => { const h = out.find(o => o[1][0] === n[0]); if (h) { h[0].push(t); n.forEach(i => { if (!h[1].includes(i)) h[1].push(i); }); } else out.push([[t], n.slice()]); }); return out; };
  function render(e, dir) {
    const [L, R, U, D] = near(e), my = ++token; view = { e, n: 0, all: 0, msg: '', bad: [] }; $('.top h1', pv).textContent = `${e.z} 号元素`;
    const side = [[L, '左'], [R, '右'], [U, '上'], [D, '下']].filter(q => q[0]), rows = [['ie', '第一电离能', 'kJ·mol⁻¹'], ['en', '电负性', ''], ['cov', '共价半径', 'pm'], ['met', '金属半径', 'pm'], ['mp', '熔点', '°C'], ['bp', '沸点', '°C']];
    const cell = (x, k) => k === 'bp' && x.sub != null ? `${dash(x.sub)}<small>升华</small>` : x[k] == null ? '<span class="na">空</span>' : k === 'en' ? x.en.toFixed(2) : dash(x[k]);
    const have = rows.filter(([k]) => e[k] != null || (k === 'bp' && e.sub != null) || (k !== 'met' && side.some(q => q[0][k] != null)));
    const st = M.state(e, 25), pts = POINT[e.s] || general(e), md = MODEL[e.s], ox = e.ox.slice().sort((a, b) => b.v - a.v), c = $('.pg', pv);
    c.innerHTML = `<div class="co"><section class="hd"><div class="cell box2"><i>${e.z}</i><b class="chalk">${e.s}</b><span>${esc(nameOf(e))} ${e.py}</span><span>${e.m}</span></div>
      <a class="wh" href="#el" aria-label="在周期表里看它的位置"><canvas></canvas><span>${posText(e)}</span><span>${e.z > 103 ? '人工合成，寿命很短' : st ? `25 °C 时是${PROP.st.f(st)}` : '样品太少，状态没测过'}${/^\[/.test(e.m) ? '。方括号里是最长寿同位素的质量数' : ''}</span></a></section>${nb(e)}
      <section class="fill"><h2>电子怎么填</h2><p class="cfg"></p><canvas class="orb" role="img"></canvas><div class="qa" aria-live="polite"></div></section>
      ${ox.length ? `<section class="ox"><h2>氧化态</h2><dl>${ox.map(o => `<dt${o.main ? ' class="main"' : ''}>${sg(o.v)}</dt><dd>${o.r.length ? o.r.map(f => `<span class="fx">${App.f(f)}</span>`).join('') : o.v === 0 ? '单质，几乎不成化合物' : '<span class="dim">书里没有代表物</span>'}${o.main && ox.length > 1 ? '<em>最常见</em>' : ''}</dd>`).join('')}</dl></section>` : ''}
      <section class="num"><h2>和邻居比</h2>${have.length ? `<table><thead><tr><td></td><th scope="col">${e.s}</th>${side.map(([x, t]) => `<th scope="col"><a href="#el-${x.s}" data-to="${x.z}" aria-label="${t}边的${x.n}"><small>${t}</small>${x.s}</a></th>`).join('')}</tr></thead><tbody>${have.map(([k, t, u]) => `<tr><th scope="row">${k === 'bp' ? `<span>${t}</span>` : `<button type="button" data-prop="${k}">${t}</button>`}${u ? `<small>${u}</small>` : ''}</th><td><b>${cell(e, k)}</b></td>${side.map(q => `<td>${cell(q[0], k)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="dim">${[e.s === 'P' ? '熔点、沸点是白磷的。' : '', e.s === 'C' ? '3825 °C 是石墨升华的温度。' : '', have.some(([k]) => [e, ...side.map(q => q[0])].some(x => x[k] == null && !(k === 'bp' && x.sub != null))) ? '空着的没有可靠的数。' : '', '点左边的名字，看它在整张表里怎么变。'].join('')}</p>` : '<p>书和手册里都没有可靠的数，这里空着。</p>'}</section>
      </div><div class="co">
      <section class="col" hidden><h2>颜色</h2><div class="tubes"></div></section>
      <section class="pts"><h2>书里怎么说</h2><ul>${heap(pts).map(([ts, n]) => `<li>${ts.map(t => `<p>${T(t)}</p>`).join('')}<p>${App.chips(n)}</p></li>`).join('')}</ul></section>
      <section class="do"><h2>动手</h2><div class="rea"><p class="dim">正在取试剂……</p></div>${md ? `<p><a class="chip" href="#model-${md[0]}"><span>转着看：${App.f(md[1])}</span></a></p>` : ''}</section></div>${nb(e)}`;
    c.style.transition = 'none'; c.style.transform = ''; c.classList.remove('in1', 'in-1'); if (dir && !Ink.still) { void c.offsetWidth; c.classList.add(dir > 0 ? 'in1' : 'in-1'); }
    Ink.icons(c); start(); where(); chemPart(e, my);
  }

  // 小地图：整张周期表缩成一小块，同周期同族淡淡涂一层，这一格涂实
  function where() {
    const cv = $('.wh canvas', pv), W = Math.min(cv.parentElement.clientWidth, 230), s = W / 19, H = s * 10.4, g = fit(cv, W, H), C = Ink.C, e = view.e, at = e.at; if (!W) return; g.translate(s * .7, s * .7);
    E.forEach(x => { const [r, c] = x.at, X = (c - 1) * s, Y = (r - 1) * s + (r > 7 ? s * .6 : 0), me = x === e; g.fillStyle = css(C.ink, me ? 1 : r === at[0] || (c === at[1] && (r > 7) === (at[0] > 7)) ? .3 : .1); g.fillRect(X + .7, Y + .7, s - 1.4, s - 1.4); });
    const X = (at[1] - .5) * s, Y = (at[0] - .5) * s + (at[0] > 7 ? s * .6 : 0); g.strokeStyle = css(C.ink); g.lineWidth = 1.6; g.beginPath(); g.arc(X, Y, s * 1.15, 0, TAU); g.stroke();
  }

  /* 填电子。view.n 已经填了几个；view.all 是从稀有气体开始一个个填，否则只猜最后一个 */
  const coreOf = z => [86, 54, 36, 18, 10, 2, 0].find(c => c < z);
  function start(all) { const z = view.e.z; view.all = all ? 1 : 0; view.bad = []; view.msg = ''; view.n = all ? coreOf(z) : S.done[z] ? z : z - 1; view.last = null; if (view.n === z) view.last = z; fill(); }
  function finish() { view.n = view.last = view.e.z; view.bad = []; view.msg = after(view.e.z); S.done[view.e.z] = 1; save(); fill(); }
  const kn = k => `${k[0]}${k[1]}`, HALF = { 24: '3d 正好半满，4s 让出一个', 29: '3d 正好全满，4s 让出一个', 42: '4d 正好半满，5s 让出一个', 47: '4d 正好全满，5s 让出一个', 79: '5d 正好全满，6s 让出一个', 46: '5s 两个电子都进了 4d，4d 全满', 64: '4f 留在半满，新电子去了 5d', 96: '5f 留在半满，新电子去了 6d' };
  // 第 z 个电子落下去以后说的话
  function after(z) {
    const t = M.step(z), k = t.add[0], n = t.occ[k], half = M.cap(k) / 2;
    if (M.EXC[z]) return `例外：按顺序是 ${App.f(M.config(z, 1))}，光谱测出来是 ${App.f(M.config(z))}。${HALF[z] ? HALF[z] + '。' : k !== t.rule ? `${kn(k)} 和 ${kn(t.rule)} 的能量太近，次序以实验为准。` : '次序以实验为准。'}`;
    if (t.cut.length) return `${kn(t.cut[0])} 上多出来的那个退回 ${kn(k)}，又照顺序排了。`;
    if (k !== t.rule) return `前一个${E[z - 2].n}是例外，${kn(k)} 上少一个，这里补上，又照顺序排了。`;
    if (k[1] === 's' && n === 1) return z === 1 ? '第一个电子，进能量最低的 1s。' : `${kn(k)} 是新的一层，第${CN[M.period(z)]}周期从这里开始。`;
    if (n === M.cap(k)) return `${kn(k)} 满了。`; if (k[1] === 's') return ''; if (n === 1) return `下面的都满了，轮到 ${kn(k)}。`; if (n < half) return `${kn(k)} 还有空格，先各占一格，方向相同。`; if (n === half) return `${kn(k)} 每格一个，半满。`; if (n === half + 1) return `${kn(k)} 每格都有一个了，这个只能和别人挤一格，方向相反。`; return `接着在 ${kn(k)} 里配对。`;
  }
  function answer(k, b) {
    const z = view.n + 1, t = M.step(z); if (z > view.e.z) return;
    if (!t.add.includes(k)) {
      const o = M.occ(z - 1), full = (o[k] || 0) >= M.cap(k); if (!view.bad.includes(k)) view.bad.push(k);
      view.msg = full ? `${kn(k)} 已经有 ${M.cap(k)} 个电子，装不下了。` : k === t.rule ? (M.EXC[z] ? `按顺序确实是 ${kn(k)}，可这个元素是例外，再选一次。` : `前一个${E[z - 2].n}是例外，下面还欠着一个空位，先补那里。`) : t.add[0] !== t.rule ? `${kn(k)} 更高，下面还有空位，先填下面的。` : `${kn(k)} 比 ${kn(t.rule)} 高，${kn(t.rule)} 还有空位，先填它。`; view.err = 1; return qa();
    }
    view.err = 0; view.bad = []; view.n = view.last = z; view.msg = after(z); if (z === view.e.z) { S.done[z] = 1; save(); } fill();
  }
  // 同一个亚层里剩下的一口气填完，碰到例外就停下来问
  const same = () => { const k = M.step(view.n).add[0]; let n = view.n; while (n < view.e.z) { const t = M.step(n + 1); if (t.add[0] !== k || M.EXC[n + 1] || t.cut.length) break; n++; } return n; };
  function run() { const n = same(); if (n === view.n) return; view.n = view.last = n; view.bad = []; view.err = 0; view.msg = after(n); if (n === view.e.z) { S.done[n] = 1; save(); } fill(); }
  const fill = () => { orb(); qa(); };
  function qa() {
    const e = view.e, z = e.z, full = view.n >= z, q = $('.qa', pv), cf = $('.cfg', pv), o = view.n ? App.f(M.config(view.n)) : '空';
    cf.innerHTML = full ? `<b class="fx">${o}</b><span>价电子 <i class="fx">${App.f(M.valence(z))}</i>，未成对电子 ${M.unpaired(z)} 个${z > 103 ? '。104 号往后是推算的' : ''}</span>` : `<span>${view.n ? `前 ${view.n} 个电子排成` : '一个电子也没有'}</span><b class="fx">${o}</b>`;
    const ex = full && M.EXC[z] && !view.msg ? after(z) : '', say = view.msg || ex, more = z - coreOf(z) > 1;
    if (full) { q.innerHTML = `${say ? `<p>${say}</p>` : ''}<p class="row">${more ? `<button class="box-b" type="button" data-again>从${coreOf(z) ? ' ' + App.f('[' + E[coreOf(z) - 1].s + ']') : '头'} 开始一个个填</button>` : ''}</p>`; return; }
    const g = view.last && view.n > coreOf(z) ? same() : view.n;
    q.innerHTML = `${say ? `<p${view.err ? ' class="red"' : ''}>${say}</p>` : ''}<p class="ask">第 ${view.n + 1} 个电子进哪里？</p><div class="ks">${M.choices(view.n + 1).map(k => `<button class="box-b" type="button" data-k="${k}"${view.bad.includes(k) ? ' disabled' : ''}>${k}</button>`).join('')}</div><p class="row">${g > view.n + 1 ? `<button class="txt" type="button" data-run>${kn(M.step(view.n).add[0])} 里接着填 ${g - view.n} 个</button>` : ''}<button class="txt" type="button" data-show>直接看结果</button></p>`;
  }
  function orb() {
    const cv = $('.orb', pv), W = Math.min(cv.parentElement.clientWidth, 520), e = view.e; if (!W) return; const o = view.n ? M.occ(view.n) : {}, p = view.n ? M.occ(view.n - 1) : {}, nr = Math.max(M.period(e.z), view.n < e.z ? Math.max(...M.choices(view.n + 1).map(k => M.GROUPS.findIndex(a => a.includes(k)) + 1)) : 1);
    const rows = M.GROUPS.slice(0, nr), nbx = k => M.cap(k) / 2, most = Math.max(...rows.map(r => r.reduce((a, k) => a + nbx(k), 0))), gaps = Math.max(...rows.map(r => r.length)) - 1, gap = 11, x0 = 20, s = Math.min(28, (W - x0 - gap * gaps - 3) / most), rh = s + 27, H = rows.length * rh + 26, g = fit(cv, W, H), C = Ink.C, F = fam(), nw = [];
    const at = []; rows.forEach((r, i) => { let x = x0; const y = H - (i + 1) * rh + 2; r.forEach(k => { at.push([k, x, y]); x += nbx(k) * s + gap; }); });
    // 刚落进来的那一格涂黑
    if (view.last) at.forEach(([k, x, y]) => { const d = (o[k] || 0) - (p[k] || 0), n = nbx(k); if (d > 0 && view.n === view.last) for (let j = o[k] - d; j < o[k]; j++) { const b = j % n; nw.push(k + b); g.fillStyle = css(C.stamp); g.fillRect(x + b * s, y, s, s); } });
    Ink.line(g, W, H, g => {
      Ink.pen(g, path().M(7, H - 6).L(7, 22), { w: 1.4, tip: [1, 1], seed: 3 }); Ink.pen(g, path().M(3.4, 28).L(7, 21).L(10.6, 28), { w: 1.4, tip: [1, 1], seed: 4 });
      at.forEach(([k, x, y], q) => { const n = nbx(k); Ink.pen(g, path().M(x, y).L(x + n * s, y).L(x + n * s, y + s).L(x, y + s).L(x, y), { w: 1.3, tip: [0, 0], wob: .12, seed: 10 + q }); for (let b = 1; b < n; b++) Ink.pen(g, path().M(x + b * s, y).L(x + b * s, y + s), { w: .9, tip: [0, 0], wob: .1, seed: 30 + b }); });
    });
    const arrow = (x, y, up, col) => { const a = s * .3, w = Math.max(1.3, s * .066), t = up ? -1 : 1; g.strokeStyle = css(col); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x, y - t * a); g.lineTo(x, y + t * a); g.moveTo(x, y + t * a); g.lineTo(x + (up ? -1 : 1) * s * .13, y + t * a * .3); g.stroke(); };
    g.font = `400 13px ${F}`; g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = css(C.ink2); g.fillText('能量', 0, 2); g.textAlign = 'center';
    at.forEach(([k, x, y]) => { const n = nbx(k), m = o[k] || 0; for (let b = 0; b < n; b++) { const c = nw.includes(k + b) ? C.onStamp : C.ink, X = x + (b + .5) * s; if (m > b) arrow(m > n + b ? X - s * .17 : X, y + s / 2, 1, c); if (m > n + b) arrow(X + s * .17, y + s / 2, 0, c); } g.fillStyle = css(m ? C.ink : C.ink2); g.fillText(k, x + n * s / 2, y + s + 3); });
    cv.setAttribute('aria-label', `轨道填充图，已经填了 ${view.n} 个电子`);
  }

  /* ---------- 颜色、试剂、实验：要用化学内核，晚一点到 ---------- */
  const colors = s => { const [a, b] = (COLOR[s] || '|').split('|'), out = []; const rest = a.replace(/(.+?)=([^=]+)=(\d+,\d+,\d+)(=s)?(?:\s|$)/g, (_, f, cn, c, so) => { out.push({ f, cn, rgb: c.split(',').map(Number), so: !!so }); return ''; }); rest.split(' ').filter(Boolean).forEach(q => { const [id, c] = q.split('*'); out.push({ id, c: +c }); }); (b || '').split(' ').filter(Boolean).forEach(id => out.push({ id, so: true })); return out; };
  const shown = (C, x) => { if (x.f) return x; const q = C.byId[x.id]; if (!q) return null; if (x.so) return { f: q.f, cn: x.id === 'FeOH2' ? '白色，遇空气变灰绿' : q.cn || '', rgb: q.rgb || [200, 200, 200], so: true }; const c = C.color({ [x.id]: x.c }, 2); return { f: q.f, cn: C.hue({ [x.id]: x.c }, 2, q.org).cn, rgb: c.rgb, a: c.a }; };
  // 含这个元素的试剂。阴离子只是陪衬的不算：硫酸铜算铜的，不算硫的
  const LIST = { H: ['HCl', 'H2SO4', 'HNO3', 'HAc', 'H3PO4', 'H2O2'], O: ['H2O', 'H2O2'] }, COUNTER = { N: 'NO_3', S: 'SO_4', Cl: 'Cl' }, LIGHT = /^(H|Na|K|N|O|C)$/;
  function reagents(C, s) {
    const R = C.D.reagent, has = r => { try { return (C.atoms(r.f) || {})[s] > 0; } catch (e) { return false; } }; if (LIST[s]) return LIST[s].map(i => R.find(r => r.id === i)).filter(Boolean);
    return R.filter(r => r.f && has(r)).filter(r => { const k = COUNTER[s]; if (!k || !r.f.includes(k)) return true; const o = C.atoms(r.f); return !Object.keys(o).some(x => by[x] && x !== s && !LIGHT.test(x)); }).filter(r => !(s === 'C' && /有机|指示|显色/.test(r.cat || '')));
  }
  async function chemPart(e, my) {
    token = my; const el = $('.rea', pv); let C;
    try { C = await App.chem(); } catch (err) { if (my !== token) return; el.innerHTML = '<p>颜色和试剂没有加载下来，可能是网断了。<button class="txt" type="button" data-retry>再试一次</button></p>'; return; }
    if (my !== token) return; let rs = [], cs = []; try { rs = reagents(C, e.s); cs = colors(e.s).map(x => shown(C, x)).filter(Boolean); } catch (err) { console.error(err); }
    el.innerHTML = rs.length ? `<p>拿一瓶到实验台上：</p><p class="rs">${rs.map((r, i) => `<a class="chip" href="#lab-r-${esc(r.id)}"${i > 6 ? ' hidden' : ''}>${esc(r.nm)} <span class="fx">${App.f(r.f)}</span></a>`).join('')}${rs.length > 7 ? `<button class="txt" type="button" data-more>还有 ${rs.length - 7} 瓶</button>` : ''}</p>` : '<p class="dim">试剂架上没有含它的试剂。</p>';
    const fl = FLAME[e.s], pale = PALE[e.s], sec = $('.col', pv), tb = $('.tubes', pv); sec.hidden = !(cs.length || fl || pale);
    if (pale && !$('.pale', sec)) tb.insertAdjacentHTML('beforebegin', `<p class="pale">${T(pale)} 在水里无色。</p>`);
    tb.innerHTML = (fl ? `<figure><canvas></canvas><figcaption>焰色<br>${fl[0]}${fl[2] ? `<br>${fl[2]}` : ''}</figcaption></figure>` : '') + cs.map(x => `<figure><canvas></canvas><figcaption><span class="fx">${T(x.f)}${x.so ? '↓' : ''}</span><br>${esc(x.cn)}</figcaption></figure>`).join('');
    view.tubes = (fl ? [{ flame: fl[1] }] : []).concat(cs); tubes(my);
    try { const X = await App.data('exps'), ids = new Set(rs.map(r => r.id)), ex = X.filter(x => (x.s || []).some(q => ids.has(q[0]))).slice(0, 6); if (my === token && ex.length && !$('.ex', el)) el.insertAdjacentHTML('beforeend', `<p class="ex">照着做一遍：</p><p>${ex.map(x => `<a class="chip" href="#lab-x-${esc(x.id)}">${esc(x.t)}</a>`).join('')}</p>`); } catch (err) { /* 实验单没到就不列，试剂照样能拿 */ }
  }
  // 一帧画一支，慢手机上也不卡
  let traf = 0;
  function tubes(my) {
    cancelAnimationFrame(traf); const cs = $$('.tubes canvas', pv), a = view.tubes || []; let i = 0;
    (function f() {
      if (my !== token || !cs[i]) return; const x = a[i], g = fit(cs[i], 64, 100); i++;
      if (x.flame) flame(g, x.flame); else Glass.tube(g, 12, 6, 40, 90, { dark: Ink.dark, seed: i + 2, noDash: true, liquid: { rgb: x.so ? [255, 255, 255] : x.rgb, a: x.so ? 0 : x.a == null ? 1 : Math.max(.35, x.a), level: .74 }, ppt: x.so ? { rgb: x.rgb, amount: .8, settle: 1 } : null });
      traf = requestAnimationFrame(f);
    })();
  }
  function flame(g, c) {
    const f = (x, y, k) => path(x, y, k).M(0, 0).C(-15, -10, -13, -26, -4, -40).C(-1, -46, 0, -52, 1, -58).C(3, -48, 8, -42, 11, -32).C(16, -18, 13, -8, 0, 0);
    g.fillStyle = css(c, Ink.dark ? .92 : .9); area(g, f(32, 74, 1.08)); g.fill(); g.fillStyle = css(Ink.C.paper, Ink.dark ? .5 : .6); area(g, f(32, 73, .5)); g.fill();
    Ink.line(g, 64, 100, g => { Ink.pen(g, f(32, 74, 1.08), { w: 1.2, press: [.7, 1, .8, 1.1], seed: 5 }); Ink.pen(g, path().M(25, 75).L(25, 97), { w: 1.7, seed: 6 }); Ink.pen(g, path().M(39, 75).L(39, 97), { w: 1.4, seed: 7 }); Ink.pen(g, path().M(24, 75).L(40, 75), { w: 1.5, tip: [1, 1], seed: 8 }); });
  }

  /* 左右滑换元素 */
  function swipe() {
    const p = $('.pg', pv); let d = null, tm = 0, to = 0; const land = () => { clearTimeout(tm); const z = to; to = 0; if (!z) return; if (z === view.e.z) p.style.transform = ''; else slide(z); };
    // 页面飞出去的那一瞬手指会落在空处，所以挂在外层
    pv.addEventListener('touchstart', ev => { if (ev.target !== pv && !p.contains(ev.target)) return; if (ev.touches.length > 1) { d = null; return; } const t = ev.touches[0]; clearTimeout(tm);   // 上一张还没飞完手又下来：to 记着要去第几号，这一下接着往后数
      d = { x: t.clientX, y: t.clientY, t: performance.now(), on: 0, dx: 0 };
      // 听在手指按下的那个元素上：滑到一半页面换了内容，它被摘掉也还收得到后面的事件
      const el = ev.target, off = () => { el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end1); el.removeEventListener('touchcancel', end0); }, end1 = () => { off(); done(true); }, end0 = () => { off(); done(false); };
      el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end1); el.addEventListener('touchcancel', end0);
    }, { passive: true });
    const move = ev => {
      if (!d) return; const t = ev.touches[0], dx = t.clientX - d.x, dy = t.clientY - d.y; if (!d.on) { if (Math.hypot(dx, dy) < 9) return; if (Math.abs(dx) < Math.abs(dy) * 1.4) { d = null; return; } d.on = 1; p.style.transition = 'none'; }
      if (ev.cancelable) ev.preventDefault(); const end = !E[view.e.z - 1 + (dx < 0 ? 1 : -1)]; d.dx = dx; p.style.transform = `translateX(${Math.round(end ? dx * .2 : dx * .85)}px)`;
    };
    const done = ok => {
      if (!d) { if (to) land(); return; } const q = d; d = null; if (!q.on) { if (to) land(); return; } const v = q.dx / Math.max(1, performance.now() - q.t), z = (to || view.e.z) + (q.dx < 0 ? 1 : -1), go = ok && E[z - 1] && (Math.abs(q.dx) > 80 || (Math.abs(v) > .45 && Math.abs(q.dx) > 26));
      p.style.transition = Ink.still ? 'none' : 'transform .13s ease-out'; if (!go) { p.style.transform = ''; if (to) land(); return; }
      if (Ink.still) return slide(z); p.style.transform = `translateX(${q.dx < 0 ? -100 : 100}%)`; to = z; tm = setTimeout(land, 120);
    };
  }

  /* ---------- 屏幕 ---------- */
  const find = a => { const s = String(a).trim(); return by[s] || E.find(e => e.s.toLowerCase() === s.toLowerCase()) || (/^\d{1,3}$/.test(s) ? E[+s - 1] : null) || null; };
  function showTable(from, back) {
    const was = !pv.hidden; pv.hidden = true; tv.hidden = false; token++; view = null; drawTable(); $$('.props button', tv).forEach(b => b.setAttribute('aria-selected', b.dataset.p === S.p)); words(); curveWords(); $('.tip', tv).hidden = !!S.seen; $('.props [aria-selected=true]', tv).scrollIntoView({ inline: 'center', block: 'nearest' }); if (S.big) toCell(S.z); Ink.icons(tv);
    if (toCurve) { toCurve = false; $('.crv', tv).scrollIntoView({ block: 'start' }); return true; }
    if (from === 'elem' && was) { scrollTo(0, tabY); return true; }
  }
  App.screen('elem', {
    mount(root) {
      box = root; buildTable(); buildPage();
      root.addEventListener('click', ev => { if (ev.target.closest('[data-find]')) App.go('search'); });
      $('.tv [data-back]', root).dataset.home = '1'; $('.tv [data-back]', root).removeAttribute('data-back'); $('[data-home]', root).addEventListener('click', () => base ? history.back() : App.go('home'));
      addEventListener('pagehide', flush); addEventListener('restore', () => { load(); if (box && !box.hidden && tv && !tv.hidden) showTable(); });
    },
    enter(arg, { from }) {
      if (from !== 'elem') { base = App.canBack(); inner = false; }
      const e = arg ? find(arg) : null; if (arg && !e) App.toast('周期表里没有这个符号');
      const dir = sliding; sliding = 0;
      if (!e) { inner = false; return showTable(from); }
      if (!tv.hidden) { tabY = scrollY; inner = from === 'elem'; tv.hidden = true; cancelAnimationFrame(anim); H0 = null; }
      const y = scrollY, keep = Math.abs(dir) === 1; pv.hidden = false; S.z = e.z; S.seen = 1; save(); if (view && view.e === e && from !== 'elem') { fill(); where(); tubes(token); return; }
      render(e, dir); if (keep) { scrollTo(0, y); return true; }
    },
    leave() { flush(); cancelAnimationFrame(anim); cancelAnimationFrame(traf); H0 = null; if (tv && !tv.hidden) tabY = scrollY; },
    ink() { if (!tv.hidden) { drawTable(); Ink.icons(tv); } else if (view) { fill(); where(); tubes(token); Ink.icons(pv); } }
  });
  addEventListener('set', ev => { if (ev.detail && ev.detail.k === 'phi' && view && pv && !pv.hidden) render(view.e, 0); });
})();
