#!/usr/bin/env python3
# shots_pil.py — replay the canvas calls recorded by shots.js into PNG files with Pillow (no browser, no canvas module).
#   python3 tools/shots_pil.py [OUT_DIR=/tmp/shots] [WIDTH ...]
# Reads  OUT_DIR/<width>/_json/<section>__<widget>__<state>.json
# Writes OUT_DIR/<width>/<section>__<widget>__<state>.png, OUT_DIR/index.tsv and OUT_DIR/unknown_calls.tsv.
# With no WIDTH given every width directory found is redrawn; the index always lists all widths present.
# What is approximate is listed in tools/SHOTS.md.
import sys, os, re, json, math, glob
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont, ImageColor

SS = int(os.environ.get('SHOTS_SS', '2'))          # supersampling factor; the picture is drawn SS times larger and scaled down
FONT_CANDIDATES = {
    'latin':   ['/usr/share/fonts/opentype/inter/Inter-Regular.otf'],
    'latin_b': ['/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'],
    'latin_i': ['/usr/share/fonts/opentype/inter/Inter-Italic.otf'],
    'latin_bi': ['/usr/share/fonts/opentype/inter/Inter-SemiBoldItalic.otf'],
    'cjk':     ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'],
    'sym':     ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/freefont/FreeSans.ttf'],
}
FONTS = {k: next((p for p in v if os.path.exists(p)), None) for k, v in FONT_CANDIDATES.items()}
if not FONTS['cjk']:
    sys.exit('shots_pil.py: Chinese font not found: ' + FONT_CANDIDATES['cjk'][0])

# ---------------------------------------------------------------- fonts
_fcache, _gcache, _nd = {}, {}, {}
def font_at(path, px):
    key = (path, round(px * 4) / 4)
    f = _fcache.get(key)
    if f is None:
        f = _fcache[key] = ImageFont.truetype(path, max(1.0, key[1]), layout_engine=ImageFont.Layout.BASIC)
    return f

def has_glyph(path, ch):
    key = (path, ch)
    r = _gcache.get(key)
    if r is None:
        f = font_at(path, 20)
        if path not in _nd:
            m = f.getmask('\uffff'); _nd[path] = (m.size, bytes(m))
        m = f.getmask(ch)
        r = _gcache[key] = not ((m.size, bytes(m)) == _nd[path])
    return r

def font_chain(bold, italic):
    lat = FONTS['latin_bi' if bold and italic else 'latin_b' if bold else 'latin_i' if italic else 'latin'] or FONTS['latin']
    return [p for p in (lat, FONTS['cjk'], FONTS['sym']) if p]

def split_runs(s, chain):
    """split a string into (font path, text) runs: first font of the chain that has the glyph"""
    runs = []
    for ch in s:
        if ch.isspace():
            p = runs[-1][0] if runs else chain[0]
        else:
            p = next((q for q in chain if has_glyph(q, ch)), chain[-1] if len(chain) < 2 else chain[1])
        if runs and runs[-1][0] == p:
            runs[-1][1] += ch
        else:
            runs.append([p, ch])
    return runs

def parse_font(spec):
    spec = str(spec or '')
    m = re.search(r'(\d+(?:\.\d+)?)\s*px', spec)
    if m: px = float(m.group(1))
    else:
        m = re.search(r'(\d+(?:\.\d+)?)\s*pt', spec)
        px = float(m.group(1)) * 4 / 3 if m else 10.0
    head = spec[:m.start()] if m else spec
    wm = re.search(r'\b([1-9]00)\b', head)
    bold = bool(re.search(r'\bbold', head)) or (wm is not None and int(wm.group(1)) >= 600)
    italic = bool(re.search(r'italic|oblique', head))
    return px, bold, italic

# ---------------------------------------------------------------- colours
_ccache = {}
def _num(s, scale=255.0):
    s = s.strip()
    return float(s[:-1]) / 100.0 * scale if s.endswith('%') else float(s)

