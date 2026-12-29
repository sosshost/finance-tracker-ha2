# Finance Tracker HA2.0 – 4.6.1

Stabile Version vom 29.12.2026 auf Basis von 4.6.1-dev.2. Änderungen seit 4.6.0.

## Added
- In den Diagrammen für Einnahmen, Ausgaben, Monatsbilanz, Kontoentwicklung und kumulierte Zinsen mit zwei Fingern bis auf das Sechsfache zoomen und den Ausschnitt verschieben. Doppeltippen setzt die Ansicht zurück.
- Unter Einstellungen → Design → Zeichenabstand sechs Textgruppen je Benutzer anpassen. Jeder Regler bietet eine Vorschau und lässt sich einzeln zurücksetzen.

## Changed
- Die Kachelgröße und die Summen der Filterauswahl bleiben beim Zoomen gleich. Beide Wertachsen der Monatsbilanz folgen dem Ausschnitt.
- Gegenüber dev.2 aktualisieren manifest.json, month_validation.py und panel/unified.js die Versions- und Cache-Kennungen. README.md, DASHBOARD_SETUP.md, CHANGELOG.md, RELEASE_NOTES.md und tests/QA.md dokumentieren den Release. Der simulierte Diensttest qa_operations.py bleibt im Testordner des Repositorys außerhalb der Integration. test_month_summary.cjs und test_quick_balance_back.cjs verwenden die anonymisierten Beispieldaten aus 4.6.0.

## Fixed
Keine zusätzlichen Fehlerkorrekturen gegenüber 4.6.1-dev.2.

## Migration
Keine Datenmigration. Buchungen, Zuordnungen, Vorlagen und Abschlüsse bleiben erhalten.

## Compatibility
Home Assistant ab 2026.11.0. Nach dem Update Home Assistant neu starten und das Frontend neu laden. Manuell verwaltete Ressourcen gemäß DASHBOARD_SETUP.md aktualisieren.

## Known limitations
Ein Neuaufbau des Diagramms kann den Ausschnitt zurücksetzen. Die Inhabergrafik behält ihre eigene Bedienung.

# Finance Tracker HA2.0 – 4.6.0

Stabile Version auf Basis von 4.6.0-dev.24. Änderungen seit 4.5.2.

## Added
- Gemeinsame Filter für Monate, Kontoinhaber, Konten und Kategorien. Die Diskette speichert die Auswahl je HA-Benutzer. Der Rücksetzpfeil stellt die Standardwerte wieder her.
- Monatliche Mindestgeldeingänge je Konto mit Zielbetrag, Vorlauf und optionalen Hinweisen.
- Zwei Darstellungen für Kacheltitel und ein interaktiver Würfelwechsel zwischen Hauptansichten.

## Changed
- Die Monatsübersicht berücksichtigt die Auswahl direkt bei Kontostand, Monatsbilanz, Prognose und Planzuordnung. Kontosalden bleiben unabhängig von Kategorien. Der Monatsabschluss umfasst weiterhin alle Konten.
- Die Monatsentwicklung bündelt die Diagrammauswahl nach Buchungstyp und Kategorie. Einzelmonate lassen sich über die Kopfzeile wechseln.
- Unterkategorien für Umbuchungen sind in Vorlagen und Monatsplanungen verfügbar.

## Fixed
- Die Kopfzeile und die Unteransichten bleiben beim Wischen aufeinander ausgerichtet. Die Menüschaltfläche bleibt auch während der Vorschau sichtbar.
- Verbesserte Lesbarkeit von Kontoständen, einheitliche Kacheltitel und weniger unnötige Datenabfragen beim Ansichtswechsel.

## Migration
Vor dem Update Home Assistant einschließlich /config/finance/ sichern. Beim Wechsel von 4.5.2 werden die Kontometadaten automatisch um die Felder für Mindestgeldeingänge ergänzt. Die Überwachung ist anfangs ausgeschaltet. Keine manuelle Datenmigration erforderlich.

## Compatibility
Über HACS aktualisieren oder den vollständigen Ordner finance_tracker aus finance_tracker_4_6_0.zip nach /config/custom_components/ übernehmen. Home Assistant neu starten, das Finanz-Dashboard einmal als Administrator öffnen und die App oder Seite neu laden. Bei manueller Ressourcenverwaltung /api/finance_tracker/ui/main.js?v=4_6_0 verwenden.

## Known limitations
Die Erkennung der HA-Menüschaltfläche hängt vom Frontend ab. Bei unklarer Zuordnung können beide Schaltflächen sichtbar bleiben. Bereits geöffnete Geräte übernehmen gespeicherte Filter nach dem Neuladen.

# Finance Tracker 4.5.2

Stabile Version auf Basis von 4.5.2. Änderungen seit 4.5.1.

## Added
- Die Jahresplanung zeigt den Bearbeitungsstand und das erwartete Ergebnis für bis zu zwölf Monate. Entwürfe und Freigaben können für mehrere Monate gemeinsam vorbereitet werden.
- Monatsentwürfe lassen sich mit der aktuellen Vorlage vergleichen. Beim Speichern einer Vorlage können ausgewählte Entwürfe gemeinsam aktualisiert werden. Die Vorschau kennzeichnet individuelle Anpassungen und geschützte Positionen.
- Die Buchungschronik bietet eine kompakte Liste mit aufklappbaren Details und eine Kachelansicht.

## Changed
- Jahresplanung und Monatsentwicklung starten mit dem Vormonat, dem aktuellen Monat und zehn Folgemonaten. Die Kontenauswahl gilt für alle drei Diagramme der Monatsentwicklung.
- Geschlossene Monate verwenden die bestätigte Bestandsänderung. Offene Monate mit Planung verwenden die Planwerte.
- Monatsplanung, Vorlagen, Buchungsvorschläge und Kategorien trennen Ausgaben, Einnahmen und Umbuchungen über Reiter. Die Zinsentwicklung bündelt Konten, Freistellungsaufträge und Verlauf.
- Kompaktere Gruppen, besser lesbare Diagramme, einheitliche Dialoge und überarbeitete Hilfe.

## Fixed
- Die favorisierte Startansicht und der angezeigte Inhalt stimmen beim erneuten Öffnen überein.
- Verbesserte Navigation, Suche in eingeklappten Gruppen, Jahreswechsel und Anzeige langer Buchungsnamen.
- Bei Übernahme in mehrere Entwürfe verhindern erneute Prüfungen während des Speicherns eine teilweise Aktualisierung bei Konflikten.

## Migration
Vor dem Update Home Assistant einschließlich der Finanzdaten sichern. Über HACS aktualisieren oder den gesamten Ordner finance_tracker aus dem ZIP nach /config/custom_components/ kopieren. Home Assistant neu starten, Finance einmal als Administrator öffnen und App oder Browser neu laden. Keine manuelle Datenmigration erforderlich.

## Compatibility
Home Assistant ab 2026.11.0 gemäß HACS-Konfiguration. Frontend und Backend gemeinsam installieren. Bestehende Integration eingerichtet lassen.

## Known limitations
- Neue und früher bewusst ausgelassene Vorlagen lassen sich historisch nicht unterscheiden. Ergänzungen in der Vorschau einzeln prüfen.
- Der Vorlagenabgleich ändert nur Entwürfe. Namen und Buchungsarten stammen wie bisher aus den Vorlagenstammdaten.

# Finance Tracker 4.5.1

Ausgangsbasis: offizielles Release 4.5.0 und darauf aufbauender Fix 4.5.1-dev.1. Öffentliche Veröffentlichung auf ausdrücklichen Wunsch des Entwicklers; die endgültige Korrektur ist offline geprüft, Live-Bestätigung steht noch aus.

## Fixed
- Die eigenständige Ansicht Design wird bei bestehenden nativen Storage-Dashboards unabhängig von Auswertungen ergänzt. Fehlen beide, werden beide ergänzt. Keine Duplikate oder Überschreibung vorhandener Ansichten.
- Neue Design-Ansichten übernehmen die Sichtbarkeit der Monatsübersicht (statt der möglicherweise administrativ eingeschränkten Stammdaten); bestehende individuelle Sichtbarkeiten bleiben unverändert.
- Bei der Neuanlage wird das vollständige Dashboard mit sechs Ansichten gespeichert und anschließend über die HA-WebSocket-Schnittstelle zurückgelesen. Fehlende Standardansichten werden additiv nachgeholt; ein fehlgeschlagenes erstes Speichern wird innerhalb derselben Einrichtungssitzung erneut versucht, ohne fremde leere Dashboards zu überschreiben. Auch bei vorhandenen Dashboards wird die erfolgreiche Ergänzung nach dem Speichern verifiziert.
- Berechtigung als HA-Administrator, Konfliktprüfung bei belegten/mehrfachen Pfaden, Prüfung auf nebenläufige Änderungen und Schutz bestehender Konfigurationen bleiben bestehen.

## Changed
- Manifest, Frontend-Build/Cache und Custom-Element-Kennungen auf 4.5.1 angehoben. Installationsdokumentation und Regressionstests erweitert. Fachliche Finanzlogik unverändert.

## Migration
- Keine Datenbankmigration. Nur additive Dashboard-Konfiguration; ausschließlich über authentifizierte HA-WebSocket-Aufrufe. Bestehende Daten, Plan-Ist-Zuordnung und Abschlüsse bleiben unverändert.

