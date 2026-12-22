// Verbindet Referenzpunkte (data/points.json) mit den Klimawerten (data/climate.json)
// und schreibt das kompakte Datenpaket für die App nach public/data/units.json.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import countries from "i18n-iso-countries";
import { loadTourism } from "./tourism.mjs";
import { countries as CL } from "countries-list";
import de from "i18n-iso-countries/langs/de.json" with { type: "json" };

countries.registerLocale(de);
const pts = JSON.parse(readFileSync("data/points.json", "utf8"));
const clim = JSON.parse(readFileSync("data/climate.json", "utf8"));
let stations = {};
try { stations = JSON.parse(readFileSync("data/stations.json", "utf8")); } catch { console.warn("keine Stationsdaten, nur NASA POWER"); }

// ---- Bias-Korrektur des Modells (NASA POWER) anhand der Regionen mit vollständiger Stationsreihe ----
// Kleinste Quadrate: y = X·b (Normalgleichungen, 3 Parameter)
function lsq(X, y) {
  const n = X[0].length, A = Array.from({ length: n }, () => Array(n + 1).fill(0));
  X.forEach((row, k) => { for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += row[i] * row[j]; A[i][n] += row[i] * y[k]; } });
  for (let i = 0; i < n; i++) {
    for (let r = i + 1; r < n; r++) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
  }
  const b = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) b[i] = (A[i][n] - A[i].slice(i + 1, n).reduce((s, v, j) => s + v * b[i + 1 + j], 0)) / A[i][i];
  return b;
}
const coastOf = Object.fromEntries(pts.map((p) => [p.id, p.coast ? 1 : 0]));
const complete = (a) => a && a.every((v) => v != null);
const fRd = (id, m) => [clim[id].rdays[m], Math.sqrt(clim[id].rain[m]), 1];
const fT = (id, m) => [clim[id].tmax[m], coastOf[id] ?? 0, 1];
const fW = (id, m) => [clim[id].wdays?.[m] ?? 0, coastOf[id] ?? 0, 1];
const Xr = [], yr = [], Xt = [], yt = [], Xw = [], yw = [];
for (const [id, st] of Object.entries(stations)) {
  if (!clim[id]) continue;
  for (let m = 0; m < 12; m++) {
    if (complete(st.rdays)) { Xr.push(fRd(id, m)); yr.push(st.rdays[m]); }
    if (complete(st.tmax)) { Xt.push(fT(id, m)); yt.push(st.tmax[m]); }
    if (complete(st.wdays) && clim[id].wdays) { Xw.push(fW(id, m)); yw.push(st.wdays[m]); }
  }
}
const bR = Xr.length > 100 ? lsq(Xr, yr) : [1, 0, 0];
const bT = Xt.length > 100 ? lsq(Xt, yt) : [1, 0, 0];
const bW = Xw.length > 100 ? lsq(Xw, yw) : [1, 0, 0];
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
console.log("Korrektur Regentage:", bR.map((v) => v.toFixed(3)).join(" "), "| Temperatur:", bT.map((v) => v.toFixed(3)).join(" "), "| Windtage:", bW.map((v) => v.toFixed(3)).join(" "), `(${Xw.length / 12} Stationen)`);
const modelRd = (id) => clim[id].rdays.map((_, m) => Math.round(Math.max(0, dot(bR, fRd(id, m))) * 10) / 10);
const modelW = (id) => clim[id].wdays ? clim[id].wdays.map((_, m) => Math.round(Math.min(31, Math.max(0, dot(bW, fW(id, m)))) * 10) / 10) : null;
const modelT = (id) => clim[id].tmax.map((_, m) => Math.round(dot(bT, fT(id, m)) * 10) / 10);

// Stationswert bevorzugen. Regen nur als ganzer Block von der Station (sonst mischen sich
// gemessene Regenmonate mit Modell-Trockenmonaten); einzelne Lücken mit korrigiertem Modell füllen.
const merge = (st, model) => model.map((v, i) => (st && st[i] != null ? st[i] : v));
const full = (a) => a && a.filter((v) => v != null).length >= 10;

// Inseln/Gebiete ohne touristische Relevanz
const DROP = /^(PGA|CLP|ATC|CSI|UMI|IOT|NZL-the-snares|NZL-three-kings-islands|NZL-kermadec-islands|CHN-paracel-islands|.*-99)$/;
const NAME_FIX = { "Autonome Madeira": "Madeira", "Autonome Azoren": "Azoren", "Canary Is.": "Kanaren", "Islas Baleares": "Balearen", "Andalucía": "Andalusien", "Cataluña": "Katalonien", "Toscana": "Toskana", "Sicilia": "Sizilien", "Sardegna": "Sardinien", "Puglia": "Apulien", "Lombardia": "Lombardei", "Piemonte": "Piemont", "Calabria": "Kalabrien", "Campania": "Kampanien" };

