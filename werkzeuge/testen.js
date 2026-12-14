// Automatische Tests: Daten prüfen, index.html bauen, Suche mit frei formulierten Fragen testen.
// Aufruf: node werkzeuge/testen.js   (oder Doppelklick auf TESTEN.bat)
"use strict";
const fs = require("fs");
const path = require("path");
const { bauen } = require("./bauen");
const { KI2050Suche } = require("../quelle/suche");

const basis = path.resolve(__dirname, "..");
let ok = 0, fehler = 0;
function pruefe(name, bedingung, info = "") {
  bedingung ? ok++ : fehler++;
  if (!bedingung || process.argv.includes("-v")) console.log((bedingung ? "OK     " : "FEHLER ") + name + (info ? `  (${info})` : ""));
}

// 1. Bauen (prüft Folgefragen, Quellennummern und dass sie nur im STAND-Teil stehen)
const { eintraege, quellen } = bauen();
pruefe("index.html gebaut", fs.existsSync(path.join(basis, "index.html")));
pruefe("Mindestens 100 Antworten", eintraege.length >= 100, `${eintraege.length}`);
const qids = new Set(quellen.map(q => q.id));
pruefe("Alle Quellen haben https-Links", quellen.every(q => q.url.startsWith("https://")));
const welt = fs.readFileSync(path.join(basis, "daten/welt_2050.md"), "utf8");
pruefe("Weltbuch 2050 enthält keine Quellennummern", !/\[Q\d+\]/.test(welt));
const benutzt = new Set(eintraege.flatMap(e => [...e.stand.matchAll(/\[(Q\d+)\]/g)].map(m => m[1])));
pruefe("Antworten nutzen viele verschiedene Quellen", benutzt.size >= 35, `${benutzt.size} von ${qids.size}`);
const zuLang = eintraege.filter(e => e.antwort.length + e.stand.length > 1700).map(e => e.id);
pruefe("Keine Antwort länger als 1.700 Zeichen", !zuLang.length, zuLang.join(", "));
pruefe("Fachthemen haben einen Stand-2026-Teil",
  ["arbeit-2050", "aerzte-2050", "leben-tod", "internet", "armut", "ki-gesetz", "diskriminierung", "ausbeutung"].every(id => eintraege.find(e => e.id === id)?.stand));

