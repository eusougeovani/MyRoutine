const CACHE_VERSION = "v19";
const CACHE = `rotina-${CACHE_VERSION}`;
const SHELL = [
  "./", "index.html", "config.json", "manifest.webmanifest",
  "css/fonts.css", "css/tokens.css", "fonts/poppins-latin-400-normal.woff2", "fonts/poppins-latin-500-normal.woff2", "fonts/poppins-latin-600-normal.woff2", "fonts/poppins-latin-700-normal.woff2", "css/app.css",
  "js/app.js", "js/firebase.js", "js/firebase-config.js",
  "js/agenda.js", "js/meds.js", "js/areas/financas/fin.js", "js/areas/financas/fin-base.js", "js/areas/financas/fin-estado.js", "js/areas/financas/fin-dados.js", "js/areas/financas/fin-pagar.js", "js/areas/financas/fin-cartoes.js", "js/areas/estudos/foco.js", "js/areas/estudos/constancia.js", "js/dashboard.js", "js/areas/estudos/musica.js", "js/areas/estudos/anki.js", "js/areas/remedios/remedios.js", "js/areas/relatorio/relatorio.js", "js/areas/relatorio/relatorio-base.js", "js/clima.js", "js/avisos.js", "js/toast.js", "js/rapido.js", "js/rapido-base.js", "js/busca.js", "js/busca-base.js", "js/gestos.js", "js/provas.js", "js/areas/estudos/srs.js", "js/areas/estudos/cartoes-base.js", "js/areas/estudos/cartoes.js", "js/prefs.js", "js/config-ui.js", "js/pendencias.js", "js/pwa.js", "js/trabalho.js", "js/humor.js", "js/humor-base.js", "js/meds-ui.js", "js/scheduler.js", "js/dados.js", "js/datas.js", "js/lista.js", "js/passo-a-passo.js", "js/calma-ler.js",
  "icons/icon-192.png", "icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || req.headers.has("range")) return;   // áudio usa pedidos parciais: vai direto à rede
  // Firebase, Google e gstatic passam direto (o Firestore tem seu próprio cache offline)
  if (url.origin !== location.origin) return;

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match("index.html")));
    return;
  }
  // Arquivos do app: usa o cache e atualiza em segundo plano
  e.respondWith(
    caches.match(req).then(hit => {
      const rede = fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => hit);
      return hit || rede;
    })
  );
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(l => (l.length ? l[0].focus() : clients.openWindow("./#hoje"))));
});

self.addEventListener("message", e => { if (e.data === "SKIP_WAITING") self.skipWaiting(); });
