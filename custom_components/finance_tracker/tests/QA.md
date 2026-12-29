# Regressionstests für 4.6.1
Für 4.6.1 gilt der Prüfumfang aus RELEASE_NOTES.md. Die Angaben zum isolierten HA-Lauf unten beziehen sich auf dev.14.
Für die Zoomprüfung im Integrationsordner mit Playwright und Chromium python tests/qa_zoom.py ausführen.
In test_cube_navigation.cjs werden Wischgesten aus Entwicklung auf Diagrammen sowie der Schutz der Monatsauswahl und der verschiebbaren Inhabergrafik geprüft.
Die Python-Tests enthalten die persönliche Titelwahl. Der JavaScript-Test test_design_readability.cjs prüft beide Titelvarianten für sämtliche Profilfarben. Die Browserwerte in den Release Notes stammen aus einem zusätzlichen isolierten Chromium-Lauf.


Die Tests auf einem Entwicklungsrechner aus dem entpackten Ordner `finance_tracker` ausführen. Die Integration benötigt im laufenden Home Assistant keine zusätzlichen Pakete. Die Tests verwenden ausschließlich temporäre Testdaten. Kein Test benötigt einen HA-Token, eine Produktivdatenbank oder eine erreichbare Hauptinstallation.

## Voraussetzungen

- Für die vorhandenen Tests wurden Python 3.12.16 mit Voluptuous 0.16.0 und Node 24.24.0 eingesetzt. Die Tests ersetzen Teile von HA oder DOM. Jeder Aufruf startet einen eigenen Prozess, damit Ersatzmodule isoliert bleiben.
- Für `qa_*.py` dient eine eigene Umgebung mit Python 3.14.10, Home Assistant Core 2026.12.3, Home Assistant Frontend 20261125.7, den Abhängigkeiten für die HA-Integrationen Frontend, HTTP, Netzwerk, Lovelace, Recorder und Systemprotokoll sowie Playwright 1.66.1 mit Chromium. Der Testlauf verwendete Chromium 158.0.8127.0 und SQLite 3.54.1. Die automatische Installation durch HA ist im Test deaktiviert. Alle benötigten Pakete vor dem Lauf in der Testumgebung bereitstellen.
- Der Kontrollmonat ist November 2026 mit bestätigtem Oktober. Referenzzeitraum des Testrechners ist Dezember 2026, Zeitzone Europe/Berlin. Bei späterer Wiederholung datumsabhängige Ansichten und Prüftermine in einer entsprechend datierten isolierten Testumgebung prüfen. Python mit aktiven Assertions ausführen.
- Für den Altvergleich `FT_REFERENCE` auf den absoluten Pfad zum entpackten Ordner `finance_tracker` der unveränderten dev.13 setzen. `HA_PYTHON` zeigt auf den Python-Interpreter der HA-Testumgebung. Optional `FT_CHROME` für einen eigenen Chromium-Pfad und `FT_SHOTS=1` für lokale Aufnahmen im vorher anzulegenden Verzeichnis `logs` setzen.

## Aufrufe unter Bash

```bash
set -eu
export TZ=Europe/Berlin PYTHONDONTWRITEBYTECODE=1 FT_SOURCE="$PWD"
for f in tests/test_*.py
do
  python -m unittest discover -v -s tests -p "$(basename "$f")"
done
for f in tests/test_*.cjs
do
  node "$f"
done
for f in tests/qa_*.py ../../tests/qa_operations.py
do
  case "$f" in
    */qa_ha.py) continue ;;
    */qa_upgrade.py|*/qa_compare.py) "$HA_PYTHON" "$f" "$FT_REFERENCE" ;;
    *) "$HA_PYTHON" "$f" ;;
  esac
done
```

