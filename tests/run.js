// Startet alle Testfälle parallel gegen index.html. Aufruf: node tests/run.js [fall …]
// Braucht Playwright mit Chromium (npm i --no-save playwright && npx playwright install chromium).
// Läuft über http, weil Chromium bei file:// unter Last den localStorage beim Neuladen verlieren kann.
const http = require('http'), fs = require('fs'), path = require('path'), faelle = require('./faelle');
const datei = process.env.SPIEL || path.join(__dirname, '..', 'index.html');
const wahl = process.argv.slice(2), namen = wahl.length ? wahl : Object.keys(faelle);
const fremd = namen.filter(n => !faelle[n]);
if (fremd.length) { console.error(`Unbekannt: ${fremd}. Möglich: ${Object.keys(faelle).join(', ')}`); process.exit(2); }
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');   // ?b=… setzt die Adresse der Bestenliste
  if (u.pathname !== '/') { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(datei, 'utf8').replace(/const BOARD_URL = '[^']*', CONTACT = '[^']*'/, () => `const BOARD_URL = '${u.searchParams.get('b') || ''}', CONTACT = 'Test'`));
}).listen(0, async () => {
  const url = `http://localhost:${srv.address().port}/`; let fehler = 0, summe = 0;
  await Promise.all(namen.map(async n => {
    const log = await faelle[n](url).catch(e => [[false, String(e)]]), schlecht = log.filter(l => !l[0]);
    fehler += schlecht.length; summe += log.length;
    console.log(`${schlecht.length ? 'FEHLER' : 'OK    '} ${n}: ${log.length - schlecht.length} von ${log.length}`);
    for (const l of schlecht) console.log('       - ' + l[1]);
  }));
  srv.close(); console.log(`${summe} Prüfungen, ${fehler} Fehler`); process.exitCode = fehler || !summe ? 1 : 0;
});
