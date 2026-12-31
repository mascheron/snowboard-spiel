/* Vermittlung für den Mehrspielermodus: reicht Nachrichten zwischen den Handys eines Raums weiter, mehr nicht.
   Es wird nichts gespeichert. Ein Raum lebt nur, solange jemand verbunden ist, der Spielstand liegt bei den Mitspielern.

   Verbinden: wss://<host>/api/ws?raum=ABCD&id=<zufällig>&rolle=h|g
   Der Server schickt {"s":"hallo",inst,wer,gast}, {"s":"da",id}, {"s":"weg",id}, {"s":"chef",id} und {"von":id,"d":<Nachricht>}.
   Ein Client schickt {"an":id,"d":...} an einen oder {"d":...} an alle anderen, {"s":"chef"} macht ihn zum Gastgeber.

   Vercel kann mehrere Instanzen starten, die nichts voneinander wissen. Jede hat deshalb eine Kennung (inst):
   Findet ein Gast hier keinen Gastgeber, verbindet er sich neu, bis er auf derselben Instanz landet. */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { WebSocketServer } from 'ws';

const INST = randomUUID().slice(0, 8);
const MAX_RAUM = 8, MAX_RAEUME = 500, MAX_BYTES = 6000, MAX_RATE = 80; // Nachrichten je Sekunde und Verbindung
const raeume = new Map(); // Code -> Map(id -> Verbindung)

const server = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ ok: true, dienst: 'mehrspieler', inst: INST }));
});
const wss = new WebSocketServer({ server, maxPayload: MAX_BYTES, perMessageDeflate: false });

const sende = (ws, o) => { if (ws.readyState === 1) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const alle = (raum, ausser, o) => { const t = JSON.stringify(o); for (const [id, w] of raum) if (id !== ausser) sende(w, t); };

wss.on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const code = q.get('raum') || '', id = q.get('id') || '';
  if (!/^[A-Z2-9]{4}$/.test(code) || !/^[a-z0-9]{6,16}$/.test(id)) return ws.close(4000, 'ungueltig');
  let raum = raeume.get(code);
  if (!raum) {
    if (raeume.size >= MAX_RAEUME) return ws.close(4003, 'ausgelastet');
    raeume.set(code, raum = new Map());
  }
  const alt = raum.get(id);
  if (!alt && raum.size >= MAX_RAUM) return ws.close(4001, 'voll');
  ws.chef = q.get('rolle') === 'h';
  if (ws.chef) for (const [i, w] of raum) if (w.chef && i !== id) return ws.close(4002, 'belegt');
  raum.set(id, ws);
  if (alt) { alt.ersetzt = true; alt.close(4004, 'ersetzt'); }
  ws.lebt = true;
  let chef = null;
  for (const [i, w] of raum) if (w.chef) chef = i;
  sende(ws, { s: 'hallo', inst: INST, chef, wer: [...raum.keys()] });
  if (!alt) alle(raum, id, { s: 'da', id });

  let zahl = 0, sekunde = 0;
  ws.on('pong', () => { ws.lebt = true; });
  ws.on('error', () => {});
  ws.on('message', (roh, binaer) => {
    const jetzt = Math.floor(Date.now() / 1000);
    if (jetzt !== sekunde) { sekunde = jetzt; zahl = 0; }
    if (++zahl > MAX_RATE || binaer || ws.ersetzt) return;
    ws.lebt = true;
    let m; try { m = JSON.parse(roh.toString()); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.s === 'ping') return sende(ws, { s: 'pong', t: m.t });
    if (m.s === 'chef') {
      for (const [i, w] of raum) if (w.chef && i !== id) return;
      ws.chef = true; return alle(raum, null, { s: 'chef', id });
    }
    if (m.d === undefined) return;
    const o = { von: id, d: m.d };
    if (typeof m.an === 'string') { const z = raum.get(m.an); if (z) sende(z, o); } else alle(raum, id, o);
  });
  ws.on('close', () => {
    if (raum.get(id) !== ws) return;
    raum.delete(id);
    if (raum.size) alle(raum, null, { s: 'weg', id }); else if (raeume.get(code) === raum) raeume.delete(code);
  });
});

// Verbindungen ohne Lebenszeichen schließen, z. B. wenn ein Handy das Netz verliert
setInterval(() => { for (const w of wss.clients) { if (!w.lebt) { w.terminate(); continue; } w.lebt = false; w.ping(); } }, 12000).unref();

export default server;
