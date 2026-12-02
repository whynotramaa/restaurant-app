#!/usr/bin/env python3
import json, math, os, random, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'food')
SEED = os.path.join(ROOT, '..', '..', 'packages', 'core', 'src', 'seed.ts')
W = 512
TAU = math.pi * 2


def slug(n):
    return re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')


def rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def hexc(c):
    return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v)))) for v in c)


def tone(h, k):
    return hexc([v + (255 - v) * k if k > 0 else v * (1 + k) for v in rgb(h)])


def smooth(pts):
    n = len(pts)
    d = f'M{pts[0][0]:.1f},{pts[0][1]:.1f}'
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f'C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}'
    return d + 'Z'


def openpath(pts):
    d = f'M{pts[0][0]:.1f},{pts[0][1]:.1f}'
    for i in range(len(pts) - 1):
        p0 = pts[max(i - 1, 0)]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[min(i + 2, len(pts) - 1)]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f'C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}'
    return d


FX = {
    'wet': dict(freq=0.013, amt=0.07, spec=0.75, exp=30, scale=2.5, octaves=2),
    'glaze': dict(freq=0.016, amt=0.06, spec=1.1, exp=40, scale=3, octaves=2),
    'dry': dict(freq=0.07, amt=0.28, spec=0.22, exp=12, scale=2),
    'crisp': dict(freq=0.06, amt=0.34, spec=0.35, exp=14, scale=3, disp=7),
    'chunk': dict(freq=0.05, amt=0.3, spec=0.55, exp=18, scale=3, disp=5),
    'soft': dict(freq=0.02, amt=0.04, spec=0.5, exp=36, scale=1.5, octaves=2),
    'grain': dict(freq=0.22, amt=0.22, spec=0.2, exp=10, scale=1),
    'clay': dict(freq=0.11, amt=0.3, spec=0.18, exp=10, scale=2),
    'wood': dict(freq='0.005 0.09', amt=0.34, spec=0.12, exp=10, scale=1, octaves=4),
    'metal': dict(freq='0.9 0.02', amt=0.05, spec=0.25, exp=40, scale=1, octaves=2),
    'leaf': dict(freq=0.07, amt=0.22, spec=0.5, exp=20, scale=2),
}