## Compatibility
- Update über Marketplace/HACS oder vollständiges ZIP, danach HA neu starten und App/Browser vollständig neu laden. Als Administrator Finanzen öffnen; bei Bedarf Hilfe → Dashboard einrichten ausführen.
- Bei YAML-Dashboards, bewusst ausgeblendeten Ansichten oder Konflikten manuelle Prüfung anhand DASHBOARD_SETUP.md. Das neu angelegte Dashboard bleibt standardmäßig zunächst Administratoren vorbehalten; die Freigabe erfolgt in HA wie bisher.

## Known limitations
- Die konkrete Ursache des gemeldeten Fehlers bei einer vollständig frischen HA-Installation konnte ohne Zugriff auf diese Instanz nicht live reproduziert werden. Die Neuanlage und unvollständige Speicherung sind mit simulierten HA-WebSocket-Antworten getestet. HA selbst bietet keine atomare Compare-and-swap-Operation zwischen Lesen und Speichern, erkannte Konflikte werden erneut geprüft. Kein produktiver Installations-/Datenbanktest des endgültigen Builds.

---

# Finance Tracker 4.5.0

Ausgangsbasis: 4.5.0-dev.30 (vom Entwickler auf der Hauptinstallation live freigegeben). Vorheriges öffentliches Release: 4.4.1.

## Added
- Hauptansichten Auswertungen und Design mit kontextbezogener Hilfe, persönlichen Designprofilen, Glas- und Studio-Look sowie separat einstellbaren Kachel- und Button-Schatten.
- Monatsentwicklung mit zentraler Monatsauswahl, gestapelter Kontoentwicklung und Monatsbilanz inklusive separater Kontostandsachse und planbasierter Gesamtkontostandsprognose. Standardauswahl: laufender und vorheriger Monat.
- Kontoinhaber-Auswertung mit Einnahmen/Ausgaben, gerichteten Umbuchungen und Dialog mit Einzelbuchungen.
- Persönliche Startansicht je Benutzer und Browser per Favoritenstern; kontoindividuelle Überwachung und Push-Warngrenzen.
- Monatsabschluss bewusst aufheben, bisherige Salden als Abgleichswerte behalten und nach Korrekturen erneut abschließen; atomare Transaktion und Protokollierung.

## Changed
- Einheitliche Header, Dialoge, Kacheln, Schaltflächen, Farben, Betragsausrichtung und mobile Darstellung.
- Buchungschronik und Suche verwenden Konten-Anzeigenamen. Finanzplanung konzentriert sich auf Planung und Vorlage; Auswertungen bündeln Plan-Ist, Zinsen, Monatsentwicklung und Kontoinhaber.
- Stabile Manifest-/Frontend-Version und Cache-Kennungen. Keine fachliche Änderung gegenüber dev.30.

## Fixed
- Vorzeichen der Ausgaben in der Monatsbilanz; fehlende Monate unterbrechen den Kontostandsgraphen.
- Konsistente Filter, Kontengruppen, lesbare Umbuchungsbeträge, Favoritennavigation und Schließen-Schaltflächen.

## Migration
- Vor dem Update Finanzdaten sichern. Gegenüber dev.30 keine Schema- oder Datenmigration. Beim Wechsel von 4.4.1 werden bei Bedarf die optionalen Spalten `monitor_enabled` und `monitor_threshold_cents` in `ft_account_meta` automatisch ergänzt; bestehende Girokonten ohne individuelle Einstellung behalten ihre bisherige Schwelle. Keine manuelle Migration oder Neuinitialisierung.
- Bereits bestätigte Monatsabschlüsse bleiben erhalten und werden nur durch eine ausdrücklich bestätigte Wiederöffnung verändert.

## Compatibility
- Vollständige Integration aktualisieren (HACS oder ZIP), Home Assistant neu starten und App/Browser vollständig neu laden.
- Kontowarnungen setzen die globale Freigabe und einen lokal konfigurierten Script-Adapter voraus; keine fest hinterlegten Empfänger. Bestehende Dashboards werden nicht überschrieben; falls Design oder Auswertungen fehlen, siehe DASHBOARD_SETUP.md.

## Known limitations
- Prognosen setzen explizite Plan-Ist-Zuordnungen und vorhandene Planmonate voraus; unzugeordnete Buchungen können zu Doppelzählung führen, fehlende Monate unterbrechen die Prognose. Berechnete Zinsen folgen dem bestehenden Modell; keine gesonderte Steuerprognose.
- Historische Kontoinhaber-Auswertungen nutzen die aktuelle Inhaberzuordnung. Kein Bankabruf.
- Dev.30 wurde vom Entwickler live freigegeben; installiertes HA-Element und gefiltertes Systemlog wurden abgeglichen. Der endgültig umbenannte Release-Build und ein Upgrade aus einer produktiven 4.4.1-Datenbank sind noch nicht unabhängig live geprüft.

## Validation
- Alle Python-Dateien kompiliert, alle JavaScript-Dateien auf Syntax geprüft; elf Python-Tests in getrennten Prozessen und vier JavaScript-Testsuiten erfolgreich. Die getrennten Python-Prozesse verhindern gegenseitige Beeinflussung der HA-Teststubs.
- Veröffentlichung ausschließlich anonymisierter Quellen, synthetischer Tests und allgemeiner Dokumentation. Keine privaten Datenbanken, Buchungen oder installationsspezifischen Konfigurationen.

---

# Finance Tracker 4.4.1

Ausgangsbasis: 4.4.1-dev.22; vorheriges öffentliches Release: 4.4.0.

## Added
- Buchungserfassung schlägt Kategorie und Planposition anhand vorhandener Buchungen und passender Planpositionen vor. Die Auswahl ist vor dem Speichern zu prüfen und bleibt änderbar.
- Optionale dreitägige Girokonto-Vorschau mit eigener Benachrichtigungsfreigabe. Der Versand erfordert einen separat eingerichteten, kompatiblen HA-Script-Adapter.
- Kategorieentwicklung mit Summen und kategoriefarbigen Säulen bei Auswahl von ein oder zwei Monaten.

## Changed
- Zinsvorschläge werden frühestens am Monatsende im Abschluss zur manuellen Prüfung angeboten; tägliche Gutschriften werden pro Konto und Monat gebündelt. Die Berechnung berücksichtigt offene Gutschriften unabhängig von ihrer Bestätigung.
- Gruppierung und Gestaltung von Buchungsvorschlägen, Buchungshistorie, Prüfbefunden und Monatsplanung überarbeitet.
- Deaktivierte Kategorien in der Kategorieentwicklung sind grau gekennzeichnet.

## Fixed
- Verbesserte Erkennung passender Planpositionen, auch bei Sammelbudgets und geeigneten Nullplanpositionen.
- Korrekturen an der Darstellung und fachlichen Gruppierung von Prüfbefunden.

## Migration
- Vor einem Update Finanzdaten sichern. Einstellungen für die Kontowarnung und deren Versandstatus können lokal ergänzt werden; die Vorschau erzeugt keine Buchungen. Zinsprognosen können sich durch die geänderte Berechnung unterscheiden.
- Ein statischer Vergleich der SQL-Schema-Anweisungen in den geänderten Backenddateien zeigte keine Änderungen; ein Migrationstest mit einer realen 4.4.0-Datenbank steht noch aus.

## Compatibility
- Vollständigen Integrationsordner aktualisieren, Home Assistant neu starten und das Frontend vollständig neu laden.
- Die Kontowarnung benötigt das separate Script `script.ha20_finance_tracker_kontowarnung` mit den Feldern `kontoinhaber`, `titel`, `nachricht`, `push_nachricht` und einer Antwort mit `empfaenger`. Ohne Adapter erfolgt kein Versand. Empfänger und Datenschutz müssen auf der Zielinstallation eingerichtet werden.

## Known limitations
- Kein Bankabruf. Undatierte offene Planpositionen werden in der Kontovorschau nicht terminiert. Nicht zugeordnete Buchungen können zu einer doppelten Berücksichtigung führen.
- Der Release-Build, eine unabhängige Installation sowie die tatsächliche Zustellung der Warnungen sind noch nicht live bestätigt. Ein vollständiger Ende-zu-Ende-Regressionstest und ein Migrationstest mit einer realen 4.4.0-Datenbank stehen aus.

# Finance Tracker HA2.0 4.4.0

Ausgangsstand: 4.4.0-dev.27; vorheriges öffentliches Release: 4.3.1.

## Added
- Kontoverzinsung mit datierten Konditionen, konfigurierbaren Berechnungs- und Gutschriftintervallen und Zielkonten.
- Zinsentwicklung mit gebuchten Erträgen, Prognosen auf Basis freigegebener Monatspläne und unabhängiger Jahreshochrechnung; Freistellungsplanung nach Inhaber und Bank.
- Zinsgutschriften als manuell prüf- und bestätigbare Buchungsvorschläge einschließlich Steuern und Wertstellung. Keine automatische Verbuchung von Zinsen.
- Persönliche Designeinstellungen mit Schriftart und Farbpalette für Hintergrund, Kachelebenen, Schaltflächen und Gruppen.
- Ansichtsbezogene Suche in Finanzplanung und Abschluss; vereinheitlichte Monatsnavigation.

