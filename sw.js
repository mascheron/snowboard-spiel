/* Service Worker der installierten App.
   Seiten und Skripte kommen zuerst aus dem Netz, damit neue Versionen sofort ankommen.
   Ohne Netz (oder wenn es länger als 4 Sekunden dauert) kommt alles aus dem Speicher.
   Neue Dateien, die offline gebraucht werden, in DATEIEN eintragen und VERSION erhöhen. */
const VERSION = 'spiele-v27';
const MUSIK = 'musik-v1'; // bleibt über Updates hinweg, damit Songs nur einmal geladen werden
const ERSTER_SONG = 'snowboard/erstes-licht.mp3'; // immer offline da, die anderen nach dem ersten Abspielen
const DATEIEN = [
  'index.html', 'flug.html', 'jetski.html', 'tuktuk.html', 'monkey.html',
  'daumen.js?v=2', 'action.js?v=2', 'action.js?v=3', 'piste.js?v=3', 'snowboard/klang.js?v=1', 'mehrspieler.js?v=1', 'pwa.js', 'monkey/spiel.js?v=4',
  'monkey/figuren.webp', 'monkey/welt1.webp', 'monkey/welt2.webp', 'monkey/welt3.webp', 'monkey/welt4.webp',
  'motorrad.html', 'motorrad/strecke.js?v=4', 'motorrad/stadt.js?v=1', 'motorrad/maschinen.js?v=2',
  'motorrad/sport.js?v=1', 'motorrad/klang.js?v=1', 'motorrad/spiel.js?v=10',
  'rallye.html', 'rallye/strecke.js?v=1', 'rallye/autos.js?v=2', 'rallye/cockpit.js?v=1', 'rallye/klang.js?v=1', 'rallye/spiel.js?v=3',
  'blockdrop.html', 'blockdrop/spiel.js?v=9',
  'lib/three-r128.min.js', 'lib/schriften.css', 'lib/bricolage-grotesque.woff2', 'lib/nunito-sans.woff2',
  'bildschirm.js?v=1', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'
];
const WARTEZEIT = 4000;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(DATEIEN.map(function (d) { return new Request(d, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
  e.waitUntil(song(new Request(ERSTER_SONG)).catch(function () {})); // darf fehlschlagen
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n !== VERSION && n !== MUSIK; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// Seiten liegen ohne ?parameter im Speicher, "/" ist dieselbe Seite wie index.html
function schluessel(req) {
  if (req.mode !== 'navigate') return req.url;
  const u = new URL(req.url);
  if (u.pathname.endsWith('/')) u.pathname += 'index.html';
  return u.origin + u.pathname;
}

async function song(req) {
  const c = await caches.open(MUSIK), da = await c.match(req.url);
  if (da) return da;
  const r = await fetch(req);
  if (r.status === 200) c.put(req.url, r.clone()).catch(function () {});
  return r;
}

async function holen(req, key) {
  const r = await fetch(req);
  if (r.status === 200 && !r.redirected) {
    const kopie = r.clone();
    try { await (await caches.open(VERSION)).put(key, kopie); } catch (err) { /* Speicher voll: Spiel läuft trotzdem */ }
  }
  return r;
}

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // HEAD-Abfragen der Update-Prüfung gehen direkt ins Netz
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/_vercel') || url.pathname.startsWith('/.well-known')) return;
  if (url.pathname.endsWith('.mp3')) { e.respondWith(song(req)); return; }
  const key = schluessel(req);
  const netz = holen(req, key);
  e.waitUntil(netz.catch(function () {}));

  e.respondWith((async function () {
    const da = await (await caches.open(VERSION)).match(key);
    if (!da) return netz;
    if (/\.(webp|png|woff2)$|\/lib\//.test(url.pathname)) return da; // große Dateien sofort, Auffrischung im Hintergrund
    const zuSpaet = new Promise(function (ok) { setTimeout(ok, WARTEZEIT, da); });
    return Promise.race([netz, zuSpaet]).catch(function () { return da; });
  })());
});
