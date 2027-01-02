// Nachgestellte Google-Tabelle: führt das echte leaderboard/Code.gs aus und verhält sich nach außen wie eine Web-App
// (andere Herkunft, Antwort erst nach Weiterleitung, keine Vorab-Anfragen).
const vm = require('vm'), fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
module.exports = () => new Promise(fertig => {
  const blaetter = {}, neu = () => {
    const z = [], fmt = {}; let max = 4;   // kleines Raster: Zugriffe außerhalb scheitern wie bei Google
    return { z, setFrozenRows() {}, getMaxRows: () => max, insertRowsAfter(n, k) { max += k; }, deleteRow(n) { z.splice(n - 1, 1); max--; }, getDataRange: () => ({ getValues: () => z.map(r => [...r]) }),
      getRange: (r, c) => { if (r > max) throw Error('außerhalb der Tabelle'); return { setNumberFormat(f) { fmt[r + ':' + c] = f; }, setValues(v) { v.forEach((zeile, i) => { z[r - 1 + i] = z[r - 1 + i] || []; zeile.forEach((w, j) => { z[r - 1 + i][c - 1 + j] = typeof w === 'string' && /^[=+]/.test(w) && fmt[(r + i) + ':' + (c + j)] !== '@' ? '#FORMEL' : w; }); }); } }; } };
  };
  const text = t => ({ t, setMimeType() { return this; } });
  const ctx = vm.createContext({ SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSheetByName: n => blaetter[n] || null, insertSheet: n => blaetter[n] = neu() }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ContentService: { createTextOutput: text, MimeType: { JSON: 1 } },
    Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (a, t) => [...new Int8Array(crypto.createHash('sha256').update(t).digest())] } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'leaderboard', 'Code.gs'), 'utf8'), ctx);
  const ruf = q => JSON.parse(ctx.doPost({ postData: { contents: typeof q === 'string' ? q : JSON.stringify(q) } }).t), antworten = []; const t = { offline: false, vorab: 0 };
  const srv = http.createServer((q, r) => {
    if (t.offline) return q.socket.destroy();
    if (q.method === 'OPTIONS') { t.vorab++; r.statusCode = 405; return r.end(); }
    r.setHeader('access-control-allow-origin', '*');
    if (q.method === 'POST') { let b = ''; q.on('data', d => b += d); q.on('end', () => { antworten.push(ruf(b)); r.statusCode = 302; r.setHeader('location', '/antwort?' + (antworten.length - 1)); r.end(); }); return; }
    r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(antworten[+q.url.split('?')[1]] || {}));
  }).listen(0, () => fertig(Object.assign(t, { ruf, gueltig: r => ctx.gueltig(r), zeilen: () => blaetter.Bestenliste ? blaetter.Bestenliste.z : [], url: `http://127.0.0.1:${srv.address().port}/exec`, close: () => srv.close() })));
});
