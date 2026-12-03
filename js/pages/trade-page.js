// 玩家交易區：販賣／收購留言板。資料存在聊天室同一個 Supabase 專案（supabase/trade.sql）。
// 瀏覽不需登入；刊登、標記成交、刪除需先通過人機驗證取得匿名身分（與聊天室共用）。
// 貼文顯示 14 天後自動下架（只剩發文者看得到），發文者可隨時延長；站長可在後台處理。
(function(){
  const SUPABASE_SRC = 'js/vendor/supabase/supabase-2.118.0.js';
  const TURNSTILE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  const KIND_LABEL = { sell: '販賣', buy: '收購' };
  const SERVERS = ['北斗', '文昌', '祿存'];
  const DAY = 86400000;

  // 剩餘天數；沒有 expires_at（資料庫尚未更新）時回傳 null。
  function daysLeft(post){
    if(!post.expires_at) return null;
    const left = new Date(post.expires_at).getTime() - Date.now();
    return Number.isFinite(left) ? left : null;
  }
  function expiryLabel(left){
    if(left === null) return '';
    if(left <= 0) return '已過期';
    if(left < DAY) return `剩不到 1 天`;
    return `剩 ${Math.ceil(left / DAY)} 天`;
  }
  const IMAGE_BUCKET = 'trade-images';
  const MAX_IMAGES = 3;
  const MAX_IMAGE_SIDE = 1280;
  const ERRORS = {
    TRADE_RATE_LIMIT: '刊登太快了，請隔 1 分鐘再試。',
    TRADE_DAILY_LIMIT: '今天的刊登次數已達上限（10 篇），請明天再試。',
    TRADE_BANNED: '此訪客已被限制刊登。',
    TRADE_INVALID: '欄位格式不符，請檢查標題、價格與飛鴿 ID 的長度。',
    TRADE_NOT_OWNER: '只能管理自己在這個瀏覽器刊登的貼文。',
    TRADE_AUTH_REQUIRED: '請先完成人機驗證。',
    IMAGE_UPLOAD: '圖片上傳失敗，請稍後再試，或先移除圖片再刊登。',
    IMAGE_READ: '這張圖片無法讀取，請改用 JPG 或 PNG。',
    IMAGE_HEIC: '這張是 HEIC 格式，這個瀏覽器無法讀取。請改傳截圖，或在手機相機設定改用「最相容」格式。',
    captcha_failed: '人機驗證未通過，請重新驗證。',
    over_request_rate_limit: '操作太頻繁，請稍後再試。',
    over_request_rate_limit_anonymous: '驗證次數過多，請稍後再試。',
    anonymous_provider_disabled: '網站尚未開啟匿名登入，請聯絡站長。'
  };

  const state = {
    config: null, client: null, uid: '', posts: [], loaded: false,
    filter: 'all', server: '', query: '', hideDone: false,
    captchaToken: '', widget: null, pendingId: null, pendingKey: '', busy: false,
    images: [], editing: null
  };
  const scripts = new Map();

  function esc(value){
    return String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  }
  function $(selector){ return document.querySelector('.tradePage ' + selector); }
  function say(text){ const box = $('.tradeStatus'); if(box) box.textContent = text || ''; }
  function formSay(text){ const box = $('.tradeFormStatus'); if(box) box.textContent = text || ''; }
  function errorText(error){
    const message = String(error?.message || error || '');
    const code = String(error?.code || '');
    return ERRORS[message] || ERRORS[code] || '操作沒有完成，請稍後再試。';
  }

  async function boundedFetch(url, options = {}){
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 15000);
    const upstream = options.signal, relay = () => abort.abort();
    upstream?.addEventListener('abort', relay, { once: true });
    if(upstream?.aborted) abort.abort();
    try { return await fetch(url, { ...options, signal: abort.signal }); }
    finally { clearTimeout(timer); upstream?.removeEventListener('abort', relay); }
  }
  function loadScript(src){
    if(scripts.has(src)) return scripts.get(src);
    if(src === SUPABASE_SRC && window.supabase?.createClient) return Promise.resolve();
    const promise = new Promise((resolve, reject) => {
      const node = document.createElement('script'); node.src = src; node.async = true;
      const timer = setTimeout(() => { node.remove(); scripts.delete(src); reject(new Error('script_timeout')); }, 15000);
      node.onload = () => { clearTimeout(timer); resolve(); };
      node.onerror = () => { clearTimeout(timer); node.remove(); scripts.delete(src); reject(new Error('script_error')); };
      document.head.append(node);
    });
    scripts.set(src, promise); return promise;
  }

  async function getClient(){
    if(state.client) return state.client;
    if(!state.config){
      const response = await boundedFetch('data/chat-config.json', { cache: 'no-store' });
      if(!response.ok) throw new Error('config_error');
      const value = await response.json();
      if(!value.enabled || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(value.url) || !value.publishableKey) throw new Error('config_error');
      state.config = value;
    }
    await loadScript(SUPABASE_SRC);
    // 與聊天室共用同一個連線與匿名身分，避免同一頁出現兩組登入狀態。
    if(!window.__szoSupabase){
      window.__szoSupabase = window.supabase.createClient(state.config.url, state.config.publishableKey, {
        auth: { storageKey: 'szo-chat-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
        global: { fetch: boundedFetch }
      });
    }
    state.client = window.__szoSupabase;
    try {
      const existing = await state.client.auth.getSession();
      state.uid = existing.data?.session?.user?.id || '';
    } catch(_error) { state.uid = ''; }
    return state.client;
  }

  function timeLabel(value){
    const time = new Date(value);
    if(Number.isNaN(time.getTime())) return '';
    const minutes = Math.floor((Date.now() - time.getTime()) / 60000);
    if(minutes < 1) return '剛剛';
    if(minutes < 60) return minutes + ' 分鐘前';
    if(minutes < 1440) return Math.floor(minutes / 60) + ' 小時前';
    if(minutes < 1440 * 7) return Math.floor(minutes / 1440) + ' 天前';
    const pad = n => String(n).padStart(2, '0');
    return `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`;
  }

  function imageUrl(path){
    return state.config ? `${state.config.url.replace(/\/$/, '')}/storage/v1/object/public/${IMAGE_BUCKET}/${String(path).split('/').map(encodeURIComponent).join('/')}` : '';
  }

  // 上傳前在瀏覽器壓縮：最長邊 1280px，優先 WebP，不支援時改 JPEG。
  async function compressImage(file){
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
    let source;
    try { source = await createImageBitmap(file); }
    catch(_error) {
      source = await new Promise((resolve, reject) => {
        const image = new Image(), url = URL.createObjectURL(file);
        image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
        image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(heic ? 'IMAGE_HEIC' : 'IMAGE_READ')); };
        image.src = url;
      });
    }
    const width = source.width, height = source.height;
    if(!width || !height) throw new Error('IMAGE_READ');
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#000'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    if(source.close) source.close();
    const encode = (type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
    let blob = await encode('image/webp', 0.82);
    if(!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', 0.85);
    if(blob && blob.size > 950 * 1024) blob = await encode(blob.type, 0.6);
    if(!blob) throw new Error('IMAGE_READ');
    return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'jpg', preview: URL.createObjectURL(blob) };
  }

  // 編輯時保留的舊圖片 { path, preview }；新選的圖片 { blob, ext, preview }。只有新圖片需要釋放預覽網址。
  function releaseImage(item){ if(item && item.blob) URL.revokeObjectURL(item.preview); }

  function renderImagePicks(){
    const box = $('.tradeImagePicks');
    if(!box) return;
    box.innerHTML = state.images.map((item, index) => `<figure>
        <img src="${esc(item.preview)}" alt="待上傳圖片 ${index + 1}">
        <button type="button" data-trade-image-drop="${index}" aria-label="移除圖片">✕</button>
      </figure>`).join('');
    const full = state.images.length >= MAX_IMAGES;
    const add = $('[data-trade-image-add]');
    if(add) add.classList.toggle('isDisabled', full);
    const input = $('.tradeImageInput');
    if(input) input.disabled = full;
    $('[data-trade-image-count]').textContent = `${state.images.length} / ${MAX_IMAGES}`;
  }

  async function addImages(files){
    // 部分手機瀏覽器（微信、QQ、部分 Android 相簿）選圖時不會帶檔案類型，所以類型空白的也先收下，交給解碼判斷。
    const all = Array.from(files || []);
    const list = all.filter(file => /^image\//.test(file.type) || !file.type || file.type === 'application/octet-stream'
      || /\.(png|jpe?g|webp|gif|bmp|hei[cf])$/i.test(file.name || ''));
    if(!list.length){ if(all.length) formSay(ERRORS.IMAGE_READ); return; }
    formSay('處理圖片中…');
    let failed = '';
    const room = MAX_IMAGES - state.images.length;
    if(room <= 0){ formSay(`每篇最多 ${MAX_IMAGES} 張圖片。`); return; }
    const note = list.length > room ? `每篇最多 ${MAX_IMAGES} 張圖片，只加入前 ${room} 張。` : '';
    for(const file of list.slice(0, room)){
      try { state.images.push(await compressImage(file)); }
      catch(error) { failed = errorText(error); }
    }
    formSay(failed || note);
    state.pendingKey = '';
    renderImagePicks();
  }

  function clearImages(){
    state.images.forEach(releaseImage);
    state.images = [];
    renderImagePicks();
  }

  // 看大圖：同一則貼文的圖片可左右滑動（或點左右箭頭、鍵盤方向鍵）切換
  const viewerState = { list: [], index: 0 };
  function showViewerImage(){
    const viewer = document.querySelector('.tradeViewer');
    const { list, index } = viewerState;
    viewer.querySelector('img').src = list[index];
    const many = list.length > 1;
    viewer.querySelector('.tradeViewerCount').textContent = many ? `${index + 1} / ${list.length}` : '';
    viewer.querySelector('.tradeViewerPrev').hidden = !many || index === 0;
    viewer.querySelector('.tradeViewerNext').hidden = !many || index === list.length - 1;
  }
  function stepViewer(delta){
    const next = viewerState.index + delta;
    if(next < 0 || next >= viewerState.list.length) return;
    viewerState.index = next;
    showViewerImage();
  }
  function openViewer(list, index){
    let viewer = document.querySelector('.tradeViewer');
    if(!viewer){
      viewer = document.createElement('div');
      viewer.className = 'tradeViewer';
      viewer.setAttribute('role', 'dialog');
      viewer.setAttribute('aria-label', '查看圖片');
      viewer.innerHTML = '<img alt="交易圖片"><button type="button" class="tradeViewerClose" aria-label="關閉">✕</button>' +
        '<button type="button" class="tradeViewerPrev" aria-label="上一張">‹</button><button type="button" class="tradeViewerNext" aria-label="下一張">›</button>' +
        '<span class="tradeViewerCount" aria-live="polite"></span>';
      let startX = 0, startY = 0, swiped = false;
      viewer.addEventListener('touchstart', event => {
        const t = event.touches[0]; startX = t.clientX; startY = t.clientY; swiped = false;
      }, { passive: true });
      viewer.addEventListener('touchend', event => {
        const t = event.changedTouches[0], dx = t.clientX - startX, dy = t.clientY - startY;
        if(Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3){ swiped = true; stepViewer(dx < 0 ? 1 : -1); }
      });
      viewer.addEventListener('click', event => {
        if(swiped){ swiped = false; return; }
        if(event.target.closest('.tradeViewerPrev')) return stepViewer(-1);
        if(event.target.closest('.tradeViewerNext')) return stepViewer(1);
        viewer.hidden = true;
      });
      document.addEventListener('keydown', event => {
        if(viewer.hidden) return;
        if(event.key === 'Escape') viewer.hidden = true;
        else if(event.key === 'ArrowLeft') stepViewer(-1);
        else if(event.key === 'ArrowRight') stepViewer(1);
      });
      document.body.append(viewer);
    }
    viewerState.list = list;
    viewerState.index = Math.max(0, Math.min(index, list.length - 1));
    showViewerImage();
    viewer.hidden = false;
  }

  function visiblePosts(){
    const query = state.query.trim().toLowerCase();
    return state.posts.filter(post =>
      (daysLeft(post) === null || daysLeft(post) > 0 || (state.uid && post.user_id === state.uid)) &&
      (state.filter === 'all' || post.kind === state.filter) &&
      (!state.server || post.server === state.server) &&
      (!state.hideDone || post.status !== 'done') &&
      (!query || String(post.title).toLowerCase().includes(query) || String(post.note).toLowerCase().includes(query)));
  }

  function renderList(){
    const list = $('.tradeList');
    if(!list) return;
    if(!state.loaded){ list.innerHTML = ''; return; }
    const rows = visiblePosts();
    $('.tradeCount').textContent = `共 ${rows.length} 筆`;
    if(!rows.length){
      list.innerHTML = `<li class="tradeEmpty">${state.posts.length ? '沒有符合條件的貼文。' : '目前還沒有貼文，歡迎刊登第一筆！'}</li>`;
      return;
    }
    list.innerHTML = rows.map(post => {
      const mine = state.uid && post.user_id === state.uid;
      const done = post.status === 'done';
      const left = daysLeft(post);
      const expired = left !== null && left <= 0;
      const tools = mine ? `<div class="tradeOwnerTools">
          ${left !== null ? `<button type="button" data-trade-extend="${esc(post.id)}">延長 14 天</button>` : ''}
          <button type="button" data-trade-edit="${esc(post.id)}">編輯</button>
          <button type="button" data-trade-status="${esc(post.id)}" data-next="${done ? 'open' : 'done'}">${done ? '重新上架' : '標記已成交'}</button>
          <button type="button" class="danger" data-trade-remove="${esc(post.id)}" data-images="${esc(JSON.stringify(post.images || []))}">刪除</button>
        </div>` : '';
      return `<li class="tradePost ${done ? 'isDone' : ''} ${expired ? 'isExpired' : ''}" data-kind="${esc(post.kind)}">
        <header>
          <span class="tradeKind ${esc(post.kind)}">${esc(KIND_LABEL[post.kind] || post.kind)}</span>
          ${post.server ? `<span class="tradeServer">${esc(post.server)}</span>` : ''}
          ${done ? '<span class="tradeDoneBadge">已成交</span>' : ''}
          ${mine ? '<span class="tradeMineBadge">我的貼文</span>' : ''}
          ${expired ? '<span class="tradeExpiredBadge">已過期，只有你看得到</span>'
            : left !== null ? `<span class="tradeExpiry">${esc(expiryLabel(left))}</span>` : ''}
          <time datetime="${esc(post.created_at)}">${esc(timeLabel(post.created_at))}${post.edited_at ? '（已編輯）' : ''}</time>
        </header>
        <h3 translate="no">${esc(post.title)}</h3>
        <dl>
          <div><dt>價格</dt><dd translate="no">${esc(post.price)}</dd></div>
          <div><dt>飛鴿 ID</dt><dd><span translate="no">${esc(post.contact)}</span>
            <button type="button" class="tradeCopy" data-trade-copy="${esc(post.contact)}">複製</button></dd></div>
        </dl>
        ${post.note ? `<p class="tradeNote" translate="no">${esc(post.note)}</p>` : ''}
        ${Array.isArray(post.images) && post.images.length ? `<div class="tradeImages">${post.images.map((path, index) =>
          `<button type="button" class="tradeThumb" data-trade-view="${esc(imageUrl(path))}"><img src="${esc(imageUrl(path))}" alt="${esc(post.title)} 圖片 ${index + 1}" loading="lazy" decoding="async"></button>`).join('')}</div>` : ''}
        ${tools}
      </li>`;
    }).join('');
  }

  async function loadPosts(){
    say('讀取貼文中…');
    try {
      const client = await getClient();
      const query = columns => client.from('szo_trade_posts').select(columns)
        .order('created_at', { ascending: false }).limit(500);
      let result = await query('id,user_id,kind,server,title,price,contact,note,status,created_at,images,edited_at,expires_at');
      if(result.error) result = await query('id,user_id,kind,server,title,price,contact,note,status,created_at,images,edited_at');
      // 資料庫還沒加上新欄位時，改用舊欄位讀取，避免整頁讀不到。
      if(result.error) result = await query('id,user_id,kind,title,price,contact,note,status,created_at,images');
      if(result.error) throw result.error;
      state.posts = Array.isArray(result.data) ? result.data : [];
      state.loaded = true;
      say('');
    } catch(error) {
      say(String(error?.message) === 'config_error' ? '交易區尚未開放。' : '貼文讀取失敗，請稍後按「重新整理」。');
    }
    renderList();
  }

  async function prepareCaptcha(){
    const box = $('.tradeCaptcha');
    if(!box || state.uid || !state.config?.turnstileSiteKey) return;
    try {
      await loadScript(TURNSTILE_SRC);
      if(state.widget !== null) { window.turnstile.reset(state.widget); return; }
      state.widget = window.turnstile.render(box, {
        sitekey: state.config.turnstileSiteKey, theme: 'auto', size: 'flexible',
        callback: value => { state.captchaToken = value; formSay('驗證成功，可以送出。'); },
        'expired-callback': () => { state.captchaToken = ''; formSay('驗證已過期，請重新驗證。'); },
        'error-callback': () => { state.captchaToken = ''; formSay('人機驗證失敗，請重新整理頁面後再試。'); }
      });
    } catch(_error) { formSay('人機驗證載入失敗，請稍後再試。'); }
  }

  async function ensureSignedIn(){
    const client = await getClient();
    if(state.uid) return client;
    if(state.config.turnstileSiteKey && !state.captchaToken){
      await prepareCaptcha();
      throw new Error('TRADE_AUTH_REQUIRED');
    }
    const result = await client.auth.signInAnonymously(state.captchaToken ? { options: { captchaToken: state.captchaToken } } : {});
    if(state.widget !== null && window.turnstile){ window.turnstile.remove(state.widget); state.widget = null; }
    state.captchaToken = '';
    if(result.error) throw result.error;
    state.uid = result.data?.user?.id || result.data?.session?.user?.id || '';
    const captcha = $('.tradeCaptcha'); if(captcha) captcha.innerHTML = '';
    return client;
  }

  function setFormMode(post){
    state.editing = post ? post.id : null;
    state.pendingKey = ''; state.pendingId = null;
    const form = $('.tradeForm');
    form.reset(); clearImages();
    $('[data-trade-form-title]').textContent = post ? '編輯貼文' : '刊登新貼文';
    $('[data-trade-submit]').textContent = post ? '儲存修改' : '送出刊登';
    if(post){
      form.elements.kind.value = post.kind;
      form.elements.server.value = post.server || '';
      form.elements.title.value = post.title || '';
      form.elements.price.value = post.price || '';
      form.elements.contact.value = post.contact || '';
      form.elements.note.value = post.note || '';
      state.images = (Array.isArray(post.images) ? post.images : []).map(path => ({ path, preview: imageUrl(path) }));
    }
    $('[data-trade-note-length]').textContent = Array.from(form.elements.note.value).length + ' / 300';
    renderImagePicks();
  }

  function openForm(open, post){
    const form = $('.tradeForm');
    if(!form) return;
    if(open) setFormMode(post || null);
    else if(state.editing) setFormMode(null);
    form.hidden = !open;
    $('[data-trade-new]').hidden = open;
    if(open){
      formSay('');
      if(post){ form.scrollIntoView({ behavior: 'smooth', block: 'start' }); form.elements.title.focus({ preventScroll: true }); return; }
      try {
        if(!form.elements.contact.value) form.elements.contact.value = localStorage.getItem('szo.trade.contact') || '';
        const lastServer = localStorage.getItem('szo.trade.server');
        if(SERVERS.includes(lastServer)) form.elements.server.value = lastServer;
      } catch(_error) {}
      getClient().then(prepareCaptcha).catch(() => formSay('交易區尚未開放。'));
      form.elements.title.focus();
    }
  }

  // 網站的 patch-13 會把所有按鈕改成 type="button"，所以不依賴表單 submit 事件，直接由按鈕觸發。
  async function submitPost(){
    if(state.busy) return;
    const form = $('.tradeForm');
    const submitButton = $('[data-trade-submit]');
    const data = {
      kind: form.elements.kind.value,
      server: form.elements.server.value,
      title: form.elements.title.value.trim(),
      price: form.elements.price.value.trim(),
      contact: form.elements.contact.value.trim(),
      note: form.elements.note.value.trim()
    };
    if(!KIND_LABEL[data.kind]){ formSay('請選擇販賣或收購。'); return; }
    if(!SERVERS.includes(data.server)){ formSay('請選擇伺服器。'); return; }
    if(!data.title || !data.price || !data.contact){ formSay('請填寫標題、價格與飛鴿 ID。'); return; }
    // 同一份內容重送時沿用同一個編號，伺服器不會重複刊登。
    const key = (state.editing || '') + '|' + JSON.stringify(data) + '|' + state.images.map(item => item.preview).join(',');
    if(state.pendingKey !== key){ state.pendingKey = key; state.pendingId = crypto.randomUUID(); }
    state.busy = true; submitButton.disabled = true;
    formSay('送出中…');
    try {
      const client = await ensureSignedIn();
      const paths = [];
      const editing = state.editing;
      const oldPost = editing ? state.posts.find(post => post.id === editing) : null;
      if(editing && (!oldPost || oldPost.user_id !== state.uid)) throw new Error('TRADE_NOT_OWNER');
      for(let index = 0; index < state.images.length; index++){
        const item = state.images[index];
        if(item.path){ paths.push(item.path); continue; }
        formSay(`上傳圖片 ${index + 1} / ${state.images.length}…`);
        // 編輯時新圖片用這次儲存的編號命名，不會覆蓋到舊圖片。
        const path = `${state.uid}/${state.pendingId}-${index}.${item.ext}`;
        const upload = await client.storage.from(IMAGE_BUCKET).upload(path, item.blob, { contentType: item.blob.type, upsert: true, cacheControl: '31536000' });
        if(upload.error){ console.warn('[trade] image upload failed', upload.error); throw new Error('IMAGE_UPLOAD'); }
        paths.push(path);
      }
      formSay('送出中…');
      const result = await client.rpc(editing ? 'szo_update_trade_post' : 'szo_create_trade_post', {
        p_id: editing || state.pendingId, p_kind: data.kind, p_server: data.server, p_title: data.title,
        p_price: data.price, p_contact: data.contact, p_note: data.note, p_images: paths
      });
      if(result.error) throw result.error;
      // 儲存成功後才刪掉被移除的舊圖片；刪除失敗不影響貼文。
      const dropped = oldPost ? (oldPost.images || []).filter(path => !paths.includes(path)) : [];
      if(dropped.length) await client.storage.from(IMAGE_BUCKET).remove(dropped).catch(() => null);
      try { localStorage.setItem('szo.trade.contact', data.contact); localStorage.setItem('szo.trade.server', data.server); } catch(_error) {}
      state.pendingKey = ''; state.pendingId = null;
      form.reset(); form.elements.contact.value = data.contact; clearImages();
      openForm(false);
      await loadPosts();
      say(editing ? '已儲存修改。' : '刊登成功！');
    } catch(error) {
      console.warn('[trade] submit failed', error);
      formSay(errorText(error));
    } finally {
      state.busy = false; submitButton.disabled = false;
    }
  }

  async function ownerAction(run, okText){
    if(state.busy) return;
    state.busy = true;
    try {
      const client = await getClient();
      if(!state.uid) throw new Error('TRADE_NOT_OWNER');
      const result = await run(client);
      if(result.error) throw result.error;
      await loadPosts();
      say(okText);
    } catch(error) {
      console.warn('[trade] action failed', error);
      say(errorText(error));
    } finally { state.busy = false; }
  }

  function bind(){
    const page = document.querySelector('.tradePage');
    page.addEventListener('click', event => {
      const tab = event.target.closest('[data-trade-filter]');
      if(tab){
        state.filter = tab.dataset.tradeFilter;
        page.querySelectorAll('[data-trade-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === tab)));
        renderList(); return;
      }
      const view = event.target.closest('[data-trade-view]');
      if(view){
        const thumbs = [...(view.closest('.tradeImages') || view.parentElement).querySelectorAll('[data-trade-view]')];
        openViewer(thumbs.map(el => el.dataset.tradeView), thumbs.indexOf(view));
        return;
      }
      const drop = event.target.closest('[data-trade-image-drop]');
      if(drop){
        const index = Number(drop.dataset.tradeImageDrop);
        const [item] = state.images.splice(index, 1);
        releaseImage(item);
        state.pendingKey = ''; renderImagePicks(); return;
      }
      if(event.target.closest('[data-trade-new]')){ openForm(true); return; }
      const edit = event.target.closest('[data-trade-edit]');
      if(edit){
        const post = state.posts.find(item => item.id === edit.dataset.tradeEdit);
        if(post && state.uid && post.user_id === state.uid) openForm(true, post);
        return;
      }
      if(event.target.closest('[data-trade-submit]')){ submitPost(); return; }
      if(event.target.closest('[data-trade-cancel]')){ openForm(false); return; }
      if(event.target.closest('[data-trade-refresh]')){ loadPosts(); return; }
      const copy = event.target.closest('[data-trade-copy]');
      if(copy){
        const text = copy.dataset.tradeCopy;
        (navigator.clipboard?.writeText(text) || Promise.reject()).then(
          () => { copy.textContent = '已複製'; setTimeout(() => { copy.textContent = '複製'; }, 1500); },
          () => say('無法自動複製，請手動選取飛鴿 ID。'));
        return;
      }
      const extend = event.target.closest('[data-trade-extend]');
      if(extend){
        ownerAction(client => client.rpc('szo_extend_trade_post', { p_id: extend.dataset.tradeExtend }), '已延長，從現在起算 14 天。');
        return;
      }
      const status = event.target.closest('[data-trade-status]');
      if(status){
        const next = status.dataset.next;
        ownerAction(client => client.rpc('szo_set_trade_post_status', { p_id: status.dataset.tradeStatus, p_status: next }),
          next === 'done' ? '已標記為成交。' : '已重新上架。');
        return;
      }
      const remove = event.target.closest('[data-trade-remove]');
      if(remove){
        if(!confirm('確定要刪除這筆貼文嗎？刪除後無法復原。')) return;
        let paths = [];
        try { paths = JSON.parse(remove.dataset.images || '[]'); } catch(_error) { paths = []; }
        ownerAction(async client => {
          const result = await client.rpc('szo_remove_trade_post', { p_id: remove.dataset.tradeRemove });
          // 貼文刪除成功後再刪圖片；圖片刪除失敗不影響貼文已隱藏。
          if(!result.error && paths.length) await client.storage.from(IMAGE_BUCKET).remove(paths).catch(() => null);
          return result;
        }, '貼文已刪除。');
      }
    });
    $('.tradeServerFilter').addEventListener('change', event => { state.server = event.target.value; renderList(); });
    $('.tradeSearch').addEventListener('input', event => { state.query = event.target.value; renderList(); });
    $('.tradeHideDone').addEventListener('change', event => { state.hideDone = event.target.checked; renderList(); });
    $('.tradeForm').addEventListener('submit', event => { event.preventDefault(); submitPost(); });
    $('.tradeImageInput').addEventListener('change', event => { addImages(event.target.files); event.target.value = ''; });
    // 表單開啟時可直接 Ctrl+V 貼上遊戲截圖。
    $('.tradeForm').addEventListener('paste', event => {
      const files = Array.from(event.clipboardData?.items || []).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean);
      if(files.length){ event.preventDefault(); addImages(files); }
    });
    const note = $('.tradeForm').elements.note;
    note.addEventListener('input', () => { $('[data-trade-note-length]').textContent = Array.from(note.value).length + ' / 300'; });
  }

  async function renderTradePage(){
    window.v86LastView = 'trade';
    const reader = document.getElementById('reader');
    if(!reader) return;
    state.widget = null; state.captchaToken = ''; state.images.forEach(releaseImage); state.images = []; state.editing = null; state.server = '';
    reader.innerHTML = `<section class="card tradePage">
      <h1>玩家交易區</h1>
      <p class="tradeNotice">本站僅提供資訊交流，不經手任何交易。交易前請自行確認對方身分，風險自負；請勿張貼帳號、密碼或個人資料。</p>
      <div class="tradeToolbar">
        <div class="tradeTabs" role="group" aria-label="類型篩選">
          <button type="button" data-trade-filter="all" aria-pressed="true">全部</button>
          <button type="button" data-trade-filter="sell" aria-pressed="false">販賣</button>
          <button type="button" data-trade-filter="buy" aria-pressed="false">收購</button>
        </div>
        <select class="tradeServerFilter" aria-label="伺服器篩選">
          <option value="">全部伺服器</option>
          ${SERVERS.map(name => `<option value="${name}">${name}</option>`).join('')}
        </select>
        <input class="tradeSearch" type="search" placeholder="搜尋物品名稱" aria-label="搜尋物品名稱">
        <label class="tradeCheck"><input class="tradeHideDone" type="checkbox"> 隱藏已成交</label>
        <button type="button" data-trade-refresh>重新整理</button>
        <button type="button" class="primary" data-trade-new>我要刊登</button>
      </div>
      <form class="tradeForm" hidden>
        <h2 class="tradeFormTitle" data-trade-form-title>刊登新貼文</h2>
        <fieldset class="tradeKindPick"><legend>類型</legend>
          <label><input type="radio" name="kind" value="sell" checked> 販賣</label>
          <label><input type="radio" name="kind" value="buy"> 收購</label>
        </fieldset>
        <label>伺服器<select name="server" required>
          <option value="">請選擇</option>
          ${SERVERS.map(name => `<option value="${name}">${name}</option>`).join('')}
        </select></label>
        <label>標題（想買或賣的東西）<input name="title" maxlength="40" required placeholder="例：武防 XXX +10"></label>
        <label>價格<input name="price" maxlength="40" required placeholder="例：500 萬、可議"></label>
        <label>飛鴿 ID（遊戲內聯絡用）<input name="contact" maxlength="30" required autocomplete="off"></label>
        <label>補充說明（選填）<textarea name="note" maxlength="300" rows="3" placeholder="例：數量、屬性、交易時間"></textarea>
          <small data-trade-note-length>0 / 300</small></label>
        <div class="tradeImageField">
          <div class="tradeImageHead"><span>圖片（選填，最多 ${MAX_IMAGES} 張）</span><small data-trade-image-count>0 / ${MAX_IMAGES}</small></div>
          <div class="tradeImagePicks"></div>
          <div class="tradeImageActions">
            <label class="tradeImagePick" data-trade-image-add>選擇圖片
              <input class="tradeImageInput" type="file" accept="image/*" multiple></label>
            <span>手機可直接從相簿選截圖；電腦可按 Ctrl+V 貼上</span>
          </div>
        </div>
        <div class="tradeCaptcha" translate="no"></div>
        <div class="tradeFormStatus" role="status" aria-live="polite"></div>
        <div class="tradeFormActions">
          <button type="button" data-trade-cancel>取消</button>
          <button type="button" class="primary" data-trade-submit>送出刊登</button>
        </div>
        <p class="tradeHint">貼文顯示 14 天後自動下架，可在同一個瀏覽器隨時「延長 14 天」、編輯、標記已成交或刪除。</p>
      </form>
      <div class="tradeMeta"><span class="tradeStatus" role="status" aria-live="polite"></span><span class="tradeCount"></span></div>
      <ol class="tradeList" aria-label="交易貼文"></ol>
    </section>`;
    bind();
    await loadPosts();
  }

  window.renderTradePage = renderTradePage;
})();
