import { useEffect, useMemo, useRef, useState } from "react";
import WorldMap from "./components/WorldMap";
import ClimateChart from "./components/ClimateChart";
import PrefsPanel from "./components/PrefsPanel";
import { DESTS, DEST_BY_ID } from "./data/climate";
import {
  DEFAULT_PREFS, MONTHS, MONTHS_LONG, PRESETS, RATING_LABEL, monthRanges, monthScore, rate,
  type Prefs, type Rating,
} from "./lib/score";

const STORE_KEY = "wann.prefs.v1";

function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch { /* privater Modus o.ä. */ }
  return DEFAULT_PREFS;
}

function readUrl() {
  const q = new URLSearchParams(location.search);
  const m = Number(q.get("m"));
  const d = q.get("d");
  return { month: m >= 1 && m <= 12 ? m - 1 : new Date().getMonth(), dest: d && DEST_BY_ID[d] ? d : null };
}

export default function App() {
  const init = readUrl();
  const [month, setMonth] = useState(init.month);
  const [selected, setSelected] = useState<string | null>(init.dest);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [showPrefs, setShowPrefs] = useState(false);
  const [expanded, setExpanded] = useState(!!init.dest);
  const [query, setQuery] = useState("");
  const monthBar = useRef<HTMLDivElement>(null);

  useEffect(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(prefs)); } catch { /* egal */ } }, [prefs]);
  useEffect(() => {
    const q = new URLSearchParams();
    q.set("m", String(month + 1));
    if (selected) q.set("d", selected);
    history.replaceState(null, "", `?${q}`);
  }, [month, selected]);
  useEffect(() => {
    monthBar.current?.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [month]);

  const scores = useMemo(() => {
    const s: Record<string, number[]> = {};
    for (const d of DESTS) s[d.id] = d.tmax.map((_, m) => monthScore(d, m, prefs));
    return s;
  }, [prefs]);

  const ratings = useMemo(() => {
    const r: Record<string, Rating> = {};
    for (const d of DESTS) r[d.id] = rate(scores[d.id][month]);
    return r;
  }, [scores, month]);

  const ranking = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DESTS
      .filter((d) => !q || d.name.toLowerCase().includes(q) || d.place.toLowerCase().includes(q))
      .map((d) => ({ d, s: scores[d.id][month] }))
      .sort((a, b) => b.s - a.s);
  }, [scores, month, query]);

  const counts = useMemo(() => {
    const c = { best: 0, good: 0, bad: 0 };
    Object.values(ratings).forEach((r) => c[r]++);
    return c;
  }, [ratings]);

  const select = (id: string | null) => { setSelected(id); if (id) setExpanded(true); };
  const dest = selected ? DEST_BY_ID[selected] : null;
  const preset = PRESETS.find((p) => JSON.stringify(p.prefs) === JSON.stringify(prefs));

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="logo">wann<span className="dot">.</span></span>
          <span className="tagline">beste Reisezeit, auf einen Blick</span>
        </div>
        <button className="prefs-btn" onClick={() => setShowPrefs(true)}>
          <span aria-hidden>{preset?.emoji ?? "⚙️"}</span>
          <span>{preset?.label ?? "Eigene"}</span>
          <span className="meta">{prefs.tMin}–{prefs.tMax}° · ≤{prefs.rainMax}mm</span>
        </button>
      </header>

      <nav className="months" ref={monthBar} aria-label="Reisemonat">
        {MONTHS.map((m, i) => (
          <button key={m} className={`month${i === month ? " on" : ""}`} onClick={() => setMonth(i)}>{m}</button>
        ))}
      </nav>

      <main className="stage">
        <WorldMap ratings={ratings} selected={selected} onSelect={select} />
        <div className="legend" aria-label="Legende">
          <span><i className="sw best" />Beste <b>{counts.best}</b></span>
          <span><i className="sw good" />Gut <b>{counts.good}</b></span>
          <span><i className="sw bad" />Schlecht <b>{counts.bad}</b></span>
        </div>
      </main>

      <aside className={`panel${expanded ? " open" : ""}`}>
        <button className="handle" onClick={() => setExpanded(!expanded)} aria-label={expanded ? "Einklappen" : "Ausklappen"}>
          <span />
        </button>

        {dest ? (
          <DestDetail
            key={dest.id}
            id={dest.id}
            month={month}
            prefs={prefs}
            scores={scores[dest.id]}
            onMonth={setMonth}
            onBack={() => setSelected(null)}
            onSelect={select}
          />
        ) : (
          <div className="ranking">
            <div className="rank-head" onClick={() => setExpanded(true)}>
              <h2>Top-Ziele im {MONTHS_LONG[month]}</h2>
              <p>{counts.best} Ziele mit bester Reisezeit für dein Profil</p>
            </div>
            <input className="search" type="search" placeholder="Land oder Region suchen …" value={query}
              onFocus={() => setExpanded(true)} onChange={(e) => setQuery(e.target.value)} />
            <ol className="list">
              {ranking.slice(0, query ? 60 : 40).map(({ d, s }, i) => (
                <li key={d.id}>
                  <button onClick={() => select(d.id)}>
                    <span className="rank">{i + 1}</span>
                    <span className="nm">
                      <b>{d.name}</b>
                      <small>{d.parent ? `${DEST_BY_ID[d.parent].name} · ` : ""}{d.place}</small>
                    </span>
                    <span className="vals">{d.tmax[month]}° · {d.rain[month]}mm</span>
                    <span className={`pill ${rate(s)}`}>{Math.round(s * 100)}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="foot">Klimadaten: langjährige Mittelwerte eines Referenzorts je Ziel (MVP Näherung). Wetter im Einzeljahr kann abweichen.</p>
          </div>
        )}
      </aside>

      {showPrefs && <PrefsPanel prefs={prefs} onChange={setPrefs} onClose={() => setShowPrefs(false)} />}
    </div>
  );
}

function DestDetail({ id, month, prefs, scores, onMonth, onBack, onSelect }: {
  id: string; month: number; prefs: Prefs; scores: number[];
  onMonth: (m: number) => void; onBack: () => void; onSelect: (id: string) => void;
}) {
  const d = DEST_BY_ID[id];
  const r = scores.map(rate);
  const best = monthRanges(r.map((x) => x === "best"));
  const good = monthRanges(r.map((x) => x === "good"));
  const children = DESTS.filter((x) => x.parent === id);
  const parent = d.parent ? DEST_BY_ID[d.parent] : null;
  const cur = r[month];

  return (
    <div className="detail">
      <div className="detail-head">
        <button className="ghost back" onClick={onBack}>← Übersicht</button>
        <h2>{d.name}</h2>
        <p className="sub">{parent ? `${parent.name} · ` : ""}Referenzort {d.place}</p>
      </div>

      <div className={`verdict ${cur}`}>
        <span className="v-label">{MONTHS_LONG[month]}: {RATING_LABEL[cur]}</span>
        <span className="v-vals">{d.tmax[month]}°C tagsüber · {d.rain[month]} mm Regen</span>
      </div>

      <div className="strip" role="list" aria-label="Bewertung pro Monat">
        {MONTHS.map((m, i) => (
          <button key={m} role="listitem" className={`cell ${r[i]}${i === month ? " cur" : ""}`} onClick={() => onMonth(i)}
            aria-label={`${MONTHS_LONG[i]}: ${RATING_LABEL[r[i]]}`}>
            <span>{m}</span>
          </button>
        ))}
      </div>

      <dl className="summary">
        <div><dt><i className="sw best" />Beste Reisezeit</dt><dd>{best}</dd></div>
        <div><dt><i className="sw good" />Gute Reisezeit</dt><dd>{good}</dd></div>
      </dl>

      <ClimateChart tmax={d.tmax} rain={d.rain} prefs={prefs} month={month} onMonth={onMonth} />
      <p className="hint">Grünes Band: deine Wunschtemperatur. Gestrichelt: deine Regengrenze.</p>

      {(children.length > 0 || parent) && (
        <div className="related">
          <h3>{parent ? "Zum Land" : "Regionen mit eigenem Klima"}</h3>
          <div className="chips">
            {(parent ? [parent] : children).map((c) => (
              <button key={c.id} className={`chip rated ${rate(monthScore(c, month, prefs))}`} onClick={() => onSelect(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
