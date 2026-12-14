#!/usr/bin/env python3
"""Safety gate for a data refresh: compare the new meta.json with the one the live site was built from.

    python3 scripts/etn/gate.py <old meta.json> <new meta.json>

Fails (exit 1) when the new export looks broken, so the old site stays up:
- export date or newest contract goes backwards,
- total sales drop by more than 0.5 %, or any full year before last drops by more than 1 %,
- our apartment or house counts for 2021-2024 drift more than 3 % from GURS's annual report.
"""
import json
import sys

old, new = (json.load(open(p, encoding="utf-8")) for p in sys.argv[1:3])
problems = []
if new["export_date"] < old["export_date"]:
    problems.append(f"export date went back: {old['export_date']} -> {new['export_date']}")
if new["newest_contract"] < old["newest_contract"]:
    problems.append(f"newest contract went back: {old['newest_contract']} -> {new['newest_contract']}")
if new["sales"] < old["sales"] * 0.995:
    problems.append(f"sales dropped: {old['sales']} -> {new['sales']}")
last_full = int(new["newest_contract"][:4]) - 1
for y, c in old["by_year"].items():
    n = new["by_year"].get(y, {}).get("all", 0)
    if int(y) < last_full and n < c["all"] * 0.99:
        problems.append(f"{y}: sales dropped {c['all']} -> {n}")
for y, c in (new.get("gurs_check") or {}).items():
    if 2021 <= int(y) <= 2024:
        for k in ("apt_pct", "house_pct"):
            if c.get(k) is not None and not 97 <= c[k] <= 103:
                problems.append(f"{y} {k} {c[k]} % of GURS's report")
print(f"gate: export {old['export_date']} -> {new['export_date']}, sales {old['sales']} -> {new['sales']}, "
      f"newest contract {old['newest_contract']} -> {new['newest_contract']}")
if problems:
    print("GATE FAILED:\n  " + "\n  ".join(problems))
    sys.exit(1)
print("gate passed")