class Scene:
    def __init__(self, seed):
        self.r = random.Random(seed)
        self.seed = seed % 97 + 1
        self.defs = []
        self.body = []
        self.n = 0
        self.made = set()

    def uid(self, p):
        self.n += 1
        return f'{p}{self.n}'

    def add(self, *xs):
        self.body.extend(xs)

    def fx(self, kind):
        if kind not in self.made:
            self.made.add(kind)
            p = FX[kind]
            amt = p['amt']
            seed = self.seed + len(self.made) * 13
            f = f'<filter id="{kind}" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">'
            src = 'SourceGraphic'
            if p.get('disp'):
                f += f'<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="{seed + 5}" result="dn"/><feDisplacementMap in="SourceGraphic" in2="dn" scale="{p["disp"]}" xChannelSelector="R" yChannelSelector="G" result="d"/>'
                src = 'd'
            f += f'<feTurbulence type="fractalNoise" baseFrequency="{p["freq"]}" numOctaves="{p.get("octaves", 3)}" seed="{seed}" result="n"/>'
            f += '<feColorMatrix in="n" type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1" result="g"/>'
            fn = f'type="linear" slope="{amt * 2:.3f}" intercept="{1 - amt:.3f}"'
            f += f'<feComponentTransfer in="g" result="gt"><feFuncR {fn}/><feFuncG {fn}/><feFuncB {fn}/></feComponentTransfer>'
            f += f'<feBlend in="{src}" in2="gt" mode="multiply" result="m"/><feComposite in="m" in2="{src}" operator="in" result="t"/>'
            if p['spec']:
                f += f'<feSpecularLighting in="n" surfaceScale="{p["scale"]}" specularConstant="{p["spec"]}" specularExponent="{p["exp"]}" lighting-color="#fff6e8" result="sp"><feDistantLight azimuth="235" elevation="50"/></feSpecularLighting>'
                f += f'<feComposite in="sp" in2="{src}" operator="in" result="spi"/><feComposite in="t" in2="spi" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0"/>'
            f += '</filter>'
            self.defs.append(f)
        return f'url(#{kind})'

    def radial(self, base, hi=0.3, lo=-0.3, cx=0.38, cy=0.34, r=0.72, mid=0.55):
        i = self.uid('r')
        self.defs.append(f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}"><stop offset="0" stop-color="{tone(base, hi)}"/><stop offset="{mid}" stop-color="{base}"/><stop offset="1" stop-color="{tone(base, lo)}"/></radialGradient>')
        return f'url(#{i})'

    def stops(self, stops, cx=0.5, cy=0.5, r=0.5):
        i = self.uid('s')
        self.defs.append(f'<radialGradient id="{i}" cx="{cx}" cy="{cy}" r="{r}">' + ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops) + '</radialGradient>')
        return f'url(#{i})'

    def linear(self, stops, x1=0, y1=0, x2=1, y2=1):
        i = self.uid('l')
        self.defs.append(f'<linearGradient id="{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>')
        return f'url(#{i})'

    def blob(self, cx, cy, rx, ry=None, j=0.12, n=10, rot=0.0):
        ry = ry or rx
        ca, sa = math.cos(rot), math.sin(rot)
        pts = []
        for k in range(n):
            a = TAU * k / n
            m = 1 + self.r.uniform(-j, j)
            x, y = math.cos(a) * rx * m, math.sin(a) * ry * m
            pts.append((cx + x * ca - y * sa, cy + x * sa + y * ca))
        return smooth(pts)

    def scatter(self, cx, cy, r, n, gap, tries=60):
        out = []
        for _ in range(n):
            for _ in range(tries):
                a = self.r.uniform(0, TAU)
                d = math.sqrt(self.r.random()) * r
                p = (cx + math.cos(a) * d, cy + math.sin(a) * d)
                if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > gap * gap for q in out):
                    out.append(p)
                    break
        return out

    def svg(self):
        base = ('<filter id="shadow" x="-25%" y="-25%" width="150%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="11"/><feOffset dx="5" dy="15" result="o"/>'
                '<feComponentTransfer in="o" result="s"><feFuncA type="linear" slope="0.5"/></feComponentTransfer><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
                '<filter id="contact" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="3.2"/><feOffset dx="2" dy="4" result="o"/>'
                '<feComponentTransfer in="o" result="s"><feFuncA type="linear" slope="0.45"/></feComponentTransfer><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
                '<filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>'
                '<filter id="haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>')
        return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{W}" viewBox="0 0 {W} {W}"><defs>{base}{"".join(self.defs)}</defs>{"".join(self.body)}</svg>'

    def arc(self, cx, cy, r, a0, a1, color='#ffffff', width=3, op=0.5):
        x0, y0 = cx + math.cos(math.radians(a0)) * r, cy + math.sin(math.radians(a0)) * r
        x1, y1 = cx + math.cos(math.radians(a1)) * r, cy + math.sin(math.radians(a1)) * r
        big = 1 if (a1 - a0) % 360 > 180 else 0
        self.add(f'<path d="M{x0:.1f},{y0:.1f} A{r:.1f},{r:.1f} 0 {big} 1 {x1:.1f},{y1:.1f}" stroke="{color}" stroke-width="{width}" stroke-opacity="{op}" fill="none" stroke-linecap="round" filter="url(#blur)"/>')

    def bowl(self, cx, cy, r, kind='steel', glaze='#efe8dc'):
        pal = {
            'steel': ('#eef0f2', '#8d939a', '#dfe2e5', '#71777e', '#b9bdc2'),
            'copper': ('#f6c08c', '#a2552a', '#e7975a', '#6e3214', '#c4743c'),
            'brass': ('#f5dc93', '#a37a2a', '#e6be63', '#6f4f12', '#c99b45'),
            'iron': ('#5b5d61', '#1c1d1f', '#3d3f43', '#121314', '#2b2c2f'),
        }
        if kind in pal:
            a, b, c, d, inner = pal[kind]
            rim = self.linear([(0, a), (0.35, b), (0.6, c), (1, d)], 0, 0, 1, 1)
            self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{rim}" filter="url(#shadow)"/>')
            self.add(f'<g filter="{self.fx("metal")}"><circle cx="{cx}" cy="{cy}" r="{r * 0.9:.1f}" fill="{self.radial(inner, -0.15, 0.2, 0.5, 0.5, 0.6)}"/></g>')
        else:
            g = {'clay': '#b0603a', 'slate': '#33363b', 'cream': '#efe8dc', 'white': '#f7f6f3', 'black': '#202124', 'blue': '#2f4f6f', 'glaze': glaze}[kind]
            self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.radial(g, 0.18, -0.25)}" filter="url(#shadow)"/>')
            if kind == 'clay':
                self.add(f'<g filter="{self.fx("clay")}"><circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.radial(g, 0.1, -0.3)}"/></g>')
            self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.9:.1f}" fill="{self.radial(tone(g, -0.08), -0.12, 0.08, 0.5, 0.5, 0.6)}"/>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.9:.1f}" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="{r * 0.035:.1f}" filter="url(#blur)"/>')
        self.arc(cx, cy, r * 0.955, 195, 285, '#ffffff', r * 0.03, 0.55)
        self.arc(cx, cy, r * 0.955, 20, 70, '#ffffff', r * 0.015, 0.18)
        return r * 0.86

    def plate(self, cx, cy, r, color='#f1ede5'):
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.radial(color, 0.25, -0.12, 0.4, 0.35, 0.75)}" filter="url(#shadow)"/>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.72:.1f}" fill="{self.radial(tone(color, -0.05), -0.05, 0.06, 0.5, 0.5, 0.6)}"/>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.72:.1f}" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="3" filter="url(#blur)"/>')
        self.arc(cx, cy, r * 0.86, 200, 280, '#ffffff', r * 0.025, 0.5)
        return r * 0.7

    def thali(self, cx, cy, r):
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.linear([(0, "#f2f3f5"), (0.4, "#9aa0a6"), (0.7, "#e1e3e6"), (1, "#7b8188")])}" filter="url(#shadow)"/>')
        self.add(f'<g filter="{self.fx("metal")}"><circle cx="{cx}" cy="{cy}" r="{r * 0.93:.1f}" fill="{self.radial("#c3c7cc", 0.12, -0.12, 0.45, 0.4, 0.8)}"/></g>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.93:.1f}" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="3" filter="url(#blur)"/>')
        self.arc(cx, cy, r * 0.965, 200, 290, '#ffffff', 4, 0.6)
        return r * 0.9

    def board(self, cx, cy, w, h, rot=0, color='#8b5a33'):
        self.add(f'<g transform="rotate({rot} {cx} {cy})"><g filter="url(#shadow)"><rect x="{cx - w / 2}" y="{cy - h / 2}" width="{w}" height="{h}" rx="{min(w, h) * 0.12:.1f}" fill="{color}"/></g>'
                 f'<g filter="{self.fx("wood")}"><rect x="{cx - w / 2}" y="{cy - h / 2}" width="{w}" height="{h}" rx="{min(w, h) * 0.12:.1f}" fill="{self.linear([(0, tone(color, 0.18)), (1, tone(color, -0.18))], 0, 0, 0, 1)}"/></g></g>')

    def round_board(self, cx, cy, r, color='#8b5a33'):
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}" filter="url(#shadow)"/>')
        self.add(f'<g filter="{self.fx("wood")}"><circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.radial(color, 0.15, -0.2)}"/></g>')
        self.arc(cx, cy, r * 0.97, 200, 280, '#ffffff', 3, 0.3)
        return r * 0.9

    def leaf_plate(self, cx, cy, r):
        pts = []
        for k in range(28):
            a = TAU * k / 28
            m = 1 + (0.06 if k % 2 else -0.02) + self.r.uniform(-0.02, 0.02)
            pts.append((cx + math.cos(a) * r * m, cy + math.sin(a) * r * m))
        self.add(f'<path d="{smooth(pts)}" fill="#4f6d2c" filter="url(#shadow)"/>')
        self.add(f'<g filter="{self.fx("leaf")}"><path d="{smooth(pts)}" fill="{self.radial("#6f8f3e", 0.15, -0.25)}"/>' + ''.join(
            f'<path d="M{cx},{cy} L{cx + math.cos(TAU * k / 7 + 0.3) * r:.1f},{cy + math.sin(TAU * k / 7 + 0.3) * r:.1f}" stroke="#a9c27a" stroke-opacity="0.35" stroke-width="2"/>' for k in range(7)) + '</g>')
        return r * 0.9

    def glass(self, cx, cy, r):
        self.add(f'<ellipse cx="{cx + 8}" cy="{cy + 16}" rx="{r}" ry="{r * 0.96:.1f}" fill="#000" opacity="0.28" filter="url(#haze)"/>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.stops([(0, "#ffffff", 0.05), (0.8, "#ffffff", 0.1), (1, "#ffffff", 0.35)])}" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2.5"/>')
        return r * 0.86

    def glass_top(self, cx, cy, r):
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r * 0.86:.1f}" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>')
        self.arc(cx, cy, r * 0.93, 190, 275, '#ffffff', 5, 0.75)
        self.arc(cx, cy, r * 0.93, 10, 60, '#ffffff', 3, 0.3)

    def cup(self, cx, cy, r, saucer='#f4f2ee', body='#f6f4f0'):
        self.plate(cx, cy, r * 1.5, saucer)
        hx = cx + r * 1.02
        self.add(f'<rect x="{hx - r * 0.1:.1f}" y="{cy - r * 0.16:.1f}" width="{r * 0.5:.1f}" height="{r * 0.32:.1f}" rx="{r * 0.16:.1f}" fill="{self.radial(body, 0.2, -0.2)}" filter="url(#contact)"/>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{self.radial(body, 0.2, -0.2)}" filter="url(#contact)"/>')
        self.arc(cx, cy, r * 0.96, 200, 280, '#ffffff', 3, 0.6)
        return r * 0.84

    def liquid(self, cx, cy, r, col, fx='soft'):
        self.add(f'<g filter="{self.fx(fx)}"><circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="{self.radial(col, 0.18, -0.22, 0.45, 0.42, 0.7)}"/></g>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="none" stroke="#000" stroke-opacity="0.25" stroke-width="{r * 0.07:.1f}" filter="url(#blur)"/>')
        self.sheen(cx, cy, r, 0.25)

    def gravy(self, cx, cy, r, col, oil=True, fx='wet'):
        spots = ''
        if oil:
            for x, y in self.scatter(cx, cy, r * 0.85, 9, r * 0.12):
                spots += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{self.r.uniform(3, r * 0.06):.1f}" fill="{tone(col, 0.35)}" opacity="0.45"/>'
        self.add(f'<g filter="{self.fx(fx)}"><circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="{self.radial(col, 0.2, -0.28, 0.42, 0.4, 0.75)}"/>{spots}</g>')
        self.add(f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="none" stroke="#000" stroke-opacity="0.3" stroke-width="{r * 0.06:.1f}" filter="url(#blur)"/>')
        self.sheen(cx, cy, r)

    def sheen(self, cx, cy, r, op=0.2):
        x, y = cx - r * 0.38, cy - r * 0.42
        self.add(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r * 0.34:.1f}" ry="{r * 0.12:.1f}" fill="#fff" opacity="{op}" filter="url(#haze)" transform="rotate(-38 {x:.1f} {y:.1f})"/>')

    def swirl(self, cx, cy, r, col='#fbf3e3', w=5, turns=2.2):
        pts = []
        for k in range(40):
            t = k / 39
            a = t * TAU * turns + self.r.uniform(-0.05, 0.05)
            d = r * (0.08 + 0.85 * t)
            pts.append((cx + math.cos(a) * d, cy + math.sin(a) * d))
        d = openpath(pts)
        self.add(f'<g filter="{self.fx("soft")}"><path d="{d}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round" opacity="0.92"/><path d="{d}" stroke="#ffffff" stroke-width="{w * 0.35:.1f}" fill="none" stroke-linecap="round" opacity="0.6" transform="translate(-1 -1)"/></g>')

    def chunks(self, cx, cy, r, n, col, size, j=0.22, char=0.0, gap=None, fx='chunk'):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, gap or size * 1.25):
            s = size * self.r.uniform(0.8, 1.15)
            rot = self.r.uniform(0, TAU)
            out += f'<path d="{self.blob(x, y, s, s * self.r.uniform(0.7, 0.95), j, 9, rot)}" fill="{self.radial(col, 0.28, -0.35)}"/>'
            for _ in range(int(char * 5)):
                a, d = self.r.uniform(0, TAU), self.r.uniform(0, s * 0.7)
                out += f'<path d="{self.blob(x + math.cos(a) * d, y + math.sin(a) * d, s * self.r.uniform(0.1, 0.22), None, 0.3, 7)}" fill="#2e1709" opacity="{self.r.uniform(0.45, 0.8):.2f}"/>'
            out += f'<ellipse cx="{x - s * 0.3:.1f}" cy="{y - s * 0.35:.1f}" rx="{s * 0.28:.1f}" ry="{s * 0.12:.1f}" fill="#fff" opacity="0.22" transform="rotate(-35 {x - s * 0.3:.1f} {y - s * 0.35:.1f})"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx(fx)}">{out}</g></g>')

    def cubes(self, cx, cy, r, n, col, size, char=0.0, gap=None):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, gap or size * 1.35):
            s = size * self.r.uniform(0.85, 1.1)
            rot = self.r.uniform(0, 90)
            out += f'<g transform="rotate({rot:.0f} {x:.1f} {y:.1f})"><rect x="{x - s / 2:.1f}" y="{y - s / 2:.1f}" width="{s:.1f}" height="{s:.1f}" rx="{s * 0.18:.1f}" fill="{self.radial(col, 0.25, -0.25)}"/>'
            if char:
                out += f'<rect x="{x - s / 2:.1f}" y="{y - s / 2:.1f}" width="{s:.1f}" height="{s:.1f}" rx="{s * 0.18:.1f}" fill="none" stroke="#6b3412" stroke-opacity="{char:.2f}" stroke-width="{s * 0.12:.1f}"/>'
                for _ in range(3):
                    out += f'<circle cx="{x + self.r.uniform(-s, s) * 0.35:.1f}" cy="{y + self.r.uniform(-s, s) * 0.35:.1f}" r="{s * 0.08:.1f}" fill="#3a1d0b" opacity="{char:.2f}"/>'
            out += '</g>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("chunk")}">{out}</g></g>')

    def balls(self, cx, cy, r, n, col, size, gloss=0.5, gap=None):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, gap or size * 1.9):
            s = size * self.r.uniform(0.9, 1.1)
            out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s:.1f}" fill="{self.radial(col, 0.3, -0.45, 0.36, 0.32, 0.75)}"/>'
            out += f'<ellipse cx="{x - s * 0.35:.1f}" cy="{y - s * 0.4:.1f}" rx="{s * 0.3:.1f}" ry="{s * 0.16:.1f}" fill="#fff" opacity="{gloss}" transform="rotate(-35 {x - s * 0.35:.1f} {y - s * 0.4:.1f})"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("soft")}">{out}</g></g>')

    def rice(self, cx, cy, r, colors, n=520, base='#eee5d2', mound=True):
        shape = self.blob(cx, cy, r, r * 0.95, 0.07, 14) if mound else f'M{cx - r},{cy}a{r},{r} 0 1,0 {2 * r},0a{r},{r} 0 1,0 {-2 * r},0'
        out = f'<path d="{shape}" fill="{self.radial(base, 0.15, -0.25)}"/>'
        for _ in range(n):
            a = self.r.uniform(0, TAU)
            d = math.sqrt(self.r.random()) * r * 0.97
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
            rot = self.r.uniform(0, 180)
            col = self.r.choices([c for c, _ in colors], [w for _, w in colors])[0]
            shade = 0.15 - 0.3 * (d / r)
            out += f'<ellipse cx="{x + 0.8:.1f}" cy="{y + 1.3:.1f}" rx="6.4" ry="2.2" fill="#000" opacity="0.16" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
            out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="6.4" ry="2.3" fill="{tone(col, shade)}" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
            out += f'<ellipse cx="{x - 1:.1f}" cy="{y - 0.6:.1f}" rx="3.2" ry="0.8" fill="#fff" opacity="0.4" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("grain")}">{out}</g></g>')

    def noodles(self, cx, cy, r, col, n=70, w=5.5, base=None):
        out = f'<circle cx="{cx}" cy="{cy}" r="{r:.1f}" fill="{tone(base or col, -0.45)}"/>'
        for _ in range(n):
            a = self.r.uniform(0, TAU)
            d = math.sqrt(self.r.random()) * r * 0.8
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
            h = self.r.uniform(0, TAU)
            pts = []
            for _ in range(6):
                pts.append((x, y))
                h += self.r.uniform(-1.1, 1.1)
                x += math.cos(h) * r * 0.16
                y += math.sin(h) * r * 0.16
                if (x - cx) ** 2 + (y - cy) ** 2 > (r * 0.95) ** 2:
                    break
            if len(pts) < 3:
                continue
            p = openpath(pts)
            out += f'<path d="{p}" stroke="{tone(col, -0.4)}" stroke-width="{w + 2}" fill="none" stroke-linecap="round" opacity="0.7"/><path d="{p}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round"/><path d="{p}" stroke="#fff" stroke-width="{w * 0.25:.1f}" fill="none" stroke-linecap="round" opacity="0.45" transform="translate(-1 -1)"/>'
        self.add(f'<g filter="{self.fx("glaze")}"><g clip-path="url(#{self.clip(cx, cy, r)})">{out}</g></g>')

    def clip(self, cx, cy, r):
        i = self.uid('c')
        self.defs.append(f'<clipPath id="{i}"><circle cx="{cx}" cy="{cy}" r="{r:.1f}"/></clipPath>')
        return i

    def momo(self, x, y, s, col='#efe4cf', edge=None, rot=None):
        rot = self.r.uniform(0, TAU) if rot is None else rot
        edge = edge or tone(col, -0.22)
        g = self.stops([(0, tone(col, 0.4), 1), (0.6, col, 1), (1, edge, 1)], 0.42, 0.4, 0.62)
        kx, ky = x + math.cos(rot) * s * 0.1, y + math.sin(rot) * s * 0.1
        out = f'<path d="{self.blob(x, y, s, s * 0.95, 0.05, 12, rot)}" fill="{g}"/>'
        for i in range(11):
            a = TAU * i / 11 + rot
            px, py = x + math.cos(a) * s * 0.9, y + math.sin(a) * s * 0.9
            qx, qy = x + math.cos(a + 0.55) * s * 0.55, y + math.sin(a + 0.55) * s * 0.55
            out += f'<path d="M{px:.1f},{py:.1f} Q{qx:.1f},{qy:.1f} {kx:.1f},{ky:.1f}" stroke="{tone(col, -0.38)}" stroke-width="{s * 0.07:.1f}" fill="none" stroke-linecap="round" opacity="0.45"/>'
            out += f'<path d="M{px:.1f},{py:.1f} Q{qx:.1f},{qy:.1f} {kx:.1f},{ky:.1f}" stroke="{tone(col, 0.5)}" stroke-width="{s * 0.04:.1f}" fill="none" stroke-linecap="round" opacity="0.55" transform="translate(-1.5 -1.5)"/>'
        out += f'<circle cx="{kx:.1f}" cy="{ky:.1f}" r="{s * 0.13:.1f}" fill="{self.radial(col, 0.3, -0.25)}"/>'
        out += f'<ellipse cx="{x - s * 0.38:.1f}" cy="{y - s * 0.38:.1f}" rx="{s * 0.26:.1f}" ry="{s * 0.11:.1f}" fill="#fff" opacity="0.4" transform="rotate(-40 {x - s * 0.38:.1f} {y - s * 0.38:.1f})" filter="url(#blur)"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("soft")}">{out}</g></g>')

    def momos(self, cx, cy, r, n, size, col='#efe4cf', edge=None):
        for x, y in self.scatter(cx, cy, r, n, size * 1.75):
            self.momo(x, y, size * self.r.uniform(0.92, 1.05), col, edge)

    def flat(self, x, y, rx, ry, rot, col, spots=20, spot='#5a3216', fx='dry', edge=None):
        g = self.stops([(0, tone(col, 0.25), 1), (0.7, col, 1), (1, edge or tone(col, -0.3), 1)], 0.45, 0.42, 0.6)
        out = f'<path d="{self.blob(x, y, rx, ry, 0.07, 12, math.radians(rot))}" fill="{g}"/>'
        for _ in range(spots):
            a = self.r.uniform(0, TAU)
            d = math.sqrt(self.r.random()) * 0.82
            px, py = x + math.cos(a) * rx * d, y + math.sin(a) * ry * d
            pr = self.r.uniform(3, 9)
            out += f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{pr + 2.2:.1f}" fill="{tone(col, 0.35)}" opacity="0.45"/>'
            out += f'<path d="{self.blob(px, py, pr, pr * 0.8, 0.3, 7)}" fill="{spot}" opacity="{self.r.uniform(0.45, 0.85):.2f}"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx(fx)}">{out}</g></g>')

    def specks(self, cx, cy, r, n, col, size=2.0, long=1.0, op=0.9):
        out = ''
        for _ in range(n):
            a = self.r.uniform(0, TAU)
            d = math.sqrt(self.r.random()) * r
            x, y = cx + math.cos(a) * d, cy + math.sin(a) * d
            out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{size * long:.1f}" ry="{size:.1f}" fill="{col}" opacity="{op}" transform="rotate({self.r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>'
        self.add(out)

    def coriander(self, cx, cy, r, n=10, size=7):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, size * 1.4):
            rot = self.r.uniform(0, TAU)
            col = self.r.choice(['#3d7a26', '#4f9232', '#5ea33b'])
            for k in range(3):
                a = rot + k * 2.1
                out += f'<circle cx="{x + math.cos(a) * size * 0.55:.1f}" cy="{y + math.sin(a) * size * 0.55:.1f}" r="{size * 0.62:.1f}" fill="{col}"/>'
            out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size * 0.3:.1f}" fill="{tone(col, 0.25)}"/>'
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("leaf")}">{out}</g></g>')

    def leaf(self, x, y, s, rot, col='#3f8f3a', curry=False):
        L, Wd = s, s * (0.36 if curry else 0.5)
        d = f'M{-L:.1f},0 C{-L * 0.4:.1f},{-Wd:.1f} {L * 0.4:.1f},{-Wd:.1f} {L:.1f},0 C{L * 0.4:.1f},{Wd:.1f} {-L * 0.4:.1f},{Wd:.1f} {-L:.1f},0Z'
        veins = ''.join(f'<path d="M{t * L:.1f},0 L{(t + 0.25) * L:.1f},{side * Wd * 0.6:.1f}" stroke="{tone(col, 0.35)}" stroke-width="1" opacity="0.6"/>' for t in (-0.5, -0.15, 0.2) for side in (-1, 1))
        self.add(f'<g filter="url(#contact)" transform="translate({x:.1f} {y:.1f}) rotate({rot:.0f})"><g filter="{self.fx("leaf")}"><path d="{d}" fill="{self.radial(col, 0.25, -0.3)}"/><path d="M{-L:.1f},0 L{L * 0.9:.1f},0" stroke="{tone(col, 0.4)}" stroke-width="1.4" opacity="0.7"/>{veins}</g></g>')

    def leaves(self, cx, cy, r, n, size, col='#3f8f3a', curry=False):
        for x, y in self.scatter(cx, cy, r, n, size * 1.2):
            self.leaf(x, y, size * self.r.uniform(0.85, 1.1), self.r.uniform(0, 360), col, curry)

    def rings(self, cx, cy, r, n, col='#b5678c', size=14, w=3):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, size * 1.2):
            s = size * self.r.uniform(0.7, 1.2)
            out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{s:.1f}" ry="{s * 0.82:.1f}" fill="none" stroke="{col}" stroke-width="{w}" transform="rotate({self.r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/><ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{s - w * 0.9:.1f}" ry="{s * 0.82 - w * 0.9:.1f}" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="1.2"/>'
        self.add(f'<g filter="url(#contact)">{out}</g>')

    def chilli_rings(self, cx, cy, r, n, col='#c8231a', size=6):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, size * 2.4):
            out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size:.1f}" fill="{tone(col, 0.45)}" stroke="{col}" stroke-width="{size * 0.45:.1f}"/><circle cx="{x + 1:.1f}" cy="{y:.1f}" r="1.2" fill="#f6e7b0"/>'
        self.add(f'<g filter="url(#contact)">{out}</g>')

    def lemon(self, x, y, s, rot=0, half=False):
        k = range(1, 5) if half else range(9)
        step = math.pi / 5 if half else TAU / 9
        segs = ''.join(f'<path d="M0,0 L{math.cos(step * i) * s * 0.82:.1f},{math.sin(step * i) * s * 0.82:.1f}" stroke="#fff8d8" stroke-width="1.6" opacity="0.8"/>' for i in k)
        disc = (lambda r, f: f'<path d="M{-r:.1f},0 A{r:.1f},{r:.1f} 0 0 0 {r:.1f},0Z" fill="{f}"/>') if half else (lambda r, f: f'<circle r="{r:.1f}" fill="{f}"/>')
        body = disc(s, '#efc41c') + disc(s * 0.86, '#fbf3c8') + disc(s * 0.8, self.radial('#f6dd5c', 0.3, -0.1)) + segs + f'<circle r="{s * 0.12:.1f}" fill="#fff8d8"/>'
        self.add(f'<g filter="url(#contact)" transform="translate({x:.1f} {y:.1f}) rotate({rot})"><g filter="{self.fx("soft")}">{body}</g></g>')

    def fried_onion(self, cx, cy, r, n=22):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, 6):
            h = self.r.uniform(0, TAU)
            pts = [(x, y)]
            for _ in range(3):
                h += self.r.uniform(-0.8, 0.8)
                pts.append((pts[-1][0] + math.cos(h) * 7, pts[-1][1] + math.sin(h) * 7))
            out += f'<path d="{openpath(pts)}" stroke="{self.r.choice(["#7a3f16", "#9a5520", "#5e2e0e"])}" stroke-width="3" fill="none" stroke-linecap="round"/>'
        self.add(f'<g filter="url(#contact)">{out}</g>')

    def butter(self, x, y, s):
        self.add(f'<ellipse cx="{x}" cy="{y}" rx="{s * 1.4:.1f}" ry="{s * 1.2:.1f}" fill="#ffe9a6" opacity="0.35" filter="url(#blur)"/>')
        self.add(f'<g filter="url(#contact)"><g filter="{self.fx("glaze")}"><rect x="{x - s / 2:.1f}" y="{y - s / 2:.1f}" width="{s}" height="{s}" rx="{s * 0.22:.1f}" fill="{self.radial("#f7e09a", 0.4, -0.15)}" transform="rotate(18 {x} {y})"/></g></g>')

    def nuts(self, cx, cy, r, n, kinds=('pista', 'almond')):
        out = ''
        for x, y in self.scatter(cx, cy, r, n, 7):
            k = self.r.choice(kinds)
            rot = self.r.uniform(0, 180)
            if k == 'pista':
                out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="5" ry="2.2" fill="{self.r.choice(["#8db23e", "#a7c552", "#6f9a33"])}" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
            elif k == 'almond':
                out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="7" ry="3.6" fill="#efdcb6" stroke="#b78552" stroke-width="1" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
            else:
                out += f'<path d="M{x - 6:.1f},{y:.1f} q6,-9 12,0" stroke="#eedab2" stroke-width="5" fill="none" stroke-linecap="round" transform="rotate({rot:.0f} {x:.1f} {y:.1f})"/>'
        self.add(f'<g filter="url(#contact)">{out}</g>')

    def side(self, x, y, r, col, kind='steel', extra=None):
        ir = self.bowl(x, y, r, kind)
        self.gravy(x, y, ir, col, oil=False, fx='soft' if col in ('#f4efe2', '#f1ead8') else 'wet')
        if extra:
            extra(x, y, ir)

    def skewer(self, x1, y1, x2, y2, pieces):
        n = len(pieces)
        self.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#c99b6a" stroke-width="6" stroke-linecap="round" filter="url(#contact)"/>')
        for i, (kind, col, s) in enumerate(pieces):
            t = (i + 1) / (n + 1)
            x, y = x1 + (x2 - x1) * t, y1 + (y2 - y1) * t
            if kind == 'cube':
                self.cubes(x, y, 1, 1, col, s, char=0.55, gap=1)
            elif kind == 'pepper':
                self.add(f'<g filter="url(#contact)"><path d="{self.blob(x, y, s * 0.7, s * 0.55, 0.15, 8, self.r.uniform(0, 3))}" fill="{self.radial(col, 0.3, -0.3)}"/></g>')
            elif kind == 'onion':
                self.add(f'<g filter="url(#contact)"><path d="{self.blob(x, y, s * 0.6, s * 0.45, 0.15, 8, self.r.uniform(0, 3))}" fill="{self.radial("#e7bfd0", 0.3, -0.2)}"/><path d="{self.blob(x, y, s * 0.4, s * 0.28, 0.1, 8)}" fill="none" stroke="#b5678c" stroke-width="1.5"/></g>')
            else:
                self.chunks(x, y, 1, 1, col, s, char=0.8, gap=1)


