type Props = { strict: boolean; onStrict: (v: boolean) => void; onClose: () => void; onOff: () => void };

export const PG_REASON: Record<string, { label: string; text: string }> = {
  ma: { label: "Malaria weit verbreitet", text: "Malaria-Übertragung in allen oder den meisten Landesteilen. Malaria verläuft in der Schwangerschaft häufiger schwer, auch mit Prophylaxe." },
  mp: { label: "Malaria in Teilgebieten", text: "Malaria nur in einzelnen Landesteilen. Vor der Reise klären, ob das konkrete Reiseziel betroffen ist." },
  yf: { label: "Gelbfieber-Gebiet", text: "Gelbfieber-Risiko im Land. Die Impfung ist ein Lebendimpfstoff und wird in der Schwangerschaft nicht empfohlen; manche Länder verlangen sie zur Einreise." },
  zk: { label: "Zika (früher oder aktuell)", text: "Laut CDC aktuelle oder frühere Zika-Übertragung. Zika kann beim ungeborenen Kind schwere Fehlbildungen verursachen; konsequenter Mückenschutz, ärztliche Beratung vor der Reise." },
  z6: { label: "Zika: viele Fälle 2026", text: "2026 wurden hier viele Zika-Fälle gemeldet (Stand Ende November 2026). Reise in der Schwangerschaft möglichst verschieben." },
  al: { label: "Große Höhe", text: "Referenzort auf etwa 2.500 m oder höher. Die dünne Luft belastet den Kreislauf; in der Schwangerschaft nicht empfohlen." },
};

/** Infoseite: was in der Schwangerschaft beim Reisen gilt, plus Filteroptionen. */
export default function PregnancyPanel({ strict, onStrict, onClose, onOff }: Props) {
  return (
    <div className="overlay" onClick={onClose}>
      <section className="sheet prefs preg" onClick={(e) => e.stopPropagation()} aria-label="Reisen in der Schwangerschaft">
        <div className="sheet-head">
          <h2>🤰 Schwanger reisen</h2>
          <button className="ghost" onClick={onClose}>Fertig</button>
        </div>

        <p className="preg-disclaimer">
          Allgemeine Orientierung, keine medizinische Beratung. Jede Reise vorher mit Frauenärztin oder Frauenarzt und
          einer reisemedizinischen Beratung abstimmen, vor allem bei Fernreisen.
        </p>

        <h3>So filtert die Karte</h3>
        <ul className="preg-levels">
          <li><i className="sw none" /><span><b>Abgeraten</b> ausgegraut und nicht in den Top 10: Malaria weit verbreitet, viele Zika-Fälle 2026 oder große Höhe.</span></li>
          <li><i className="sw vorsicht" /><span><b>Vorsicht</b> mit ⚠ markiert: Malaria nur in Teilgebieten, Gelbfieber-Gebiet oder frühere Zika-Übertragung.</span></li>
          <li><i className="sw best" /><span><b>Unbedenklich</b>: keines dieser Risiken bekannt.</span></li>
        </ul>
        <label className="toggle-row">
          <input type="checkbox" checked={strict} onChange={(e) => onStrict(e.target.checked)} />
          <span>Auch Ziele mit „Vorsicht“ ausblenden</span>
        </label>

        <h3>Das gilt allgemein</h3>
        <dl className="preg-rules">
          <div><dt>Beste Reisezeit</dt><dd>Meist das mittlere Drittel (ca. 14. bis 28. Woche). Am Anfang sind Übelkeit und Fehlgeburtsrisiko höher, am Ende wird es beschwerlich.</dd></div>
          <div><dt>Fliegen</dt><dd>Die meisten Airlines befördern bis Ende der 36. Woche, viele verlangen ab der 28. Woche ein ärztliches Attest, bei Mehrlingen gelten frühere Grenzen. Regeln der eigenen Airline prüfen.</dd></div>
          <div><dt>Thrombose</dt><dd>Auf Langstrecken Gangplatz, viel trinken, regelmäßig bewegen, Kompressionsstrümpfe nach Rücksprache.</dd></div>
          <div><dt>Impfungen</dt><dd>Totimpfstoffe sind meist möglich. Lebendimpfstoffe wie Gelbfieber, Masern, Mumps, Röteln werden nicht empfohlen.</dd></div>
          <div><dt>Malaria</dt><dd>Reisen in Malariagebiete möglichst verschieben: Verläufe sind schwerer, und viele Prophylaxe-Medikamente sind in der Schwangerschaft nicht geeignet.</dd></div>
          <div><dt>Zika, Dengue, Chikungunya</dt><dd>Konsequenter Mückenschutz (geeignete Repellents sind erlaubt), lange Kleidung, Unterkunft mit Klimaanlage oder Netz.</dd></div>
          <div><dt>Höhe</dt><dd>Aufenthalte über etwa 2.000 bis 2.500 m meiden.</dd></div>
          <div><dt>Essen und Trinken</dt><dd>Kein Leitungswasser, kein rohes Fleisch, roher Fisch oder Rohmilchkäse (Listerien, Toxoplasmose).</dd></div>
          <div><dt>Absicherung</dt><dd>Auslandskrankenversicherung muss Schwangerschaft und Geburt abdecken. Mutterpass mitnehmen, gute medizinische Versorgung am Ziel einplanen.</dd></div>
          <div><dt>Aktivitäten</dt><dd>Kein Tauchen mit Gerät, keine Sportarten mit Sturz- oder Stoßrisiko (z. B. Kitesurfen, Reiten).</dd></div>
        </dl>

        <h3>Quellen</h3>
        <ul className="preg-sources">
          <li><a href="https://www.cdc.gov/zika/geo/index.html" target="_blank" rel="noreferrer">CDC: Länder mit Zika-Risiko</a></li>
          <li><a href="https://www.canada.ca/en/public-health/services/catmat/appendix-1-malaria-risk-recommended-chemoprophylaxis-geographic-area.html" target="_blank" rel="noreferrer">Public Health Agency of Canada: Malaria je Land</a></li>
          <li><a href="https://fitfortravel.scot.nhs.uk/advice/disease-prevention-advice/yellow-fever/yellow-fever-risk-areas" target="_blank" rel="noreferrer">NHS fitfortravel: Gelbfieber-Gebiete</a></li>
          <li><a href="https://travelhealthpro.org.uk/diseases/zika-virus" target="_blank" rel="noreferrer">TravelHealthPro: Zika-Fälle 2026</a></li>
          <li><a href="https://www.auswaertiges-amt.de/de/reiseundsicherheit/reise-gesundheit/gesundheit-fachinformationen" target="_blank" rel="noreferrer">Auswärtiges Amt: Reisemedizin</a></li>
        </ul>
        <p className="hint">Stand der Einstufung: Dezember 2026. Die Einstufung gilt landesweit; einzelne Urlaubsorte können risikofrei sein.</p>

        <button className="preg-off" onClick={onOff}>Schwangerschafts-Filter ausschalten</button>
      </section>
    </div>
  );
}
