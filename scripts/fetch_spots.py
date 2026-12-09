"""Windtage an Kitespots (NASA POWER WS10M, Tageswerte 2005 bis 2024).
Windtag = Tagesmittel >= 5 m/s (ca. 10 Knoten).
Nutzung: python3 fetch_spots.py data/kite_spots.txt data/spots.json"""
import json, sys, time, urllib.request

SRC, OUT = sys.argv[1], sys.argv[2]
DIM = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
spots = []
for line in open(SRC, encoding="utf-8"):
    line = line.strip()
    if not line or line.startswith("#"):
        continue
    key, val = [x.strip() for x in line.split("=", 1)]
    name, lat, lon = [x.strip() for x in val.split(";")]
    spots.append((key, name, float(lat), float(lon)))

out = {}
for key, name, lat, lon in spots:
    url = ("https://power.larc.nasa.gov/api/temporal/daily/point?parameters=WS10M&community=RE"
           f"&longitude={lon}&latitude={lat}&start=20050101&end=20241231&format=JSON")
    for a in range(8):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                j = json.load(r); break
        except Exception:
            time.sleep(20 * (a + 1))
    else:
        print("FEHLER", key); continue
    n = [0] * 12; w = [0] * 12
    for k, v in j["properties"]["parameter"]["WS10M"].items():
        if v > -900:
            m = int(k[4:6]) - 1; n[m] += 1; w[m] += v >= 5.0
    out[key] = {"spot": name, "wdays": [round(w[i] / n[i] * DIM[i], 1) for i in range(12)]}
    print(key, name, out[key]["wdays"], flush=True)
    time.sleep(0.5)
json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
print("fertig", len(out))
