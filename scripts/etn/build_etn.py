#!/usr/bin/env python3
"""Build the site's sales data from GURS ETN exports (Evidenca trga nepremičnin).

Input:  a folder with one sub-folder per recording year, each holding the unzipped
        ETN_SLO_<year>_KPP_<date>.zip from GURS JGP (Javni geodetski podatki):
        *POSLI*.csv, *DELISTAVB*.csv, *ZEMLJISCA*.csv, *sifranti*.csv
Output: src/data/etn/ (see write_outputs and scripts/etn/README.md)

Rules (decided 11. 12. 2026):
- A file's year is the year GURS recorded the contract, not the contract year. All
  files are merged and each contract (ID_POSLA) is kept once, in its latest version
  (DATUM_ZADNJE_SPREMEMBE_POSLA). Only base contracts (VRSTA_AKTA = 1), no annexes.
- Totals count every recorded sale; this matches GURS's published annual counts.
- "Market" sales (default list): TRZNOST_POSLA in 1, 2, 4, 5 and VRSTA_KUPOPRODAJNEGA_POSLA
  in 1 (open market) or 2 (voluntary auction). Everything else is labelled non-market.
- Price per m² only for apartments, only for market sales GURS has not flagged as having
  incomplete data (TRZNOST_POSLA = 2), only when the whole apartment was sold (share 1/1)
  and the contract price is not shared with other parts (garage, parking) at one price.
"""
import csv, datetime, glob, gzip, json, os, re, sys
from collections import Counter, defaultdict
from fractions import Fraction

from pyproj import Transformer

D96 = Transformer.from_crs("EPSG:3794", "EPSG:4326", always_xy=True)

# GURS annual report 2025 (Preglednica 3), recorded sales of residential property.
# 2025 is provisional in the report. Used only to check the merge.
GURS_REPORT = {"2021": (11667, 7133), "2022": (10236, 7055), "2023": (8996, 5583),
               "2024": (7312, 4744), "2025": (8454, 5593)}

TYPE = {"1": "hisa", "2": "stanovanje", "3": "parkirno", "4": "garaza", "5": "poslovni", "6": "poslovni",
        "7": "poslovni", "8": "poslovni", "9": "poslovni", "10": "poslovni", "11": "poslovni",
        "12": "poslovni", "13": "kmetijski", "14": "pomozni", "15": "drugo"}
PRIORITY = ["stanovanje", "hisa", "poslovni", "kmetijski", "garaza", "parkirno", "pomozni", "drugo"]
# Generic words stay lower case after the first word (Novo mesto, Nova vas, Lenart v Slovenskih goricah).
LOWER = {"ulica", "cesta", "pot", "trg", "pod", "na", "ob", "v", "pri", "nad", "in", "za", "pred", "med", "s", "z",
         "do", "od", "mesto", "vas", "goricah", "gorice", "naselje", "breg", "hrib", "dol", "polje",
         "steza", "nabrežje", "drevored", "brigade", "brigad", "bataljona", "divizije", "korpusa", "odreda",
         "heroja", "talcev", "borcev", "prvoborcev", "osvoboditve", "revolucije", "proletarskih", "narodnega",
         "ljudske", "zmage", "svobode", "upora",
         # month names in street names such as "Cesta 1. maja", "Ulica 4. julija"
         "januarja", "februarja", "marca", "aprila", "maja", "junija", "julija", "avgusta", "septembra",
         "oktobra", "novembra", "decembra"}


def date(s):
    try:
        return datetime.datetime.strptime(s.strip(), "%d.%m.%Y").date()
    except Exception:
        return None


def num(s):
    s = (s or "").strip().replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def share(s):
    try:
        return Fraction(s.strip()) if s and s.strip() else Fraction(1)
    except (ValueError, ZeroDivisionError):
        return None


def tc(s):
    """Slovenian-style title case for GURS upper-case names."""
    out = []
    for i, w in enumerate((s or "").strip().lower().split()):
        if i > 0 and w in LOWER:
            out.append(w)
        else:
            out.append("-".join(p[:1].upper() + p[1:] for p in w.split("-")))
    return " ".join(out)


