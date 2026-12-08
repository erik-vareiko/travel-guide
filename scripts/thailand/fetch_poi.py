"""Fetch convenience stores, currency exchanges, pharmacies and hospitals for the guide's
cities from OpenStreetMap (Overpass API) and write compact layers to public/poi/thailand/.

Usage:
    uv run scripts/thailand/fetch_poi.py                 # query Overpass
    uv run scripts/thailand/fetch_poi.py overpass.json   # reuse a saved Overpass response
Raw per-city responses are cached in scripts/thailand/.overpass/ (git-ignored); delete it to refresh.
"""

import json
import pathlib
import sys
import time
import urllib.parse
import urllib.request

# south, west, north, east
BBOXES = {
    "bkk": "13.62,100.42,13.88,100.68",
    "pty": "12.84,100.76,13.00,100.95",
    "hhq": "12.48,99.90,12.64,100.00",
    "hkt": "7.75,98.25,8.10,98.45",
    "phi": "7.66,98.72,7.79,98.80",
    "cnx": "18.73,98.92,18.84,99.04",
    "kbv": "7.95,98.75,8.12,98.95",
    "usm": "9.40,99.90,9.82,100.10",
}
FILTERS = [
    '["shop"="convenience"]',
    '["amenity"="bureau_de_change"]',
    '["amenity"="pharmacy"]',
    '["healthcare"="pharmacy"]["amenity"!="pharmacy"]',
    '["amenity"="hospital"]',
]
def query(bbox: str) -> str:
    return "[out:json][timeout:180];\n(\n" + "".join(f" nwr{f}({bbox});\n" for f in FILTERS) + ");\nout center tags;"


ENDPOINTS = [
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
OUT = pathlib.Path(__file__).resolve().parents[2] / "public" / "poi" / "thailand"
# Raw responses per city, so a flaky mirror only costs the cities still missing. Delete to refresh.
CACHE = pathlib.Path(__file__).resolve().parent / ".overpass"


def fetch_city(city: str, bbox: str) -> list[dict]:
    body = urllib.parse.urlencode({"data": query(bbox)}).encode()
    cache = CACHE / f"{city}.json"
    if cache.exists():
        return json.loads(cache.read_text())["elements"]
    for attempt in range(8):
        for ep in ENDPOINTS:
            try:
                req = urllib.request.Request(ep, data=body, headers={"User-Agent": "thailand-guide/1.0"})
                with urllib.request.urlopen(req, timeout=240) as r:
                    els = json.load(r)["elements"]
                print(f"{city}: {len(els)} elements from {ep}", file=sys.stderr)
                CACHE.mkdir(exist_ok=True)
                cache.write_text(json.dumps({"elements": els}))
                return els
            except Exception as e:  # noqa: BLE001 - try the next mirror
                print(f"{city} {ep}: {e}", file=sys.stderr)
        time.sleep(15 * (attempt + 1))
    sys.exit(f"{city}: all Overpass endpoints failed")


def fetch() -> list[dict]:
    """One query per city keeps each request small enough for the public mirrors."""
    out: list[dict] = []
    for city, bbox in BBOXES.items():
        out += fetch_city(city, bbox)
        time.sleep(2)
    return out


def pos(e: dict) -> tuple[float, float] | None:
    if "lat" in e:
        return round(e["lon"], 5), round(e["lat"], 5)
    if "center" in e:
        return round(e["center"]["lon"], 5), round(e["center"]["lat"], 5)
    return None


def label(t: dict) -> str:
    return t.get("name:en") or t.get("brand:en") or t.get("name") or t.get("brand") or ""


def main() -> None:
    elements = json.load(open(sys.argv[1]))["elements"] if len(sys.argv) > 1 else fetch()
    layers: dict[str, list] = {"konbini": [], "exchange": [], "pharmacy": [], "hospital": []}
    seen: set[tuple[str, float, float]] = set()
    for e in elements:
        t, p = e.get("tags", {}), pos(e)
        if not p:
            continue
        a = t.get("amenity")
        if t.get("shop") == "convenience":
            kind, row = "konbini", [*p, label(t)]
        elif a == "bureau_de_change":
            kind, row = "exchange", [*p, label(t), t.get("opening_hours", "")]
        elif a == "pharmacy" or t.get("healthcare") == "pharmacy":
            kind, row = "pharmacy", [*p, label(t), t.get("opening_hours", "")]
        elif a == "hospital":
            kind, row = "hospital", [*p, label(t), t.get("emergency", ""), t.get("phone", "")]
        else:
            continue
        key = (kind, p[0], p[1])
        if key in seen:
            continue
        seen.add(key)
        layers[kind].append(row)
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, rows in layers.items():
        (OUT / f"{kind}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
        print(f"{kind}: {len(rows)}")


if __name__ == "__main__":
    main()
