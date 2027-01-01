// 앱 파일을 저장해 두어 인터넷이 없어도 열리게 합니다.
// 화면(index.html)은 인터넷이 되면 항상 새로 받아서, 고친 내용이 바로 보입니다.
// 앱을 고치면 VERSION 숫자를 올려 주세요.
const VERSION = 'seoha-piano-v10';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'scores/catalog.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const fresh = req.mode === 'navigate' || /\/(index\.html|catalog\.json|sw\.js)?$/.test(new URL(req.url).pathname) || req.url.endsWith('catalog.json');
  if (fresh) {
    // 화면과 목록은 네트워크 먼저, 안 되면 저장본
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
    return;
  }
  // 악보 그림·라이브러리는 저장본 먼저
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); }
    return res;
  })));
});
