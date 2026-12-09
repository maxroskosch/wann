"""Echte Stationsmesswerte (Meteostat Bulk, CC BY-NC 4.0) je Referenzpunkt.

Für jede Region wird die nächste Station (max. 60 km) mit Tageswerten im Zeitraum 2005 bis 2024 gesucht.
Pro Monat werden nur Werte übernommen, die ausreichend vollständig sind (mind. 5 Jahre mit >= 70 % der Tage).
Ausgabe: data/stations.json  { id: { station, name, dist_km, tmax[12], rain[12], rdays[12], sun[12] } }
Fehlende Monatswerte sind null; die App fällt dann auf NASA POWER zurück.

Nutzung: python3 fetch_stations.py data/points.json data/stations.json
"""
import csv, gzip, io, json, math, os, sys, time, urllib.request, concurrent.futures as cf
from collections import defaultdict

PTS, OUT = sys.argv[1], sys.argv[2]
Y0, Y1 = 2005, 2024
MAX_KM = 60
UA = {"User-Agent": "wann-reisezeit/1.0 (github.com/maxroskosch/wann)"}

def get(url, tries=5):
    for a in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            time.sleep(5 * (a + 1))
        except Exception:
            time.sleep(5 * (a + 1))
    return None

def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

stations = json.loads(gzip.decompress(get("https://bulk.meteostat.net/v2/stations/lite.json.gz")))
cands = []
for s in stations:
    inv = (s.get("inventory") or {}).get("daily") or {}
    st, en = inv.get("start"), inv.get("end")
    if not st or not en or int(st[:4]) > 2014 or int(en[:4]) < 2018:
        continue
    loc = s.get("location") or {}
    if loc.get("latitude") is None:
        continue
    cands.append((s["id"], loc["latitude"], loc["longitude"], (s.get("name") or {}).get("en")))
print(len(cands), "Stationen mit Tageswerten", flush=True)

# grobes Raster für schnelle Nachbarsuche
grid = defaultdict(list)
for c in cands:
    grid[(int(c[1] // 1), int(c[2] // 1))].append(c)

def nearest(lat, lon):
    best = []
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            for c in grid[(int(lat // 1) + dy, int(lon // 1) + dx)]:
                d = km(lat, lon, c[1], c[2])
                if d <= MAX_KM:
                    best.append((d, c))
    return [c for _, c in sorted(best)[:3]]

DIM = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

def monthly(rows):
    # rows: date,tavg,tmin,tmax,prcp,snow,wdir,wspd,wpgt,pres,tsun
    # Viele Stationen (v.a. Tropen, SYNOP) melden trockene Tage nicht mit 0, sondern gar nicht.
    # Erkennung: fast nie eine 0 unter den gemeldeten Niederschlägen -> fehlender Wert an Tagen
    # mit Temperaturmeldung gilt als 0 mm.
    pr = [float(r[4]) for r in rows if len(r) > 4 and r[4]]
    omits_zero = len(pr) > 300 and sum(v == 0 for v in pr) / len(pr) < 0.2
    acc = defaultdict(lambda: {"t": [], "p": [], "s": [], "w": []})
    for r in rows:
        if len(r) < 11:
            continue
        y, m = int(r[0][:4]), int(r[0][5:7]) - 1
        if y < Y0 or y > Y1:
            continue
        a = acc[(y, m)]
        if r[3]: a["t"].append(float(r[3]))
        if r[4]: a["p"].append(float(r[4]))
        elif omits_zero and (r[3] or r[1]): a["p"].append(0.0)
        if r[10]: a["s"].append(float(r[10]) / 60)
        if r[7]: a["w"].append(float(r[7]))  # Windgeschwindigkeit Tagesmittel km/h
    out = {"tmax": [], "rain": [], "rdays": [], "sun": [], "wdays": []}
    for m in range(12):
        need = DIM[m] * 0.7
        ty = [sum(a["t"]) / len(a["t"]) for (y, mm), a in acc.items() if mm == m and len(a["t"]) >= need]
        py = [(sum(a["p"]) / len(a["p"]) * DIM[m], sum(v >= 1.0 for v in a["p"]) / len(a["p"]) * DIM[m])
              for (y, mm), a in acc.items() if mm == m and len(a["p"]) >= need]
        sy = [sum(a["s"]) / len(a["s"]) for (y, mm), a in acc.items() if mm == m and len(a["s"]) >= need]
        out["tmax"].append(round(sum(ty) / len(ty), 1) if len(ty) >= 5 else None)
        out["rain"].append(round(sum(x[0] for x in py) / len(py)) if len(py) >= 5 else None)
        out["rdays"].append(round(sum(x[1] for x in py) / len(py), 1) if len(py) >= 5 else None)
        out["sun"].append(round(sum(sy) / len(sy), 1) if len(sy) >= 5 else None)
        wy = [sum(v >= 18 for v in a["w"]) / len(a["w"]) * DIM[m] for (y, mm), a in acc.items() if mm == m and len(a["w"]) >= need]
        out["wdays"].append(round(sum(wy) / len(wy), 1) if len(wy) >= 5 else None)
    return out

def work(p):
    for sid, la, lo, name in nearest(p["lat"], p["lon"]):
        raw = get(f"https://bulk.meteostat.net/v2/daily/{sid}.csv.gz")
        if not raw:
            continue
        rows = list(csv.reader(io.StringIO(gzip.decompress(raw).decode())))
        m = monthly(rows)
        if sum(v is not None for v in m["tmax"]) >= 10:
            return {"station": sid, "name": name, "dist_km": round(km(p["lat"], p["lon"], la, lo)), **m}
    return None

pts = json.load(open(PTS))
res = {}
with cf.ThreadPoolExecutor(6) as ex:
    for i, (p, r) in enumerate(zip(pts, ex.map(work, pts))):
        if r:
            res[p["id"]] = r
        if i % 100 == 0:
            print(i, len(res), flush=True)
json.dump(res, open(OUT, "w"))
print("fertig:", len(res), "von", len(pts), "Regionen mit Station", flush=True)