// Reisewarnungen des Auswärtigen Amts (Open Data), bei jedem Build frisch geladen.
// warning = Reisewarnung fürs ganze Land (ausgegraut), partial = Teilreisewarnung (Hinweis).
let warn = { updated: null, warning: [], partial: [] };
try {
  const res = await fetch("https://www.auswaertiges-amt.de/opendata/travelwarning", { signal: AbortSignal.timeout(15000) });
  const { response } = await res.json();
  for (const id of response.contentList) {
    const c = response[id];
    if (!c?.iso3CountryCode) continue;
    if (c.warning) warn.warning.push(c.iso3CountryCode);
    else if (c.partialWarning) warn.partial.push(c.iso3CountryCode);
  }
  warn.updated = new Date(response.lastModified * 1000).toISOString().slice(0, 10);
  writeFileSync("data/warnings.json", JSON.stringify(warn, null, 1) + "\n");
  console.log(warn.warning.length, "Reisewarnungen geladen:", warn.warning.join(" "));
} catch (e) {
  try { warn = JSON.parse(readFileSync("data/warnings.json", "utf8")); console.warn("Reisewarnungen: letzter Stand vom", warn.updated); }
  catch { console.warn("Reisewarnungen nicht verfügbar"); }
}
const W = new Set(warn.warning), P = new Set(warn.partial);
// Natural Earth nutzt teils eigene Codes; ISO3 über ISO2 bzw. manuelle Zuordnung
const NE_ISO = { SOL: "SOM", SDS: "SSD", PSX: "PSE", KOS: "XKX", SAH: "ESH", CYN: "CYP" };
const iso3 = (p) => NE_ISO[p.iso] ?? ((p.a2 && p.a2 !== "-99" && countries.alpha2ToAlpha3(p.a2)) || p.iso);

// Kontinent streng geografisch je Region (nicht politisch je Land).
// Basis: Kontinent des Landes (countries-list), dann Korrekturen für Überseegebiete und
// Länder auf zwei Kontinenten anhand des Referenzpunkts.
const GEO_FIX = {
  // Frankreich (Übersee)
  "FRA-martinique": "NA", "FRA-guadeloupe": "NA", "FRA-guyane-francaise": "SA", "FRA-reunion": "AF", "FRA-mayotte": "AF",
  // Spanien/Portugal: Inseln und Exklaven auf der Afrikanischen Platte
  "ESP-canary-is": "AF", "ESP-ceuta": "AF", "ESP-melilla": "AF", "PRT-madeira": "AF",
  // USA, Kolumbien, Indonesien, Ägypten
  "USA-hawaii": "OC", "COL-san-andres-y-providencia": "NA", "IDN-papua": "OC", "IDN-papua-barat": "OC",
  "EGY-janub-sina": "AS", "EGY-shamal-sina": "AS",
  // Sonstiges
  "NOR-bouvet-island": "AN", "CYP": "AS",
};
const continentOf = (p) => {
  if (GEO_FIX[p.id]) return GEO_FIX[p.id];
  const iso = iso3(p);
  // Ural (ca. 60° O) trennt Europa und Asien
  if (iso === "RUS") return p.lon >= 60 || p.lon < -150 ? "AS" : "EU";
  // Westkasachstan liegt westlich des Ural-Flusses
  if (iso === "KAZ") return p.lon < 52 ? "EU" : "AS";
  // Türkei: nur Ostthrakien (westlich des Bosporus) ist Europa
  if (iso === "TUR") return p.lon < 29.1 && p.lat > 40.4 ? "EU" : "AS";
  const a2 = countries.alpha3ToAlpha2(iso) || (p.a2 !== "-99" ? p.a2 : null) || (iso === "XKX" ? "XK" : null);
  if (a2 === "XK") return "EU";
  return CL[a2]?.continent ?? null;
};

