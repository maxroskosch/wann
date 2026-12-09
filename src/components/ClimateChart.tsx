import { MONTHS, type Prefs } from "../lib/score";

type Props = { tmax: number[]; rain: number[]; water: number[] | null; prefs: Prefs; pos: number; onMonth: (m: number) => void };

/** Klimadiagramm: Regen als Balken, Tageshöchsttemperatur (und Wasser) als Linien, Wunschbereich als Band. */
export default function ClimateChart({ tmax, rain, water, prefs, pos, onMonth }: Props) {
  const W = 340, H = 170, padL = 30, padR = 34, padT = 14, padB = 22;
  const iw = W - padL - padR, ih = H - padT - padB;
  const all = [...tmax, ...(water ?? [])];
  const tLo = Math.floor(Math.min(0, ...all, prefs.tMin) / 5) * 5 - 2;
  const tHi = Math.ceil(Math.max(30, ...all, prefs.tMax) / 5) * 5 + 2;
  const rHi = Math.max(120, ...rain, prefs.rainMax) * 1.1;
  const bw = iw / 12;
  const x = (i: number) => padL + bw * i + bw / 2;
  const yT = (v: number) => padT + ih - ((v - tLo) / (tHi - tLo)) * ih;
  const yR = (v: number) => padT + ih - (v / rHi) * ih;
  const line = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yT(v).toFixed(1)}`).join("");
  const tTicks = [-20, -10, 0, 10, 20, 30, 40].filter((v) => v > tLo && v < tHi);
  const rStep = rHi > 600 ? 200 : rHi > 250 ? 100 : 50;
  const rTicks = Array.from({ length: 6 }, (_, i) => i * rStep).filter((v) => v < rHi);
  const cur = Math.min(11, Math.floor(pos));
  const cx = padL + bw * pos;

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
      {rTicks.map((v) => <text key={v} x={padL + iw + 5} y={yR(v) + 3} className="tick rain">{v}</text>)}
      {rain.map((v, i) => (
        <rect key={i} x={x(i) - bw * 0.32} width={bw * 0.64} y={yR(v)} height={Math.max(0, padT + ih - yR(v))} rx={2} className={`bar${i === cur ? " cur" : ""}`} />
      ))}
      {water && <path d={line(water)} className="wline" />}
      <path d={line(tmax)} className="tline" />
      {tmax.map((v, i) => <circle key={i} cx={x(i)} cy={yT(v)} r={2.5} className="tdot" />)}
      <line x1={cx} x2={cx} y1={padT - 4} y2={padT + ih} className="now" />
      {MONTHS.map((m, i) => (
        <g key={m} onClick={() => onMonth(i)} style={{ cursor: "pointer" }}>
          <rect x={padL + bw * i} y={padT} width={bw} height={ih + padB} fill="transparent" />
          <text x={x(i)} y={H - 6} textAnchor="middle" className={`tick mon${i === cur ? " cur" : ""}`}>{m[0]}</text>
        </g>
      ))}
      <text x={padL} y={9} className="axis-label">°C Luft{water ? "  " : ""}</text>
      {water && <text x={padL + 40} y={9} className="axis-label water">°C Wasser</text>}
      <text x={W - 2} y={9} className="axis-label rain" textAnchor="end">mm Regen</text>
    </svg>
  );
}
