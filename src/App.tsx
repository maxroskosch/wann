import { useEffect, useMemo, useState } from "react";
import WorldMap from "./components/WorldMap";
import ClimateChart from "./components/ClimateChart";
import PrefsPanel from "./components/PrefsPanel";
import DateSlider from "./components/DateSlider";
import { useSheetDrag } from "./lib/useSheetDrag";
import PregnancyPanel, { PG_REASON } from "./components/PregnancyPanel";
import type { Unit } from "./data/types";
import {
  DEFAULT_PREFS, MONTHS, MONTHS_LONG, PRESETS, RATING_LABEL, dayLabel, dayToPos, monthMidDay, monthRanges,
  rankScore, rate, samePrefs, score, valuesAt, type Prefs, type Rating, type Values,
} from "./lib/score";

const STORE_KEY = "wann.prefs.v5"; // v5: Kite & Rennrad, Wind

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const nums = (o: object) => Object.values(o).every((v) => typeof v === "number" && Number.isFinite(v));
      const valid = p && p.w && PRESETS.some((x) => x.id === p.base)
        && nums({ a: p.tMin, b: p.tMax, c: p.rainMax, d: p.rdaysMax, e: p.sunMin, f: p.waterMin, g: p.windMin })
        && nums(p.w) && p.tMin < p.tMax;
      if (valid) return { ...DEFAULT_PREFS, ...p, w: { ...DEFAULT_PREFS.w, ...p.w } };
    }
  } catch { /* privater Modus */ }
  return DEFAULT_PREFS;
}

function todayDoy() {
  const n = new Date();
  return Math.min(364, Math.floor((+n - +new Date(n.getFullYear(), 0, 1)) / 864e5));
}

function readUrl() {
  const q = new URLSearchParams(location.search);
  const t = Number(q.get("t"));
  const m = Number(q.get("m"));
  const day = q.get("t") != null && Number.isInteger(t) && t >= 0 && t <= 364 ? t
    : Number.isInteger(m) && m >= 1 && m <= 12 ? monthMidDay(m - 1) : todayDoy();
  const d = q.get("d");
  // nur harmlose IDs zulassen (Buchstaben, Ziffern, Bindestrich); Prüfung gegen die Daten folgt nach dem Laden
  return { day, dest: d && /^[A-Za-z0-9-]{2,60}$/.test(d) ? d : null };
}

const fmt = (v: number | null | undefined, d = 0) => (v == null ? "–" : v.toFixed(d).replace(".", ","));

