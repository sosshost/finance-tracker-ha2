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
