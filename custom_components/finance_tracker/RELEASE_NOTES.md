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