export default function App() {
  const init = useMemo(readUrl, []);
  const [data, setData] = useState<{ units: Unit[]; topo: any } | null>(null);
  const [error, setError] = useState(false);
  const [day, setDay] = useState(init.day);
  const [selected, setSelected] = useState<string | null>(init.dest);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [showPrefs, setShowPrefs] = useState(false);
  const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* egal */ } };
  const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
  const [preg, setPreg] = useState(() => read("wann.preg") === "1");
  const [pregStrict, setPregStrict] = useState(() => read("wann.pregStrict") === "1");
  const [showPreg, setShowPreg] = useState(false);
  useEffect(() => { store("wann.preg", preg ? "1" : "0"); store("wann.pregStrict", pregStrict ? "1" : "0"); }, [preg, pregStrict]);
  // Ausgeschlossen: Reisewarnung oder (im Schwangerschaftsmodus) abgeraten bzw. bei "streng" auch Vorsicht
  const blocked = (u: Unit) => u.aa === 2 || (preg && (u.pg?.[0] === 2 || (pregStrict && u.pg?.[0] === 1)));
  const [expanded, setExpanded] = useState(!!init.dest);
  const [query, setQuery] = useState("");

  useEffect(() => {
    Promise.all([fetch("/data/units.json").then((r) => r.json()), fetch("/data/units.topo.json").then((r) => r.json())])
      .then(([units, topo]) => setData({ units, topo }))
      .catch(() => setError(true));
  }, []);
  useEffect(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch { /* egal */ } }, [prefs]);
  // URL (teilbar) erst aktualisieren, wenn der Schieber kurz ruht: Safari erlaubt max. 100 replaceState-Aufrufe in 10 s
  useEffect(() => {
    const id = setTimeout(() => {
      const q = new URLSearchParams();
      q.set("t", String(day));
      if (selected) q.set("d", selected);
      try { history.replaceState(null, "", `?${q}`); } catch { /* gedrosselt, beim nächsten Mal */ }
    }, 400);
    return () => clearTimeout(id);
  }, [day, selected]);

  // Map statt Objekt: Schlüssel wie "__proto__" aus der URL können so nichts auslösen
  const byId = useMemo(() => new Map((data?.units ?? []).map((u) => [u.id, u])), [data]);
  const pos = dayToPos(day);

  const scored = useMemo(() => {
    const out: Record<string, { v: Values; s: number }> = {};
    for (const u of data?.units ?? []) {
      const v = valuesAt(u, pos);
      out[u.id] = { v, s: score(v, prefs) };
    }
    return out;
  }, [data, pos, prefs]);

  const ratings = useMemo(() => {
    const r: Record<string, Rating> = {};
    for (const id in scored) { const u = byId.get(id); if (u && !blocked(u)) r[id] = rate(scored[id].s); }
    return r;
  }, [scored, byId, preg, pregStrict]);

  const counts = useMemo(() => {
    const c = { best: 0, good: 0, bad: 0 };
    for (const id in ratings) c[ratings[id]]++;
    return c;
  }, [ratings]);

  // Suche: alle Treffer nach Wetter sortiert.
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return (data?.units ?? [])
      .filter((u) => u.n.toLowerCase().includes(q) || u.c.toLowerCase().includes(q) || (u.pl ?? "").toLowerCase().includes(q))
      .map((u) => ({ u, ...scored[u.id], t: u.tr?.[prefs.base] ?? 0 }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 60);
  }, [data, scored, query, prefs.base]);

  // Top 10 je Kontinent: touristisch relevante Regionen des Profils, max. eine pro Land.
  const byContinent = useMemo(() => {
    const out: Record<string, { u: Unit; v: Values; s: number; t: number }[]> = {};
    const seen: Record<string, Set<string>> = {};
    const all = (data?.units ?? [])
      .map((u) => ({ u, ...scored[u.id], t: u.tr?.[prefs.base] ?? 0 }))
      .filter(({ u, t, s }) => t > 0 && s >= 0.5 && !blocked(u) && u.ct) // nur mind. gute Reisezeit, nichts Ausgeschlossenes
      .sort((a, b) => rankScore(b.s, b.t) - rankScore(a.s, a.t) || a.v.d - b.v.d);
    for (const x of all) {
      const ct = x.u.ct!;
      const list = (out[ct] ??= []);
      const s = (seen[ct] ??= new Set());
      if (list.length >= 10 || s.has(x.u.iso)) continue;
      s.add(x.u.iso);
      list.push(x);
    }
    return out;
  }, [data, scored, prefs.base, preg, pregStrict]);

  const bestByContinent = useMemo(() => {
    const c: Record<string, number> = {};
    for (const u of data?.units ?? []) if (u.ct && ratings[u.id] === "best") c[u.ct] = (c[u.ct] ?? 0) + 1;
    return c;
  }, [data, ratings]);

  const [ct, setCt] = useState<string>(() => {
    try { const v = localStorage.getItem("wann.ct"); return CONTINENTS.some((c) => c.id === v) ? v! : "EU"; } catch { return "EU"; }
  });
  useEffect(() => { try { localStorage.setItem("wann.ct", ct); } catch { /* egal */ } }, [ct]);
  const ctList = byContinent[ct] ?? [];

  const { panel, grab } = useSheetDrag(expanded, setExpanded);

  const select = (id: string | null) => { setSelected(id); if (id) setExpanded(true); };
  const unit = selected ? byId.get(selected) ?? null : null;
  const preset = PRESETS.find((p) => samePrefs(p.prefs, prefs));
  const baseP = PRESETS.find((p) => p.id === prefs.base)!;

  // Jahresverlauf der Bewertung für die gewählte Einheit als Farbverlauf unter dem Schieber
  const strip = useMemo(() => {
    if (!unit) return undefined;
    return Array.from({ length: 49 }, (_, i) => {
      const p = (i / 48) * 12;
      return `var(--${rate(score(valuesAt(unit, p), prefs))})`;
    });
  }, [unit, prefs]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo">wann<span className="dot">.</span></span>
          <span className="tagline">beste Reisezeit, auf einen Blick</span>
        </div>
        <div className="top-actions">
        <button className={`preg-btn${preg ? " on" : ""}`} aria-pressed={preg}
          onClick={() => { if (!preg) { setPreg(true); setShowPreg(true); } else setShowPreg(true); }}
          title="Filter für Reisen in der Schwangerschaft">
          <span aria-hidden>🤰</span><span className="preg-label">{preg ? "Schwanger: an" : "Schwanger"}</span>
        </button>
        <button className="prefs-btn" onClick={() => setShowPrefs(true)}>
          <span aria-hidden>{baseP.emoji}</span>
          <span>{baseP.label}{preset ? "" : " · angepasst"}</span>
          <span className="meta">{prefs.tMin}–{prefs.tMax}°C</span>
        </button>
        </div>
      </header>

      <DateSlider day={day} onChange={setDay} strip={strip} />

      <main className="stage">
        {data ? (
          <WorldMap topo={data.topo} units={data.units} ratings={ratings} selected={selected} onSelect={select} />
        ) : (
          <div className="loading">{error ? "Daten konnten nicht geladen werden." : "Karte wird geladen …"}</div>
        )}
        <div className="legend" aria-label="Legende">
          <span><i className="sw best" />Beste <b>{counts.best}</b></span>
          <span><i className="sw good" />Gut <b>{counts.good}</b></span>
          <span><i className="sw bad" />Schlecht <b>{counts.bad}</b></span>
          <span><i className="sw none" />{preg ? "Reisewarnung / abgeraten" : "Reisewarnung"}</span>
        </div>
      </main>

      <aside ref={panel} className={`panel${expanded ? " open" : ""}`}>
        <div className="handle" role="button" tabIndex={0} aria-label={expanded ? "Einklappen" : "Ausklappen"}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded(!expanded); }} {...grab}>
          <span />
        </div>
        {unit ? (
          <Detail key={unit.id} preg={preg} onPregInfo={() => setShowPreg(true)} u={unit} day={day} prefs={prefs} v={scored[unit.id].v} s={scored[unit.id].s}
            onDay={setDay} onBack={() => setSelected(null)} />
        ) : (
          <div className="ranking">
            <div className="rank-head" {...grab}>
              <h2>{query.trim() ? "Suchergebnisse" : `Top 10 am ${dayLabel(day)}`}</h2>
              <p>{query.trim() ? "nach Wetter sortiert" : `${baseP.emoji} ${baseP.label}: beliebte Ziele mit mind. guter Reisezeit, max. eins pro Land`}</p>
            </div>
            <input className="search" type="search" placeholder="Land, Region oder Ort suchen …" value={query}
              onFocus={() => setExpanded(true)} onChange={(e) => setQuery(e.target.value)} />
            {query.trim() ? (
              <ol className="list">{results.map((r, i) => <RankItem key={r.u.id} {...r} i={i} showStars={false} wind={prefs.w.wind > 0} preg={preg} onSelect={select} />)}</ol>
            ) : (
              <>
                <div className="ct-tabs" role="tablist" aria-label="Kontinent">
                  {CONTINENTS.map((c) => (
                    <button key={c.id} role="tab" aria-selected={ct === c.id} className={`ct-tab${ct === c.id ? " on" : ""}`} onClick={() => setCt(c.id)}>
                      <span aria-hidden>{c.emoji}</span> {c.label}
                      <span className={`ct-count${(byContinent[c.id]?.length ?? 0) ? "" : " zero"}`}>{byContinent[c.id]?.length ?? 0}</span>
                    </button>
                  ))}
                </div>
                {ctList.length
                  ? <ol className="list">{ctList.map((r, i) => <RankItem key={r.u.id} {...r} i={i} showStars wind={prefs.w.wind > 0} preg={preg} onSelect={select} />)}</ol>
                  : <p className="hint">Für dein Profil passt in {CONTINENTS.find((c) => c.id === ct)?.label} zu diesem Datum kein beliebtes Ziel.</p>}
              </>
            )}
            {!query.trim() && <p className="hint">Zahl am Kontinent: Anzahl passender Top-Ziele (max. 10). Alle Regionen mit bester Reisezeit siehst du grün auf der Karte, über die Suche findest du jede Region.</p>}
            <p className="foot">
              Daten: Messstationen via Meteostat (CC BY-NC 4.0), ergänzt durch NASA POWER (Tageswerte 2005 bis 2024),
              Wassertemperatur NOAA OISST (1991 bis 2020). RT = Regentage mit mindestens 1 mm, WT = Windtage (Tagesmittel ab ca. 10 Knoten).
              Sterne: redaktionelle Einstufung der touristischen Relevanz je Reiseprofil.
              Grau: Länder mit Reisewarnung des Auswärtigen Amts (bei jedem Deploy aktualisiert), nicht im Ranking.
            </p>
          </div>
        )}
      </aside>

      {showPreg && <PregnancyPanel strict={pregStrict} onStrict={setPregStrict} onClose={() => setShowPreg(false)}
        onOff={() => { setPreg(false); setShowPreg(false); }} />}
      {showPrefs && <PrefsPanel prefs={prefs} onChange={setPrefs} onClose={() => setShowPrefs(false)} hasWind={!!data?.units.some((u) => u.wd)} />}
    </div>
  );
}

