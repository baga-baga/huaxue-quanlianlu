#!/usr/bin/env python3
"""fonts.py SRC_DIR  -> web/assets/fonts/kai-{a,c,b}-{400,700}.woff2 + web/assets/fonts.css
LXGW WenKai (SIL OFL 1.1, https://github.com/lxgw/LxgwWenKai) cut down to what the pages use.
a = every character that a page sets in this font: the wording in web/ (comments left out), the chemistry data, the titles of chapters,
    sections and stations, the "why" questions and the experiments;
c = what the widgets in the book use on top of a, fetched when a widget shows one of them;
b = the rest of GB2312 level 1, fetched by the browser only when a character of it turns up (unicode-range).
    Body text, questions and options use the system font, so they are not counted. node tools/fonts-check.js opens every page and
    names whatever still pulls in b.
SRC_DIR holds cn-r.ttf (Regular) and cn-m.ttf (Medium)."""
import sys, os, re, json, subprocess
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC = sys.argv[1]; OUT = os.path.join(R, 'web/assets/fonts')
txt = ''
bare = lambda s: re.sub(r'(?m)(^|[\s;,{}])//[^\n]*', r'\1', re.sub(r'/\*[\s\S]*?\*/', '', s))
for d, _, fs in os.walk(os.path.join(R, 'web')):
    for f in fs:
        if f.endswith(('.js', '.css', '.html')) and f != 'fonts.css': txt += bare(open(os.path.join(d, f), encoding='utf8').read())
for f in os.listdir(os.path.join(R, 'src')):
    if f.endswith('.sec'):
        for l in open(os.path.join(R, 'src', f), encoding='utf8'):
            if l.startswith(('@section', '@node', '#', '@chain', '@box')): txt += l
import collections
why = os.path.join(R, 'src/why')
if os.path.isdir(why):
    for f in os.listdir(why):
        for v in json.load(open(os.path.join(why, f), encoding='utf8')).values(): txt += v.get('ask', '')
wtx = ''.join(bare(open(os.path.join(R, 'src', f), encoding='utf8').read()) for f in sorted(os.listdir(os.path.join(R, 'src'))) if f.endswith('.widgets.js'))
extra = os.path.join(R, 'tools/fonts-extra.txt')   # characters fonts-check.js found on a page and could not trace to one of the sources here
if os.path.exists(extra): wtx += open(extra, encoding='utf8').read()
for f in os.listdir(os.path.join(R, 'src/exps')):
    if f.endswith('.json') and f[0] != '_':
        for x in json.load(open(os.path.join(R, 'src/exps', f), encoding='utf8')): txt += x['t'] + x.get('say', '') + json.dumps(x.get('g', ''), ensure_ascii=False)
bk = os.path.join(R, 'src/book.json')   # the printed book's headings and QR names, shown in the sheet beside each section
if os.path.exists(bk): txt += open(bk, encoding='utf8').read()
keep = lambda c: ord(c) > 0x2000 or 0x20 <= ord(c) < 0x250 or 0x370 <= ord(c) < 0x400
A = {ord(c) for c in txt if keep(c)} | set(range(0x20, 0x7f)) | {ord(c) for c in '，。、；：？！“”‘’（）《》【】—…·×÷±°⇌→←↑↓⁺⁻⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉−≈≤≥∆ΔφΦθαβγλμνπρστωΩ℃‰％'}
W = {ord(c) for c in wtx if keep(c)} - A
B = set()
for hi in range(0xB0, 0xD8):
    for lo in range(0xA1, 0xFF):
        try: B.add(ord(bytes([hi, lo]).decode('gb2312')))
        except Exception: pass
# table heads are set in this font, and so is the first column when a phone lays a table out as blocks (fit.js): rare characters there go into b
B |= {ord(c) for f in os.listdir(os.path.join(R, 'src')) if f.endswith('.sec') for l in open(os.path.join(R, 'src', f), encoding='utf8') if '<td' in l or '<th' in l for c in l if ord(c) > 0x2E00}
B -= A | W
def rng(s):
    s = sorted(s); out = []; i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1] == s[j] + 1: j += 1
        out.append('U+%X' % s[i] if i == j else 'U+%X-%X' % (s[i], s[j])); i = j + 1
    return ','.join(out)
from fontTools.ttLib import TTFont
css = '/* 霞鹜文楷 LXGW WenKai，SIL Open Font License 1.1，https://github.com/lxgw/LxgwWenKai；由 tools/fonts.py 裁剪 */\n'
ps = []; face = {}
for src, w in (('cn-r.ttf', 400), ('cn-m.ttf', 700)):
    have = set(TTFont(os.path.join(SRC, src), lazy=True).getBestCmap())
    for part, S in (('a', A), ('c', W), ('b', B)):
        S = S & have; u = os.path.join(__import__('tempfile').gettempdir(), f'u-{part}-{w}.txt'); open(u, 'w').write('\n'.join('%X' % c for c in sorted(S)))
        o = os.path.join(OUT, f'kai-{part}-{w}.woff2')
        ps.append(subprocess.Popen([sys.executable, '-m', 'fontTools.subset', os.path.join(SRC, src), '--unicodes-file=' + u, '--output-file=' + o, '--flavor=woff2', '--no-hinting', '--desubroutinize', "--layout-features=kern", '--name-IDs=1,2,13,14', '--drop-tables+=vhea,vmtx,VORG,BASE,GSUB,DSIG,meta']))
        # the later rule wins where ranges overlap, so b may claim all of CJK and c and a then take back what they have
        face[part + str(w)] = f"@font-face{{font-family:HxKai;font-weight:{w};font-display:swap;src:url(fonts/kai-{part}-{w}.woff2) format('woff2');unicode-range:{rng(S) if part != 'b' else 'U+4E00-9FFF'}}}\n"
for p in ps: p.wait()
css += face['b400'] + face['b700'] + face['c400'] + face['c700'] + face['a400'] + face['a700']
open(os.path.join(R, 'web/assets/fonts.css'), 'w', encoding='utf8').write(css)
print('a', len(A), 'c', len(W), 'b', len(B), 'css', len(css)); [print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB') for f in sorted(os.listdir(OUT))]
