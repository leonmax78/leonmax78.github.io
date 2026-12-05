// 神州-四海同舟 快取（2026-12-05 V959）
// 只處理本站、網址帶 ?v= 版本號的 JS / CSS / 資料 / 圖片：先用手機裡存好的那份馬上顯示，
// 同時在背景跟伺服器確認有沒有新版（stale-while-revalidate）。
// 首頁 index.html 本身不經過這裡，每次都向伺服器拿，所以一發布新版就會換成新的版本號。
const CACHE = 'szo-static-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for(const key of await caches.keys()) if(key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

function cacheable(url){
  return url.origin === self.location.origin && url.searchParams.has('v')
    && /\.(js|css|json|webp|png|jpg|jpeg|gif|svg|woff2?)$/i.test(url.pathname);
}

// 同一個檔案只留最新版本，舊版本號的拿掉，快取不會越積越多
async function dropOlder(cache, url){
  for(const req of await cache.keys()){
    const u = new URL(req.url);
    if(u.pathname === url.pathname && u.search !== url.search) await cache.delete(req);
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch(e) { return; }
  if(!cacheable(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const refresh = fetch(req).then(async res => {
      if(res && res.ok && res.type === 'basic'){
        await cache.put(req, res.clone());
        if(!hit) await dropOlder(cache, url);
      }
      return res;
    });
    if(hit){
      event.waitUntil(refresh.catch(() => {}));
      return hit;
    }
    return refresh;
  })().catch(() => fetch(req)));
});
