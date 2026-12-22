# Finance Tracker HA2.0

**Stabile Version 4.5.2**

Der Finance Tracker verbindet Haushaltsbuch, Monats- und Jahresplanung, Kontenabgleich und Auswertungen in Home Assistant. Die Daten bleiben in der lokalen HA-Installation. [Änderungen und Prüfumfang](RELEASE_NOTES.md)

## Update von 4.5.1

1. Sichere Home Assistant einschließlich der Finanzdaten unter `/config/finance/` und des bisherigen Integrationsordners. Die Datenbank heißt `household_v2.db`.
2. Aktualisiere über HACS oder installiere manuell. Entpacke für die manuelle Installation `finance_tracker_4_5_2.zip` und kopiere den enthaltenen Ordner `finance_tracker` nach `/config/custom_components/`. Überschreibe die dazugehörigen Programmdateien. Prüfe, dass `/config/custom_components/finance_tracker/manifest.json` direkt im Integrationsordner liegt. Die vorhandene Integration bleibt eingerichtet.
3. Starte Home Assistant neu. Öffne als Administrator einmal **Finance** in der Seitenleiste oder das FT-Dashboard. Lade anschließend den Browser vollständig neu bzw. Starte die App neu.
4. Prüfe die Version im Panel oder in der Integration. Bei manueller Ressourcenverwaltung aktualisiere den vorhandenen Eintrag auf `/api/finance_tracker/ui/main.js?v=4_5_2`. [Dashboard und Ressourcen](DASHBOARD_SETUP.md)

Das Update benötigt keine Datenmigration. Vorhandene Konten, Buchungen, Zuordnungen, Vorlagen und Abschlüsse bleiben im bestehenden Datenbestand.

## Erste Einrichtung

