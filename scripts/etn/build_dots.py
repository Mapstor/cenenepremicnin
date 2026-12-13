#!/usr/bin/env python3
"""Build the homepage dot map: one dot per recorded sale, per contract year and layer.

Input:  src/data/etn/sales-<year>.json.gz   (from build_etn.py)
        src/data/geo/slovenia.json          (from build_geo.py: projection, municipal borders, outline)
        src/data/geo/obcine-boundaries.geojson  (municipal boundaries, for zoom boxes)
        scripts/build-regions.ts            (municipality -> statistical region)
Output: public/data/map/base.svg            borders and outline, referenced by <use>
        public/data/map/index.json          municipalities and regions with zoom boxes
        public/data/map/<year>-<layer>.json dots and counts

Layers: homes (apartments + houses, two colours), land, business. Counts are every recorded
sale of that type (CLAUDE.md, ETN rules); a sale with no coordinates is counted but not drawn.
Dots are grouped by contract month so the page can bring them in month by month. Each group is
one SVG path of tiny segments with relative moves; round caps draw the dots. Coordinates are in
the 1000-wide map space at 0.1 unit (about 25 m).

Usage: python3 scripts/etn/build_dots.py
"""
import glob, gzip, json, os, re, sys

from pyproj import Transformer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_geo import regions_map  # noqa: E402

GEO = json.load(open(os.path.join(ROOT, 'src/data/geo/slovenia.json'), encoding='utf-8'))
P = GEO['proj']
TO_D96 = Transformer.from_crs('EPSG:4326', 'EPSG:3794', always_xy=True)
OUT = os.path.join(ROOT, 'public/data/map')
LAYERS = {
    'homes': ('stanovanje', 'hisa'),
    'land': ('zemljisce',),
    'business': ('poslovni',),
}


def xy10(lat, lon):
    """Map coordinates in tenths of a unit."""
    e, n = TO_D96.transform(lon, lat)
    return round((e - P['e0']) * P['k'] * 10), round((P['n1'] - n) * P['k'] * 10)


def num(v):
    s = f'{v / 10:.1f}'.rstrip('0').rstrip('.')
    return s.replace('0.', '.', 1) if s.startswith('0.') else s.replace('-0.', '-.', 1)


def dots_path(points):
    """Tiny segments with relative moves; identical points drawn once."""
    pts = sorted(set(points), key=lambda p: (p[1] // 40, p[0], p[1]))
    out, cx, cy = [], 0, 0
    for i, (x, y) in enumerate(pts):
        dx, dy = x - cx, y - cy
        if i == 0:
            out.append(f'M{num(x)} {num(y)}h.1')
        else:
            sy = num(dy)
            out.append(f'm{num(dx)}{sy if sy.startswith("-") else " " + sy}h.1')
        cx, cy = x + 1, y
    return ''.join(out)


def bbox(coords):
    xs, ys = [c[0] for c in coords], [c[1] for c in coords]
    return [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)]


def ring_points(geom):
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    for poly in polys:
        for lon, lat in poly[0]:
            x, y = xy10(lat, lon)
            yield x / 10, y / 10


def outline_path(geom):
    """Outer rings as an SVG path in map units; points closer than 0.6 units (about 150 m) dropped."""
    polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
    out = []
    for poly in polys:
        pts, last = [], None
        for lon, lat in poly[0]:
            q = xy10(lat, lon)
            if last is None or abs(q[0] - last[0]) + abs(q[1] - last[1]) >= 6:
                pts.append(q)
                last = q
        if len(pts) > 2:
            out.append('M' + 'L'.join(f'{num(x)} {num(y)}' for x, y in pts) + 'Z')
    return ''.join(out)


def title(name):
    small = {'pri', 'na', 'v', 'ob', 'pod', 'nad', 'in', 'pri'}
    words = re.split(r'(\s+|-)', name.lower())
    return ''.join(w if (w in small and i > 0) else w[:1].upper() + w[1:] for i, w in enumerate(words))


def main():
    os.makedirs(OUT, exist_ok=True)
    reg = regions_map()

    # Display names as the sales data spells them (title case with lower-case particles).
    names = {}
    files = sorted(glob.glob(os.path.join(ROOT, 'src/data/etn/sales-*.json.gz')))
    years = {}
    for f in files:
        y = int(re.search(r'sales-(\d{4})', f).group(1))
        years[y] = json.load(gzip.open(f))
        for s in years[y]:
            if s['ob']:
                names.setdefault(s['ob'].upper(), s['ob'])

    gj = json.load(open(os.path.join(ROOT, 'src/data/geo/obcine-boundaries.geojson'), encoding='utf-8'))
    obcine, region_pts, outlines = [], {}, {}
    for feat in gj['features']:
        up = feat['properties']['NAZIV'].upper()
        r = reg.get(up) or reg.get(up.replace(' - ', '-'))
        pts = list(ring_points(feat['geometry']))
        name = names.get(up, title(up))
        obcine.append({'n': name, 'r': r, 'b': bbox(pts)})
        region_pts.setdefault(r, []).extend(pts)
        outlines[name] = outline_path(feat['geometry'])
    json.dump(outlines, open(os.path.join(ROOT, 'src/data/geo/obcine-paths.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
    obcine.sort(key=lambda o: o['n'])
    index = {
        'years': sorted(years),
        'obcine': obcine,
        'regions': {r: bbox(p) for r, p in region_pts.items()},
    }
    json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False,
              separators=(',', ':'))

    w, h = GEO['width'], GEO['height']
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}"><g id="base">'
           f'<path d="{GEO["obcine"]}" fill="#fff" stroke="#d3d8e0" stroke-width=".8" vector-effect="non-scaling-stroke"/>'
           f'<path d="{GEO["outline"]}" fill="none" stroke="#1b2130" stroke-width="1.6" vector-effect="non-scaling-stroke"/>'
           f'</g></svg>')
    open(os.path.join(OUT, 'base.svg'), 'w', encoding='utf-8').write(svg)

    summary = {}
    for y, sales in years.items():
        for layer, types in LAYERS.items():
            groups = {t: [[] for _ in range(12)] for t in types}
            reg_n, ob_n, n, drawn = {}, {}, {t: 0 for t in types}, 0
            for s in sales:
                if s['t'] not in types:
                    continue
                n[s['t']] += 1
                reg_n[s['reg']] = reg_n.get(s['reg'], 0) + 1
                ob_n[s['ob']] = ob_n.get(s['ob'], 0) + 1
                if s['ll']:
                    groups[s['t']][int(s['d'][5:7]) - 1].append(xy10(*s['ll']))
                    drawn += 1
            data = {
                'y': y, 'layer': layer, 'n': sum(n.values()), 'drawn': drawn, 'types': n,
                'last': max((s['d'] for s in sales), default=None),
                'reg': reg_n, 'ob': ob_n,
                'dots': {t: [dots_path(g) for g in groups[t]] for t in types},
            }
            path = os.path.join(OUT, f'{y}-{layer}.json')
            json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
            summary[f'{y}-{layer}'] = (data['n'], drawn, os.path.getsize(path) // 1024)
    for k, v in summary.items():
        print(k, 'sales', v[0], 'drawn', v[1], f'{v[2]} KB')


if __name__ == '__main__':
    main()
