#!/usr/bin/env python3
"""Disegna le figure di alberi, erba e prato della pista 3D (next/natura/*.webp).
Uso: python3 tools/natura.py            (poi tools/natura-lontani.js per le sagome lontane)
Atlante degli alberi, 1024x1024: 4 rametti (2x2, 512x384 l'uno, base a sinistra e punta a destra) e sotto la corteccia (1024x256)."""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'next', 'natura')
TEX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img', 'tex')
SS = 2; CW, CH = 512 * SS, 384 * SS

def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def jit(c, r, k=18): d = r.uniform(-k, k); return tuple(max(0, min(255, int(v + d + r.uniform(-5, 5)))) for v in c)

def rametto_ago(r, scuro, chiaro, legno, ago, fitto, neve=False, ciuffi=False):
    """ramo di conifera visto da sopra: asse, rametti laterali a spina di pesce, aghi"""
    im = Image.new('RGBA', (CW, CH), mix(scuro, chiaro, .4) + (0,)); d = ImageDraw.Draw(im); cy = CH / 2; twigs = []
    def asse(t): return (CW * (.01 + .93 * t), cy + math.sin(t * 2.6) * CH * .02)
    n = 9   # dita staccate e di lunghezza diversa: il profilo resta frastagliato come in un ramo vero
    for i in range(n):
        for sg in (-1, 1):
            t = .1 + .84 * (i + r.uniform(-.25, .25) + (.5 if sg > 0 else 0)) / n; px, py = asse(max(.04, t)); L = CH * .52 * (1 - max(0, t)) ** .5 * (.55 + min(1, t * 4) * .45)
            twigs.append((px, py, sg * math.radians(r.uniform(38, 60)), L * r.choice((.55, .8, .95, 1.05)) * r.uniform(.9, 1.05)))
    twigs.append((*asse(.86), 0, CW * .12)); segs = []
    for px, py, a, L in twigs:
        x, y, st = px, py, 9
        for k in range(st):
            a2 = a * (1 - k / st * .35); nx, ny = x + math.cos(a2) * L / st, y + math.sin(a2) * L / st; segs.append((x, y, nx, ny, a2, k / st)); x, y = nx, ny
        if L > CH * .16:   # rametti del rametto
            for q in (.42, .7):
                bx, by = px + math.cos(a) * L * q, py + math.sin(a) * L * q
                for s2 in (-1, 1):
                    a3 = a + s2 * .7; l3 = L * .34 * (1.25 - q); x, y = bx, by
                    for k in range(4): nx, ny = x + math.cos(a3) * l3 / 4, y + math.sin(a3) * l3 / 4; segs.append((x, y, nx, ny, a3, .4 + k / 7)); x, y = nx, ny
    for i in range(20): a, b = asse(i / 21), asse((i + 1) / 21); segs.append((*a, *b, 0, .1))
    for giro in (0, 1, 2):   # sotto scuro, sopra chiaro, poi le punte in luce
        for x, y, nx, ny, a, t in segs:
            if giro == 0: d.line([x, y, nx, ny], fill=jit(legno, r, 8) + (255,), width=int(3 * SS))
            for _ in range(fitto if giro < 2 else fitto // 3):
                u = r.random(); bx, by = x + (nx - x) * u, y + (ny - y) * u
                an = a + r.choice((-1, 1)) * r.uniform(.35, 1.25); ln = ago * SS * r.uniform(.65, 1.1) * (1 - .3 * t)
                k = (.1, .5, .95)[giro] * r.uniform(.7, 1.05) + t * .12; c = jit(mix(scuro, chiaro, min(1, k)), r, 9)
                d.line([bx, by, bx + math.cos(an) * ln, by + math.sin(an) * ln], fill=c + (255,), width=int((2.6 if giro == 0 else 1.9) * SS / 1.2))
    if neve:
        s = Image.new('RGBA', im.size, (0, 0, 0, 0)); e = ImageDraw.Draw(s)
        for g, w, dy in ((206, 19, 3), (236, 15, 0), (252, 8, -3)):   # neve posata lungo i rametti: striscia continua, azzurrina sotto e bianca sopra; gli aghi spuntano ai lati
            for x, y, nx, ny, a, t in segs:
                q = w * SS * (1.05 - t * .45) * r.uniform(.8, 1.1); o = dy * SS
                e.line([x, y + o, nx, ny + o], fill=(g - 10, g - 2, min(255, g + 6), 255), width=max(2, int(q))); e.ellipse([nx - q / 2, ny + o - q / 2, nx + q / 2, ny + o + q / 2], fill=(g - 10, g - 2, min(255, g + 6), 255))
        im.alpha_composite(s)
    return im

def rametto_foglie(r, scuro, chiaro, legno, n=230, lung=34):
    """mazzo di foglie larghe: rametti a ventaglio e foglie con la nervatura, scure sotto e chiare sopra"""
    im = Image.new('RGBA', (CW, CH), mix(scuro, chiaro, .4) + (0,)); d = ImageDraw.Draw(im); stems = []
    for i in range(9):
        a = math.radians(-62 + 124 * i / 8 + r.uniform(-6, 6)); x, y = CW * .02, CH / 2; L = CW * .88 * math.cos(a * .72) * r.uniform(.85, 1); pts = [(x, y)]
        for k in range(12): x += math.cos(a * (1 - k * .05)) * L / 12; y += math.sin(a * (1 - k * .05)) * L / 12 * .72; pts.append((x, y))
        d.line(pts, fill=legno + (255,), width=3 * SS); stems.append(pts)
    for k in range(n):
        p = k / n; st = r.choice(stems); q = r.uniform(.22, 1) * 11.9; i = int(q); x = st[i][0] + (st[i + 1][0] - st[i][0]) * (q - i) + r.gauss(0, 20 * SS); y = st[i][1] + (st[i + 1][1] - st[i][1]) * (q - i) + r.gauss(0, 20 * SS)
        L = lung * SS * r.uniform(.7, 1.15); a = math.atan2(y - CH / 2, x) + r.gauss(0, .7); w = L * r.uniform(.24, .34)
        if not (L * .9 < x < CW - L * .9 and L * .7 < y < CH - L * .7): continue
        c = jit(mix(scuro, chiaro, min(1, p ** 1.3 * r.uniform(.75, 1.1))), r, 13); ca, sa = math.cos(a), math.sin(a)
        prof = [(-.5, 0), (-.3, .7), (-.05, 1), (.2, .8), (.5, 0), (.2, -.8), (-.05, -1), (-.3, -.7)]
        d.polygon([(x + ca * u * L - sa * v * w, y + sa * u * L + ca * v * w) for u, v in prof], fill=c + (255,))
        d.polygon([(x + ca * u * L - sa * v * w, y + sa * u * L + ca * v * w) for u, v in prof[4:] + [prof[0]]], fill=mix(c, (0, 0, 0), .16) + (255,))
    return im

def corteccia(r, base, scuro, luce, w=1024, h=256):
    im = Image.new('RGB', (w, h), base); d = ImageDraw.Draw(im)   # i solchi corrono lungo l'asse x (lungo il tronco)
    for _ in range(2600):
        x, y, L, t = r.random() * w, r.random() * h, r.uniform(14, 90), r.randint(1, 4); c = mix(base, scuro if r.random() < .58 else luce, r.uniform(.25, .9))
        for oy in (0, -h): d.line([x, y + oy, x + L * .5, y + oy + r.uniform(-3, 3), x + L, y + oy], fill=c, width=t)
    return im.filter(ImageFilter.GaussianBlur(.6))

def riempi(im, giri=10):
    """porta il colore delle foglie sotto la trasparenza: da lontano non compare l'orlo scuro"""
    a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; rgb = a[..., :3]; acc = rgb * al; w = al.copy(); big = (acc.sum((0, 1)) / max(1, w.sum()))
    out = np.where(al > .02, rgb, 0); fatto = al[..., 0] > .02
    for g in (2, 6, 18):
        p = Image.fromarray(np.uint8(np.clip(acc, 0, 255))).filter(ImageFilter.BoxBlur(g)); q = Image.fromarray(np.uint8(np.clip(w[..., 0] * 255, 0, 255))).filter(ImageFilter.BoxBlur(g))
        q = np.asarray(q).astype(np.float32)[..., None] / 255; ok = (q[..., 0] > .06) & ~fatto; out[ok] = (np.asarray(p) / np.maximum(q, 1e-3))[ok]; fatto |= ok
    out[~fatto] = big; return Image.fromarray(np.uint8(np.clip(np.dstack([out, a[..., 3]]), 0, 255)), 'RGBA')

def atlante(nome, celle, bark):
    A = Image.new('RGBA', (1024, 1024))
    for i, c in enumerate(celle):
        q = np.array(c.resize((512, 384), Image.LANCZOS)); q[:14, :, 3] = 0; q[-14:, :, 3] = 0; q[:, -10:, 3] = 0   # margine vuoto: da lontano le celle vicine (e la corteccia) non sbavano
        A.paste(Image.fromarray(q), (i % 2 * 512, i // 2 * 384))
    A.paste(bark.convert('RGBA'), (0, 768)); riempi(A).save(f'{OUT}/{nome}.webp', quality=80, alpha_quality=80, method=6, exact=True)

def specie(n):
    r = random.Random(n)
    if n == 'abete': atlante(n, [rametto_ago(r, (16, 26, 20), (104, 116, 74), (58, 42, 30), 11, 13) for _ in range(4)], corteccia(r, (92, 74, 60), (40, 30, 24), (142, 122, 102)))
    if n == 'abete-neve': atlante(n, [rametto_ago(r, (38, 52, 46), (96, 116, 98), (62, 52, 46), 13, 12, neve=True) for _ in range(4)], corteccia(r, (88, 76, 68), (44, 36, 32), (196, 200, 206)))
    if n == 'larice': atlante(n, [rametto_ago(r, (128, 74, 14), (240, 182, 62), (74, 54, 40), 10, 8) for _ in range(4)], corteccia(r, (112, 90, 74), (54, 40, 32), (160, 138, 116)))
    if n == 'faggio': atlante(n, [rametto_foglie(r, (156, 92, 22), c, (84, 70, 58)) for c in [(244, 190, 70), (236, 166, 58), (240, 206, 92), (226, 160, 60)]], corteccia(r, (122, 114, 104), (72, 66, 60), (168, 162, 152)))
    if n == 'quercia': atlante(n, [rametto_foglie(r, (44, 66, 26), c, (78, 62, 46)) for c in [(118, 150, 58), (104, 140, 52), (132, 156, 66), (110, 146, 60)]], corteccia(r, (104, 90, 74), (52, 42, 34), (150, 134, 112)))

def erba():
    """512x512, 4 ciuffi: verde fitto, verde alto, misto secco, spighe"""
    r = random.Random(5); S = 4; A = Image.new('RGBA', (512, 512))
    for i, (n, h, secco, sp) in enumerate([(90, .72, .1, 0), (80, .95, .2, 0), (80, .8, .5, 0), (62, .96, .4, 9)]):
        W = 256 * S; im = Image.new('RGBA', (W, W), (110, 122, 60, 0)); d = ImageDraw.Draw(im)
        for k in range(n):
            p = k / n; x0 = W / 2 + r.gauss(0, W * .11); H = W * h * r.uniform(.45, 1); lean = (x0 - W / 2) / W * 1.7 + r.gauss(0, .2); w = W * r.uniform(.012, .021)
            c = mix((62, 74, 28), (146, 148, 78), p * r.uniform(.6, 1.05)); c = mix(c, (196, 172, 104), .85) if r.random() < secco else c; pts = []
            for q in range(9): t = q / 8; pts.append((x0 + lean * H * t ** 1.7 * .8, W - 2 - H * (t - .12 * abs(lean) * t * t)))
            for q in range(8):
                ww = w * (1 - q / 8) ** .7; d.polygon([(pts[q][0] - ww, pts[q][1]), (pts[q][0] + ww, pts[q][1]), (pts[q + 1][0] + ww * .8, pts[q + 1][1]), (pts[q + 1][0] - ww * .8, pts[q + 1][1])], fill=mix(mix(c, (30, 40, 14), .55), c, min(1, q / 4)) + (255,))
            if k > n - sp - 1:
                x, y = pts[-1]
                for z in range(9): gx = x + r.gauss(0, 4 * S); gy = y + z * 4 * S; d.ellipse([gx - 3 * S, gy - 4 * S, gx + 3 * S, gy + 5 * S], fill=jit((206, 180, 116), r) + (255,))
        A.paste(im.resize((256, 256), Image.LANCZOS), (i % 2 * 256, i // 2 * 256))
    riempi(A).save(f'{OUT}/erba.webp', quality=82, alpha_quality=85, method=6, exact=True)

def foglie():
    """foglie cadute viste dall'alto: 256x256, una manciata per figura"""
    r = random.Random(3); S = 4; W = 256 * S; im = Image.new('RGBA', (W, W), (190, 120, 40, 0)); d = ImageDraw.Draw(im)
    for _ in range(26):
        x, y, a, L = r.uniform(.12, .88) * W, r.uniform(.12, .88) * W, r.random() * 6.28, W * r.uniform(.08, .13); w = L * r.uniform(.26, .36); c = jit(r.choice([(214, 132, 40), (232, 176, 62), (176, 88, 30), (140, 92, 52), (222, 154, 48)]), r, 14); ca, sa = math.cos(a), math.sin(a)
        P = lambda pr: [(x + ca * u * L - sa * v * w, y + sa * u * L + ca * v * w) for u, v in pr]; pr = [(-.5, 0), (-.3, .7), (-.05, 1), (.2, .8), (.5, 0), (.2, -.8), (-.05, -1), (-.3, -.7)]
        d.polygon(P(pr), fill=c + (255,)); d.polygon(P(pr[4:] + pr[:1]), fill=mix(c, (0, 0, 0), .22) + (255,)); d.line(P([(-.62, 0), (.5, 0)]), fill=mix(c, (60, 36, 18), .6) + (255,), width=S)
    riempi(im.resize((256, 256), Image.LANCZOS)).save(f'{OUT}/foglie.webp', quality=82, alpha_quality=85, method=6, exact=True)

def prato():
    """prato: la foto del sottobosco erboso portata al verde caldo di montagna, con fili d'erba disegnati sopra (si ripete senza cuciture)"""
    r = random.Random(9); N = 1024; b = Image.open(f'{TEX}/forest_d.webp').convert('RGB').resize((N, N)); a = np.asarray(b).astype(np.float32) / 255
    L = a.mean(2, keepdims=True); m = L.mean(); k = np.clip((L - m) * 1.15 + m, 0, 1) / m
    verde = np.clip((a[..., 1:2] - a[..., 0:1]) * 6 + .55, 0, 1); a = np.clip(k * (np.array([.47, .475, .2]) * verde + np.array([.56, .48, .29]) * (1 - verde)), 0, 1)
    S = 2; im = Image.fromarray(np.uint8(a * 255)).resize((N * S, N * S), Image.BICUBIC); d = ImageDraw.Draw(im); W = N * S
    for _ in range(15000):
        x, y, an, l = r.random() * W, r.random() * W, r.random() * 6.28, r.uniform(12, 34) * S / 2; t = r.random(); c = mix((70, 84, 30), (164, 172, 84), t) if r.random() < .84 else (184, 164, 104)
        for ox in ((0,) if 80 < x < W - 80 else (-W, 0, W)):
            for oy in ((0,) if 80 < y < W - 80 else (-W, 0, W)): d.line([x + ox, y + oy, x + ox + math.cos(an) * l, y + oy + math.sin(an) * l], fill=c, width=S)
    im.resize((N, N), Image.LANCZOS).save(f'{OUT}/prato.webp', quality=78, method=6)

if __name__ == '__main__':
    if sys.argv[1:] and sys.argv[1] == 'lontani':   # sagome fotografate da tools/natura-lontani.js: colore sotto la trasparenza e webp
        for f in sys.argv[2:]: riempi(Image.open(f).convert('RGBA')).save(f"{OUT}/{os.path.basename(f)[:-4]}.webp", quality=82, alpha_quality=85, method=6, exact=True)
        sys.exit()
    os.makedirs(OUT, exist_ok=True); from multiprocessing import Pool
    with Pool(4) as p: p.map(specie, ['abete', 'abete-neve', 'larice', 'faggio', 'quercia'])
    erba(); foglie(); prato()