## Changed
- Einheitliche Kacheln, Dialoge, Schaltflächen und mobile Darstellung; verbesserte Kontraste, Datumsangaben und Klappanzeigen.
- Übersichtlichere Plan-Ist-Positionen, Buchungszuordnung und Abschluss-Simulation.

## Fixed
- Kategorienauswertung berücksichtigt die Kategorien des Monatsplans und der Vorlagensnapshots; ungeklärte Positionen können im Plan aufgerufen werden.
- Korrekturen an mobiler Darstellung, Positionsgruppen und Listen.

## Migration
- Beim ersten Start werden zusätzliche SQLite-Tabellen und Indizes für Zinsmodelle, Konditionshistorie, Planbezüge, Zinsgutschriften und Freistellungsplanung automatisch angelegt. Bestehende Konten starten ohne aktivierte Verzinsung. Vor dem Update ein Backup der Finanzdaten erstellen.
- Für persönliche Designwerte wird bei Bedarf eine neue Einstellungsdatei angelegt. Bestehende Buchungen und Plan-Ist-Zuordnungen werden durch die Migration nicht umgeschrieben.

## Compatibility
- Nach dem Update Home Assistant neu starten und das Frontend bzw. die Companion-App neu laden.
- Die manuelle Zinsbestätigung verwendet Wertstellungsdatum und Steuerabzüge gemäß den vom Benutzer geprüften Angaben.

## Known limitations
- Individuelle Bankrundung, abweichende Bankarbeitstage und zukünftige Steuerabzüge müssen bei der Bestätigung berücksichtigt werden. Freistellungsplanung und Prognosen ersetzen keine Bank- oder Steuerabrechnung.
- 4.4.0-dev.27 war auf der Hauptinstallation installiert. Die finale Release-Version und die jüngste mobile Korrektur wurden nicht unabhängig in Hoch- und Querformat live bestätigt; eine vollständige Regression auf einer zweiten HA-Installation steht aus.

## 4.4.0-dev.27 – Mobile Breite der Monatspositionen korrigiert

Ausgangsversion: 4.4.0-dev.26.

### Fixed
- In der mobilen Finanzplanung füllten Positionszeilen nur eine Tabellenspalte; dadurch wurden Bezeichnungen und Kontodaten auf wenige Zeichen pro Zeile umgebrochen.
- Auf mobilen Breiten erhalten die Tabelle, der Tabellenkörper, Gruppenköpfe, Positionszeilen und der eingeblendete Editor eine konsistente volle Breite. Die Positionszeile behält ihre zweispaltige Anordnung; die Desktop-Tabelle bleibt unverändert.
- Bestehende Gruppensteuerung, Filter, Absprung und Planbearbeitung bleiben erhalten.

### Dateien
- `panel/planning_ui.js`: mobile Tabellenstruktur und Versionskennung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbank- oder Schnittstellenänderung; keine Migration. Integration ersetzen, Home Assistant neu starten und Frontend/App neu laden.

### Known limitations
- Die konkrete Darstellung und Bedienung im laufenden Home Assistant, im Hoch- und Querformat und im Entwurfseditor sind noch nicht live bestätigt. Ein unabhängiger Browsertest war in der Entwicklungsumgebung nicht verfügbar.

## 4.4.0-dev.26 – Monatspositionen und Klappmechanismen harmonisiert

Ausgangsversion: 4.4.0-dev.25 (HA zum Entwicklungszeitpunkt: 4.4.0-dev.24; dev.25 ist enthalten).

### Changed
- Finanzplanung / Monatspositionen: Auf schmalen Displays stehen Name und Kategorie mit Herkunft übersichtlich links, der beschriftete Planbetrag rechts. Bearbeitungsaktionen bleiben der Position zugeordnet; lange Texte können umbrechen. Die Tabellenansicht auf breiten Displays bleibt erhalten.
- Auf-/Zuklappanzeigen bei Gruppen und Details verwenden in Planung, Monatsvorlage, Monatsübersicht, Stammdaten, Abschluss und Zinsansichten einheitlich Pfeile nach unten bzw. oben. Die Darstellung folgt dem tatsächlichen Aufklappzustand.
- Die Benutzerführung, der Header, die bestehenden Zuordnungen und die Schaltflächen zum Hinzufügen oder Entfernen bleiben erhalten. Die Pfeilkorrektur aus dev.25 ist enthalten.

### Dateien
- `panel/unified.js`: übergreifende Gestaltung der Auf-/Zuklappanzeigen und Versionskennung.
- `panel/planning_ui.js`: mobile Monatspositionsdarstellung und Kennzeichnung von Klappsymbolen.
- `panel/templates_ui.js`, `panel/entrypoint.js`, `panel/closing_ui.js`: Klappsymbole und Versionskennungen.
- `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbank- oder Schnittstellenänderung; keine Migration. Vollständige Integration austauschen, HA neu starten und Frontend/App neu laden.

### Known limitations
- Mobile Darstellung und die übergreifenden Klappanzeigen müssen auf der laufenden HA in Hoch- und Querformat noch live geprüft werden.

## 4.4.0-dev.25 – Pfeile der Positionskacheln harmonisiert

Ausgangsversion: 4.4.0-dev.24.

### Fixed
- Der Pfeil für auf- und zugeklappte Positionskacheln in der Monatsübersicht verwendet in beiden Zuständen dieselbe schlanke Form. Die Richtung ändert sich durch Drehen; die bestehenden Auf- und Zuklappaktionen bleiben unverändert.

### Dateien
- `panel/entrypoint.js`: SVG-Pfeil und Versionskennung.
- `panel/unified.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbank- oder Schnittstellenänderung, keine Migration. Integration ersetzen, Home Assistant neu starten und Frontend/App neu laden.

### Known limitations
- Anzeige und Bedienung der Pfeile sind auf der laufenden HA für diese Version noch nicht live bestätigt.

## 4.4.0-dev.24 – Positionskacheln in der Monatsübersicht

Ausgangsversion: 4.4.0-dev.23.

### Changed
- Kachelköpfe zeigen Ist und Plan beschriftet und rechtsbündig, die Anzahl der Zuordnungen in sprachlich passender Ein- und Mehrzahl sowie einen kompakten Fortschrittsstatus. Bei erfülltem Plan erscheint „Plan erfüllt“, bei fehlendem Planwert ein entsprechender Hinweis.
- Gleichmäßige Innenabstände und klar platzierter Aufklappindikator; der Fortschrittsbalken ist näher am Kopf. Bei sehr schmalen Displays werden die Angaben platzsparend angeordnet.
- Buchungszeilen innerhalb geöffneter Positionen richten Datum, Betrag und Aktionen aus; lange Namen können umbrechen. Die Bezeichnung „Zuordnung“ bleibt bestehen, da eine Zuordnung nicht zwangsläufig einer eigenständigen Buchung entspricht.
- Header und seine Scrollsteuerung sind unverändert. Statusberechnungen, Balkenfarben, Plan-Ist-Zuordnungen und Aktionen bleiben bestehen.