C = 256


def curry(s, col, vessel='copper', pieces=None, cream=False, butter=False, herbs=True, side=None, extra=None, r=196):
    cx, cy = (236, 270) if side else (C, C - 6)
    rr = r * (0.9 if side else 1)
    ir = s.bowl(cx, cy, rr, vessel)
    s.gravy(cx, cy, ir, col)
    if pieces:
        kind, pc, n, size = pieces
        if kind == 'chunk':
            s.chunks(cx, cy, ir * 0.72, n, pc, size, char=0.25)
        elif kind == 'cube':
            s.cubes(cx, cy, ir * 0.7, n, pc, size, char=0.3)
        elif kind == 'ball':
            s.balls(cx, cy, ir * 0.62, n, pc, size, 0.3)
        elif kind == 'pea':
            s.balls(cx, cy, ir * 0.8, n, pc, size, 0.35, gap=size * 2.05)
    if extra:
        extra(cx, cy, ir)
    if cream:
        s.swirl(cx, cy, ir * 0.55)
    if butter:
        s.butter(cx + ir * 0.1, cy - ir * 0.15, 26)
    if herbs:
        s.coriander(cx, cy, ir * 0.6, 9, 6.5)
    if side:
        side(s)


def raita(s):
    s.side(408, 112, 66, '#f4efe2', 'steel', lambda x, y, r: (s.specks(x, y, r * 0.7, 16, '#6b4a2a', 1.4, 1.8), s.coriander(x, y, r * 0.5, 3, 4.5)))


def achar(s, col='#cf4a24'):
    s.side(410, 110, 62, col, 'steel', lambda x, y, r: s.specks(x, y, r * 0.7, 30, '#f2d9a0', 1.2, 1.6, 0.7))


def green_chutney(s):
    s.side(410, 110, 62, '#4e8a35', 'steel')


def biryani(s, chunk, col='#8a3f1c', veg=False):
    ir = s.bowl(236, 272, 188, 'copper')
    s.rice(236, 272, ir * 0.98, [('#f8f3e6', 6), ('#f4c247', 2), ('#e68a2e', 1.2), ('#fbf8f0', 3)], 620)
    if veg:
        s.cubes(236, 272, ir * 0.7, 6, '#f1e7d0', 20, 0.3)
        s.balls(236, 272, ir * 0.8, 14, '#5d9a34', 5, 0.4, gap=12)
        s.cubes(236, 272, ir * 0.8, 10, '#e2762b', 9, gap=14)
    else:
        s.chunks(236, 272, ir * 0.62, chunk, col, 24, char=0.3)
    s.fried_onion(236, 272, ir * 0.8, 30)
    s.leaves(236, 272, ir * 0.6, 5, 13, '#3f8f3a')
    raita(s)


def thali(s, mains, rice='#f4efe4'):
    ir = s.thali(C, C, 222)
    s.rice(C - ir * 0.28, C + ir * 0.3, ir * 0.36, [('#f7f2e6', 8), ('#fbf8f1', 3)], 380)
    spots = [(C - ir * 0.42, C - ir * 0.38), (C + ir * 0.05, C - ir * 0.55), (C + ir * 0.5, C - ir * 0.3), (C + ir * 0.55, C + ir * 0.2), (C + ir * 0.25, C + ir * 0.6)]
    for (x, y), (col, add) in zip(spots, mains):
        s.side(x, y, ir * 0.25, col, 'steel', add)
    s.flat(C - ir * 0.62, C + ir * 0.0, ir * 0.22, ir * 0.22, 0, '#ecd8a6', 14, '#c9a35e')
    s.leaves(C - ir * 0.1, C + ir * 0.05, 10, 2, 12, '#2f6a22')


def dal(c='#e0a93a'):
    return (c, lambda x, y, r: None)


def glass_drink(s, col, ice=0, foam=None, lemon=False, mint=0, straw=None, bubbles=0, fx='soft', r=150, cream=False, extra=None):
    ir = s.glass(C, C, r)
    s.liquid(C, C, ir, col, fx)
    if foam:
        s.add(f'<g filter="{s.fx("soft")}"><circle cx="{C}" cy="{C}" r="{ir * 0.96:.1f}" fill="{s.radial(foam, 0.2, -0.15)}"/></g>')
        s.specks(C, C, ir * 0.9, 50, '#ffffff', 2.5, 1, 0.35)
    if cream:
        s.swirl(C, C, ir * 0.6, '#f7efe0', 7)
    for i in range(ice):
        a = TAU * i / max(ice, 1) + 0.6
        x, y = C + math.cos(a) * ir * 0.42, C + math.sin(a) * ir * 0.42
        sz = ir * 0.34
        s.add(f'<g transform="rotate({s.r.uniform(0, 90):.0f} {x:.1f} {y:.1f})"><rect x="{x - sz / 2:.1f}" y="{y - sz / 2:.1f}" width="{sz:.1f}" height="{sz:.1f}" rx="{sz * 0.2:.1f}" fill="#ffffff" fill-opacity="0.22" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2"/><rect x="{x - sz / 2 + 5:.1f}" y="{y - sz / 2 + 5:.1f}" width="{sz * 0.35:.1f}" height="{sz * 0.12:.1f}" rx="3" fill="#fff" opacity="0.6"/></g>')
    if bubbles:
        out = ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s.r.uniform(1.5, 4):.1f}" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="1"/>' for x, y in s.scatter(C, C, ir * 0.85, bubbles, 6))
        s.add(out)
    if lemon:
        s.lemon(C + ir * 0.3, C - ir * 0.35, ir * 0.32, 20)
    for i in range(mint):
        s.leaf(C - ir * 0.3 + i * 18, C + ir * 0.3 - i * 10, 22, 30 + i * 50, '#3f8f3a')
    if extra:
        extra(C, C, ir)
    s.glass_top(C, C, r)
    if straw:
        x, y = C - ir * 0.25, C + ir * 0.1
        x2, y2 = C + r * 1.12, C - r * 0.95
        s.add(f'<g filter="url(#contact)"><line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{tone(straw, -0.25)}" stroke-width="15" stroke-linecap="round"/><line x1="{x:.1f}" y1="{y:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{straw}" stroke-width="11" stroke-linecap="round"/><line x1="{x - 2:.1f}" y1="{y - 3:.1f}" x2="{x2 - 2:.1f}" y2="{y2 - 3:.1f}" stroke="#fff" stroke-opacity="0.55" stroke-width="2.5" stroke-linecap="round"/></g><circle cx="{x2:.1f}" cy="{y2:.1f}" r="4" fill="{tone(straw, -0.6)}"/>')
    for _ in range(10):
        a = s.r.uniform(math.radians(20), math.radians(160))
        x, y = C + math.cos(a) * r * 0.99, C + math.sin(a) * r * 0.99
        s.add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{s.r.uniform(1.5, 3.2):.1f}" fill="#fff" opacity="0.55"/>')


