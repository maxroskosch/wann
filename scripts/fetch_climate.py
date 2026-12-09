"""Lädt echte Klimamittel je Referenzpunkt.

Quellen
  NASA POWER (MERRA-2 / CERES), Tageswerte 2005 bis 2024:
    T2M_MAX      -> mittlere Tageshöchsttemperatur
    WS10M        -> Windtage (Tagesmittel >= 5 m/s, ca. 10 Knoten)
    PRECTOTCORR  -> Monatsniederschlag (mm) und Regentage (Tage mit >= 1 mm)
    ALLSKY_KT    -> Sonnenstunden/Tag via Ångström-Prescott (S/S0 = (KT - 0.25) / 0.50) x astronomische Tageslänge
  NOAA OISST v2, Monatsmittel 1991 bis 2020 (1°):
    sst          -> Wassertemperatur am nächsten Meerespunkt (max. 2° entfernt, sonst keine)

Nutzung: python3 fetch_climate.py points.json results.json
"""
import json, sys, math, os, time, urllib.request, concurrent.futures as cf
from datetime import date

PTS, OUT = sys.argv[1], sys.argv[2]
START, END = "20050101", "20241231"
pts = json.load(open(PTS))
res = json.load(open(OUT)) if os.path.exists(OUT) else {}

def daylength(lat, doy):
    decl = 0.409 * math.sin(2 * math.pi * doy / 365 - 1.39)
    x = -math.tan(math.radians(lat)) * math.tan(decl)
    x = max(-1.0, min(1.0, x))
    return 24 / math.pi * math.acos(x)

def fetch(p):
    url = ("https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,PRECTOTCORR,ALLSKY_KT,WS10M"
           f"&community=RE&longitude={p['lon']}&latitude={p['lat']}&start={START}&end={END}&format=JSON")
    for attempt in range(8):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                j = json.load(r)
            break
        except Exception as e:
            if attempt == 7:
                raise
            # NASA POWER drosselt bei zu vielen Anfragen (HTTP 429): großzügig warten
            time.sleep(20 * (attempt + 1))
    time.sleep(0.5)
    P = j["properties"]["parameter"]
    tsum = [0.0] * 12; tn = [0] * 12
    rsum = [0.0] * 12; rdays = [0] * 12; rn = [0] * 12
    ssum = [0.0] * 12; sn = [0] * 12
    wdays = [0] * 12; wn = [0] * 12
    years = set()
    for k, t in P["T2M_MAX"].items():
        y, m, d = int(k[:4]), int(k[4:6]) - 1, int(k[6:])
        years.add(y)
        if t > -900: tsum[m] += t; tn[m] += 1
        pr = P["PRECTOTCORR"][k]
        if pr > -900:
            rsum[m] += pr; rn[m] += 1; rdays[m] += pr >= 1.0
        ws = P["WS10M"][k]
        if ws > -900:
            wn[m] += 1; wdays[m] += ws >= 5.0  # >= 5 m/s Tagesmittel (ca. 10 Knoten): kitebar
        kt = P["ALLSKY_KT"][k]
        if kt > -900:
            doy = date(y, m + 1, d).timetuple().tm_yday
            frac = max(0.0, min(1.0, (kt - 0.25) / 0.50))
            ssum[m] += frac * daylength(p["lat"], doy); sn[m] += 1
    dim = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    return {
        "tmax": [round(tsum[i] / tn[i], 1) for i in range(12)],
        "rain": [round(rsum[i] / rn[i] * dim[i]) for i in range(12)],
        "rdays": [round(rdays[i] / rn[i] * dim[i], 1) for i in range(12)],
        "sun": [round(ssum[i] / sn[i], 1) if sn[i] else None for i in range(12)],
        "wdays": [round(wdays[i] / wn[i] * dim[i], 1) if wn[i] else None for i in range(12)],
    }

# neu abrufen, wenn Region fehlt oder ein später ergänztes Feld (Wind) noch nicht vorhanden ist
todo = [p for p in pts if p["id"] not in res or "wdays" not in res[p["id"]]]
print(len(todo), "offen", flush=True)
with cf.ThreadPoolExecutor(2) as ex:
    futs = {ex.submit(fetch, p): p for p in todo}
    for i, f in enumerate(cf.as_completed(futs)):
        p = futs[f]
        try:
            res[p["id"]] = f.result()
        except Exception as e:
            print("FEHLER", p["id"], e, flush=True)
        if i % 50 == 0:
            json.dump(res, open(OUT, "w")); print(i, len(res), flush=True)
json.dump(res, open(OUT, "w"))

# Wassertemperatur
try:
    import netCDF4, numpy as np
    sstf = "sst.ltm.nc"
    if not os.path.exists(sstf):
        urllib.request.urlretrieve("https://downloads.psl.noaa.gov/Datasets/noaa.oisst.v2/sst.ltm.1991-2020.nc", sstf)
    ds = netCDF4.Dataset(sstf)
    sst = np.ma.filled(ds["sst"][:].astype(float), np.nan)  # (12, lat, lon)
    lats, lons = ds["lat"][:], ds["lon"][:]
    valid = ~np.isnan(sst).any(axis=0) & (np.abs(sst) < 50).all(axis=0)
    # Landmaske (1 = Ozean): ohne sie liefern Landzellen Scheinwerte
    if not os.path.exists("lsmask.nc"):
        urllib.request.urlretrieve("https://downloads.psl.noaa.gov/Datasets/noaa.oisst.v2/lsmask.nc", "lsmask.nc")
    lsm = np.squeeze(netCDF4.Dataset("lsmask.nc")["mask"][:])
    valid &= lsm == 1
    LA, LO = np.meshgrid(lats, lons, indexing="ij")
    for p in pts:
        if p["id"] not in res: continue
        lon = p["lon"] % 360
        dlon = np.minimum(abs(LO - lon), 360 - abs(LO - lon)) * math.cos(math.radians(p["lat"]))
        dist = np.hypot(LA - p["lat"], dlon)
        dist[~valid] = 99
        idx = np.unravel_index(np.argmin(dist), dist.shape)
        res[p["id"]]["water"] = [round(float(v), 1) for v in sst[:, idx[0], idx[1]]] if dist[idx] <= 2.0 else None
    json.dump(res, open(OUT, "w"))
    print("SST ok")
except Exception as e:
    print("SST FEHLER", e)
print("fertig", len(res))
