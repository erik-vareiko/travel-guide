"""Fetch toilets, bins, smoking areas, convenience stores and currency exchanges for
central Tokyo from OpenStreetMap (Overpass API) and write compact layers to public/poi/tokyo/.
Curated exchange offices from scripts/exchange_extra.json are merged in (they win over
OSM points within 60 m).

Usage:
    uv run scripts/tokyo/fetch_poi.py                 # query Overpass
    uv run scripts/tokyo/fetch_poi.py overpass.json   # reuse a saved Overpass response
"""

import json
import math
import pathlib
import sys
import urllib.parse
import urllib.request

BBOX = "35.60,139.56,35.76,139.88"  # south, west, north, east
QUERY = f"""[out:json][timeout:180];
(
 nwr["amenity"="toilets"]({BBOX});
 nwr["amenity"="waste_basket"]({BBOX});
 nwr["amenity"="recycling"]["recycling_type"!="centre"]({BBOX});
 nwr["amenity"="smoking_area"]({BBOX});
 nwr["smoking"~"designated|dedicated"]["amenity"!="restaurant"]({BBOX});
 nwr["shop"="convenience"]({BBOX});
 nwr["amenity"="bureau_de_change"]({BBOX});
);
out center tags;"""
ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT.parents[1] / "public" / "poi" / "tokyo"
EXTRA = ROOT / "exchange_extra.json"


def fetch() -> list[dict]:
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for ep in ENDPOINTS:
        try:
            req = urllib.request.Request(ep, data=body, headers={"User-Agent": "tokyo-guide/1.0"})
            with urllib.request.urlopen(req, timeout=240) as r:
                return json.load(r)["elements"]
        except Exception as e:  # noqa: BLE001 - try the next mirror
            print(f"{ep}: {e}", file=sys.stderr)
    sys.exit("All Overpass endpoints failed")


def pos(e: dict) -> tuple[float, float] | None:
    if "lat" in e:
        return round(e["lon"], 5), round(e["lat"], 5)
    if "center" in e:
        return round(e["center"]["lon"], 5), round(e["center"]["lat"], 5)
    return None


def label(t: dict) -> str:
    return t.get("name:en") or t.get("name") or ""


def main() -> None:
    elements = json.load(open(sys.argv[1]))["elements"] if len(sys.argv) > 1 else fetch()
    layers: dict[str, list] = {"toilets": [], "bins": [], "smoking": [], "konbini": [], "exchange": []}
    for e in elements:
        t, p = e.get("tags", {}), pos(e)
        if not p:
            continue
        a = t.get("amenity")
        if a == "toilets":
            if t.get("access") in ("private", "no"):
                continue
            flags = ("w" if t.get("wheelchair") == "yes" else "") + ("f" if t.get("fee") == "yes" else "") \
                + ("c" if t.get("access") == "customers" else "")
            layers["toilets"].append([*p, label(t), flags, t.get("opening_hours", "")])
        elif a == "waste_basket":
            layers["bins"].append([*p, label(t), "b"])
        elif a == "recycling":
            kinds = [k for k in ("cans", "plastic_bottles", "glass_bottles", "pet") if t.get(f"recycling:{k}") == "yes"]
            if kinds:
                layers["bins"].append([*p, label(t), "r"])
        elif a == "smoking_area" or t.get("smoking") in ("designated", "dedicated"):
            kind = "" if a == "smoking_area" else (a or t.get("shop") or "")
            layers["smoking"].append([*p, label(t), kind])
        elif a == "bureau_de_change":
            name = t.get("name:en") or t.get("brand:en") or t.get("name") or t.get("brand") or ""
            layers["exchange"].append([*p, name, t.get("opening_hours", ""), ""])
        elif t.get("shop") == "convenience":
            layers["konbini"].append([*p, t.get("brand:en") or t.get("brand") or label(t)])
    if EXTRA.exists():
        extra = [[round(x["lng"], 5), round(x["lat"], 5), x["name"], x.get("hours", ""), x.get("note", "")] for x in json.loads(EXTRA.read_text())]
        near = lambda a, b: math.hypot((a[0] - b[0]) * 90.4, (a[1] - b[1]) * 111.0) < 0.06  # km
        layers["exchange"] = extra + [r for r in layers["exchange"] if not any(near(r, x) for x in extra)]
    OUT.mkdir(parents=True, exist_ok=True)
    for name, rows in layers.items():
        (OUT / f"{name}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
        print(f"{name}: {len(rows)}")


if __name__ == "__main__":
    main()
