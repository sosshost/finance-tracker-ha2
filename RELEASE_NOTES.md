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