### Dateien
- `panel/entrypoint.js`: Darstellung der Positionsköpfe und Buchungszeilen, Bezeichnungen und Versionskennung.
- `panel/unified.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderung von Datenbank, Daten oder Schnittstellen; keine Migration. Integration ersetzen, Home Assistant neu starten und Frontend/App neu laden.

### Known limitations
- Darstellung, Kontraste und Bedienung in Hoch- und Querformat sind auf der laufenden HA für diese Version noch nicht live bestätigt.

## 4.4.0-dev.23 – Titel in den Kachelrahmen der Simulation

Ausgangsversion: 4.4.0-dev.22.

### Changed
- Im Simulationsdialog des Abschlusses sind die Titel „Vermögensentwicklung“, „Monatsbilanz“ und „Plan-Ist-Vergleich“ als Legenden in den unterbrochenen Rahmen integriert.
- Kachelfarben, Zahlen, Berechnung, Balken und aufklappbare Bereiche bleiben erhalten. Die Titel können bei schmalen Displays umbrechen.

### Dateien
- `panel/closing_ui.js`: Rahmenlegenden und responsive Gestaltung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderungen an Datenbank, Berechnungen oder Schnittstellen und keine Migration. Home Assistant nach Austausch neu starten und Frontend/App neu laden.

### Known limitations
- Mobile Darstellung in Hoch- und Querformat und der Simulationsdialog sind auf der laufenden HA für diese Version noch nicht live bestätigt.

## 4.4.0-dev.22 – Kategorienauswertung und Absprung korrigiert

Ausgangsversion: 4.4.0-dev.21.

### Fixed
- Die Kategorienauswertung berücksichtigt die für den ausgewählten Monat gespeicherte Kategorienzuordnung von individuellen Positionen und Vorlagensnapshots. Für historische, nicht vorlagenbasierte Positionen bleibt die ältere Namenszuordnung als Rückfall erhalten.
- Die Auswertung verwendet die aktuelle Kategorienhierarchie. Fehlende, ungültige oder zur Positionsart unpassende Kategorien erscheinen als ungeklärt. Die Auswertung ändert keine Zuordnungen und schreibt keine Datenbankwerte.
- Die Liste ungeklärter Positionen enthält die eindeutige Planpositions-ID für einen Absprung. Klick öffnet die Position im Entwurf zur Bearbeitung; bei freigegebenen Plänen führt er zur Position und erläutert die bestehende Freigabesperre. Es erfolgt keine automatische Rücknahme der Freigabe.

### Dateien
- `category_catalog.py`: Auflösung und Aggregation der aktuellen Kategorien, Positions-ID in ungeklärten Einträgen.
- `panel/planning_ui.js`: Absprung, Freigabehinweis und Gruppendarstellung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankmigration oder Änderung gespeicherter Zuordnungen, Buchungen oder Pläne. Die ergänzte `position_id` im bestehenden WebSocket-Ergebnis ist rückwärtskompatibel. Wegen Backendänderung Home Assistant neu starten und anschließend Frontend/App neu laden.
- Summen der Kategorienauswertung können sich ändern, da bisher ausgelassene Positionen nun korrekt einbezogen werden. Sonstige Plan- und Buchungssummen werden nicht verändert.

### Known limitations
- Darstellung, Absprung und Zahlen in der laufenden HA-Installation sind noch nicht live bestätigt. Ein Offline-Abgleich anhand eines rekonstruierten November-Datensatzes zeigte 1 ungeklärte statt zuvor 26 Positionen; Veränderungen der Live-Daten können dieses Ergebnis ändern.

## 4.4.0-dev.21 – Nicht zugeordnete Planpositionen übersichtlich darstellen

Ausgangsversion: 4.4.0-dev.20.

### Changed
- In Finanzplanung / Monatsplanung wird der bisherige Fließtext der Kategorienauswertung als aufklappbarer Gruppenkopf mit Positionsanzahl dargestellt.
- Die Einträge erscheinen einzeln, alphabetisch sortiert und nach Ausgaben und Einnahmen getrennt; lange Bezeichnungen dürfen umbrechen. Ein Hinweis erläutert, dass die Positionen in der Kategorienauswertung derzeit fehlen.
- Die Gruppe ist zunächst geschlossen und wird bei Aktualisierung oder Monatswechsel wieder geschlossen. Die Gestaltung verwendet die gewählten Kachel- und Gruppenkopffarben.
- Es erfolgt keine Änderung an Kategorienzuordnungen, Auswertung, Planpositionen oder Buchungen; keine Zuordnungsaktion hinzugefügt.

### Dateien
- `panel/planning_ui.js`: Gruppengestaltung, Interaktion und Versionskennung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung, keine Migration, keine Änderung an Schnittstellen. Home Assistant nach Austausch neu starten und Frontend/App neu laden.

### Known limitations
- Darstellung und Bedienung im laufenden Home Assistant einschließlich Hoch- und Querformat sind noch nicht live bestätigt.
- Die Liste beruht weiterhin auf der separaten Zuordnung der Kategorienauswertung. Ein Eintrag bedeutet nicht zwingend, dass die Planposition insgesamt keine Kategorie besitzt.

## 4.4.0-dev.20 – Aktualisieren-Symbol korrigiert

Ausgangsversion: 4.4.0-dev.19.

### Fixed
- Das Aktualisieren-Symbol der Monatsleisten zeigt zwei klar erkennbare Kreispfeile. Das bisherige Symbol wirkte durch seine Pfeilgeometrie wie der Buchstabe G. Die bestehende Aktualisierungsfunktion und Buttonabmessungen bleiben unverändert.

### Dateien
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`: SVG-Pfade und Versionskennungen.
- `panel/unified.js`, `const.py`, `manifest.json`, `month_validation.py`: Versions- und Cachekennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderung an Datenbank, Schnittstellen oder gespeicherten Daten; keine Migration nötig. Home Assistant nach Austausch neu starten und Frontend/App neu laden.

### Known limitations
- Darstellung und Bedienung sind für diese Version in der laufenden HA-Installation noch nicht live bestätigt.

## 4.4.0-dev.19 – Bilanzkachel und Monatssteuerung

Ausgangsversion: 4.4.0-dev.18.

### Changed
- Die beiden bisherigen Bilanzwerte des Abschluss-Headers stehen in einer eigenen, nach Design-Einstellungen eingefärbten Kachel unterhalb des Headers und vor dem Inhalt der jeweiligen Abschlussansicht. Berechnung, Beschriftung und Zustände bleiben unverändert.
- Monatswechsel und Aktualisieren verwenden in Finanzplanung, Monatsvorlage, Monatsübersicht und Abschluss einheitliche, größere SVG-Symbole. Die vorhandenen Aktionen, Beschriftungen, Bedienflächen und Suchfunktionen bleiben erhalten.
- Im Abschluss ist der Bestätigungsbutton beziehungsweise Abschlussstatus weiterhin erreichbar; die Monatsleiste erhält eine eigene Zeile.

### Dateien
- `panel/closing_ui.js`: Bilanzkachel, Headeranordnung, Symbole und Versionskennung.
- `panel/unified.js`: gemeinsame Symbolgröße, Abschluss-Leiste und Versionskennung.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`: Symbole und Versionskennungen.
- `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbank- oder Schnittstellenänderung, keine Migration. Bestehende Buchungen, Konten, Abschlussdaten und Designs bleiben erhalten. Nach Austausch der Integration Home Assistant neu starten und Frontend oder App neu laden.

### Known limitations
- Darstellung in Hoch- und Querformat, Bedienung und Farbkontrast mit den persönlichen Einstellungen sind im laufenden Home Assistant noch nicht live bestätigt.

## 4.4.0-dev.18 – Monatssteuerung und ansichtsbezogene Suche

Ausgangsversion: 4.4.0-dev.17.

### Added
- Suche in Finanzplanung, Monatsvorlage und Abschluss. Sie durchsucht die in der jeweiligen Unteransicht geladenen Einträge einschließlich geschlossener Gruppen und berücksichtigt den aktiven Filter. Treffer führen zur jeweiligen Position; Gruppen werden bei Bedarf geöffnet. Die bestehende Buchungssuche der Monatsübersicht bleibt erhalten.
- Im Abschluss blättern Schaltflächen zum vorherigen und nächsten Monat. Nicht gespeicherte Kontostände werden vor dem Wechsel gemeldet; bei Abbruch bleiben sie erhalten.

### Changed
- Einheitliche Anordnung und Abmessungen für Zurück, Monatsauswahl, Vor, Aktualisieren und Suche in den monatlichen Hauptansichten, auch bei schmalen Displays.
- Die Zinsentwicklung behält ihre unabhängige Jahresauswahl und erhält einen eigenen Suchbutton.

### Dateien
- `panel/unified.js`: gemeinsame Headerformatierung und Suchdialog, Versionskennung.
- `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`: Suchzugänge, Abschluss-Monatswechsel, Versionskennungen.
- `panel/entrypoint.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration; bestehende Daten, Schnittstellen und Designwerte bleiben erhalten. Integration austauschen, Home Assistant neu starten und Frontend/App neu laden.

### Known limitations
- Suche umfasst die aktuell geladenen Daten und den aktiven Filter der jeweiligen Unteransicht. Die Zinsentwicklung bleibt jahresbezogen.
- Mobile Darstellung, Dialoge und Bedienung im laufenden Home Assistant sind noch nicht live bestätigt.

## 4.4.0-dev.17 – Plastische Auswahlmarkierung

Ausgangsversion: 4.4.0-dev.16.

### Changed
- Die aktive Haupt-, Unter- und Hilfsansicht wird als plastische Fläche mit Lichtkante und Schatten hervorgehoben. Die blaue Unterstreichung entfällt.
- Die Fläche nutzt die benutzerdefinierte Buttonfarbe und die dafür berechnete Schriftfarbe; nicht ausgewählte Ansichten bleiben zurückhaltend.

### Dateien
- `panel/unified.js`: Auswahlgestaltung und Versionskennungen.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration; Designwerte bleiben erhalten. Nach Austausch Home Assistant neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung im laufenden Home Assistant, mit verschiedenen Farbschemata und in Hoch- und Querformat sind noch nicht live bestätigt.

## 4.4.0-dev.16 – Kontoaktionen harmonisiert

Ausgangsversion: 4.4.0-dev.15.

### Changed
- Konto bearbeiten: „Verzinsung“ und „Archivieren“ stehen in einer ersten Zeile; „Abbrechen“ und „Kontodaten speichern“ in einer zweiten. Gleiche Abmessungen und Abstände; bei sehr schmalen Anzeigen untereinander.
- Archivieren ist ausgeschrieben; der bestehende Bestätigungsdialog und die Prüfungen bleiben erhalten. Verzinsung und Archivierung lösen kein Speichern des Kontenformulars aus.

### Dateien
- `panel/entrypoint.js`: Schaltflächen und Layout, Versionskennung.
- `panel/unified.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration; bestehende Daten und Designwerte bleiben erhalten. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung auf der laufenden HA in Hoch- und Querformat sind noch nicht live bestätigt.

## 4.4.0-dev.15 – Offene Buchungszuordnungen

Ausgangsversion: 4.4.0-dev.14.

### Changed
- Finanzplanung / Plan-Ist-Vergleich: Offene Buchungszuordnungen als klare Zeilen mit Beschreibung und Datum links sowie offenem Betrag und Zuordnen rechts.
- Lange Beschreibungen brechen um; vorhandene Zuordnung, Daten und Reihenfolge bleiben unverändert.

### Dateien
- `panel/planning_ui.js`: Zeilenanordnung und Versionskennung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Finanzdaten- oder Datenbankänderung; Design bleibt erhalten. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Anzeige und Bedienung auf der laufenden HA im Hoch- und Querformat stehen noch zur Live-Prüfung aus.

