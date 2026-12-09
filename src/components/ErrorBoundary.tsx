import { Component, type ReactNode } from "react";

/** Fängt unerwartete Fehler ab: statt weißem Bildschirm eine Meldung mit Neu-laden-Knopf. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(e: unknown) { console.warn("wann: abgefangener Fehler", e); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <span className="logo">wann<span className="dot">.</span></span>
        <p>Da ist etwas schiefgelaufen.</p>
        <button onClick={() => { location.href = location.pathname; }}>Neu laden</button>
      </div>
    );
  }
}
