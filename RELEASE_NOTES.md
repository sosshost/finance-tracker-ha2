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