Der Zeitvergleich läuft ohne andere Tests im Hintergrund. Für einen zweiten Lauf gegen die alte Integration im selben Arbeitsverzeichnis `FT_SOURCE="$FT_REFERENCE" "$HA_PYTHON" tests/qa_perf.py` ausführen. Mit `FT_STARTS=10` vor dem Aufruf misst das Skript ausschließlich zehn Panelstarts, aufgeteilt nach Skriptstart, WebSocket-Aufbau, letzten Antworten und Gesamtzeit. Die Gesamtdauer endet nach dem Datenabruf, ohne die feste Wartezeit von 85 ms. Kein Test leert den Dateicache des Betriebssystems.

## Prüfumfang

`qa_ha.py` erzeugt pro Lauf eine temporäre Instanz mit echtem Core, Config Flow, HTTP und WebSocket auf 127.0.0.1 sowie drei lokalen Testrollen. Die Netzwerkerkennung ist ersetzt. Die meisten Browserprüfungen binden die Originalmodule in eine kleine Testseite ein. `qa_native.py` öffnet zusätzlich das vollständige HA-Frontend. Alle Test- und Sicherungsdaten sind synthetisch und werden mit der Testinstanz entfernt.

| Datei | Nachweis |
| --- | --- |
| test_amounts.cjs | Eingabeformate und Formeln einschließlich Rundungsgrenzen |
| qa_month.py | Kontrollmonat, Konten, Buchungen, Salden, Zuordnungen, Abschluss, Aufhebung, Korrektur und erneutes Laden |
| qa_guards.py | Erstaufruf, Nur-Lese-Matrix, Kontensperren, Entladen und Wiedereinrichten |
| qa_contract.py | Befehle und Aktionen, persönliche Einstellungen, Teilabschluss, paralleles Entladen |
| qa_parallel.py | Schreibsperre, Parallelzugriff, Wiederholung, veraltete Eingaben und atomare Gruppen |
| qa_flow.py | Mehrfachzuordnung, Storno, Kategorisierung, Archiv, Leer- und Jahreswechsel |
| qa_plans.py | Entwurfsauswahl, Abbruch, Konflikt, Vorschlagswiederholung und geschützte Monate |
| ../../tests/qa_operations.py (im Git-Repository) | Automatik, Warnungen mit Testdienst, Zinslauf, Terminverschiebung und Budget |
| qa_privacy.py | Vorschläge und Protokollierung bei künstlichen Ausnahmen |
| qa_compare.py | 15 vollständige Planungsberichte im Altvergleich und SQL-Zählung |
| qa_perf.py | Start, Ansichten, Monatswechsel und Abgleich mit kleinem und größerem Bestand |
| qa_upgrade.py | Drei getrennte Core-Prozesse mit konsistenter SQLite-Kopie und Tabellenvergleich beim Versionswechsel in beide Richtungen |
| qa_browser.py | Alle acht Ansichten, Unterbereiche, Beträge, Farbpaare, lange Texte und Fensterbreiten |
| qa_native.py | HA-Seitenleiste, Lovelace, geladene Module und WebSocket-Fehler |
| qa_navigation.py | Startfavorit, Suche, Korrektur, Escape und Kontenfilter |
| qa_interaction.py | Hilfe, Doppelklick, Abbruch vor und nach Annahme, Quittung und simulierte Touch-Bewegungen |
| qa_book_ui.py | Buchungseditor, Zuordnung und Vorschlag mit verlorener Antwort |
| qa_close_ui.py | Fehlender Plan, Nullplan, Kontenabgleich, Bestätigung und Wiederöffnen |

Die Aufrufe mit absichtlich abgelehnten Anfragen zählen als bestanden, wenn Fehlercode und unveränderte Daten dem erwarteten Verhalten entsprechen. Bei einer Abweichung bricht das Skript mit einem Fehler ab. Die Live-Abnahme bleibt separat.

## Manuelle Abnahme dev.19

