import { useEffect, useMemo, useRef, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { zoom as d3zoom, zoomIdentity, type ZoomTransform, type ZoomBehavior } from "d3-zoom";
import { select } from "d3-selection";
import "d3-transition";
import { feature } from "topojson-client";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import countries from "i18n-iso-countries";
import topo from "world-atlas/countries-110m.json";
import { DESTS, DEST_BY_ID } from "../data/climate";
import type { Rating } from "../lib/score";

const W = 960;
const H = 500;

type Props = {
  ratings: Record<string, Rating>;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

// Kosovo & Nordzypern haben in world-atlas keine ISO-Nummer
const NAME_FALLBACK: Record<string, string> = { Kosovo: "XKX", "N. Cyprus": "CYP", Somaliland: "SOM" };

export default function WorldMap({ ratings, selected, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown>>();
  const [t, setT] = useState<ZoomTransform>(zoomIdentity);
  const [px, setPx] = useState(1); // viewBox-Einheiten → CSS-Pixel

  const { shapes, markers } = useMemo(() => {
    const fc = feature(topo as any, (topo as any).objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;
    const feats = fc.features.filter((f) => f.id !== "010"); // ohne Antarktis
    const projection = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: "FeatureCollection", features: feats } as any);
    const path = geoPath(projection);
    const seen = new Set<string>();
    const shapes = feats.map((f: Feature<Geometry, { name: string }>) => {
      const iso = (f.id && countries.numericToAlpha3(String(f.id))) || NAME_FALLBACK[f.properties.name] || "";
      seen.add(iso);
      return { iso, d: path(f) || "", name: f.properties.name };
    });
    // Marker: Regionen + Länder, die in der 110m-Karte zu klein sind
    const markers = DESTS.filter((d) => d.parent || !seen.has(d.id)).map((d) => {
      const [x, y] = projection([d.lon, d.lat]) || [0, 0];
      return { id: d.id, x, y, region: !!d.parent };
    });
    return { shapes, markers };
  }, []);

  useEffect(() => {
    const svg = select(svgRef.current!);
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 10])
      .translateExtent([[0, 0], [W, H]])
      .on("zoom", (e) => setT(e.transform));
    zoomRef.current = z;
    // Die SVG füllt den Container ("slice"): auf Hochformat ist nur ein Ausschnitt sichtbar.
    // Damit Pan/Zoom korrekt rechnet, wird der sichtbare Bereich als Zoom-Extent gesetzt.
    const fit = () => {
      const el = svgRef.current!;
      const cw = el.clientWidth || W, ch = el.clientHeight || H;
      const s = Math.max(cw / W, ch / H);
      const vw = cw / s, vh = ch / s;
      const x0 = (W - vw) / 2, y0 = (H - vh) / 2;
      z.extent([[x0, y0], [x0 + vw, y0 + vh]]);
      const minK = Math.min(1, vw / W);
      z.scaleExtent([minK, 10]);
      setPx(s);
      svg.call(z.transform, zoomIdentity);
      // Hochformat: etwas herauszoomen, damit Kontinente als Ganzes sichtbar sind
      if (minK < 1) svg.call(z.scaleTo, Math.max(minK, 0.62));
    };
    svg.call(z).on("dblclick.zoom", null);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(svgRef.current!);
    return () => { svg.on(".zoom", null); ro.disconnect(); };
  }, []);

  const zoomBy = (f: number) => {
    if (!svgRef.current || !zoomRef.current) return;
    select(svgRef.current).transition().duration(250).call(zoomRef.current.scaleBy as any, f);
  };
  const reset = () => {
    if (!svgRef.current || !zoomRef.current) return;
    select(svgRef.current).transition().duration(300).call(zoomRef.current.scaleTo as any, 0.0001);
  };

  const fillFor = (id: string) => {
    const r = ratings[id];
    return r ? `var(--${r})` : "var(--none)";
  };

  const k = t.k * px; // für Marker in Bildschirmpixeln
  return (
    <div className="map-wrap">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="map"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="Weltkarte mit Reisezeit-Bewertung"
        onClick={(e) => { if (e.target === e.currentTarget) onSelect(null); }}
      >
        <rect width={W} height={H} fill="transparent" onClick={() => onSelect(null)} />
        <g transform={t.toString()}>
          {shapes.map((s, i) => {
            const has = !!DEST_BY_ID[s.iso];
            return (
              <path
                key={i}
                d={s.d}
                className={`country${has ? " has" : ""}${selected === s.iso ? " sel" : ""}`}
                fill={has ? fillFor(s.iso) : "var(--none)"}
                onClick={(e) => { e.stopPropagation(); if (has) onSelect(s.iso); }}
              >
                <title>{DEST_BY_ID[s.iso]?.name ?? s.name}</title>
              </path>
            );
          })}
          {markers.map((m) => (
            <g key={m.id} transform={`translate(${m.x},${m.y})`} className={`marker${selected === m.id ? " sel" : ""}`}
              onClick={(e) => { e.stopPropagation(); onSelect(m.id); }}>
              <circle r={16 / k} fill="transparent" />
              <circle r={(m.region ? 6.5 : 5.5) / k} fill={fillFor(m.id)} strokeWidth={(selected === m.id ? 2.5 : 1.5) / k}
                className={m.region ? "dot region" : "dot"} />
              <title>{DEST_BY_ID[m.id].name}</title>
            </g>
          ))}
        </g>
      </svg>
      <div className="zoom-ctrl">
        <button aria-label="Hineinzoomen" onClick={() => zoomBy(1.6)}>+</button>
        <button aria-label="Herauszoomen" onClick={() => zoomBy(1 / 1.6)}>−</button>
        <button aria-label="Ansicht zurücksetzen" onClick={reset} className="small">⟲</button>
      </div>
    </div>
  );
}
