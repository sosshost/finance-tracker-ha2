# Finance Tracker HA2.0

**Stabile Version 4.6.1**

**Diagramme** · Mit zwei Fingern zoomen und verschieben. Doppeltippen setzt die Ansicht zurück. Die Summen gelten für die gesamte Filterauswahl.

Die Einstellung für Kacheltitel gilt für eigenständige Kacheln. Kontoinhaberzeilen und Zwischenüberschriften in Diagrammen bleiben unabhängig davon. Unter **Design → Kacheltitel** wählst du A (innen, Großbuchstaben) oder B (Titel im Rahmen). Die Vorschau zeigt den Entwurf. Speichern übernimmt die Auswahl für dein HA-Benutzerkonto.

Der Finance Tracker verbindet Haushaltsbuch, Monats- und Jahresplanung, Kontenabgleich und Auswertungen in Home Assistant. Die Daten bleiben in der lokalen HA-Installation. [Änderungen und Prüfumfang](RELEASE_NOTES.md)

Unter Einstellungen → Kategorien → Umbuchungen angelegte Unterkategorien lassen sich in der Monatsvorlage, in Monatsentwürfen sowie beim Anlegen und Bearbeiten von Umbuchungen auswählen. Die Zuordnung ist optional.

## Ansichten wechseln

Vier Hauptbereiche folgen dem Alltag eines privaten Haushaltsbuchs. Beim Öffnen lädt nur die sichtbare Ansicht ihre Fachdaten. Monatsübersicht und Buchungsliste zeigen auch Monate ohne freigegebenen Plan. Die Planvorschläge und vorausgefüllten Planbuchungen benötigen weiterhin eine Freigabe. Buchung ohne Planbezug ist unabhängig von der Planfreigabe möglich. Konten mit bestätigtem Abschluss sind im betreffenden Monat für Buchungen gesperrt. Vor einer Korrektur den Abschluss gezielt aufheben.

## Mobile Sicherheitsbereiche

Der Finance Tracker liest die von Home Assistant aufgelösten Safe-Area-Werte, ersatzweise die Werte der Companion App und des Browsers. Vollbilddialoge, Auswahlfenster und Überlagerungen bleiben innerhalb dieser Grenzen; der Hintergrund darf weiterhin bis zum Displayrand reichen. Normale Ansichten und fixierte Header berücksichtigen nur den nicht bereits von HA freigehaltenen Abstand. Es werden keine festen Smartphone-Pixelabstände, keine neuen Berechtigungen und keine Änderungen am HA-Theme benötigt.

Falls eine App alle Insets als 0 meldet, obwohl die Systemleiste Inhalte überlagert, kann die Weboberfläche den benötigten Abstand nicht zuverlässig selbst erkennen. In diesem Fall ist die konkrete App-/WebView-Konfiguration zu prüfen.

## Update von 4.6.0

1. Sichere Home Assistant einschließlich der Finanzdaten unter `/config/finance/` und des bisherigen Integrationsordners. Die Datenbank heißt `household_v2.db`.
2. Aktualisiere über HACS oder installiere manuell. Entpacke für die manuelle Installation `finance_tracker_4_6_1.zip` und kopiere den enthaltenen Ordner `finance_tracker` nach `/config/custom_components/`. Überschreibe die dazugehörigen Programmdateien. Prüfe, dass `/config/custom_components/finance_tracker/manifest.json` direkt im Integrationsordner liegt. Die vorhandene Integration bleibt eingerichtet.
3. Starte Home Assistant neu. Öffne als Administrator einmal **Finance** in der Seitenleiste oder das FT-Dashboard. Lade anschließend die Seite vollständig neu oder starte die App neu.
4. Prüfe die Version im Panel oder in der Integration. Bei manueller Ressourcenverwaltung aktualisiere den vorhandenen Eintrag auf `/api/finance_tracker/ui/main.js?v=4_6_1`. [Dashboard und Ressourcen](DASHBOARD_SETUP.md)

Das Update benötigt keine Datenmigration. Vorhandene Konten, Buchungen, Zuordnungen, Vorlagen und Abschlüsse bleiben im bestehenden Datenbestand.