## 4.4.0-dev.14 – Positionstitel im Plan-Ist-Abgleich

Ausgangsversion: 4.4.0-dev.13.

### Changed
- Finanzplanung / Plan-Ist-Vergleich: Die Positionsbezeichnung sitzt als Titel im unterbrochenen Rahmen. Lange Namen können umbrechen.
- Status, Kategorie, Plan-Ist-Werte, Fortschrittsbalken, Buchungen und zugehörige Aktionen bleiben erhalten.

### Dateien
- `panel/planning_ui.js`: Positionstitel, Darstellung und Versionskennung.
- `panel/unified.js`, `panel/entrypoint.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderungen an Finanzdaten, gespeicherten Designs oder Datenbankschema. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung auf der laufenden HA im Hoch- und Querformat stehen noch zur Live-Prüfung aus.

## 4.4.0-dev.13 – Positionstitel im Rahmen

Ausgangsversion: 4.4.0-dev.12.

### Changed
- Monatsübersicht / Buchungen nach Kategorie: Positionsbezeichnung sitzt als Titel im unterbrochenen Kachelrahmen. Lange Bezeichnungen dürfen umbrechen.
- Titel und Kopfzeile klappen dieselbe Position auf bzw. zu; Beträge, Fortschrittsbalken und Buchungsaktionen bleiben erhalten.

### Dateien
- `panel/entrypoint.js`: Positionsdarstellung und Versionskennung.
- `panel/unified.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration; gespeicherte Designwerte bleiben erhalten. Nach Austausch Home Assistant neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung auf der laufenden HA im Hoch- und Querformat stehen noch zur Live-Prüfung aus.

## 4.4.0-dev.12 – Subheader harmonisiert

Ausgangsversion: 4.4.0-dev.11.

### Changed
- Einheitliche Typografie, Hilfesymbol, Abstände sowie Dimensionen von Monats- und Aktionsschaltflächen in Stammdaten, Monatsübersicht, Finanzplanung, Monatsvorlage und Abschluss.
- Ansichtsauswahl durchgängig im zweispaltigen Raster. Der Abschluss behält seine zusätzlichen Werte und Abschlussfunktion.
- Kompakte Größen für schmale Displays; bestehende Navigation, Scroll- und Dialoglogik bleibt erhalten.

### Dateien
- `panel/unified.js`: gemeinsamer Subheaderstil und dynamische Einbindung.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`: gemeinsame Stilregeln und Versionskennungen.
- `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbank- oder Designmigration. Home Assistant neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung im laufenden Home Assistant sowie Hoch- und Querformat sind noch nicht live bestätigt.

## 4.4.0-dev.11 – Kontengruppen harmonisiert

Ausgangsversion: 4.4.0-dev.10.

### Changed
- Kontenverwaltung: farbiger Gruppenkopf füllt die Kachelbreite, mit gleichmäßigem Texteinzug und einheitlicher Plus-/Minus-Schaltfläche. Der Leerraum um den Kopf entfällt.
- Aufgeklappt bleiben die Konten innerhalb der vorhandenen Kachel; Abstände und Tastaturfokus sind berücksichtigt. Bestehende Gruppen- und Kontofunktionen bleiben unverändert.

### Dateien
- `panel/entrypoint.js`: Layout der Kontoinhabergruppen und Versionskennung.
- `panel/unified.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration. Gespeicherte Designwerte bleiben erhalten. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Darstellung und Bedienung im laufenden Home Assistant, im Hoch- und Querformat, noch nicht live bestätigt.

## 4.4.0-dev.10 – Flächen und Schriftkontraste

Ausgangsversion: 4.4.0-dev.9.

### Fixed
- Einfache Listen-, Buchungs- und Zinszeilen übernehmen wieder den Hintergrund der übergeordneten Fläche; die zusätzliche Färbung und Trennlinie hinter Planungs-Gruppenköpfen entfällt.
- Die dritte Kachelfarbe bleibt für eigenständige verschachtelte Kacheln verfügbar.
- Schriftfarben und ausgewählte semantische Farben werden passend zum jeweiligen Flächenhintergrund berechnet. Sichtbare Statusfarben bleiben nach Möglichkeit erhalten und werden für bessere Lesbarkeit angepasst.

### Dateien
- `panel/unified.js`: Flächenzuordnung, adaptive Kontrastfarben und Versionskennungen.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderungen an Finanzdaten, Datenbank oder gespeicherten Designwerten. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Live-Prüfung in Home Assistant und bei unterschiedlichen Themes, Farbpaletten, Hoch- und Querformat steht aus.

## 4.4.0-dev.9 – Subheader harmonisiert

Ausgangsversion: 4.4.0-dev.8.

### Changed
- Subheader und Ansichtsauswahl als kompakte, einheitlich eingerahmte Fläche mit der gewählten Subheaderfarbe; Abstand unter der Ansichtsauswahl reduziert.
- Abschluss: Bilanz und Planabweichung nebeneinander, Monatswahl und Aktualisieren auf einer eigenen, rechtsbündigen Zeile. Bei schmalem Display wird der Abschlussbutton separat angeordnet.
- Bestehende Navigation, Sticky-Verhalten und Designzuordnungen bleiben erhalten. Später eingefügte Sticky-Regeln verwenden ebenfalls die gewählte Subheaderfarbe.

### Dateien
- `panel/unified.js`: einheitliche Rahmengestaltung und Sticky-Farbkorrektur.
- `panel/closing_ui.js`: Anordnung der Abschlusswerte und Bedienelemente.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderung an Finanzdaten oder gespeicherten Designs. Nach Austausch Home Assistant neu starten und Frontend neu laden.

### Known limitations
- Visuelle Prüfung in Home Assistant, insbesondere Hoch- und Querformat, steht aus.

## 4.4.0-dev.8 – Farbmatrix

Ausgangsversion: 4.4.0-dev.7.

### Changed
- Design: sechs individuell wählbare Palettenfarben, zusätzlich per Hex-Code editierbar; Zuordnung je Element über Optionsfelder in einer Matrix.
- Wird eine Palettenfarbe geändert, ändern sich alle zugeordneten Elemente. Vorschau berücksichtigt Entwürfe vor dem Speichern.
- Benutzerbezogene Palette und Zuordnungen werden dauerhaft gespeichert. Bisherige Einstellungen bleiben unverändert; bei mehr als sechs unterschiedlichen Altfarben behalten nicht zugeordnete Elemente ihre individuelle Farbe, bis eine Auswahl erfolgt.

### Dateien
- `design_settings.py`: Validierung, Kompatibilität und Speicherung von Palette und Zuordnungen.
- `panel/entrypoint.js`, `panel/unified.js`: Matrix, Vorschau und Designmodell.
- `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Finanzdatenbankänderung; ältere Designwerte werden beim Lesen verlustfrei ergänzt und erst beim Speichern aktualisiert. Neustart und Frontend-Neuladen erforderlich.

### Known limitations
- Live-Prüfung auf HA einschließlich Hoch- und Querformat steht aus.

## 4.4.0-dev.7 – Erweiterte Design-Einstellungen

Ausgangsversion: 4.4.0-dev.6.

### Added
- Individuelle Farben für drei Kachelebenen, Buttons, Subheader/Ansichtsauswahl und Gruppenköpfe sowie Verlauf; Vorschau zeigt die Ebenen.
- 20 wählbare Schriftfamilien inklusive allgemeiner Systemfamilien. Verfügbarkeit hängt vom Gerät ab; Ersatzschrift möglich.

### Changed
- Bestehende persönliche Einstellungen bleiben erhalten. Neu eingeführte Farbebenen übernehmen beim ersten Laden die bisherige Kachelfarbe; gespeichert werden sie beim nächsten Speichern.
- Schriftfarbe wird für jede Fläche abhängig von ihrer Farbe gewählt.

### Dateien
- `design_settings.py`: Validierung und lesende Übernahme früherer Designwerte.
- `panel/unified.js`, `panel/entrypoint.js`: Farbzuordnung, Vorschau und Auswahl.
- `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Finanzdatenbank unverändert. Bestehende Benutzerdesigns werden beim Lesen ergänzt, ohne sie zu überschreiben. Nach Austausch HA neu starten und Frontend neu laden.

### Known limitations
- Live-Prüfung in Home Assistant und in individuellen Themes auf verschiedenen Geräten steht aus.

## 4.4.0-dev.6 – Startfehler nach Design-Erweiterung korrigiert

Ausgangsversion: 4.4.0-dev.5 (installierter Stand anhand der Komponentenkennung und des HA-Protokolls geprüft).

### Fixed
- Initialisierung der Designfarben erfolgt nach der Erzeugung des Custom Elements. Dies behebt den im HA-Protokoll gemeldeten Browserfehler `NotSupportedError` und die dadurch nicht ladende Oberfläche.
- Gespeicherte benutzerbezogene Designwerte werden weiterhin beim Laden berücksichtigt.

### Geänderte Dateien
- `panel/unified.js`: Initialisierungszeitpunkt und Komponenten-/Cachekennungen.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `manifest.json`, `const.py`, `month_validation.py`: Komponenten- und Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration; zuvor gespeicherte persönliche Designwerte bleiben bestehen. Home Assistant neu starten und Frontend neu laden.

### Known limitations
- Prüfung in der laufenden Home-Assistant-Installation und im realen Browser steht noch aus.

## 4.4.0-dev.5 – Persönliches Design

Ausgangsversion: 4.4.0-dev.4.

### Added
- Stammdaten → Design: Schriftart, Kachelfarbe und zwei Farben für den Hintergrundverlauf mit Vorschau, Standardwerten und Speichern.
- Persönliche Speicherung je authentifiziertem Home-Assistant-Benutzer, geräteübergreifend; WebSocket validiert erlaubte Schriftarten und Farbwerte.

### Changed
- Deutlich sichtbarer, dunklerer Standardverlauf mit geringerer Differenz zu den Kacheln; Farben und Schrift in den Finance-Tracker-Bereichen zentral angewendet.
- Schrift- und Kontrastfarben werden aus der Kachelfarbe abgeleitet.
- Neue Versions- und Cachekennungen.

### Dateien
- `design_settings.py`, `__init__.py`: benutzerbezogene Speicherung und WebSocket.
- `panel/unified.js`, `panel/entrypoint.js`: Designverwaltung, Vorschau und Ansichten.
- `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`, `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Änderung der Finanzdatenbank. Die persönlichen Design-Einstellungen werden separat in Home Assistant gespeichert. Neustart und Frontend-Neuladen erforderlich.

