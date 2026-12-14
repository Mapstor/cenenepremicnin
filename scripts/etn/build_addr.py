#!/usr/bin/env python3
"""Street and address index for the address search on the map.

Reads src/data/etn/sales-*.json.gz (output of build_etn.py) and writes src/data/addr/:
  index.json.gz       one row per street (or settlement without streets) with recorded sales of
                      buildings: [key, street, town, municipality, sales, [w, s, e, n]]
  s<NN>.json.gz       the sales on each street, in 32 shards by key hash:
                      {key: [[year, id, date, price, market, type, area, house no., eur/m2, new,
                              package, lat, lon, earlier sales, settlement if not the street's], ...]}
                      newest first
Land-only sales are left out: GURS gives them no street address, only the cadastral community.

Run after build_etn.py:  python3 scripts/etn/build_addr.py
"""
import glob
import gzip
import json
import os
import re
import unicodedata
import zlib
from collections import Counter, defaultdict

SRC = "src/data/etn"
OUT = "src/data/addr"
SHARDS = 32
TYPES = ["stanovanje", "hisa", "poslovni", "kmetijski", "garaza", "parkirno", "pomozni", "drugo"]
LINE = re.compile(r"^(.*?)(?:\s+(\d+[a-z]?))?$")


def fold(t):
    return "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c)).lower().strip()


def box(pts):
    """Bounding box of the middle 90% of the points, so one misplaced sale does not stretch it."""
    xs, ys = sorted(p[0] for p in pts), sorted(p[1] for p in pts)
    lo, hi = (int(len(xs) * 0.05), int(len(xs) * 0.95) - 1) if len(xs) >= 20 else (0, len(xs) - 1)
    return [round(xs[lo], 5), round(ys[lo], 5), round(xs[hi], 5), round(ys[hi], 5)]


def shard(key):
    # Same hash as src/lib/address.ts (crc32 of the UTF-8 key).
    return zlib.crc32(key.encode("utf-8")) % SHARDS


def main():
    streets = {}
    rows = defaultdict(list)
    for f in sorted(glob.glob(f"{SRC}/sales-*.json.gz")):
        year = int(re.search(r"(\d{4})", f).group(1))
        for s in json.load(gzip.open(f)):
            if s["t"] == "zemljisce" or not s["addr"] or not s["ll"]:
                continue
            line, _, town = s["addr"].rpartition(", ")
            if not line:
                line, town = town, ""
            m = LINE.match(line)
            name, hn = m.group(1).strip(), m.group(2) or ""
            if not name or fold(name).startswith("ni podatka"):
                continue
            if fold(town).startswith("ni podatka"):
                town = ""
            # One street per name and municipality: GURS sometimes leaves the settlement out,
            # writes the street as the settlement, or names a city district instead of the city.
            key = f"{fold(name)}|{fold(s['ob'])}"
            lat, lon = s["ll"]
            st = streets.get(key)
            if not st:
                st = streets[key] = {"name": name, "ob": s["ob"], "towns": Counter(), "names": Counter(), "ll": []}
            st["names"][name] += 1
            if town and fold(town) != fold(name):
                st["towns"][town] += 1
            st["ll"].append((lon, lat))
            lead = s["parts"][0] if s["parts"] else {}
            new = bool(lead.get("y") and lead["y"] >= year - 1)
            earlier = sum(1 for d, i, *_ in s.get("h", []) if d < s["d"] or (d == s["d"] and i < s["id"]))
            rows[key].append([
                year, s["id"], s["d"], s["p"], 1 if s["m"] else 0, TYPES.index(s["t"]) if s["t"] in TYPES else 7,
                lead.get("a"), hn, s["eurm2"], 1 if new else 0, 1 if s["pkg"] else 0, lat, lon, earlier, town,
            ])

    # "Prušnikova" next to "Prušnikova ulica" in the same municipality is the same street, cut short.
    for key in list(streets):
        name, ob = key.split("|")
        for suffix in (" ulica", " cesta", " pot", " trg", " ul."):
            full = f"{name}{suffix}|{ob}"
            if full in streets and full != key:
                st, into = streets.pop(key), streets[full]
                into["names"].update(st["names"]); into["towns"].update(st["towns"]); into["ll"] += st["ll"]
                rows[full] += rows.pop(key)
                break

    for key, st in streets.items():
        st["name"] = st["names"].most_common(1)[0][0]
        st["town"] = st["towns"].most_common(1)[0][0] if st["towns"] else st["name"]
        st["n"] = len(st["ll"])
        st["bb"] = box(st["ll"])
        for r in rows[key]:
            r[14] = "" if not r[14] or fold(r[14]) in (fold(st["town"]), fold(st["name"])) else r[14]

    os.makedirs(OUT, exist_ok=True)
    index = sorted(
        ([k, v["name"], v["town"], v["ob"], v["n"], v["bb"]] for k, v in streets.items()),
        key=lambda r: -r[4],
    )
    with gzip.open(f"{OUT}/index.json.gz", "wt", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, separators=(",", ":"))
    parts = [dict() for _ in range(SHARDS)]
    for k, r in rows.items():
        r.sort(key=lambda x: (x[2], x[1]), reverse=True)
        parts[shard(k)][k] = r
    for i, p in enumerate(parts):
        with gzip.open(f"{OUT}/s{i:02d}.json.gz", "wt", encoding="utf-8") as fh:
            json.dump(p, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"streets {len(index)}, sales {sum(len(r) for r in rows.values())}")


if __name__ == "__main__":
    main()
