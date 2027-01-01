/**
 * Bestenliste für den Putting-Trainer. Gehört in eine Google-Tabelle: Erweiterungen > Apps Script.
 * Das Skript darf nur auf diese eine Tabelle zugreifen.
 * @OnlyCurrentDoc
 */
var BLATT = 'Bestenliste', MAX_ZEILEN = 5000, TOP = 50;
var KOPF = ['Zeit', 'Name', 'Stufe', 'Löcher', 'Grün', 'Punkte', 'Gelocht', 'Ø Rest in m', 'Spieler-Code'];
var STUFEN = ['Leicht', 'Mittel', 'Profi'], GRUENS = ['Eben', 'Gefälle', 'Wellen'];

// Zum Prüfen im Browser
function doGet() { return ContentService.createTextOutput('Die Bestenliste läuft.'); }

// Anfrage: { board: {level, n, slope}, key, name, runs: [...] } oder { key, del: true }
function doPost(e) {
  var antwort;
  try { antwort = bearbeite(JSON.parse(e.postData.contents)); } catch (err) { antwort = { ok: false, error: 'request' }; }
  return ContentService.createTextOutput(JSON.stringify(antwort)).setMimeType(ContentService.MimeType.JSON);
}

function bearbeite(q) {
  var code = typeof q.key === 'string' && /^[0-9a-f]{32}$/.test(q.key) ? hash(q.key) : '';
  if (q.del || q.runs || q.name) {
    if (!code) return { ok: false, error: 'key' };
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return { ok: false, error: 'busy' };
    try {
      if (q.del) { loesche(code); return { ok: true }; }
      var name = sauber(q.name);
      if (!name) return { ok: false, error: 'name' };
      schreibe(code, name, (q.runs || []).slice(0, 50).filter(gueltig));
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
  }
  return liste(q.board || {}, code);
}

// Nur Buchstaben, Ziffern und einfache Zeichen, am Anfang Buchstabe oder Ziffer. So kann ein Name nie als Formel wirken.
function sauber(name) { return String(name || '').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/^[ ._-]+/, '').slice(0, 16).trim(); }

// Nach den Spielregeln mögliche Werte: gelocht = 100 plus Serienbonus, sonst höchstens 79
function gueltig(r) {
  if (!r || [0, 1, 2].indexOf(r.level) < 0 || [3, 6, 9, 18].indexOf(r.n) < 0 || [0, 1, 2].indexOf(r.slope) < 0) return false;
  if (!ganz(r.holed) || !ganz(r.sum) || r.holed > r.n || !isFinite(r.rest) || r.rest < 0 || r.rest > 100) return false;
  var bonus = 0; for (var i = 1; i <= r.holed; i++) bonus += Math.min(100, 25 * (i - 1));
  return r.sum >= 100 * r.holed && r.sum <= 100 * r.holed + bonus + 80 * (r.n - r.holed);
}
function ganz(x) { return typeof x === 'number' && isFinite(x) && x >= 0 && Math.floor(x) === x; }

function hash(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('').slice(0, 24);
}
function blatt() {
  var buch = SpreadsheetApp.getActiveSpreadsheet(), b = buch.getSheetByName(BLATT);
  if (!b) { b = buch.insertSheet(BLATT); b.getRange(1, 1, 1, KOPF.length).setValues([KOPF]); b.setFrozenRows(1); }
  return b;
}
function zeilen(b) { return b.getDataRange().getValues(); }   // Zeile 0 ist der Kopf

// Pro Spieler und Liste eine Zeile mit der besten Runde
function schreibe(code, name, runden) {
  var b = blatt(), alle = zeilen(b);
  for (var i = 1; i < alle.length; i++) if (alle[i][8] === code && String(alle[i][1]) !== name) { alle[i][1] = name; setze(b, i + 1, alle[i]); }
  runden.forEach(function (r) {
    var neu = [new Date(), name, STUFEN[r.level], r.n, GRUENS[r.slope], r.sum, r.holed, Math.round(r.rest * 100) / 100, code], i;
    for (i = 1; i < alle.length; i++) if (alle[i][8] === code && alle[i][2] === neu[2] && Number(alle[i][3]) === r.n && alle[i][4] === neu[4]) break;
    if (i < alle.length ? Number(alle[i][5]) >= r.sum : alle.length > MAX_ZEILEN) return;
    alle[i] = neu; setze(b, i + 1, neu);
  });
}
function setze(b, nr, werte) {
  if (nr > b.getMaxRows()) b.insertRowsAfter(b.getMaxRows(), 200);   // Google-Tabellen wachsen beim Schreiben nicht von selbst
  b.getRange(nr, 2).setNumberFormat('@'); b.getRange(nr, 9).setNumberFormat('@');   // Name und Code immer als Text
  b.getRange(nr, 1, 1, werte.length).setValues([werte]);
}
function loesche(code) { var b = blatt(), alle = zeilen(b); for (var i = alle.length - 1; i > 0; i--) if (alle[i][8] === code) b.deleteRow(i + 1); }

// Gibt nur Namen und Ergebnisse heraus, nie den Spieler-Code
function liste(w, code) {
  var treffer = zeilen(blatt()).slice(1).filter(function (z) { return z[2] === STUFEN[w.level] && Number(z[3]) === w.n && z[4] === GRUENS[w.slope]; });
  treffer.sort(function (x, y) { return y[5] - x[5] || new Date(x[0]) - new Date(y[0]); });
  var platz = 0; treffer.forEach(function (z, i) { if (code && z[8] === code) platz = i + 1; });
  return { ok: true, total: treffer.length, rank: platz, sum: platz ? Number(treffer[platz - 1][5]) : 0,
    top: treffer.slice(0, TOP).map(function (z) { return [String(z[1]), Number(z[5]), Number(z[6])]; }) };
}
