// Baut aus quelle/ und daten/ die eine Datei index.html, die man überall öffnen kann.
// Aufruf: node werkzeuge/bauen.js   (oder Doppelklick auf BAUEN.bat)
"use strict";
const fs = require("fs");
const path = require("path");

const basis = path.resolve(__dirname, "..");
const lesen = p => fs.readFileSync(path.join(basis, p), "utf8");

function antwortenLesen() {
  const ordner = path.join(basis, "daten", "antworten");
  const text = fs.readdirSync(ordner).filter(f => f.endsWith(".md")).sort()
    .map(f => fs.readFileSync(path.join(ordner, f), "utf8")).join("\n").replace(/\r\n/g, "\n");
  const teile = text.split(/^### (\S+)[ \t]*$/m);
  const eintraege = [];
  for (let i = 1; i < teile.length; i += 2) {
    const id = teile[i];
    const zeilen = teile[i + 1].replace(/^\n+/, "").split("\n");
    const kopf = {};
    while (zeilen.length && /^[FSW]:/.test(zeilen[0])) {
      const z = zeilen.shift();
      kopf[z[0]] = z.slice(2).trim();
    }
    // Alles nach dem nächsten "# "-Titel gehört zur Einleitung der nächsten Datei
    const [koerper] = zeilen.join("\n").split(/^# /m);
    const [antwort, stand = ""] = koerper.split(/^STAND:\s*/m).map(s => s.trim());
    if (!kopf.F || !antwort) throw new Error(`Eintrag „${id}“: F:-Zeile oder Antworttext fehlt`);
    eintraege.push({
      id,
      fragen: kopf.F.split("|").map(s => s.trim()).filter(Boolean),
      stichwoerter: (kopf.S || "").split(",").map(s => s.trim()).filter(Boolean),
      weiter: (kopf.W || "").split(",").map(s => s.trim()).filter(Boolean),
      antwort,
      stand,
    });
  }
  return eintraege;
}

function pruefen(eintraege, quellen) {
  const ids = new Set(eintraege.map(e => e.id));
  const qids = new Set(quellen.map(q => q.id));
  const fehler = [];
  if (ids.size !== eintraege.length) fehler.push("Doppelte IDs in antworten.md");
  for (const e of eintraege) {
    for (const w of e.weiter) if (!ids.has(w)) fehler.push(`${e.id}: Folgefrage „${w}“ gibt es nicht`);
    if (/\[Q\d+\]/.test(e.antwort)) fehler.push(`${e.id}: Quellennummern gehören nur in den STAND-Teil`);
    for (const [, q] of e.stand.matchAll(/\[(Q\d+)\]/g)) if (!qids.has(q)) fehler.push(`${e.id}: Quelle ${q} fehlt in quellen.json`);
    if (e.stand && !/\[Q\d+\]/.test(e.stand)) fehler.push(`${e.id}: STAND-Teil ohne Quelle`);
  }
  return fehler;
}

function bauen() {
  const eintraege = antwortenLesen();
  const quellen = JSON.parse(lesen("daten/quellen.json"));
  const fehler = pruefen(eintraege, quellen);
  if (fehler.length) { console.error("FEHLER:\n- " + fehler.join("\n- ")); process.exit(1); }
  const daten = JSON.stringify({ eintraege, quellen }).replace(/</g, "\\u003c");
  const ersetzen = { "/*STYLE*/": lesen("quelle/style.css"), "/*DATEN*/": `const DATEN = ${daten};`,
    "/*SUCHE*/": lesen("quelle/suche.js"), "/*APP*/": lesen("quelle/app.js") };
  let html = lesen("quelle/vorlage.html");
  for (const [platzhalter, inhalt] of Object.entries(ersetzen)) html = html.split(platzhalter).join(inhalt);
  fs.writeFileSync(path.join(basis, "index.html"), html, "utf8");
  // Fassung für den Online-Link (Claude-Artifact): dort kommt das HTML-Gerüst vom Server
  const online = html
    .replace(/<!doctype html>\s*<html lang="de">\s*<head>\s*/i, "")
    .replace(/<meta charset="utf-8">\s*<meta name="viewport"[^>]*>\s*/, "")
    .replace(/<\/head>\s*<body>\s*/, "")
    .replace(/\s*<\/body>\s*<\/html>\s*$/, "\n");
  fs.mkdirSync(path.join(basis, "online"), { recursive: true });
  fs.writeFileSync(path.join(basis, "online", "ki-aus-2050.html"), online, "utf8");
  console.log(`index.html gebaut: ${eintraege.length} Antworten, ${quellen.length} Quellen, ${(html.length / 1024).toFixed(0)} KB`);
  return { eintraege, quellen };
}

if (require.main === module) bauen();
module.exports = { bauen, antwortenLesen };
