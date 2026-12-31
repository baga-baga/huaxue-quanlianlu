#!/usr/bin/env python3
"""chembalance.py — find reaction equations in .sec files and check atom and charge balance.

usage: python3 tools/chembalance.py src/s72-balancing.sec [more files]   (add -v to list balanced ones too)

It reads every TeX span ($…$ or $$…$$) that contains \\to, \\rightleftharpoons, \\longrightarrow or \\xrightarrow,
strips TeX dressing and tries to parse both sides as sums of species. Output per equation:
  OK        balanced in every element and in charge
  UNBAL     parsed, but not balanced: the difference (right minus left) is printed
  SKIP      could not be parsed as a full equation (generic symbols like M, X, n, schematic arrows, half-finished
            balancing steps shown on purpose, etc.)
UNBAL lines are leads, not verdicts: a balancing lesson shows unbalanced skeletons on purpose. Look at each one.
"""
import re, sys
from collections import Counter

ELEMENTS = set("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu".split())
ARROW = re.compile(r'\\(?:to|rightleftharpoons|longrightarrow|rightarrow|xrightarrow(?:\[[^\]]*\])?\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|xlongequal(?:\[[^\]]*\])?\{[^{}]*\}|stackrel\{[^{}]*\}\{[^{}]*\})')

def unwrap(s, names=('ch', 'mathrm', 'text', 'rm')):
    """\\ch{X} -> X (brace-matched), so that the + signs inside become top-level"""
    pat = re.compile(r'\\(?:' + '|'.join(names) + r')\s*\{')
    while True:
        m = pat.search(s)
        if not m: return s
        i, depth = m.end(), 1
        while i < len(s) and depth:
            if s[i] == '{': depth += 1
            elif s[i] == '}': depth -= 1
            i += 1
        s = s[:m.start()] + ' ' + s[m.end():i - 1] + ' ' + s[i:]

def strip_tex(s):
    s = unwrap(s)
    s = re.sub(r'\\e(?![a-zA-Z])', 'e', s)
    s = s.replace('\\,', '').replace('\\;', '').replace('\\!', '').replace('\\ ', ' ')
    s = re.sub(r'\\(?:uparrow|downarrow)', '', s)
    s = re.sub(r'\\(?:left|right|big|Big)(?![a-zA-Z])', '', s)
    s = s.replace('\\cdot', '.').replace('\\bullet', '.')
    return s

class ParseError(Exception): pass

def parse_species(tok):
    """returns (coef, Counter atoms, charge)"""
    t = tok.strip()
    t = re.sub(r'\((?:s|l|g|aq|cr|浓|稀|石墨|金刚石)\)', '', t)
    t = t.strip()
    if not t: raise ParseError('empty')
    # charge: trailing ^{2+} ^+ ^- ^{-} ^{3-}
    charge = 0
    m = re.search(r'\^\{?(\d*)([+\-])\}?\s*$', t)
    if m:
        charge = int(m.group(1) or 1) * (1 if m.group(2) == '+' else -1)
        t = t[:m.start()]
    t = t.replace('{', '').replace('}', '').replace('_', '').replace(' ', '')
    m = re.match(r'^(\d+(?:/\d+)?|\d*\.\d+)?(.*)$', t)
    coef_s, body = m.group(1), m.group(2)
    if coef_s is None: coef = 1.0
    elif '/' in coef_s: a, b = coef_s.split('/'); coef = int(a) / int(b)
    else: coef = float(coef_s)
    if body in ('e', 'e^-', 'e-'):
        return coef, Counter(), -1
    if body == 'e' and charge: return coef, Counter(), -1
    atoms = parse_formula(body)
    if body == 'e': return coef, Counter(), -1
    return coef, atoms, charge

def parse_formula(body):
    if not body: raise ParseError('empty formula')
    parts = body.split('.')            # hydrates: CuSO4.5H2O
    total = Counter()
    for part in parts:
        m = re.match(r'^(\d+)(.*)$', part)
        mult = 1
        if m and len(parts) > 1: mult, part = int(m.group(1)), m.group(2)
        cnt, i = _group(part, 0)
        if i != len(part): raise ParseError('junk in ' + part)
        for k, v in cnt.items(): total[k] += v * mult
    return total