1. Zinsentwicklung mit Titel A und B öffnen. Bei allen drei Registern müssen Reiter und Überschrift getrennt sein. In Chromium lagen mindestens 9 CSS-Pixel dazwischen.
2. Kontostände mit hellem und dunklem Design prüfen. Namen, Kontenzahl, Betrag und Mindestgeldeingang müssen vor einer deckenden Fläche stehen. Bei neun Standardprofilen betrug der geringste gemessene Kontrast dieser Texte im Test 5,87 zu 1.
3. In der Monatsentwicklung nach unten scrollen, Filter öffnen, Monate und Inhaber wechseln. Alle drei Diagramme kontrollieren. Wischen im Monatsraster wechselt das Jahr. Außerhalb des Rasters nach rechts wischen und erneut öffnen. Die Auswahl muss erhalten bleiben.
4. Bei vielen Konten im Filter unabhängig vom Hintergrund scrollen. Querformat und Hochformat prüfen. Nach dem Schließen über das Diagramm zur vorherigen Hauptansicht wischen.
5. In der Buchungsliste erst Inhaber, dann Konto auswählen. Zurück schließt zuerst die Auswahl und danach den Filter. Änderungsprotokoll, Jahresplanung und Zinsentwicklung mit ihren jeweiligen Filtern kontrollieren. Für den Test keine Buchung speichern.

## Manuelle Abnahme dev.19

Unter Entwicklung → Monatsentwicklung die Kontenauswahl öffnen. Zunächst erscheinen nur die Inhaber und die Option für Positionen ohne Konto. Pfeil eines Inhabers betätigen. Anzahl und Diagramme müssen unverändert bleiben. Ein Konto ausschalten, Teilauswahl prüfen, Gruppe schließen und wieder öffnen. Auswahl muss erhalten bleiben. Auf den Namen tippen, um die Gruppe zu vervollständigen. Erneutes Tippen entfernt nur die Konten dieser Gruppe. Abschließend die ursprüngliche Auswahl wiederherstellen.

## Manuelle Abnahme dev.20
1. Einen Inhaber öffnen und ein Konto abwählen. Den Zähler und das Minus in Buchungen und Entwicklung prüfen.
2. Unter Ausgaben eine Oberkategorie ausblenden. Farbe und Betrag prüfen. Die Kontosalden müssen gleich bleiben.
3. Nur das Zielkonto einer Umbuchung wählen. Die Buchung soll einmal erscheinen.
4. Eine Monatsauswahl über den Jahreswechsel zwischen Entwicklung und Jahresplanung vergleichen. Im Abschluss müssen alle Konten erreichbar sein.
5. Einzelkategorie, Direktauswahl, Alle, Umkehren und Leeren testen. Bei geöffnetem Filter in Hoch- und Querformat scrollen.

## Manuelle Abnahme dev.21
- Gleiche Symbole und Abstände prüfen. In Buchungen ist die Monatswahl grau und der Einzelkategoriefilter entfällt.
- Auf Gerät A Konten, Kategorien und Monate wählen und speichern. Auf Gerät B mit gleichem Benutzer neu öffnen. Mit anderem Benutzer auf getrennte Einstellungen prüfen.
- Zurücksetzen, erneut anmelden und auf Standardwerte prüfen. Der Einzelmonat bleibt über den Header bedienbar.
- Würfel in beide Richtungen oben und nach dem Scrollen testen. In der Mitte anhalten, zurückziehen und den Wechsel abschließen.

## Manuelle Abnahme dev.22
Oben sowie nach kurzem und längerem Scrollen zwischen Planung, Monat und Buchungen wischen. In Hoch- und Querformat auf halbem Weg anhalten, umkehren und abschließen. Erste sichtbare Buttonreihe, Statusbereich und Scrollposition bei Abbruch prüfen.

## Manuelle Abnahme dev.23
Beim Drehen und nach dem Loslassen die Position des Menübuttons prüfen. Die HA-Seitenleiste in allen FT-Ansichten öffnen. Nach Verlassen des Finanz-Dashboards den normalen HA-Menübutton prüfen.

## Manuelle Abnahme dev.24
Ein Konto und dann eine Ausgabengruppe wählen. Saldo mit Kontostände abgleichen. Planreste, vordatierte Beträge und Zuordnungen prüfen. Positionen ohne Konto umschalten. Nach Zurücksetzen Gesamtwerte vergleichen.