const out = [];
for (const p of pts) {
  if (DROP.test(p.id)) continue;
  const c = clim[p.id];
  if (!c) { console.warn("keine Klimadaten:", p.id); continue; }
  const st = stations[p.id];
  const country = (p.a2 && p.a2 !== "-99" && countries.getName(p.a2, "de")) || p.admin;
  let name = p.kind === "country" ? country : (p.name || country);
  name = NAME_FIX[name] ?? name;
  out.push({
    id: p.id, iso: p.iso, k: p.kind[0], n: name, c: country, pl: p.place, la: p.lat, lo: p.lon,
    t: merge(st?.tmax, modelT(p.id)),
    r: full(st?.rain) && full(st?.rdays) ? merge(st.rain, c.rain) : c.rain,
    d: full(st?.rain) && full(st?.rdays) ? merge(st.rdays, modelRd(p.id)) : modelRd(p.id),
    s: full(st?.sun) ? merge(st.sun, c.sun) : c.sun,
    wd: full(st?.wdays) && modelW(p.id) ? merge(st.wdays, modelW(p.id)) : (st?.wdays && full(st.wdays) ? st.wdays : modelW(p.id)),
    w: p.coast === false ? null : (c.water ?? null),
    src: st ? [st.name, st.dist_km] : null,
    aa: W.has(iso3(p)) ? 2 : P.has(iso3(p)) ? 1 : 0,
    ct: continentOf(p),
  });
}
// Touristische Relevanz je Reiseprofil (data/tourism.txt)
const { tourism, problems } = loadTourism(out);
problems.forEach((p) => console.warn("Tourismus:", p));
for (const u of out) if (tourism[u.id]) u.tr = tourism[u.id];

// Schwangerschaft: Einstufung je Region (data/pregnancy.json)
// pg = [Stufe, Gründe]  Stufe 2 = abgeraten, 1 = Vorsicht, 0 = unbedenklich
// Gründe: ma = Malaria (weit verbreitet), mp = Malaria (Teilgebiete), yf = Gelbfieber, zk = Zika (früher/aktuell), z6 = Zika 2026 viele Fälle, al = Höhe
const PG = JSON.parse(readFileSync("data/pregnancy.json", "utf8"));
const S = (a) => new Set(a ?? []);
const pgSets = {
  ma: S(PG.malaria_all), mp: S([...PG.malaria_part, ...PG.malaria_part_regions]), yf: S([...PG.yellow_fever, ...PG.yellow_fever_regions]),
  zk: S([...PG.zika, ...PG.zika_regions]), z6: S(PG.zika_2026), al: S(PG.altitude_regions),
};
const ptsById = new Map(pts.map((p) => [p.id, p]));
let pgCount = [0, 0, 0];
for (const u of out) {
  const p = ptsById.get(u.id);
  const iso = p ? iso3(p) : u.iso;
  // Überseegebiete (z. B. Französisch-Guayana) nur über ihre Regions-ID, nicht über das Mutterland
  const has = (set) => set.has(u.id) || (!u.id.startsWith("FRA-") && !u.id.startsWith("USA-") ? set.has(iso) : false) || (u.id.startsWith("USA-") && set.has(u.id));
  const r = Object.keys(pgSets).filter((k) => has(pgSets[k]));
  const lvl = r.some((k) => k === "ma" || k === "z6" || k === "al") ? 2 : r.length ? 1 : 0;
  u.pg = [lvl, r];
  pgCount[lvl]++;
}
console.log("Schwangerschaft: unbedenklich", pgCount[0], "| Vorsicht", pgCount[1], "| abgeraten", pgCount[2]);

// Kitespots: Wind am Spot statt am Referenzort (data/kite_spots.txt -> data/spots.json)
let spots = {};
try { spots = JSON.parse(readFileSync("data/spots.json", "utf8")); } catch { console.warn("keine Spot-Winddaten"); }
let nSpots = 0;
for (const [key, sp] of Object.entries(spots)) {
  const [iso, name] = key.split(":");
  const hits = name ? out.filter((u) => u.iso === iso && u.k !== "c" && u.n === name) : out.filter((u) => u.id === iso);
  if (!hits.length) { console.warn("Spot ohne Region:", key); continue; }
  for (const u of hits) { u.wd = sp.wdays; u.ks = sp.spot; nSpots++; }
}
console.log(nSpots, "Regionen mit Wind am Kitespot");

