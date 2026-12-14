// Findet zu einer frei getippten Frage die passendste Antwort aus der Datenbank.
// Läuft komplett im Browser (und in Node für die Tests), ohne Internet.
"use strict";

const FUELLWOERTER = new Set((
  "aber alle allem als also am an auch auf aus bei beim bin bis da damit dann das dass dem den denn der des dich die dies diese diesem dieser dir doch du durch ein eine einem einen einer eines er es etwas euch euer eure eurem euren eurer für gab gibt gibts hab habe haben hat hatte ich ihr ihre ihren im in ist ja jede jeder jetzt kannst man mehr mein meine meinen meinem meiner dein deine deinen deinem deiner mich mir mit muss nach noch nun nur ob oder schon sein seine seinen sich sie sind so über um und uns unser unsere unseren vom von vor war waren was weil welche welcher welches wenn werden wie wieso warum wird wir wo zu zum zur bitte mal eigentlich genau eher sehr kein keine keinen keiner passiert 2050 2026"
).split(/\s+/).map(w => normal(w)));

// Wörter mit gleicher Bedeutung auf ein Grundwort abbilden (nach dem Stemming)
const SYNONYME = {
  job: "arbeit", jobs: "arbeit", arbeitsplatz: "arbeit", arbeitsplaetz: "arbeit", beruf: "arbeit", berufl: "arbeit",
  arbeitslos: "arbeit", beschaeftigt: "arbeit", erwerbstaetig: "arbeit",
  aerzt: "arzt", aerztinn: "arzt", aerztin: "arzt", doktor: "arzt", mediziner: "arzt",
  krankenhaus: "klinik", spital: "klinik",
  chef: "arbeitgeb", firma: "unternehm", firm: "unternehm", betrieb: "unternehm",
  roboterarm: "robot", robotik: "robot", robot: "robot",
  jugendlich: "kind", schuel: "kind", schueler: "kind",
  lehrkraeft: "lehr", lehrkraft: "lehr", lehrerinn: "lehr", lehrer: "lehr",
  entwicklungslaend: "entwicklungsland", drittweltlaend: "entwicklungsland", schwellenlaend: "entwicklungsland",
  industrielaend: "industrieland", reich: "reich", wohlhab: "reich",
  aermer: "arm", aermst: "arm", armut: "arm",
  ueberwach: "ueberwach", ueberwacht: "ueberwach", ueberwachung: "ueberwach", kontroll: "ueberwach",
  gefuehl: "gefuehl", emotion: "gefuehl", fuehl: "gefuehl",
  gesetz: "gesetz", gesetzlich: "gesetz", regel: "regel", regul: "regel", regulier: "regel", vorschrift: "regel", regelt: "regel",
  strom: "energ", energi: "energ", stromverbrauch: "energ",
  diskriminier: "diskrimin", diskrimin: "diskrimin", benachteil: "diskrimin", rassist: "diskrimin", rassism: "diskrimin",
  fehl: "fehl", irr: "fehl", irrtum: "fehl",
  tod: "tod", sterb: "tod", toet: "tod", stirbt: "tod",
  wuerd: "wuerd", menschenwuerd: "wuerd",
  ki: "ki", kuenstlich: "ki", intelligenz: "ki",
};

function normal(t) {
  return t.toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function stamm(w) {
  if (/^\d+$/.test(w)) return w;
  for (const endung of ["innen", "ungen", "heit", "keit", "ern", "en", "er", "es", "em", "e", "n", "s"]) {
    if (w.endsWith(endung) && w.length - endung.length >= 4) { w = w.slice(0, -endung.length); break; }
  }
  if (w.endsWith("ung") && w.length > 7) w = w.slice(0, -3);
  return SYNONYME[w] || w;
}

function woerter(text) {
  const alle = normal(text).split(" ").filter(w => w.length > 1);
  const ohne = alle.filter(w => !FUELLWOERTER.has(w)).map(stamm).filter(w => !FUELLWOERTER.has(w));
  // Besteht eine Frage nur aus Füllwörtern („Wer bist du?“), trotzdem damit suchen
  return ohne.length ? ohne : alle.map(stamm);
}

// Tippfehler-Abstand; vertauschte Nachbarbuchstaben („artze“) zählen als ein Fehler
function abstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let zeilenMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      zeilenMin = Math.min(zeilenMin, d[i][j]);
    }
    if (zeilenMin > max) return max + 1;
  }
  return d[a.length][b.length];
}