def parse_color(c):
    """-> (r, g, b, alpha 0..1) or None if it cannot be read"""
    if isinstance(c, dict):                       # gradient or pattern: use the colour half way along
        stops = sorted([(float(o or 0), parse_color(col)) for o, col in c.get('stops', []) if parse_color(col)], key=lambda t: t[0])
        if not stops: return (128, 128, 128, 1.0)
        lo = [s for s in stops if s[0] <= 0.5] or [stops[0]]; hi = [s for s in stops if s[0] >= 0.5] or [stops[-1]]
        a, b = lo[-1], hi[0]
        t = 0.0 if b[0] == a[0] else (0.5 - a[0]) / (b[0] - a[0])
        return tuple(a[1][i] + (b[1][i] - a[1][i]) * t for i in range(4))
    if not isinstance(c, str): return None
    key = c; r = _ccache.get(key, 0)
    if r != 0: return r
    s = c.strip().lower(); r = None
    try:
        if s in ('transparent', ''): r = (0, 0, 0, 0.0) if s else None
        elif s.startswith('#'):
            h = s[1:]
            if len(h) in (3, 4): h = ''.join(ch * 2 for ch in h)
            if len(h) in (6, 8) and re.fullmatch(r'[0-9a-f]+', h):
                r = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(h[6:8], 16) / 255.0 if len(h) == 8 else 1.0)
        else:
            m = re.fullmatch(r'(rgba?|hsla?)\(([^)]*)\)', s)
            if m:
                p = [x for x in re.split(r'[\s,/]+', m.group(2).strip()) if x]
                a = _num(p[3], 1.0) if len(p) > 3 else 1.0
                if m.group(1).startswith('rgb'):
                    r = (_num(p[0]), _num(p[1]), _num(p[2]), a)
                else:
                    hh = float(re.sub(r'deg$', '', p[0])) % 360 / 360.0; sa = _num(p[1], 1.0); li = _num(p[2], 1.0)
                    def hue(pp, q, t):
                        t %= 1.0
                        return pp + (q - pp) * 6 * t if t < 1 / 6 else q if t < 0.5 else pp + (q - pp) * (2 / 3 - t) * 6 if t < 2 / 3 else pp
                    q = li * (1 + sa) if li < 0.5 else li + sa - li * sa; pp = 2 * li - q
                    r = (255 * hue(pp, q, hh + 1 / 3), 255 * hue(pp, q, hh), 255 * hue(pp, q, hh - 1 / 3), a)
            else:
                t = ImageColor.getrgb(s); r = (t[0], t[1], t[2], (t[3] / 255.0 if len(t) > 3 else 1.0))
    except Exception:
        r = None
    if r is not None: r = (max(0, min(255, r[0])), max(0, min(255, r[1])), max(0, min(255, r[2])), max(0.0, min(1.0, r[3])))
    _ccache[key] = r
    return r

# ---------------------------------------------------------------- affine helpers
def mmul(m, n):
    return (m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
            m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5])
def mapply(m, x, y): return (m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5])
def minv(m):
    det = m[0] * m[3] - m[1] * m[2]
    if abs(det) < 1e-12: return None
    a, b, c, d = m[3] / det, -m[1] / det, -m[2] / det, m[0] / det
    return (a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5]))

KNOWN_PROPS = {'fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'font', 'textAlign', 'textBaseline',
               'globalAlpha', 'globalCompositeOperation', 'direction', 'shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY',
               'imageSmoothingEnabled', 'imageSmoothingQuality', 'filter', 'letterSpacing', 'wordSpacing', 'fontKerning', 'textRendering'}
DEFAULT_STATE = dict(fillStyle='#000000', strokeStyle='#000000', lineWidth=1.0, lineCap='butt', lineJoin='miter', lineDashOffset=0.0,
                     font='10px sans-serif', textAlign='start', textBaseline='alphabetic', globalAlpha=1.0, dash=[])

