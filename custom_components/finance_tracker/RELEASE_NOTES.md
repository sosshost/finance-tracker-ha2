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