// Reisenamen statt Verwaltungsnamen (nach der Tourismus-Zuordnung, die auf Verwaltungsnamen basiert)
const TRAVEL_NAME = {
  "PHL:MIMAROPA": "Palawan & Mindoro", "PHL:Central Visayas": "Cebu & Bohol", "PHL:Western Visayas": "Boracay & Panay",
  "VNM:Kiên Giang": "Phu Quoc (Kiên Giang)", "VNM:Khánh Hòa": "Nha Trang (Khánh Hòa)", "VNM:Quảng Nam": "Hoi An (Quảng Nam)",
  "VNM:Quảng Ninh": "Halong-Bucht (Quảng Ninh)", "VNM:Lào Cai": "Sapa (Lào Cai)", "VNM:Thừa Thiên-Huế": "Huế",
  "EGY:al-Bahr al-ahmar": "Rotes Meer (Hurghada)", "EGY:Dschanub Sina": "Südsinai (Sharm el-Sheikh)", "EGY:al-Uqsur": "Luxor",
  "EGY:al-Qahira": "Kairo", "EGY:Aswan": "Assuan",
  "BWA:North West": "Okavango-Delta", "KEN:Rift Valley": "Masai Mara & Rift Valley", "KEN:Coast": "Kenias Küste (Mombasa)",
  "TZA:Arusha": "Arusha & Ngorongoro", "TZA:Mara": "Serengeti (Mara)", "TZA:Manyara": "Tarangire & Manyara",
  "TZA:Zanzibar North": "Sansibar Nord", "TZA:Zanzibar Central/South": "Sansibar Süd", "TZA:Zanzibar Urban/West": "Sansibar Stone Town",
  "NAM:Erongo": "Swakopmund & Küste", "NAM:Kunene": "Damaraland & Kaokoveld", "NAM:Oshikoto": "Etosha", "NAM:Hardap": "Sossusvlei & Namib",
  "ZAF:Westkap": "Westkap (Kapstadt)", "ZAF:Mpumalanga": "Krüger-Park (Mpumalanga)", "MDG:Diana": "Nosy Be (Diana)", "MDG:Menabe": "Baobab-Allee (Menabe)",
  "NPL:Gandaki": "Annapurna (Gandaki)", "NPL:Sagarmatha": "Everest-Region", "NPL:Bagmati": "Kathmandu-Tal",
  "CHL:Magallanes y de la Antártica Chilena": "Patagonien (Chile)", "ARG:Santa Cruz": "Patagonien (Argentinien)", "CHL:Antofagasta": "Atacama-Wüste",
  "CHL:los Lagos": "Seengebiet (Los Lagos)", "ARG:Tierra del Fuego": "Feuerland", "BOL:Potosí": "Salar de Uyuni (Potosí)", "PER:Puno": "Titicacasee (Puno)",
  "ISL:Suðurland": "Südisland", "ISL:Norðurland eystra": "Nordisland (Akureyri)", "ISL:Vestfirðir": "Westfjorde", "ISL:Austurland": "Ostisland",
  "NOR:Troms": "Tromsø (Troms)", "NOR:Finnmark": "Nordkap (Finnmark)", "NOR:Nordland": "Lofoten (Nordland)", "NOR:Sogn og Fjordane": "Fjordnorwegen",
  "NOR:Hordaland": "Bergen & Hardanger", "NOR:Møre og Romsdal": "Geiranger (Møre og Romsdal)", "SWE:Norrbottens län": "Schwedisch-Lappland",
  "FIN:Lappland": "Finnisch-Lappland", "ITA:Trentino-Alto Adige": "Südtirol & Trentino", "ITA:Sicily": "Sizilien", "ITA:Apulia": "Apulien",
  "FRA:Auvergne-Rhône-Alpes": "Französische Alpen", "FRA:Provence-Alpes-Côte-d'Azur": "Provence & Côte d'Azur", "FRA:Corse": "Korsika",
  "FRA:Île-de-France": "Paris (Île-de-France)", "GRC:Südliche Ägäis": "Kykladen & Dodekanes", "GRC:Attika": "Athen (Attika)",
  "HRV:Gespanschaft Split-Dalmatien": "Split & Mitteldalmatien", "HRV:Gespanschaft Dubrovnik-Neretva": "Dubrovnik", "HRV:Gespanschaft Istrien": "Istrien",
  "HRV:Gespanschaft Zadar": "Zadar", "HRV:Gespanschaft Šibenik-Knin": "Šibenik", "HRV:Gespanschaft Lika-Senj": "Plitvicer Seen (Lika-Senj)",
  "PRT:Faro": "Algarve", "PRT:Lissabon": "Lissabon", "TUR:Muğla": "Bodrum & Fethiye (Muğla)", "TUR:Nevşehir": "Kappadokien", "TUR:Aydın": "Kuşadası (Aydın)",
  "TUN:Medenine": "Djerba (Medenine)", "TUN:Tozeur": "Tozeur & Sahara",
  "MAR:Marrakesch-Tensift-Al Haouz": "Marrakesch & Hoher Atlas", "MAR:Souss-Massa-Draâ": "Agadir & Souss-Massa", "MAR:Fès-Boulemane": "Fès",
  "MAR:Meknès-Tafilalet": "Meknès & Merzouga", "LKA:Mahanuvara": "Kandy", "LKA:Matale": "Sigiriya & Dambulla (Matale)", "LKA:Galle": "Galle & Südküste",
  "LKA:Nuwara Eliya": "Hochland (Nuwara Eliya)", "LKA:Badulla": "Ella (Badulla)", "IDN:Nusa Tenggara Barat": "Lombok", "IDN:Nusa Tenggara Timur": "Flores & Komodo",
  "IDN:Jawa Timur": "Ostjava (Bromo, Ijen)", "MYS:Kedah": "Langkawi (Kedah)", "MYS:Sabah": "Borneo (Sabah)", "OMN:Dhofar": "Salalah (Dhofar)",
  "OMN:Ad-Dachiliyya": "Nizwa & Hadschar-Gebirge", "OMN:Maskat": "Maskat", "THA:Surat Thani": "Koh Samui (Surat Thani)", "THA:Trat": "Koh Chang (Trat)",
  "THA:Phangnga": "Khao Lak (Phangnga)", "THA:Chonburi": "Pattaya (Chonburi)", "JPN:Präfektur Kyōto": "Kyōto", "JPN:Präfektur Osaka": "Osaka",
  "JPN:Präfektur Hiroshima": "Hiroshima", "JPN:Präfektur Nagano": "Japanische Alpen (Nagano)", "JPN:Präfektur Nara": "Nara",
  "JPN:Präfektur Kagoshima": "Yakushima & Kagoshima", "JPN:Präfektur Yamanashi": "Fuji (Yamanashi)", "JPN:Präfektur Okinawa": "Okinawa",
  "CHN:Guangxi": "Guilin & Yangshuo (Guangxi)", "CHN:Shaanxi": "Xi'an (Shaanxi)", "IND:Uttar Pradesh": "Agra & Varanasi (Uttar Pradesh)",
  "COL:Bolívar": "Cartagena (Bolívar)", "COL:del Magdalena": "Tayrona & Santa Marta", "COL:del Quindío": "Kaffeezone (Quindío)", "COL:Antioquia": "Medellín (Antioquia)",
  "MEX:Quintana Roo": "Cancún & Tulum (Quintana Roo)", "MEX:Yucatán": "Mérida & Yucatán", "CUB:Matanzas": "Varadero (Matanzas)",
  "CUB:Sancti Spíritus": "Trinidad (Sancti Spíritus)", "CUB:Pinar del Río": "Viñales (Pinar del Río)", "CRI:Alajuela": "Arenal (Alajuela)",
  "CRI:Guanacaste": "Guanacaste", "ECU:Galápagos": "Galápagos", "ECU:Cotopaxi": "Cotopaxi", "USA:Arizona": "Arizona (Grand Canyon)",
  "USA:Utah": "Utah (Nationalparks)", "LKA:Puttalam": "Kalpitiya (Puttalam)", "VNM:Bình Thuận": "Mui Ne (Bình Thuận)",
  "OMN:Asch-Scharqiyya": "Ras al Hadd (Asch-Scharqiyya)", "OMN:Al-Wusta": "Masirah (Al-Wusta)", "THA:Prachuap Khiri Khan": "Hua Hin (Prachuap Khiri Khan)",
  "TUR:Izmir": "Izmir & Alaçatı", "MEX:Baja California Sur": "Baja California Sur (La Ventana)", "BRA:Ceará": "Ceará (Cumbuco, Jeri)",
  "COL:La Guajira": "La Guajira (Cabo de la Vela)", "VEN:Nueva Esparta": "Isla Margarita", "MEX:Oaxaca": "Oaxaca", "UZB:Samarqand": "Samarkand", "UZB:Buchara": "Buchara", "UZB:Xorazm": "Chiwa (Xorazm)", "USA:Kalifornien": "Kalifornien", "KEN:Coast ": "", "BRA:Bahia": "Bahia (Salvador)",
  "AUS:Queensland": "Queensland (Great Barrier Reef)", "AUS:Northern Territory": "Red Centre & Top End", "NZL:Otago": "Queenstown & Otago",
};
let renamed = 0;
for (const u of out) {
  const nn = TRAVEL_NAME[`${u.iso}:${u.n}`];
  if (nn) { u.n = nn; renamed++; }
}
console.log(renamed, "Regionen mit Reisenamen");
const noCt = out.filter((u) => !u.ct);
if (noCt.length) console.warn("ohne Kontinent:", noCt.map((u) => u.id).join(" "));
console.log(Object.keys(tourism).length, "Regionen touristisch eingestuft");

mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/units.json", JSON.stringify(out));
writeFileSync("public/data/meta.json", JSON.stringify({ warningsUpdated: warn.updated }));
console.log(out.length, "Einheiten geschrieben,", out.filter((u) => u.src).length, "mit Messstation");
