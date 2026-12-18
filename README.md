# Finance Tracker HA2.0

Aktuelles Release: **4.5.1**.

Lokale Home-Assistant-Integration zur Haushaltsfinanzplanung, Buchungserfassung, Kontenverwaltung und zum Monatsabschluss.

## Installation

Über HACS als benutzerdefiniertes Integrationsrepository `https://github.com/sosshost/finance-tracker-ha2` hinzufügen oder den vollständigen Ordner `finance_tracker` nach `custom_components/` kopieren. Home Assistant neu starten und die Integration unter Einstellungen / Geräte & Dienste hinzufügen. Bei Updates bestehende Finanzdaten sichern und die Integration nicht entfernen.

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

Das lokale HA-Ereignis `finance_tracker_direct_debit` meldet erfolgreiche (`posted`) und blockierte (`blocked`) automatische Lastschriften. Die globalen Ereignisfreigaben befinden sich unter Stammdaten / Benachrichtigungen. Empfänger und Push-Aktionen werden separat in HA-Automationen definiert. Ereignisse können Finanzinformationen enthalten; Zugriff und Empfänger entsprechend beschränken.

## Verzinsung und Freistellungsplanung

Öffne **Stammdaten → Kontenverwaltung → Kontodaten bearbeiten → Verzinsung**. Lege ein Gültigkeitsdatum und den Zinssatz in Prozent pro Jahr fest. Mehrere Konditionen können rückwirkend oder für die Zukunft erfasst werden. Aktivierung und Änderungen werden erst beim Speichern wirksam.

- **Ist** verwendet Eröffnungsbestände, bestätigte Abschlussstände und Buchungen. Eine ungeklärte Abweichung im bestätigten Monatsabschluss kennzeichnet den betroffenen Monat als Datenlücke. Der bestätigte Endsaldo dient als Ausgangspunkt für die Folgetage. Daten vor dem Eröffnungsdatum und Zeiträume ohne gültige Kondition sind bei der historischen Auswertung als eingeschränkt erkennbar.
- **Planprognose** verwendet zusätzlich offene Beträge freigegebener Planpositionen. Zugeordnete Buchungen reduzieren den Planrest. Lastschrifttermine werden berücksichtigt, andere Reste werden zum Monatsende angesetzt. Überfällige Planreste im laufenden Monat werden frühestens am Folgetag simuliert. Unter **Auswertungen → Zinsentwicklung → Konto → Planbezug verwalten** lässt sich eine bereits budgetierte Zinseinnahme dem Modell zuordnen.
- **Unabhängige Hochrechnung** verwendet gebuchte Bewegungen bis zum Berechnungsstand und auf Wunsch eine monatliche Sparrate zum Monatsende. In beiden Prognosen werden erwartete Gutschriften brutto zum kalendarischen Termin und ab dem Folgetag im Kontostand für die Verzinsung berücksichtigt. Die Jahreskennzahlen kombinieren gebuchte, fällige offene und erwartete künftige Bruttogutschriften. Offene Gutschriften werden zu ihrem kalendarischen Termin rechnerisch kapitalisiert, unabhängig von einer Bestätigung. Bestätigte Gutschriften ersetzen die rechnerischen Beträge durch ihre tatsächlichen Nettowerte; bestätigte Abschlussstände bleiben maßgeblich. Ohne bekannte Steuerabzüge oder bei Datenlücken bleibt die Berechnung eine gekennzeichnete Modellrechnung.
- **Zinstage** verwenden ACT/ACT mit kalenderjährlichem Nenner (365 oder 366), ACT/365, ACT/360 oder europäisches 30E/360. Bei monatlicher Berechnung werden Tagesanteile zu einem Monatsergebnis zusammengefasst. Auch untermonatige Kontobewegungen und Konditionswechsel gehen wertstellungsgenau ein. Die Cent-Rundung erfolgt bei Gutschrift. Festgelegte Gutschrifttage sind Tages-, Monats-, Quartals- oder Jahresende.
- **Zinsgutschriften** erscheinen frühestens am Monatsletzten unter **Abschluss → Kontenabgleich**. Tägliche Gutschriften sind je Konto und Monat gebündelt; die Einzelwerte sind im Prüfdialog eingeklappt. Eine gemeinsame Bestätigung genügt. Die Berechnung läuft unabhängig von der Bestätigung; es entstehen dabei keine automatischen Buchungen. Prüfe die Wertstellung, den Bruttobetrag und optionale Steuerabzüge gegen den Kontoauszug. Der Ledger erfasst den Nettobetrag. Bei einer Sammelbestätigung behält jede tatsächliche Tagesgutschrift ihr Datum. Eine bereits im ausgewählten Monat erfasste Einnahme kann bei passendem Zielkonto, Datum und Nettobetrag zugeordnet werden. Bei einem Storno wird der Zinszeitraum wieder zur Prüfung angeboten.
- **Freistellungsplanung** vergleicht die unabhängige Bruttohochrechnung mit den eingetragenen Beträgen je Bank und Jahr. Eine steuerliche Zuordnung kann einen oder mehrere Inhaber enthalten. Weitere Kapitalerträge lassen sich je Bank oder für die gesamte Zuordnung ergänzen. Verwende für dieselbe Bank einheitliche Namen in den Kontenstammdaten.

