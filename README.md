# Finance Tracker HA2.0

Lokale Home-Assistant-Integration zur Haushaltsfinanzplanung, Buchungserfassung, Kontenverwaltung und zum Monatsabschluss.

## Installation

Über HACS als benutzerdefiniertes Integrationsrepository `https://github.com/sosshost/finance-tracker-ha2` hinzufügen oder den vollständigen Ordner `finance_tracker` nach `custom_components/` kopieren. Home Assistant neu starten und die Integration unter Einstellungen / Geräte & Dienste hinzufügen. Bei Updates bestehende Finanzdaten sichern und die Integration nicht entfernen.

## Dashboard (ab 4.3.0)

Optional kann der Finance Tracker als natives HA-Dashboard mit vier Ansichten und persönlicher Startansicht verwendet werden. Siehe [Dashboard-Einrichtung](DASHBOARD_SETUP.md) und [Dashboard-Vorlage](dashboard.yaml). Ab 4.3.1 erfolgt die Einrichtung im Storage-Modus beim ersten Öffnen des Sidebar-Panels durch einen Administrator automatisch. Das bisherige Sidebar-Panel bleibt verfügbar.

## Benachrichtigungen

Das lokale HA-Ereignis `finance_tracker_direct_debit` meldet erfolgreiche (`posted`) und blockierte (`blocked`) automatische Lastschriften. Die globalen Ereignisfreigaben befinden sich unter Stammdaten / Benachrichtigungen. Empfänger und Push-Aktionen werden separat in HA-Automationen definiert. Ereignisse können Finanzinformationen enthalten; Zugriff und Empfänger entsprechend beschränken.

Die optionale Girokonto-Warnung benötigt zusätzlich ein separat konfiguriertes HA-Script `script.ha20_finance_tracker_kontowarnung`, das die Felder `kontoinhaber`, `titel`, `nachricht` und `push_nachricht` entgegennimmt und `empfaenger` zurückgibt. Ohne diesen Adapter wird keine Warnung zugestellt. Empfänger und Datenschutz sind individuell zu konfigurieren. Die Vorschau verwendet erfasste Finanzdaten, keinen Bankabruf; nicht zugeordnete Buchungen und undatierte Planpositionen können die Aussage einschränken.

## Verzinsung und Freistellungsplanung

Öffne **Stammdaten → Kontenverwaltung → Kontodaten bearbeiten → Verzinsung**. Lege ein Gültigkeitsdatum und den Zinssatz in Prozent pro Jahr fest. Mehrere Konditionen können rückwirkend oder für die Zukunft erfasst werden. Aktivierung und Änderungen werden erst beim Speichern wirksam.

- **Ist** verwendet Eröffnungsbestände, bestätigte Abschlussstände und Buchungen. Eine ungeklärte Abweichung im bestätigten Monatsabschluss kennzeichnet den betroffenen Monat als Datenlücke. Der bestätigte Endsaldo dient als Ausgangspunkt für die Folgetage. Daten vor dem Eröffnungsdatum und Zeiträume ohne gültige Kondition sind bei der historischen Auswertung als eingeschränkt erkennbar.
- **Planprognose** verwendet zusätzlich offene Beträge freigegebener Planpositionen. Zugeordnete Buchungen reduzieren den Planrest. Lastschrifttermine werden berücksichtigt, andere Reste werden zum Monatsende angesetzt. Überfällige Planreste im laufenden Monat werden frühestens am Folgetag simuliert. Unter **Finanzplanung → Zinsentwicklung → Konto → Planbezug verwalten** lässt sich eine bereits budgetierte Zinseinnahme dem Modell zuordnen.
- **Unabhängige Hochrechnung** verwendet gebuchte Bewegungen bis zum Berechnungsstand und auf Wunsch eine monatliche Sparrate zum Monatsende. In beiden Prognosen werden erwartete Gutschriften brutto zum kalendarischen Termin und ab dem Folgetag im Kontostand für die Verzinsung berücksichtigt. Die Jahreskennzahlen kombinieren gebuchte Bruttoerträge und erwartete künftige Bruttogutschriften. Fällige und noch offene Beträge stehen separat in den Kontodetails.
- **Zinstage** verwenden ACT/ACT mit kalenderjährlichem Nenner (365 oder 366), ACT/365, ACT/360 oder europäisches 30E/360. Bei monatlicher Berechnung werden Tagesanteile zu einem Monatsergebnis zusammengefasst. Auch untermonatige Kontobewegungen und Konditionswechsel gehen wertstellungsgenau ein. Die Cent-Rundung erfolgt bei Gutschrift. Festgelegte Gutschrifttage sind Tages-, Monats-, Quartals- oder Jahresende.
- **Zinsgutschriften** erscheinen frühestens zum Monatsende unter **Abschluss → Kontenabgleich**. Prüfe die Wertstellung, den Bruttobetrag und optionale Steuerabzüge gegen den Kontoauszug. Der Ledger erfasst den Nettobetrag. Bei einer Sammelbestätigung behält jede tatsächliche Tagesgutschrift ihr Datum. Eine bereits im ausgewählten Monat erfasste Einnahme kann bei passendem Zielkonto, Datum und Nettobetrag zugeordnet werden. Bei einem Storno wird der Zinszeitraum wieder zur Prüfung angeboten.
- **Freistellungsplanung** vergleicht die unabhängige Bruttohochrechnung mit den eingetragenen Beträgen je Bank und Jahr. Eine steuerliche Zuordnung kann einen oder mehrere Inhaber enthalten. Weitere Kapitalerträge lassen sich je Bank oder für die gesamte Zuordnung ergänzen. Verwende für dieselbe Bank einheitliche Namen in den Kontenstammdaten.

Im **Abschluss → Kontenabgleich** erscheinen Zinswerte in den erweiterbaren Details aktiver Verzinsungen. Alle Abschluss- und Kontostandsregeln gelten wie bisher.

## Änderungen

Siehe [Changelog](CHANGELOG.md) und [Release Notes](RELEASE_NOTES.md).