const CONTINENTS = [
  { id: "EU", label: "Europa", emoji: "🏰" },
  { id: "AF", label: "Afrika", emoji: "🦁" },
  { id: "AS", label: "Asien", emoji: "🏯" },
  { id: "NA", label: "Nordamerika & Karibik", emoji: "🗽" },
  { id: "SA", label: "Südamerika", emoji: "🦙" },
  { id: "OC", label: "Ozeanien", emoji: "🐨" },
];

function RankItem({ u, v, s, t, i, showStars, wind, preg, onSelect }: {
  u: Unit; v: Values; s: number; t: number; i: number; showStars: boolean; wind?: boolean; preg?: boolean; onSelect: (id: string) => void;
}) {
  const pgl = preg ? u.pg?.[0] ?? 0 : 0;
  return (
    <li>
      <button onClick={() => onSelect(u.id)}>
        <span className="rank">{i + 1}</span>
        <span className="nm">
          <b>{pgl > 0 && <span className={`pg-badge l${pgl}`} title={pgl === 2 ? "In der Schwangerschaft abgeraten" : "Schwangerschaft: Vorsicht"}>{pgl === 2 ? "⛔" : "⚠"}</span>}{u.n}{showStars && t > 0 ? <span className="stars" title="Touristische Relevanz für dein Profil">{"★".repeat(t)}</span> : null}</b>
          <small>{u.k !== "c" ? `${u.c} · ` : ""}{u.pl ?? ""}</small>
        </span>
        <span className="vals">{fmt(v.t)}° · {fmt(v.d)} RT{wind ? ` · ${fmt(v.wd)} WT` : v.w != null ? ` · ${fmt(v.w)}° 🌊` : ""}</span>
        {u.aa === 2 || pgl === 2 ? <span className="pill warn">{u.aa === 2 ? "⚠" : "⛔"}</span> : <span className={`pill ${rate(s)}`}>{Math.round(s * 100)}</span>}
      </button>
    </li>
  );
}