SHAPES = {
    'tumbler': (176, 146, 250, 22),
    'pint': (200, 146, 310, 22),
    'highball': (158, 148, 300, 18),
    'rocks': (210, 192, 150, 20),
    'tea': (160, 128, 220, 16),
    'kulhad': (220, 148, 220, 30),
    'cup': (170, 124, 160, 24),
    'steel': (122, 100, 214, 12),
    'brass': (300, 170, 170, 36),
}
BASE = 440


def width_at(wt, wb, top, bot, y):
    return wb + (wt - wb) * (bot - y) / (bot - top)


def vessel(cx, top, bot, wt, wb, r):
    return (f'M{cx - wt / 2:.1f},{top:.1f} L{cx - wb / 2:.1f},{bot - r:.1f} Q{cx - wb / 2:.1f},{bot:.1f} {cx - wb / 2 + r:.1f},{bot:.1f} '
            f'L{cx + wb / 2 - r:.1f},{bot:.1f} Q{cx + wb / 2:.1f},{bot:.1f} {cx + wb / 2:.1f},{bot - r:.1f} L{cx + wt / 2:.1f},{top:.1f}Z')


def side(s, stops):
    i = s.uid('h')
    s.defs.append(f'<linearGradient id="{i}" x1="0" y1="0" x2="1" y2="0">' + ''.join(f'<stop offset="{o}" stop-color="{c}" stop-opacity="{a}"/>' for o, c, a in stops) + '</linearGradient>')
    return f'url(#{i})'


def clip(s, d):
    i = s.uid('k')
    s.defs.append(f'<clipPath id="{i}"><path d="{d}"/></clipPath>')
    return f'url(#{i})'


def floor(s, cx, w):
    s.add(f'<ellipse cx="{cx + 6}" cy="{BASE + 8}" rx="{w / 2 + 26:.1f}" ry="16" fill="#000" opacity="0.3" filter="url(#haze)"/>')


def stand(s, col, shape='tumbler', fill=0.8, ice=0, foam=None, lemon=False, mint=0, straw=None, bubbles=0, cx=C, extra=None):
    wt, wb, h, r = SHAPES[shape]
    bot, top = BASE, BASE - h
    d = vessel(cx, top, bot, wt, wb, r)
    k = clip(s, d)
    floor(s, cx, wb)
    s.add(f'<path d="{d}" fill="#ffffff" fill-opacity="0.1"/>')
    level = bot - 14 - (h - 20) * fill
    lw = width_at(wt, wb, top, bot, level)
    if straw:
        x1, y1, x2, y2 = cx - wb * 0.12, bot - 30, cx + wt * 0.34, top - 96
        s.add(f'<g opacity="0.55" clip-path="{k}"><line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{straw}" stroke-width="13" stroke-linecap="round"/></g>')
    s.add(f'<g clip-path="{k}"><rect x="{cx - wt:.1f}" y="{level:.1f}" width="{wt * 2:.1f}" height="{bot - level + 2:.1f}" fill="{s.linear([(0, tone(col, 0.12)), (1, tone(col, -0.22))], 0, 0, 0, 1)}"/>'
          f'<rect x="{cx - wt:.1f}" y="{level:.1f}" width="{wt * 2:.1f}" height="{bot - level + 2:.1f}" fill="{side(s, [(0, "#000", 0.28), (0.25, "#000", 0), (0.7, "#fff", 0.08), (1, "#000", 0.32)])}"/></g>')
    if foam:
        fh = h * 0.12
        s.add(f'<g clip-path="{k}"><g filter="{s.fx("soft")}"><rect x="{cx - wt:.1f}" y="{level - fh:.1f}" width="{wt * 2:.1f}" height="{fh + 4:.1f}" fill="{s.linear([(0, tone(foam, 0.2)), (1, tone(foam, -0.08))], 0, 0, 0, 1)}"/></g></g>')
        level -= fh
        lw = width_at(wt, wb, top, bot, level)
        s.add(f'<ellipse cx="{cx}" cy="{level:.1f}" rx="{lw / 2 - 2:.1f}" ry="9" fill="{tone(foam, 0.3)}"/>')
    else:
        s.add(f'<ellipse cx="{cx}" cy="{level:.1f}" rx="{lw / 2 - 2:.1f}" ry="8" fill="{tone(col, 0.28)}" opacity="0.9"/>')
    for i in range(ice):
        sz = wb * (0.34 if shape != 'rocks' else 0.5)
        x = cx - wb * 0.22 + i * wb * 0.26 + s.r.uniform(-6, 6)
        y = level + 6 + (i % 2) * sz * 0.55
        s.add(f'<g clip-path="{k}" transform="rotate({s.r.uniform(-18, 18):.0f} {x:.1f} {y:.1f})"><rect x="{x - sz / 2:.1f}" y="{y - sz * 0.35:.1f}" width="{sz:.1f}" height="{sz:.1f}" rx="{sz * 0.18:.1f}" fill="#ffffff" fill-opacity="0.2" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2"/>'
              f'<rect x="{x - sz / 2 + 6:.1f}" y="{y - sz * 0.35 + 6:.1f}" width="{sz * 0.3:.1f}" height="{sz * 0.1:.1f}" rx="3" fill="#fff" opacity="0.55"/></g>')
    if bubbles:
        out = ''
        for _ in range(bubbles):
            y = s.r.uniform(level + 10, bot - 12)
            w = width_at(wt, wb, top, bot, y)
            out += f'<circle cx="{cx + s.r.uniform(-w / 2 + 12, w / 2 - 12):.1f}" cy="{y:.1f}" r="{s.r.uniform(1.4, 3.4):.1f}" fill="#fff" fill-opacity="0.15" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/>'
        s.add(out)
    for i in range(mint):
        s.leaf(cx - lw * 0.18 + i * 22, level + 4 - i * 6, 22, -60 + i * 50, '#3f8f3a')
    if extra:
        extra(cx, level, lw)
    if straw:
        x1, y1, x2, y2 = cx - wb * 0.12, level, cx + wt * 0.34, top - 96
        s.add(f'<g filter="url(#contact)"><line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{tone(straw, -0.25)}" stroke-width="15" stroke-linecap="round"/><line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{straw}" stroke-width="11" stroke-linecap="round"/></g>'
              f'<line x1="{x1 - 3:.1f}" y1="{y1:.1f}" x2="{x2 - 3:.1f}" y2="{y2:.1f}" stroke="#fff" stroke-opacity="0.5" stroke-width="2.5" stroke-linecap="round"/>')
    s.add(f'<ellipse cx="{cx}" cy="{bot - 8}" rx="{wb / 2 - 8:.1f}" ry="7" fill="#ffffff" opacity="0.22"/>')
    s.add(f'<path d="{d}" fill="none" stroke="#1a1a1a" stroke-opacity="0.22" stroke-width="5"/><path d="{d}" fill="none" stroke="#ffffff" stroke-opacity="0.7" stroke-width="2.5"/>')
    hx = cx - wt / 2 + 16
    s.add(f'<path d="M{hx:.1f},{top + 22:.1f} L{cx - wb / 2 + 14:.1f},{bot - 30:.1f}" stroke="#fff" stroke-opacity="0.55" stroke-width="9" stroke-linecap="round" filter="url(#blur)"/>'
          f'<path d="M{cx + wt / 2 - 14:.1f},{top + 30:.1f} L{cx + wb / 2 - 12:.1f},{bot - 46:.1f}" stroke="#fff" stroke-opacity="0.3" stroke-width="4" stroke-linecap="round" filter="url(#blur)"/>')
    s.add(f'<ellipse cx="{cx}" cy="{top}" rx="{wt / 2:.1f}" ry="11" fill="none" stroke="#1a1a1a" stroke-opacity="0.2" stroke-width="5"/><ellipse cx="{cx}" cy="{top}" rx="{wt / 2:.1f}" ry="11" fill="none" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2.5"/>')
    if lemon:
        lx, ly, lr = cx + wt / 2 - 8, top + 4, 40
        s.add(f'<g filter="url(#contact)" transform="rotate(-18 {lx:.1f} {ly:.1f})"><ellipse cx="{lx:.1f}" cy="{ly:.1f}" rx="{lr * 0.32:.1f}" ry="{lr:.1f}" fill="#e9c23a"/><ellipse cx="{lx:.1f}" cy="{ly:.1f}" rx="{lr * 0.22:.1f}" ry="{lr * 0.88:.1f}" fill="#f6eaa0"/>'
              f'<path d="M{lx:.1f},{ly - lr * 0.8:.1f} V{ly + lr * 0.8:.1f}" stroke="#e7d47a" stroke-width="2"/></g>')


def opaque(s, cx, top, bot, wt, wb, r, body, rim, fx=None):
    d = vessel(cx, top, bot, wt, wb, r)
    floor(s, cx, wb)
    s.add(f'<path d="{d}" fill="{s.linear([(0, tone(body, -0.25)), (0.3, tone(body, 0.12)), (0.55, body), (1, tone(body, -0.35))], 0, 0, 1, 0)}"/>')
    if fx:
        s.add(f'<g filter="{s.fx(fx)}"><path d="{d}" fill="{body}" opacity="0.5"/></g>')
    s.add(f'<path d="M{cx - wt / 2 + 18:.1f},{top + 24:.1f} L{cx - wb / 2 + 16:.1f},{bot - 30:.1f}" stroke="#fff" stroke-opacity="0.3" stroke-width="8" stroke-linecap="round" filter="url(#blur)"/>')
    s.add(f'<ellipse cx="{cx}" cy="{top}" rx="{wt / 2:.1f}" ry="14" fill="{rim}"/>')
    return d


def cupped(s, col, shape, body, rim, fx=None, cx=C, foam=True, base=None):
    wt, wb, h, r = SHAPES[shape]
    bot = base or BASE
    top = bot - h
    opaque(s, cx, top, bot, wt, wb, r, body, rim, fx)
    s.add(f'<ellipse cx="{cx}" cy="{top + 2}" rx="{wt / 2 - 9:.1f}" ry="9" fill="{s.radial(col, 0.25, -0.15, 0.5, 0.5, 0.6)}"/>')
    if foam:
        s.specks(cx, top + 2, wt / 2 - 24, 18, tone(col, 0.4), 2.4, 1, 0.5)
    return top


def drink(s, n):
    if 'chiya' in n:
        cupped(s, '#b8854f', 'kulhad', '#b0603a', '#8c4526', 'clay')
    elif 'aila' in n:
        cupped(s, '#ece6d6', 'cup', '#a9572f', '#874122', 'clay', foam=False)
    elif 'chhyang' in n:
        top = cupped(s, '#ece6d4', 'brass', '#d4a84a', '#9e7424', 'metal', foam=False)
        s.specks(C, top + 2, 110, 30, '#f8f4ea', 2.5, 1.8, 0.7)
    elif 'filter coffee' in n:
        opaque(s, C, BASE - 70, BASE, 290, 230, 18, '#c3c8cd', '#8d939a', 'metal')
        s.add(f'<ellipse cx="{C}" cy="{BASE - 70}" rx="132" ry="11" fill="#6f757b"/>')
        cupped(s, '#c08a58', 'steel', '#cfd3d7', '#9aa0a6', 'metal', base=BASE - 62)
    elif 'tongba' in n:
        top = BASE - 250
        opaque(s, C, top, BASE, 168, 168, 14, '#7a4622', '#5a3015', 'wood')
        for y in (top + 18, BASE - 22, (top + BASE) / 2):
            s.add(f'<rect x="{C - 86}" y="{y - 7:.1f}" width="172" height="14" rx="5" fill="{s.linear([(0, "#8a6a22"), (0.35, "#f2d27a"), (1, "#7a5a18")], 0, 0, 1, 0)}"/>')
        s.add(f'<ellipse cx="{C}" cy="{top}" rx="78" ry="12" fill="#c9a46a"/>')
        s.add(f'<g filter="url(#contact)"><line x1="{C + 18}" y1="{top + 4}" x2="{C + 58}" y2="{top - 110}" stroke="#b58e4a" stroke-width="14" stroke-linecap="round"/><line x1="{C + 15}" y1="{top + 4}" x2="{C + 55}" y2="{top - 110}" stroke="#e5c787" stroke-width="4" stroke-linecap="round"/></g>')
    elif 'coke' in n:
        top, w = BASE - 270, 150
        floor(s, C, w)
        d = f'M{C - w / 2},{top + 26} Q{C - w / 2},{top + 8} {C - w / 2 + 14},{top} H{C + w / 2 - 14} Q{C + w / 2},{top + 8} {C + w / 2},{top + 26} V{BASE - 18} Q{C + w / 2},{BASE} {C + w / 2 - 14},{BASE} H{C - w / 2 + 14} Q{C - w / 2},{BASE} {C - w / 2},{BASE - 18}Z'
        s.add(f'<path d="{d}" fill="{s.linear([(0, "#7a0a1a"), (0.28, "#e01b37"), (0.5, "#c8102e"), (1, "#6a0816")], 0, 0, 1, 0)}"/>')
        s.add(f'<path d="M{C - w / 2},{top + 140} C{C - 20},{top + 100} {C + 20},{top + 190} {C + w / 2},{top + 150} V{top + 168} C{C + 20},{top + 208} {C - 20},{top + 118} {C - w / 2},{top + 158}Z" fill="#fff" opacity="0.92"/>')
        for y, hh in ((top, 26), (BASE - 22, 22)):
            s.add(f'<rect x="{C - w / 2}" y="{y}" width="{w}" height="{hh}" rx="10" fill="{s.linear([(0, "#7d8287"), (0.3, "#f3f4f5"), (0.55, "#b9bdc2"), (1, "#6d7277")], 0, 0, 1, 0)}"/>')
        s.add(f'<path d="M{C - w / 2 + 18},{top + 40} V{BASE - 40}" stroke="#fff" stroke-opacity="0.35" stroke-width="10" stroke-linecap="round" filter="url(#blur)"/>')
    elif 'beer' in n:
        stand(s, '#d99a1e', 'pint', 0.86, foam='#f8f1df', bubbles=50)
    elif 'rum' in n or 'whisky' in n:
        stand(s, '#8a4210' if 'rum' in n else '#c47a1c', 'rocks', 0.5, ice=2)
    elif 'black tea' in n or 'lemon tea' in n:
        stand(s, '#9a4a16', 'tea', 0.82, lemon='lemon' in n)
    elif 'hot lemon' in n:
        stand(s, '#e9b84a', 'tea', 0.82, lemon=True)
    elif 'lassi' in n or 'shake' in n:
        col = '#f2a83a' if 'mango' in n else '#f6f1e6'
        stand(s, col, 'highball', 0.8, foam=tone(col, 0.3), straw='#2d2f33' if 'mango' not in n else '#f4f1ea')
    elif 'cold coffee' in n:
        stand(s, '#7a4a2a', 'highball', 0.78, ice=3, foam='#f1e4cc', straw='#2d2f33')
    elif 'soda' in n or 'lemonade' in n:
        stand(s, '#e6efb8' if 'masala' not in n else '#d8c48a', 'highball', 0.8, ice=3, lemon=True, mint=3 if 'mint' in n else 0, bubbles=40, straw='#3f8f3a')
    elif 'water' in n:
        stand(s, '#cfe6ee', 'tumbler', 0.78, ice=2, bubbles=14)
    else:
        return False
    return True