const MINDESTPUNKTE = 4;
const MINDESTABDECKUNG = 0.4;

function KI2050Suche(eintraege) {
  const docs = eintraege.map(e => {
    const fragen = e.fragen.map(f => new Set(woerter(f)));
    return {
      e,
      fragen,
      frage: new Set(fragen.flatMap(s => [...s])),
      stich: new Set(e.stichwoerter.flatMap(woerter)),
      text: new Set(woerter((e.antwort + " " + (e.stand || "")).replace(/\[Q\d+\]/g, ""))),
    };
  });
  const df = new Map();
  for (const d of docs) for (const w of new Set([...d.frage, ...d.stich, ...d.text])) df.set(w, (df.get(w) || 0) + 1);
  const vokabular = [...df.keys()];
  const idf = w => Math.log(1 + docs.length / (df.get(w) || docs.length));
  const maxIdf = Math.log(1 + docs.length);

  // Unbekannte Wörter (Tippfehler, zusammengesetzte Wörter) auf bekannte abbilden
  function auffloesen(w) {
    if (df.has(w)) return [[w, 1]];
    const treffer = [];
    for (const v of vokabular) {
      if (v.length < 4) continue;
      const max = w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0;
      // Bei kurzen Wörtern nur vertauschte Buchstaben („artz“) als Tippfehler werten
      const kurzOk = w.length > 4 || [...w].sort().join("") === [...v].sort().join("");
      if (max && kurzOk && abstand(w, v, max) <= max) treffer.push([v, 0.8]);
      else if (w.length >= 8 && v.length >= 6 && w.includes(v)) treffer.push([v, 0.6]);
      else if (w.length >= 5 && v.startsWith(w)) treffer.push([v, 0.7]);
    }
    return treffer.sort((a, b) => b[0].length - a[0].length).slice(0, 3);
  }

  function suchen(frage) {
    const roh = [...new Set(woerter(frage))];
    const aufgeloest = roh.map(w => auffloesen(w));
    const anfrage = aufgeloest.flat();
    if (!anfrage.length) return [];
    const menge = new Set(anfrage.map(a => a[0]));
    const ergebnisse = docs.map(d => {
      // Anteil der Frage, den dieser Eintrag abdeckt (unbekannte Wörter zählen voll dagegen)
      let gesamt = 0, gedeckt = 0;
      for (const a of aufgeloest) {
        const g = a.length ? Math.max(...a.map(([w]) => idf(w))) : maxIdf;
        gesamt += g;
        if (a.some(([w]) => d.frage.has(w) || d.stich.has(w) || d.text.has(w))) gedeckt += g;
      }
      const abdeckung = gesamt ? gedeckt / gesamt : 0;
      let punkte = 0;
      for (const [w, faktor] of anfrage) {
        const gewicht = d.frage.has(w) ? 3 : d.stich.has(w) ? 2.5 : d.text.has(w) ? 0.6 : 0;
        punkte += gewicht * faktor * idf(w);
      }
      // Ähnlichkeit zur nächstliegenden vorformulierten Frage
      let besteAehnlichkeit = 0;
      for (const f of d.fragen) {
        if (!f.size) continue;
        let gemeinsam = 0;
        for (const w of menge) if (f.has(w)) gemeinsam += idf(w);
        let alle = 0;
        for (const w of new Set([...menge, ...f])) alle += idf(w);
        besteAehnlichkeit = Math.max(besteAehnlichkeit, gemeinsam / alle);
      }
      punkte += besteAehnlichkeit * 8;
      return { eintrag: d.e, punkte, abdeckung, sicher: punkte >= MINDESTPUNKTE && abdeckung >= MINDESTABDECKUNG };
    });
    return ergebnisse.filter(r => r.punkte > 0).sort((a, b) => b.punkte - a.punkte);
  }

  return { suchen, woerter };
}

if (typeof module !== "undefined") module.exports = { KI2050Suche, MINDESTPUNKTE, woerter };