### Known limitations
- Live-Test auf der Installation, in Hoch- und Querformat und mit verschiedenen Farben und Geräten steht aus. Nicht installierte Schriftarten werden vom Browser durch Ersatzschriften dargestellt.

## 4.4.0-dev.4 – Heller Hintergrundverlauf

Ausgangsversion: 4.4.0-dev.3 (vollständiges Archiv; installierte Komponentenkennung geprüft).

### Changed
- Der Hintergrund hinter den Kacheln ist in allen Finance-Tracker-Ansichten mit einem einheitlichen hellen Blau-Grau-Verlauf gestaltet.
- Bestehende Kachel-, Dialog-, Navigations- und Kopffarben bleiben erhalten; freistehende Überschriften und Fehlermeldungen im Abschluss sind auf dem hellen Hintergrund lesbar.
- Manifest, Komponentenkennungen und Cache-Versionen auf dev.4 abgestimmt.

### Geänderte Dateien gegenüber dev.3
- `panel/unified.js`: zentraler Hintergrundstil und Versionskennungen.
- `panel/entrypoint.js`, `panel/planning_ui.js`, `panel/templates_ui.js`, `panel/closing_ui.js`: Anwendung des Hintergrundstils und Komponentenkennungen.
- `manifest.json`, `const.py`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Versionsdokumentation.

### Migration / Compatibility
- Keine Datenbankänderungen oder Migration. Integration austauschen, Home Assistant neu starten, Frontend neu laden.

### Known limitations
- Darstellung und Bedienung auf der tatsächlichen Installation, im Hoch- und Querformat sowie in individuellen Themes sind noch live zu prüfen.

## 4.4.0-dev.3 – Oberfläche und Datumsanzeigen harmonisiert

Ausgangsversion: 4.4.0-dev.2 (bereitgestelltes vollständiges Archiv).

### Changed
- Aktionen mit dezenterem dreidimensionalem Effekt; Gruppenüberschriften und Navigation bleiben flach. Aktive Ansicht mit schmalem Akzent, andere Ansichten besser lesbar.
- Buchungszeilen im Plan-Ist-Bereich: Titel und Betrag sowie Datum und Aktionen einheitlich ausgerichtet, kompakter Aktionsbereich mit mobilem Umbruch.
- Einheitliche Vektorsymbole für Bearbeiten und Stornieren/Löschen in den betroffenen Ansichten.
- Sichtbare Buchungsdaten in der Monatsansicht, Planung und Suche im Format TT.MM.; Zins- und Historienansichten mit Jahresbezug behalten TT.MM.JJJJ. Eingaben, API und gespeicherte Daten bleiben im ISO-Format.
- Manifest, Komponentenkennungen und Cache-Versionen auf dev.3 aktualisiert.

### Geänderte Dateien gegenüber dev.2
- `panel/unified.js`: gemeinsamer Stil, Datumsformatierung, Suche, Version.
- `panel/entrypoint.js`: Buchungszeilen, Datum und Symbole; `panel/planning_ui.js`: Datum und Symbole; `panel/templates_ui.js` und `panel/interest_ui.js`: Symbole.
- `panel/closing_ui.js`: Anzeige des Verlaufszeitpunkts und Komponentenkennung; `const.py`, `manifest.json`, `month_validation.py`: Versionskennungen.
- `CHANGELOG.md`, `RELEASE_NOTES.md`, `DASHBOARD_SETUP.md`: Dokumentation.

### Migration / Compatibility
- Keine Datenbankänderung und keine Migration. Nach Austausch der Integration Home Assistant neu starten und das Frontend neu laden.

### Known limitations
- Live-Prüfung auf der Home-Assistant-Installation einschließlich Hoch- und Querformat steht noch aus.

## 4.4.0-dev.2 – Schaltflächen harmonisiert

Ausgangsbasis: 4.4.0-dev.1 (bereitgestelltes vollständiges Archiv).

### Changed
- Aktions- und Dialogschaltflächen erhalten einen einheitlichen räumlichen Licht- und Schatteneffekt sowie einen gedrückten Zustand. Bestehende Farben, Abmessungen und Funktionen bleiben erhalten.
- Haupt- und Unteransichten sowie Hilfekapitel sind als flachere Auswahlflächen mit markierter aktiver Ansicht gestaltet.
- Version, Komponentenkennungen und Cache-Schlüssel auf dev.2 abgestimmt.

### Migration / Compatibility
- Keine Datenbankänderung oder Migration. Home Assistant nach Austausch der Integration neu starten; Frontend anschließend neu laden.

### Known limitations
- Darstellung und Bedienung auf der tatsächlichen Home-Assistant-Installation sind noch live zu prüfen.

## 4.4.0-dev.1

Ausgangsstand ist das bestätigte Archiv `finance_tracker_4_3_1-dev.12.zip`.

- **Added** — Kontoverzinsung mit datierten Konditionen, Berechnungs- und Gutschriftintervallen, Zielkonto, Einnahmenkategorie und optionaler Sparrate.
- **Added** — Serverseitiges Zinsmodell für Ist, freigegebene Monatsplanung und unabhängige Hochrechnung. Die Finanzplanung zeigt den erwarteten Ertrag und berücksichtigt ihn als Prognosewert. Bereits geplante Zinseinnahmen lassen sich eindeutig als Planbezug hinterlegen.
- **Added** — Zinsentwicklung mit Jahres- und Inhaberfilter, Brutto-/Nettowerten und kumuliertem Jahresverlauf. Freistellungsplanung je Jahr, steuerlicher Zuordnung und Bank mit optionaler Erfassung weiterer Kapitalerträge.
- **Added** — Prüfung und manuelle Bestätigung von Einzel- und Tagesgutschriften einschließlich Wertstellungsdaten, Steuern und Zuordnung bereits gebuchter Gutschriften. Änderungen und Stornos laufen über den Buchungseditor und Ledger. Der Kontenabgleich zeigt Zinsen rein informativ.
- **Changed** — Die integrierte Hilfe erklärt Einrichtung und Bedienung. Dashboard- und Sidebar-Module verwenden dieselbe Frontend-Version.
- **Migration** — Beim HA-Start legt SQLite additive Tabellen für Konfiguration, Konditionen, Planbezüge, Gutschriften und Freistellungsplanung an. Wiederholte Migrationen sind idempotent. Bestehende Ledger- und Planzeilen bleiben bei der Migration erhalten. Alle Bestandskonten starten ohne aktivierte Verzinsung.
- **Compatibility** — Update über den vollständigen Integrationsordner. Danach HA neu starten und die Oberfläche neu laden.
- **Known limitations** — Zinsmodelle sind auf Guthabenzinsen ausgelegt. Wertstellungen folgen den erfassten Buchungsdaten und kalendarischen Gutschriftsterminen. Individuelle Bank-Rundung, abweichende Bankarbeitstage und künftige Steuerabzüge sind bei der Bestätigung zu berücksichtigen. Die Freistellungsplanung verwendet die aktuellen Inhaber- und Bankstammdaten. Planbezüge für bereits separat budgetierte Zinsen werden ausdrücklich je Monat hinterlegt.

## 4.3.1-dev.12

- Fixed: Prüfungslisten mit festem Raster, einzeiligem Titel, rechtsbündigem Betrag, konstantem Status und gleich großen MDI-Aktionen.
- Fixed: Buchungsdatum im Format TT.MM.JJJJ. Vollständiger Titel bleibt im Detaildialog verfügbar.
- Migration: keine; Backend und Aktionslogik unverändert.
- Prüfung: JavaScript-Syntax und Archivstruktur; Live-HA-Test ausstehend.

## 4.3.1-dev.11

- Changed: fixed 54px account rows, consistent controls, compact summary grid, saved-balance progress and full names in expanded details.
- Changed: shared spacing for findings and simulation.
- Migration: none; closing logic and interfaces unchanged.

## 4.3.1-dev.10

