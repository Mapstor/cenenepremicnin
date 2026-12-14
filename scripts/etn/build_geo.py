#!/usr/bin/env python3
"""Build the homepage map geometry (municipalities, 12 statistical regions) as SVG paths.

Input:  src/data/geo/obcine-boundaries.geojson (GURS municipal boundaries, WGS84)
        scripts/build-regions.ts (municipality -> statistical region)
Output: src/data/geo/slovenia.json
  width/height: SVG viewBox size
  proj: {e0, n1, k} so that x = (E - e0) * k, y = (n1 - N) * k for D96/TM (EPSG:3794) E, N
  obcine: one path string for all municipal borders
  outline: country outline path
  regions: {name: path}; labels: {name: [x, y]} (point inside each region)

Needs Node's mapshaper (devDependency) and Python pyproj.
"""
import json, os, re, subprocess, sys, tempfile

from pyproj import Transformer

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WIDTH = 1000
TO_D96 = Transformer.from_crs("EPSG:4326", "EPSG:3794", always_xy=True)


def regions_map():
    src = open(os.path.join(ROOT, "scripts/build-regions.ts"), encoding="utf-8").read()
    block = src.split("REGION_MAPPING")[1].split("};")[0]
    return {o: reg for reg, body in re.findall(r"'([^']+)':\s*\[(.*?)\]", block, re.S)
            for o in re.findall(r"'([^']+)'", body)}


def main(out_path):
    reg = regions_map()
    gj = json.load(open(os.path.join(ROOT, "src/data/geo/obcine-boundaries.geojson"), encoding="utf-8"))
    missing = []
    for f in gj["features"]:
        name = f["properties"]["NAZIV"].upper()
        r = reg.get(name) or reg.get(name.replace(" - ", "-"))
        if not r:
            missing.append(name)
        f["properties"] = {"obcina": name, "regija": r}
    if missing:
        sys.exit(f"municipalities without a region: {missing}")

    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "obcine.geojson")
        json.dump(gj, open(src, "w"), ensure_ascii=False)
        cmd = ["npx", "mapshaper", "-i", src, "-proj", "EPSG:3794", "-simplify", "3%", "keep-shapes",
               "-o", os.path.join(tmp, "ob.json"), "format=geojson", "precision=1",
               "-dissolve", "regija", "+", "name=reg",
               "-o", os.path.join(tmp, "reg.json"), "format=geojson", "precision=1", "target=reg",
               "-points", "inner", "target=reg", "+", "name=lab",
               "-o", os.path.join(tmp, "lab.json"), "format=geojson", "target=lab",
               "-dissolve", "target=reg", "+", "name=out",
               "-o", os.path.join(tmp, "out.json"), "format=geojson", "precision=1", "target=out"]
        subprocess.run(cmd, check=True, cwd=ROOT, capture_output=True)
        ob = json.load(open(os.path.join(tmp, "ob.json")))
        rg = json.load(open(os.path.join(tmp, "reg.json")))
        lb = json.load(open(os.path.join(tmp, "lab.json")))
        ol = json.load(open(os.path.join(tmp, "out.json")))

    def rings(geom):
        if geom["type"] == "Polygon":
            yield from geom["coordinates"]
        elif geom["type"] == "MultiPolygon":
            for poly in geom["coordinates"]:
                yield from poly

    xs = [c[0] for f in ob["features"] for r in rings(f["geometry"]) for c in r]
    ys = [c[1] for f in ob["features"] for r in rings(f["geometry"]) for c in r]
    e0, e1, n0, n1 = min(xs), max(xs), min(ys), max(ys)
    k = WIDTH / (e1 - e0)
    height = round((n1 - n0) * k)

    def path(geom):
        parts = []
        for r in rings(geom):
            pts = [(round((x - e0) * k, 1), round((n1 - y) * k, 1)) for x, y in r]
            parts.append("M" + "L".join(f"{x:g} {y:g}" for x, y in pts) + "Z")
        return "".join(parts)

    data = {
        "width": WIDTH, "height": height,
        "proj": {"e0": round(e0, 2), "n1": round(n1, 2), "k": k},
        "obcine": "".join(path(f["geometry"]) for f in ob["features"]),
        "outline": "".join(path(g) for g in (
            [f["geometry"] for f in ol["features"]] if "features" in ol else ol.get("geometries", [ol]))),
        "regions": {f["properties"]["regija"]: path(f["geometry"]) for f in rg["features"]},
        "labels": {f["properties"]["regija"]: [round((f["geometry"]["coordinates"][0] - e0) * k, 1),
                                                round((n1 - f["geometry"]["coordinates"][1]) * k, 1)]
                   for f in lb["features"]},
        "source": "GURS, meje občin; statistične regije: SURS",
    }
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    json.dump(data, open(out_path, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{out_path}: {os.path.getsize(out_path) // 1024} KB, {len(data['regions'])} regions, viewBox 0 0 {WIDTH} {height}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src/data/geo/slovenia.json"))
