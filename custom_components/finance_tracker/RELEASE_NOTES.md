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