- Changed: compact reconciliation, grouped findings, consistent simulation layout.
- Fixed: provisional header balance with incomplete reconciliation.
- Migration: none.
- Known limitations: browser and live regression testing pending.

## 4.3.1-dev.9

- Compact account reconciliation, per-owner sequential saving and persistent expanded groups.
- Structured read-only simulation; planned and actual net transfers included, incomplete account assignments disclosed.
- No schema migration. Live UI and save flow require validation.

## 4.3.1-dev.8

- Fixed: Namenskonflikt zwischen contextlib.closing und lokalem Abschlussdatensatz in der Monatsvalidierung. Keine Schemaänderung.

## 4.3.1-dev.7

- Added: owner-scoped closing and read-only simulation using existing account closing records.
- Fixed: closing navigation separator and spacing.
- Compatibility: no schema migration; unassigned plan positions excluded from owner plan totals; existing closing correction behavior retained.

## 4.3.1-dev.6

- Gemeinsame aktive Plan-Ist-Abfrage für Lastschriftlauf und Monatsprüfung.
- Bereinigung beim Start vor Scheduler abwarten; Diagnose mit Laufzeitrevision und Zuordnungsanzahl.
- Keine Schemaänderung; keine Buchungsmigration. Live-Widerspruch noch zu verifizieren.

## 4.3.1-dev.5 (Entwicklungsstand)

- Fixed: Bereits zugeordnete Lastschriften vor Kontovalidierung überspringen; Doppelbuchungsschutz unverändert.
- Migration: Beim Start und täglichen Lauf vollständig gedeckte Fehler des aktuellen Monats bereinigen; fehlende Vorlagen-Plan-Konten nur bei eindeutiger Übereinstimmung mit Lastschrift und Buchungen ergänzen. Keine Buchungsänderungen oder Schemaänderungen.
- Known limitations: Teilzuordnungen und widersprüchliche Konten werden nicht automatisch repariert. Live-Test ausstehend.

## 4.3.1-dev.4 (Entwicklungsstand)

- Changed: Installationsarchiv bereinigt; 21 separate historische Entwicklungs-Changelogs entfernt.
- Compatibility: keine Änderung an Fachlogik, Schnittstellen oder Datenbankschema; zentrale Historie und Dashboard-Fallback erhalten.
- Known limitations: Live-Validierung der automatischen Dashboard-Neuanlage weiterhin offen.

## 4.3.1-dev.3 (Entwicklungsstand)

- Added: Administrator-Aktion „Dashboard einrichten“ im Hilfe-Dialog.
- Fixed: gemeinsame Einrichtungssperre pro Frontend-Version und Abgleich mit ausgelieferter Manifest-Version.
- Compatibility: bestehende Dashboards unverändert; keine Datenmigration.
- Known limitations: Storage-Modus erforderlich; bei teilweise angelegtem Dashboard manuelle Prüfung; Live-Neuanlage noch offen.

## 4.3.1-dev.2 (Entwicklungsstand)

Ausgangsbasis: 4.3.1-dev.1.

### Fixed
- Dashboard-Einrichtung auch im nativen Dashboard-Modus; keine Pflicht für hass.panels.
- Bis zu drei Versuche mit Wartezeit, Freigabe der Ausführungssperre nach Fehlern und Browserdiagnostik.
- Bestehende Dashboards werden weiterhin nicht überschrieben; keine Datenmigration.
### Known limitations
- Admin-Aufruf erforderlich; bei teilweise angelegtem Dashboard manueller Fallback. Live-Test ausstehend.

## 4.3.1-dev.1 (Entwicklungsstand)

### Added
- Administrative Dashboard-Ersteinrichtung beim Öffnen des bisherigen Finance-Panels über native Lovelace-WebSocket-Befehle.
- Automatische Ressourcenanlage bzw. Aktualisierung einer vorhandenen Finance-Tracker-Ressource.
### Compatibility
- Bestehende Dashboards bleiben unangetastet; neue Dashboards zunächst nur für Administratoren sichtbar.
- YAML-Ressourcenmodus und Fehler: manueller Fallback; keine direkten Storage-Dateizugriffe.
- Keine Datenbankmigration. Persönliches Standard-Dashboard bleibt Benutzerentscheidung.
### Known limitations
- Erster Aufruf als Administrator erforderlich; keine Anlage allein durch HACS-Download.
- Gleichzeitige Einrichtung in unterschiedlichen Browsern nicht vollständig atomar; bei Fehler nach Dashboard-Anlage manuelle YAML-Übernahme erforderlich.

# Finance Tracker v4.3.0

Ausgangsbasis: 4.3.0-dev.4 (vom Anwender live freigegeben). Vorheriges offizielles Release: 4.2.2.

## Added
- Native HA-Dashboard-Integration mit vier Panel-Ansichten: Monatsübersicht, Finanzplanung, Stammdaten und Abschluss. Als persönliches Standard-Dashboard auswählbar.
- Custom Card `custom:finance-tracker-card`, Dashboard-Vorlage und Installationsanleitung.
- HA-Ereignis `finance_tracker_direct_debit` (Schema 1) für erfolgreiche und blockierte automatische Lastschriftbuchungen; Versand nach Datenbank-Commit, unveränderte Fehler werden nicht erneut gemeldet.
- Stammdaten / Benachrichtigungen: globale Freigaben für beide Ereignistypen, standardmäßig aktiv. Änderung nur durch Administratoren; Empfängersteuerung über externe HA-Automationen.

## Changed
- Native Navigation ersetzt den eigenen Main-Header im Dashboard-Modus; Hilfe im Inhaltsheader. Gemeinsamer Frontend-Core je Benutzer und Dashboard, interne Absprünge synchronisieren den URL-Pfad.
- Standardpfad `dashboard-finanzen`; bisheriges Sidebar-Panel bleibt verfügbar.
- Manifest, Komponentenkennungen und Cache-Referenzen auf 4.3.0 harmonisiert.

## Fixed
- Dashboard-Header: korrekte Grid-Zuordnung für Titel, Hilfe und Monatssteuerung nach Ausblenden des Sidebar-Buttons; verhindert buchstabenweisen Titelumbruch.

## Migration
- Keine zusätzliche SQLite-Migration gegenüber 4.2.2. Die Datei `finance/notification_settings.json` wird bei erster Änderung automatisch angelegt. Bestehende Daten bleiben erhalten; Backup vor Update empfohlen.

## Compatibility
- HA-Neustart und Frontend-Neuladen erforderlich. Dashboard optional; keine automatische Änderung der HA-Konfiguration.
- Dashboard-Ressource bei bestehenden Entwicklungsinstallationen auf `/api/finance_tracker/ui/main.js?v=4_3_0` ändern. Details in DASHBOARD_SETUP.md.
- Keine fest hinterlegten Empfänger; externe Automationen sind separat einzurichten.

## Known limitations
- Native HA-Header und Overlays unterliegen dem HA-Frontend. Ungespeicherte Editoren werden beim Hauptansichtswechsel wie bisher verworfen.
- Ereignisversand ohne dauerhafte Outbox: Prozessabbruch nach Commit kann ein Ereignis verlieren. Bei unlesbaren Benachrichtigungseinstellungen wird der Versand unterdrückt. Weitere Ereignistypen sind nicht implementiert.

## Validation
- Entwicklungsstand dev.4 durch Anwender live freigegeben. Release-Aufbereitung ausschließlich Versionierung und Dokumentation; finaler Release-Build noch nicht live getestet.

---

## 4.3.0-dev.4 – Dashboard-Header Hotfix

- Fixed: explizite Grid-Zuordnung für Titel, Hilfe und Monatssteuerung nach Ausblenden des Sidebar-Buttons; nur Dashboard-Modus.
- Changed: Standardpfad dashboard-finanzen und Cache-Version.
- Migration: keine; Backend unverändert. Browser-/Live-Prüfung ausstehend.

## 4.3.0-dev.3 – Native Dashboard-Ansichten (Entwicklung)

- Added: `custom:finance-tracker-card` und Dashboard-Vorlage `dashboard.yaml` mit vier nativen Panel-Views.
- Changed: Dashboard-Modus blendet den eigenen Main-Header und die redundanten Sidebar-Buttons aus; Hilfe im jeweiligen Inhaltsheader. Gemeinsamer Frontend-Core pro Benutzer und Dashboard; interne Absprünge synchronisieren die native URL.
- Compatibility: bisheriges Sidebar-Panel bleibt erhalten; Backend, WebSocket-Verträge, Push und Datenbank unverändert. Keine Migration.
- Installation: Integration ersetzen, HA neu starten, Lovelace-Ressource `/api/finance_tracker/ui/main.js?v=4_3_0_dev3` als JavaScript-Modul registrieren. Dashboard mit URL-Pfad `finanzen` erstellen und `dashboard.yaml` im Rohkonfigurationseditor einfügen. Als Standard-Dashboard im Benutzerprofil auswählen. Keine automatische Änderung der HA-Konfiguration.
- Known limitations: native HA-Header und Overlay-Verhalten, View-Lifecycle, interne Absprünge und mobile Darstellung müssen live getestet werden. Wie im bisherigen Panel werden ungespeicherte Editoren beim Hauptansichtswechsel verworfen. Keine Veröffentlichung vor Live-Freigabe.

## 4.3.0-dev.2 – Benachrichtigungseinstellungen

