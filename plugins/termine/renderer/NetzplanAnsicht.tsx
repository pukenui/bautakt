import type { AnsichtProps } from '@bautakt/ui';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { VorgangMitEbene } from '../gemeinsam/typen.js';
import { useBefehl, usePlan } from './daten.js';
import { BeziehungDialog, PlanDialog, VorgangDialog } from './Dialoge.js';
import { ExportDialog } from './ExportDialog.js';
import { KeinPlan, Kennzahlen, PlanLeiste } from './gemeinsam.js';
import { StaendeDialog } from './StaendeDialog.js';
import { GewerkeDialog } from './GewerkeDialog.js';
import {
  GewerkBaender,
  GewerkLegende,
  NetzKantenLinie,
  NetzKnotenInhalt,
  NetzPfeilMarker,
  knotenKlasse,
  netzAnordnen,
  netzKanten,
} from './netzgrafik.js';
import { KNOTEN, ZEILEN } from './netzlayout.js';
import { setzen, useZustand } from './zustand.js';

type DialogZustand =
  | { art: 'vorgang' | 'beziehung'; id: string }
  | { art: 'plan' | 'staende' | 'export' | 'gewerke' }
  | null;
type Punkt = { x: number; y: number };

/**
 * Netzplan im Übungsformat (E-20): Knoten „Nr. Name / FAZ | D | FEZ / SAZ | GP | FP | SEZ“,
 * Beziehung am Pfeil, kritischer Weg rot und dick, Auto-Layout, Knoten verschiebbar.
 */