## Erste Einrichtung

Bei einer Neuinstallation nach dem Kopieren der Dateien und dem HA-Neustart unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** nach **Finance Tracker** suchen. Für veröffentlichte Versionen steht das [Repository für HACS](https://github.com/sosshost/finance-tracker-ha2) zur Verfügung.

Beginne mit Inhabern, Konten, Anfangsbeständen und Kategorien. Lege danach bei Bedarf wiederkehrende Positionen in der Monatsvorlage an. Prüfe den Monatsentwurf vor der Freigabe. Die Hilfe **?** erklärt die vier Hauptansichten und die ergänzenden Aufgaben rund um Einstellungen und Abschluss.

## Orientierung

| Bereich | Typische Aufgabe |
| --- | --- |
| Monat | Kontostand am Stichtag, tatsächlich gebuchte Einnahmen und Ausgaben, Budgets, Vorschläge und Konten. Zugang zum Monatsabschluss. |
| Buchungen | Neue Buchung, Buchungsliste, Konto-/Inhaber-/Kategoriefilter und separates Änderungsprotokoll. |
| Planung | Monatsplanung, wiederkehrende Positionen und Jahresplanung. |
| Entwicklung | Monatsentwicklung, Zinsen und Nach Kontoinhaber. |
| Monatsabschluss | Konten abgleichen, Pflichtprüfungen und Hinweise unterscheiden, abschließen oder Abschluss aufheben. |
| Einstellungen | Konten, Inhaber, Kategorien, Benachrichtigungen und Design über das Zahnrad. |

**Begriffe und Zahlen.** Gebucht sind die gesamten aktiven Buchungen im gewählten Monat; Umbuchungen zählen nicht zu Einnahmen und Ausgaben. Zugeordnet sind lediglich die Planpositionen zugewiesenen Buchungsbeträge. Rest zum Plan ist keine Zahlungsfälligkeit. Das Jahresplanungsergebnis kombiniert abgeschlossene Monate anhand bestätigter Bestände mit den Planwerten offener Monate. Ein in der Jahresmatrix „bearbeiteter“ Monat hat alle Planpositionen mindestens angebucht oder als entfallen markiert; er ist nicht zwingend vollständig bezahlt. Die Kontostände der Monatsübersicht enthalten keine Planprognose.

**Navigation und Suche.** Handy-Zurück schließt zunächst den obersten Dialog und führt anschließend durch die Ansichten. Native Routen behalten den zuvor gewählten Unteransichts- und Monatsbezug.  Die Browserpfeile wechseln zwischen zuvor besuchten Unteransichten. Im Seitenleisten-Panel gilt das auch für die Hauptbereiche. Im nativen Dashboard verwaltet HA die Hauptnavigation. Schließe zuerst das oberste Fenster mit × oder Esc. Auf unterstützten Geräten kann die Systemfunktion „Zurück“ ein Fenster schließen. Die Lupe durchsucht den aktuellen Bereich. In der Buchungssuche kann der Suchmonat gewechselt werden. Den gewünschten Unteransicht-Button lange drücken (Tastatur: Umschalt+F10), um die Startansicht festzulegen oder aufzuheben. Das Zahnrad für Einstellungen steht direkt links neben der Hilfe im Header. In der Buchungssuche findet `−1.250,00 €` eine negative Bewegung, `1250,00` sucht ohne Vorzeichen.

### Speichern und Verbindungsabbrüche

Neue Buchung und ausgewählter Planbezug werden gemeinsam gespeichert. Bei einem abgelehnten Planbezug bleibt die neue Buchung aus. Nach einer Bestätigung „Buchung gespeichert“ nur noch die separat gewünschte Vorlage oder Fortschreibung prüfen. Hat eine ältere Buchung noch keinen Bezug, öffne sie in der Buchungsliste und ergänze die Zuordnung.

Wenn nach einem Verbindungsabbruch der Speicherstatus unklar ist, im selben Tab neu laden. Unter **Monat** oder **Buchungen** fragt der FT die Bestätigung ab. Ein fehlender Beleg kann auch durch eine verspätete Antwort entstehen. Vor jeder erneuten Eingabe Betrag, Konto, Datum und Buchungsliste im richtigen Monat prüfen. Nach Schließen des Tabs oder bei blockiertem Sitzungsspeicher kann die Kennung verloren gehen.

Für gruppierte Beträge immer das vollständige Format verwenden, etwa **1.234,00**. Im Rechenfeld ist ein einzelner Punkt ein Dezimalpunkt. In einfachen Geldfeldern kann **1.234** die Tausendergruppe bedeuten. **12.34** und **12,34** sind in beiden Fällen zwölf Euro und 34 Cent.

### Zugriff

Ein HA-Benutzer mit der Rolle „Nur lesen“ kann den gemeinsamen Haushalt einsehen und sein eigenes Design speichern. Das Backend verweigert ihm Änderungen an den Finanzdaten. Die Steuerung der Lastschriften und die globalen Benachrichtigungseinstellungen sind Administratoren vorbehalten. Kontoinhaber dienen der finanziellen Zuordnung. Wer eine Dashboard-Ansicht ausblendet, schränkt damit den Zugriff auf Daten per WebSocket nicht ein.

## Vorlage in mehrere Entwürfe übernehmen

Im Editor der Monatsvorlage „In angelegte Planungen übernehmen“ aktivieren. Nach dem Speichern die betroffenen Monate prüfen und bestätigen. Die Auswahl betrifft ausschließlich diese Vorlage. Abbrechen behält die gespeicherte Vorlage. Bei Änderungen zwischen Vorschau und Bestätigung wird die gesamte Auswahl zurückgerollt. Auch nicht mehr gültige Positionen können gezielt aus Entwürfen entfernt werden. Gesperrte Positionen lassen sich nicht auswählen.

## Entwurf aktualisieren

Unter Planung → Monatsplanung den Entwurf öffnen und „Aus Vorlage aktualisieren“ wählen. Vorlagenwerte mit dem Entwurf vergleichen. Ergänzungen, Entfernungen, individuelle Änderungen und Lastschriften sind nicht vorausgewählt. Früher bewusst abgewählte Vorlagen können als Ergänzung erscheinen. Die Übernahme ersetzt die gewählten Positionen vollständig durch die Vorlagenwerte. Manuelle Einzelpositionen bleiben erhalten. Bei einer zwischenzeitlich geänderten Vorschau erneut vergleichen. Freigegebene und abgeschlossene Monate sind ausgeschlossen.

## Bilanz und Jahresplanung

- Abgeschlossene Monate verwenden die Änderung der bestätigten Kontostände gegenüber dem Vormonatsende. Im Eröffnungsmonat zählt der hinterlegte Anfangsbestand. Fehlende Referenzen bleiben erkennbar.
- Offene Monate verwenden die Einnahmen abzüglich Ausgaben des gespeicherten Monatsplans. Entwurf und Freigabe zählen. Ohne Plan fehlt die Planbilanz. Buchungen und zusätzliche Zinsprognosen werden hier nicht addiert.
- Die Jahresplanung zeigt den erwarteten Saldo neben Plan und bisherigen Buchungen. Interne Umbuchungen sind insgesamt neutral. Bei einer Kontenteilwahl können Beträge die Grenze der Auswahl überschreiten.

Wähle bis zu zwölf Monate. Ein kurzer Tipp auf eine Statusstufe öffnet den zugehörigen Monat. Langes Drücken auf Plan oder Freigabe bietet die verfügbaren Aktionen einschließlich Rücknahmen an. Unter der Matrix lassen sich fehlende Pläne anlegen und Entwürfe gesammelt freigeben.

## Dashboard (ab 4.3.0)

Optional kann der Finance Tracker als natives HA-Dashboard mit den Haupt- und Unteransichten und persönlicher Startansicht verwendet werden. Siehe [Dashboard-Einrichtung](DASHBOARD_SETUP.md) und [Dashboard-Vorlage](dashboard.yaml). Die Einrichtung im Storage-Modus erfolgt beim ersten Öffnen durch einen Administrator automatisch. Auch bei vorhandenen Dashboards werden fehlende Standardansichten Entwicklung und Design ergänzt, sofern die Pfade frei sind. Das Sidebar-Panel bleibt verfügbar.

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

Das lokale HA-Ereignis `finance_tracker_direct_debit` meldet erfolgreiche (`posted`) und blockierte (`blocked`) automatische Lastschriften. Die globalen Ereignisfreigaben befinden sich unter Einstellungen / Benachrichtigungen. Empfänger und Push-Aktionen werden separat in HA-Automationen definiert. Ereignisse können Finanzinformationen enthalten. Zugriff und Empfänger entsprechend beschränken.

## Verzinsung und Freistellungsplanung

Öffne **Einstellungen → Kontenverwaltung → Kontodaten bearbeiten → Verzinsung**. Lege ein Gültigkeitsdatum und den Zinssatz in Prozent pro Jahr fest. Mehrere Konditionen können rückwirkend oder für die Zukunft erfasst werden. Aktivierung und Änderungen werden erst beim Speichern wirksam.

- **Ist** verwendet Eröffnungsbestände, bestätigte Abschlussstände und Buchungen. Eine ungeklärte Abweichung im bestätigten Monatsabschluss kennzeichnet den betroffenen Monat als Datenlücke. Der bestätigte Endsaldo dient als Ausgangspunkt für die Folgetage. Daten vor dem Eröffnungsdatum und Zeiträume ohne gültige Kondition sind bei der historischen Auswertung als eingeschränkt erkennbar.
- **Planprognose** verwendet zusätzlich offene Beträge freigegebener Planpositionen. Zugeordnete Buchungen reduzieren den Planrest. Lastschrifttermine werden berücksichtigt, andere Reste werden zum Monatsende angesetzt. Überfällige Planreste im laufenden Monat werden frühestens am Folgetag simuliert. Unter **Entwicklung → Zinsen → Konto → Planbezug verwalten** lässt sich eine bereits budgetierte Zinseinnahme dem Modell zuordnen.
- **Unabhängige Hochrechnung** verwendet gebuchte Bewegungen bis zum Berechnungsstand und auf Wunsch eine monatliche Sparrate zum Monatsende. In beiden Prognosen werden erwartete Gutschriften brutto zum kalendarischen Termin und ab dem Folgetag im Kontostand für die Verzinsung berücksichtigt. Die Jahreskennzahlen kombinieren gebuchte, fällige offene und erwartete künftige Bruttogutschriften. Offene Gutschriften werden zu ihrem kalendarischen Termin rechnerisch kapitalisiert, unabhängig von einer Bestätigung. Bestätigte Gutschriften ersetzen die rechnerischen Beträge durch ihre tatsächlichen Nettowerte. Bestätigte Abschlussstände bleiben maßgeblich. Ohne bekannte Steuerabzüge oder bei Datenlücken bleibt die Berechnung eine gekennzeichnete Modellrechnung.
- **Zinstage** verwenden ACT/ACT mit kalenderjährlichem Nenner (365 oder 366), ACT/365, ACT/360 oder europäisches 30E/360. Bei monatlicher Berechnung werden Tagesanteile zu einem Monatsergebnis zusammengefasst. Auch untermonatige Kontobewegungen und Konditionswechsel gehen wertstellungsgenau ein. Die Cent-Rundung erfolgt bei Gutschrift. Festgelegte Gutschrifttage sind Tages-, Monats-, Quartals- oder Jahresende.
- **Zinsgutschriften** erscheinen frühestens am Monatsletzten unter **Abschluss → Kontenabgleich**. Tägliche Gutschriften sind je Konto und Monat gebündelt. Die Einzelwerte sind im Prüfdialog eingeklappt. Eine gemeinsame Bestätigung genügt. Die Berechnung läuft unabhängig von der Bestätigung. Es entstehen dabei keine automatischen Buchungen. Prüfe die Wertstellung, den Bruttobetrag und optionale Steuerabzüge gegen den Kontoauszug. Der Ledger erfasst den Nettobetrag. Bei einer Sammelbestätigung behält jede tatsächliche Tagesgutschrift ihr Datum. Eine bereits im ausgewählten Monat erfasste Einnahme kann bei passendem Zielkonto, Datum und Nettobetrag zugeordnet werden. Bei einem Storno wird der Zinszeitraum wieder zur Prüfung angeboten.
- **Freistellungsplanung** vergleicht die unabhängige Bruttohochrechnung mit den eingetragenen Beträgen je Bank und Jahr. Eine steuerliche Zuordnung kann einen oder mehrere Inhaber enthalten. Weitere Kapitalerträge lassen sich je Bank oder für die gesamte Zuordnung ergänzen. Verwende für dieselbe Bank einheitliche Namen in den Kontenstammdaten.

Im **Abschluss → Kontenabgleich** erscheinen Zinswerte in den erweiterbaren Details aktiver Verzinsungen. Alle Abschluss- und Kontostandsregeln gelten wie bisher.

## Kontostandsüberwachung

Unter **Einstellungen → Benachrichtigungen → Kontostandsüberwachung** lässt sich der automatische Versand global freigeben. Je Konto werden Aktivierung und Warngrenze in den Kontostammdaten eingestellt. Bestehende Girokonten behalten zunächst ihre bisherige Schwelle. Neue Einstellungen werden beim Speichern übernommen. Die Vorschau berücksichtigt datierte Planreste und Buchungen bis in drei Tagen.

Ein optionaler lokaler Script-Adapter kann Meldungen anhand des Kontoinhabers zuordnen. Dieser Adapter und ein externes Mitteilungsarchiv sind nicht im ZIP enthalten. Die folgenden Hinweise gelten für eine entsprechend eingerichtete Anbindung. Empfänger sind ausschließlich auf der Zielinstallation zu konfigurieren. Die eigene Freigabe für Kontowarnungen ist unabhängig von der allgemeinen Finanzmatrix. Pushs enthalten die wesentlichen Belastungen. Das vorhandene Mitteilungsarchiv erhält die vollständige Rechnung und Einschränkungen. Der Inhaberfilter betrifft den Push-Versand. Die bestehende Sichtbarkeit des gemeinsamen Archivs bleibt unverändert.

Positionen ohne belastbaren Termin werden nicht in die Dreitagesrechnung einbezogen. Die ausführliche Nachricht nennt undatierte Restpositionen und fehlende Pläne. Ein alter oder unvollständiger FT-Stand kann keine aktuelle Bankvorschau liefern. Es wird keine Buchung durch die Überwachung angelegt. Die Warnung erscheint einmal pro Konto und Tag sowie zusätzlich bei einem neu erwarteten Minusstand.

## Buchungsvorschläge aus bisherigen Monaten

Bei **Monatsübersicht → Buchungen → Neue Buchung** wird die Beschreibung nach einer kurzen Eingabepause zentral mit gespeicherten Buchungen aller bisherigen Monate bis zum Buchungsdatum verglichen. Aussagekräftige Stichwörter, ausreichend lange Wortanfänge/-bestandteile, normalisierte Umlaute und kleinere Tippfehler werden berücksichtigt. Zahlungsfloskeln, Monatsnamen und reine Zahlen sind keine eigenständige Zuordnungsgrundlage. Stornos und nachträgliche Korrekturen wirken unmittelbar auf die nächste Abfrage.

Der bestbewertete plausible Treffer füllt Kategorie und passenden Planbezug vor, auch bei mehreren Möglichkeiten. ★ kennzeichnet Alternativen in den bestehenden Auswahlfenstern. Starke Erfahrung auf demselben Konto hat Vorrang. Die Kategorien- und Planwahl bleibt immer vor dem Speichern prüfbar. Konto-/Betragsübereinstimmung oder Kategorie allein löst keine automatische Planzuordnung aus.

Historischer Planbezug wird auf eine passende Position im **Buchungsmonat** übertragen, bevorzugt anhand derselben Vorlagen-/Positionskennung. Automatische Planwahl braucht den freigegebenen Monatsplan. Feste Kontobindungen werden beachtet. Allgemeine Budgets ohne Kontobindung sind auch mit einem selbst ausgewählten Zahlungskonto zulässig. Bei Umbuchungen muss das Zielkonto passen. Alte Monatskennungen werden nicht blind übernommen. Ohne Buchungsliste kann ein eindeutiger Plantext helfen.

Manuelle Auswahl – einschließlich „Ohne Planbezug“ – wird nicht durch spätere automatische Antworten überschrieben. Nach einem inkompatiblen Konto-/Buchungsartwechsel oder einem Monatswechsel ist der Planbezug neu zu prüfen. Automatische Werte werden bei geänderter Beschreibung ohne neuen Treffer geleert. Der Vorschlagsdienst schreibt keine Finanzdaten. Erst Speichern erzeugt die Buchung und den ausdrücklich sichtbaren Planbezug. Lokale Kategorie-Merkeinträge alter Versionen werden hierfür nicht mehr verwendet.

## Logische Planvorauswahl für Sammelbudgets

Eine sicher erkannte Beschreibung kann jetzt die vollständige Kette vorfüllen, zum Beispiel **Edeka → Lebensmittel → Haushaltsbuch (Lebensmittel&co)**. Frühere ausdrückliche Zuordnungen werden wie bisher genutzt. Fehlt eine solche Zuordnung, wird das anhand des Beschreibungsmusters erkannte Kategorienergebnis auf ein passendes freigegebenes Sammelbudget des Buchungsmonats übertragen. Bei mehreren Budgets wird die bestbewertete Auswahl vorausgefüllt.

Ein allgemeines Budget ohne festes Zahlungskonto ist eine gültige kontenübergreifende Planposition. Es bleibt auch bei ausgeschöpftem/überschrittenem oder mit 0 € geplantem Budget für weitere tatsächliche Buchungen zuordenbar, damit die Plan-Ist-Abweichung korrekt sichtbar bleibt. Die Rangfolge nutzt Textähnlichkeit, bisherige Häufigkeit, Zahlungskonto und Aktualität passender Buchungen. Nahe Alternativen werden im Dialog benannt und bleiben auswählbar. Bei vollständigem Gleichstand entscheidet eine stabile Reihenfolge. Das ist keine Prozentwahrscheinlichkeit. Eine bloße manuelle Kategorie ohne passendes Beschreibungsmuster erzeugt weiterhin keinen beliebigen Planvorschlag. Unpassende feste Kontobindungen bleiben ausgeschlossen. Kontoabhängige Einzelverträge benötigen weiterhin passende Textmerkmale oder eine bekannte ausdrückliche Zuordnung.

Der Planbezug wird sichtbar als Vorschlag vorausgefüllt. Erst das ausdrückliche Speichern der neuen Buchung übernimmt ihn. Manuelle Kategorie-/Planauswahl bleibt geschützt.

## Planvorschläge bei 0 €

Ein Planbetrag von 0 € ist eine gültige Vergleichsbasis, etwa für ungeplante Verkaufseinnahmen. **Verkauf → Verkäufe** wird bei passender Einnahmenart, Konto-/Kategoriezuordnung und freigegebenem Monatsplan vorgeschlagen – auch bei fester Kontobindung und bereits erfassten Ist-Einnahmen. Der Planbetrag wird nicht verändert. Beim Speichern fließt die Einnahme über die sichtbare Planzuordnung in den Ist-Wert ein. Nicht null geplante, vollständig zugeordnete kontogebundene Einzelpositionen werden wie bisher als erledigt behandelt.

## Monatsentwicklung und Inhaberbilanz

Unter **Entwicklung → Monatsentwicklung** steuern die eingeklappten Monats- und Kontenfilter gemeinsam die Kategorieentwicklung, Monatsbilanz und Kontoentwicklung. Beim Zurücksetzen sind Vormonat, aktueller Monat und die nächsten zehn Monate ausgewählt. Die Monatsbilanz zeigt den Kontostand einschließlich Prognose auf einer zweiten Achse. Bei einer Kontenteilwahl zählen die zugehörigen Buchungskonten, die hinterlegten Planzuordnungen und die jeweiligen Bestandsprognosen.

Unter **Entwicklung → Nach Kontoinhaber** öffnet ein Tipp auf den Umbuchungsbetrag die Einzelbuchungen. Gleichnamige Konten lassen sich in Buchungszeilen anhand von Inhaber und Bank unterscheiden.

## Monatsabschluss

**Schnellerfassung (ohne Wechsel der Ansicht):** Monat → Kontostände → Kontoinhaber öffnen → Konto antippen → Ja → tatsächlichen Monatsendsaldo eingeben und speichern. Die Eingabe wird automatisch fokussiert; Nein öffnet die gefilterten Buchungen, Schließen bricht ab. Der gespeicherte Abgleichswert wird am Konto dargestellt, noch nicht als bestätigter Abschluss. Bereits bestätigte oder zukünftige Monate bieten keine direkte Schnellerfassung. Eine zwischenzeitliche Änderung desselben Abgleichswerts wird beim Speichern erkannt; Ansicht aktualisieren und neu prüfen.


Es gibt zwei Wege zur selben geführten Funktion:

- **Planung → Jahresplanung → Schloss-Symbol** des gewünschten Monats.
- **Monat → Kontostände → Monatsabschluss** (auch in der Monatsübersicht verfügbar) → Jahresplanung der Abschlüsse → gewünschten Monat öffnen. Diese gemeinsame Unteransicht enthält ausschließlich die Abschlusszustände und den Erfassungsfortschritt, keine Planungsoptionen oder Planungskennzahlen.

Die drei Schritte sind Kontenabgleich, Prüfungen und Monatsabschluss. Schreibberechtigte können die tatsächlichen Kontostände nach Inhabern gruppiert in einem Schritt speichern. Der Gesamtabschluss erfordert unverändert die vorhandenen Prüfungen. Zur Jahresplanung führt die Zurück-Schaltfläche. Die zusätzliche Schaltfläche „Monatsoptionen“ entfällt; Planung und Freigabe bleiben über die jeweiligen Matrix-Symbole erreichbar (lange drücken für Optionen).

Die gemeinsame Unteransicht übernimmt die HA-Sichtbarkeit des Monats. Bei einer zwischenzeitlichen Änderung im Kontenabgleich die Werte der Gruppe neu laden und vergleichen. Ein Konflikt bricht den gesamten Speichervorgang der Gruppe ab.


Ein bestätigter Monat kann bewusst wieder geöffnet werden. Bisherige Istsalden bleiben als Abgleichswerte erhalten. Nach der Korrektur normal erneut abschließen.

## Änderungen

Siehe [Changelog](CHANGELOG.md), [Release Notes und Rückweg](RELEASE_NOTES.md) und [Testanleitung](tests/QA.md).

**Mindestgeldeingang:** In Monat → Kontostände wird ein noch nicht erreichtes Ziel ab sieben Kalendertagen vor dem letzten Tag des laufenden Monats mit Warnfarbe, Restbetrag und verbleibenden Tagen hervorgehoben. Die Warnung ist auch in der geschlossenen Inhabergruppe sichtbar. Erreichte Ziele bleiben ohne Warnung; vergangene verfehlte Ziele werden als solche angezeigt. Die konfigurierbaren Push-Regeln bleiben davon unabhängig.

**Monatsbilanz (Monat → Übersicht):** Einnahmen, Ausgaben und Saldo (ohne interne Umbuchungen) stehen spaltenweise nebeneinander. Monatsplan, bisher gebuchte Zahlungen, noch anstehende Zahlungen (vordatierte Buchungen + ungedeckte, nicht entfallene Planreste) und Monatsendprognose bilden die Zeilen. Zuordnungen auch zu vordatierten Buchungen reduzieren den jeweiligen Planrest. Abweichung = Prognose minus Plan, bei abgeschlossenen Monaten Buchungsergebnis minus Plan. Keine Prognose ohne freigegebenen Plan, für vergangene offene Monate oder bei fehlenden Daten. Fehlende Planzuordnungen sind Teil der Zahlungen, nicht zusätzliche Zahlungen; sie können die Restbetragsprognose verzerren. Die Beträge sind Geldbewegungen, keine Bestandswerte.

**Hauptansichten wechseln:** In freien Inhaltsbereichen seitwärts wischen; der Würfel folgt dem Finger und bleibt bei einer Pause in seiner Position. Ab 30 % der Bildschirmbreite wird beim Loslassen zur Nachbaransicht gedreht, darunter kehrt die bisherige Ansicht zurück. Zurückziehen ist vor dem Loslassen möglich. Alternativ horizontal mit dem Trackpad scrollen. Die Reihenfolge und Sichtbarkeit folgen dem HA-Dashboard; am Rand findet kein Umlauf statt. Bei reduzierter Bewegung bleibt die fingergeführte Drehung sichtbar; nur das automatische Nachdrehen entfällt. Dialoge, Formulare und Diagramme behalten ihre Bedienung.

### Filter am rechten Bildschirmrand

Über das Trichtersymbol öffnest du die Filter der jeweiligen Ansicht. Ein Punkt kennzeichnet eine vom Standard abweichende Auswahl. Zum Schließen erneut auf den Griff, das Kreuz oder neben den Bereich tippen oder nach rechts wischen. Die Auswahl bleibt beim Schließen erhalten. Der Monatswechsel in der Kopfzeile bleibt verfügbar. Im Monatsraster blättert Wischen weiterhin zwischen Jahren.

Die Kontenauswahl zeigt zuerst die Inhaber. Der Name schaltet alle zugehörigen Konten. Der Pfeil öffnet oder schließt die Einzelkonten und lässt die Auswahl unverändert. Ein Minus steht für eine Teilauswahl. Bei Teilauswahl aktiviert der nächste Tipp auf den Namen alle Konten der Gruppe.

Unter Kategorien öffnet der Pfeil neben Ausgaben, Einnahmen oder Umbuchungen die Oberkategorien. Die Kategorieentwicklung zeigt nur Einnahmen und Ausgaben. Beträge und Farbpunkte stehen dort direkt im Filter. Der Name schaltet die ganze Gruppe. „Alle“ stellt die Auswahl wieder her.

Die Diskette links neben dem Schließen-Symbol speichert die Auswahl für dein HA-Konto. Beim nächsten Laden stehen die Filter auch auf anderen Geräten zur Verfügung. Der Rücksetzpfeil stellt die Standardwerte sofort und dauerhaft wieder her. Ohne Speichern gelten Änderungen bis zum Neuladen. Eine graue Monatsauswahl bedeutet, dass du den Einzelmonat in der Kopfzeile wählst. Ein direkter Sprung zur Buchungsliste eines Kontos hat Vorrang. Monatsentwicklung und Jahresplanung teilen eine manuell gewählte Monatsauswahl. Andere Ansichten verwenden den Kopfmonat oder das Zinsjahr. Der Abschluss umfasst immer alle Konten. Die Filter ändern keine Buchungen, Planfreigaben oder Zuordnungen.

### Filter in Monat → Übersicht

Die Kontenauswahl begrenzt den Kontostand, die Zahl der Abschlussbestände und den Risikoausblick. Kategorien ändern keine Kontosalden. Monatsbilanz, offene Vorschläge und Planzuordnung verwenden beide Filter. Für Planwerte gilt die Zuordnung der Planposition, für Istwerte die der Buchung. Ausgeblendete Zahlungen heben vorhandene Verknüpfungen nicht auf. Planpositionen ohne Konto können im Filter separat gewählt werden.

## Zeichenabstand
Unter Einstellungen → Design → Zeichenabstand die gewünschte Textgruppe einstellen. 0,0 px behält den ursprünglichen Abstand bei. Der Pfeil setzt nur diese Zeile zurück. Standard betrifft das ganze Design. Mit Speichern wird die Auswahl im persönlichen HA-Profil hinterlegt.