def momo_plate(s, col='#efe4cf', edge=None, n=7, plate='#f1ede5', sauce=None):
    ir = s.plate(236, 270, 200, plate)
    if sauce:
        s.gravy(236, 270, ir * 0.98, sauce, fx='wet')
    s.momos(236, 270, ir * 0.68, n, 46, col, edge)
    achar(s, '#d0532a')


def build(name, cat, s):
    n = name.lower()
    if cat in ('drinks', 'bar') and drink(s, n):
        return
    if 'momo' in n and 'jhol' not in n and 'c momo' not in n and 'sadeko' not in n and 'kothey' not in n:
        momo_plate(s, '#f1e8d6' if 'veg' in n or 'paneer' in n else '#ede2cc')
        if 'veg' in n:
            s.coriander(236, 270, 120, 5, 5)
    elif 'jhol momo' in n:
        ir = s.bowl(C, C, 205, 'steel')
        s.gravy(C, C, ir, '#d9792f')
        s.momos(C, C, ir * 0.6, 6, 42)
        s.specks(C, C, ir * 0.9, 60, '#f3d27e', 1.5, 1, 0.6)
        s.coriander(C, C, ir * 0.7, 8, 6)
    elif 'c momo' in n:
        ir = s.plate(236, 270, 200, '#2c2f34')
        s.momos(236, 270, ir * 0.7, 7, 44, '#c24a1f', '#7a2410')
        s.cubes(236, 270, ir * 0.8, 9, '#4f8f2e', 12, gap=18)
        s.rings(236, 270, ir * 0.7, 6, '#c77ca0', 13)
        achar(s)
    elif 'kothey' in n:
        momo_plate(s, '#ecdcbb', '#a8641f', 7, '#2c2f34')
    elif 'sadeko momo' in n:
        ir = s.plate(C, C, 205, '#efe8dc')
        s.momos(C, C, ir * 0.72, 8, 40, '#d79a4a', '#8a4a18')
        s.cubes(C, C, ir * 0.85, 12, '#d8432c', 8, gap=12)
        s.rings(C, C, ir * 0.75, 6, '#c77ca0', 11)
        s.coriander(C, C, ir * 0.75, 9, 5.5)
    elif 'thakali' in n:
        main = {'veg': ('#6a8a2c', None), 'chicken': ('#9c4a1c', ('#c9864a', 5)), 'mutton': ('#6e2c14', ('#5a2a14', 5))}[n.split(', ')[1]]
        thali(s, [dal(), ('#4a6a24', None), (main[0], (lambda x, y, r, m=main: s.chunks(x, y, r * 0.5, m[1][1], m[1][0], 12, char=0.3)) if main[1] else None), ('#cf4a24', None), ('#d8a24a', None)])
    elif 'dal bhat' in n:
        thali(s, [dal(), ('#3f6a24', None), ('#d8a24a', lambda x, y, r: s.cubes(x, y, r * 0.6, 5, '#e9c97a', 10)), ('#cf4a24', None), ('#f4efe2', None)])
    elif 'khasi' in n:
        ir = s.plate(C, C, 222, '#efe8dc')
        s.rice(C - 50, C + 40, ir * 0.48, [('#f7f2e6', 8), ('#fbf8f1', 3)], 420)
        s.side(C + 84, C - 70, 96, '#6a2a12', 'steel', lambda x, y, r: (s.chunks(x, y, r * 0.55, 5, '#5a2a14', 14, char=0.3), s.coriander(x, y, r * 0.5, 4, 5)))
        s.chilli_rings(C - 100, C - 100, 20, 3)
        s.lemon(C - 120, C + 110, 22, 30, True)
    elif 'dhido' in n:
        ir = s.thali(C, C, 220)
        s.add(f'<g filter="url(#contact)"><g filter="{s.fx("glaze")}"><path d="{s.blob(C - 40, C + 30, 90, 80, 0.06, 12)}" fill="{s.radial("#7a5a3e", 0.25, -0.3)}"/></g></g>')
        s.butter(C - 50, C + 10, 18)
        s.side(C + 90, C - 80, 70, '#5e6a2a', 'steel')
        s.side(C + 110, C + 80, 54, '#cf4a24', 'steel')
        s.leaves(C - 120, C - 80, 30, 3, 18, '#2f6a22')
    elif 'samay' in n:
        ir = s.leaf_plate(C, C, 222)
        s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="{s.blob(x, y, 7, 4.5, 0.3, 7, s.r.uniform(0, 3))}" fill="{s.r.choice(["#efe2c4", "#e7d6b2", "#f6ecd6"])}"/>' for x, y in s.scatter(C - 60, C + 40, 95, 160, 5)) + '</g>')
        s.chunks(C + 70, C - 70, 55, 6, '#6e2a14', 15, char=0.5)
        s.flat(C + 95, C + 70, 48, 46, 0, '#c9873e', 10)
        s.add(f'<g filter="url(#contact)"><ellipse cx="{C - 60}" cy="{C - 90}" rx="30" ry="22" fill="#fbfaf5"/><circle cx="{C - 60}" cy="{C - 90}" r="12" fill="{s.radial("#f2a51a", 0.3, -0.2)}"/></g>')
        s.balls(C - 120, C - 10, 30, 14, '#d9c08a', 6, 0.3, gap=10)
        s.leaves(C + 10, C + 120, 30, 3, 16, '#3a7a28')
    elif 'choila' in n or 'sukuti' in n or 'kachila' in n:
        ir = s.plate(C, C, 210, '#2c2f34' if 'choila' in n else '#efe8dc')
        if 'kachila' in n:
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("chunk")}"><path d="{s.blob(C, C, 110, 100, 0.12, 12)}" fill="{s.radial("#a8342a", 0.25, -0.3)}"/></g></g>')
            s.specks(C, C, 100, 120, '#e7c1a8', 2, 1.3, 0.6)
        else:
            s.chunks(C, C, ir * 0.78, 16, '#6e2a14' if 'choila' in n else '#4e2412', 18, char=0.6, j=0.3)
        s.rings(C, C, ir * 0.7, 6, '#d39ab5', 12)
        s.chilli_rings(C, C, ir * 0.7, 6)
        s.coriander(C, C, ir * 0.75, 8, 5.5)
        s.specks(C, C, ir * 0.8, 40, '#2e1a10', 1.5, 1, 0.8)
    elif 'bara' in n:
        ir = s.plate(C, C, 210, '#efe8dc')
        s.flat(C, C, 125, 118, 0, '#c78a42', 26, '#5a3216', 'crisp')
        s.add(f'<g filter="url(#contact)"><path d="{s.blob(C + 10, C - 5, 70, 60, 0.18, 10)}" fill="#fbfaf6"/><circle cx="{C + 18}" cy="{C - 8}" r="24" fill="{s.radial("#f2a218", 0.35, -0.25)}"/><ellipse cx="{C + 10}" cy="{C - 16}" rx="8" ry="4" fill="#fff" opacity="0.6"/></g>')
        s.specks(C, C, 110, 20, '#2e1a10', 1.4, 1, 0.8)
    elif 'chatamari' in n:
        ir = s.plate(C, C, 212, '#2c2f34')
        s.flat(C, C, 140, 136, 0, '#efe1c2', 18, '#a8692c', 'dry')
        s.chunks(C, C, 90, 26, '#9a5a2e', 7, char=0.2)
        s.add(f'<g filter="url(#contact)"><path d="{s.blob(C - 20, C + 10, 50, 40, 0.2, 9)}" fill="#fbfaf2" opacity="0.9"/><circle cx="{C - 18}" cy="{C + 8}" r="16" fill="{s.radial("#f2a218", 0.35, -0.25)}"/></g>')
        s.coriander(C, C, 100, 8, 5.5)
        s.rings(C, C, 90, 5, '#c77ca0', 10)
    elif 'yomari' in n:
        ir = s.plate(C, C, 210, '#2c2f34')
        for x, y, rot in ((C - 55, C + 10, -30), (C + 55, C - 10, 150)):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("soft")}" transform="rotate({rot} {x} {y})"><path d="M{x - 80},{y} C{x - 40},{y - 52} {x + 50},{y - 52} {x + 62},{y} C{x + 50},{y + 52} {x - 40},{y + 52} {x - 80},{y}Z" fill="{s.radial("#f4efe4", 0.4, -0.15)}"/><ellipse cx="{x - 10}" cy="{y - 18}" rx="30" ry="9" fill="#fff" opacity="0.5" filter="url(#blur)"/></g></g>')
        s.specks(C, C, 140, 20, '#2a1a10', 1.5, 1.2, 0.7)
    elif 'aloo tama' in n or 'gundruk' in n or 'shorba' in n or 'mushroom soup' in n:
        col = {'aloo tama': '#b37a2e', 'gundruk': '#6b6a2a', 'shorba': '#c43a20', 'mushroom': '#c9b28a'}
        k = next(x for x in col if x in n)
        ir = s.bowl(C, C, 196, 'blue' if k == 'mushroom' else 'black' if k == 'shorba' else 'steel')
        s.gravy(C, C, ir, col[k], fx='wet')
        if k == 'aloo tama':
            s.cubes(C, C, ir * 0.72, 9, '#e7c77a', 18)
            s.add(f'<g filter="url(#contact)">' + ''.join(f'<rect x="{x - 3:.1f}" y="{y - 14:.1f}" width="6" height="28" rx="3" fill="#e9d8a0" transform="rotate({s.r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>' for x, y in s.scatter(C, C, ir * 0.7, 9, 18)) + '</g>')
            s.balls(C, C, ir * 0.75, 18, '#e8dccb', 5, 0.3, gap=10)
        elif k == 'gundruk':
            s.chunks(C, C, ir * 0.75, 18, '#3e4a1a', 9, j=0.4)
            s.balls(C, C, ir * 0.7, 14, '#d9c08a', 6, 0.3, gap=10)
            s.cubes(C, C, ir * 0.7, 6, '#c8432c', 9)
        elif k == 'shorba':
            s.swirl(C, C, ir * 0.5)
            s.coriander(C, C, ir * 0.4, 5, 6)
        else:
            s.swirl(C, C, ir * 0.5, '#f6ecd8')
            s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="M{x - 12:.1f},{y:.1f} a12,10 0 0,1 24,0 l-7,0 l0,8 l-10,0 l0,-8z" fill="{s.radial("#d8c3a0", 0.25, -0.25)}" transform="rotate({s.r.uniform(0, 360):.0f} {x:.1f} {y:.1f})"/>' for x, y in s.scatter(C, C, ir * 0.7, 6, 34)) + '</g>')
            s.specks(C, C, ir * 0.8, 60, '#1e1a16', 1.4, 1, 0.8)
    elif 'thukpa' in n or 'thenthuk' in n:
        ir = s.bowl(C, C, 205, 'black')
        s.gravy(C, C, ir, '#c89a5a' if 'veg' not in n else '#c8a66a', fx='wet')
        if 'thenthuk' in n:
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("soft")}">' + ''.join(f'<path d="{s.blob(x, y, 20, 13, 0.2, 8, s.r.uniform(0, 3))}" fill="{s.radial("#efe1c0", 0.3, -0.2)}"/>' for x, y in s.scatter(C, C, ir * 0.7, 16, 26)) + '</g></g>')
        else:
            s.noodles(C, C, ir * 0.7, '#efd9a2', 40, 5, '#c89a5a')
        s.leaves(C, C, ir * 0.75, 5, 16, '#4a8a2e')
        if 'veg' not in n:
            s.chunks(C, C, ir * 0.7, 6, '#c8925a', 12, char=0.1)
        s.cubes(C, C, ir * 0.7, 6, '#e2762b', 8)
        s.coriander(C, C, ir * 0.7, 8, 5)
    elif 'chowmein' in n or 'wai wai' in n:
        ir = s.plate(C, C, 210, '#2c2f34' if 'buff' in n else '#efe8dc')
        if 'wai wai' in n:
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("dry")}">' + ''.join(f'<path d="M{x:.1f},{y:.1f} q5,-6 10,0 t10,0" stroke="#e8b85a" stroke-width="3.2" fill="none" stroke-linecap="round" transform="rotate({s.r.uniform(0, 360):.0f} {x:.1f} {y:.1f})"/>' for x, y in s.scatter(C, C, ir * 0.85, 220, 5)) + '</g></g>')
            s.cubes(C, C, ir * 0.8, 14, '#d8432c', 9, gap=14)
            s.rings(C, C, ir * 0.7, 6, '#c77ca0', 10)
            s.chilli_rings(C, C, ir * 0.7, 5, '#3f8a2a', 4.5)
            s.lemon(C + 110, C - 110, 26, 40, True)
        else:
            s.noodles(C, C, ir * 0.98, '#d9a85a' if 'buff' in n else '#e5c27a', 90, 5.5)
            s.add(f'<g filter="url(#contact)">' + ''.join(f'<rect x="{x - 2:.1f}" y="{y - 11:.1f}" width="4" height="22" rx="2" fill="{s.r.choice(["#e2762b", "#bcd88a", "#4f8f2e"])}" transform="rotate({s.r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>' for x, y in s.scatter(C, C, ir * 0.85, 30, 14)) + '</g>')
            if 'buff' in n:
                s.chunks(C, C, ir * 0.7, 8, '#5a2a14', 9, char=0.3)
    elif 'fried rice' in n or 'jeera rice' in n:
        ir = s.plate(C, C, 210, '#efe8dc' if 'jeera' in n else '#2c2f34')
        if 'jeera' in n:
            s.rice(C, C, ir * 0.92, [('#f8f3e6', 8), ('#fbf8f0', 3)], 640)
            s.specks(C, C, ir * 0.85, 70, '#5a3a1a', 1.2, 2.6, 0.9)
            s.coriander(C, C, ir * 0.4, 4, 5.5)
        else:
            s.rice(C, C, ir * 0.92, [('#f0dcab', 6), ('#e9cf8e', 3), ('#f6ead0', 2)], 640)
            s.balls(C, C, ir * 0.8, 18, '#6aa13a', 5, 0.4, gap=11)
            s.cubes(C, C, ir * 0.8, 14, '#e2762b', 7, gap=12)
            if 'chicken' in n:
                s.chunks(C, C, ir * 0.7, 9, '#d8b07a', 9)
                s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="{s.blob(x, y, 9, 6, 0.3, 7)}" fill="#f5d55a"/>' for x, y in s.scatter(C, C, ir * 0.7, 10, 14)) + '</g>')
            s.add(f'<g>' + ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4" fill="none" stroke="#5d9a34" stroke-width="2.4"/>' for x, y in s.scatter(C, C, ir * 0.8, 16, 12)) + '</g>')
    elif 'sekuwa' in n or 'seekh' in n:
        s.board(C, C, 400, 300, -14)
        if 'seekh' in n:
            for k in range(3):
                y = C - 70 + k * 70
                s.add(f'<g filter="url(#contact)" transform="rotate(-14 {C} {C})"><g filter="{s.fx("chunk")}"><rect x="{C - 150}" y="{y - 20}" width="300" height="40" rx="20" fill="{s.linear([(0, "#a0522a"), (0.5, "#6e3214"), (1, "#4a1f0a")], 0, 0, 0, 1)}"/></g></g>')
                s.specks(C, y, 40, 14, '#2a1206', 3, 2, 0.6)
            s.rings(C, C, 120, 6, '#d39ab5', 14)
            s.lemon(C + 140, C + 90, 26, 0, True)
            s.coriander(C, C, 130, 8, 6)
        else:
            col = '#b0482a' if 'chicken' in n else '#8a3a1c'
            for k in range(3):
                y = C - 80 + k * 80
                s.skewer(C - 175, y + 40, C + 175, y - 40, [('chunk', col, 26)] * 6)
            s.chilli_rings(C, C, 120, 6)
            s.coriander(C, C, 140, 6, 6)
    elif 'tikka' in n and 'masala' not in n or 'tandoori chicken' in n:
        ir = s.plate(236, 270, 205, '#2c2f34')
        if 'paneer' in n:
            for k in range(2):
                y = 230 + k * 90
                s.skewer(70, y + 30, 400, y - 30, [('cube', '#e9b56a', 30), ('pepper', '#4f8f2e', 28), ('onion', '', 28), ('cube', '#e9b56a', 30), ('pepper', '#c8331d', 28), ('cube', '#e9b56a', 30)])
        elif 'tandoori' in n:
            for x, y, rot in ((180, 240, -0.4), (290, 300, 0.6), (250, 190, 1.9)):
                s.add(f'<g filter="url(#contact)"><g filter="{s.fx("chunk")}"><path d="{s.blob(x, y, 70, 46, 0.12, 10, rot)}" fill="{s.radial("#c2412a", 0.25, -0.4)}"/></g></g>')
                s.specks(x, y, 50, 12, '#2a1206', 4, 1.6, 0.55)
        else:
            s.chunks(236, 270, ir * 0.7, 9, '#d0602f' if 'fish' not in n else '#e09a45', 30, char=0.75)
        s.rings(236, 270, ir * 0.8, 7, '#d39ab5', 15)
        s.lemon(150, 360, 26, 30, True)
        green_chutney(s)
    elif 'chilli' in n or 'chicken 65' in n:
        ir = s.plate(C, C, 210, '#efe8dc' if '65' in n else '#2c2f34')
        if 'paneer' in n:
            s.cubes(C, C, ir * 0.72, 10, '#c8662e', 26, char=0.25)
        else:
            s.chunks(C, C, ir * 0.72, 12, '#b0321a' if '65' in n else '#8a2a12', 22, char=0.2, fx='glaze' if '65' not in n else 'crisp')
        if '65' in n:
            s.leaves(C, C, ir * 0.75, 10, 10, '#1f4a16', True)
            s.lemon(C + 120, C + 100, 24, 30, True)
        else:
            s.cubes(C, C, ir * 0.8, 10, '#4f8f2e', 13, gap=18)
            s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="{s.blob(x, y, 13, 9, 0.2, 8, s.r.uniform(0, 3))}" fill="#ecd0dc" opacity="0.9"/>' for x, y in s.scatter(C, C, ir * 0.8, 9, 22)) + '</g>')
            s.rings(C, C, ir * 0.5, 6, '#4a9a3a', 6, 2.5)
    elif 'sadeko' in n:
        ir = s.bowl(C, C, 200, 'brass' if 'peanut' in n else 'black')
        if 'aloo' in n:
            s.cubes(C, C, ir * 0.82, 22, '#e9c06a', 26, char=0.0)
            s.specks(C, C, ir * 0.85, 120, '#b0321a', 2.2, 1, 0.6)
        else:
            col = '#c99a5a' if 'peanut' in n else '#d6b17a'
            s.balls(C, C, ir * 0.85, 120, col, 8, 0.35, gap=12)
        s.specks(C, C, ir * 0.85, 60, '#fbf6e8', 1.4, 2, 0.8)
        s.cubes(C, C, ir * 0.8, 12, '#d8432c', 8, gap=12)
        s.rings(C, C, ir * 0.7, 6, '#c77ca0', 9)
        s.coriander(C, C, ir * 0.75, 10, 5.5)
        s.chilli_rings(C, C, ir * 0.7, 4, '#3f8a2a', 4.5)
    elif 'butter chicken' in n:
        curry(s, '#d9682a', 'copper', ('chunk', '#c55a2a', 8, 30), cream=True, butter=True, side=lambda s: green_chutney(s))
    elif 'tikka masala' in n:
        curry(s, '#c9482a', 'copper', ('chunk', '#b4421f', 8, 30), cream=True, side=lambda s: green_chutney(s))
    elif 'paneer butter' in n:
        curry(s, '#e0782e', 'brass', ('cube', '#f4ead6', 9, 26), cream=True, butter=True)
    elif 'palak' in n:
        curry(s, '#3f6a24', 'black', ('cube', '#f4ead6', 9, 24), cream=True, herbs=False)
    elif 'kadai' in n:
        cx, cy = C, C
        s.add(f'<circle cx="{cx - 212}" cy="{cy}" r="24" fill="none" stroke="#2a2b2e" stroke-width="12" filter="url(#contact)"/><circle cx="{cx + 212}" cy="{cy}" r="24" fill="none" stroke="#2a2b2e" stroke-width="12" filter="url(#contact)"/>')
        ir = s.bowl(cx, cy, 196, 'iron')
        s.gravy(cx, cy, ir, '#8a2e14')
        s.chunks(cx, cy, ir * 0.72, 10, '#7a3014', 22, char=0.3)
        s.cubes(cx, cy, ir * 0.8, 10, '#4f8f2e', 14, gap=18)
        s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="{s.blob(x, y, 13, 9, 0.2, 8, s.r.uniform(0, 3))}" fill="#ecd0dc"/>' for x, y in s.scatter(cx, cy, ir * 0.8, 8, 22)) + '</g>')
        s.coriander(cx, cy, ir * 0.6, 9, 6)
    elif 'malai kofta' in n:
        curry(s, '#e9b673', 'brass', ('ball', '#a8683a', 6, 26), cream=True, extra=lambda x, y, r: s.nuts(x, y, r * 0.6, 10, ('cashew',)))
    elif 'dal makhani' in n:
        curry(s, '#5e2216', 'black', None, cream=True, butter=True)
    elif 'dal tadka' in n:
        curry(s, '#e2a83a', 'steel', None, extra=lambda x, y, r: (s.specks(x, y, r * 0.7, 50, '#5a3a1a', 1.3, 2.4, 0.9), s.add(''.join(f'<g filter="url(#contact)"><path d="M{x2 - 16:.1f},{y2:.1f} q16,-8 32,0" stroke="#7a140c" stroke-width="7" fill="none" stroke-linecap="round" transform="rotate({s.r.uniform(0, 360):.0f} {x2:.1f} {y2:.1f})"/></g>' for x2, y2 in s.scatter(x, y, r * 0.5, 3, 40)))))
    elif 'chana' in n or 'chole' in n:
        if 'chole' in n:
            s.flat(150, 330, 120, 112, 0, '#e8b866', 6, '#a8692c', 'crisp')
            s.add(f'<ellipse cx="130" cy="300" rx="50" ry="24" fill="#fff" opacity="0.25" filter="url(#haze)"/>')
            s.flat(170, 150, 100, 96, 0, '#e3b061', 6, '#a8692c', 'crisp')
            ir = s.bowl(350, 290, 140, 'steel')
            s.gravy(350, 290, ir, '#8a4a1c')
            s.balls(350, 290, ir * 0.8, 26, '#c8954f', 9, 0.35, gap=18)
            s.rings(350, 290, ir * 0.6, 4, '#d39ab5', 10)
            s.coriander(350, 290, ir * 0.6, 6, 5.5)
        else:
            curry(s, '#8a4a1c', 'copper', ('pea', '#c8954f', 38, 10), extra=lambda x, y, r: s.rings(x, y, r * 0.6, 5, '#d39ab5', 12))
    elif 'rogan' in n:
        curry(s, '#9a2414', 'copper', ('chunk', '#5a2210', 7, 32))
    elif 'fish curry' in n:
        curry(s, '#d98a2a', 'clay', ('chunk', '#e6b062', 6, 30), extra=lambda x, y, r: s.leaves(x, y, r * 0.7, 6, 11, '#1f4a16', True))
    elif 'prawn' in n:
        def prawns(x, y, r):
            for px, py in s.scatter(x, y, r * 0.65, 7, 46):
                rot = s.r.uniform(0, 360)
                s.add(f'<g filter="url(#contact)" transform="rotate({rot:.0f} {px:.1f} {py:.1f})"><g filter="{s.fx("glaze")}"><path d="M{px - 18:.1f},{py:.1f} a18,18 0 1,1 18,18" stroke="#e8784a" stroke-width="15" fill="none" stroke-linecap="round"/>' + ''.join(f'<path d="M{px + math.cos(a) * 11:.1f},{py + math.sin(a) * 11:.1f} L{px + math.cos(a) * 25:.1f},{py + math.sin(a) * 25:.1f}" stroke="#b8441f" stroke-width="1.5"/>' for a in (math.pi * 1.1, math.pi * 1.4, math.pi * 1.7, math.pi * 2.0)) + '</g></g>')
        curry(s, '#c0401e', 'clay', None, extra=prawns)
    elif 'biryani' in n:
        biryani(s, 8, '#5a2412' if 'mutton' in n else '#9a4a1c', veg='veg' in n)
    elif 'dosa' in n:
        ir = s.plate(C, C, 228, '#efe8dc')
        s.add(f'<g filter="url(#contact)" transform="rotate(-28 {C} {C})"><g filter="{s.fx("crisp")}"><rect x="{C - 205}" y="{C - 40}" width="410" height="80" rx="40" fill="{s.linear([(0, "#9a5a22"), (0.3, "#d79a4a"), (0.55, "#e9c27a"), (0.8, "#c9873e"), (1, "#8a4a18")], 0, 0, 0, 1)}"/></g></g>')
        s.specks(C, C, 150, 60, '#7a3f16', 2.5, 1.6, 0.35)
        s.side(C - 110, C + 110, 52, '#c86a2a', 'steel', lambda x, y, r: s.cubes(x, y, r * 0.6, 4, '#e2762b', 8))
        s.side(C + 110, C - 120, 50, '#f1ead8', 'steel', lambda x, y, r: s.specks(x, y, r * 0.6, 12, '#2a1a10', 1.6, 1, 0.9))
    elif 'pav bhaji' in n:
        ir = s.plate(C, C, 222, '#efe8dc')
        s.add(f'<g filter="url(#contact)"><g filter="{s.fx("wet")}"><path d="{s.blob(C - 40, C + 30, 110, 100, 0.1, 12)}" fill="{s.radial("#c4421e", 0.2, -0.3)}"/></g></g>')
        s.butter(C - 50, C + 10, 22)
        s.coriander(C - 40, C + 30, 70, 8, 5.5)
        s.rings(C - 40, C + 30, 70, 4, '#d39ab5', 10)
        for x, y in ((C + 100, C - 70), (C + 120, C + 40)):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("dry")}"><path d="{s.blob(x, y, 58, 50, 0.05, 10)}" fill="{s.radial("#d9944a", 0.3, -0.35)}"/></g></g>')
        s.lemon(C - 120, C - 120, 24, 30, True)
    elif 'samosa' in n:
        ir = s.plate(236, 270, 200, '#2c2f34')
        for x, y, rot in ((185, 300, -20), (300, 235, 25)):
            s.add(f'<g filter="url(#contact)" transform="rotate({rot} {x} {y})"><g filter="{s.fx("crisp")}"><path d="M{x},{y - 78} Q{x + 6},{y - 82} {x + 10},{y - 72} L{x + 74},{y + 48} Q{x + 78},{y + 58} {x + 66},{y + 58} L{x - 66},{y + 58} Q{x - 78},{y + 58} {x - 74},{y + 48} L{x - 10},{y - 72} Q{x - 6},{y - 82} {x},{y - 78}Z" fill="{s.radial("#d99a4e", 0.3, -0.4, 0.5, 0.55, 0.7)}"/></g></g>')
            s.specks(x, y + 5, 45, 24, '#f2d29a', 2.4, 1, 0.55)
        s.side(408, 112, 60, '#6a2c14', 'steel')
        s.side(110, 120, 50, '#4e8a35', 'steel')
    elif 'pani puri' in n:
        ir = s.plate(236, 270, 205, '#efe8dc')
        for x, y in s.scatter(236, 270, ir * 0.72, 8, 64):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("crisp")}"><circle cx="{x:.1f}" cy="{y:.1f}" r="31" fill="{s.radial("#e0a85a", 0.3, -0.4)}"/></g><path d="{s.blob(x, y - 2, 15, 13, 0.2, 8)}" fill="#5a3a1a"/><circle cx="{x - 4:.1f}" cy="{y - 3:.1f}" r="4" fill="#e8c56a"/><circle cx="{x + 4:.1f}" cy="{y:.1f}" r="3" fill="#c9a066"/><circle cx="{x + 1:.1f}" cy="{y - 7:.1f}" r="2.6" fill="#4f9232"/></g>')
        s.side(410, 110, 70, '#5a8f3a', 'steel', lambda x, y, r: s.specks(x, y, r * 0.7, 10, '#e7c77a', 3, 1, 0.8))
    elif 'pakoda' in n:
        ir = s.plate(236, 270, 205, '#efe8dc')
        for x, y in s.scatter(236, 270, ir * 0.72, 9, 56):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("crisp")}"><path d="{s.blob(x, y, 32, 28, 0.35, 14, s.r.uniform(0, 3))}" fill="{s.radial("#c98a3e", 0.3, -0.45)}"/></g></g>')
            s.add(''.join(f'<path d="M{x + s.r.uniform(-18, 18):.1f},{y + s.r.uniform(-18, 18):.1f} q8,-6 16,0" stroke="#efcf8e" stroke-width="2.4" fill="none" opacity="0.7"/>' for _ in range(4)))
        s.leaves(236, 270, ir * 0.7, 3, 10, '#2f6a22', True)
        green_chutney(s)
    elif 'naan' in n or 'roti' in n and 'sel' not in n or 'paratha' in n:
        s.round_board(C, C, 222)
        if 'paratha' in n:
            for k, (x, y) in enumerate(((C - 20, C + 20), (C + 20, C - 20))):
                s.flat(x, y, 150, 145, 0, '#d9a85a', 16, '#6b3a16', 'crisp')
                s.add(''.join(f'<circle cx="{x}" cy="{y}" r="{rr}" fill="none" stroke="#a8692c" stroke-width="2" opacity="0.45"/>' for rr in (30, 60, 90, 120)))
            if 'aloo' in n:
                s.side(C + 130, C - 140, 58, '#f4efe2', 'steel')
                s.butter(C - 20, C + 20, 22)
        elif 'roti' in n:
            for x, y in ((C - 25, C + 30), (C + 25, C - 20)):
                s.flat(x, y, 145, 140, 0, '#c99a5e', 30, '#4a2a12', 'dry')
        else:
            col = '#efcf8e'
            s.flat(C - 30, C + 40, 165, 120, -35, col, 26, '#5a3216', 'crisp', '#c48a3e')
            s.flat(C + 40, C - 40, 160, 115, -30, col, 26, '#5a3216', 'crisp', '#c48a3e')
            s.add(f'<ellipse cx="{C + 10}" cy="{C - 50}" rx="90" ry="40" fill="#fff4c8" opacity="0.18" filter="url(#haze)" transform="rotate(-30 {C} {C})"/>')
            if 'garlic' in n:
                s.specks(C, C, 150, 60, '#f7f0da', 2.6, 1.4, 0.95)
                s.coriander(C, C, 140, 14, 5)
            if 'cheese' in n:
                s.add(f'<g filter="url(#contact)">' + ''.join(f'<path d="{s.blob(x, y, 14, 10, 0.3, 8)}" fill="#f6dc7a" opacity="0.85"/>' for x, y in s.scatter(C, C, 120, 10, 30)) + '</g>')
    elif 'sel roti' in n:
        ir = s.plate(C, C, 215, '#efe8dc')
        for x, y in ((C - 50, C - 40), (C + 60, C + 20)):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("crisp")}"><circle cx="{x}" cy="{y}" r="88" fill="none" stroke="{s.radial("#a8642a", 0.3, -0.35)}" stroke-width="40"/></g></g>')
        s.side(C - 70, C + 120, 58, '#d8a24a', 'steel', lambda x, y, r: s.cubes(x, y, r * 0.6, 5, '#e9c97a', 12))
    elif 'dhau' in n or 'sikarni' in n:
        if 'dhau' in n:
            ir = s.bowl(C, C, 205, 'clay')
            s.add(f'<g filter="{s.fx("soft")}"><circle cx="{C}" cy="{C}" r="{ir:.1f}" fill="{s.radial("#f4e2b2", 0.25, -0.12)}"/></g>')
            s.add(f'<g filter="{s.fx("dry")}"><path d="{s.blob(C, C, ir * 0.8, ir * 0.78, 0.08, 12)}" fill="#efd696" opacity="0.6"/></g>')
        else:
            ir = s.bowl(C, C, 196, 'white')
            s.add(f'<g filter="{s.fx("soft")}"><circle cx="{C}" cy="{C}" r="{ir:.1f}" fill="{s.radial("#f3df9e", 0.25, -0.12)}"/></g>')
            s.swirl(C, C, ir * 0.6, '#fbf0c8', 9)
            s.nuts(C, C, ir * 0.4, 14)
            s.add(''.join(f'<path d="M{x:.1f},{y:.1f} l6,3" stroke="#d6461a" stroke-width="1.4"/>' for x, y in s.scatter(C, C, ir * 0.5, 10, 10)))
    elif 'gulab' in n or 'lalmohan' in n:
        ir = s.bowl(C, C, 200, 'white')
        s.gravy(C, C, ir, '#b86a1c', oil=False, fx='glaze')
        s.balls(C, C, ir * 0.5, 4, '#5a2410', 46, 0.6, gap=88)
        s.nuts(C, C, ir * 0.5, 10, ('pista',))
    elif 'kheer' in n:
        ir = s.bowl(C, C, 200, 'brass')
        s.gravy(C, C, ir, '#efe2c4', oil=False, fx='soft')
        s.specks(C, C, ir * 0.85, 140, '#fbf6ea', 3, 1.8, 0.7)
        s.nuts(C, C, ir * 0.5, 16, ('pista', 'almond', 'cashew'))
    elif 'rasmalai' in n:
        ir = s.bowl(C, C, 205, 'white')
        s.gravy(C, C, ir, '#efcf7e', oil=False, fx='soft')
        for x, y in s.scatter(C, C, ir * 0.5, 4, 92):
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("soft")}"><ellipse cx="{x:.1f}" cy="{y:.1f}" rx="44" ry="40" fill="{s.radial("#f8f0dc", 0.4, -0.15)}"/></g></g>')
        s.nuts(C, C, ir * 0.6, 18, ('pista',))
    elif 'halwa' in n or 'jeri' in n:
        ir = s.plate(C, C, 215, '#efe8dc')
        if 'halwa' in n and 'gajar' in n:
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("crisp")}"><path d="{s.blob(C, C, 135, 125, 0.1, 12)}" fill="{s.radial("#d4501e", 0.25, -0.3)}"/></g></g>')
            s.specks(C, C, 120, 140, '#e8743a', 2, 3, 0.6)
            s.nuts(C, C, 90, 16, ('almond', 'pista', 'cashew'))
        else:
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("dry")}"><path d="{s.blob(C + 70, C + 60, 70, 62, 0.08, 10)}" fill="{s.radial("#e9c27a", 0.25, -0.25)}"/></g></g>')
            s.nuts(C + 70, C + 60, 40, 6, ('cashew', 'almond'))
            for x, y in ((C - 60, C - 50), (C + 20, C - 90), (C - 90, C + 50)):
                pts = [(x + math.cos(t * 0.6) * (4 + t * 2.6), y + math.sin(t * 0.6) * (4 + t * 2.6)) for t in range(0, 22)]
                d = openpath(pts)
                s.add(f'<g filter="url(#contact)"><g filter="{s.fx("glaze")}"><path d="{d}" stroke="#e67a12" stroke-width="13" fill="none" stroke-linecap="round"/><path d="{d}" stroke="#ffd37a" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6" transform="translate(-2 -2)"/></g></g>')
    elif 'kulfi' in n:
        ir = s.plate(C, C, 210, '#2c2f34')
        for k in range(5):
            a = TAU * k / 5
            x, y = C + math.cos(a) * 70, C + math.sin(a) * 70
            s.add(f'<g filter="url(#contact)"><g filter="{s.fx("soft")}"><ellipse cx="{x:.1f}" cy="{y:.1f}" rx="44" ry="40" fill="{s.radial("#f4e3b0", 0.35, -0.2)}"/></g></g>')
            s.nuts(x, y, 22, 4, ('pista',))
        s.add(''.join(f'<path d="M{x:.1f},{y:.1f} l6,3" stroke="#d6461a" stroke-width="1.4"/>' for x, y in s.scatter(C, C, 110, 14, 10)))
    elif 'falooda' in n:
        glass_drink(s, '#ec8fa4', cream=False, extra=lambda x, y, r: (s.noodles(x, y, r * 0.75, '#f6f0e8', 30, 2.5, '#ec8fa4'), s.balls(x, y, 1, 1, '#f8efe0', 46, 0.5, gap=1), s.specks(x, y, r * 0.8, 40, '#1a1a1a', 2, 1, 0.8)), straw='#e04a6a')
    else:
        ir = s.plate(C, C, 210)
        s.chunks(C, C, ir * 0.7, 9, '#c8823e', 24)
        print('fallback', name, file=sys.stderr)