// 2. Suche: frei formulierte Fragen (nicht wortgleich mit der Datenbank) -> erwartete Antwort
const suche = KI2050Suche(eintraege);
const faelle = [
  ["Hallo, wer bist du denn?", ["wer-bist-du", "hallo"]],
  ["Bist du echt aus der Zukunft oder ist das Fake?", ["wirklich-zukunft"]],
  ["Wie viele Leute werden wegen KI arbeitslos?", ["jobs-zahlen", "arbeit-2050"]],
  ["Haben die Menschen 2050 noch einen Job?", ["arbeit-2050"]],
  ["welche jobs fallen weg", ["welche-berufe", "jobs-zahlen"]],
  ["Sind Frauen benachteiligt durch KI im Job?", ["frauen-arbeit"]],
  ["Darf meine Firma mich mit Kameras und KI kontrollieren?", ["ueberwachung-arbeit"]],
  ["Was regelt die DSGVO bei KI?", ["datenschutz"]],
  ["Entscheidet KI ob ich eingestellt werde?", ["bewerbung"]],
  ["Wie arbeiten Menschen und Maschinen zusammen?", ["weiterbildung", "mensch-maschine"]],
  ["Gibt es in Zukunft noch Lehrer in der Schule?", ["schule-2050"]],
  ["Was macht ein Roboterarm in der Zukunft?", ["roboter"]],
  ["Wer verdient Geld mit KI?", ["wirtschaft-gewinner", "wirtschaft-potenzial"]],
  ["Ist KI rassistisch?", ["diskriminierung"]],
  ["Werden Arbeiter in Afrika für KI ausgenutzt?", ["ausbeutung"]],
  ["Gibt es ein Punktesystem für Bürger wie in China?", ["social-scoring"]],
  ["Was steht im AI Act?", ["ki-gesetz"]],
  ["Gibt es ein internationales KI-Abkommen?", ["weltweite-regeln"]],
  ["Kann man Videos noch glauben?", ["deepfakes"]],
  ["Ist künstliche Intelligenz nun gut oder schlecht für uns?", ["chancen-risiken"]],
  ["Braucht man 2050 noch einen Arzt?", ["aerzte-2050"]],
  ["Findet KI Tumore früher?", ["krebs"]],
  ["Darf ein Computer entscheiden ob ein Patient stirbt?", ["leben-tod"]],
  ["Was passiert wenn die KI eine falsche Diagnose macht?", ["medizin-fehler"]],
  ["Bekommt meine Krankenkasse meine Daten?", ["gesundheitsdaten"]],
  ["Haben Menschen in Afrika Zugang zu moderner Medizin?", ["medizin-arme-laender"]],
  ["Gibt es genug Pflegepersonal?", ["fachkraefte-medizin"]],
  ["Was sind die Grundsätze der Weltgesundheitsorganisation?", ["who-prinzipien"]],
  ["Wie viele Menschen sind noch ohne Internet?", ["internet"]],
  ["Hilft KI den armen Ländern?", ["arm-reich"]],
  ["Was ist der Unterschied zwischen Industrieland und Entwicklungsland?", ["entwicklungsland"]],
  ["Wie viele Menschen leben unter der Armutsgrenze?", ["armut"]],
  ["Wie arbeiten die Menschen in armen Ländern?", ["informelle-arbeit"]],
  ["Wie viele Kinder können nicht zur Schule gehen?", ["bildung-welt"]],
  ["Wie viel Energie brauchen Rechenzentren?", ["energie"]],
  ["Was kann KI nicht?", ["grenzen"]],
  ["Lügt KI manchmal?", ["halluzination"]],
  ["Wird KI irgendwann klüger als wir?", ["mensch-maschine"]],
  ["Übernehmen die Roboter die Welt?", ["weltherrschaft", "roboter"]],
  ["Kann KI blinden Menschen helfen?", ["inklusion"]],
  ["Was ist eigentlich Menschenwürde?", ["menschenwuerde"]],
  ["Wie definiert man KI?", ["ki-definition"]],
  ["Was heißt Digitalisierung?", ["digitalisierung"]],
  ["Was meint der Ethikrat?", ["ethikrat"]],
  ["Wer haftet bei Fehlern von KI?", ["verantwortung", "medizin-fehler"]],
  ["Hast du Gefühle?", ["bewusstsein"]],
  ["Wie ist das Leben im Jahr 2050?", ["welt-2050", "alltag-tag"]],
  ["Was sollen wir heute anders machen?", ["besser-machen"]],
  ["Worum geht es in eurem Projekt?", ["projekt"]],
  ["Danke dir!", ["danke"]],
  ["Wie funktionierst du technisch?", ["wie-funktionierst-du"]],
  // Welt 2050 und Alltag
  ["Gibt es bei euch noch Autos?", ["verkehr"]],
  ["Was sind die Lottozahlen von nächster Woche?", ["lotto"]],
  ["Wer ist 2050 Bundeskanzler?", ["personen", "wahlen-politik"]],
  ["Haben Menschen eine Beziehung mit einer KI?", ["liebe"]],
  ["Wer gewinnt die WM 2030?", ["sportergebnis"]],
  ["Waren schon Menschen auf dem Mars?", ["weltraum"]],
  ["Kann man noch mit Bargeld zahlen?", ["geld"]],
  ["Bekommt jeder ein Grundeinkommen?", ["wuerdegeld"]],
  ["Gehen die Leute noch in die Kirche?", ["religion"]],
  ["Hat jeder noch ein Handy?", ["geraete"]],
  ["Gab es eine neue Pandemie?", ["leerer-winter"]],
  ["Wie geht es Afrika in der Zukunft?", ["afrika"]],
  ["Wie heiß wird es durch den Klimawandel?", ["klima"]],
  ["Sind die Menschen einsam?", ["einsamkeit"]],
  ["Gibt es noch echtes Fleisch?", ["essen"]],
  ["Gibt es einen dritten Weltkrieg?", ["militaer"]],
  ["Gibt es Kriege mit Robotern?", ["roboterkrieg", "militaer"]],
  ["Kämpfen Drohnen gegeneinander?", ["roboterkrieg"]],
  ["Sterben im Krieg noch Soldaten?", ["krieg-opfer"]],
  ["Gibt es noch eine Wehrpflicht?", ["bundeswehr"]],
  ["Gibt es Richter aus Computern?", ["justiz"]],
  ["Gibt es weniger Kriminalität?", ["polizei"]],
  ["Wer kümmert sich um alte Menschen im Pflegeheim?", ["pflege-alte"]],
  ["Gibt es Psychotherapie mit KI?", ["psyche"]],
  ["Wie lange leben die Menschen bei euch?", ["lebenserwartung"]],
  ["Gibt es noch Handwerker?", ["handwerk"]],
  ["Wie hoch ist das Gehalt bei euch?", ["gehalt"]],
  ["Wer hat das meiste Geld und Vermögen?", ["vermoegen"]],
  ["Ist die Schere zwischen Arm und Reich größer geworden?", ["vermoegen", "wirtschaft-gewinner"]],
  ["Was ist mit der Mittelschicht?", ["mittelschicht"]],
  ["Ist alles teurer geworden?", ["preise"]],
  ["Gibt es Inflation?", ["preise"]],
  ["Wie ist das Gehalt der Arbeiterklasse?", ["gehalt"]],
  ["Muss man noch Steuern zahlen?", ["steuern"]],
  ["Bekomme ich noch Rente?", ["rente"]],
  ["Gibt es noch Bauarbeiter?", ["handwerk"]],
  ["Gibt es noch Busfahrer?", ["berufe-liste"]],
  ["Gibt es noch Bäcker?", ["berufe-liste"]],
  ["Gibt es noch Kassierer?", ["berufe-liste", "welche-berufe"]],
  ["Gibt es noch Polizisten?", ["berufe-liste", "polizei"]],
  ["Gibt es noch Piloten?", ["berufe-liste"]],
  ["Muss man noch programmieren lernen?", ["programmierer"]],
  ["Gibt es Zeitreisen?", ["zeitkanal"]],
  ["Wie alt bist du eigentlich?", ["alter"]],
  ["Was ist 2029 passiert?", ["buerobeben"]],
  ["Was war die Stille?", ["stille-2047"]],
  ["Was ist seit unserer Zeit alles passiert?", ["zeitleiste"]],
  ["Wie viele Tage arbeitet man pro Woche?", ["drei-tage-woche"]],
  ["Was wird aus mir?", ["eigene-zukunft"]],
  ["Wie ist Deutschland 2050?", ["deutschland"]],
  ["Wie macht man Urlaub bei euch?", ["reisen"]],
  ["Gibt es noch Kinos und echte Musiker?", ["musik-kunst"]],
  // Tippfehler und Kleinschreibung
  ["gibts 2050 noch artze", ["aerzte-2050"]],
  ["wie vile menschen sind offlien", ["internet"]],
  ["diskriminirung durch ki", ["diskriminierung"]],
];
for (const [frage, erwartet] of faelle) {
  const bester = suche.suchen(frage)[0];
  const gut = bester && bester.sicher && erwartet.includes(bester.eintrag.id);
  pruefe(`Suche: „${frage}“`, gut, bester ? `${bester.eintrag.id}, ${bester.punkte.toFixed(1)} Punkte, Abdeckung ${bester.abdeckung.toFixed(2)}` : "nichts");
}

// 3. Fragen ohne Bezug sollen keine falsche Antwort bekommen
for (const frage of ["Wie backe ich einen Apfelkuchen?", "Was ist die Hauptstadt von Frankreich?", "Wie viel ist sieben mal acht?"]) {
  const bester = suche.suchen(frage)[0];
  pruefe(`Ohne Bezug: „${frage}“ -> keine Antwort`, !bester || !bester.sicher, bester ? `${bester.eintrag.id}, ${bester.punkte.toFixed(1)}, Abdeckung ${bester.abdeckung.toFixed(2)}` : "");
}

// 4. Jede Hauptfrage findet ihren eigenen Eintrag
for (const e of eintraege) {
  const bester = suche.suchen(e.fragen[0])[0];
  pruefe(`Hauptfrage findet sich selbst: ${e.id}`, bester && bester.eintrag.id === e.id, bester ? bester.eintrag.id : "");
}

console.log(`\n${ok} von ${ok + fehler} Tests bestanden.`);
process.exit(fehler ? 1 : 0);