def _group(s, i):
    cnt = Counter()
    while i < len(s):
        c = s[i]
        if c in '([':
            sub, i = _group(s, i + 1)
            if i >= len(s) or s[i] not in ')]': raise ParseError('unclosed bracket')
            i += 1
            m = re.match(r'\d+', s[i:]); n = 1
            if m: n = int(m.group()); i += m.end()
            for k, v in sub.items(): cnt[k] += v * n
        elif c in ')]':
            return cnt, i
        elif c.isupper():
            m = re.match(r'[A-Z][a-z]?', s[i:]); el = m.group()
            if el not in ELEMENTS:
                el = s[i]
                if el not in ELEMENTS: raise ParseError('unknown element ' + m.group())
            i += len(el)
            m = re.match(r'\d+', s[i:]); n = 1
            if m: n = int(m.group()); i += m.end()
            cnt[el] += n
        else:
            raise ParseError('unexpected ' + c)
    return cnt, i

def side(s):
    atoms, charge = Counter(), 0.0
    s = s.strip().strip('.,;，。；')
    if not s: raise ParseError('empty side')
    # split on + that is not inside ^{...} or directly after ^
    toks, depth, cur, prev = [], 0, '', ''
    for ch in s:
        if ch == '{': depth += 1
        if ch == '}': depth -= 1
        if ch == '+' and depth == 0 and prev != '^' and cur.strip():
            toks.append(cur); cur = ''
        else:
            cur += ch
        if ch != ' ': prev = ch
    toks.append(cur)
    for t in toks:
        coef, a, q = parse_species(t)
        for k, v in a.items(): atoms[k] += coef * v
        charge += coef * q
    return atoms, charge

def check(eq):
    s = strip_tex(eq)
    s = re.split(r'\\qquad|\\quad|,\s*K|，', s)[0]
    parts = ARROW.split(s)
    if len(parts) != 2: raise ParseError('%d arrows' % (len(parts) - 1))
    la, lq = side(parts[0]); ra, rq = side(parts[1])
    diff = {}
    for k in set(la) | set(ra):
        d = ra[k] - la[k]
        if abs(d) > 1e-9: diff[k] = d
    dq = rq - lq
    if abs(dq) > 1e-9: diff['charge'] = dq
    return diff

EQUALS = True   # also check equations written with '=' (most of chapters 10-12); pass --arrows-only to switch off

def spans(text):
    out = []
    for m in re.finditer(r'\$\$(.+?)\$\$|\$(.+?)\$', text, re.S):
        body = m.group(1) or m.group(2)
        line = text.count('\n', 0, m.start()) + 1
        for piece in re.split(r'\\\\|\\qquad|\\quad', body):
            if ARROW.search(piece): out.append((line, piece.strip().replace('\n', ' ')))
            elif EQUALS and piece.count('=') == 1 and '\\ch{' in piece:
                # equations written with "=": accept when both sides carry a \ch{...} species or the = sits inside \ch{...}
                l, r = piece.split('=')
                inside = l.count('{') - l.count('}') > 0
                if inside or ('\\ch{' in l and '\\ch{' in r):
                    out.append((line, (l + ' \\to ' + r).strip().replace('\n', ' ')))
    return out

def main():
    verbose = '-v' in sys.argv
    global EQUALS
    if '--arrows-only' in sys.argv: EQUALS = False
    files = [a for a in sys.argv[1:] if not a.startswith('-')]
    tot = Counter()
    for f in files:
        text = open(f, encoding='utf-8').read()
        for line, eq in spans(text):
            eq2 = re.sub(r'&|\\begin\{[a-z*]+\}|\\end\{[a-z*]+\}|\\tag\{[^}]*\}', '', eq)
            try:
                diff = check(eq2)
            except ParseError as e:
                tot['SKIP'] += 1
                if verbose: print('SKIP  %s:%d  %s   [%s]' % (f, line, eq[:110], e))
                continue
            except Exception as e:
                tot['SKIP'] += 1
                continue
            if diff:
                tot['UNBAL'] += 1
                print('UNBAL %s:%d  %s\n      右边减左边: %s' % (f, line, eq[:160], ', '.join('%s %+g' % kv for kv in sorted(diff.items()))))
            else:
                tot['OK'] += 1
                if verbose: print('OK    %s:%d  %s' % (f, line, eq[:110]))
    print('合计: OK %d, UNBAL %d, SKIP %d' % (tot['OK'], tot['UNBAL'], tot['SKIP']))

if __name__ == '__main__':
    main()
