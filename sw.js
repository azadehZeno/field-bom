/* Field BOM page cache: the page opens with no signal. Tries the network first so a new version shows when there is
   signal, but waits at most 2.5 s (v11): on a weak signal the saved copy opens and the new one is saved for next time.
   Only good answers are saved. Data calls (POST to Apps Script) are never cached. */
var CACHE = 'fieldbom-v11';
var FILES = ['./', './index.html', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var net = fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
    return res;
  });
  var saved = function () { return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('./index.html'); }); };
  e.respondWith(new Promise(function (resolve) {
    var done = false;
    var give = function (r) { if (!done && r) { done = true; resolve(r); } };
    var t = setTimeout(function () { saved().then(function (hit) { if (hit) give(hit); }); }, 2500);
    net.then(function (res) { clearTimeout(t); if (res.ok || done) give(res); else saved().then(function (hit) { give(hit || res); }); },
      function () { clearTimeout(t); saved().then(function (hit) { give(hit || Response.error()); }); });
  }));
  e.waitUntil(net.catch(function () {}));
});