Im **Abschluss → Kontenabgleich** erscheinen Zinswerte in den erweiterbaren Details aktiver Verzinsungen. Alle Abschluss- und Kontostandsregeln gelten wie bisher.

## Kontostandsüberwachung

Unter **Stammdaten → Benachrichtigungen → Kontostandsüberwachung** lässt sich der automatische Versand global freigeben. Je Konto werden Aktivierung und Warngrenze in den Kontostammdaten eingestellt. Bestehende Girokonten behalten zunächst ihre bisherige Schwelle; neue Einstellungen werden beim Speichern übernommen. Die Vorschau berücksichtigt datierte Planreste und Buchungen bis in drei Tagen.

Ein zusätzlicher lokaler Script-Adapter ordnet Meldungen anhand des Kontoinhabers zu. Empfänger sind ausschließlich auf der Zielinstallation zu konfigurieren. Die eigene Freigabe für Kontowarnungen ist unabhängig von der allgemeinen Finanzmatrix. Pushs enthalten die wesentlichen Belastungen; das vorhandene Mitteilungsarchiv erhält die vollständige Rechnung und Einschränkungen. Der Inhaberfilter betrifft den Push-Versand; die bestehende Sichtbarkeit des gemeinsamen Archivs bleibt unverändert.

Positionen ohne belastbaren Termin werden nicht in die Dreitagesrechnung einbezogen. Die ausführliche Nachricht nennt undatierte Restpositionen und fehlende Pläne. Ein alter oder unvollständiger FT-Stand kann keine aktuelle Bankvorschau liefern. Es wird keine Buchung durch die Überwachung angelegt. Statusunterdrückung: einmal pro Konto/Tag, bei neu erwartetem Minusstand zusätzlich.

## Buchungsvorschläge aus bisherigen Monaten (ab 4.4.1-dev.12)

Bei **Monatsübersicht → Buchungen → Neue Buchung** wird die Beschreibung nach einer kurzen Eingabepause zentral mit gespeicherten Buchungen aller bisherigen Monate bis zum Buchungsdatum verglichen. Aussagekräftige Stichwörter, ausreichend lange Wortanfänge/-bestandteile, normalisierte Umlaute und kleinere Tippfehler werden berücksichtigt. Zahlungsfloskeln, Monatsnamen und reine Zahlen sind keine eigenständige Zuordnungsgrundlage. Stornos und nachträgliche Korrekturen wirken unmittelbar auf die nächste Abfrage.

Ab dev.14 füllt der bestbewertete plausible Treffer Kategorie und passenden Planbezug vor, auch bei mehreren Möglichkeiten; ★ kennzeichnet Alternativen in den bestehenden Auswahlfenstern. Starke Erfahrung auf demselben Konto hat Vorrang. Die Kategorien- und Planwahl bleibt immer vor dem Speichern prüfbar. Konto-/Betragsübereinstimmung oder Kategorie allein löst keine automatische Planzuordnung aus.

Historischer Planbezug wird auf eine passende Position im **Buchungsmonat** übertragen, bevorzugt anhand derselben Vorlagen-/Positionskennung. Automatische Planwahl braucht den freigegebenen Monatsplan. Feste Kontobindungen werden beachtet; allgemeine Budgets ohne Kontobindung sind auch mit einem selbst ausgewählten Zahlungskonto zulässig. Bei Umbuchungen muss das Zielkonto passen. Alte Monatskennungen werden nicht blind übernommen. Ohne Buchungshistorie kann ein eindeutiger Plantext helfen.