def address(r):
    street, town = r.get("ULICA", "").strip(), r.get("NASELJE", "").strip()
    hs = (r.get("HISNA_STEVILKA", "").strip() + r.get("DODATEK_HS", "").strip().lower())
    if street:
        line = f"{tc(street)} {hs}".strip()
        return f"{line}, {tc(town)}" if town and town != street else line
    if town:
        return f"{tc(town)} {hs}".strip()
    return ""


def latlon(e, n):
    e, n = num(e), num(n)
    if not e or not n:
        return None
    lon, lat = D96.transform(e, n)
    if 45.3 < lat < 46.95 and 13.3 < lon < 16.7:
        return round(lat, 5), round(lon, 5)
    return None


def read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def load_regions(ts_path):
    src = open(ts_path, encoding="utf-8").read()
    block = src.split("REGION_MAPPING")[1].split("};")[0]
    return {o: reg for reg, body in re.findall(r"'([^']+)':\s*\[(.*?)\]", block, re.S)
            for o in re.findall(r"'([^']+)'", body)}


def main(raw, out, regions_ts):
    region_of = load_regions(regions_ts)
    posli, src = {}, {}
    exports = set()
    for ydir in sorted(glob.glob(os.path.join(raw, "20*"))):
        y = os.path.basename(ydir)
        f = glob.glob(os.path.join(ydir, "*POSLI*.csv"))[0]
        exports.add(re.search(r"_(\d{8})\.csv$", f).group(1))
        for p in read(f):
            k = p["ID_POSLA"]
            ch = date(p["DATUM_ZADNJE_SPREMEMBE_POSLA"]) or datetime.date(1900, 1, 1)
            old = posli.get(k)
            if old is None or ch >= (date(old["DATUM_ZADNJE_SPREMEMBE_POSLA"]) or datetime.date(1900, 1, 1)):
                posli[k], src[k] = p, y
    if len(exports) != 1:
        sys.exit(f"Mixed export dates {sorted(exports)}: download all years from one GURS export.")
    export = sorted(exports)[0]

    deli, zem = defaultdict(list), defaultdict(list)
    for ydir in sorted(glob.glob(os.path.join(raw, "20*"))):
        y = os.path.basename(ydir)
        for r in read(glob.glob(os.path.join(ydir, "*DELISTAVB*.csv"))[0]):
            if src.get(r["ID_POSLA"]) == y:
                deli[r["ID_POSLA"]].append(r)
        for r in read(glob.glob(os.path.join(ydir, "*ZEMLJISCA*.csv"))[0]):
            if src.get(r["ID_POSLA"]) == y:
                zem[r["ID_POSLA"]].append(r)

    # Municipality from the cadastral municipality code when OBCINA is blank or misspelled:
    # the most common valid municipality name recorded for that KO code.
    ko_votes = defaultdict(Counter)
    for rows in list(deli.values()) + list(zem.values()):
        for r in rows:
            ob = r["OBCINA"].strip()
            if ob in region_of:
                ko_votes[r["SIFRA_KO"].strip()][ob] += 1
    ko_ob = {ko: c.most_common(1)[0][0] for ko, c in ko_votes.items()}

    sales, unmapped = [], Counter()
    verify = defaultdict(Counter)
    for k, p in posli.items():
        if p["VRSTA_AKTA"] != "1":
            continue
        d = date(p["DATUM_SKLENITVE_POGODBE"])
        if not d or d.year < 2007 or d > datetime.date.today():
            continue
        price = num(p["POGODBENA_CENA_ODSKODNINA"])
        status, kind = p["TRZNOST_POSLA"], p["VRSTA_KUPOPRODAJNEGA_POSLA"]
        market = status in ("1", "2", "4", "5") and kind in ("1", "2")

        parts, seen = [], set()
        for r in deli.get(k, []):
            key = (r["SIFRA_KO"], r["STEVILKA_STAVBE"], r["STEVILKA_DELA_STAVBE"])
            if key in seen:
                continue
            seen.add(key)
            t = TYPE.get(r["VRSTA_DELA_STAVBE"], "drugo")
            area = num(r["PRODANA_UPORABNA_POVRSINA_DELA_STAVBE"]) or num(r["UPORABNA_POVRSINA"]) \
                or num(r["PRODANA_POVRSINA_DELA_STAVBE"]) or num(r["PRODANA_POVRSINA"])
            built = int(r["LETO_IZGRADNJE_DELA_STAVBE"]) if r["LETO_IZGRADNJE_DELA_STAVBE"].strip().isdigit() else None
            parts.append({
                "t": t, "a": round(area, 1) if area else None, "y": built,
                "new": r["NOVOGRADNJA"].strip() == "1",
                "sh": str(share(r["PRODANI_DELEZ_DELA_STAVBE"])) if share(r["PRODANI_DELEZ_DELA_STAVBE"]) is not None else None,
                "pr": num(r["POGODBENA_CENA_DELA_STAVBE"]),
                "rooms": int(r["STEVILO_SOB"]) if r["STEVILO_SOB"].strip().isdigit() else None,
                "fl": r["NADSTROPJE_DELA_STAVBE"].strip() or None,
                "addr": address(r), "ob": r["OBCINA"].strip(), "ko": tc(r["IME_KO"]), "kos": r["SIFRA_KO"].strip(),
                "ll": latlon(r["E_CENTROID"], r["N_CENTROID"]),
                # GURS identity of the building part, to find other sales of the same property.
                "pid": f"{r['SIFRA_KO'].strip()}/{r['STEVILKA_STAVBE'].strip()}/{r['STEVILKA_DELA_STAVBE'].strip()}"
                if r["STEVILKA_STAVBE"].strip().isdigit() and r["STEVILKA_DELA_STAVBE"].strip().isdigit() else None,
                "vat": num(r["STOPNJA_DDV_DELA_STAVBE"]),
                "note": r["OPOMBE_O_NEPREMICNINI"].strip() or None,
            })
            if r["VRSTA_DELA_STAVBE"] in ("1", "2"):
                verify[d.year][r["VRSTA_DELA_STAVBE"]] += 1
        land = []
        for r in zem.get(k, []):
            land.append({"v": r["VRSTA_ZEMLJISCA"], "a": num(r["POVRSINA_PARCELE"]),
                         "sh": r["PRODANI_DELEZ_PARCELE"].strip() or "1/1",
                         "ob": r["OBCINA"].strip(), "ko": tc(r["IME_KO"]), "kos": r["SIFRA_KO"].strip(),
                         "ll": latlon(r["E_CENTROID"], r["N_CENTROID"]),
                         "pid": f"{r['SIFRA_KO'].strip()}/{r['PARCELNA_STEVILKA'].strip()}" if r["PARCELNA_STEVILKA"].strip() else None,
                         "pr": num(r["POGODBENA_CENA_PARCELE"]),
                         "note": r["OPOMBE_O_NEPREMICNINI"].strip() or None})

        if parts:
            parts.sort(key=lambda x: PRIORITY.index(x["t"]))
            main_t, lead = parts[0]["t"], parts[0]
            ob, ll, addr, ko, kos = lead["ob"], lead["ll"], lead["addr"], lead["ko"], lead["kos"]
        elif land:
            main_t, lead = "zemljisce", None
            ob, ll, addr, ko, kos = land[0]["ob"], land[0]["ll"], land[0]["ko"], land[0]["ko"], land[0]["kos"]
        else:
            continue

        # Price per m²: apartments only, see module docstring.
        eurm2 = None
        if main_t == "stanovanje" and market and status != "2" and price and lead["a"] and lead["a"] >= 10 \
                and lead["sh"] == "1":
            others = parts[1:]
            if not others:
                eurm2 = price / lead["a"]
            elif lead["pr"] and all(o["pr"] for o in others) and lead["pr"] != price:
                eurm2 = lead["pr"] / lead["a"]
        package = len(parts) > 1 and not (parts[0]["pr"] and all(o["pr"] for o in parts[1:]) and parts[0]["pr"] != price)

        if ob not in region_of:
            ob = ko_ob.get(kos, ob)
        region = region_of.get(ob)
        if not region:
            unmapped[ob] += 1
        sales.append({
            "id": int(k), "d": d.isoformat(), "p": price, "t": main_t, "m": market, "st": status, "k": kind,
            "ob": tc(ob), "reg": region, "ko": ko, "addr": addr, "ll": ll,
            "eurm2": round(eurm2) if eurm2 else None, "pkg": package,
            "parts": parts, "land": land,
        })
    link_history(sales)
    write_outputs(out, export, sales, verify, unmapped)


