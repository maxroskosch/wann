import { MONTHS, type Prefs } from "../lib/score";

type Props = { tmax: number[]; rain: number[]; prefs: Prefs; month: number; onMonth: (m: number) => void };

/** Klimadiagramm: Niederschlag als Balken, Tageshöchsttemperatur als Linie, Wunschbereich als Band. */
export default function ClimateChart({ tmax, rain, prefs, month, onMonth }: Props) {
  const W = 340, H = 170, padL = 30, padR = 34, padT = 12, padB = 22;
  const iw = W - padL - padR, ih = H - padT - padB;
  const tLo = Math.min(-5, ...tmax, prefs.tMin) - 2;
  const tHi = Math.max(35, ...tmax, prefs.tMax) + 2;
  const rHi = Math.max(150, ...rain, prefs.rainMax) * 1.1;
  const bw = iw / 12;
  const x = (i: number) => padL + bw * i + bw / 2;
  const yT = (v: number) => padT + ih - ((v - tLo) / (tHi - tLo)) * ih;
  const yR = (v: number) => padT + ih - (v / rHi) * ih;
  const line = tmax.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yT(v).toFixed(1)}`).join("");
  const tTicks = [0, 10, 20, 30, 40].filter((v) => v > tLo && v < tHi);
  const rTicks = [0, 100, 200, 300, 500, 800].filter((v) => v < rHi).slice(0, 4);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Klimadiagramm">
      <rect x={padL} width={iw} y={yT(prefs.tMax)} height={Math.max(0, yT(prefs.tMin) - yT(prefs.tMax))} className="band" />
      <line x1={padL} x2={padL + iw} y1={yR(prefs.rainMax)} y2={yR(prefs.rainMax)} className="rain-limit" />
      {tTicks.map((v) => (
        <g key={v}>
          <line x1={padL} x2={padL + iw} y1={yT(v)} y2={yT(v)} className="grid" />
          <text x={padL - 5} y={yT(v) + 3} className="tick" textAnchor="end">{v}°</text>
        </g>
      ))}
      {rTicks.map((v) => (
        <text key={v} x={padL + iw + 5} y={yR(v) + 3} className="tick rain">{v}</text>
      ))}
      {rain.map((v, i) => (
        <rect key={i} x={x(i) - bw * 0.32} width={bw * 0.64} y={yR(v)} height={padT + ih - yR(v)} rx={2}
          className={`bar${i === month ? " cur" : ""}`} />
      ))}
      <path d={line} className="tline" />
      {tmax.map((v, i) => (
        <circle key={i} cx={x(i)} cy={yT(v)} r={i === month ? 4 : 2.5} className={`tdot${i === month ? " cur" : ""}`} />
      ))}
      {MONTHS.map((m, i) => (
        <g key={m} onClick={() => onMonth(i)} style={{ cursor: "pointer" }}>
          <rect x={padL + bw * i} y={padT} width={bw} height={ih + padB} fill="transparent" />
          <text x={x(i)} y={H - 6} textAnchor="middle" className={`tick mon${i === month ? " cur" : ""}`}>{m[0]}</text>
        </g>
      ))}
      <text x={padL} y={9} className="axis-label">°C Tageshöchst</text>
      <text x={W - 2} y={9} className="axis-label rain" textAnchor="end">mm Regen</text>
    </svg>
  );
}
