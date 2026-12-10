// 神州-四海同舟 快取（2026-12-10 V1008）
// 只處理本站、網址帶 ?v= 版本號的 JS / CSS / 資料 / 圖片：先用手機裡存好的那份馬上顯示，
// 同時在背景跟伺服器確認有沒有新版（stale-while-revalidate）。
// 首頁 index.html 本身不經過這裡，每次都向伺服器拿，所以一發布新版就會換成新的版本號。
//
// V1008：程式／資料與圖片分開存，各自有筆數上限（超過就刪最久沒更新的）；
// 寫入快取失敗（例如手機空間不足）時照樣把網路拿到的內容交給頁面，不會變成載入失敗。
const CORE = 'szo-core-v2';   // js / css / json
const IMAGES = 'szo-img-v2';  // 圖示、頭像、地圖圖片
const KEEP = [CORE, IMAGES];
const LIMIT = { [CORE]: 400, [IMAGES]: 1500 };
const TRIM_EVERY = 40;        // 每寫入幾筆檢查一次上限，避免每個請求都掃整個快取
const writes = { [CORE]: 0, [IMAGES]: 0 };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for(const key of await caches.keys()) if(!KEEP.includes(key)) await caches.delete(key);
    await self.clients.claim();
  })());
});

function bucketFor(url){
  if(url.origin !== self.location.origin || !url.searchParams.has('v')) return null;
  if(/\.(js|css|json)$/i.test(url.pathname)) return CORE;
  if(/\.(webp|png|jpg|jpeg|gif|svg|woff2?)$/i.test(url.pathname)) return IMAGES;
  return null;
}

// 程式／資料：同一個檔案只留最新版本號
async function dropOlder(cache, url){
  for(const req of await cache.keys()){
    const u = new URL(req.url);
    if(u.pathname === url.pathname && u.search !== url.search) await cache.delete(req);
  }
}

// 超過上限時刪掉最前面（最久沒寫入／更新）的項目，留到上限的九成
async function trim(name){
  const cache = await caches.open(name);
  const keys = await cache.keys();
  const max = LIMIT[name];
  if(keys.length <= max) return;
  const drop = keys.length - Math.floor(max * 0.9);
  for(let i = 0; i < drop; i++) await cache.delete(keys[i]);
}

async function store(name, req, res, url, isNew){
  try{
    const cache = await caches.open(name);
    await cache.put(req, res);
    if(isNew && name === CORE) await dropOlder(cache, url);
    if(++writes[name] % TRIM_EVERY === 0) await trim(name);
  }catch(e){
    // 空間不足或瀏覽器拒絕寫入：清掉圖片快取騰出空間，下次再存；頁面照常顯示
    if(e && e.name === 'QuotaExceededError') await caches.delete(IMAGES).catch(() => {});
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch(e) { return; }
  const name = bucketFor(url);
  if(!name) return;
  event.respondWith((async () => {
    let hit = null;
    try { hit = await (await caches.open(name)).match(req); } catch(e) {}
    const refresh = fetch(req).then(res => {
      if(res && res.ok && res.type === 'basic') event.waitUntil(store(name, req, res.clone(), url, !hit));
      return res;
    });
    if(hit){
      event.waitUntil(refresh.catch(() => {}));
      return hit;
    }
    return refresh;
  })());
});