class Replay:
    def __init__(self, cw, ch, bg='#ffffff'):
        self.S = SS
        self.cw, self.ch = max(1, int(cw)), max(1, int(ch))
        bgc = parse_color(bg) or (255, 255, 255, 1.0)
        self.bg = tuple(int(round(v)) for v in bgc[:3])
        self.img = Image.new('RGB', (self.cw * SS, self.ch * SS), self.bg)
        self.base = (SS, 0, 0, SS, 0, 0)
        self.st = dict(DEFAULT_STATE); self.st['m'] = self.base
        self.stack = []
        self.path = []                 # list of [points(list of (x,y) in device px), closed]
        self.unknown = {}              # call or property name -> times met
        self.ignored = {}
        self.ncalls = 0

    # ---- state
    def scale_of(self):
        m = self.st['m']
        return math.sqrt(abs(m[0] * m[3] - m[1] * m[2]))

    # ---- compositing
    def _paste(self, mask, box, color, alpha_extra=1.0):
        rgba = parse_color(color)
        if rgba is None: self.unknown['colour ' + str(color)[:40]] = self.unknown.get('colour ' + str(color)[:40], 0) + 1; return
        a = rgba[3] * alpha_extra * float(self.st.get('globalAlpha', 1.0))
        if a <= 0: return
        if a < 0.999: mask = mask.point(lambda v, a=a: int(v * a))
        self.img.paste(tuple(int(round(v)) for v in rgba[:3]), box, mask)

    def _mask_for(self, pts_lists, grow=0):
        xs = [p[0] for pl in pts_lists for p in pl]; ys = [p[1] for pl in pts_lists for p in pl]
        if not xs: return None
        W, H = self.img.size
        x0 = max(0, int(math.floor(min(xs) - grow - 2))); y0 = max(0, int(math.floor(min(ys) - grow - 2)))
        x1 = min(W, int(math.ceil(max(xs) + grow + 2))); y1 = min(H, int(math.ceil(max(ys) + grow + 2)))
        if x1 <= x0 or y1 <= y0: return None
        return Image.new('L', (x1 - x0, y1 - y0), 0), (x0, y0, x1, y1)

    def fill_polys(self, polys, color, alpha_extra=1.0):
        polys = [p for p in polys if len(p) >= 3]
        r = self._mask_for(polys)
        if not r: return
        mask, box = r; d = ImageDraw.Draw(mask)
        for p in polys:
            d.polygon([(x - box[0], y - box[1]) for x, y in p], fill=255)
        self._paste(mask, box, color, alpha_extra)

    def _dash(self, pts, pattern, offset):
        if not pattern or sum(pattern) <= 0: return [pts]
        if len(pattern) % 2: pattern = pattern * 2
        total = sum(pattern); off = offset % total
        i = 0
        while off >= pattern[i]: off -= pattern[i]; i = (i + 1) % len(pattern)
        remain = pattern[i] - off; on = (i % 2 == 0)
        out = []; cur = [pts[0]] if on else None
        for k in range(1, len(pts)):
            x0, y0 = pts[k - 1]; x1, y1 = pts[k]
            seg = math.hypot(x1 - x0, y1 - y0); pos = 0.0
            if seg <= 0: continue
            while seg - pos > remain:
                pos += remain; t = pos / seg; q = (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
                if on: cur.append(q); out.append(cur); cur = None
                else: cur = [q]
                on = not on; i = (i + 1) % len(pattern); remain = pattern[i]
                if remain <= 0: remain = 1e-6
            remain -= seg - pos
            if on: cur.append((x1, y1))
        if on and cur and len(cur) > 1: out.append(cur)
        return out

    def stroke_lines(self, lines, color=None):
        """lines: list of (points, closed) in device px"""
        st = self.st; sc = self.scale_of()
        lw = max(0.0, float(st.get('lineWidth') or 1.0)) * sc
        wpx = max(1, int(round(lw)))
        pat = [float(v) * sc for v in (st.get('dash') or [])]
        segs = []
        for pts, closed in lines:
            if len(pts) < 2:
                continue
            pl = list(pts) + ([pts[0]] if closed and pts[0] != pts[-1] else [])
            segs.extend(self._dash(pl, pat, float(st.get('lineDashOffset') or 0) * sc) if pat else [pl])
        segs = [s for s in segs if len(s) >= 2]
        r = self._mask_for(segs, grow=wpx)
        if not r: return
        mask, box = r; d = ImageDraw.Draw(mask)
        roundcap = st.get('lineCap') == 'round'; roundjoin = st.get('lineJoin') == 'round'
        rad = wpx / 2.0
        for s in segs:
            q = [(x - box[0], y - box[1]) for x, y in s]
            d.line(q, fill=255, width=wpx, joint='curve' if (roundjoin or len(q) > 8) else None)
            if wpx >= 3:
                if roundcap:
                    for (x, y) in (q[0], q[-1]): d.ellipse((x - rad, y - rad, x + rad, y + rad), fill=255)
                if len(q) > 2 and len(q) <= 8 and not roundjoin:           # mitre-ish joins: fill the notch at each corner
                    for (x, y) in q[1:-1]: d.ellipse((x - rad, y - rad, x + rad, y + rad), fill=255)
        self._paste(mask, box, color if color is not None else st.get('strokeStyle'))

    # ---- path building (points are stored in device space, as canvas does)
    def _pt(self, x, y): return mapply(self.st['m'], x, y)
    def _cur(self): return self.path[-1][0][-1] if self.path and self.path[-1][0] else None
    def _line_dev(self, p):
        if not self.path or not self.path[-1][0]: self.path.append([[p], False])
        else: self.path[-1][0].append(p)
    def _arc_pts(self, cx, cy, rx, ry, rot, a0, a1, ccw):
        tau = 2 * math.pi
        if not ccw:
            sweep = tau if a1 - a0 >= tau else (a1 - a0) % tau
        else:
            sweep = -tau if a0 - a1 >= tau else -((a0 - a1) % tau)
        rdev = max(abs(rx), abs(ry)) * self.scale_of()
        n = int(min(720, max(8, math.ceil(abs(sweep) * max(rdev, 1.0) / 2.5))))
        cr, sr = math.cos(rot), math.sin(rot); out = []
        for i in range(n + 1):
            t = a0 + sweep * i / n; x, y = rx * math.cos(t), ry * math.sin(t)
            out.append(self._pt(cx + x * cr - y * sr, cy + x * sr + y * cr))
        return out
    def _add_arc(self, pts):
        for p in pts: self._line_dev(p)

    # ---- text
    def _text_runs(self, s, px, bold, italic):
        chain = font_chain(bold, italic)
        runs = [(font_at(p, px), t) for p, t in split_runs(s, chain)]
        widths = [f.getlength(t) for f, t in runs]
        return chain, runs, widths

    def draw_text(self, s, x, y, stroke, maxw=None):
        st = self.st; s = '' if s is None else str(s)
        if not s: return
        fpx, bold, italic = parse_font(st.get('font'))
        m = st['m']; sc = self.scale_of(); px = fpx * sc
        if px < 1: return
        chain, runs, widths = self._text_runs(s, px, bold, italic)
        total = sum(widths)
        if maxw is not None and isinstance(maxw, (int, float)) and maxw > 0 and total > maxw * sc:
            px *= maxw * sc / total; chain, runs, widths = self._text_runs(s, px, bold, italic); total = sum(widths)
        asc, desc = font_at(chain[0], px).getmetrics()
        al = st.get('textAlign') or 'start'
        dx = -total / 2.0 if al == 'center' else -total if al in ('right', 'end') else 0.0
        bl = st.get('textBaseline') or 'alphabetic'
        dy = {'top': asc, 'hanging': asc * 0.8, 'middle': (asc - desc) / 2.0, 'alphabetic': 0.0, 'ideographic': -desc, 'bottom': -desc}.get(bl, 0.0)
        sw = max(1, int(round(float(st.get('lineWidth') or 1.0) * sc / 2.0))) if stroke else 0
        pad = sw + int(px * 0.5) + 2
        tw, th = int(math.ceil(total)) + 2 * pad, int(math.ceil(asc + desc)) + 2 * pad
        tile = Image.new('L', (tw, th), 0); d = ImageDraw.Draw(tile)
        cx = float(pad)
        for (f, t), w in zip(runs, widths):
            if stroke: d.text((cx, pad + asc), t, font=f, fill=255, anchor='ls', stroke_width=sw, stroke_fill=255)
            else: d.text((cx, pad + asc), t, font=f, fill=255, anchor='ls')
            cx += w
        color = st.get('strokeStyle') if stroke else st.get('fillStyle')
        ox, oy = mapply(m, x, y)                                   # anchor point in device px
        ux, uy = m[0] / sc, m[1] / sc                              # direction of the text x axis
        if abs(uy) < 1e-6 and ux > 0 and abs(m[2]) < 1e-6 * max(1.0, abs(m[3])):
            bx = int(round(ox + dx - pad)); by = int(round(oy + dy - asc - pad))
            self._blit(tile, bx, by, color)
        else:                                                       # rotated or mirrored text: resample the tile
            vx, vy = m[2] / sc, m[3] / sc
            fwd = (ux, uy, vx, vy, ox + ux * (dx - pad) + vx * (dy - asc - pad), oy + uy * (dx - pad) + vy * (dy - asc - pad))
            cs = [mapply(fwd, a, b) for a, b in ((0, 0), (tw, 0), (tw, th), (0, th))]
            x0 = int(math.floor(min(c[0] for c in cs))); y0 = int(math.floor(min(c[1] for c in cs)))
            x1 = int(math.ceil(max(c[0] for c in cs))); y1 = int(math.ceil(max(c[1] for c in cs)))
            inv = minv(mmul((1, 0, 0, 1, -x0, -y0), fwd))
            if inv is None or x1 <= x0 or y1 <= y0: return
            rot = tile.transform((x1 - x0, y1 - y0), Image.AFFINE, (inv[0], inv[2], inv[4], inv[1], inv[3], inv[5]), resample=Image.BICUBIC)
            self._blit(rot, x0, y0, color)

    def _blit(self, tile, bx, by, color):
        W, H = self.img.size
        x0, y0 = max(0, bx), max(0, by); x1, y1 = min(W, bx + tile.size[0]), min(H, by + tile.size[1])
        if x1 <= x0 or y1 <= y0: return
        self._paste(tile.crop((x0 - bx, y0 - by, x1 - bx, y1 - by)), (x0, y0, x1, y1), color)

    # ---- one recorded call
    def op(self, o):
        name = o[0]; a = o[1:]; st = self.st; self.ncalls += 1
        num = lambda i, dflt=0.0: float(a[i]) if i < len(a) and isinstance(a[i], (int, float)) and not isinstance(a[i], bool) else dflt
        bad = any(v is None for v in a[:6]) and name not in ('fill', 'stroke', 'clip', 'fillText', 'strokeText', '=')
        if name == '=':
            k = a[0]; v = a[1] if len(a) > 1 else None
            if k not in KNOWN_PROPS: self.unknown['set ' + str(k)] = self.unknown.get('set ' + str(k), 0) + 1; return
            if k == 'globalCompositeOperation' and v != 'source-over': self.ignored['globalCompositeOperation=' + str(v)] = self.ignored.get('globalCompositeOperation=' + str(v), 0) + 1
            if k in ('shadowBlur',) and v: self.ignored['shadow'] = self.ignored.get('shadow', 0) + 1
            if k in ('lineWidth', 'globalAlpha', 'lineDashOffset'):
                if isinstance(v, (int, float)) and (k != 'lineWidth' or v > 0): st[k] = float(v)
            elif k in ('fillStyle', 'strokeStyle'):
                if isinstance(v, dict) or parse_color(v) is not None: st[k] = v                 # an unreadable colour is ignored, as in a browser
                else: self.unknown['colour ' + str(v)[:40]] = self.unknown.get('colour ' + str(v)[:40], 0) + 1
            else: st[k] = v
            return
        if bad:
            self.ignored['non-finite argument in ' + name] = self.ignored.get('non-finite argument in ' + name, 0) + 1; return
        if name == 'save': self.stack.append(dict(st, dash=list(st['dash'])))
        elif name == 'restore':
            if self.stack: self.st = self.stack.pop()
        elif name == 'setTransform': self.st['m'] = mmul(self.base, tuple(num(i, 1.0 if i in (0, 3) else 0.0) for i in range(6)))
        elif name == 'resetTransform': st['m'] = self.base
        elif name == 'transform': st['m'] = mmul(st['m'], tuple(num(i) for i in range(6)))
        elif name == 'translate': st['m'] = mmul(st['m'], (1, 0, 0, 1, num(0), num(1)))
        elif name == 'scale': st['m'] = mmul(st['m'], (num(0, 1.0), 0, 0, num(1, 1.0), 0, 0))
        elif name == 'rotate': c, s = math.cos(num(0)), math.sin(num(0)); st['m'] = mmul(st['m'], (c, s, -s, c, 0, 0))
        elif name == 'setLineDash': st['dash'] = [float(v) for v in (a[0] if a and isinstance(a[0], list) else []) if isinstance(v, (int, float))]
        elif name == 'beginPath': self.path = []
        elif name == 'moveTo': self.path.append([[self._pt(num(0), num(1))], False])
        elif name == 'lineTo': self._line_dev(self._pt(num(0), num(1)))
        elif name == 'closePath':
            if self.path and self.path[-1][0]:
                first = self.path[-1][0][0]; self.path[-1][1] = True; self.path.append([[first], False])
        elif name == 'rect':
            x, y, w, h = num(0), num(1), num(2), num(3)
            self.path.append([[self._pt(x, y), self._pt(x + w, y), self._pt(x + w, y + h), self._pt(x, y + h)], True]); self.path.append([[self._pt(x, y)], False])
        elif name == 'roundRect':
            x, y, w, h = num(0), num(1), num(2), num(3)
            rr = a[4] if len(a) > 4 else 0
            rr = rr[0] if isinstance(rr, list) and rr else rr
            rr = float(rr) if isinstance(rr, (int, float)) else 0.0
            rr = max(0.0, min(rr, abs(w) / 2, abs(h) / 2)); pts = []
            for cx, cy, a0 in ((x + w - rr, y + rr, -math.pi / 2), (x + w - rr, y + h - rr, 0), (x + rr, y + h - rr, math.pi / 2), (x + rr, y + rr, math.pi)):
                pts += self._arc_pts(cx, cy, rr, rr, 0, a0, a0 + math.pi / 2, False) if rr > 0 else [self._pt(cx, cy)]
            self.path.append([pts, True]); self.path.append([[self._pt(x, y)], False])
        elif name == 'arc': self._add_arc(self._arc_pts(num(0), num(1), num(2), num(2), 0, num(3), num(4), bool(a[5]) if len(a) > 5 else False))
        elif name == 'ellipse': self._add_arc(self._arc_pts(num(0), num(1), num(2), num(3), num(4), num(5), num(6), bool(a[7]) if len(a) > 7 else False))
        elif name == 'arcTo':
            inv = minv(st['m']); cur = self._cur()
            x1, y1, x2, y2, r = num(0), num(1), num(2), num(3), num(4)
            if cur is None or inv is None: self._line_dev(self._pt(x1, y1))
            else:
                x0, y0 = mapply(inv, cur[0], cur[1])
                d0 = (x0 - x1, y0 - y1); d2 = (x2 - x1, y2 - y1); l0 = math.hypot(*d0); l2 = math.hypot(*d2)
                cross = d0[0] * d2[1] - d0[1] * d2[0]
                if l0 < 1e-9 or l2 < 1e-9 or abs(cross) < 1e-9 or r <= 0: self._line_dev(self._pt(x1, y1))
                else:
                    ang = math.acos(max(-1, min(1, (d0[0] * d2[0] + d0[1] * d2[1]) / (l0 * l2)))); t = r / math.tan(ang / 2)
                    p0 = (x1 + d0[0] / l0 * t, y1 + d0[1] / l0 * t); p2 = (x1 + d2[0] / l2 * t, y1 + d2[1] / l2 * t)
                    bis = (d0[0] / l0 + d2[0] / l2, d0[1] / l0 + d2[1] / l2); bl = math.hypot(*bis); cd = r / math.sin(ang / 2)
                    c = (x1 + bis[0] / bl * cd, y1 + bis[1] / bl * cd)
                    a0 = math.atan2(p0[1] - c[1], p0[0] - c[0]); a1 = math.atan2(p2[1] - c[1], p2[0] - c[0])
                    self._add_arc(self._arc_pts(c[0], c[1], r, r, 0, a0, a1, cross > 0))
        elif name in ('quadraticCurveTo', 'bezierCurveTo'):
            cp = [self._pt(num(i), num(i + 1)) for i in range(0, 6 if name == 'bezierCurveTo' else 4, 2)]
            p0 = self._cur() or cp[0]
            if not self.path or not self.path[-1][0]: self.path.append([[p0], False])
            n = 28
            for i in range(1, n + 1):
                t = i / n; u = 1 - t
                if len(cp) == 2: q = (u * u * p0[0] + 2 * u * t * cp[0][0] + t * t * cp[1][0], u * u * p0[1] + 2 * u * t * cp[0][1] + t * t * cp[1][1])
                else: q = (u ** 3 * p0[0] + 3 * u * u * t * cp[0][0] + 3 * u * t * t * cp[1][0] + t ** 3 * cp[2][0], u ** 3 * p0[1] + 3 * u * u * t * cp[0][1] + 3 * u * t * t * cp[1][1] + t ** 3 * cp[2][1])
                self.path[-1][0].append(q)
        elif name == 'fill': self.fill_polys([p for p, _ in self.path], st.get('fillStyle'))
        elif name == 'stroke': self.stroke_lines([(p, c) for p, c in self.path])
        elif name in ('fillRect', 'strokeRect', 'clearRect'):
            x, y, w, h = num(0), num(1), num(2), num(3)
            q = [self._pt(x, y), self._pt(x + w, y), self._pt(x + w, y + h), self._pt(x, y + h)]
            if name == 'fillRect': self.fill_polys([q], st.get('fillStyle'))
            elif name == 'strokeRect': self.stroke_lines([(q, True)])
            else:
                ga = st.get('globalAlpha', 1.0); st['globalAlpha'] = 1.0
                self.fill_polys([q], '#%02x%02x%02x' % self.bg); st['globalAlpha'] = ga
        elif name == 'fillText': self.draw_text(a[0] if a else '', num(1), num(2), False, a[3] if len(a) > 3 else None)
        elif name == 'strokeText': self.draw_text(a[0] if a else '', num(1), num(2), True, a[3] if len(a) > 3 else None)
        elif name == 'clip': self.ignored['clip'] = self.ignored.get('clip', 0) + 1
        else: self.unknown[name] = self.unknown.get(name, 0) + 1

    def result(self):
        return self.img.resize((self.cw, self.ch), Image.LANCZOS) if SS != 1 else self.img

# ---------------------------------------------------------------- the KaTeX labels laid over a canvas (g.tex)
TEX_SYM = {'cdot': '·', 'times': '×', 'to': '→', 'rightarrow': '→', 'rightleftharpoons': '⇌', 'Delta': 'Δ', 'alpha': 'α', 'beta': 'β', 'gamma': 'γ', 'delta': 'δ',
           'theta': 'θ', 'lambda': 'λ', 'mu': 'μ', 'pi': 'π', 'sigma': 'σ', 'varepsilon': 'ε', 'epsilon': 'ε', 'ominus': '⊖', 'pm': '±', 'approx': '≈', 'le': '≤',
           'ge': '≥', 'infty': '∞', 'degree': '°', 'quad': '  ', 'qquad': '    ', 'ln': 'ln', 'lg': 'lg', 'log': 'log', '{': '{', '}': '}', ',': ' ', ';': ' ', ' ': ' ', '!': ''}
def tex_runs(t):
    """very small TeX reader: -> list of (text, level) with level 0 normal, -1 subscript, +1 superscript"""
    out = []; i = 0; n = len(t)
    def emit(s, lv):
        j = 0; m = len(s)
        while j < m:
            c = s[j]
            if c == '\\':
                mm = re.match(r'\\([a-zA-Z]+|.)', s[j:]); cmd = mm.group(1); j += len(mm.group(0))
                if cmd in TEX_SYM: out.append((TEX_SYM[cmd], lv))
                elif cmd in ('big', 'Big', 'bigl', 'bigr', 'left', 'right', 'displaystyle', 'limits'): pass
                continue                                   # \mathrm, \text and friends: the braces that follow are read as a plain group
            if c in '{}': j += 1; continue
            if c in '_^':
                inner, k = group_in(s, j + 1); emit(inner, lv + (-1 if c == '_' else 1) if lv == 0 else lv); j = k; continue
            if c == '~': c = ' '
            if c == '-' : c = '−'
            out.append((c, lv)); j += 1
    def group_in(s, j):
        m = len(s)
        if j < m and s[j] == '{':
            depth = 0
            for k in range(j, m):
                if s[k] == '{': depth += 1
                elif s[k] == '}':
                    depth -= 1
                    if depth == 0: return s[j + 1:k], k + 1
            return s[j + 1:], m
        if j < m and s[j] == '\\':
            mm = re.match(r'\\([a-zA-Z]+|.)', s[j:]); return s[j:j + len(mm.group(0))], j + len(mm.group(0))
        return s[j:j + 1], j + 1
    emit(t, 0)
    merged = []
    for s, lv in out:
        if merged and merged[-1][1] == lv: merged[-1][0] += s
        else: merged.append([s, lv])
    return merged

def draw_overlay(img, ov, bg):
    """img: final-size RGB picture of one canvas; ov: list of {left, top, anchor, color, size, tex}"""
    S = 3; d = None
    for o in ov:
        px = float(o.get('size') or 14) * 1.08 * S
        runs = tex_runs(str(o.get('tex') or ''))
        parts = []; total = 0.0
        for s, lv in runs:
            sz = px * (0.72 if lv else 1.0)
            for p, t in split_runs(s, font_chain(False, False)):
                f = font_at(p, sz); w = f.getlength(t); parts.append((f, t, lv, w)); total += w
        if not parts: continue
        asc = px * 0.95; h = int(px * 2.2); pad = int(px * 0.6)
        tile = Image.new('RGBA', (int(total) + 2 * pad, h + 2 * pad), (0, 0, 0, 0)); td = ImageDraw.Draw(tile)
        col = parse_color(o.get('color')) or (22, 24, 29, 1.0); col = tuple(int(v) for v in col[:3]) + (255,)
        x = float(pad); base = pad + h * 0.62
        for f, t, lv, w in parts:
            y = base + (px * 0.22 if lv < 0 else -px * 0.38 if lv > 0 else 0)
            td.text((x, y), t, font=f, fill=col, anchor='ls', stroke_width=S, stroke_fill=bg + (255,)); x += w
        tile = tile.resize((max(1, tile.size[0] // S), max(1, tile.size[1] // S)), Image.LANCZOS)
        tw, th = tile.size; cy = (base - px * 0.33) / S; padf = pad / S; tot = total / S
        an = o.get('anchor') or 'c'; L, T = float(o.get('left') or 0), float(o.get('top') or 0)
        if an == 'l': ox, oy = L - padf, T - cy
        elif an == 'r': ox, oy = L - padf - tot, T - cy
        elif an == 't': ox, oy = L - padf - tot / 2, T - (cy - px * 0.5 / S)
        elif an == 'b': ox, oy = L - padf - tot / 2, T - (cy + px * 0.5 / S)
        else: ox, oy = L - padf - tot / 2, T - cy
        img.paste(tile, (int(round(ox)), int(round(oy))), tile)

# ---------------------------------------------------------------- one JSON file -> one PNG
def text_card(text, width, note):
    """for a widget without a canvas (practice problems): the frame text on a plain card, so every widget has a picture"""
    S = 2; fs = 14 * S; pad = 14 * S; maxw = width * S - 2 * pad
    chain = font_chain(False, False)
    lines = []
    for raw in [note, ''] + text.split('\n'):
        cur = ''; curw = 0.0
        for ch in raw:
            p = next((q for q in chain if has_glyph(q, ch)), chain[-1]) if not ch.isspace() else chain[0]
            w = font_at(p, fs).getlength(ch)
            if curw + w > maxw and cur: lines.append(cur); cur = ''; curw = 0.0
            cur += ch; curw += w
        lines.append(cur)
    lh = int(fs * 1.6); H = pad * 2 + lh * len(lines)
    img = Image.new('RGB', (width * S, H), (255, 255, 255)); d = ImageDraw.Draw(img)
    y = pad
    for k, ln in enumerate(lines):
        x = float(pad); col = (107, 113, 124) if k == 0 else (22, 24, 29)
        for p, t in split_runs(ln, chain):
            f = font_at(p, fs); d.text((x, y + fs), t, font=f, fill=col, anchor='ls'); x += f.getlength(t)
        y += lh
    img = img.resize((width, H // S), Image.LANCZOS)
    ImageDraw.Draw(img).rectangle((0, 0, img.size[0] - 1, img.size[1] - 1), outline=(207, 211, 217))
    return img

def render(jpath):
    try:
        with open(jpath, encoding='utf-8') as fh: J = json.load(fh)
        wdir = os.path.dirname(os.path.dirname(jpath))
        base = os.path.basename(jpath)[:-5]
        png = os.path.join(wdir, base + '.png')
        unknown, ignored, ncalls, sizes, pics = {}, {}, 0, [], []
        bg = J.get('bg') or '#ffffff'
        for c in J.get('canvases', []):
            cw, ch = int(c.get('w') or 0), int(c.get('h') or 0)
            if cw <= 0 or ch <= 0: cw, ch = int(c.get('cssW') or 300), int(c.get('cssH') or 150)
            r = Replay(cw, ch, bg)
            for o in c.get('ops', []):
                try: r.op(o)
                except Exception as e:
                    k = 'error in %s: %s' % (o[0], type(e).__name__); unknown[k] = unknown.get(k, 0) + 1
            pic = r.result()
            cssW, cssH = int(c.get('cssW') or cw), int(c.get('cssH') or ch)
            if (cssW, cssH) != pic.size: pic = pic.resize((cssW, cssH), Image.LANCZOS)      # device pixel ratio other than 1
            if c.get('overlay'):
                try: draw_overlay(pic, c['overlay'], r.bg)
                except Exception as e: unknown['error in overlay: ' + type(e).__name__] = 1
            pics.append(pic); sizes.append('%dx%d' % (cw, ch)); ncalls += len(c.get('ops', []))
            for k, v in r.unknown.items(): unknown[k] = unknown.get(k, 0) + v
            for k, v in r.ignored.items(): ignored[k] = ignored.get(k, 0) + v
        if pics:
            gap = 10; Wd = max(p.size[0] for p in pics) + 2; Hd = sum(p.size[1] + 2 for p in pics) + gap * (len(pics) - 1)
            out = Image.new('RGB', (Wd, Hd), (255, 255, 255)); d = ImageDraw.Draw(out); y = 0
            for p in pics:
                out.paste(p, (1, y + 1)); d.rectangle((0, y, p.size[0] + 1, y + p.size[1] + 1), outline=(207, 211, 217)); y += p.size[1] + 2 + gap
        else:
            out = text_card(J.get('text', ''), int(J.get('figW') or 600), '（这个图框里没有 canvas，下面是图框文字的卡片，不是网页的真实排版）')
        out.save(png)
        return dict(section=J.get('section', ''), widget=J.get('widget', ''), state=J.get('state', ''), width=J.get('width', ''), png=png,
                    size='+'.join(sizes) if sizes else '-', calls=ncalls, unknown=unknown, ignored=ignored, err='')
    except Exception as e:
        return dict(section='', widget=os.path.basename(jpath), state='', width='', png='', size='-', calls=0, unknown={}, ignored={}, err='%s: %s' % (type(e).__name__, e))

def main():
    out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
    todo = sys.argv[2:]
    widths = sorted([d for d in os.listdir(out) if os.path.isdir(os.path.join(out, d, '_json'))], key=lambda s: (len(s), s))
    rows = []
    for wd in widths:
        files = sorted(glob.glob(os.path.join(out, wd, '_json', '*.json')))
        if todo and wd not in todo:                     # not redrawn now: keep its rows from the old index
            continue
        with Pool(min(8, os.cpu_count() or 2)) as pool:
            res = pool.map(render, files, chunksize=4)
        rows += res
        bad = [r for r in res if r['err']]
        print('width %s: %d pictures, %d with unrecognised calls, %d failed' % (wd, len(res) - len(bad), sum(1 for r in res if r['unknown']), len(bad)))
        for r in bad[:5]: print('  failed', r['widget'], r['err'])
    idx = os.path.join(out, 'index.tsv'); unk = os.path.join(out, 'unknown_calls.tsv')
    old, oldu = [], []
    if todo and os.path.exists(idx):
        with open(idx, encoding='utf-8') as fh: old = [l.rstrip('\n').split('\t') for l in fh.readlines()[1:]]
        old = [l for l in old if len(l) >= 8 and l[3] not in todo]
        if os.path.exists(unk):
            with open(unk, encoding='utf-8') as fh: oldu = [l.rstrip('\n').split('\t') for l in fh.readlines()[1:]]
            oldu = [l for l in oldu if len(l) >= 5 and l[0] not in todo]
    lines = old + [[r['section'], r['widget'], r['state'], str(r['width']), r['png'], r['size'], str(r['calls']), str(sum(r['unknown'].values()))] for r in rows if not r['err']]
    lines.sort(key=lambda l: (int(l[3]) if l[3].isdigit() else 0, l[0], l[1], {'init': 0, 'min': 1, 'max': 2, 'btn': 3}.get(l[2], 9)))
    with open(idx, 'w', encoding='utf-8') as fh:
        fh.write('section\twidget\tstate\twidth\tpng\tcanvas\tcalls\tunknown_calls\n')
        for l in lines: fh.write('\t'.join(l) + '\n')
    ul = oldu[:]
    for r in rows:
        for kind, dct in (('unknown', r['unknown']), ('ignored', r['ignored'])):
            for k, v in sorted(dct.items()): ul.append([str(r['width']), os.path.basename(r['png']), kind, k, str(v)])
        if r['err']: ul.append([str(r['width']), r['widget'], 'failed', r['err'], '1'])
    with open(unk, 'w', encoding='utf-8') as fh:
        fh.write('width\tpng\tkind\tcall\ttimes\n')
        for l in ul: fh.write('\t'.join(l) + '\n')
    print('index: %s (%d rows)   unrecognised/ignored calls: %s (%d rows)' % (idx, len(lines), unk, len(ul)))

if __name__ == '__main__':
    main()