Bei einer Neuinstallation nach dem Kopieren der Dateien und dem HA-Neustart unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **Finance Tracker** suchen. Für veröffentlichte Versionen steht das [Repository für HACS](https://github.com/sosshost/finance-tracker-ha2) zur Verfügung.

Beginne mit Inhabern, Konten, Anfangsbeständen und Kategorien. Lege danach bei Bedarf wiederkehrende Positionen in der Monatsvorlage an. Prüfe den Monatsentwurf vor der Freigabe. Die Hilfe über **?** führt von der Einrichtung durch die sechs Bereiche.

## Orientierung

| Bereich | Typische Aufgabe |
| --- | --- |
| Stammdaten | Inhaber und Konten verwalten, Anzeigenamen, Kategorien und Benachrichtigungen einrichten. |
| Finanzplanung | Monatsvorlage pflegen, Monatsplan erstellen und freigeben, mehrere Monate in der Jahresplanung prüfen. |
| Monatsübersicht | Buchungen erfassen, Planungsvorschläge zuordnen, Historie und Kontostände prüfen. |
| Auswertungen | Monatsentwicklung, Plan-Ist-Vergleich, Zinsentwicklung und Inhaberbilanz prüfen. |
| Abschluss | Stände mit dem Kontoauszug abgleichen, Befunde klären und den ausgewählten Monat abschließen. |
| Design | Persönliche Farben, Schrift und Schatten in der Vorschau vergleichen und speichern. |

**Navigation und Suche.** Die Browserpfeile wechseln zwischen zuvor besuchten Unteransichten. Im Seitenleisten-Panel gilt das auch für die Hauptbereiche. Im nativen Dashboard verwaltet HA die Hauptnavigation. Schließe zuerst das oberste Fenster mit × oder Esc. Auf unterstützten Geräten kann die Systemfunktion „Zurück“ ein Fenster schließen. Die Lupe durchsucht den aktuellen Bereich. In der Buchungssuche findet `−1.250,00 €` eine negative Bewegung, `1250,00` sucht ohne Vorzeichen.

**Bei einer Teilfehlermeldung.** Wenn „Buchung gespeichert“ erscheint, ist die Buchung bereits angelegt. Kontrolliere sie in der Buchungshistorie. Prüfe nur den als fehlgeschlagen gemeldeten Planbezug oder die Monatsvorlage. Eine erneute Erfassung kann den Betrag doppelt verbuchen.

## Vorlage in mehrere Entwürfe übernehmen

Im Editor der Monatsvorlage „In angelegte Planungen übernehmen“ aktivieren. Nach dem Speichern die betroffenen Monate prüfen und bestätigen. Die Auswahl betrifft ausschließlich diese Vorlage. Abbrechen behält die gespeicherte Vorlage. Bei Änderungen zwischen Vorschau und Bestätigung wird die gesamte Auswahl zurückgerollt. Auch nicht mehr gültige Positionen können gezielt aus Entwürfen entfernt werden. Gesperrte Positionen lassen sich nicht auswählen.

## Entwurf aktualisieren

Unter Finanzplanung → Monatsplanung den Entwurf öffnen und „Aus Vorlage aktualisieren“ wählen. Vorlagenwerte mit dem Entwurf vergleichen. Ergänzungen, Entfernungen, individuelle Änderungen und Lastschriften sind nicht vorausgewählt. Früher bewusst abgewählte Vorlagen können als Ergänzung erscheinen. Die Übernahme ersetzt die gewählten Positionen vollständig durch die Vorlagenwerte. Manuelle Einzelpositionen bleiben erhalten. Bei einer zwischenzeitlich geänderten Vorschau erneut vergleichen. Freigegebene und abgeschlossene Monate sind ausgeschlossen.

## Bilanz und Jahresplanung

- Abgeschlossene Monate verwenden die Änderung der bestätigten Kontostände gegenüber dem Vormonatsende. Im Eröffnungsmonat zählt der hinterlegte Anfangsbestand. Fehlende Referenzen bleiben erkennbar.
- Offene Monate verwenden die Einnahmen abzüglich Ausgaben des gespeicherten Monatsplans. Entwurf und Freigabe zählen. Ohne Plan fehlt die Planbilanz. Buchungen und zusätzliche Zinsprognosen werden hier nicht addiert.
- Die Jahresplanung zeigt den erwarteten Saldo neben Plan und bisherigen Buchungen. Interne Umbuchungen sind insgesamt neutral. Bei einer Kontenteilwahl können Beträge die Grenze der Auswahl überschreiten.

Wähle bis zu zwölf Monate. Ein kurzer Tipp auf eine Statusstufe öffnet den zugehörigen Monat. Langes Drücken auf Plan oder Freigabe bietet die verfügbaren Aktionen einschließlich Rücknahmen an. Unter der Matrix lassen sich fehlende Pläne anlegen und Entwürfe gesammelt freigeben.

## Dashboard (ab 4.3.0)

Optional kann der Finance Tracker als natives HA-Dashboard mit sechs Ansichten und persönlicher Startansicht verwendet werden. Siehe [Dashboard-Einrichtung](DASHBOARD_SETUP.md) und [Dashboard-Vorlage](dashboard.yaml). Die Einrichtung im Storage-Modus erfolgt beim ersten Öffnen durch einen Administrator automatisch. Auch bei vorhandenen Dashboards werden fehlende Standardansichten Auswertungen und Design ergänzt, sofern die Pfade frei sind. Das Sidebar-Panel bleibt verfügbar.

## Persönliches Design ab 4.5.0

Unter **Design** wählst du ein Profil und bei Bedarf eine Schriftart. Die Vorschau arbeitet mit Beispieldaten. Erst **Speichern** übernimmt die Auswahl für deinen Home-Assistant-Benutzer in allen FT-Ansichten. Auf weiteren bereits geöffneten Geräten die Ansicht neu laden.

| Profil | Darstellung |
| --- | --- |
| Elegant | Dunkle Flächen mit weichen Abstufungen. Standard für Benutzer ohne eigene Farbauswahl. |
| Modern | Helle Flächen mit kräftigen Akzenten und dezenten Schatten. |
| Minimalistisch | Helle, zurückhaltende Flächen mit wenig Schatten. |
| Kontrastreich | Sehr dunkle Flächen, helle Konturen und deutliche Auswahlmarkierungen. |
| Modern Dunkel | Dunkles Anthrazit mit türkisen Akzenten. |
| Ozean | Helle Blautöne mit kräftigen blauen Akzenten. |
| Sonnenuntergang | Warme, helle Beerentöne. |
| Glas | Dunkles abstraktes Motiv mit dezent transparenten Kacheln und Glaseffekt. |
| Studio | Dunkles Blau und Violett mit Punktraster und räumlichen Schatten. |
| Mein bisheriges Design | Erscheint bei abweichenden früheren Farben. Die gespeicherten Farben bleiben bei einem Profilwechsel erhalten. |

**Standard** stellt in der Vorschau Elegant mit Systemschrift ein. **Verwerfen** kehrt zur gespeicherten Auswahl zurück. Beim Verlassen der Ansicht wird ein ungespeicherter Entwurf verworfen. Verfügbare Schriftarten hängen vom Endgerät ab.

Mit den Reglern **Schatten Kacheln** und **Schatten Buttons** lässt sich die Schattenstärke unabhängig von 0 bis 200 Prozent einstellen. Bei 0 Prozent ist der jeweilige Schatten aus. Die bisherige Stärke von 100 Prozent entspricht 50 Prozent auf der neuen Skala. Die Live-Vorschau zeigt die Auswahl. **Standard** setzt beide Regler auf 25 Prozent und **Verwerfen** stellt den gespeicherten Zustand wieder her.

Unter **Abschluss → Prüfungen** öffnet die Schaltfläche für den Befundstatus die Details. Dort siehst du die betroffenen Daten, den Prüfpfad und den nächsten Schritt. Prüfcode und interne Referenzen findest du unter **Technische Details**.

## Benachrichtigungen

Das lokale HA-Ereignis `finance_tracker_direct_debit` meldet erfolgreiche (`posted`) und blockierte (`blocked`) automatische Lastschriften. Die globalen Ereignisfreigaben befinden sich unter Stammdaten / Benachrichtigungen. Empfänger und Push-Aktionen werden separat in HA-Automationen definiert. Ereignisse können Finanzinformationen enthalten. Zugriff und Empfänger entsprechend beschränken.

## Verzinsung und Freistellungsplanung

Öffne **Stammdaten → Kontenverwaltung → Kontodaten bearbeiten → Verzinsung**. Lege ein Gültigkeitsdatum und den Zinssatz in Prozent pro Jahr fest. Mehrere Konditionen können rückwirkend oder für die Zukunft erfasst werden. Aktivierung und Änderungen werden erst beim Speichern wirksam.

- **Ist** verwendet Eröffnungsbestände, bestätigte Abschlussstände und Buchungen. Eine ungeklärte Abweichung im bestätigten Monatsabschluss kennzeichnet den betroffenen Monat als Datenlücke. Der bestätigte Endsaldo dient als Ausgangspunkt für die Folgetage. Daten vor dem Eröffnungsdatum und Zeiträume ohne gültige Kondition sind bei der historischen Auswertung als eingeschränkt erkennbar.
- **Planprognose** verwendet zusätzlich offene Beträge freigegebener Planpositionen. Zugeordnete Buchungen reduzieren den Planrest. Lastschrifttermine werden berücksichtigt, andere Reste werden zum Monatsende angesetzt. Überfällige Planreste im laufenden Monat werden frühestens am Folgetag simuliert. Unter **Auswertungen → Zinsentwicklung → Konto → Planbezug verwalten** lässt sich eine bereits budgetierte Zinseinnahme dem Modell zuordnen.
- **Unabhängige Hochrechnung** verwendet gebuchte Bewegungen bis zum Berechnungsstand und auf Wunsch eine monatliche Sparrate zum Monatsende. In beiden Prognosen werden erwartete Gutschriften brutto zum kalendarischen Termin und ab dem Folgetag im Kontostand für die Verzinsung berücksichtigt. Die Jahreskennzahlen kombinieren gebuchte, fällige offene und erwartete künftige Bruttogutschriften. Offene Gutschriften werden zu ihrem kalendarischen Termin rechnerisch kapitalisiert, unabhängig von einer Bestätigung. Bestätigte Gutschriften ersetzen die rechnerischen Beträge durch ihre tatsächlichen Nettowerte. Bestätigte Abschlussstände bleiben maßgeblich. Ohne bekannte Steuerabzüge oder bei Datenlücken bleibt die Berechnung eine gekennzeichnete Modellrechnung.
- **Zinstage** verwenden ACT/ACT mit kalenderjährlichem Nenner (365 oder 366), ACT/365, ACT/360 oder europäisches 30E/360. Bei monatlicher Berechnung werden Tagesanteile zu einem Monatsergebnis zusammengefasst. Auch untermonatige Kontobewegungen und Konditionswechsel gehen wertstellungsgenau ein. Die Cent-Rundung erfolgt bei Gutschrift. Festgelegte Gutschrifttage sind Tages-, Monats-, Quartals- oder Jahresende.
- **Zinsgutschriften** erscheinen frühestens am Monatsletzten unter **Abschluss → Kontenabgleich**. Tägliche Gutschriften sind je Konto und Monat gebündelt. Die Einzelwerte sind im Prüfdialog eingeklappt. Eine gemeinsame Bestätigung genügt. Die Berechnung läuft unabhängig von der Bestätigung. Es entstehen dabei keine automatischen Buchungen. Prüfe die Wertstellung, den Bruttobetrag und optionale Steuerabzüge gegen den Kontoauszug. Der Ledger erfasst den Nettobetrag. Bei einer Sammelbestätigung behält jede tatsächliche Tagesgutschrift ihr Datum. Eine bereits im ausgewählten Monat erfasste Einnahme kann bei passendem Zielkonto, Datum und Nettobetrag zugeordnet werden. Bei einem Storno wird der Zinszeitraum wieder zur Prüfung angeboten.
- **Freistellungsplanung** vergleicht die unabhängige Bruttohochrechnung mit den eingetragenen Beträgen je Bank und Jahr. Eine steuerliche Zuordnung kann einen oder mehrere Inhaber enthalten. Weitere Kapitalerträge lassen sich je Bank oder für die gesamte Zuordnung ergänzen. Verwende für dieselbe Bank einheitliche Namen in den Kontenstammdaten.

Im **Abschluss → Kontenabgleich** erscheinen Zinswerte in den erweiterbaren Details aktiver Verzinsungen. Alle Abschluss- und Kontostandsregeln gelten wie bisher.

## Kontostandsüberwachung

Unter **Stammdaten → Benachrichtigungen → Kontostandsüberwachung** lässt sich der automatische Versand global freigeben. Je Konto werden Aktivierung und Warngrenze in den Kontostammdaten eingestellt. Bestehende Girokonten behalten zunächst ihre bisherige Schwelle. Neue Einstellungen werden beim Speichern übernommen. Die Vorschau berücksichtigt datierte Planreste und Buchungen bis in drei Tagen.

Ein optionaler lokaler Script-Adapter kann Meldungen anhand des Kontoinhabers zuordnen. Dieser Adapter und ein externes Mitteilungsarchiv sind nicht im ZIP enthalten. Die folgenden Hinweise gelten für eine entsprechend eingerichtete Anbindung. Empfänger sind ausschließlich auf der Zielinstallation zu konfigurieren. Die eigene Freigabe für Kontowarnungen ist unabhängig von der allgemeinen Finanzmatrix. Pushs enthalten die wesentlichen Belastungen. Das vorhandene Mitteilungsarchiv erhält die vollständige Rechnung und Einschränkungen. Der Inhaberfilter betrifft den Push-Versand. Die bestehende Sichtbarkeit des gemeinsamen Archivs bleibt unverändert.

Positionen ohne belastbaren Termin werden nicht in die Dreitagesrechnung einbezogen. Die ausführliche Nachricht nennt undatierte Restpositionen und fehlende Pläne. Ein alter oder unvollständiger FT-Stand kann keine aktuelle Bankvorschau liefern. Es wird keine Buchung durch die Überwachung angelegt. Die Warnung erscheint einmal pro Konto und Tag sowie zusätzlich bei einem neu erwarteten Minusstand.

## Buchungsvorschläge aus bisherigen Monaten

Bei **Monatsübersicht → Buchungen → Neue Buchung** wird die Beschreibung nach einer kurzen Eingabepause zentral mit gespeicherten Buchungen aller bisherigen Monate bis zum Buchungsdatum verglichen. Aussagekräftige Stichwörter, ausreichend lange Wortanfänge/-bestandteile, normalisierte Umlaute und kleinere Tippfehler werden berücksichtigt. Zahlungsfloskeln, Monatsnamen und reine Zahlen sind keine eigenständige Zuordnungsgrundlage. Stornos und nachträgliche Korrekturen wirken unmittelbar auf die nächste Abfrage.

Der bestbewertete plausible Treffer füllt Kategorie und passenden Planbezug vor, auch bei mehreren Möglichkeiten. ★ kennzeichnet Alternativen in den bestehenden Auswahlfenstern. Starke Erfahrung auf demselben Konto hat Vorrang. Die Kategorien- und Planwahl bleibt immer vor dem Speichern prüfbar. Konto-/Betragsübereinstimmung oder Kategorie allein löst keine automatische Planzuordnung aus.

Historischer Planbezug wird auf eine passende Position im **Buchungsmonat** übertragen, bevorzugt anhand derselben Vorlagen-/Positionskennung. Automatische Planwahl braucht den freigegebenen Monatsplan. Feste Kontobindungen werden beachtet. Allgemeine Budgets ohne Kontobindung sind auch mit einem selbst ausgewählten Zahlungskonto zulässig. Bei Umbuchungen muss das Zielkonto passen. Alte Monatskennungen werden nicht blind übernommen. Ohne Buchungshistorie kann ein eindeutiger Plantext helfen.

Manuelle Auswahl – einschließlich „Ohne Planbezug“ – wird nicht durch spätere automatische Antworten überschrieben. Nach einem inkompatiblen Konto-/Buchungsartwechsel oder einem Monatswechsel ist der Planbezug neu zu prüfen. Automatische Werte werden bei geänderter Beschreibung ohne neuen Treffer geleert. Der Vorschlagsdienst schreibt keine Finanzdaten. Erst Speichern erzeugt die Buchung und den ausdrücklich sichtbaren Planbezug. Lokale Kategorie-Merkeinträge alter Versionen werden hierfür nicht mehr verwendet.

## Logische Planvorauswahl für Sammelbudgets

Eine sicher erkannte Beschreibung kann jetzt die vollständige Kette vorfüllen, zum Beispiel **Edeka → Lebensmittel → Haushaltsbuch (Lebensmittel&co)**. Frühere ausdrückliche Zuordnungen werden wie bisher genutzt. Fehlt eine solche Zuordnung, wird das anhand des Beschreibungsmusters erkannte Kategorienergebnis auf ein passendes freigegebenes Sammelbudget des Buchungsmonats übertragen. Bei mehreren Budgets wird die bestbewertete Auswahl vorausgefüllt.

Ein allgemeines Budget ohne festes Zahlungskonto ist eine gültige kontenübergreifende Planposition. Es bleibt auch bei ausgeschöpftem/überschrittenem oder mit 0 € geplantem Budget für weitere tatsächliche Buchungen zuordenbar, damit die Plan-Ist-Abweichung korrekt sichtbar bleibt. Die Rangfolge nutzt Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität passender Buchungen. Nahe Alternativen werden im Dialog benannt und bleiben auswählbar. Bei vollständigem Gleichstand entscheidet eine stabile Reihenfolge. Das ist keine Prozentwahrscheinlichkeit. Eine bloße manuelle Kategorie ohne passendes Beschreibungsmuster erzeugt weiterhin keinen beliebigen Planvorschlag. Unpassende feste Kontobindungen bleiben ausgeschlossen. Kontoabhängige Einzelverträge benötigen weiterhin passende Textmerkmale oder eine bekannte ausdrückliche Zuordnung.

Der Planbezug wird sichtbar als Vorschlag vorausgefüllt. Erst das ausdrückliche Speichern der neuen Buchung übernimmt ihn. Manuelle Kategorie-/Planauswahl bleibt geschützt.

## Planvorschläge bei 0 €

Ein Planbetrag von 0 € ist eine gültige Vergleichsbasis, etwa für ungeplante Verkaufseinnahmen. **Verkauf → Verkäufe** wird bei passender Einnahmenart, Konto-/Kategoriezuordnung und freigegebenem Monatsplan vorgeschlagen – auch bei fester Kontobindung und bereits erfassten Ist-Einnahmen. Der Planbetrag wird nicht verändert. Beim Speichern fließt die Einnahme über die sichtbare Planzuordnung in den Ist-Wert ein. Nicht null geplante, vollständig zugeordnete kontogebundene Einzelpositionen werden wie bisher als erledigt behandelt.

## Monatsentwicklung und Inhaberbilanz

Unter **Auswertungen → Monatsentwicklung** steuern die eingeklappten Monats- und Kontenfilter gemeinsam die Kategorieentwicklung, Monatsbilanz und Kontoentwicklung. Beim Zurücksetzen sind Vormonat, aktueller Monat und die nächsten zehn Monate ausgewählt. Die Monatsbilanz zeigt den Kontostand einschließlich Prognose auf einer zweiten Achse. Bei einer Kontenteilwahl zählen die zugehörigen Buchungskonten, die hinterlegten Planzuordnungen und die jeweiligen Bestandsprognosen.

Unter **Auswertungen → Inhaberbilanz** öffnet ein Tipp auf den Umbuchungsbetrag die Einzelbuchungen. Gleichnamige Konten lassen sich in Buchungszeilen anhand von Inhaber und Bank unterscheiden.

## Monatsabschluss

Ein bestätigter Monat kann bewusst wieder geöffnet werden. Bisherige Istsalden bleiben als Abgleichswerte erhalten. Nach der Korrektur normal erneut abschließen.

## Änderungen

Siehe [Changelog](CHANGELOG.md) und [Release Notes](RELEASE_NOTES.md).
