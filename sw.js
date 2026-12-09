// Service worker : permet d'ouvrir l'app sans connexion (fichiers mis en cache).
// Les données, elles, sont gardées par l'app dans le navigateur et synchronisées au retour du réseau.
const SHELL = ["./","./index.html","./owner.html","./manifest.json","./icon-192.png","./icon-512.png","./assets/js/app.bootstrap.7bbaaefc9115.js","./assets/js/app.financial-calculations.37d331782b58.js","./assets/js/app.bundle.0842f5a7ab47.js?v=20261209-echange-origine","./assets/js/app.updates.20261209-v2.js","./assets/js/app.mfa.20261202-v7.js","./assets/css/app.accessibility-20261202.css","./assets/js/owner.20261202-2.js"];
function cacheFingerprint(){
  let hash=2166136261;
  for(const char of SHELL.join('|')){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}
  return (hash>>>0).toString(36);
}
const CACHE = 'conciergerie-traveler-invoice-details-20261209-deposit-fix-' + cacheFingerprint();
const ASSET_BASE_PATH = new URL('./assets/', self.registration.scope).pathname;

function isSensitiveRequest(req, url) {
  if (url.pathname.includes('/avis/')) return true;
  if (req.headers.has('authorization')) return true;
  for (const key of url.searchParams.keys()) {
    if (/^(token|access_token|refresh_token|code|session|secret)$/i.test(key)) return true;
  }
  return false;
}

self.addEventListener('install', e => {
  // Laisse l'ancienne version active jusqu'au choix explicite de l'utilisateur.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
});
self.addEventListener('message', e => {
  if(e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Ne supprimer que les anciennes versions de CE service worker.
      // Les autres applications du même domaine conservent leurs caches.
      .then(keys => Promise.all(keys.filter(k => k.startsWith('conciergerie-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sensitive = isSensitiveRequest(req, url);

  // Les pages de validation d'avis et les URLs contenant des jetons ne sont
  // jamais mises en cache et ne reçoivent jamais de copie hors ligne.
  if (sensitive) {
    e.respondWith(fetch(new Request(req, { cache: 'no-store' })));
    return;
  }

  const keep = res => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  };

  if (url.origin === self.location.origin) {
    // Seuls les noms contenant un hash hexadécimal de 12 caractères sont immuables.
    // Les suffixes datés restent réseau-d'abord pour récupérer les corrections.
    const isVersionedAsset = url.pathname.startsWith(ASSET_BASE_PATH) && /(?:app(?:\.[a-z-]+)?|owner)\.[a-f0-9]{12}\.(?:css|js)$/i.test(url.pathname);
    if (isVersionedAsset) {
      e.respondWith(caches.open(CACHE).then(async cache => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const response = await fetch(req);
          if (response && response.ok) await cache.put(req, response.clone());
          return response;
        } catch (error) {
          const fallback = await caches.match(req);
          if (fallback) return fallback;
          throw error;
        }
      }));
      return;
    }

    // Page HTML : le réseau d'abord pour recevoir les mises à jour, sinon le cache hors ligne.
    const isAppHtml = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
    const networkRequest = isAppHtml ? new Request(req, { cache: 'no-store' }) : req;
    e.respondWith(fetch(networkRequest).then(keep).catch(() =>
      caches.match(req).then(r => r || caches.match('./index.html'))
    ));
  } else if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // Polices Google : mises en cache à la première visite.
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(keep)));
  }
  // Supabase (autre origine) : non intercepté.
});
