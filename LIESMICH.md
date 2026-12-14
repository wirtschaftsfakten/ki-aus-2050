# KI aus 2050 – Version ohne API

Chat für die Projektpräsentation „Künstliche Intelligenz und Menschenwürde“. Lehrkräfte stellen Fragen auf dem iPad, ELIA, eine KI aus dem Jahr 2050, antwortet direkt aus ihrer Welt: zugespitzt, teils dramatisch, ausgedacht. Unter jeder Antwort steht klein der echte „Stand 2026“ mit Quellen.

Diese Version ersetzt den Ordner `KI-Chat` (Laptop-Server mit Claude-API).

## So funktioniert sie

- **Keine KI-Schnittstelle, kein Server, kein Schlüssel, keine Kosten.**
- Die erfundene Welt steht im Weltbuch `daten/welt_2050.md` (Zeitleiste 2026–2050: Bürobeben 2029, leerer Winter 2031, Würdegeld 2039, Artikel 2a 2044, die Stille 2047 …, dazu Arbeit, Medizin, Schule, Alltag). Alle Antworten passen dazu.
- 109 fertige Antworten liegen in `daten/antworten/` (8 Themendateien). Der „Stand 2026“-Teil stammt nur aus der geprüften Wissensbasis (`daten/wissen.md`, 43 Quellen in `daten/quellen.json`).
- Fragen zu echten Personen, Lottozahlen, Sportergebnissen oder Waffen beantwortet ELIA in der Rolle nicht („Auskunftsgesetz 2038“). Fragt jemand, ob das echt ist, sagt sie ehrlich: Gedankenexperiment.
- Tippt jemand eine Frage ein, sucht die Seite selbst im Browser die passendste Antwort: Stichwörter, Wortstämme, Synonyme und Tippfehler werden berücksichtigt. Passt nichts sicher, weicht ELIA in der Rolle aus („nicht im Archiv gespeichert“) und schlägt Fragen vor. Sie kann also keine Fakten oder Quellen erfinden.
- Die ganze App ist **eine Datei** (`index.html`, ca. 90 KB) und läuft auch ohne Internet.

## Öffnen in der Schule

**Online-Link (empfohlen):** https://claude.ai/artifact/TNqH8kRKoJ5hwEfgNmuLQv
- Der Link ist erst privat. Über **Teilen** auf der Seite freigeben (Link für alle), dann funktioniert er für jeden ohne Anmeldung, auch wenn dein PC aus ist.
- Auf dem iPad in Safari öffnen, dann *Teilen → Zum Home-Bildschirm* oder einfach im Browser lassen.

**Ohne Internet:** `index.html` auf einen Laptop oder USB-Stick kopieren und im Browser öffnen. Auf dem iPad funktioniert das Öffnen aus der Dateien-App nicht zuverlässig, dafür also den Link nehmen.

**Am Präsentationstag:** Die Seite einmal vorher öffnen und testen. Mit „Neues Gespräch“ wird geleert, nach 8 Minuten ohne Eingabe passiert das von allein.

## Antworten ändern oder ergänzen

1. Die passende Datei in `daten/antworten/` mit einem Texteditor öffnen. Oben in `01_elia.md` steht, wie ein Eintrag aufgebaut ist (F = Fragen, S = Stichwörter, W = Folgefragen, STAND = echter Stand mit Quellen).
2. `TESTEN.bat` doppelklicken. Das baut die Seite neu und prüft alles (zurzeit 206 Tests).
3. Neue Version online stellen: Claude bitten, `online/ki-aus-2050.html` erneut zu veröffentlichen (der Link bleibt gleich).

## Ordner

| Datei/Ordner | Inhalt |
|---|---|
| `index.html` | fertige App, eine Datei |
| `online/ki-aus-2050.html` | gleiche App, Fassung für den Online-Link |
| `daten/antworten/` | die 109 Antworten in 8 Themendateien (hier ändern) |
| `daten/quellen.json` | 43 geprüfte Quellen Q1–Q43 |
| `daten/welt_2050.md` | Weltbuch der erfundenen Welt 2050 |
| `daten/wissen.md` | geprüfte Wissensbasis für den Stand-2026-Teil |
| `quelle/` | Aussehen (`style.css`), Suche (`suche.js`), Bedienung (`app.js`), Gerüst (`vorlage.html`) |
| `werkzeuge/` | Bau- und Testskript (Node.js) |

## Technik und Entscheidungen

- HTML, CSS und JavaScript ohne Frameworks, keine externen Dateien, Systemschrift. Dadurch lädt alles sofort und funktioniert offline.
- **Warum keine echte Sprach-KI im Browser?** Lokale Sprachmodelle (z. B. WebLLM) brauchen Gigabytes an Download und viel Grafikleistung. Auf einem Schul-iPad wären sie zu langsam und unzuverlässig, außerdem könnten sie Fakten erfinden.
- **Suche:** TF-IDF-Gewichtung (seltene Wörter zählen mehr), Ähnlichkeit zu vorformulierten Fragen und eine Abdeckungsprüfung. Erst wenn mindestens 40 % der Frage abgedeckt sind, wird geantwortet. So bekommt „Wie wird das Wetter morgen?“ keine falsche Antwort.
- Hell- und Dunkelmodus, iPad quer und hochkant getestet (Chrome headless, 1180×820 und 820×1180).

## Kosten und Material

- Kosten: 0 €. Weder API noch Hosting kosten etwas, der Link läuft über das vorhandene Claude-Konto.
- Material: iPad mit Safari und WLAN in der Schule (für den Link). Sonst Tisch, Plakat, Pinnwand und Rafaels Roboterarm wie im Zwischenbericht.

## Tests (14.12.2026)

`TESTEN.bat` → **206 von 206 bestanden**:
- Daten: Alle Quellennummern existieren und stehen nur im Stand-2026-Teil, alle Links sind https, das Weltbuch hat keine Quellennummern.
- 86 frei formulierte Fragen, auch zum Alltag (Autos, Liebe, Lotto, Mars, Kirche …) und mit Tippfehlern („gibts 2050 noch artze“), landen bei der richtigen Antwort.
- 3 themenfremde Fragen werden ehrlich abgelehnt.
- Jede der 109 Hauptfragen findet ihre eigene Antwort.

Noch offen: Test auf dem echten Schul-iPad im Schul-WLAN (manche Schulnetze sperren Seiten, dann `index.html` vom Laptop nutzen).
