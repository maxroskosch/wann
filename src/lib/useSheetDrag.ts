import { useRef } from "react";

/**
 * Ziehgeste für das Bottom Sheet (nur mobil): Das Sheet folgt dem Finger und rastet beim Loslassen
 * offen oder zu ein, je nach Position und Wischgeschwindigkeit. Kurzes Antippen schaltet um.
 */
export function useSheetDrag(open: boolean, setOpen: (o: boolean) => void, peek = 132) {
  const panel = useRef<HTMLElement>(null);
  const st = useRef<{ y0: number; t0: number; base: number; max: number; last: number; lastT: number; moved: boolean } | null>(null);

  const isMobile = () => window.matchMedia("(max-width: 899px)").matches;

  const onPointerDown = (e: React.PointerEvent) => {
    if (!isMobile() || !panel.current) return;
    const max = panel.current.offsetHeight - peek;
    st.current = { y0: e.clientY, t0: e.timeStamp, base: open ? 0 : max, max, last: e.clientY, lastT: e.timeStamp, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    panel.current.style.transition = "none";
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s || !panel.current) return;
    const dy = e.clientY - s.y0;
    if (Math.abs(dy) > 6) s.moved = true;
    const y = Math.min(s.max, Math.max(0, s.base + dy));
    panel.current.style.transform = `translateY(${y}px)`;
    s.last = e.clientY; s.lastT = e.timeStamp;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const s = st.current;
    st.current = null;
    if (!s || !panel.current) return;
    panel.current.style.transition = "";
    panel.current.style.transform = "";
    if (!s.moved) { setOpen(!open); return; }
    const dy = e.clientY - s.y0;
    const v = dy / Math.max(1, e.timeStamp - s.t0); // px/ms, positiv = nach unten
    // Großzügig: schon 60 px oder ein zügiges Wischen in eine Richtung reichen zum Einrasten
    const flick = Math.abs(dy) > 25; // Geschwindigkeit erst ab 25 px Weg werten, sonst zählt Zittern als Wischen
    if (dy < -60 || (flick && v < -0.3)) setOpen(true);
    else if (dy > 60 || (flick && v > 0.3)) setOpen(false);
    else setOpen(s.base + dy < s.max / 2);
  };

  return { panel, grab: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } };
}