def ingredient(s, k):
    g = lambda body, fx='soft': s.add(f'<g filter="url(#shadow)"><g filter="{s.fx(fx)}">{body}</g></g>')
    if k == 'onion':
        d = 'M256,118 C300,170 384,214 384,306 C384,382 326,414 256,414 C186,414 128,382 128,306 C128,214 212,170 256,118Z'
        lines = ''.join(f'<path d="M256,126 C{256 + o},200 {256 + o * 1.25},330 {256 + o * 0.7},410" stroke="{tone("#9c2f5a", -0.15)}" stroke-width="3" fill="none" opacity="0.45"/>' for o in (-96, -56, -20, 20, 56, 96))
        g(f'<path d="{d}" fill="{s.radial("#b4436e", 0.35, -0.35)}"/>{lines}<path d="M246,124 C240,96 244,80 256,64 C266,82 270,98 264,124Z" fill="{s.radial("#c98a5a", 0.3, -0.3)}"/>'
          + ''.join(f'<path d="M{256 + o},412 q{o * 0.3},22 {o * 0.6},30" stroke="#d9c6a0" stroke-width="3" fill="none" stroke-linecap="round"/>' for o in (-24, -8, 8, 24)))
    elif k == 'garlic':
        d = 'M256,128 C290,176 392,214 392,304 C392,384 330,412 256,412 C182,412 120,384 120,304 C120,214 222,176 256,128Z'
        cloves = ''.join(f'<path d="M256,140 C{256 + o * 0.7},220 {256 + o * 1.1},330 {256 + o * 0.6},408" stroke="#c9b89a" stroke-width="4" fill="none" opacity="0.7"/>' for o in (-110, -54, 0, 54, 110))
        g(f'<path d="{d}" fill="{s.radial("#f6efe2", 0.4, -0.22)}"/>{cloves}<path d="M246,134 C242,100 248,80 256,66 C264,80 270,100 266,134Z" fill="{s.radial("#e8dcc2", 0.3, -0.25)}"/>'
          + ''.join(f'<path d="M{256 + o},410 q{o * 0.4},18 {o * 0.7},26" stroke="#bfae8a" stroke-width="3" fill="none" stroke-linecap="round"/>' for o in (-30, -12, 6, 22)))
    elif k == 'mushroom':
        g(f'<path d="M206,300 C200,350 196,392 214,410 C236,424 276,424 298,410 C316,392 312,350 306,300Z" fill="{s.radial("#f2ead9", 0.3, -0.25)}"/>'
          f'<path d="M104,306 C104,190 176,124 256,124 C336,124 408,190 408,306 C360,322 152,322 104,306Z" fill="{s.radial("#b07a4c", 0.35, -0.35)}"/>'
          f'<path d="M116,304 C170,330 342,330 396,304 C350,316 162,316 116,304Z" fill="#e3d3b4"/>'
          + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r * 0.7:.1f}" fill="#d8b892" opacity="0.6"/>' for x, y, r in ((200, 190, 12), (290, 176, 9), (330, 240, 11), (180, 254, 8), (250, 230, 7))), 'dry')
    elif k == 'coriander':
        out = ''
        for a, L in ((-38, 190), (-14, 220), (12, 210), (36, 180)):
            r = math.radians(a - 90)
            x2, y2 = 256 + math.cos(r) * L, 420 + math.sin(r) * L
            out += f'<path d="M256,420 Q{256 + math.cos(r) * L * 0.5 + a * 0.6:.1f},{420 + math.sin(r) * L * 0.5:.1f} {x2:.1f},{y2:.1f}" stroke="#5a9a3a" stroke-width="5" fill="none" stroke-linecap="round"/>'
            for j in range(3):
                b = r + (j - 1) * 0.9
                cx, cy = x2 + math.cos(b) * 26, y2 + math.sin(b) * 26
                col = s.r.choice(['#3d8a2e', '#4f9a36', '#5aa83d'])
                out += ''.join(f'<circle cx="{cx + math.cos(b + t) * 16:.1f}" cy="{cy + math.sin(b + t) * 16:.1f}" r="17" fill="{col}"/>' for t in (-1.1, 0, 1.1))
                out += f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="14" fill="{tone(col, 0.18)}"/>'
        g(out, 'leaf')
    elif k == 'paneer':
        def cube(x, y, z):
            return (f'<path d="M{x},{y} l{z},{-z * 0.5} l{z},{z * 0.5} l{-z},{z * 0.5}Z" fill="#fbf6ea"/>'
                    f'<path d="M{x},{y} l{z},{z * 0.5} v{z} l{-z},{-z * 0.5}Z" fill="#e9dfc8"/>'
                    f'<path d="M{x + z},{y + z * 0.5} l{z},{-z * 0.5} v{z} l{-z},{z * 0.5}Z" fill="#d9ccb0"/>')
        g(cube(150, 300, 88) + cube(262, 318, 80) + cube(204, 196, 84), 'grain')
    elif k == 'cream':
        ir = s.bowl(C, C + 10, 190, 'white')
        s.gravy(C, C + 10, ir, '#f7f2e6', oil=False, fx='soft')
        s.swirl(C, C + 10, ir * 0.7, '#ffffff', 7)
    elif k == 'peanuts':
        out = ''
        for x, y, rot in ((196, 230, -30), (318, 250, 25), (250, 350, 80)):
            out += f'<g transform="rotate({rot} {x} {y})"><path d="M{x - 78},{y} C{x - 78},{y - 46} {x - 22},{y - 50} {x},{y - 26} C{x + 22},{y - 50} {x + 78},{y - 46} {x + 78},{y} C{x + 78},{y + 46} {x + 22},{y + 50} {x},{y + 26} C{x - 22},{y + 50} {x - 78},{y + 46} {x - 78},{y}Z" fill="{s.radial("#d6ac70", 0.3, -0.3)}"/>'
            out += ''.join(f'<path d="M{x + t},{y - 34} v68" stroke="#b88a50" stroke-width="2" opacity="0.5"/>' for t in (-52, -30, 30, 52)) + '</g>'
        g(out, 'grain')
    elif k == 'tree_nuts':
        out = ''
        for x, y, rot in ((180, 220, -25), (300, 200, 30), (240, 320, 70)):
            out += f'<g transform="rotate({rot} {x} {y})"><path d="M{x - 70},{y} C{x - 40},{y - 52} {x + 40},{y - 44} {x + 72},{y} C{x + 40},{y + 44} {x - 40},{y + 52} {x - 70},{y}Z" fill="{s.radial("#b97a46", 0.3, -0.35)}"/>'
            out += ''.join(f'<path d="M{x - 40 + t * 20},{y - 18} q12,18 0,36" stroke="#8e5a2e" stroke-width="2" fill="none" opacity="0.5"/>' for t in range(5)) + '</g>'
        out += '<path d="M330,330 C380,300 410,350 380,390" stroke="#ecd6a8" stroke-width="40" fill="none" stroke-linecap="round"/>'
        g(out, 'grain')
    elif k == 'dairy':
        stand(s, '#f7f4ec', 'tumbler', fill=0.82)
    elif k == 'gluten':
        out = ''
        for x0, rot in ((230, -14), (284, 12)):
            out += f'<g transform="rotate({rot} {x0} 430)"><path d="M{x0},430 V120" stroke="#c99a46" stroke-width="5"/>'
            for j in range(7):
                y = 150 + j * 36
                for side in (-1, 1):
                    out += f'<ellipse cx="{x0 + side * 18}" cy="{y + (8 if side > 0 else 0)}" rx="15" ry="26" fill="{s.radial("#e2b45c", 0.3, -0.3)}" transform="rotate({side * 22} {x0 + side * 18} {y})"/>'
            out += f'<ellipse cx="{x0}" cy="126" rx="13" ry="24" fill="#e2b45c"/>' + ''.join(f'<path d="M{x0 + t},130 l{t * 0.6},-70" stroke="#d6aa58" stroke-width="2"/>' for t in (-10, 0, 10)) + '</g>'
        g(out, 'grain')
    elif k == 'egg':
        egg = lambda x, y, sc, col: f'<path transform="translate({x} {y}) scale({sc})" d="M0,-120 C64,-120 96,-10 96,40 C96,100 52,128 0,128 C-52,128 -96,100 -96,40 C-96,-10 -64,-120 0,-120Z" fill="{s.radial(col, 0.35, -0.3)}"/>'
        g(egg(310, 250, 0.9, '#e7c9a0') + egg(210, 280, 1.0, '#f4e9d8'))
    elif k == 'soy':
        out = f'<path d="M110,300 C150,200 300,150 400,170 C380,230 260,320 130,330Z" fill="{s.radial("#8fb24a", 0.3, -0.3)}"/>'
        out += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="34" ry="28" fill="{s.radial("#b9cf6a", 0.3, -0.3)}"/>' for x, y in ((180, 280), (250, 245), (320, 210)))
        out += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="30" ry="26" fill="{s.radial("#e6d08e", 0.35, -0.3)}"/>' for x, y in ((220, 380), (290, 372), (350, 330)))
        g(out)
    elif k == 'sesame':
        out = ''
        for _ in range(170):
            a = s.r.uniform(0, TAU)
            d = math.sqrt(s.r.random())
            x, y = C + math.cos(a) * d * 150, C + 40 + math.sin(a) * d * 90
            col = '#3a2d22' if s.r.random() < 0.15 else s.r.choice(['#efe2c0', '#e6d4a8', '#f6ecd2'])
            out += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="8" ry="4.5" fill="{col}" transform="rotate({s.r.uniform(0, 180):.0f} {x:.1f} {y:.1f})"/>'
        g(out, 'grain')
    elif k == 'shellfish':
        out = ''
        for j in range(7):
            a0 = math.radians(200 + j * 32)
            x, y = C + math.cos(a0) * 110, C + 10 + math.sin(a0) * 110
            out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{52 - j * 4}" fill="{s.radial("#f08a5c", 0.3, -0.3)}"/><path d="M{x - 30:.1f},{y:.1f} a30,30 0 0 0 60,0" stroke="#d96a3c" stroke-width="3" fill="none" opacity="0.5"/>'
        tx, ty = C + math.cos(math.radians(200 + 6 * 32)) * 110 - 10, C + 10 + math.sin(math.radians(200 + 6 * 32)) * 110 + 20
        out += f'<path d="M{tx:.1f},{ty:.1f} l-30,40 l30,-6 l30,6Z" fill="#e8744a"/>'
        out += f'<circle cx="{C + math.cos(math.radians(200)) * 110 - 20:.1f}" cy="{C + 10 + math.sin(math.radians(200)) * 110 - 12:.1f}" r="6" fill="#2a1a14"/>'
        out += ''.join(f'<path d="M{C + math.cos(math.radians(200)) * 110 - 30:.1f},{C + math.sin(math.radians(200)) * 110:.1f} q-40,{-30 - t * 16} -90,{-60 - t * 10}" stroke="#d9623a" stroke-width="3" fill="none"/>' for t in (0, 1))
        g(out, 'glaze')
    elif k == 'fish':
        body = 'M96,256 C150,170 300,160 372,236 L440,180 C430,232 430,280 440,332 L372,276 C300,352 150,342 96,256Z'
        g(f'<path d="{body}" fill="{s.linear([(0, "#c9d6dd"), (0.5, "#8fa7b4"), (1, "#5e7684")], 0, 0, 0, 1)}"/>'
          f'<path d="M110,262 C200,300 300,296 368,262" stroke="#eef4f6" stroke-width="5" fill="none" opacity="0.6"/>'
          f'<path d="M190,206 C200,240 200,276 190,306" stroke="#6f8796" stroke-width="4" fill="none" opacity="0.7"/>'
          f'<circle cx="150" cy="240" r="13" fill="#fff"/><circle cx="152" cy="241" r="7" fill="#1d2328"/>', 'glaze')


