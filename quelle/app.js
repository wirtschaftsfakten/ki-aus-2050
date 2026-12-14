// Oberfläche: Fragen entgegennehmen, passende Antwort suchen, mit Quellen anzeigen.

const verlaufEl = document.getElementById("verlauf");
const startEl = document.getElementById("start");
const formular = document.getElementById("formular");
const frageEl = document.getElementById("frage");
const sendenEl = document.getElementById("senden");

const LEERLAUF_MS = 8 * 60 * 1000; // nach 8 Minuten ohne Eingabe: neues Gespräch
const RUHIG = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const quellen = Object.fromEntries(DATEN.quellen.map(q => [q.id, q]));
const nachId = Object.fromEntries(DATEN.eintraege.map(e => [e.id, e]));
const suche = KI2050Suche(DATEN.eintraege);
let laeuft = false;
let leerlaufTimer = null;
let zuletzt = null; // ID der letzten Antwort
let ausweichZaehler = 0;

// Wenn keine Antwort sicher passt: ehrlich bleiben, aber in der Rolle
const AUSWEICHEN = [
  "Dazu ist im Zeitarchiv nichts Gesichertes gespeichert, und raten darf ich nicht. Fragt es anders, oder nehmt eine dieser Fragen:",
  "Der Zeitkanal hat eure Frage nur bruchstückhaft übertragen. Versucht es mit anderen Worten, oder fragt mich hiernach:",
  "Darüber gibt mein Archiv keine Auskunft. Entweder ist es nicht gespeichert, oder das Auskunftsgesetz von 2038 sperrt es. Darüber kann ich aber erzählen:",
  "Diese Frage verstehe ich nicht sicher genug, und ich erfinde nichts. Vielleicht meint ihr eine davon:",
];

// ------------------------------------------------------------------ Darstellung

function esc(t) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inline(t) {
  return t
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<em>$2</em>");
}

function markdown(roh) {
  let html = "", liste = null, absatz = [];
  const absatzEnde = () => { if (absatz.length) { html += "<p>" + inline(absatz.join("<br>")) + "</p>"; absatz = []; } };
  const listeEnde = () => { if (liste) { html += `</${liste}>`; liste = null; } };
  for (const z of esc(roh).split("\n")) {
    const ul = z.match(/^\s*[-•]\s+(.*)$/);
    const ol = z.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      absatzEnde();
      const art = ul ? "ul" : "ol";
      if (liste !== art) { listeEnde(); html += `<${art}>`; liste = art; }
      html += "<li>" + inline((ul || ol)[1]) + "</li>";
    } else if (!z.trim()) {
      absatzEnde(); listeEnde();
    } else {
      listeEnde();
      absatz.push(z);
    }
  }
  absatzEnde(); listeEnde();
  return html;
}

// Antwort aus 2050, darunter klein der echte Stand 2026; [Q7] -> nummerierte Marke mit Quellenliste
function antwortHtml(text, stand = "") {
  const nummern = new Map();
  const marken = html => html.replace(/\[(Q\d+)\]/g, (_, id) => {
    if (!quellen[id]) return "";
    if (!nummern.has(id)) nummern.set(id, nummern.size + 1);
    return `<a class="marke-q" href="#" data-n="${nummern.get(id)}">${nummern.get(id)}</a>`;
  });
  let html = marken(markdown(text));
  if (stand) html += `<div class="stand"><h4>Stand 2026</h4>${marken(markdown(stand))}</div>`;
  if (nummern.size) {
    html += `<div class="quellen"><h4>Quellen</h4><ol>` + [...nummern].map(([id, n]) => {
      const q = quellen[id];
      return `<li data-n="${n}"><span class="marke-q">${n}</span><span><a href="${esc(q.url)}" target="_blank" rel="noopener noreferrer">${esc(q.titel)}</a><br><span class="art">${esc(q.herausgeber)}, ${esc(q.jahr)}</span></span></li>`;
    }).join("") + `</ol></div>`;
  }
  return html;
}

function knoepfe(ids, titel) {
  const liste = ids.map(id => nachId[id]).filter(Boolean);
  if (!liste.length) return "";
  return `<div class="weiter"><span>${titel}</span>` +
    liste.map(e => `<button type="button" class="weiter-frage" data-id="${e.id}">${esc(e.fragen[0])}</button>`).join("") + `</div>`;
}

