import { PRESETS, type Prefs } from "../lib/score";

type Props = { prefs: Prefs; onChange: (p: Prefs) => void; onClose: () => void };

export default function PrefsPanel({ prefs, onChange, onClose }: Props) {
  const set = (patch: Partial<Prefs>) => onChange({ ...prefs, ...patch });
  const activePreset = PRESETS.find((p) => JSON.stringify(p.prefs) === JSON.stringify(prefs))?.id;
  const weightLabel =
    prefs.weight > 0.6 ? "Temperatur ist mir wichtiger" : prefs.weight < 0.4 ? "Trockenheit ist mir wichtiger" : "Beides gleich wichtig";

  return (
    <div className="overlay" onClick={onClose}>
      <section className="sheet prefs" onClick={(e) => e.stopPropagation()} aria-label="Reise-Präferenzen">
        <div className="sheet-head">
          <h2>Wie reist du?</h2>
          <button className="ghost" onClick={onClose} aria-label="Schließen">Fertig</button>
        </div>

        <div className="presets">
          {PRESETS.map((p) => (
            <button key={p.id} className={`chip${activePreset === p.id ? " on" : ""}`} onClick={() => onChange(p.prefs)}>
              <span aria-hidden>{p.emoji}</span> {p.label}
            </button>
          ))}
        </div>

        <div className="field">
          <div className="field-head">
            <label>Wunschtemperatur tagsüber</label>
            <output>{prefs.tMin}° bis {prefs.tMax}°C</output>
          </div>
          <div className="dual">
            <input type="range" min={-15} max={42} step={1} value={prefs.tMin} aria-label="Minimum"
              onChange={(e) => set({ tMin: Math.min(+e.target.value, prefs.tMax - 1) })} />
            <input type="range" min={-15} max={42} step={1} value={prefs.tMax} aria-label="Maximum"
              onChange={(e) => set({ tMax: Math.max(+e.target.value, prefs.tMin + 1) })} />
            <div className="dual-track" style={{
              left: `${((prefs.tMin + 15) / 57) * 100}%`, right: `${100 - ((prefs.tMax + 15) / 57) * 100}%`,
            }} />
          </div>
        </div>

        <div className="field">
          <div className="field-head">
            <label>Maximaler Niederschlag</label>
            <output>{prefs.rainMax} mm / Monat</output>
          </div>
          <input type="range" min={10} max={250} step={5} value={prefs.rainMax}
            onChange={(e) => set({ rainMax: +e.target.value })} />
          <p className="hint">Orientierung: Hamburg hat im Sommer ca. 75 mm, Bali im Januar über 300 mm.</p>
        </div>

        <div className="field">
          <div className="field-head">
            <label>Gewichtung</label>
            <output>{weightLabel}</output>
          </div>
          <div className="weight">
            <span>💧 Trocken</span>
            <input type="range" min={0.2} max={0.8} step={0.05} value={prefs.weight}
              onChange={(e) => set({ weight: +e.target.value })} />
            <span>🌡️ Warm</span>
          </div>
        </div>
      </section>
    </div>
  );
}