def link_history(sales):
    """Other sales of the same property, 2007 to now.

    A property is the main building part (the apartment, house or other part that gives the sale its
    type) by GURS's cadastral community / building / part number; for land-only sales it is the plot.
    Each sale gets "h": [[date, id, price, market, parts in contract], ...] of the other sales, oldest first.
    """
    def keys(s):
        main = [p["pid"] for p in s["parts"] if p["t"] == s["t"] and p["pid"]]
        if main:
            return set(main)
        if not s["parts"]:
            return {f"z:{l['pid']}" for l in s["land"] if l["pid"]}
        return set()
    by_key = defaultdict(list)
    for s in sales:
        for k in keys(s):
            by_key[k].append(s)
    linked = 0
    for s in sales:
        others = {}
        for k in keys(s):
            for o in by_key[k]:
                if o["id"] != s["id"]:
                    others[o["id"]] = o
        # [date, id, price, market, parts and plots in that contract]: a price for many parts is not this property's price.
        s["h"] = [[o["d"], o["id"], o["p"], o["m"], len(o["parts"]) + len(o["land"])]
                  for o in sorted(others.values(), key=lambda o: (o["d"], o["id"]))][:30]
        linked += bool(s["h"])
    print("sales with another sale of the same property:", linked, "of", len(sales))