function nachrichtAnhaengen(art, inhaltHtml) {
  startEl.hidden = true;
  const el = document.createElement("div");
  el.className = "nachricht " + art;
  el.innerHTML = `<div class="blase">${inhaltHtml}</div>`;
  verlaufEl.appendChild(el);
  return el;
}

function nachUnten(el) {
  el.scrollIntoView({ block: "start", behavior: RUHIG ? "auto" : "smooth" });
}

const warten = ms => new Promise(r => setTimeout(r, ms));
const roboter = document.getElementById("roboter");

// ------------------------------------------------------------------ Such-Animation
// Punkt-Weltkugel (Canvas) mit Datenbögen zwischen Archivknoten, dazu ein Protokoll,
// ein Zähler und ein Fortschrittsbalken. Dauer etwa 4 Sekunden.

const ORTE = { // Breite, Länge
  Leipzig: [51.3, 12.4], Kiruna: [67.9, 20.2], Nairobi: [-1.3, 36.8], Mumbai: [19.1, 72.9],
  "São Paulo": [-23.5, -46.6], "New York": [40.7, -74.0], Tokio: [35.7, 139.7], Lagos: [6.5, 3.4],
  Jakarta: [-6.2, 106.8], Mondstation: [80, -150],
};
const PROTOKOLL = [
  "Zeitkanal 2026 → 2050 geöffnet",
  "Handshake mit Archivknoten Leipzig",
  "Spiegelserver Kiruna antwortet (−31 °C, Kühlung ok)",
  "Frage in Sprache von 2050 übersetzt",
  "Durchsuche Chroniken 2026–2050",
  "Gleiche mit Weltbuch ab (Bürobeben, leerer Winter, Stille …)",
  "Frage Knoten Nairobi, Mumbai, São Paulo ab",
  "Filter Auskunftsgesetz 2038 angewendet",
  "Lade Stand-2026-Quellen (43 geprüft)",
  "Entferne unbelegte Behauptungen",
  "Komprimiere Antwort für den Zeitkanal (nur Text)",
];
const uhrzeit = () => new Date().toTimeString().slice(0, 8);

function sucheHtml() {
  return `<div class="suche-netz">
    <canvas class="globus" width="200" height="200" aria-hidden="true"></canvas>
    <div class="suche-rechts">
      <strong>ELIA durchsucht das Zeitarchiv</strong>
      <div class="suche-zahlen"><span class="z-daten">0</span> Datensätze · <span class="z-knoten">0</span> Knoten · <span class="z-ms">0</span> ms</div>
      <div class="suche-balken"><i></i></div>
      <ol class="suche-log"></ol>
    </div>
  </div>`;
}

