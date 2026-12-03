import { WERKZEUGE as ASSISTENT_WERKZEUGE } from '@bautakt/plugin-claude/agent';

/*
 * Werkzeuge der Claude-Anbindung über MCP (E-109–E-112). Die Liste gilt für den MCP-Server
 * (stdio, eigener Prozess) und für die Brücke im Main-Prozess, die sie ausführt.
 */

export interface McpWerkzeug {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const objekt = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

/** Bereiche, deren Befehle Claude ausführen darf (wie beim Assistenten). */
export const BEREICHE = ['termine', 'kosten', 'bim'] as const;

/** Ansichten, die Claude zeigen darf: Kurzname → ID der Ansicht. */
export const ANSICHTEN: Record<string, string> = {
  terminplan: 'termine.plan',
  netzplan: 'termine.netz',
  terminliste: 'termine.liste',
  meilensteinplan: 'termine.meilensteine',
  liniendiagramm: 'termine.linien',
  mta: 'termine.mta',
  plaene: 'termine.plaene',
  kosten: 'kosten.tabelle',
  modell: 'bim.modell',
  bibliothek: 'bibliothek.aufwandswerte',
  statistik: 'statistik.auswertung',
};

/** Exporte (E-112): Art → Ansicht bzw. Datei-Export und erlaubte Formate. */
export const EXPORTE: Record<
  string,
  {
    ansicht: string;
    formate: readonly ('pdf' | 'png' | 'xlsx' | 'xml')[];
    plan: boolean;
    titel: string;
  }
> = {
  balkenplan: {
    ansicht: 'termine.balkenplan',
    formate: ['pdf', 'png'],
    plan: true,
    titel: 'Balkenplan',
  },
  netzplan: { ansicht: 'termine.netzplan', formate: ['pdf', 'png'], plan: true, titel: 'Netzplan' },
  terminliste: {
    ansicht: 'termine.terminliste',
    formate: ['pdf', 'png'],
    plan: true,
    titel: 'Terminliste',
  },
  meilensteinplan: {
    ansicht: 'termine.meilensteinplan',
    formate: ['pdf', 'png'],
    plan: true,
    titel: 'Meilensteinplan',
  },
  mta: {
    ansicht: 'termine.mta',
    formate: ['pdf', 'png'],
    plan: true,
    titel: 'Meilenstein-Trendanalyse',
  },
  vorgangsliste: {
    ansicht: 'termine.vorgangsliste',
    formate: ['xlsx'],
    plan: true,
    titel: 'Vorgangsliste',
  },
  msproject: { ansicht: 'termine.msproject', formate: ['xml'], plan: true, titel: 'MS Project' },
  kostentabelle: {
    ansicht: 'kosten.kostentabelle',
    formate: ['pdf', 'png'],
    plan: false,
    titel: 'Kostenplanung',
  },
  kosten_sollist: {
    ansicht: 'kosten.sollist',
    formate: ['pdf', 'png'],
    plan: false,
    titel: 'Kosten Soll-Ist',
  },
  kosten_excel: { ansicht: 'kosten.excel', formate: ['xlsx'], plan: false, titel: 'Kosten' },
};

interface AssistentWerkzeug {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

/** Lesende Werkzeuge wie im Assistenten (E-97); Vorschlagen entfällt – Änderungen laufen direkt. */
const LESEN: McpWerkzeug[] = (ASSISTENT_WERKZEUGE as unknown as AssistentWerkzeug[])
  .filter((w) => w.name !== 'aenderung_vorschlagen')
  .map((w) => ({
    name: w.name,
    description:
      w.name === 'befehle_beschreiben'
        ? 'Liste der Befehle eines Bereichs mit Titel und JSON-Schema der Daten – vor befehl_ausfuehren aufrufen.'
        : w.description,
    inputSchema: w.input_schema,
  }));

export const WERKZEUGE: McpWerkzeug[] = [
  ...LESEN,
  {
    name: 'befehl_ausfuehren',
    description:
      'Einen Befehl in Bautakt sofort ausführen (wie eine Eingabe in der Oberfläche; mit Rückgängig und Eintrag im Änderungsprotokoll). Schema vorher mit befehle_beschreiben holen, IDs aus den gelesenen Daten verwenden. Freitextfelder werden als „[KI-Entwurf]“ gekennzeichnet. Liefert die IDs neu angelegter Zeilen.',
    inputSchema: objekt(
      {
        plugin: { type: 'string', enum: [...BEREICHE] },
        befehl: { type: 'string', description: 'Name des Befehls, z. B. vorgang.aendern' },
        daten: { type: 'object', description: 'Daten nach dem Schema des Befehls' },
      },
      ['plugin', 'befehl', 'daten'],
    ),
  },
  {
    name: 'rueckgaengig',
    description: 'Den letzten Schritt im geöffneten Projekt rückgängig machen (wie Strg+Z).',
    inputSchema: objekt({}),
  },
  {
    name: 'bildschirmfoto',
    description:
      'Bild des Bautakt-Fensters, wie der Nutzer es gerade sieht (Balkenplan, Netzplan, 3D-Modell …).',
    inputSchema: objekt({}),
  },
  {
    name: 'ansicht_zeigen',
    description:
      'Dem Nutzer etwas in Bautakt zeigen: Reiter wechseln, Plan und Vorgang auswählen, Bauteile im Modell auswählen und heranzoomen.',
    inputSchema: objekt({
      ansicht: { type: 'string', enum: Object.keys(ANSICHTEN) },
      plan_id: { type: 'string', description: 'Terminplan auswählen' },
      vorgang_id: { type: 'string', description: 'Vorgang im Plan markieren' },
      bauteile: {
        type: 'array',
        description:
          'Bauteile im Modell (Modell-ID und GlobalId aus modell_lesen bzw. den Vorgängen)',
        items: objekt({ modell_id: { type: 'string' }, globalid: { type: 'string' } }, [
          'modell_id',
          'globalid',
        ]),
      },
    }),
  },
  {
    name: 'exportieren',
    description:
      'Export als Datei in einen Ordner (vorhandene Dateien werden nicht überschrieben). Pläne brauchen plan_id. Liefert den Dateipfad.',
    inputSchema: objekt(
      {
        art: { type: 'string', enum: Object.keys(EXPORTE) },
        format: {
          type: 'string',
          enum: ['pdf', 'png', 'xlsx', 'xml'],
          description: 'Standard: pdf bzw. das einzige Format der Art',
        },
        ordner: { type: 'string', description: 'Vollständiger Pfad eines vorhandenen Ordners' },
        plan_id: { type: 'string' },
      },
      ['art', 'ordner'],
    ),
  },
  {
    name: 'ifc_einlesen',
    description:
      'IFC-Datei (IFC2x3/IFC4) in das Projekt einlesen. Ohne modell_id als neues Modell; mit modell_id wird dieses Modell neu eingelesen (Abgleich über GlobalId) – der Änderungsbericht kommt zurück.',
    inputSchema: objekt(
      {
        pfad: { type: 'string', description: 'Vollständiger Pfad der .ifc-Datei' },
        modell_id: { type: 'string', description: 'Vorhandenes Modell ersetzen' },
      },
      ['pfad'],
    ),
  },
];

/** Hinweise für Claude beim Verbinden (MCP „instructions“). */
export const ANLEITUNG = `Bautakt ist eine Windows-App für Termin- und Kostenplanung von Bauprojekten (Netzplan nach DIN 69900, Balkenpläne, Kosten nach DIN 276/277, Soll-Ist, IFC-Modelle mit 4D/5D). Die Werkzeuge arbeiten mit dem Projekt, das gerade in Bautakt geöffnet ist.
- Zuerst projekt_ueberblick aufrufen. Rate keine Werte, lies sie.
- Änderungen mit befehl_ausfuehren wirken sofort (Rückgängig mit rueckgaengig). Vorher befehle_beschreiben für das Schema.
- Fachbegriffe nach Norm (FAZ, FEZ, SAZ, SEZ, GP, FP, EA/AA/EE/AE, AT/KT, KG, BGF, NUF …), deutsches Zahlen- und Datumsformat.
- Freitextfelder (Quelle/Annahme, Anmerkung, Begründung …) nur auf ausdrücklichen Wunsch füllen; sie werden als „[KI-Entwurf]“ gekennzeichnet. Keine Normtexte, keine erfundenen Kennwerte oder BKI-Daten.
- Mit ansicht_zeigen und bildschirmfoto kannst du dem Nutzer zeigen, worüber du sprichst.`;