Manuelle Auswahl – einschließlich „Ohne Planbezug“ – wird nicht durch spätere automatische Antworten überschrieben. Nach einem inkompatiblen Konto-/Buchungsartwechsel oder einem Monatswechsel ist der Planbezug neu zu prüfen. Automatische Werte werden bei geänderter Beschreibung ohne neuen Treffer geleert. Der Vorschlagsdienst schreibt keine Finanzdaten; erst Speichern erzeugt die Buchung und den ausdrücklich sichtbaren Planbezug. Lokale Kategorie-Merkeinträge alter Versionen werden hierfür nicht mehr verwendet.

## Logische Planvorauswahl für Sammelbudgets (ab 4.4.1-dev.13)

Eine sicher erkannte Beschreibung kann jetzt die vollständige Kette vorfüllen, zum Beispiel **Edeka → Lebensmittel → Haushaltsbuch (Lebensmittel&co)**. Frühere ausdrückliche Zuordnungen werden wie bisher genutzt. Fehlt eine solche Zuordnung, wird das anhand des Beschreibungsmusters erkannte Kategorienergebnis auf ein passendes freigegebenes Sammelbudget des Buchungsmonats übertragen. Bei mehreren Budgets wird die bestbewertete Auswahl vorausgefüllt.

Ein allgemeines Budget ohne festes Zahlungskonto ist eine gültige kontenübergreifende Planposition. Es bleibt auch bei ausgeschöpftem/überschrittenem oder mit 0 € geplantem Budget für weitere tatsächliche Buchungen zuordenbar, damit die Plan-Ist-Abweichung korrekt sichtbar bleibt. Die Rangfolge nutzt Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität passender Buchungen. Nahe Alternativen werden im Dialog benannt und bleiben auswählbar. Bei vollständigem Gleichstand entscheidet eine stabile Reihenfolge; das ist keine Prozentwahrscheinlichkeit. Eine bloße manuelle Kategorie ohne passendes Beschreibungsmuster erzeugt weiterhin keinen beliebigen Planvorschlag. Unpassende feste Kontobindungen bleiben ausgeschlossen. Kontoabhängige Einzelverträge benötigen weiterhin passende Textmerkmale oder eine bekannte ausdrückliche Zuordnung.

Der Planbezug wird sichtbar als Vorschlag vorausgefüllt; erst das ausdrückliche Speichern der neuen Buchung übernimmt ihn. Manuelle Kategorie-/Planauswahl bleibt geschützt.

## Planvorschläge bei 0 € (ab 4.4.1-dev.15)

Ein Planbetrag von 0 € ist eine gültige Vergleichsbasis, etwa für ungeplante Verkaufseinnahmen. **Verkauf → Verkäufe** wird bei passender Einnahmenart, Konto-/Kategoriezuordnung und freigegebenem Monatsplan vorgeschlagen – auch bei fester Kontobindung und bereits erfassten Ist-Einnahmen. Der Planbetrag wird nicht verändert. Beim Speichern fließt die Einnahme über die sichtbare Planzuordnung in den Ist-Wert ein. Nicht null geplante, vollständig zugeordnete kontogebundene Einzelpositionen werden wie bisher als erledigt behandelt.

## Monatsentwicklung und Kontoinhaber

Unter **Auswertungen** stehen Kategorieentwicklung, Monatsbilanz, Kontoentwicklung, Plan-Ist-Vergleich, Zinsentwicklung und Kontoinhaber zur Verfügung. Die Monatsbilanz zeigt den Gesamtkontostand inklusive planbasierter Prognose auf einer unabhängigen Achse. Die Standardauswahl umfasst aktuellen und vorherigen Monat. Unter Kontoinhaber öffnet ein Tipp auf Umbuchungsbeträge die Einzelbuchungen.

## Monatsabschluss

Ein bestätigter Monat kann bewusst wieder geöffnet werden; bisherige Istsalden bleiben als Abgleichswerte erhalten. Nach der Korrektur normal erneut abschließen.

## Änderungen

Siehe [Changelog](CHANGELOG.md) und [Release Notes](RELEASE_NOTES.md).
