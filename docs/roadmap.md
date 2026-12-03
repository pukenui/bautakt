# Bautakt – Roadmap

Stand: 24.11.2026. Immer nur am aktuellen Meilenstein arbeiten. Jeder Meilenstein endet mit grünen Tests und einer lauffähigen App.

## Phase K – Kern bis zur Planspiel-Abgabe (20.12.2026)

Ziel: Ab ca. **13.12.** sollen damit F.1 (Rollen-Netzplan) und F.2 (Projektterminplan) erstellbar sein; die Woche danach ist Puffer und Nutzung.

### M0 – Gerüst (bis ca. 28.11.) ✔
- [x] Repo, pnpm-Workspaces, electron-vite, TypeScript strict, ESLint/Prettier, Vitest
- [x] Electron-Sicherheit (contextIsolation, sandbox, typisierte IPC-Liste)
- [x] Kern: Projektdatei `.bautakt` (SQLite, Migrationen je Plugin, `meta`)
- [x] Kern: Befehle + Undo/Redo + Änderungsprotokoll
- [x] Kern: Plugin-Lader + Plugin-API (E-35) mit leerem Plugin `termine`
- [x] Neu/Öffnen/Speichern, Autosave 2 min, Backup bak1–5, Lock → schreibgeschützt (E-41)

### M1 – Rechenkern Termine (bis ca. 03.12.) ✔
- [x] `rechnen-kalender`: Arbeitstage, NRW-Feiertage, Ruhezeiten, AT↔Datum, KT-Umrechnung
- [x] `rechnen-termine`: Vorwärts/Rückwärts, EA/AA/EE/AE, negative Abstände, GP/FP, kritischer Pfad, Soll-Ende, Bedingungen, Zykluserkennung
- [x] Parser Vorgänger-Spalte (Kurz- und Langform)
- [x] Referenztests R-01 bis R-08 grün

### M2 – Oberfläche Termine (bis ca. 10.12.) ✔
- [x] Hauptansicht: Tabelle links, vernetzter Balkenplan rechts (E-18, E-21)
- [x] Vorgangseigenschaften inkl. Pflichtfeld Quelle/Annahme, Anmerkung, Rolle, braucht/liefert, Risiko (E-13)
- [x] Sammelvorgänge (Zuklappen = Rahmenterminplan), mehrere Pläne je Projekt (E-14)
- [x] Beziehungs-Dialog (Langform), Verbinden per Maus
- [x] Netzplan-Reiter im Übungsformat, Auto-Layout + Verschieben (E-20)
- [x] Soll-Ende, Umschalter Rückwärtsrechnung, negative Puffer rot, Schnittstellen-Meilensteine (E-19)
- [x] Kalender-/Ruhezeiten-Dialog

### M3 – Export, Stände, Hilfe (bis ca. 13.12.) ✔
- [x] Druckansicht mit Plankopf, Legende, Risiko-Hinweisen → PDF A3 quer, PNG
- [x] Benannte Soll-Stände speichern/laden (E-22, E-32 Datenmodell)
- [x] Hilfe-Seitenleiste (F1) Grundversion mit Abläufen und Tastenkürzeln für Termine (E-29)
- [x] Windows-Installer + erstes GitHub Release `v0.1.0`

## Phase V – Version 1 (ab 21.12.2026)

- [x] **M4** Ist-Erfassung, Stichtag/Prognose, Soll-Ist-Balken, Abweichungsursachen (E-32)
- [x] **M5** Terminliste und Meilensteinplan (E-30)
- [x] **M6** Bibliothek-Plugin (global, eingefrorene Kopien) + Aufwandswert-Rechner mit Formelzeile (E-23, E-24) · Test R-09
- [x] **M7** Kosten-Plugin: DIN-276-Baum, DIN-277-Flächen, KKW, Index, Regionalfaktor, MwSt./Vorsteuer (E-15, E-16) · Tests R-10, R-11
- [x] **M8** Kosten Soll-Ist: Stufen, Aufträge, Rechnungen (E-33)
- [x] **M9** Excel-Export (Vorgangsliste, Kostentabelle im Dynexite-Aufbau) (E-25)
- [x] **M10** Ortsstruktur, Liniendiagramm, Taktplanung „über Takte vervielfältigen“ (E-30, E-31)
- [x] **M11** Meilenstein-Trendanalyse (E-30)
- [x] **M12** Statistik-Plugin: Erfahrungsdatenbank, Auswertung ab n ≥ 3, Vorschläge, Schalter „zählt in Statistik“ (E-34)
- [x] **M13** MS-Project-XML Im-/Export (E-25)
- [x] **M14** Hilfe komplett: Glossar mit Hover, leere Ansichten, Erststart-Tour (E-29)

