"""Baut die Kartengeometrie (Länder & Regionen) und Referenzpunkte.

Eingabe: Natural Earth 10m admin-1 + populated places (GeoJSON, github.com/nvkelso/natural-earth-vector)
Ausgabe: build/units.geojson (Polygone) und build/points.json (Referenzort je Einheit)

Granularität:
  ADMIN1  -> jedes Bundesland / jede Provinz ist eine eigene Einheit
  REGION  -> Provinzen werden zu Großregionen zusammengefasst (z.B. Andalusien, Toskana)
  sonst   -> das Land ist eine Einheit
"""
import json, sys, re, unicodedata
from collections import defaultdict
from shapely.geometry import shape, mapping, Point
from shapely.ops import unary_union
from shapely.prepared import prep

SRC = sys.argv[1] if len(sys.argv) > 1 else "."
OUT = sys.argv[2] if len(sys.argv) > 2 else "build"

ADMIN1 = set("""USA CAN MEX BRA ARG CHL PER COL BOL ECU VEN AUS NZL CHN IND IDN MYS JPN ZAF NAM BWA KEN TZA
ETH MAR EGY DZA LBY SDN COD AGO MOZ MDG TUR IRN SAU PAK KAZ UZB MNG RUS THA VNM MMR LKA NOR SWE FIN GRC PRT
HRV CUB DEU OMN CRI MEX NPL ISL TUN""".split())
REGION = {"ESP": "region", "ITA": "region", "FRA": "region", "PHL": "region", "GBR": "geonunit"}
SKIP = {"ATA", "ATF"}
GBR_DE = {"England": "England", "Scotland": "Schottland", "Wales": "Wales", "Northern Ireland": "Nordirland"}

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:28]

adm = json.load(open(f"{SRC}/ne_10m_admin_1_states_provinces.geojson"))["features"]
places = json.load(open(f"{SRC}/ne_10m_populated_places_simple.geojson"))["features"]

groups = defaultdict(lambda: {"geoms": [], "name": None, "iso": None, "kind": None, "a2": None})
for f in adm:
    p = f["properties"]
    iso = p["adm0_a3"]
    if iso in SKIP or not f["geometry"]:
        continue
    g = shape(f["geometry"])
    if not g.is_valid:
        g = g.buffer(0)
    if iso in ADMIN1:
        uid, name, kind = f"{iso}-{slug(p['name'] or p['adm1_code'])}", (p.get("name_de") or p["name"]), "admin1"
    elif iso in REGION and p.get(REGION[iso]):
        r = p[REGION[iso]]
        if iso == "PHL":
            r = re.sub(r"\s*\(.*?\)", "", r)
        uid, name, kind = f"{iso}-{slug(r)}", GBR_DE.get(r, r), "region"
    else:
        uid, name, kind = iso, None, "country"
    G = groups[uid]
    G["geoms"].append(g); G["iso"] = iso; G["kind"] = kind; G["a2"] = p["iso_a2"]; G["admin"] = p["admin"]
    G["name"] = G["name"] or name

# Küstenlinie = Außengrenze aller Landflächen. Eine Einheit gilt als "am Meer", wenn ein
# nennenswerter Teil ihrer Grenze auf dieser Küstenlinie liegt.
land = unary_union([unary_union(G["geoms"]) for G in groups.values()]).buffer(0)
coastline = land.boundary

feats, points = [], []
pl = [(shape(x["geometry"]), x["properties"]) for x in places]
for uid, G in groups.items():
    geom = unary_union(G["geoms"])
    pg = prep(geom)
    best = None
    for pt, pp in pl:
        if pp.get("adm0_a3") not in (G["iso"], None) and pp.get("sov_a3") != G["iso"]:
            pass
        if pg.contains(pt) and (best is None or (pp.get("pop_max") or 0) > (best[1].get("pop_max") or 0)):
            best = (pt, pp)
    if best:
        ref, place = best[0], best[1]["name"]
    else:
        ref, place = geom.representative_point(), None
    try:
        shared = geom.boundary.intersection(coastline.buffer(0.02)).length
    except Exception:
        shared = 0
    coast = shared > 0.15
    feats.append({"type": "Feature", "properties": {"id": uid, "iso": G["iso"], "kind": G["kind"]}, "geometry": mapping(geom)})
    points.append({"id": uid, "iso": G["iso"], "a2": G["a2"], "admin": G["admin"], "kind": G["kind"],
                   "name": G["name"], "place": place, "coast": coast, "lat": round(ref.y, 3), "lon": round(ref.x, 3)})

json.dump({"type": "FeatureCollection", "features": feats}, open(f"{OUT}/units.geojson", "w"))
json.dump(points, open(f"{OUT}/points.json", "w"), ensure_ascii=False, indent=0)
print(len(points), "Einheiten")
