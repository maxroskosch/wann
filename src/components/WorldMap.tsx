import { memo, useEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { select } from "d3-selection";
import "d3-transition";
import { feature, mesh } from "topojson-client";
import type { Unit } from "../data/types";
import type { Rating } from "../lib/score";

const W = 960;
const H = 500;

type Props = {
  topo: any;
  units: Unit[];
  ratings: Record<string, Rating>;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/** Pfade werden einmal berechnet; beim Schieben ändert sich nur das Fill-Attribut. */
const Shapes = memo(function Shapes({ shapes, ratings, onSelect }: {
  shapes: { id: string; d: string }[]; ratings: Record<string, Rating>; onSelect: (id: string) => void;
}) {
  return (
    <g className="units">
      {shapes.map((s) => (
        <path key={s.id} d={s.d} className={ratings[s.id] ? "unit" : "unit warn"} fill={ratings[s.id] ? `var(--${ratings[s.id]})` : "url(#hatch)"}
          onClick={(e) => { e.stopPropagation(); onSelect(s.id); }} />
      ))}
    </g>
  );
});

export default function WorldMap({ topo, units, ratings, selected, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown>>();
  const [k, setK] = useState(1); // Zoomfaktor × viewBox-Skalierung, für Markergrößen
  const pxRef = useRef(1);

  const geo = useMemo(() => {
    const obj = topo.objects.units;
    const fc = feature(topo, obj) as any;
    const projection = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], fc);
    const path = geoPath(projection);
    const known = new Set(units.map((u) => u.id));
    const shapes: { id: string; d: string }[] = [];
    const withShape = new Set<string>();
    for (const f of fc.features) {
      const id = f.properties.id;
      const d = path(f);
      if (!d || !known.has(id)) continue;
      shapes.push({ id, d });
      // Nur winzige Inselstaaten bekommen zusätzlich einen Punkt (Provinzen/Stadtstaaten nicht)
      if (path.area(f) > 1.2 || !id.length || id.length > 3) withShape.add(id);
    }
    const borders = path(mesh(topo, obj, (a: any, b: any) => a !== b && a.properties.iso !== b.properties.iso)) || "";
    const regionLines = path(mesh(topo, obj, (a: any, b: any) => a !== b && a.properties.iso === b.properties.iso)) || "";
    // Kleine Inseln und Stadtstaaten zusätzlich als antippbare Punkte
    const markers = units.filter((u) => !withShape.has(u.id)).map((u) => {
      const [x, y] = projection([u.lo, u.la]) || [0, 0];
      return { id: u.id, x, y };
    });
    return { shapes, borders, regionLines, markers };
  }, [topo, units]);

  useEffect(() => {
    const svg = select(svgRef.current!);
    let raf = 0;
    const z = d3zoom<SVGSVGElement, unknown>()
      .translateExtent([[0, 0], [W, H]])
      .on("zoom", (e) => {
        gRef.current?.setAttribute("transform", e.transform.toString());
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => setK(e.transform.k * pxRef.current));
      });
    zoomRef.current = z;
    // Die SVG füllt den Container (slice). Sichtbarer Bereich = Zoom-Extent, damit Pan korrekt rechnet.
    const fit = () => {
      const el = svgRef.current!;
      const cw = el.clientWidth || W, ch = el.clientHeight || H;
      const s = Math.max(cw / W, ch / H);
      const vw = cw / s, vh = ch / s;
      const x0 = (W - vw) / 2, y0 = (H - vh) / 2;
      pxRef.current = s;
      const minK = Math.min(1, vw / W);
      z.extent([[x0, y0], [x0 + vw, y0 + vh]]).scaleExtent([minK, 40]);
      svg.call(z.transform, zoomIdentity);
      if (minK < 1) svg.call(z.scaleTo, Math.max(minK, 0.62));
    };
    svg.call(z).on("dblclick.zoom", null);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(svgRef.current!);
    return () => { svg.on(".zoom", null); ro.disconnect(); };
  }, []);

  const zoomBy = (f: number) => {
    if (svgRef.current && zoomRef.current) select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy as any, f);
  };
  const reset = () => {
    if (svgRef.current && zoomRef.current) select(svgRef.current).transition().duration(300).call(zoomRef.current.scaleTo as any, 0.0001);
  };

  const selShape = selected ? geo.shapes.find((s) => s.id === selected) : null;

  return (
    <div className="map-wrap">
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="map"
        role="img" aria-label="Weltkarte mit Reisezeit-Bewertung" onClick={() => onSelect(null)}>
        <defs>
          <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="4" height="4" fill="var(--none)" />
            <line x1="0" y1="0" x2="0" y2="4" stroke="#bdb5a5" strokeWidth="1.6" />
          </pattern>
        </defs>
        <g ref={gRef}>
          <Shapes shapes={geo.shapes} ratings={ratings} onSelect={onSelect} />
          <path d={geo.regionLines} className="region-lines" />
          <path d={geo.borders} className="borders" />
          {selShape && <path d={selShape.d} className="sel-outline" />}
          {geo.markers.map((m) => (
            <g key={m.id} transform={`translate(${m.x},${m.y})`} className={`marker${selected === m.id ? " sel" : ""}`}
              onClick={(e) => { e.stopPropagation(); onSelect(m.id); }}>
              <circle r={14 / k} fill="transparent" />
              <circle r={5 / k} fill={ratings[m.id] ? `var(--${ratings[m.id]})` : "var(--none)"} strokeWidth={(selected === m.id ? 2.5 : 1.3) / k} className="dot" />
            </g>
          ))}
        </g>
      </svg>
      <div className="zoom-ctrl">
        <button aria-label="Hineinzoomen" onClick={() => zoomBy(1.8)}>+</button>
        <button aria-label="Herauszoomen" onClick={() => zoomBy(1 / 1.8)}>−</button>
        <button aria-label="Ganze Welt" onClick={reset} className="small">⟲</button>
      </div>
    </div>
  );
}
