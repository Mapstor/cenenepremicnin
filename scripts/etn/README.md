# ETN sales data

Source: Geodetska uprava RS (GURS), Evidenca trga nepremičnin (ETN), free download from
Javni geodetski podatki: https://ipi.eprostor.gov.si/jgp/data →
Trg in vrednosti nepremičnin → Evidenca trga nepremičnin → Prenos podatkov →
"Kupoprodajni posli za območje Slovenije po letih".

## Refresh

1. Download every year (2007 to the current year) from the same export. All file names
   must end in the same date, e.g. `ETN_SLO_2024_KPP_20261121.zip`. The build stops if the
   dates differ, because the files only add up when they come from one export.
2. Unzip each into its own folder named by year: `raw/2007/`, `raw/2008/`, ...
3. Run:

   ```
   python3 scripts/etn/build_etn.py raw src/data/etn scripts/build-regions.ts
   ```

   It needs Python 3.10+ and `pyproj`.
4. Read the check it prints: recorded apartment and house sales per year against the
   counts in GURS's annual report (src/data/etn/meta.json, `gurs_check`). 2021–2024 should be
   within about 2 %.

The weekly GitHub Action `etn-export-check` opens an issue when GURS publishes a newer export.

## What the files hold

`src/data/etn/sales-<year>.json.gz`: every recorded sale (base contract, no annexes) by contract
year, newest first. One contract per record:

| key | meaning |
|---|---|
| `id` | ETN contract ID (ID_POSLA) |
| `d` | contract date |
| `p` | contract price in EUR |
| `t` | main property type: stanovanje, hisa, poslovni, kmetijski, garaza, parkirno, pomozni, drugo, zemljisce |
| `m` | market sale: GURS status 1, 2, 4 or 5 and open market or voluntary auction |
| `st` | GURS market status (TRZNOST_POSLA): 1 market, 2 market with incomplete data, 3 other, 4 unclassified (before 2015), 5 being checked |
| `k` | sale type (VRSTA_KUPOPRODAJNEGA_POSLA) |
| `ob`, `reg`, `ko` | municipality, statistical region, cadastral municipality |
| `addr`, `ll` | address of the main part and its location (WGS84) |
| `eurm2` | price per m², apartments only (see rules in build_etn.py) |
| `pkg` | one price covers several parts (e.g. apartment and garage) |
| `parts`, `land` | building parts and land parcels in the contract |

`src/data/etn/meta.json`: export date, counts per year and the GURS check.

## Homepage dot map

After `build_etn.py`, run `python3 scripts/etn/build_dots.py`. It writes `public/data/map/`:
`base.svg` (borders), `index.json` (municipality and region zoom boxes) and `<year>-<layer>.json`
(layers homes, land, business: counts per region and municipality, and the dots by month).
Counts are every recorded sale; a sale with no coordinates is counted but not drawn (common before 2010).

## Neighbourhood pages

Run `python3 scripts/etn/build_places.py` after `build_etn.py`. It writes `src/data/places/ko.json`: the
cadastral communities with at least 100 market sales of apartments and houses since 2007, in municipalities
that have at least two of them. The neighbourhood pages (`/statistika/<občina>/predel/<ko>`) and the links
from sale pages read it.

## Address search

Then run `python3 scripts/etn/build_addr.py`. It writes `src/data/addr/`: `index.json.gz` (one row per
street and municipality with recorded sales of buildings) and `s00`–`s31.json.gz` (the sales on each
street). `/api/naslov` reads them. Land-only sales have no street address at GURS and are left out.
Streets of the same name in one municipality are merged, and a cut-short name ("Prušnikova") is
merged into the full one ("Prušnikova ulica").
