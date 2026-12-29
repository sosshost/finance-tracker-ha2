# Dashboard-Einrichtung – Finance Tracker 4.6.1

1. Integration vollständig installieren und HA neu starten. Bei Neuinstallation Integration unter Einstellungen / Geräte & Dienste hinzufügen.
2. Als HA-Administrator einmal das bisherige Sidebar-Panel „Finance“ oder das native Dashboard öffnen. Im Storage-Modus werden die JavaScript-Ressource und, falls der Standardpfad frei ist, das Dashboard „Finanzen“ mit vier Hauptansichten und vier Unteransichten automatisch eingerichtet.
3. App/Browser neu laden. Das neue Dashboard ist zunächst nur für Administratoren sichtbar; gewünschte Sichtbarkeit über HA-Dashboard-Einstellungen konfigurieren. Persönliches Standard-Dashboard im Benutzerprofil auswählen.

Eine einzelne vorhandene Finance-Tracker-Ressource wird aktualisiert. Im vorhandenen Storage-Dashboard werden fehlende Ansichten Entwicklung, Design und Buchungen ergänzt, wenn deren Pfade frei sind. Standardansichten mit unveränderter Einzelkarten-Konfiguration werden umbenannt; Monatsabschluss, Einstellungen, Jahresplanung · Abschlüsse und Design werden als HA-Unteransichten geführt. Die neue Buchungsansicht wird nach Monat eingefügt und übernimmt dessen Sichtbarkeit. Eigene Titel, Karten, Sichtbarkeiten und andere Dashboard-Einstellungen bleiben erhalten. Die bestehenden URL-Pfade bleiben unverändert. Die neu ergänzte Design-Ansicht übernimmt die Sichtbarkeit aus der Monatsübersicht (ersatzweise Stammdaten); Auswertungen verwendet wie bisher die Stammdaten-Sichtbarkeit. Die Anlage aller acht Ansichten bei einer Neuinstallation sowie Ergänzungen werden unmittelbar über HA zurückgelesen und bei unvollständigem Ergebnis erneut geprüft. Ein fehlgeschlagenes erstes Speichern wird innerhalb derselben Einrichtungssitzung erneut versucht; ein fremdes leeres Dashboard wird nicht überschrieben. Die übrige Konfiguration bleibt erhalten. Ist der Pfad bereits anders belegt oder wird vor dem Speichern eine gleichzeitige Änderung erkannt, wird nicht überschrieben und die Einrichtung meldet den Konflikt. Vor dem Speichern wird die Konfiguration erneut gelesen, danach wird das Ergebnis geprüft. Doppelte Ressourcen werden nicht automatisch gelöscht. Bei YAML-Ressourcenmodus oder einem Fehler bleibt das Sidebar-Panel nutzbar. Kein Eingriff in Finanzdaten oder Datenbank.

## Bestehendes Dashboard aktualisieren

Für 4.6.1 genügt bei einem vorhandenen Dashboard die Aktualisierung der einen Ressource. Einmal als Administrator öffnen, Version prüfen und alle Browser oder Apps neu laden. Bei manueller Verwaltung nur die URL des vorhandenen Moduls anpassen. Kein zweites Dashboard anlegen. Die Rolle „Nur lesen“ wird unabhängig von der Sichtbarkeit der Karten im Backend geprüft.

## Manuelle Neueinrichtung

1. Diesen Entwicklungsstand vollständig unter `custom_components/finance_tracker` installieren. HA neu starten. Bei Neuinstallation die Integration unter Einstellungen / Geräte & Dienste hinzufügen.
2. Einstellungen / Dashboards / Ressourcen (ggf. erweiterten Modus aktivieren): `/api/finance_tracker/ui/main.js?v=4_6_1` als JavaScript-Modul hinzufügen. Bestehenden Finance-Tracker-Ressourceneintrag aktualisieren, nicht duplizieren.
3. Neues leeres Dashboard „Finanzen“ mit URL `dashboard-finanzen` und Icon `mdi:cash-multiple` erstellen. Zugriff nach Bedarf konfigurieren.
4. Dashboard bearbeiten, Rohkonfigurationseditor öffnen und den Inhalt der mitgelieferten `dashboard.yaml` übernehmen. Bei abweichendem Dashboard-Pfad alle `dashboard_path`-Werte entsprechend ändern.
5. App bzw. Browser vollständig neu laden. Im Benutzerprofil bei Bedarf als Standard-Dashboard auswählen. Die erste Ansicht ist Monat.

Bei einem bestehenden Dashboard mit Standardpfad aktualisiert der Assistent die passende Ressource. Das Sidebar-Panel bleibt verfügbar. Hinweise zur Datenbank stehen im Changelog. Dashboard-Sichtbarkeit und Backend-Berechtigungen werden separat in Home Assistant verwaltet.

Als Administrator kann die Einrichtung zusätzlich über ? → Dashboard einrichten erneut ausgelöst werden. Bestehende Dashboards werden nicht überschrieben.

Bei einem YAML-Dashboard oder einem belegten Pfad die fehlende Ansicht bei Bedarf anhand von dashboard.yaml manuell ergänzen, ohne die bestehende Konfiguration zu überschreiben.

Die Safe-Area-Korrektur ab dev.6 benötigt keine Änderung an Dashboard-YAML, Companion-App-Einstellungen oder HA-Theme. Die in dev.5 eingeführte Navigation bleibt unverändert.

Ab dev.7 befindet sich das Zahnrad direkt neben der Hilfe im Header. Die Startansicht wird durch langes Drücken (oder Umschalt+F10) auf die Unteransicht gewählt. Keine Änderung an der Dashboard-Konfiguration erforderlich.


Ab dev.8 wird bei der üblichen Dashboard-Aktualisierung durch einen Administrator die zusätzliche HA-Unteransicht **Jahresplanung · Abschlüsse** mit Pfad `abschlussuebersicht` ergänzt, sofern dieser Pfad nicht anderweitig belegt ist. Ihre Sichtbarkeit wird vom bestehenden Monat übernommen. Vorhandene Planungs- und Abschlussansichten sowie deren Benutzer-Sichtbarkeiten bleiben bestehen. Bei YAML-Verwaltung die neue Unteransicht gemäß dashboard.yaml ergänzen. Einmal als Administrator öffnen, damit die Ressource und Unteransicht bereitstehen, danach bei allen Nutzern App/Browser neu laden.

Dev.9 benötigt keine weitere Dashboard-Unteransicht oder Änderung der Sichtbarkeit. Die Schnell-Erfassung nutzt die bestehende Kontostandsübersicht und den Kontenabgleich.
