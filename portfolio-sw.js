// Keep only public portfolio files. Pass videos, range requests and other pages through.
const cacheName = 'herr-li-portfolio-v7';
const core = [
  "/",
  "/assets/studio-kinetic.css?v=resume-20261113",
  "/assets/studio-opening.css?v=white-performance-20261107",
  "/assets/studio-runtime.js?v=white-performance-20261107",
  "/assets/studio-kinetic.js?v=notes-1216a",
  "/assets/studio-products.js?v=resume-20261113",
  "/assets/studio-depth.css?v=white-performance-20261107",
  "/assets/studio-depth.js?v=notes-1216a",
  "/assets/studio-evidence.css?v=notes-1216a"
];
const extras = [
  "/assets/films/yiheyuan.webp",
  "/assets/films/hunan.webp",
  "/assets/films/undertow.webp",
  "/assets/fonts/studio-display.ttf",
  "/assets/fonts/studio-mono.ttf"
];
const files = new Set([...core, ...extras]);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(core);
    await Promise.allSettled(extras.map(path => cache.add(path)));
  })());
});

self.addEventListener('activate', event => event.waitUntil(Promise.all([self.clients.claim(), caches.delete('herr-li-portfolio-v1'), caches.delete('herr-li-portfolio-v2'), caches.delete('herr-li-portfolio-v3'), caches.delete('herr-li-portfolio-v4'), caches.delete('herr-li-portfolio-v5'),caches.delete('herr-li-portfolio-v6')])));

async function backup(cache, key) {
  const hit = await cache.match(key);
  if (!hit || key !== '/') return hit;
  const notice = '<aside role="status" style="padding:12px;background:#291b0c;color:white;text-align:center;font:15px/1.6 sans-serif">暂时连不上网站，当前显示上次保存的首页。播放影片需要联网。 <a href="/" style="text-decoration:underline;color:#ffd56a">重新连接</a></aside>';
  const html = (await hit.text()).replace(/<body[^>]*>/i, tag => tag + notice);
  return new Response(html, {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'}});
}

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range')) return;
  const home = req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html');
  const key = home ? '/' : url.pathname + url.search;
  if (!files.has(key) || (!home && key === '/')) return;

  // Try the live response first. A slow connection may still refresh the backup.
  const cache = caches.open(cacheName);
  const live = fetch(req);
  event.waitUntil(live.then(async response => {
    if (response.status !== 200 || response.redirected || (home && url.search)) return;
    const copy = response.clone();
    await (await cache).put(key, copy);
  }).catch(() => {}));
  event.respondWith((async () => {
    let timer;
    try {
      const delay = new Promise(resolve => { timer = setTimeout(resolve, 5500); });
      const response = await Promise.race([live.catch(() => null), delay]);
      if (response && response.status < 500) return response;
      const cached = await cache.then(c => backup(c, key)).catch(() => null);
      return cached || live;
    } finally {
      clearTimeout(timer);
    }
  })());
});