export function NetzplanAnsicht({ api, status, datenstand }: AnsichtProps) {
  const z = useZustand();
  const { plaene, daten, ladefehler } = usePlan(api, datenstand);
  const { befehl, fehler, setFehler } = useBefehl(api);
  const [dialog, setDialog] = useState<DialogZustand>(null);
  const [gewaehlteBez, setGewaehlteBez] = useState<string | null>(null);
  const [verschoben, setVerschoben] = useState<Record<string, Punkt>>({});
  const [verbinden, setVerbinden] = useState<{ von: string; a: Punkt; b: Punkt } | null>(null);
  const zieh = useRef<{ id: string; start: Punkt; ursprung: Punkt; bewegt: boolean } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const nurLesen = status.schreibgeschuetzt;
  const zoom = z.netzZoom;

  const knoten: VorgangMitEbene[] = useMemo(
    () => daten?.vorgaenge.filter((v) => v.typ !== 'sammel') ?? [],
    [daten],
  );
  const termine = daten?.berechnung.ok ? daten.berechnung.termine : {};
  const anordnung = useMemo(() => (daten ? netzAnordnen(daten) : null), [daten]);
  const lage = anordnung?.lage;
  const inZeilen = anordnung?.anordnung === 'gewerk';
  const pos = (id: string): Punkt => verschoben[id] ?? lage?.get(id) ?? { x: 0, y: 0 };
  const kritischeBez = new Set(daten?.berechnung.ok ? daten.berechnung.kritischeBeziehungen : []);

  if (ladefehler) return <p className="fehler">{ladefehler}</p>;
  if (plaene === null) return <p className="leise">Lädt …</p>;
  if (plaene.length === 0) return <KeinPlan nurLesen={nurLesen} befehl={befehl} />;
  if (!daten || !anordnung) return <p className="leise">Lädt …</p>;

  const svgPunkt = (e: PointerEvent): Punkt => {
    const r = svgRef.current?.getBoundingClientRect();
    return { x: (e.clientX - (r?.left ?? 0)) / zoom, y: (e.clientY - (r?.top ?? 0)) / zoom };
  };
  const knotenBei = (p: Punkt) =>
    knoten.find((v) => {
      const q = pos(v.id);
      return p.x >= q.x && p.x <= q.x + KNOTEN.breite && p.y >= q.y && p.y <= q.y + KNOTEN.hoehe;
    });

  const breite = Math.max(800, ...knoten.map((v) => pos(v.id).x + KNOTEN.breite + KNOTEN.rand));
  const hoehe = Math.max(
    500,
    ...knoten.map((v) => pos(v.id).y + KNOTEN.hoehe + KNOTEN.rand),
    ...anordnung.baender.map((b) => b.y + b.hoehe + KNOTEN.rand),
  );
  const minX = inZeilen ? KNOTEN.rand + ZEILEN.kopf - 20 : 0;

  const kanten = netzKanten(daten.beziehungen, pos);

  return (
    <div className="tp-ansicht">
      <div className="tp-werkzeuge" role="toolbar" aria-label="Netzplan">
        <PlanLeiste
          plaene={plaene}
          planId={daten.plan.id}
          nurLesen={nurLesen}
          befehl={befehl}
          onEinstellungen={() => setDialog({ art: 'plan' })}
          onStaende={() => setDialog({ art: 'staende' })}
          onExport={() => setDialog({ art: 'export' })}
        />
        <div className="tp-gruppe">
          <button
            onClick={() => setzen({ netzZoom: Math.max(0.4, Math.round((zoom - 0.1) * 10) / 10) })}
            aria-label="Verkleinern"
          >
            −
          </button>
          <span className="tp-zoom">{Math.round(zoom * 100)} %</span>
          <button
            onClick={() => setzen({ netzZoom: Math.min(2, Math.round((zoom + 0.1) * 10) / 10) })}
            aria-label="Vergrößern"
          >
            +
          </button>
        </div>
        <div className="tp-gruppe">
          <label title="Anordnung des Netzplans (gilt auch für den Export)">
            Anordnung{' '}
            <select
              value={daten.plan.netz_anordnung}
              disabled={nurLesen}
              onChange={(e) => {
                setVerschoben({});
                void befehl('plan.aendern', { id: daten.plan.id, netz_anordnung: e.target.value });
              }}
            >
              <option value="frei">frei</option>
              <option value="gewerk">Zeilen nach Gewerk</option>
            </select>
          </label>
          <button
            onClick={() => setDialog({ art: 'gewerke' })}
            title="Gewerke des Projekts: Name, Kurzzeichen, Farbe, Reihenfolge"
          >
            Gewerke …
          </button>
        </div>
        {!nurLesen && (
          <div className="tp-gruppe">
            <button
              onClick={() => {
                setVerschoben({});
                void befehl('netz.zuruecksetzen', {
                  planId: daten.plan.id,
                  anordnung: anordnung.anordnung,
                });
              }}
              title="Alle manuell verschobenen Knoten wieder automatisch anordnen"
            >
              Automatisch anordnen
            </button>
            <button
              disabled={!gewaehlteBez}
              onClick={async () => {
                if (gewaehlteBez && (await befehl('beziehung.loeschen', { id: gewaehlteBez })))
                  setGewaehlteBez(null);
              }}
              title="Gewählte Beziehung löschen (Entf)"
            >
              Beziehung löschen
            </button>
          </div>
        )}
        <span className="leise">
          Knoten ziehen = verschieben{inZeilen ? ' (waagerecht)' : ''} · am Punkt rechts ziehen =
          verbinden · Doppelklick = Eigenschaften
        </span>
      </div>

      <Kennzahlen daten={daten} />
      {fehler && !dialog && (
        <div className="tp-meldung fehler" role="alert">
          {fehler}
          <button
            className="schliessen"
            onClick={() => setFehler(null)}
            aria-label="Meldung schließen"
          >
            ×
          </button>
        </div>
      )}

      {knoten.length === 0 ? (
        <div className="tp-leer">
          <p>
            Noch keine Vorgänge. Legen Sie sie im Reiter „Terminplan“ an; der Netzplan entsteht
            automatisch.
          </p>
        </div>
      ) : (
        <div
          className="tp-netz"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Delete' && gewaehlteBez && !nurLesen) {
              e.preventDefault();
              void befehl('beziehung.loeschen', { id: gewaehlteBez }).then(
                (ok) => ok && setGewaehlteBez(null),
              );
            }
          }}
        >
          <svg
            ref={svgRef}
            width={breite * zoom}
            height={hoehe * zoom}
            role="img"
            aria-label="Netzplan"
            onPointerDown={() => setGewaehlteBez(null)}
            onPointerMove={(e) => {
              const p = svgPunkt(e);
              if (verbinden) return setVerbinden({ ...verbinden, b: p });
              const d = zieh.current;
              if (!d) return;
              const dx = p.x - d.start.x;
              const dy = p.y - d.start.y;
              if (!d.bewegt && Math.hypot(dx, dy) < 3) return;
              d.bewegt = true;
              setVerschoben((v) => ({
                ...v,
                // In Gewerk-Zeilen bestimmt das Gewerk die Zeile: nur waagerecht (E-106)
                [d.id]: inZeilen
                  ? { x: Math.max(minX, d.ursprung.x + dx), y: d.ursprung.y }
                  : { x: Math.max(0, d.ursprung.x + dx), y: Math.max(0, d.ursprung.y + dy) },
              }));
            }}
            onPointerUp={(e) => {
              if (verbinden) {
                const ziel = knotenBei(svgPunkt(e));
                setVerbinden(null);
                if (ziel && ziel.id !== verbinden.von)
                  void befehl('beziehung.anlegen', { von: verbinden.von, nach: ziel.id });
                return;
              }
              const d = zieh.current;
              zieh.current = null;
              if (d?.bewegt) {
                const p = verschoben[d.id];
                if (p) {
                  void befehl('netz.position', {
                    positionen: [{ id: d.id, x: p.x, y: p.y }],
                    anordnung: anordnung.anordnung,
                  }).then(() =>
                    setVerschoben((v) => {
                      const { [d.id]: _weg, ...rest } = v;
                      return rest;
                    }),
                  );
                }
              }
            }}
          >
            <NetzPfeilMarker />
            <g transform={`scale(${zoom})`}>
              {inZeilen && <GewerkBaender baender={anordnung.baender} breite={breite} />}
              {kanten.map((k) => {
                const krit = kritischeBez.has(k.b.id);
                return (
                  <g
                    key={k.b.id}
                    className={`np-kante${krit ? ' kritisch' : ''}${gewaehlteBez === k.b.id ? ' gewaehlt' : ''}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setGewaehlteBez(k.b.id);
                    }}
                    onDoubleClick={() => setDialog({ art: 'beziehung', id: k.b.nach_id })}
                  >
                    <path d={k.d} className="np-trefferflaeche" />
                    <NetzKantenLinie k={k} kritisch={krit} />
                  </g>
                );
              })}

              {knoten.map((v) => {
                const p = pos(v.id);
                const t = termine[v.id];
                const w = KNOTEN.breite;
                return (
                  <g
                    key={v.id}
                    transform={`translate(${p.x},${p.y})`}
                    className={`${knotenKlasse(v, t)}${z.auswahl === v.id ? ' gewaehlt' : ''}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setzen({ auswahl: v.id });
                      if (nurLesen) return;
                      svgRef.current?.setPointerCapture(e.pointerId);
                      zieh.current = {
                        id: v.id,
                        start: svgPunkt(e),
                        ursprung: pos(v.id),
                        bewegt: false,
                      };
                    }}
                    onDoubleClick={() => setDialog({ art: 'vorgang', id: v.id })}
                  >
                    <title>
                      {`${v.nr} ${v.name}${
                        v.gewerk
                          ? `
Gewerk: ${v.gewerk}`
                          : ''
                      }${v.rolle ? `\nRolle: ${v.rolle}` : ''}${v.info_braucht ? `\nbraucht: ${v.info_braucht}` : ''}${v.info_liefert ? `\nliefert: ${v.info_liefert}` : ''}${v.quelle_annahme ? `\nQuelle/Annahme: ${v.quelle_annahme}` : ''}`}
                    </title>
                    <NetzKnotenInhalt
                      v={v}
                      t={t}
                      rollen={daten.plan.art === 'rollen'}
                      gewerk={anordnung.gewerkVon(v)}
                    />
                    {!nurLesen && (
                      <circle
                        cx={w}
                        cy={KNOTEN.hoehe / 2}
                        r={6}
                        className="tp-griff"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          svgRef.current?.setPointerCapture(e.pointerId);
                          const a = { x: p.x + w, y: p.y + KNOTEN.hoehe / 2 };
                          setVerbinden({ von: v.id, a, b: a });
                        }}
                      >
                        <title>Ziehen, um eine Beziehung (EA) anzulegen</title>
                      </circle>
                    )}
                  </g>
                );
              })}
              {verbinden && (
                <line
                  x1={verbinden.a.x}
                  y1={verbinden.a.y}
                  x2={verbinden.b.x}
                  y2={verbinden.b.y}
                  className="tp-ziehlinie"
                />
              )}
            </g>
          </svg>
        </div>
      )}

      <div className="tp-legende">
        <span className="np-legende-knoten">
          <span>Nr. Vorgang</span>
          <span>FAZ | D | FEZ</span>
          <span>SAZ | GP | FP | SEZ</span>
        </span>
        <span className="leise">
          Zeiten in AT, Zeitpunkte ab 0 (DIN 69900). Rot = kritischer Weg.
        </span>
        <GewerkLegende gewerke={anordnung.gewerke} />
      </div>

      {dialog?.art === 'vorgang' && (
        <VorgangDialog
          daten={daten}
          vorgangId={dialog.id}
          nurLesen={nurLesen}
          befehl={befehl}
          fehler={fehler}
          onBeziehungen={() => setDialog({ art: 'beziehung', id: dialog.id })}
          onSchliessen={() => {
            setDialog(null);
            setFehler(null);
          }}
        />
      )}
      {dialog?.art === 'beziehung' && (
        <BeziehungDialog
          daten={daten}
          vorgangId={dialog.id}
          nurLesen={nurLesen}
          befehl={befehl}
          fehler={fehler}
          onSchliessen={() => {
            setDialog(null);
            setFehler(null);
          }}
        />
      )}
      {dialog?.art === 'plan' && (
        <PlanDialog
          daten={daten}
          nurLesen={nurLesen}
          befehl={befehl}
          fehler={fehler}
          onSchliessen={() => {
            setDialog(null);
            setFehler(null);
          }}
        />
      )}
      {dialog?.art === 'gewerke' && (
        <GewerkeDialog
          daten={daten}
          nurLesen={nurLesen}
          befehl={befehl}
          fehler={fehler}
          onSchliessen={() => {
            setDialog(null);
            setFehler(null);
          }}
        />
      )}
      {dialog?.art === 'staende' && (
        <StaendeDialog
          api={api}
          datenstand={datenstand}
          nurLesen={nurLesen}
          onSchliessen={() => setDialog(null)}
        />
      )}
      {dialog?.art === 'export' && (
        <ExportDialog
          api={api}
          daten={daten}
          projektname={status.projektname}
          zugeklappt={z.zugeklappt[daten.plan.id] ?? []}
          darstellung="netzplan"
          onSchliessen={() => setDialog(null)}
        />
      )}
    </div>
  );
}
