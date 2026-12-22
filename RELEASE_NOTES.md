# Finance Tracker 4.5.2

Stabile Version auf Basis von 4.5.2-dev.35. Änderungen seit 4.5.1.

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
