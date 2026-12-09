import { useRef } from "react";
import { MONTHS, dayLabel, monthMidDay } from "../lib/score";

type Props = { day: number; onChange: (d: number) => void; strip?: string[] };

/** Stufenloser Jahresschieber (1. Januar bis 31. Dezember). Optional farbiger Verlauf darunter. */
export default function DateSlider({ day, onChange, strip }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const raf = useRef(0);
  const pending = useRef<number | null>(null);
  const pct = (day / 364) * 100;

  // Beim Ziehen höchstens einmal pro Frame neu berechnen (Karte mit ~1.700 Regionen)
  const fromEvent = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    pending.current = Math.round(f * 364);
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      if (pending.current != null && pending.current !== day) onChange(pending.current);
    });
  };

  return (
    <div className="date-slider">
      <div className="date-head">
        <span className="date-label">{dayLabel(day)}</span>
        <span className="date-hint">Ziehen, um den Reisezeitpunkt zu wählen</span>
      </div>
      <div
        ref={ref}
        className="ds-track"
        role="slider"
        tabIndex={0}
        aria-label="Reisedatum"
        aria-valuemin={0}
        aria-valuemax={364}
        aria-valuenow={day}
        aria-valuetext={dayLabel(day)}
        onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); fromEvent(e.clientX); }}
        onPointerMove={(e) => { if (e.buttons) fromEvent(e.clientX); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") onChange(Math.min(364, day + (e.shiftKey ? 7 : 1)));
          if (e.key === "ArrowLeft") onChange(Math.max(0, day - (e.shiftKey ? 7 : 1)));
        }}
      >
        <div className="ds-rail">
          {strip && <div className="ds-strip" style={{ background: `linear-gradient(90deg, ${strip.join(",")})` }} />}
        </div>
        <div className="ds-thumb" style={{ left: `${pct}%` }} />
      </div>
      <div className="ds-months">
        {MONTHS.map((m, i) => (
          <button key={m} onClick={() => onChange(monthMidDay(i))}>{m}</button>
        ))}
      </div>
    </div>
  );
}