## Phase B – BIM

- [x] **B1** IFC-Viewer (IFC2x3/IFC4), Bauteilliste, Testmodelle aus BIMCraft und FreeCAD (E-37, E-40)
- [x] **B2** 5D: Mengen (Qto/Geometrie, Herkunft sichtbar), Regeltabelle IFC → KG, Übergabe an Kosten
- [x] **B3** DIN-277-Flächen aus IfcSpace, Reimport über GlobalId mit Änderungsbericht
- [x] **B4** 4D: Vorgänge ↔ Bauteile, Bauablauf-Simulation, Ort ↔ Geschoss/Zone
- [ ] **B5** Optionale Kopplungs-Plugins BIMCraft-CLI / FreeCAD; GAEB; IFC4.3

## Zusätze

- [x] **Claude-Plugin:** Assistent mit Lesezugriff auf das Projekt und bestätigten Änderungsvorschlägen (E-97–E-100)
- [x] **Gewerke im Netzplan:** Gewerkeliste je Projekt, Netzplan in Zeilen nach Gewerk, Gewerkfarben und Legende (E-105–E-108) · Test R-13
- [x] **Claude-Anbindung (MCP):** Claude Desktop / Claude Code arbeitet wie bei FreeCAD direkt mit der laufenden App (E-109–E-112)

## Später / offen

- Fremde Plugins mit Rechteabfrage (E-36), Auto-Update, Code-Signatur
- Destatis-Index automatisch abrufen (E-16)
- Soll-Ist-Vergleich zwischen beliebigen Ständen (Terminen) als eigene Ansicht
- Mac/Linux/Web, Mehrbenutzerbetrieb
- Farb-/Schriftvorlagen für Pläne

## Verlauf