INGREDIENTS = ['onion', 'garlic', 'mushroom', 'coriander', 'paneer', 'cream', 'peanuts', 'tree_nuts', 'dairy', 'gluten', 'egg', 'soy', 'sesame', 'shellfish', 'fish']


def render_ingredient(k, i):
    s = Scene(i * 4241 + 3)
    ingredient(s, k)
    key = 'ing-' + slug(k)
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False) as t:
        t.write(s.svg())
    png = t.name[:-4] + '.png'
    subprocess.run(['rsvg-convert', '-w', str(W), '-h', str(W), '-o', png, t.name], check=True)
    subprocess.run(['magick', png, '-quality', '82', '-define', 'webp:alpha-quality=90', os.path.join(OUT, key + '.webp')], check=True)
    os.unlink(t.name)
    os.unlink(png)
    return key


def items():
    src = open(SEED).read()
    a = src.index('const ITEMS: ItemSeed[] = [')
    b = src.index('\n]\n', a)
    return re.findall(r"^  \['((?:[^'\\]|\\.)*)', '(\w+)'", src[a:b], re.M)


def render(name, cat, i):
    s = Scene(i * 7919 + 17)
    build(name, cat, s)
    f = os.path.join(OUT, slug(name) + '.webp')
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False) as t:
        t.write(s.svg())
    png = t.name[:-4] + '.png'
    subprocess.run(['rsvg-convert', '-w', str(W), '-h', str(W), '-o', png, t.name], check=True)
    subprocess.run(['magick', png, '-quality', '82', '-define', 'webp:alpha-quality=90', f], check=True)
    os.unlink(t.name)
    os.unlink(png)
    return slug(name)


def main():
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    names = [(n.replace("\\'", "'"), c) for n, c in items()]
    keys = []
    for i, (n, c) in enumerate(names):
        if not only or any(o in n.lower() for o in only):
            render(n, c, i)
        keys.append(slug(n))
    ing = [render_ingredient(k, i) if not only or 'ingredients' in only else 'ing-' + slug(k) for i, k in enumerate(INGREDIENTS)]
    if not only or 'ingredients' in only:
        keys += ing
        lines = ['import type { ImageSourcePropType } from \'react-native\'', '', 'export const FOOD: Record<string, ImageSourcePropType> = {']
        lines += [f"  '{k}': require('../../assets/food/{k}.webp')," for k in keys]
        lines += ['}', '']
        open(os.path.join(ROOT, 'src', 'lib', 'food.ts'), 'w').write('\n'.join(lines))


if __name__ == '__main__':
    main()
