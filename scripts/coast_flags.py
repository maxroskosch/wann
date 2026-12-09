"""Markiert Einheiten am Meer: In der TopoJSON-Karte ist jeder Bogen, den nur eine Einheit nutzt,
Küstenlinie (geteilte Bögen sind Landgrenzen). Schreibt das Feld "coast" in data/points.json."""
import json, math, sys
from collections import Counter, defaultdict

topo = json.load(open(sys.argv[1]))
pts_path = sys.argv[2]
geoms = topo["objects"]["units"]["geometries"]
sc, tr = topo["transform"]["scale"], topo["transform"]["translate"]

def arc_len(a):
    x = y = 0; pts = []
    for dx, dy in a:
        x += dx; y += dy
        pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
    return sum(math.hypot(p[0] - q[0], (p[1] - q[1])) for p, q in zip(pts, pts[1:]))

lens = [arc_len(a) for a in topo["arcs"]]
use = Counter()
owner = defaultdict(set)

def walk(g, cb):
    t = g.get("type")
    rings = g["arcs"] if t == "Polygon" else [r for poly in g["arcs"] for r in poly] if t == "MultiPolygon" else []
    for ring in rings:
        for i in ring:
            cb(i if i >= 0 else ~i)

for g in geoms:
    seen = set()
    walk(g, lambda i: seen.add(i))
    for i in seen:
        use[i] += 1
        owner[g["properties"]["id"]].add(i)

coast_len = {uid: sum(lens[i] for i in arcs if use[i] == 1) for uid, arcs in owner.items()}
pts = json.load(open(pts_path))
for p in pts:
    p["coast"] = coast_len.get(p["id"], 1.0) > 0.15  # Punkte ohne Fläche: Inseln
json.dump(pts, open(pts_path, "w"), ensure_ascii=False, indent=0)
print(sum(p["coast"] for p in pts), "von", len(pts), "am Meer")