- 24.11.2026 – Planung abgeschlossen (Lastenheft, Architektur, Roadmap, Referenzbeispiele).
- 24.11.2026 – **M0 fertig.** Monorepo (pnpm, electron-vite, TS strict, ESLint/Prettier, Vitest), Kern (Projektdatei mit Migrationen, Befehle/Undo/Redo/Änderungsprotokoll, Ereignisse, Plugin-Lader, Lock/Backup/Autosave/JSON-Export), sichere Electron-Shell, Plugin „termine“ als Gerüst (Pläne anlegen/umbenennen/löschen). 35 Tests grün, Rauchtest der App und des gepackten Installers erfolgreich. Electron vorerst 42 (siehe Architektur 9).
- 24.11.2026 – **M1 fertig.** Reine Bibliotheken `rechnen-kalender` (Arbeitstage, NRW-Feiertage, Ruhezeiten, AT↔Datum, KT-Abstände, ISO-KW) und `rechnen-termine` (Vorwärts-/Rückwärtsrechnung EA/AA/EE/AE mit AT/KT, GP/FP, kritischer Weg inkl. kritischer Pfeile, Soll-Ende, Bedingungen, Sammelvorgänge, Zykluserkennung, Parser Kurz-/Langform). Referenztests R-01 bis R-08 grün, dazu 300 Zufallsnetze als Eigenschaftstests; insgesamt 396 Tests. Präzisierungen in Architektur 10.
- 24.11.2026 – **M2 fertig.** Plugin „termine“ mit Datenmodell (Vorgänge, Beziehungen, Kalender, Ruhezeiten; Migration 2 inkl. Übernahme von M0-Dateien) und allen Änderungen als undo-fähige Befehle. Oberfläche: Terminplan (virtualisierte Tabelle mit Tastatureingabe + vernetzter Balkenplan Tag/KW/Monat/Quartal mit Puffern, Meilensteinen, Schnittstellen, Soll-Ende-/Heute-Linie, Ruhezeiten, Risiko-Legende, Verbinden per Maus), Netzplan im Übungsformat (Auto-Layout, Verschieben, Verbinden), Dialoge für Vorgang, Vorgänger (Langform) und Plan/Kalender/Ruhezeiten, Rahmenterminplan durch Zuklappen, mehrere Pläne. 410 Tests grün; Bedienung in der gebauten App per Tastatur und Maus geprüft. Präzisierungen in Architektur 11.
- 26.11.2026 – **M3 fertig.** Soll-Stände (Kern-Befehle stand.speichern/laden/umbenennen/loeschen, Plugin-Kopien inkl. eingefrorener Termine, automatische Sicherung vor jedem Rücksprung), Export PDF A3 quer (mehrseitig, Plankopf/Legende/Risiken auf jeder Seite) und PNG (1–3-fache Auflösung) für Balken- und Netzplan, Hilfe-Seitenleiste mit Markdown und allgemeiner Hilfe, Installer „Bautakt-Setup-0.1.0.exe“ gebaut. 414 Tests grün. GitHub-Release v0.1.0 (privat) veröffentlicht.
- 26.11.2026 – **M4 fertig** (vorgezogen). Ist-Erfassung je Stichtag mit Verlauf (t_ist), Prognose nach E-43/E-44 im Rechenkern (Referenztest R-12), Soll-Ist-Vergleich gegen wählbaren Stand (E-46) mit Soll-Balken, Fortschritt, Stichtag-Linie, Spalten „%“ und „Abw.“, Status im Netzplan; auch im PDF/PNG-Export. Neue Entscheidungen E-43–E-46. 423 Tests grün.
- 26.11.2026 – **M5 fertig.** Terminliste (Filter Gewerk/Verantwortlich/Zeitraum, Gruppierung nach Gewerk, Soll-Ist-Spalten) und Meilensteinplan (Zeitleiste mit Soll-Rauten, Stichtag-/Soll-Ende-/Heute-Linie, Tabelle mit Bedingung und Schnittstelle), beide direkt bearbeitbar und als PDF/PNG exportierbar. Neue Entscheidungen E-47–E-50. 433 Tests grün; Bedienung und Export in der gebauten App geprüft.
- 26.11.2026 – **M6 fertig.** Kern kann globale Plugin-Dateien im App-Datenordner (Aktionen ohne Undo, eigene Migrationen, Dienste für Projekte). Plugin „Bibliothek“ mit versionierten Aufwandswerten (Quelle Pflicht, Löschen = ausblenden, Versionsverlauf), auch ohne Projekt erreichbar. Rechenbibliothek `rechnen-aufwand` (Referenztest R-09) und Aufwandswert-Rechner im Terminplan: Bibliothekswert oder eigener Wert, Kolonne, addierte Zu-/Abschläge, Formelzeile, eingefrorene Kopie im Projekt, Hinweis bei neuerer Version und bei abweichender Dauer. Neue Entscheidungen E-51–E-54. 454 Tests grün; Bedienung in der gebauten App geprüft.
- 26.11.2026 – **M7 fertig.** Rechenbibliothek `rechnen-kosten` (DIN-276-Katalog bis 3. Ebene, DIN-277-Flächen, Index je Zeile mit Begründungspflicht, Regionalfaktor, Rundung auf Cent, Summen im KG-Baum, MwSt.; Referenztests R-10, R-11). Bibliothek um versionierte Kostenkennwerte erweitert. Kosten-Plugin mit Einstellungen, Flächen, Kostenzeilen (eine je KG, Menge an Fläche koppelbar, eingefrorene Kennwertkopie, Hinweis bei neuerer Version), Ständen und Export PDF/PNG. Neue Entscheidungen E-55–E-59. 472 Tests grün; Bedienung und Export in der gebauten App geprüft (auch Migration einer vorhandenen Projektdatei).
- 26.11.2026 – **M8 fertig.** Kosten Soll-Ist: Kostenrahmen/-schätzung/-berechnung aus der Planung festschreiben und von Hand korrigieren, Kostenanschlag = Σ Aufträge, Kostenfeststellung = Σ Rechnungen, Prognose und Abweichung gegen wählbare Bezugsstufe, Ursachen je KG. Aufträge und Rechnungen mit Zuordnung, abgerechnet/offen und Anhang als Dateiverweis (sicheres Öffnen nur eingetragener Dokumente). Export Soll-Ist als PDF/PNG. Neue Entscheidungen E-60–E-63. 483 Tests grün; Bedienung und Export in der gebauten App geprüft.
- 26.11.2026 – **M9 fertig.** Excel-Export über exceljs: Vorgangsliste aller Vorgänge mit Gliederung, Zeitpunkten, Puffern (GP als Formel), Terminen und Eigenschaften; Kosten-Arbeitsmappe mit Kostentabelle im vereinbarten Aufbau, Flächen, Soll-Ist, Aufträgen und Rechnungen, Beträge als nachrechenbare Formeln mit Ergebnis. Kern: Datei-Exporte der Plugins. Gepacktes Programm enthält exceljs (geprüft). Neue Entscheidungen E-64–E-66. 485 Tests grün.
- 26.11.2026 – **M10 fertig.** Ortsstruktur je Projekt (beliebig tief, Reihenfolge), Ort von–bis am Vorgang, Liniendiagramm/Weg-Zeit-Diagramm mit umschaltbarer Ausrichtung, Farbe je Gewerk und kritischem Weg, Taktplanung „Über Takte vervielfältigen“ als Taktzug (Kopien je Ort, automatische Verkettung, Originale als Sammelvorgänge). Neue Entscheidungen E-67–E-70. 489 Tests grün; Bedienung in der gebauten App geprüft.
- 26.11.2026 – **M11 fertig.** Meilenstein-Trendanalyse: Berichtsstände je Stichtag festhalten (mit Notiz, gleicher Tag ersetzt, einzeln löschbar), Diagramm Berichtsdatum × Termin mit Diagonale, aktueller Stand gestrichelt, Meilensteine auswählbar, Tabelle mit Verschiebung in Kalendertagen, Export PDF/PNG. Neue Entscheidungen E-71–E-73. 491 Tests grün; Bedienung und Export in der gebauten App geprüft.
- 26.11.2026 – **M12 fertig.** Statistik-Plugin mit Erfahrungsdatenbank im App-Datenordner: Projekte übertragen (Dauern fertiger Vorgänge, Kosten je KG, Kostenkennwerte), Merkmale Gebäudeart/Bauweise/BGF, Schalter „zählt in Statistik“, Auswertung je Schlüssel ab n ≥ 3 mit Diagramm und Filtern, Vorschläge zur Bibliothek ab 5 % Abweichung (nur auf Klick). Rechenbibliothek `rechnen-statistik`. Neue Entscheidungen E-74–E-78. 498 Tests grün; Bedienung in der gebauten App geprüft.
- 26.11.2026 – **M13 fertig.** MS-Project-XML (MSPDI): Export eines Plans mit Gliederung, Beziehungen, Kalender, Bedingungen, Ist zum Stichtag und Soll-Stand als Basisplan; Import als neuer Plan oder Ersatz des gewählten Plans mit Rundung und Bericht, Rückgängig in einem Schritt. Kern um Datei-Importe der Plugins erweitert. Neue Abhängigkeit fast-xml-parser (MIT). Neue Entscheidungen E-79–E-82. 503 Tests grün; Export → Import ergibt dieselben Termine, Bedienung in der gebauten App geprüft (MS Project selbst nicht verfügbar).
- 26.11.2026 – **M14 fertig.** Glossar mit rund 55 Fachbegriffen (eigene Erklärungen mit Mini-Beispiel), Hover-Erklärung in Spaltenköpfen, Kennzahl- und Flächenbezeichnungen sowie automatisch in den Hilfetexten, durchsuchbares Glossar in der Hilfe, Erststart-Tour mit sechs Schritten (jederzeit neu startbar), leere Ansichten geprüft und ergänzt. Neue Entscheidungen E-83–E-85. 509 Tests grün; Tour, Hover (Maus und Tastatur), Glossarsuche und Hilfe-Verweise in der gebauten App geprüft.
- 26.11.2026 – **Release v0.2.0** (Phase A komplett, Stand M14): Installer „Bautakt-Setup-0.2.0.exe“ gebaut, gepackte App geprüft (alle Plugins, Version, Abhängigkeiten im Paket), GitHub-Release (privat) veröffentlicht.
- 26.11.2026 – **B1 fertig.** Plugin „bim“: IFC2x3/IFC4 einlesen und in die Projektdatei einbetten (neue Dateiablage im Kern, außerhalb von Undo/Protokoll), mehrere Fachmodelle deckungsgleich, Bauteilliste Modell → Geschoss → Klasse → Bauteil, Eigenschaften (Attribute, Typ, Psets, BaseQuantities in SI-Einheiten), Ein-/Ausblenden und Isolieren, Geschossschnitt und freie Schnittebene, Messen. Viewer mit web-ifc (MPL-2.0) und three.js (MIT) direkt; Geometrie im Worker. Testmodelle aus BIMCraft (Haus, Hochhaus mit 9.500 Bauteilen) und FreeCAD (Halle, Tragwerk). Neue Entscheidungen E-86–E-89. 520 Tests grün; Bedienung in der gebauten und der gepackten App geprüft.
- 26.11.2026 – **B2 fertig.** 5D: Mengen je Bauteil beim Einlesen (BaseQuantities in SI-Einheiten, sonst Volumen und Hauptfläche aus der Geometrie; Herkunft sichtbar), Regeltabelle IFC → KG je Projekt mit 23 Standardregeln (Klasse, PredefinedType, außen, tragend, „Name/Typ enthält“ → KG und Mengenart), Überschreibung je Bauteil über die GlobalId, Bauteilliste nach Kostengruppe mit Summen, Kostenzeilen mit Mengenquelle „Modell (IFC)“ live gekoppelt (auch in Excel, Ständen und Stufen). Neue Entscheidungen E-90–E-93. 528 Tests grün; Bedienung in der gebauten App geprüft.
- 27.11.2026 – **B3 fertig.** Räume nach DIN 277 über Raumregeln je Projekt (Suchbegriffe in Name, Langname, Typ und Eigenschaften, vorbelegt) mit Zuordnung von Hand, Grundfläche aus BaseQuantities oder Geometrie; Flächen NUF 1–7, TF, VF in den Kosten wahlweise live aus dem Modell. Neu einlesen mit Vorschau: Abgleich über die GlobalId, Bericht neu/geändert/entfernt und Auswirkungen auf Kostenzeilen und Flächen, Übernehmen als ein Undo-Schritt; Kern-Importe können dafür eine Vorschau liefern. Neue Entscheidungen E-94–E-96. 533 Tests grün; Bedienung in der gebauten App geprüft.
- 27.11.2026 – **Claude-Plugin fertig.** Seitenleiste „✦ Claude“ (neue Plugin-Seitenleisten in der App): Fragen zum Projekt über lesende Werkzeuge (Terminpläne mit Terminen und Puffern, Kosten, Soll-Ist, Modelle), Änderungsvorschläge als geprüfte Befehle, die erst nach „Ausführen“ laufen (Undo, Protokoll mit Grund), Freitext-Entwürfe nur auf Wunsch mit „[KI-Entwurf]“. Anbindung über Claude Managed Agents (Beta, Claude Opus 5.5), eigener API-Schlüssel verschlüsselt im App-Datenordner, Zustimmung je Projekt. Kern: Abfragen und Befehlsbeschreibungen anderer Plugins lesend. Neue Abhängigkeit @anthropic-ai/sdk (Apache-2.0). Neue Entscheidungen E-97–E-100. 538 Tests grün; Ablauf mit simulierter Sitzung in der gebauten App geprüft, gepackte App mit echter Verschlüsselung geprüft; ein Lauf gegen Anthropic steht noch aus (braucht einen Schlüssel).
- 27.11.2026 – **B4 fertig.** 4D: Vorgänge ↔ Bauteile von Hand (🔗 an Bauteil oder Zweig, hinzufügen/ersetzen/lösen) und automatisch (4D-Regel je Vorgang aus Kostengruppen und IFC-Klassen, gefiltert über den Ort des Vorgangs); Orte der Ortsstruktur ↔ IFC-Geschosse und -Zonen (IfcZone wird jetzt eingelesen). Bauablauf-Simulation im Modell mit Zeitschieber und Abspielen, Künftiges als Geist, Farbe je Gewerk, Soll-Vergleich (verspätete Bauteile rot) und Bildexport mit Datum und Legende. Neu-Einlesen nennt betroffene Vorgänge. Neue Entscheidungen E-101–E-104. 542 Tests grün; Bedienung in der gebauten App geprüft.
- 27.11.2026 – **Installer 0.3.0** (Stand B4 mit Claude-Assistent): „Bautakt-Setup-0.3.0.exe“ gebaut, gepackte App geprüft (alle elf Reiter, Plugins Termine, Kosten, Bibliothek, Statistik, BIM mit 4D und Claude; Version 0.3.0; keine Fehler in der Konsole), GitHub-Release (privat) veröffentlicht.
- 01.12.2026 – **Gewerke im Netzplan fertig** (Wunsch nach Netzplänen wie „F.1 Netzplan Planungsphase 1“). Gewerkeliste je Projekt (Name, Kurzzeichen, Farbe, Reihenfolge; Migration 8 übernimmt bisherige Gewerk-Texte), Befehle mit Undo inkl. Umbenennen für alle Vorgänge und Zuordnen mehrerer Vorgänge, Netzplan-Anordnung „Zeilen nach Gewerk“ (Bänder, nur waagerecht verschiebbar), Knotenkopf in Gewerkfarbe, Legende in Ansicht und PDF/PNG; Liniendiagramm und 4D nutzen die Listenfarben. Referenzbeispiel R-13 aus dem F.1-PDF. Neue Entscheidungen E-105–E-108. 551 Tests grün.
- 03.12.2026 – **Claude-Anbindung (MCP) fertig** (Wunsch: „integriert wie in FreeCAD“). Bautakt bringt einen MCP-Server mit (stdio, ohne neue Abhängigkeit; Bautakt.exe im Node-Modus mit out/main/mcp.js aus app.asar), der sich über eine Brücke auf 127.0.0.1 (zufälliger Port, Zugangsschlüssel je Start, Browser abgewiesen) mit der laufenden App verbindet. 12 Werkzeuge: Lesen wie im Assistenten, Befehle direkt ausführen (Undo, Protokoll „Claude (MCP)“, KI-Entwurf-Kennzeichnung), rückgängig, Bildschirmfoto, Ansicht zeigen (Reiter, Plan/Vorgang, Bauteile heranzoomen), Export (PDF/PNG/Excel/MS Project ohne Überschreiben), IFC einlesen bzw. neu einlesen. Menü Extras → Schalter (Standard aus), Eintragen in Claude Desktop (mit Sicherungskopie), Befehl für Claude Code, Anzeige „● MCP“; Reiterleiste rollt bei schmalem Fenster. Kern: `befehlsListe`/`befehlPruefen` an der Sitzung. Neue Entscheidungen E-109–E-112. 558 Tests grün; Ablauf mit echtem MCP-Prozess in der gebauten und der gepackten App geprüft.
- 03.12.2026 – **Release v0.4.0** (Claude-Anbindung über MCP, Gewerke im Netzplan): „Bautakt-Setup-0.4.0.exe“ gebaut, gepackte App geprüft (alle Reiter, Modell, 4D, Assistent, Version 0.4.0; MCP-Server aus app.asar mit 12 Werkzeugen, Bildschirmfoto, Ein-/Ausschalten), GitHub-Release (privat) veröffentlicht.
