/* PCA Constitution — service worker: offline-first app shell + runtime-cached fonts.
   Bump VERSION when shipping new content/markup to roll the cache. */
const VERSION = 'pcacon-v76';
const CORE = VERSION + '-core';
const FONTS = VERSION + '-fonts';

/* Everything the reader needs to run fully offline. */
const SHELL = [
  '.', 'index.html', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png',
  'content/wsc.js', 'content/wlc.js', 'content/wcf.js',
  'content/bco.js', 'content/bco-index.js', 'content/proofs.js', 'content/verses.js', 'content/inline-scripture.js', 'content/citations-counts.js',
  'vendor/minisearch.js',
  'content/ramsay.js', 'content/rao.js', 'content/omsjc.js', 'content/incorporation.js',
  'content/corporate-bylaws.js', 'content/bco-subject-index.js', 'content/naparc.js',
  'content/translations/bco-2025-es.js', 'content/translations/bco-2026-ko.js',
  'diagrams/appendix-h.svg', 'diagrams/appendix-h.es.svg', 'diagrams/appendix-h.ko.svg',
  'search-engine.js', 'library.js', 'contents.js', 'study.js',
  'library.css', 'contents.css', 'study.css', 'search.css',
];
// content/cit/*.js (per-chapter GA citations) are loaded on demand and runtime-cached
// by the same-origin handler below — no need to precache all of them up front.

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);
    await c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CORE && k !== FONTS).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts (CSS + font files): cache-first, so type renders offline after first visit.
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const hit = await cache.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      } catch (_) {
        return hit || Response.error();
      }
    })());
    return;
  }

  // Same-origin app assets.
  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(CORE);
      // App shell (the HTML document): NETWORK-FIRST so code/markup updates roll out on the next
      // online reload. Cache-first here meant a stale service worker kept serving old index.html —
      // even after a hard refresh, which bypasses the browser cache but not the SW. Offline falls
      // back to the cached shell.
      if (req.mode === 'navigate') {
        try {
          const res = await fetch(req);
          if (res && res.ok) cache.put('index.html', res.clone());
          return res;
        } catch (_) {
          return (await cache.match('index.html')) || (await cache.match('.')) || Response.error();
        }
      }
      // Static assets (content/*.js, icons): cache-first, keyed by VERSION (bumped on each change).
      const hit = await cache.match(req, {ignoreSearch: true});
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (_) {
        return Response.error();
      }
    })());
  }
  // other origins (e.g. the external GA Minutes corpus): pass through to network
});