- Added: Stammdaten / Benachrichtigungen, zwei persistente globale Ereignisfreigaben, WebSocket `finance_tracker/notifications`.
- Changed: Lastschrift-Ereignisse werden vor Versand anhand der Freigaben gefiltert; beide standardmäßig aktiv.
- Compatibility: Nur Administratoren dürfen Einstellungen ändern; Empfängersteuerung bleibt extern. Keine Änderung der Buchungslogik oder SQLite-Struktur.
- Migration: JSON-Datei `finance/notification_settings.json` wird bei erster Änderung atomar angelegt.
- Known limitations: Weitere Ereignistypen noch nicht implementiert; bei unlesbaren Einstellungen wird Versand unterdrückt. Live-UI und reale Lastschrift noch zu prüfen.

## 4.3.0-dev.1 (development, not released)

- Added: `finance_tracker_direct_debit` HA event, schema_version 1, status posted/blocked, month, position_id, name, kind, amount_cents (absolute), booked; transaction_id for success, reason for blocked.
- Changed: emit only after SQLite commit; identical persisted failure reasons are not emitted again until resolved or changed. Both scheduled and manual automatic runs use the same path. One event per plan position, including transfers.
- Compatibility: no schema migration, no changes to websocket response or posting eligibility. No hardcoded recipients. Event data is available on the local HA event bus; configure access and notification recipients appropriately.
- Known limitations: best-effort event delivery, no durable outbox; process interruption after commit may lose an event. No live validation yet. Notification settings and batch summaries are deferred.
- Frontend: versioned element names and module cache keys updated; no layout changes.

# Finance Tracker 4.2.2

Basis: 4.2.1-dev.6 (live bestätigt); vorherige offizielle Version 4.2.0.

## Added
- Kategorieentwicklung: getrennte Einnahmen- und Ausgabendiagramme, 36 Monate in drei Kalenderjahren, maximal 12 ausgewählte Monate, horizontales 6×2-Raster, Jahreszahl im Januar, Kategorienfilter im 3-Spalten-Raster.
- Visuelles Anwenderhandbuch mit fünf Kapiteln, Workflows, Symbolen und Beispielen; responsive Navigation.

## Changed
- Drei standardmäßig geschlossene Kacheln: Kategorieentwicklung, Monatsbilanz, Monatsvergleich.
- Dynamische Achsenteilung in Vielfachen von 100 EUR; linksbündige Farbpunkte und zentrierte Beschriftungen.
- Redundante Jahresanzeige und Navigationspfeile oberhalb des Monatsrasters entfernt; Wischen und jahresbezogene Sammelauswahl bleiben erhalten.

## Fixed
- Lokale Diagrammaktualisierung bei Kategorie- und Monatsauswahl statt vollständigem Panel-Neuaufbau.

## Migration / Compatibility
- Keine zusätzliche Datenbankmigration; additive lesende Zeitreihenabfrage. HA-Neustart und Frontend-Neuladen erforderlich.

## Known limitations
- Historische Kategorien werden nach aktueller Hierarchie gruppiert. Abgeschlossene Monate zeigen Ist, sonst Plan. Fehlende Monate bleiben Lücken.
- Letzte Entfernung der redundanten Jahresanzeige noch nicht live bestätigt.

---

# 4.2.1-dev.2
Basis: bestätigtes Archiv 4.2.1-dev.1.
Changed: nahezu bildschirmfüllendes Anwenderhandbuch, fünf exklusive Kapitel, Hauptnavigation 2×2, ein scrollbarer Inhaltsbereich, Querformat-Seitennavigation, Tastaturbedienung und Fokusführung.
Added: visuelle Workflows, Beispielsalden, Plan-Ist-Balken, SVG-Kategorietrend, Monatsraster, Archivierungsentscheidung und Symbolreferenz. Alle Beispiele fiktiv.
Migration: keine; keine Änderung an Backend-Fachlogik, Daten oder Schnittstellen.
Compatibility: HA-Neustart und Frontend-Neuladen wegen Komponentenkennung.
Known limitations: Browser-/Mobil- und Live-Test ausstehend.

---

# 4.2.1-dev.1
Basis: vollständiges Referenzarchiv 4.2.0.
Added: Jahresbezogene Oberkategorien-Zeitreihe, getrennte Einnahmen/Ausgaben, 6×2 Monatswahl, Legendenfilter.
Changed: Beide vorhandenen Entwicklungskacheln klappbar, neue Kachel zuerst und geöffnet. Aktualisierung setzt Kachelzustand zurück. Auswahl bleibt innerhalb des Jahres erhalten.
Data: Abschlusswerte für vollständig abgeschlossene historische Monate, sonst Plan einschließlich Überlagerungen, Ausschlüssen und Vorlagen. Umbuchungen ausgeschlossen. Fehlende Monate bleiben Lücken. Historische Kategorien werden nicht nach Archivstatus gefiltert; aktuelle Hierarchie maßgeblich.
Migration: keine, ausschließlich lesender Zugriff; WebSocket-Antwort additiv erweitert.
Compatibility: HA-Neustart und Frontend-Neuladen erforderlich; Komponenten- und Cache-Kennungen harmonisiert.
Known limitations: Browser-/Mobil- und Live-Test ausstehend; historische Hierarchieänderungen werden nicht rückwirkend versioniert.

---

# Finance Tracker 4.2.0

## Added / Changed
- Kategorien: referenzsicheres Löschen, Archivierung und Reaktivierung.
- Einheitliche Buchungseditoren und Plan-Ist-Zuordnung; Aktionsbuttons in Prüfbefunden und Historie.
- Kontostände, Historienfilter und überarbeitete Monatsabschlussansichten.
- Kategorienlayout: feste rechtsbündige Aktionsspalten, 32 px Symbolbuttons, umbrechende Namen.

## Version harmonization
- Basis: bereitgestelltes vollständiges Archiv 4.1.5 mit DEV10 und Kategorienlayout-Fix. Manifest, Komponentenkennungen und Cache-Referenzen auf 4.2.0 harmonisiert; keine zusätzliche funktionelle Änderung.

## Migration
Die Archivtabelle wird automatisch angelegt. Backup vor Aktualisierung empfohlen.

## Validation
Statische Python- und JavaScript-Prüfung; kein vollständiger Live-Regressionstest der finalen Version.

---

# Finance Tracker 4.1.4

## Added
- Aufklappbare Lastschriftdiagnose unter Buchungen & Konten → Änderungen.
- Kontogruppierung nach Inhaber, Bank und Konto mit getrennten Summen für Einnahmen, Ausgaben und Umbuchungen.

## Changed
- Neue Monatsentwürfe ausschließlich aus aktuellen Monatsvorlagen; individuelle Ergänzungen bleiben möglich.
- Versionsanzeige aus dem Manifest.

## Fixed
- Konto- und Kategoriezuordnungen von Vorlagenpositionen beim erneuten Laden.
- Konsistente Übernahme von Lastschriftmerkmalen in Monatsentwürfe.
- Anzeige beider Umbuchungsseiten und Bearbeitung nicht zugeordneter Buchungen.
- Reduzierte Schema-Schreibzugriffe bei Leseoperationen.

## Migration
Keine manuelle Datenbankmigration. Bestehende Pläne und Buchungen bleiben erhalten.

## Compatibility
Home Assistant 2026.11; Neustart und Frontend-Neuladen erforderlich. Alle Module gemeinsam aktualisieren.

## Known limitations
Historische Lastschriftkonflikte werden nicht automatisch bereinigt. Bestehende Monatspläne werden nicht rückwirkend aus Vorlagen aktualisiert.

# 4.2.1-dev.3
Basis: 4.2.1-dev.2 (bestätigt).
- Kategorieentwicklung: drei Kalenderjahre, maximal zwölf ausgewählte Monate, horizontales 6×2-Raster mit Jahresmarkierung und Pfeilen. Jahresbezogene Sammelauswahl respektiert das globale Limit.
- Kategorienfilter: drei Spalten, 42 px bisherige Mindesthöhe, zweizeilige Beschriftung.
- Kategorieentwicklung, Monatsbilanz, Monatsvergleich: standardmäßig geschlossen; Hilfe aktualisiert.
- Backend: ausschließlich lesende Erweiterung des Zeitfensters; keine Migration. Bestehende Plan-/Abschlusslogik unverändert.
- Versionierung: Manifest, const und fünf Panelmodule harmonisiert.

## 4.2.1-dev.4

Fixed: Category filters update only the affected chart, retaining button focus, card state and month selector position. Empty charts retain the same SVG dimensions. No backend or database changes. Live validation pending.

## 4.2.1-dev.5

Basis: 4.2.1-dev.4. Kategorieentwicklung: dynamische Y-Achse mit Teilungen in Vielfachen von 100 EUR, mindestens 100 EUR Obergrenze; negative Werte bleiben sichtbar. Kategoriebuttons: feste linke Farbpunktspalte, zentrierter Text, unveränderte 42 px Höhe. Scrollstabilisierung unverändert. Manifest und Panelkennungen harmonisiert. Keine Backend-Fachlogik oder Migration. Live-Test ausstehend.

## 4.2.1-dev.6

- Fixed: month selection and bulk actions update only plots, checkbox states and selection labels; no full panel render.
- Changed: removed redundant year navigation arrows; horizontal scrolling and year label remain.
- Migration: none. Backend unchanged. Live scroll verification pending.
