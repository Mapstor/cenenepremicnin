#!/usr/bin/env python3
"""Download GURS's current ETN sales export, every year, from Javni geodetski podatki (JGP).

    python3 scripts/etn/fetch_gurs.py <raw dir>          download into raw/2007/, raw/2008/, ...
    python3 scripts/etn/fetch_gurs.py --date             print the current export date (YYYY-MM-DD)

The JGP page lists ETN products in display group 127; product 403 is "Kupoprodajni posli za
območje Slovenije po letih". For each year the API returns a signed download link (no login).
All files must carry the same export date, otherwise the years do not add up (build_etn.py
checks this too). Standard library only, so it runs anywhere.
"""
import datetime
import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import zipfile

API = "https://ipi.eprostor.gov.si/jgp-service-api"
GROUP, PRODUCT = 127, 403
UA = {"User-Agent": "cenenepremicnin.com data refresh (info@cenenepremicnin.com)"}


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
                return r.read()
        except Exception as e:  # GURS's service has bad minutes; retry with backoff
            if i == tries - 1:
                raise
            print(f"  retry {i + 1} after {e}", file=sys.stderr)
            time.sleep(10 * (i + 1))


def product():
    items = json.loads(get(f"{API}/display-views/groups/{GROUP}/composite-products"))
    return next(p for p in items if p["compositeProductId"] == PRODUCT)


def export_date(p):
    return datetime.datetime.fromtimestamp(p["compositeProductResultTimestamp"] / 1000, datetime.timezone.utc).date()


def main():
    p = product()
    when = export_date(p)
    if sys.argv[1:] == ["--date"]:
        print(when.isoformat())
        return
    raw = sys.argv[1]
    os.makedirs(raw, exist_ok=True)
    stamp = when.strftime("%Y%m%d")
    for year in range(2007, datetime.date.today().year + 1):
        q = urllib.parse.urlencode({"filterParam": "DRZAVA", "filterValue": "1", "filterYear": year})
        link = json.loads(get(f"{API}/display-views/groups/{GROUP}/composite-products/{p['displayCompositeProductId']}/file?{q}"))["url"]
        data = get(link)
        z = zipfile.ZipFile(io.BytesIO(data))
        names = z.namelist()
        dates = {m.group(1) for n in names if (m := re.search(r"_(\d{8})\.csv$", n))}
        if dates != {stamp}:
            # The export can be regenerated while we download; the caller retries later.
            sys.exit(f"{year}: file dates {sorted(dates)} differ from the export date {stamp}")
        d = os.path.join(raw, str(year))
        os.makedirs(d, exist_ok=True)
        z.extractall(d)
        print(f"{year}: {len(data) / 1e6:.1f} MB, {len(names)} files")
    print(f"export {when.isoformat()}")


if __name__ == "__main__":
    main()