function globusStarten(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const groesse = canvas.clientWidth || 200;
  canvas.width = canvas.height = groesse * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const akzent = css.getPropertyValue("--akzent").trim() || "#24477a";
  const grau = css.getPropertyValue("--grau").trim() || "#6b6b70";
  const R = groesse * 0.42, cx = groesse / 2, cy = groesse / 2;

  // gleichmäßig verteilte Punkte auf der Kugel
  const punkte = [];
  const N = 520;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), phi = i * 2.399963;
    punkte.push([Math.cos(phi) * r, y, Math.sin(phi) * r]);
  }
  const vonGrad = ([b, l]) => {
    const la = b * Math.PI / 180, lo = l * Math.PI / 180;
    return [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
  };
  const orte = Object.values(ORTE).map(vonGrad);
  const verbindungen = [[0, 1], [0, 2], [0, 5], [1, 6], [2, 3], [3, 8], [4, 7], [7, 0], [5, 4], [6, 8], [0, 9]];
  const t0 = performance.now();
  let laeuftNoch = true;

  function drehen([x, y, z], w) {
    const x1 = x * Math.cos(w) + z * Math.sin(w), z1 = -x * Math.sin(w) + z * Math.cos(w);
    const k = 0.35, y2 = y * Math.cos(k) - z1 * Math.sin(k), z2 = y * Math.sin(k) + z1 * Math.cos(k);
    return [cx + x1 * R, cy - y2 * R, z2];
  }
  function bogenPunkt(a, b, t) {
    const p = a.map((v, i) => v * (1 - t) + b[i] * t);
    const laenge = Math.hypot(...p) || 1, hoehe = 1 + 0.28 * Math.sin(Math.PI * t);
    return p.map(v => v / laenge * hoehe);
  }
  function bild(jetzt) {
    if (!laeuftNoch) return;
    const zeit = (jetzt - t0) / 1000, w = zeit * 0.45;
    ctx.clearRect(0, 0, groesse, groesse);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = akzent; ctx.globalAlpha = 0.25; ctx.lineWidth = 1; ctx.stroke();
    for (const p of punkte) {
      const [x, y, z] = drehen(p, w);
      if (z < -0.15) continue;
      ctx.globalAlpha = 0.15 + 0.55 * Math.max(0, z);
      ctx.fillStyle = grau;
      ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
    }
    verbindungen.forEach(([a, b], i) => {
      const start = i * 0.28; // Bögen erscheinen nacheinander
      if (zeit < start) return;
      const sichtbar = Math.min(1, (zeit - start) / 0.6);
      ctx.beginPath(); ctx.strokeStyle = akzent; ctx.lineWidth = 1.4;
      let offen = false;
      for (let s = 0; s <= 40 * sichtbar; s++) {
        const [x, y, z] = drehen(bogenPunkt(orte[a], orte[b], s / 40), w);
        if (z < 0) { offen = false; continue; }
        ctx.globalAlpha = 0.35 + 0.5 * z;
        offen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        offen = true;
      }
      ctx.stroke();
      const t = ((zeit - start) * (0.7 + (i % 3) * 0.2)) % 1; // Datenpaket
      const [px, py, pz] = drehen(bogenPunkt(orte[a], orte[b], t), w);
      if (pz > 0) { ctx.globalAlpha = 1; ctx.fillStyle = akzent; ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill(); }
    });
    orte.forEach((o, i) => {
      const [x, y, z] = drehen(o, w);
      if (z < 0) return;
      const puls = 2.5 + 1.5 * Math.sin(zeit * 4 + i);
      ctx.globalAlpha = 0.25; ctx.fillStyle = akzent; ctx.beginPath(); ctx.arc(x, y, puls + 3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(bild);
  }
  requestAnimationFrame(bild);
  return () => { laeuftNoch = false; };
}

async function sucheAbspielen(blase, eintrag) {
  const stopp = globusStarten(blase.querySelector(".globus"));
  const log = blase.querySelector(".suche-log");
  const balken = blase.querySelector(".suche-balken i");
  const zDaten = blase.querySelector(".z-daten"), zKnoten = blase.querySelector(".z-knoten"), zMs = blase.querySelector(".z-ms");
  // 6 Protokollzeilen: die ersten zwei fest, dann zufällige, dann der Abschluss
  const mitte = PROTOKOLL.slice(2).sort(() => Math.random() - 0.5).slice(0, 4);
  const zeilen = [...PROTOKOLL.slice(0, 2), ...mitte,
    eintrag ? `Treffer: Archivakte „${eintrag.id}“` : "Kein gesicherter Eintrag gefunden"];
  const start = performance.now();
  let daten = 0;
  const zaehler = setInterval(() => {
    daten += Math.floor(40000 + Math.random() * 90000);
    zDaten.textContent = daten.toLocaleString("de-DE");
    zMs.textContent = Math.round(performance.now() - start);
  }, 60);
  for (let i = 0; i < zeilen.length; i++) {
    const li = document.createElement("li");
    li.innerHTML = `<time>${uhrzeit()}</time> ${esc(zeilen[i])}`;
    if (i === zeilen.length - 1) li.className = "letzte";
    log.appendChild(li);
    while (log.children.length > 5) log.firstElementChild.remove();
    zKnoten.textContent = Math.min(Object.keys(ORTE).length, 2 + i * 2);
    balken.style.width = Math.round((i + 1) / zeilen.length * 100) + "%";
    await warten(i === zeilen.length - 1 ? 700 : 480 + Math.random() * 260);
  }
  clearInterval(zaehler);
  stopp();
}

// ------------------------------------------------------------------ Fragen

async function fragen(text, festeId) {
  text = text.trim();
  if (!text || laeuft) return;
  laeuft = true;
  sendenEl.disabled = true;
  frageEl.value = "";
  groesseAnpassen();
  leerlaufNeustarten();

  const frageEl2 = nachrichtAnhaengen("frage", esc(text));
  nachUnten(frageEl2);

  let eintrag = festeId ? nachId[festeId] : null;
  let alternativen = [];
  if (!eintrag) {
    const treffer = suche.suchen(text);
    if (treffer.length && treffer[0].sicher) {
      eintrag = treffer[0].eintrag;
      alternativen = treffer.slice(1, 3)
        .filter(t => t.sicher && t.punkte >= treffer[0].punkte * 0.8 && t.eintrag.id !== zuletzt)
        .map(t => t.eintrag.id);
    } else {
      alternativen = treffer.slice(0, 3).filter(t => t.abdeckung >= 0.3 && t.punkte >= MINDESTPUNKTE).map(t => t.eintrag.id);
    }
  }

  const antwortEl = nachrichtAnhaengen("antwort", sucheHtml());
  const blase = antwortEl.querySelector(".blase");
  roboter.className = "roboter sucht";
  if (RUHIG) await warten(200);
  else await sucheAbspielen(blase, eintrag);
  roboter.className = "roboter tippt";

  if (!eintrag) {
    const weiter = alternativen.length ? alternativen : ["zeitleiste", "arbeit-2050", "aerzte-2050", "alltag-tag"];
    blase.innerHTML = markdown(AUSWEICHEN[ausweichZaehler++ % AUSWEICHEN.length]) + knoepfe(weiter, "");
  } else {
    zuletzt = eintrag.id;
    const fertig = antwortHtml(eintrag.antwort, eintrag.stand) +
      knoepfe(alternativen, "Passt vielleicht auch:") +
      knoepfe(eintrag.weiter.filter(id => !alternativen.includes(id)), "Weiterfragen:");
    if (RUHIG) {
      blase.innerHTML = fertig;
    } else {
      // Text erscheint nach und nach, wie bei einer KI
      const roh = eintrag.antwort;
      const schritte = 60;
      for (let i = 1; i <= schritte; i++) {
        const teil = roh.slice(0, Math.round(roh.length * i / schritte)).replace(/\[Q\d*$/, "");
        blase.innerHTML = antwortHtml(teil).replace(/<div class="quellen">[\s\S]*$/, "");
        await warten(30);
      }
      blase.innerHTML = fertig;
    }
  }
  roboter.className = "roboter";
  laeuft = false;
  sendenEl.disabled = false;
  leerlaufNeustarten();
}

function neuesGespraech() {
  if (laeuft) return;
  verlaufEl.querySelectorAll(".nachricht").forEach(n => n.remove());
  startEl.hidden = false;
  verlaufEl.scrollTop = 0;
  frageEl.value = "";
  zuletzt = null;
  groesseAnpassen();
}

function leerlaufNeustarten() {
  clearTimeout(leerlaufTimer);
  leerlaufTimer = setTimeout(() => { if (!laeuft && startEl.hidden) neuesGespraech(); }, LEERLAUF_MS);
}

function groesseAnpassen() {
  frageEl.style.height = "auto";
  frageEl.style.height = Math.min(frageEl.scrollHeight, 160) + "px";
}

verlaufEl.addEventListener("click", e => {
  const weiter = e.target.closest(".weiter-frage");
  if (weiter) return fragen(weiter.textContent, weiter.dataset.id);
  const vorschlag = e.target.closest(".vorschlag");
  if (vorschlag) return fragen(vorschlag.textContent);
  const marke = e.target.closest("a.marke-q");
  if (!marke) return;
  e.preventDefault();
  const li = marke.closest(".blase").querySelector(`.quellen li[data-n="${marke.dataset.n}"]`);
  if (!li) return;
  li.scrollIntoView({ block: "nearest" });
  li.classList.add("hervor");
  setTimeout(() => li.classList.remove("hervor"), 1600);
});

formular.addEventListener("submit", e => { e.preventDefault(); fragen(frageEl.value); });
frageEl.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); fragen(frageEl.value); }
});
frageEl.addEventListener("input", () => { groesseAnpassen(); leerlaufNeustarten(); });
document.getElementById("neu").addEventListener("click", neuesGespraech);

// Vollbild-Knopf, wo der Browser es erlaubt (z. B. Chrome/Edge am Schul-PC)
const vollbildKnopf = document.getElementById("vollbild");
if (document.documentElement.requestFullscreen) {
  vollbildKnopf.hidden = false;
  vollbildKnopf.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
}