function Detail({ u, day, prefs, v, s, onDay, onBack, preg, onPregInfo }: {
  u: Unit; day: number; prefs: Prefs; v: Values; s: number; onDay: (d: number) => void; onBack: () => void;
  preg: boolean; onPregInfo: () => void;
}) {
  const monthly = MONTHS.map((_, m) => rate(score(valuesAt(u, m + 0.5), prefs)));
  const pos = dayToPos(day);
  const cur = rate(s);
  const rows: [string, (m: number) => string][] = [
    ["Luft °C", (m) => fmt(u.t[m])],
    ["Regen mm", (m) => fmt(u.r[m])],
    ["Regentage", (m) => fmt(u.d[m])],
    ["Sonne h", (m) => fmt(u.s[m], 1)],
    ...(u.w ? [["Wasser °C", (m: number) => fmt(u.w![m])] as [string, (m: number) => string]] : []),
    ...(u.wd ? [["Windtage", (m: number) => fmt(u.wd![m])] as [string, (m: number) => string]] : []),
  ];
  const m0 = Math.min(11, Math.floor(pos));

  return (
    <div className="detail">
      <div className="detail-head">
        <button className="ghost back" onClick={onBack}>← Übersicht</button>
        <h2>{u.n}</h2>
        <p className="sub">{u.k !== "c" ? `${u.c} · ` : ""}{u.pl ? `Referenzort ${u.pl}` : "Gebietsmitte"}</p>
      </div>

      {u.aa > 0 && (
        <a className={`aa-banner${u.aa === 2 ? " full" : ""}`} target="_blank" rel="noreferrer"
          href="https://www.auswaertiges-amt.de/de/ReiseUndSicherheit/10.2.8Reisewarnungen">
          <b>{u.aa === 2 ? "⚠ Reisewarnung" : "Teilreisewarnung"}</b> des Auswärtigen Amts für {u.c}.
          {u.aa === 2 ? " Von Reisen wird abgeraten." : " Einzelne Landesteile betroffen."} Details beim Auswärtigen Amt ↗
        </a>
      )}
      {preg && (
        <div className={`pg-box l${u.pg?.[0] ?? 0}`}>
          <b>🤰 {["Keine bekannten Schwangerschafts-Risiken", "Schwangerschaft: Vorsicht", "In der Schwangerschaft abgeraten"][u.pg?.[0] ?? 0]}</b>
          {(u.pg?.[1] ?? []).map((r) => <p key={r}><span>{PG_REASON[r].label}:</span> {PG_REASON[r].text}</p>)}
          {(u.pg?.[1]?.length ?? 0) === 0 && <p>Malaria, Gelbfieber, Zika und große Höhe sind hier laut den verwendeten Quellen kein Thema. Allgemeine Regeln gelten trotzdem.</p>}
          <button className="ghost" onClick={onPregInfo}>Was gilt allgemein?</button>
        </div>
      )}
      <div className={`verdict ${u.aa === 2 || (preg && u.pg?.[0] === 2) ? "none" : cur}`}>
        <span className="v-label">{dayLabel(day)}: {RATING_LABEL[cur]} <small>({Math.round(s * 100)})</small></span>
        <div className="v-grid">
          <span><b>{fmt(v.t)}°</b>Luft</span>
          <span><b>{fmt(v.d)}</b>Regentage</span>
          <span><b>{fmt(v.r)}</b>mm</span>
          <span><b>{fmt(v.s, 1)}h</b>Sonne</span>
          <span><b>{v.w == null ? "–" : `${fmt(v.w)}°`}</b>Wasser</span>
          <span><b>{fmt(v.wd)}</b>Windtage</span>
        </div>
      </div>

      <div className="strip" role="list" aria-label="Bewertung pro Monat">
        {MONTHS.map((m, i) => (
          <button key={m} role="listitem" className={`cell ${monthly[i]}${i === m0 ? " cur" : ""}`}
            onClick={() => onDay(monthMidDay(i))} aria-label={`${MONTHS_LONG[i]}: ${RATING_LABEL[monthly[i]]}`}>
            <span>{m}</span>
          </button>
        ))}
      </div>

      <dl className="summary">
        <div><dt><i className="sw best" />Beste Reisezeit</dt><dd>{monthRanges(monthly.map((x) => x === "best"))}</dd></div>
        <div><dt><i className="sw good" />Gute Reisezeit</dt><dd>{monthRanges(monthly.map((x) => x === "good"))}</dd></div>
      </dl>

      <ClimateChart tmax={u.t} rain={u.r} water={u.w} prefs={prefs} pos={pos} onMonth={(m) => onDay(monthMidDay(m))} />
      <p className="hint">Grünes Band: deine Wunschtemperatur. Gestrichelt: deine Regengrenze. Senkrechte Linie: gewähltes Datum.</p>

      <h3>Klimatabelle</h3>
      {u.ks && <p className="hint src">Windtage am Kitespot {u.ks} (NASA POWER, 2005 bis 2024).</p>}
      <p className="hint src">{u.src ? `Messstation ${u.src[0]} (${u.src[1]} km vom Referenzort), Tageswerte 2005 bis 2024. Lücken aus NASA POWER ergänzt.` : "Keine Messstation in der Nähe: Werte aus dem NASA POWER Modell (2005 bis 2024)."}</p>
      <div className="table-wrap">
        <table className="ctable">
          <thead><tr><th />{MONTHS.map((m, i) => <th key={m} className={i === m0 ? "cur" : ""}>{m}</th>)}</tr></thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label}><th>{label}</th>{MONTHS.map((m, i) => <td key={m} className={i === m0 ? "cur" : ""}>{f(i)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
