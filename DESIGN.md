# DESIGN.md: cenenepremicnin.com

## Picked look: G "Vse pike" (12 Dec 2026)

Chosen by Marko from round 3 on the design canvas "cenenepremicnin.com: three looks"
(https://claude.ai/artifact/22hm9h1WceQanzabcuMnNi, page "Krog 3"). Passed over: H "Satje"
(hex cells) and I "Nočne luči" (dark night lights); earlier rounds A–F.

Brief behind it: the map is the page. No "latest sale" headline: the data is not live, it changes
when GURS publishes a new ETN export, and the page says so.

- **Main visual:** every recorded sale of one year is one dot. Apartments #203a8f, houses #e0502a,
  land #2c7a4b, business premises #7b3fa6. Dots come in month by month (one path per month).
- **Controls:** layer buttons (Stanovanja in hiše, Zemljišča, Poslovni prostori), year 2007–now,
  search with suggestions for streets/addresses (all-year sales drawn as orange rings, the house
  filled orange, list under the map) and municipalities/regions. Region rows and year bars below drive the map too.
- **Page:** #eef0f3 background, white panels with 1px #d3d8e0 borders, ink #1b2130, accent for
  buttons #c43d18 (white text passes 4.5:1). Links underlined with an #e0502a line.
- **Type:** Schibsted Grotesk 400/700/800 (self-hosted via @fontsource). Lining figures.
- **Layout:** map and side column (panel + legend) share one grid cell on desktop; on phones the
  side column drops under the map. The map fits Slovenia into the area the column leaves free.
- **Info boxes:** popup kept inside the map on desktop; on phones and touch screens a sheet at the
  bottom of the map, outside the map's gesture area (14 Dec 2026, after a cut-off popup on iPhone).
- **Stats pages:** fact cards, CSS bar charts per year (short year labels on phones), blue-header
  number tables; secondary columns hidden on phones.
- **Motion:** month-by-month fade of the dots, a 550 ms glide when zooming. Nothing else moves.
  Reduced motion: no fade, no glide.
- **Ads:** the site is not with Raptive; no ad spaces drawn yet.

Data: `scripts/etn/build_dots.py` → `public/data/map/` (see `scripts/etn/README.md`).
