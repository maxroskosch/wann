import { PRESETS, samePrefs, type Prefs, type Weight } from "../lib/score";

type Props = { prefs: Prefs; onChange: (p: Prefs) => void; onClose: () => void; hasWind: boolean };
type Key = keyof Prefs["w"];

const WEIGHTS: { v: Weight; label: string }[] = [
  { v: 0, label: "Egal" },
  { v: 1, label: "Wichtig" },
  { v: 2, label: "Sehr wichtig" },
];

function Importance({ value, onChange }: { value: Weight; onChange: (w: Weight) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {WEIGHTS.map((w) => (
        <button key={w.v} role="radio" aria-checked={value === w.v} className={value === w.v ? "on" : ""} onClick={() => onChange(w.v)}>
          {w.label}
        </button>
      ))}
    </div>
  );
}

export default function PrefsPanel({ prefs, onChange, onClose, hasWind }: Props) {
  const set = (patch: Partial<Prefs>) => onChange({ ...prefs, ...patch });
  const setW = (k: Key, v: Weight) => onChange({ ...prefs, w: { ...prefs.w, [k]: v } });
  const active = prefs.base;
  const off = (k: Key) => (prefs.w[k] === 0 ? " off" : "");

  return (
    <div className="overlay" onClick={onClose}>
      <section className="sheet prefs" onClick={(e) => e.stopPropagation()} aria-label="Reise-Präferenzen">
        <div className="sheet-head">
          <h2>Wie reist du?</h2>
          <button className="ghost" onClick={onClose}>Fertig</button>
        </div>

        <div className="presets">
          {PRESETS.map((p) => {
            const soon = p.id === "kite" && !hasWind; // Winddaten noch nicht geladen
            return (
              <button key={p.id} disabled={soon} className={`chip${active === p.id ? " on" : ""}${soon ? " soon" : ""}`} onClick={() => onChange(p.prefs)}>
                <span aria-hidden>{p.emoji}</span> {p.label}{soon ? " (bald)" : ""}
              </button>
            );
          })}
        </div>

        {!samePrefs(PRESETS.find((p) => p.id === prefs.base)!.prefs, prefs) && (
          <p className="hint">Angepasst. Das Profil bestimmt weiter, welche Reiseziele in den Top 10 erscheinen. <button className="ghost" onClick={() => onChange(PRESETS.find((p) => p.id === prefs.base)!.prefs)}>Zurücksetzen</button></p>
        )}

        <div className={`crit${off("temp")}`}>
          <div className="crit-head"><h3>🌡️ Temperatur tagsüber</h3><Importance value={prefs.w.temp} onChange={(v) => setW("temp", v)} /></div>
          <div className="field-head"><label>Wunschbereich</label><output>{prefs.tMin}° bis {prefs.tMax}°C</output></div>
          <div className="dual">
            <input type="range" min={-15} max={42} value={prefs.tMin} aria-label="Minimum" onChange={(e) => set({ tMin: Math.min(+e.target.value, prefs.tMax - 1) })} />
            <input type="range" min={-15} max={42} value={prefs.tMax} aria-label="Maximum" onChange={(e) => set({ tMax: Math.max(+e.target.value, prefs.tMin + 1) })} />
            <div className="dual-track" style={{ left: `${((prefs.tMin + 15) / 57) * 100}%`, right: `${100 - ((prefs.tMax + 15) / 57) * 100}%` }} />
          </div>
        </div>

        <div className={`crit${off("rain")}`}>
          <div className="crit-head"><h3>🌧️ Regen</h3><Importance value={prefs.w.rain} onChange={(v) => setW("rain", v)} /></div>
          <div className="field-head"><label>Max. Regentage im Monat</label><output>{prefs.rdaysMax} Tage</output></div>
          <input type="range" min={1} max={25} value={prefs.rdaysMax} onChange={(e) => set({ rdaysMax: +e.target.value })} />
          <div className="field-head"><label>Max. Niederschlag</label><output>{prefs.rainMax} mm / Monat</output></div>
          <input type="range" min={10} max={300} step={5} value={prefs.rainMax} onChange={(e) => set({ rainMax: +e.target.value })} />
          <p className="hint">Hamburg im Sommer: ca. 12 Regentage und 75 mm. Tropische Regenzeit: oft über 20 Tage und 300 mm.</p>
        </div>

        <div className={`crit${off("sun")}`}>
          <div className="crit-head"><h3>☀️ Sonne</h3><Importance value={prefs.w.sun} onChange={(v) => setW("sun", v)} /></div>
          <div className="field-head"><label>Mind. Sonnenstunden pro Tag</label><output>{prefs.sunMin} h</output></div>
          <input type="range" min={0} max={12} step={0.5} value={prefs.sunMin} onChange={(e) => set({ sunMin: +e.target.value })} />
        </div>

        <div className={`crit${off("water")}`}>
          <div className="crit-head"><h3>🌊 Wasser</h3><Importance value={prefs.w.water} onChange={(v) => setW("water", v)} /></div>
          <div className="field-head"><label>Mind. Wassertemperatur</label><output>{prefs.waterMin}°C</output></div>
          <input type="range" min={10} max={30} value={prefs.waterMin} onChange={(e) => set({ waterMin: +e.target.value })} />
          <p className="hint">Regionen ohne Meer in der Nähe werden dann höchstens als „gut“ bewertet.</p>
        </div>

        <div className={`crit${off("wind")}`}>
          <div className="crit-head"><h3>🪁 Wind</h3><Importance value={prefs.w.wind} onChange={(v) => setW("wind", v)} /></div>
          <div className="field-head"><label>Mind. Windtage im Monat</label><output>{prefs.windMin} Tage</output></div>
          <input type="range" min={0} max={28} value={prefs.windMin} onChange={(e) => set({ windMin: +e.target.value })} />
          <p className="hint">Windtag = Tagesmittel ab ca. 10 Knoten. Böen und Thermik am Nachmittag liegen oft deutlich darüber.</p>
        </div>
      </section>
    </div>
  );
}
