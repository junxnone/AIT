// docsify 站点的 service worker：
// - 同源页面 / md：网络优先，3 秒没响应先用缓存；离线时回退缓存，导航请求回退首页
// - 图标 / manifest：先用缓存，同时后台更新
// - cdn.jsdelivr.net（docsify 本体、主题、插件）：先用缓存，同时后台更新；opaque 响应也缓存，否则离线时页面是空白
const CACHE = 'ait-v1';
const HOME = self.registration.scope;
const STATIC = /\/icons\/|\.webmanifest$/;
const CDN = /(^|\.)jsdelivr\.net$/;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));

const store = (c, req, res) => {
  if (res.ok || res.type === 'opaque') c.put(req, res.clone()).catch(() => {});
};

const swr = (req) => caches.open(CACHE).then((c) =>
  c.match(req).then((hit) => {
    const net = fetch(req).then((res) => { store(c, req, res); return res; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));

const fresh = (req) => caches.open(CACHE).then((c) => new Promise((resolve) => {
  let done = false;
  const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
  const cached = () => c.match(req).then((r) => r || (req.mode === 'navigate' ? c.match(HOME) : undefined));
  const t = setTimeout(() => cached().then(finish), 3000);
  fetch(req).then((res) => { clearTimeout(t); store(c, req, res); finish(res); })
    .catch(() => { clearTimeout(t); cached().then((r) => finish(r || Response.error())); });
}));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin === location.origin) e.respondWith(STATIC.test(url.pathname) ? swr(req) : fresh(req));
  else if (CDN.test(url.hostname)) e.respondWith(swr(req));
});
