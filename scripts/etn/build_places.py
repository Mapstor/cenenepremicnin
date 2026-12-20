#!/usr/bin/env python3
"""Neighbourhood list for src/lib/places.ts: cadastral communities (katastrske občine) with enough sales.

Reads src/data/etn/sales-*.json.gz and writes src/data/places/ko.json:
  [[municipality, KO code, KO name, market sales of apartments and houses since 2007], ...]
Only municipalities with at least two such communities are listed. Same rules as koPages() in
src/lib/places.ts; the pages compute their numbers at build time from the sales files.

Run after build_etn.py:  python3 scripts/etn/build_places.py
"""
import glob
import gzip
import json
import os
import re
from collections import Counter, defaultdict

MIN_SALES = 100  # KO_MIN_SALES in src/lib/places.ts


def ko_name(n):
    out = []
    for i, w in enumerate(n.split(" ")):
        if i and re.fullmatch(r"(?i)(i{1,3}|iv|vi{0,3})", w):
            w = w.upper()
        elif i and w in ("Predmestje", "Vrata", "Vas", "Breg", "Del", "Polje", "Gora"):
            w = w.lower()
        out.append(w)
    return " ".join(out)


def main():
    n = Counter()
    names = defaultdict(Counter)
    for f in sorted(glob.glob("src/data/etn/sales-*.json.gz")):
        for s in json.load(gzip.open(f)):
            if not s["m"] or not s["ko"] or s["t"] not in ("stanovanje", "hisa"):
                continue
            kos = (s["parts"][0].get("kos") if s["parts"] else None) or s["ko"]
            k = (s["ob"], kos)
            n[k] += 1
            names[k][s["ko"]] += 1
    big = [k for k, v in n.items() if v >= MIN_SALES]
    per = Counter(ob for ob, _ in big)
    rows = sorted(
        ([ob, kos, ko_name(names[(ob, kos)].most_common(1)[0][0]), n[(ob, kos)]] for ob, kos in big if per[ob] >= 2),
        key=lambda r: -r[3],
    )
    os.makedirs("src/data/places", exist_ok=True)
    with open("src/data/places/ko.json", "w", encoding="utf-8") as fh:
        json.dump(rows, fh, ensure_ascii=False, separators=(",", ":"))
    print(f"neighbourhoods {len(rows)} in {len({r[0] for r in rows})} municipalities")


if __name__ == "__main__":
    main()
