# Dashboard-Einrichtung – Finance Tracker 4.5.2

1. Integration vollständig installieren und HA neu starten. Bei Neuinstallation Integration unter Einstellungen / Geräte & Dienste hinzufügen.
2. Als HA-Administrator einmal das bisherige Sidebar-Panel „Finance“ oder das native Dashboard öffnen. Im Storage-Modus werden die JavaScript-Ressource und, falls der Standardpfad frei ist, das Dashboard „Finanzen“ mit sechs Ansichten automatisch eingerichtet.
3. App/Browser neu laden. Das neue Dashboard ist zunächst nur für Administratoren sichtbar; gewünschte Sichtbarkeit über HA-Dashboard-Einstellungen konfigurieren. Persönliches Standard-Dashboard im Benutzerprofil auswählen.

Eine einzelne vorhandene Finance-Tracker-Ressource wird aktualisiert. Im vorhandenen Storage-Dashboard werden die fehlenden Ansichten Auswertungen und Design ergänzt, wenn deren Pfade frei sind. Die neu ergänzte Design-Ansicht übernimmt die Sichtbarkeit aus der Monatsübersicht (ersatzweise Stammdaten); Auswertungen verwendet wie bisher die Stammdaten-Sichtbarkeit. Die Anlage aller sechs Ansichten bei einer Neuinstallation sowie Ergänzungen werden unmittelbar über HA zurückgelesen und bei unvollständigem Ergebnis erneut geprüft. Ein fehlgeschlagenes erstes Speichern wird innerhalb derselben Einrichtungssitzung erneut versucht; ein fremdes leeres Dashboard wird nicht überschrieben. Die übrige Konfiguration bleibt erhalten. Ist der Pfad bereits anders belegt oder wird vor dem Speichern eine gleichzeitige Änderung erkannt, wird nicht überschrieben und die Einrichtung meldet den Konflikt. Vor dem Speichern wird die Konfiguration erneut gelesen, danach wird das Ergebnis geprüft. Doppelte Ressourcen werden nicht automatisch gelöscht. Bei YAML-Ressourcenmodus oder einem Fehler bleibt das Sidebar-Panel nutzbar. Kein Eingriff in Finanzdaten oder Datenbank.

## Manueller Fallback

1. Integration über HACS aktualisieren oder vollständig unter `custom_components/finance_tracker` installieren. HA neu starten. Bei Neuinstallation die Integration unter Einstellungen / Geräte & Dienste hinzufügen.
2. Einstellungen / Dashboards / Ressourcen (ggf. erweiterten Modus aktivieren): `/api/finance_tracker/ui/main.js?v=4_5_2` als JavaScript-Modul hinzufügen. Bestehenden Finance-Tracker-Ressourceneintrag aktualisieren, nicht duplizieren.
3. Neues leeres Dashboard „Finanzen“ mit URL `dashboard-finanzen` und Icon `mdi:cash-multiple` erstellen. Zugriff nach Bedarf konfigurieren.
4. Dashboard bearbeiten, Rohkonfigurationseditor öffnen und den Inhalt der mitgelieferten `dashboard.yaml` übernehmen. Bei abweichendem Dashboard-Pfad alle `dashboard_path`-Werte entsprechend ändern.
5. App bzw. Browser vollständig neu laden. Im Benutzerprofil bei Bedarf als Standard-Dashboard auswählen. Die erste Ansicht ist Monatsübersicht.

Bei einem bestehenden Dashboard mit Standardpfad aktualisiert der Assistent die passende Ressource. Das Sidebar-Panel bleibt verfügbar. Hinweise zur Datenbank stehen im Changelog. Dashboard-Sichtbarkeit und Backend-Berechtigungen werden separat in Home Assistant verwaltet.

Als Administrator kann die Einrichtung zusätzlich über ? → Dashboard einrichten erneut ausgelöst werden. Bestehende Dashboards werden nicht überschrieben.

Bei einem YAML-Dashboard oder einem belegten Pfad die fehlende Ansicht bei Bedarf anhand von dashboard.yaml manuell ergänzen, ohne die bestehende Konfiguration zu überschreiben.