def write_outputs(out, export, sales, verify, unmapped):
    os.makedirs(out, exist_ok=True)
    sales.sort(key=lambda s: (s["d"], s["id"]), reverse=True)
    by_year = defaultdict(list)
    for s in sales:
        by_year[s["d"][:4]].append(s)
    for y, rows in by_year.items():
        with gzip.open(os.path.join(out, f"sales-{y}.json.gz"), "wt", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))
    check = {}
    for y, (ga, gh) in GURS_REPORT.items():
        a, h = verify[int(y)]["2"], verify[int(y)]["1"]
        check[y] = {"apartments": a, "gurs_apartments": ga, "houses": h, "gurs_houses": gh,
                    "apt_pct": round(a / ga * 100, 1), "house_pct": round(h / gh * 100, 1)}
    meta = {
        "source": "Geodetska uprava RS, Evidenca trga nepremičnin (ETN), Javni geodetski podatki",
        "export_date": f"{export[:4]}-{export[4:6]}-{export[6:]}",
        "generated": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "sales": len(sales), "market_sales": sum(s["m"] for s in sales),
        "by_year": {y: {"all": len(r), "market": sum(s["m"] for s in r)} for y, r in sorted(by_year.items())},
        "newest_contract": sales[0]["d"] if sales else None,
        "gurs_check": check, "unmapped_municipalities": dict(unmapped),
    }
    json.dump(meta, open(os.path.join(out, "meta.json"), "w"), ensure_ascii=False, indent=1)
    print(json.dumps({k: meta[k] for k in ("export_date", "sales", "market_sales", "newest_contract", "unmapped_municipalities")}, ensure_ascii=False))
    for y, c in check.items():
        print(y, c)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit("usage: build_etn.py <raw-dir> <out-dir> <scripts/build-regions.ts>")
    main(*sys.argv[1:])
