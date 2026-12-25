// V1118：每個檔案自己的版本號（js/file-versions.js，發布時依內容雜湊產生）。
// 程式各處抓資料時仍寫 ?v=整站版本號，這裡在送出前換成該檔的雜湊；
// 這樣發布新版時，沒變的檔案網址不變，手機裡存好的那份可以繼續用，不必整包重抓。
(function(){
  var FV = window.SZO_FILE_V || {};
  var hasTable = false; for(var k in FV){ hasTable = true; break; }
  var basePath = new URL('.', location.href).pathname;
  function key(u){
    if(u.origin !== location.origin || u.pathname.indexOf(basePath) !== 0) return '';
    return decodeURIComponent(u.pathname.slice(basePath.length));
  }
  function siteVersion(){ return (document.body && document.body.dataset.version) || 'dev'; }
  window.szoFileVersion = function(path){
    try{ return FV[key(new URL(path, location.href))] || siteVersion(); }catch(e){ return siteVersion(); }
  };
  // 給 <script src> 用：相對網址加上 ?v=該檔版本
  window.szoVersioned = function(src){
    if(/^https?:\/\//i.test(src)) return src;
    return src + (src.indexOf('?') >= 0 ? '&' : '?') + 'v=' + encodeURIComponent(window.szoFileVersion(src));
  };
  if(!hasTable || typeof window.fetch !== 'function') return;
  var nativeFetch = window.fetch;
  window.fetch = function(input, init){
    if(typeof input === 'string' && input.indexOf('v=') >= 0){
      try{
        var u = new URL(input, location.href), k = key(u);
        if(k && FV[k] && u.searchParams.has('v')){ u.searchParams.set('v', FV[k]); input = u.origin === location.origin ? u.pathname + u.search + u.hash : u.href; }
      }catch(e){}
    }
    return nativeFetch.call(this, input, init);
  };
})();

// V1120：手機點到數字欄位時跳出數字鍵盤（全站的 <input type="number"> 都適用，不必每頁各自加 inputmode）
document.addEventListener('focusin', function(e){
  var el = e.target;
  if(!el || el.tagName !== 'INPUT' || el.type !== 'number' || el.hasAttribute('inputmode')) return;
  var step = el.getAttribute('step') || '';
  el.setAttribute('inputmode', step && step !== 'any' && step.indexOf('.') < 0 ? 'numeric' : (step ? 'decimal' : 'numeric'));
}, true);

// V1010：怪物／NPC／道具／技能等頭像改用 webp（發布時由 PNG 轉成，畫質不變、檔案約小一半）。
// 若某張沒有 webp（例如本機預覽或新加的圖還沒轉），自動改抓原本的 png；
// 在擷取階段攔下錯誤，避免圖片元素自己的 onerror 先把圖移除。
document.addEventListener('error', function(e){
  var img = e.target;
  if(!img || img.tagName !== 'IMG' || img.dataset.pngFallback) return;
  var src = img.getAttribute('src') || '';
  if(!/\/assets\/(?:test-media\/)?[a-z-]+\/[^?#]+\.webp(?:[?#]|$)/i.test(src) && !/^assets\/(?:test-media\/)?[a-z-]+\/[^?#]+\.webp(?:[?#]|$)/i.test(src)) return;
  img.dataset.pngFallback = '1';
  e.stopPropagation();
  img.setAttribute('src', src.replace(/\.webp(?=[?#]|$)/i, '.png'));
}, true);

// V212 shell: 只負責產生網站外框 DOM。
// V990：一開始就標出主題（ui-settings.js 載入前），墨韻主題的背景、頂端列不會先閃一下藍色
try{ const t = (JSON.parse(localStorage.getItem('szo_ui_settings_v2') || 'null') || {}).theme; document.documentElement.dataset.szoTheme = t || 'paper'; document.documentElement.dataset.szoTone = ['jade','azure','violet'].includes(t) ? 'cool' : (!t || t === 'paper') ? 'warm light' : 'warm'; }catch(e){ document.documentElement.dataset.szoTheme = 'paper'; document.documentElement.dataset.szoTone = 'warm light'; }
(function(){
  const root = document.getElementById('appRoot') || document.body;
  root.innerHTML = `<div id="mainShell">
<header class="topbar"><div class="topline">
  <button class="menuBtn" id="openMenuBtn">☰</button>
  <div class="brand"><div class="brandTitle" id="siteTitle">神州-四海同舟</div></div>
  <div class="maker" id="siteMaker" aria-hidden="true"></div>
  <form class="topSearch" id="globalSearchForm" role="search">
    <input id="globalSearchInput" placeholder="全站搜尋" autocomplete="off">
    <button type="submit">搜尋</button>
  </form>
  <div class="shellSettingsBtn languageTools">
    <button id="openUiSettingsBtn" type="button">網頁外觀</button>
    <div class="languageControl" translate="no" role="group" aria-label="繁簡切換"><button type="button" data-language="tw" lang="zh-Hant" disabled>繁</button><button type="button" data-language="cn" lang="zh-Hans" disabled>简</button></div>
    <button type="button" class="szoChatLauncher" id="szoChatLauncher" disabled><span>即時聊天</span><small>未連線</small></button>
  </div>
  <div class="status" id="topStatus">準備中</div>
</div></header>
<div class="backdrop" id="backdrop"></div>
<div class="app">
<aside class="drawer" id="drawer">
  <div class="drawerHead"><div><div class="drawerTitle">功能選單</div><div class="drawerSub">神州-四海同舟 資料站</div></div><button class="ghost closeOnly" id="closeMenuBtn">✕</button><button type="button" class="ghost drawerCollapseBtn" id="drawerCollapseBtn" title="收合功能選單" aria-label="收合功能選單">«</button></div>
  <div class="drawerBody">
    <div class="navGroup" id="navGroup">
      <div class="navSection">查詢</div>
      <button class="navBtn major active" data-view="home"><i class="navIco" aria-hidden="true">🏠</i><em class="navTxt"><b>首頁</b></em><span>›</span></button>
      <button class="navBtn major" data-view="quest"><i class="navIco" aria-hidden="true">📜</i><em class="navTxt"><b>任務查詢</b><small>主線、一般、職業、轉職任務</small></em><span>›</span></button>
      <button class="navBtn major" data-view="item"><i class="navIco" aria-hidden="true">🎒</i><em class="navTxt"><b>道具查詢</b><small>掉落反查、合成模擬、武冠收錄</small></em><span>›</span></button>
      <div class="formBox" id="itemForm">
        <div class="subMenuNote">道具、武冠相關功能</div>
        <button class="navBtn sub" data-item-open="item">道具查詢 <span>›</span></button>
        <button class="navBtn sub" data-item-open="reverse">掉落反查 <span>›</span></button>
        <button class="navBtn sub" data-item-open="compound">常用配方合成模擬 <span>›</span></button>
        <button class="navBtn sub" data-view="collect">武冠收錄資料 <span>›</span></button>
      </div>
      <button class="navBtn major" data-view="monster"><i class="navIco" aria-hidden="true">👹</i><em class="navTxt"><b>怪物、封獸</b><small>能力、掉落、出沒地圖</small></em><span>›</span></button>
      <div class="formBox" id="monsterForm">
        <div class="formTitle">怪物與封獸</div>
        <button class="navBtn sub" data-view="monsterQuery">查詢怪物 <span>›</span></button>
        <button class="navBtn sub" data-view="beastQuery">查詢封獸 <span>›</span></button>
      </div>
      <button class="navBtn major" data-view="skill"><i class="navIco" aria-hidden="true">✨</i><em class="navTxt"><b>技能查詢</b><small>各職業技能與學習地點</small></em><span>›</span></button>
      <button class="navBtn major" data-view="exchange"><i class="navIco" aria-hidden="true">🔁</i><em class="navTxt"><b>兌換、拆解、升階</b><small>找誰換、換什麼</small></em><span>›</span></button>
      <button class="navBtn major" data-view="mapMenu"><i class="navIco" aria-hidden="true">🗺️</i><em class="navTxt"><b>地圖、商店、商城</b><small>怪物分布、NPC、商品</small></em><span>›</span></button>
      <div class="formBox" id="mapForm">
        <div class="subMenuNote">地圖、商店與商城相關功能</div>
        <button class="navBtn sub" data-view="worldmap">全地圖導覽 <span>›</span></button>
        <button class="navBtn sub" data-view="map">地圖查詢 <span>›</span></button>
        <button class="navBtn sub" data-view="shop">商店販賣資訊 <span>›</span></button>
        <button class="navBtn sub" data-view="mall">神州商城 <span>›</span></button>
      </div>
      <button class="navBtn major" data-view="events"><i class="navIco" aria-hidden="true">📅</i><em class="navTxt"><b>活動與加倍</b><small>每週加倍時段、官方活動、每月迷你活動</small></em><span>›</span></button>
      <div class="navSection">工具與資訊</div>
      <button class="navBtn major" data-view="updates"><i class="navIco" aria-hidden="true">📰</i><em class="navTxt"><b>每週更新歷程</b><small>改版內容與掉落變動</small></em><span>›</span></button>
      <!-- The editor stays separate from item search and loads only when opened. -->
      <button class="navBtn major" data-view="jiang"><i class="navIco" aria-hidden="true">🧮</i><em class="navTxt"><b>角色養成試算</b><small>降神、經驗丹、武魂、寶石、機體</small></em><span>›</span></button>
      <div class="formBox" id="jiangForm">
        <div class="subMenuNote">角色養成試算</div>
        <button class="navBtn sub" data-jiang="support">降神模擬 <span>›</span></button>
        <button class="navBtn sub" data-jiang="expPill">等級/經驗丹試算 <span>›</span></button>
        <button class="navBtn sub" data-jiang="training">修練進度 <span>›</span></button>
        <button class="navBtn sub" data-view="soul">武魂能力試算 <span>›</span></button>
        <button class="navBtn sub" data-view="gems">寶石試算、加工配方 <span>›</span></button>
        <button class="navBtn sub" data-view="machine">角色機體模擬 <span>›</span></button>
        <div id="jiangFields"></div>
      </div>
      <button class="navBtn major" data-view="autodata"><i class="navIco" aria-hidden="true">💾</i><em class="navTxt"><b>離線內掛物品編輯</b></em><span>›</span></button>
      <button class="navBtn major" data-view="trade"><i class="navIco" aria-hidden="true">🤝</i><em class="navTxt"><b>玩家交易區</b></em><span>›</span></button>
      <button class="navBtn major" data-view="downloads"><i class="navIco" aria-hidden="true">📥</i><em class="navTxt"><b>工具下載區</b></em><span>›</span></button>
    </div>
    <div class="navGroup" id="manualGroup" style="display:none">
      <div class="navTitle">備用手動載入</div>
      <div class="muted" style="font-size:12px">自動讀取失敗時才需要。</div>
      <input type="file" id="manualFiles" multiple accept=".ini,.csv,.txt">
    </div>
    <div class="installApp" id="installApp"><button type="button" class="installAppBtn" id="installAppBtn">📲 加到手機主畫面</button><p class="installAppHint" id="installAppHint" hidden>iPhone：用 Safari 開本站 → 下方「分享」→「加入主畫面」。<br>Android：Chrome 右上「⋮」→「安裝應用程式」或「加到主畫面」。<br>加入後點桌面圖示，會像 App 一樣全螢幕開啟。</p></div>
    <div class="siteSupportTools" aria-label="站務連結">
      <button class="siteSupportBtn" id="openSupportBtn" type="button">贊助本站</button>
      <button class="siteSupportBtn" id="openContactBtn" type="button">聯絡站長</button>
      <button class="siteSupportBtn" id="openCopyrightBtn" type="button">版權聲明</button>
    </div>
    <div class="visitorCounter" aria-label="網頁瀏覽人數">
      <div class="visitorCounterTitle">網頁瀏覽人數</div>
      <span class="visitorCounterBadgeBox">
        <img class="visitorCounterBadge" onerror="this.closest('.visitorCounter').style.display='none'" data-src="https://visitor-badge.laobi.icu/badge?page_id=leonmax78.test&left_text=%E2%80%8B&left_color=%23040605&right_color=%23040605&height=34&radius=999" alt="網頁瀏覽人數" loading="lazy">
      </span>
    </div>
    <button type="button" class="siteCopyrightLine" id="openCopyrightLine"><span>非官方玩家資料站</span><span>遊戲素材著作權屬宇峻奧汀科技所有</span></button>
  </div>
</aside>
<main class="content"><div class="reader" id="reader"></div></main>
</div>
</div>
<div class="authModal" id="licenseModal"><div class="authBox"><h2>授權驗證</h2><div class="muted">請貼上授權鑰匙。</div><textarea id="licenseInput"></textarea><div class="error" id="licenseError"></div><button class="primary" id="licenseSubmit">驗證授權</button></div></div>
<div class="siteModal" id="siteInfoModal" aria-hidden="true">
  <div class="siteModalBackdrop" data-site-modal-close></div>
  <section class="siteModalBox" role="dialog" aria-modal="true" aria-labelledby="siteInfoTitle">
    <button class="siteModalClose" type="button" data-site-modal-close>✕</button>
    <div class="siteModalEyebrow" id="siteInfoEyebrow">站務資訊</div>
    <h2 id="siteInfoTitle">贊助本站</h2>
    <div id="siteInfoBody"></div>
  </section>
</div>
<button type="button" class="drawerExpandBtn" id="drawerExpandBtn" title="展開功能選單" aria-label="展開功能選單">☰ 選單</button>
<button id="collectFloatingTopBtn" class="collectTopBtn globalTopBtn" type="button" data-global-top data-collect-top hidden>↑ 回到頂部</button>
<nav class="bottomNav" id="bottomNav" aria-label="常用功能">
  <button type="button" data-view="home"><i aria-hidden="true">🏠</i><span>首頁</span></button>
  <button type="button" data-view="quest"><i aria-hidden="true">📜</i><span>任務</span></button>
  <button type="button" data-view="item"><i aria-hidden="true">🎒</i><span>道具</span></button>
  <button type="button" data-view="monster"><i aria-hidden="true">👹</i><span>怪物</span></button>
  <button type="button" data-view="mapMenu"><i aria-hidden="true">🗺️</i><span>地圖</span></button>
  <button type="button" data-bottom-menu><i aria-hidden="true">☰</i><span>更多</span></button>
</nav>
`;
  // V986：加到主畫面（PWA）。Android 有安裝事件就直接跳安裝；其他（iPhone）顯示操作步驟；已經是 App 模式就不顯示
  (function(){
    const box = root.querySelector('#installApp'), btn = root.querySelector('#installAppBtn'), hint = root.querySelector('#installAppHint');
    if(!box) return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if(standalone){ box.hidden = true; return; }
    // V995：電腦版按下去是裝成「電腦程式」（獨立視窗），文字跟手機分開
    const desktop = window.matchMedia('(min-width: 821px) and (pointer: fine)').matches;
    if(desktop){
      btn.textContent = '💻 安裝成電腦程式（獨立視窗）';
      hint.innerHTML = '會在電腦上建立一個獨立視窗的捷徑（開始選單／桌面），打開就是本站，不用開瀏覽器找。<br>Chrome、Edge：按這顆按鈕，或網址列右邊的「安裝」圖示。<br>不想要時：在那個視窗右上角「⋮」→「解除安裝」即可，網站和設定不受影響。';
    }
    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', () => { box.hidden = true; });
    btn.addEventListener('click', async () => {
      // 電腦版先顯示說明，再按一次才真的安裝，避免一按就跳出安裝
      if(deferred && (!desktop || !hint.hidden)){ deferred.prompt(); try{ await deferred.userChoice; }catch(e){} deferred = null; return; }
      hint.hidden = !hint.hidden;
    });
  })();
  // V983：手機底部導覽列。點「更多」開左側選單；目前頁面跟著左側選單的 active 標示。
  (function(){
    const nav = root.querySelector('#bottomNav'), group = root.querySelector('#navGroup');
    if(!nav) return;
    nav.querySelector('[data-bottom-menu]').addEventListener('click', () => root.querySelector('#openMenuBtn')?.click());
    const sync = () => {
      const v = [...(group?.querySelectorAll('.navBtn.active') || [])].map(b => b.dataset.view);
      const cur = v.includes('mapMenu') || v.includes('map') || v.includes('worldmap') || v.includes('shop') || v.includes('mall') ? 'mapMenu' : (v[0] || '');
      nav.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === cur));
    };
    if(group) new MutationObserver(sync).observe(group, { subtree: true, attributes: true, attributeFilter: ['class'] });
    sync();
  })();
  // V664：首頁就是這張背景圖；外框建好就先畫出來，不必等全部模組載完（app-core 的 renderHome 之後會畫出相同內容）。
  // V959：網址帶「#/頁面」（重新整理或分享連結）時，先放「載入中」，不要閃一下首頁大圖
  const firstReader = root.querySelector('#reader');
  if(firstReader && !firstReader.firstChild){
    if(/^#\/(?!home(?:$|\/))[^/]+/.test(location.hash || '')){
      firstReader.innerHTML = '<section class="card routeLoading" aria-busy="true"><p>載入中…</p></section>';
    }else{
      document.body.classList.add('isHomeView');
      firstReader.innerHTML = '<section class="homeBlank" aria-label="首頁"></section>';
    }
  }
  // Save-file editing is desktop-only; keep the mobile navigation uncluttered.
  const editorNav = root.querySelector('[data-view="autodata"]');
  const editorMobileQuery = window.matchMedia('(max-width: 767px)');
  const updateEditorNav = () => {
    editorNav.style.display = editorMobileQuery.matches || /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) ? 'none' : '';
  };
  updateEditorNav();
  editorMobileQuery.addEventListener('change', updateEditorNav);

  // V767: the top button shows once the page has scrolled a little (any page length),
  // and on phones the header slides away while scrolling down and returns on the way up.
  let topAllowed = false;
  const syncTopBtn = () => {
    const btn = document.getElementById('collectFloatingTopBtn');
    if(btn) btn.hidden = !(topAllowed && window.scrollY > 320);
  };
  // V783: tapping an open menu heading folds its sub-menu back up
  document.addEventListener('click', ev => {
    const btn = ev.target.closest && ev.target.closest('#navGroup .navBtn.major');
    if(!btn) return;
    const box = btn.nextElementSibling;
    if(!box || !box.classList.contains('formBox') || !box.classList.contains('active')) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    box.classList.remove('active');
  }, true);
  window.SZO_SET_GLOBAL_TOP_VISIBLE = function(visible){ topAllowed = !!visible; syncTopBtn(); };
  (function(){
    let lastY = window.scrollY, ticking = false;
    const phone = window.matchMedia('(max-width: 820px)');
    window.addEventListener('scroll', () => {
      if(ticking) return; ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY;
        syncTopBtn();
        const drawerOpen = document.body.classList.contains('drawerOpen') || document.getElementById('drawer')?.classList.contains('open');
        if(!phone.matches || drawerOpen || y < 140) document.body.classList.remove('hdrHidden');
        else if(y > lastY + 6 && !document.activeElement?.closest?.('.topbar')) document.body.classList.add('hdrHidden');
        else if(y < lastY - 6) document.body.classList.remove('hdrHidden');
        lastY = y;
      });
    }, {passive:true});
  })();

  document.addEventListener('click', function(ev){
    const hit = ev.target && ev.target.closest ? ev.target.closest('[data-global-top]') : null;
    if(!hit) return;
    ev.preventDefault();
    ev.stopPropagation();
    try{ window.scrollTo({ top: 0, behavior: 'smooth' }); }catch(e){ window.scrollTo(0, 0); }
  }, true);

  // V213：快速選單保險事件。
  // 這裡在 shell 生成 DOM 後立刻綁定一次，避免後續模組載入失敗或 init 時機改變時，左上角 ☰ 沒反應。
  function bindShellMenu(){
    const drawer = document.getElementById('drawer');
    const backdrop = document.getElementById('backdrop');
    const openBtn = document.getElementById('openMenuBtn');
    const closeBtn = document.getElementById('closeMenuBtn');
    const open = function(ev){
      if(ev){ ev.preventDefault(); ev.stopPropagation(); }
      if(drawer) drawer.classList.add('open');
      if(backdrop) backdrop.classList.add('open');
    };
    const close = function(ev){
      if(ev){ ev.preventDefault(); ev.stopPropagation(); }
      if(drawer) drawer.classList.remove('open');
      if(backdrop) backdrop.classList.remove('open');
    };
    if(openBtn) openBtn.addEventListener('click', open, true);
    if(closeBtn) closeBtn.addEventListener('click', close, true);
    if(backdrop) backdrop.addEventListener('click', close, true);
    window.SZO_OPEN_MENU = open;
    window.SZO_CLOSE_MENU = close;
  }
  bindShellMenu();

  function bindSiteInfoTools(){
    const modal = document.getElementById('siteInfoModal');
    const title = document.getElementById('siteInfoTitle');
    const eyebrow = document.getElementById('siteInfoEyebrow');
    const body = document.getElementById('siteInfoBody');
    if(!modal || !title || !body) return;

    const paypalUrl = 'https://paypal.me/leonmax78';
    const issueUrl = 'https://github.com/leonmax78/SZOjiangshenNokey.github.io/issues';
    const discordName = 'leonmax78';
    const gmail = 'leonmax78@gmail.com';
    const jkopayImage = 'assets/donation-jkopay.jpg';
    const jkopayCode = '396';
    const jkopayAccount = '901616056';
    const ipassBankCode = '391';
    const ipassAccount = '0000001517184496';
    const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[ch]));
    const open = (kind) => {
      if(kind === 'copyright'){
        if(eyebrow) eyebrow.textContent = '站務資訊';
        title.textContent = '版權聲明';
        body.innerHTML = `
          <div class="copyrightNotice">
            <p>本站為玩家自行整理的《神州Online》非官方資料站，與宇峻奧汀科技股份有限公司無任何關係，亦未獲其授權或背書。</p>
            <p>本站所使用之遊戲圖像、地圖、文字、名稱等素材，著作權均屬宇峻奧汀科技股份有限公司所有，僅供玩家查詢與交流參考。</p>
            <p>本站資料整理自遊戲內容，可能有錯誤或與實際遊戲不符，一切以遊戲內及官方公告為準。</p>
            <p>若權利人認為本站內容有不妥之處，請透過「聯絡站長」告知，我們將儘速處理或移除。</p>
          </div>
          <div class="siteModalActions">
            <button class="primary" type="button" data-site-open="contact">聯絡站長</button>
          </div>
        `;
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        return;
      }
      if(kind === 'contact'){
        if(eyebrow) eyebrow.textContent = '聯絡站長';
        title.textContent = '聯絡站長';
        body.innerHTML = `
          <p>資料錯誤、功能建議、更新問題，可以用 GitHub Issues 留紀錄，也可以透過 Discord 或 Gmail 聯絡站長。</p>
          <div class="siteInfoList">
            <div><span>問題回報</span><strong>GitHub Issues</strong></div>
            <div><span>Discord</span><strong>${escapeHtml(discordName)}</strong></div>
            <div><span>Gmail</span><strong>${escapeHtml(gmail)}</strong></div>
          </div>
          <div class="siteModalActions">
            <a class="siteActionLink primaryLike" href="${issueUrl}" target="_blank" rel="noopener">開啟問題回報</a>
            <button class="primary" type="button" data-copy-text="${escapeHtml(discordName)}">複製 Discord</button>
            <a class="siteActionLink" href="mailto:${escapeHtml(gmail)}">寄信給站長</a>
          </div>
        `;
      }else{
        if(eyebrow) eyebrow.textContent = '贊助本站';
        title.textContent = '贊助本站';
        body.innerHTML = `
          <p>如果這個工具對你有幫助，可以自由贊助本站維護。贊助完全自願，不影響任何功能使用，感謝支持。</p>
          <div class="donationGrid">
            <div class="donationPanel">
              <div class="donationLabel">PayPal</div>
              <div class="donationTitle">線上贊助</div>
              <a class="siteActionLink primaryLike" href="${paypalUrl}" target="_blank" rel="noopener">前往 PayPal</a>
            </div>
            <div class="donationPanel donationQrPanel">
              <div class="donationLabel">街口支付</div>
              <img class="donationQr" src="${jkopayImage}" alt="街口支付收款 QR Code" loading="lazy">
              <div class="donationCodeList">
                <div><span>街口代碼</span><strong>${escapeHtml(jkopayCode)}</strong></div>
                <div><span>街口帳號</span><strong>${escapeHtml(jkopayAccount)}</strong></div>
              </div>
            </div>
            <div class="donationPanel">
              <div class="donationLabel">iPASS MONEY</div>
              <div class="donationTitle">手動轉帳資訊</div>
              <div class="donationCodeList">
                <div><span>電支機構代號</span><strong>${escapeHtml(ipassBankCode)}</strong></div>
                <div><span>iPASS MONEY</span><strong>${escapeHtml(ipassAccount)}</strong></div>
              </div>
            </div>
          </div>
          <div class="siteModalActions">
            <button class="primary" type="button" data-copy-text="${escapeHtml(jkopayAccount)}">複製街口帳號</button>
            <button class="primary" type="button" data-copy-text="${escapeHtml(ipassAccount)}">複製 iPASS MONEY</button>
          </div>
          <div class="siteInfoHint">街口這張收款碼可先當作固定收款用。若有人反應掃碼失敗，可用街口代碼與街口帳號手動輸入。</div>
        `;
      }
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
    };
    const close = () => {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    };

    document.getElementById('openSupportBtn')?.addEventListener('click', (ev) => { ev.preventDefault(); open('support'); });
    document.getElementById('openContactBtn')?.addEventListener('click', (ev) => { ev.preventDefault(); open('contact'); });
    document.getElementById('openCopyrightBtn')?.addEventListener('click', (ev) => { ev.preventDefault(); open('copyright'); });
    document.getElementById('openCopyrightLine')?.addEventListener('click', (ev) => { ev.preventDefault(); open('copyright'); });
    modal.addEventListener('click', async (ev) => {
      const closeHit = ev.target && ev.target.closest && ev.target.closest('[data-site-modal-close]');
      if(closeHit){ close(); return; }
      const reopen = ev.target && ev.target.closest && ev.target.closest('[data-site-open]');
      if(reopen){ open(reopen.dataset.siteOpen); return; }
      const copyBtn = ev.target && ev.target.closest && ev.target.closest('[data-copy-text]');
      if(!copyBtn) return;
      const text = copyBtn.getAttribute('data-copy-text') || '';
      try{
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = '已複製';
      }catch(err){
        copyBtn.textContent = text;
      }
    });
    document.addEventListener('keydown', (ev) => {
      if(ev.key === 'Escape' && modal.classList.contains('open')) close();
    });
  }
  bindSiteInfoTools();

  async function runGlobalSearch(){
    const input = document.getElementById('globalSearchInput');
    const q = String(input && input.value || '').trim();
    if(!q) return;
    window.SZO_PENDING_GLOBAL_SEARCH = q;
    if(typeof window.setView === 'function') await window.setView('qa');
    else setTimeout(runGlobalSearch, 250);
  }
  document.addEventListener('submit', async function(ev){
    if(!ev.target || ev.target.id !== 'globalSearchForm') return;
    ev.preventDefault();
    await runGlobalSearch();
  });
  document.addEventListener('click', async function(ev){
    if(!ev.target || !ev.target.closest || !ev.target.closest('#globalSearchForm button')) return;
    ev.preventDefault();
    await runGlobalSearch();
  });
  document.addEventListener('keydown', async function(ev){
    if(!ev.target || ev.target.id !== 'globalSearchInput' || ev.key !== 'Enter' || ev.isComposing) return;
    ev.preventDefault();
    await runGlobalSearch();
  });

  // V221：模組尚未載入完成時，先擋住功能選單點擊。
  // 避免使用者第一次太快點「副降神模擬」時，先跑到舊版頁面，後面初始化又跳回首頁。
  document.addEventListener('click', function(ev){
    const hit = ev.target && ev.target.closest && ev.target.closest('[data-view],[data-jiang],[data-item-open]');
    if(!hit) return;
    if(window.SZO_READY) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const st = document.getElementById('topStatus');
    if(st) st.textContent = '模組載入中，請稍候再點一次';
  }, true);

  // V365：手機瀏覽器可能把已開啟的 SPA 分頁放回前景，卻保留舊資料陣列。
  // 回到分頁時檢查 build_meta；若線上資料較新，重新整理一次拿最新 bundle。
  (function bindDataFreshnessGuard(){
    // V982：以前拿 body data-build-at 跟 build_meta.json 比，兩個日期不會一起更新，
    // 結果每次開網站都被重新整理一次（所有檔案下載兩遍）。改成比網站版本號（index.html 的 data-version），
    // 而且只在分頁從背景切回來時檢查，第一次開啟不檢查。
    const currentVersion = document.body?.dataset?.version || '';
    if(!currentVersion || !window.fetch) return;
    let checking = false;
    let lastCheck = Date.now();
    async function checkFreshData(){
      const now = Date.now();
      if(checking || now - lastCheck < 60000) return;
      checking = true;
      lastCheck = now;
      try{
        const res = await fetch('index.html?fresh=' + now, { cache: 'no-store' });
        if(!res.ok) return;
        const m = (await res.text()).match(/data-version="([^"]+)"/);
        const remote = m ? m[1] : '';
        if(!remote || remote === currentVersion) return;
        const reloadKey = 'szo_reloaded_version_' + remote;
        if(sessionStorage.getItem(reloadKey)) return;
        sessionStorage.setItem(reloadKey, '1');
        location.reload();
      }catch(err){
        // Ignore network failures; normal navigation still works.
      }finally{
        checking = false;
      }
    }
    window.addEventListener('focus', checkFreshData);
    window.addEventListener('pageshow', e => { if(e.persisted) checkFreshData(); });
    document.addEventListener('visibilitychange', () => {
      if(document.visibilityState === 'visible') checkFreshData();
    });
  })();

  // V662：桌機版左側功能選單可收合，讓地圖等內容區更寬；狀態記在本機瀏覽器。
  (function(){
    const KEY = 'szo:drawerCollapsed';
    const root = document.documentElement;
    function apply(on){
      root.classList.toggle('szoDrawerCollapsed', !!on);
      try{ localStorage.setItem(KEY, on ? '1' : '0'); }catch(e){}
      try{ window.dispatchEvent(new Event('resize')); }catch(e){}
    }
    try{ if(localStorage.getItem(KEY) === '1') root.classList.add('szoDrawerCollapsed'); }catch(e){}
    document.getElementById('drawerCollapseBtn')?.addEventListener('click', () => apply(true));
    document.getElementById('drawerExpandBtn')?.addEventListener('click', () => apply(false));
  })();

})();

// V680: header search shows grouped suggestions (items / monsters / maps / NPCs) while typing.
(function(){
  // V1112 同音字模糊搜尋＋玩家俗稱（data/search_fuzzy.json，找不到時才載入）
  const norm = v => { v = String(v ?? ''); if(window.SZO_LANGUAGE) v = window.SZO_LANGUAGE.toSimple(v); return v.toLowerCase().replace(/[\s　]+/g, ''); };
  let fuzzyData = null;
  function loadFuzzy(){
    if(fuzzyData) return fuzzyData;
    const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
    fuzzyData = fetch('data/search_fuzzy.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : null).then(d => {
      if(!d) return null;
      const sound = new Map(), sylId = new Map(); let id = 0;
      for(const [syl, chars] of Object.entries(d.py || {})){ const k = id++; sylId.set(syl, k); for(const ch of chars){ const a = sound.get(ch); if(a) a.push(k); else sound.set(ch, [k]); } }
      const toS = t => window.SZO_LANGUAGE ? window.SZO_LANGUAGE.toSimple(t) : t;
      // 繁簡兩種寫法都查得到讀音
      for(const ch of [...sound.keys()]){ const s2 = toS(ch); if(s2 !== ch && !sound.has(s2)) sound.set(s2, sound.get(ch)); }
      const vocab = (d.vocab || []).map(n => ({ n, k: norm(n) }));
      const nick = Object.entries(d.nick || {}).map(([a, b]) => [norm(a), b, a]);
      return { sound, sylId, vocab, nick };
    }).catch(() => null);
    return fuzzyData;
  }
  // 拼音切音節：liumai → [liu, mai]；空白或 ' 是使用者自己切的；最多列 12 種切法
  function pinyinPlans(F, text){
    const out = [];
    const chunks = text.split(/[\s'’]+/).filter(Boolean);
    const segChunk = (str) => {
      const res = [];
      const walk = (i, acc) => {
        if(res.length >= 12) return;
        if(i === str.length){ res.push(acc.slice()); return; }
        for(let L = Math.min(6, str.length - i); L >= 1; L--){
          const syl = str.slice(i, i + L);
          const ids = [];
          if(F.sylId.has(syl)) ids.push(F.sylId.get(syl));
          if(/^[nl]u/.test(syl) && F.sylId.has(syl.replace('u', 'v'))) ids.push(F.sylId.get(syl.replace('u', 'v')));
          if(!ids.length) continue;
          acc.push(ids); walk(i + L, acc); acc.pop();
        }
      };
      walk(0, []);
      return res;
    };
    let combos = [[]];
    for(const ch of chunks){
      const segs = segChunk(ch); if(!segs.length) return [];
      const next = [];
      for(const c of combos) for(const sg of segs){ if(next.length < 12) next.push(c.concat(sg)); }
      combos = next;
    }
    return combos.filter(c => c.length);
  }
  const sameSound = (sound, a, b) => { if(a === b) return true; const x = sound.get(a), y = sound.get(b); return !!(x && y && x.some(v => y.includes(v))); };
  // 回傳 { term: 改查的詞, via: 'nick'|'sound', from: 原本的詞 }，沒有可改的就回 null
  window.szoFuzzyCorrect = async function(raw){
    const q = norm(raw); if(q.length < 2) return null;
    const F = await loadFuzzy(); if(!F) return null;
    const hit = F.nick.find(([k]) => k === q);
    if(hit) return { term: hit[1], via: 'nick', from: raw };
    if(F.vocab.some(v => v.k.includes(q))) return null;           // 原本就找得到
    // 每一格：{ ch: 原字, ids: 讀音編號 }；漢字用它的讀音，拼音（liumai、liu mai）切成音節
    let plans = [], isPy = false;
    if(/^[a-zü\s'’]+$/i.test(String(raw).trim())){
      const segs = pinyinPlans(F, String(raw).trim().toLowerCase().replace(/ü/g, 'v'));
      if(segs.some(p => p.length < 2)) return null;                 // 只打一個音（xian）太多可能，不猜
      plans = segs.sort((a, b) => a.length - b.length).map(p => p.map(ids => ({ ch: '', ids })));
      if(!plans.length) return null;
      isPy = true;
    }else{
      const qs = [...q]; if(!qs.some(c => F.sound.has(c))) return null;
      plans = [qs.map(c => ({ ch: c, ids: F.sound.get(c) || [] }))];
    }
    const slotOk = (slot, c) => { if(slot.ch && slot.ch === c) return true; const y = F.sound.get(c); return !!(y && slot.ids.some(v => y.includes(v))); };
    const count = new Map();
    for(const qs of plans){
      if(count.size && qs.length > plans[0].length) break;            // 少音節的切法有結果就不用再試多音節的
      for(const v of F.vocab){
        const cs = [...v.k];
        for(let i = 0; i + qs.length <= cs.length; i++){
          let ok = true;
          for(let j = 0; j < qs.length && ok; j++) ok = slotOk(qs[j], cs[i + j]);
          if(!ok) continue;
          const sub = [...v.n.replace(/[\s　]+/g, '')].slice(i, i + qs.length).join('');
          const c = count.get(sub) || { n: 0, exact: false }; c.n++; if(cs.length === qs.length) c.exact = true; count.set(sub, c);
          break;
        }
      }
    }
    if(!count.size) return null;
    const best = [...count.entries()].sort((a, b) => (b[1].exact - a[1].exact) || (b[1].n - a[1].n))[0][0];
    return { term: best, via: isPy ? 'pinyin' : 'sound', from: raw, others: [...count.keys()].filter(k => k !== best).slice(0, 4) };
  };
})();

(function(){
  // V915：站長決定拿掉輸入時的下拉建議，直接按「搜尋」或 Enter 看完整結果（含任務、取得、用途）
  if(true) return;
  const LIMIT = { item: 5, monster: 5, map: 3, npc: 4, quest: 4, skill: 3, effect: 4, talk: 4 };
  let talkIndex = null, iconIndex = null, dismissed = false;
  // V790: thumbnails — item icons / monster portraits by ID, line icons for the other groups
  const SVG = {
    map: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    npc: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c.8-3.8 3.6-5.8 7-5.8s6.2 2 7 5.8"/>',
    quest: '<path d="M7 3h8l3 3v15H7z"/><path d="M10 10h5M10 14h5M10 18h3"/>',
    skill: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    effect: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
    talk: '<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
    item: '<path d="M5 8h14v12H5z"/><path d="M9 8V5h6v3"/>',
    monster: '<path d="M5 19c0-6 3-10 7-10s7 4 7 10"/><circle cx="9.5" cy="13" r="1"/><circle cx="14.5" cy="13" r="1"/><path d="M7 9 5 4l4 3M17 9l2-5-4 3"/>'
  };
  const glyph = kind => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SVG[kind] || SVG.item}</svg>`;
  function loadIconIndex(){
    if(iconIndex) return iconIndex;
    const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
    iconIndex = fetch('data/search_icons.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return iconIndex;
  }
  function thumb(r, icons){
    const media = window.SZO_ASSET_MEDIA;
    let src = '';
    try{
      if(r.kind === 'item' && media && icons?.items?.[r.id]) src = media.itemIconSrc({ ID: r.id, Icon: icons.items[r.id], Type: r.type });
      else if(r.kind === 'monster' && media) src = media.monsterPortraitSrc({ ID: r.id, Pic: icons?.monsters?.[r.id] || '' });
      else if((r.kind === 'skill' || r.kind === 'effect') && r.icon) src = `assets/test-media/skill-icons/${r.icon}.webp`;
    }catch(e){}
    return src ? `<span class="gsIco gsImg"><img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentNode.innerHTML=''"></span>` : `<span class="gsIco gsGlyph gs-${r.kind}">${glyph(r.kind)}</span>`;
  }
  function typeLabel(t){ t = String(t || '').trim(); try{ if(typeof ITEM_TYPE_MAP === 'object' && ITEM_TYPE_MAP[t]) return ITEM_TYPE_MAP[t]; }catch(e){} return ''; }
  let mapIndex = null, timer = 0, active = -1, rows = [], composing = false, seq = 0;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => { v = String(v ?? ''); if(window.SZO_LANGUAGE) v = window.SZO_LANGUAGE.toSimple(v); return v.toLowerCase().replace(/[\s　]+/g, ''); };
  const input = () => document.getElementById('globalSearchInput');
  function box(){
    let el = document.getElementById('globalSuggest');
    if(!el){
      el = document.createElement('div');
      el.id = 'globalSuggest'; el.className = 'globalSuggest'; el.hidden = true; el.setAttribute('role', 'listbox');
      document.body.appendChild(el);
    }
    return el;
  }
  async function loadMapIndex(){
    if(mapIndex) return mapIndex;
    const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
    mapIndex = fetch('data/stage_map_index.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return mapIndex;
  }
  async function loadTalkIndex(){
    if(talkIndex) return talkIndex;
    const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
    talkIndex = fetch('data/npc_item_talk.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    return talkIndex;
  }
  // 「交出 / 持有 / 獲得」 rows for an item keyword, best matches first.
  window.szoItemTalkRows = async function(raw, limit){
    const q = norm(raw); if(q.length < 2) return [];
    const t = await loadTalkIndex(); const items = t.items || {}, npcs = t.npcs || {};
    const names = Object.keys(items).filter(n => norm(n).includes(q))
      .sort((a,b) => (norm(a) === q ? 0 : 1) - (norm(b) === q ? 0 : 1) || a.length - b.length);
    const ORDER = { t: 0, h: 1, g: 2 }, VERB = { t: '交出', h: '持有', g: '獲得' };
    // One row per item × relation × NPC; several dialogue nodes of the same NPC are merged.
    const out = [], byKey = new Map();
    for(const name of names.slice(0, 6)){
      const list = items[name].slice().sort((a,b) => ORDER[a[3]] - ORDER[b[3]]);
      for(const [npcId, stageId, msgId, kind, other] of list){
        if(kind === 'h' && byKey.has(`${name}|t|${npcId}`)){
          // Already listed as hand-in: open at the 「持有」 prompt that leads there (e.g. 兌領禮券).
          const r = byKey.get(`${name}|t|${npcId}`);
          if(!r.held){ r.held = true; r.key = `${stageId}:${npcId}:${msgId}`; }
          continue;
        }
        const k = `${name}|${kind}|${npcId}`;
        const gets = String(other || '').replace(/…$/, '').split('、').filter(Boolean);
        if(byKey.has(k)){ const r = byKey.get(k); r.count++; for(const g of gets) if(!r.gets.includes(g)) r.gets.push(g); continue; }
        const [npcName, stageName] = npcs[npcId] || ['NPC', ''];
        const row = { kind: 'talk', item: name, rel: kind, verb: VERB[kind], label: npcName, key: `${stageId}:${npcId}:${msgId}`, stageName, npcId, gets, count: 1 };
        Object.defineProperty(row, 'sub', { enumerable: true, get(){ const g = this.gets; return `${this.verb}「${this.item}」${g.length ? ' → ' + g.slice(0, 4).join('、') + (g.length > 4 ? '…' : '') : ''}${this.stageName ? '・' + this.stageName : ''}`; } });
        byKey.set(k, row); out.push(row);
      }
    }
    return limit ? out.slice(0, limit) : out;
  };
  function rank(list, getName, q, limit, bonus){
    const out = [], seen = new Set();
    for(let i = 0; i < list.length; i++){
      const name = getName(list[i]); const n = norm(name);
      if(!n || !n.includes(q)) continue;
      const score = (n === q ? 0 : n.startsWith(q) ? 1 : 2) * 1e6 + (bonus ? bonus(list[i]) : 0) + n.length * 1000 + i / 1e3;
      out.push({ row: list[i], name, score });
    }
    out.sort((a,b) => a.score - b.score);
    const res = [];
    for(const r of out){ const key = r.name + '|' + (r.row.level || ''); if(seen.has(key)) continue; seen.add(key); res.push(r); if(res.length >= limit) break; }
    return res;
  }
  async function compute(raw){
    const q = norm(raw);
    if(!q) return [];
    try{ if(typeof window.ensureSearchIndexLoaded === 'function') await window.ensureSearchIndexLoaded(); }catch(e){}
    const idx = (window.SZO_DATA_BUNDLES || {}).search_index || {};
    const [maps, icons] = await Promise.all([loadMapIndex(), loadIconIndex()]);
    const out = [];
    for(const r of rank(idx.items || [], x => x.name, q, LIMIT.item)) out.push({ kind: 'item', label: r.name, sub: [typeLabel(r.row.type), 'ID ' + r.row.id].filter(Boolean).join('・'), id: r.row.id, type: r.row.type, icons });
    for(const r of rank(idx.monsters || [], x => x.name, q, LIMIT.monster)) out.push({ kind: 'monster', label: r.name, sub: r.row.level ? 'Lv.' + r.row.level : '', id: r.row.id, icons });
    const npcs = (maps.npcs || []).map(([name, stageId, npcId, shop, stageName]) => ({ name, stageId, npcId, shop, stageName }));
    npcs.sort((a,b) => b.shop - a.shop);
    const npcCount = new Map();
    for(const n of npcs) npcCount.set(n.name, (npcCount.get(n.name) || 0) + 1);
    for(const r of rank(npcs, x => x.name, q, LIMIT.npc, x => x.shop ? 0 : 500000)){
      const more = npcCount.get(r.name) > 1 ? ` 等 ${npcCount.get(r.name)} 處` : '';
      out.push({ kind: 'npc', label: r.name, sub: r.row.stageName + more + (r.row.shop ? '・商店' : ''), id: r.row.npcId, stageId: r.row.stageId, stageName: r.row.stageName, shop: r.row.shop });
    }
    // maps: by name, plus the maps of the NPCs found above (敖姬 → her map)
    const mapSeen = new Set();
    for(const r of rank(maps.stages || [], x => x.stageName, q, LIMIT.map)){ mapSeen.add(r.row.stageId); out.push({ kind: 'map', label: r.name, sub: '', id: r.row.stageId }); }
    for(const n of out.filter(x => x.kind === 'npc')){
      if(mapSeen.has(n.stageId) || mapSeen.size >= LIMIT.map + 2) continue;
      mapSeen.add(n.stageId); out.push({ kind: 'map', label: n.stageName, sub: n.label + ' 所在', id: n.stageId, query: n.label, npcId: n.id });
    }
    try{ if(typeof window.ensureQuestPageLoaded === 'function') await window.ensureQuestPageLoaded(); out.push(...await window.szoQuestRows(raw, LIMIT.quest)); }catch(e){}
    try{
      if(typeof window.ensureSkillPageLoaded === 'function') await window.ensureSkillPageLoaded();
      const sk = await window.loadSkillData();
      const hits = (sk.skills || []).filter(x => norm(x.n).includes(q)).sort((a, b) => (norm(a.n) === q ? 0 : 1) - (norm(b.n) === q ? 0 : 1) || a.n.length - b.n.length);
      const seenSkill = new Set();
      for(const x of hits){ if(seenSkill.has(x.n)) continue; seenSkill.add(x.n); out.push({ kind: 'skill', label: x.n, sub: `${x.k}・${x.t}${x.lv ? '・Lv' + String(x.lv).replace(/（.*$/, '') : ''}`, icon: x.ic }); if(seenSkill.size >= LIMIT.skill) break; }
    }catch(e){}
    // V1043 怪物技能、狀態（十神詛咒 → 哪些封獸會用）
    try{ if(typeof window.ensureEffectsLoaded === 'function') await window.ensureEffectsLoaded(); out.push(...await window.szoEffectRows(raw, LIMIT.effect)); }catch(e){}
    try{ out.push(...await window.szoItemTalkRows(raw, LIMIT.talk)); }catch(e){}
    const ORDER = ['item', 'monster', 'npc', 'map', 'quest', 'skill', 'effect', 'talk'];
    return out.map((r, i) => [r, i]).sort((a, b) => ORDER.indexOf(a[0].kind) - ORDER.indexOf(b[0].kind) || a[1] - b[1]).map(x => x[0]);
  }
  const KIND = { item: '道具', monster: '怪物', map: '地圖', npc: 'NPC', quest: '任務', skill: '技能', effect: '怪物技能・狀態', talk: '兌換・任務對話' };
  function render(raw){
    const el = box(); if(!el) return;
    if(!rows.length){ el.hidden = true; el.innerHTML = ''; return; }
    let last = '';
    el.innerHTML = rows.map((r, i) => {
      const head = r.kind !== last ? `<div class="gsHead">${KIND[r.kind]}</div>` : '';
      last = r.kind;
      return `${head}<div role="option" tabindex="-1" class="gsRow gsRowIco${i === active ? ' active' : ''}" data-gs="${i}">${thumb(r, r.icons)}<span class="gsText"><b>${esc(r.label)}</b><small>${esc(r.sub)}</small></span></div>`;
    }).join('') + `<div role="option" tabindex="-1" class="gsAll${active === rows.length ? ' active' : ''}" data-gs="all">查看「${esc(raw)}」的全部結果</div>`;
    place(el);
    el.hidden = false;
  }
  function place(el){
    const form = document.getElementById('globalSearchForm');
    if(!form) return;
    const r = form.getBoundingClientRect();
    const narrow = window.innerWidth < 600;
    el.style.top = Math.round(r.bottom + 6) + 'px';
    el.style.left = narrow ? '12px' : Math.round(r.left) + 'px';
    el.style.width = narrow ? 'calc(100vw - 24px)' : Math.max(320, Math.round(r.width)) + 'px';
  }
  window.addEventListener('resize', () => { const el = document.getElementById('globalSuggest'); if(el && !el.hidden) place(el); });
  window.addEventListener('scroll', () => { const el = document.getElementById('globalSuggest'); if(el && !el.hidden) place(el); }, { passive: true });
  function hide(){ const el = box(); if(el){ el.hidden = true; } active = -1; }
  async function update(){
    const raw = String(input()?.value || '').trim();
    const my = ++seq;
    if(!raw){ rows = []; hide(); return; }
    const next = await compute(raw);
    if(my !== seq || dismissed) return;
    rows = next; active = -1; render(raw);
  }
  async function openRow(r){
    hide();
    input()?.blur();
    const P = window.SZO_PREVIEW;
    try{
      if(r.kind === 'item'){ if(P) return P.open('item', r.id); if(window.ensureItemPageLoaded) await window.ensureItemPageLoaded(); if(window.showItem) window.showItem(r.id); }
      else if(r.kind === 'monster'){ if(P) return P.open('monster', r.id); if(window.ensureMonsterPageLoaded) await window.ensureMonsterPageLoaded(); if(window.showMonster) window.showMonster(r.id); }
      else if(r.kind === 'map'){ if(window.ensureMapPageLoaded) await window.ensureMapPageLoaded(); if(window.openMapSearchLocation) await window.openMapSearchLocation(r.label, r.query || '', r.npcId); }
      else if(r.kind === 'skill'){ if(window.ensureSkillPageLoaded) await window.ensureSkillPageLoaded(); if(window.openSkillSearch) await window.openSkillSearch(r.label); }
      else if(r.kind === 'quest'){ if(P) return P.open('quest', r.id); }
      else if(r.kind === 'effect'){ if(P) return P.open(r.ek, r.id); }
      else if(r.kind === 'talk'){ if(P) return P.open('npc', r.key); }
      else if(r.kind === 'npc'){
        if(P) return P.open(r.shop ? 'npcshop' : 'npc', r.stageId + ':' + r.id);
        if(window.ensureMapPageLoaded) await window.ensureMapPageLoaded(); if(window.openMapSearchLocation) await window.openMapSearchLocation(r.stageName, r.label, r.id);
      }
    }catch(e){ console.error(e); }
  }
  function submitAll(){ hide(); document.getElementById('globalSearchForm')?.requestSubmit?.(); }
  document.addEventListener('input', ev => {
    if(ev.target?.id !== 'globalSearchInput' || composing) return;
    dismissed = false;
    clearTimeout(timer); timer = setTimeout(update, 180);
  });
  document.addEventListener('compositionstart', ev => { if(ev.target?.id === 'globalSearchInput') composing = true; });
  document.addEventListener('compositionend', ev => { if(ev.target?.id === 'globalSearchInput'){ composing = false; dismissed = false; clearTimeout(timer); timer = setTimeout(update, 120); } });
  document.addEventListener('focusin', ev => { if(ev.target?.id === 'globalSearchInput' && rows.length && ev.target.value.trim() && !dismissed) render(ev.target.value.trim()); });
  // Searching (button or Enter) shows the full results page, so the dropdown closes and stays
  // closed — including a suggestion lookup still in flight — until the user types again.
  function dismiss(){ clearTimeout(timer); seq++; dismissed = true; hide(); input()?.blur(); }
  window.szoDismissSuggest = dismiss;
  document.addEventListener('submit', ev => { if(ev.target?.id === 'globalSearchForm') dismiss(); }, true);
  document.addEventListener('click', ev => { if(ev.target?.closest?.('#globalSearchForm button')) dismiss(); }, true);
  document.addEventListener('keydown', ev => {
    if(ev.target?.id !== 'globalSearchInput' || ev.isComposing) return;
    const el = box(); const open = el && !el.hidden && rows.length;
    if(ev.key === 'Escape'){ hide(); return; }
    if(!open){ if(ev.key === 'Enter') dismiss(); return; }
    if(ev.key === 'ArrowDown' || ev.key === 'ArrowUp'){
      ev.preventDefault();
      const n = rows.length + 1;
      active = ev.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n;
      render(ev.target.value.trim());
      return;
    }
    if(ev.key === 'Enter' && active >= 0 && active < rows.length){
      ev.preventDefault(); ev.stopImmediatePropagation();
      openRow(rows[active]);
      return;
    }
    if(ev.key === 'Enter') dismiss();
  }, true);
  document.addEventListener('click', ev => {
    const hit = ev.target?.closest?.('#globalSuggest [data-gs]');
    if(hit){
      ev.preventDefault(); ev.stopPropagation();
      if(hit.dataset.gs === 'all') submitAll(); else openRow(rows[Number(hit.dataset.gs)]);
      return;
    }
    if(!ev.target?.closest?.('#globalSearchForm,#globalSuggest')) hide();
  }, true);
  document.addEventListener('submit', ev => { if(ev.target?.id === 'globalSearchForm') hide(); }, true);
})();

// 訪客計數圖來自外部網站：等頁面載完、閒置時才載入，5 秒載不到或失敗就把整塊藏起來，避免拖慢網站
(function(){
  function start(){
    const img = document.querySelector('.visitorCounterBadge[data-src]');
    if(!img) return;
    const box = img.closest('.visitorCounter');
    const timer = setTimeout(() => { if(!img.complete || !img.naturalWidth) box.style.display = 'none'; }, 5000);
    img.addEventListener('load', () => { clearTimeout(timer); box.style.display = ''; }, {once:true});
    img.src = img.dataset.src; img.removeAttribute('data-src');
  }
  const later = () => (window.requestIdleCallback ? requestIdleCallback(start, {timeout:3000}) : setTimeout(start, 1500));
  if(document.readyState === 'complete') later(); else window.addEventListener('load', later, {once:true});
})();

// V994：仙俠風線條圖示（取代選單與底部導覽列的表情符號）。stroke 用 currentColor，顏色跟主題走。
(function(){
  // V997：全彩實心插畫圖示（站長要「清楚、全彩」），每個都是一眼看得懂的物件
  const P = {
    home:     '<path d="M12 2.6l1 1.4h-2z" fill="#f2c14e"/><path d="M1.8 10.3C6 9.6 9.4 7.4 12 4c2.6 3.4 6 5.6 10.2 6.3l-1.6 1.5H3.4z" fill="#2f7d6d"/><path d="M1.8 10.3C6 9.6 9.4 7.4 12 4c2.6 3.4 6 5.6 10.2 6.3" fill="none" stroke="#f2c14e" stroke-width="1.1" stroke-linecap="round"/><rect x="5" y="11.8" width="14" height="6.8" fill="#f3e6c8"/><rect x="5.6" y="11.8" width="1.8" height="6.8" fill="#c0392b"/><rect x="16.6" y="11.8" width="1.8" height="6.8" fill="#c0392b"/><rect x="10.3" y="13.6" width="3.4" height="5" rx="1.7" fill="#7a2b1d"/><rect x="3.4" y="18.4" width="17.2" height="2.4" rx=".8" fill="#caa257"/>',
    quest:    '<rect x="5.2" y="4.6" width="13.6" height="14.8" fill="#f3dfae"/><rect x="5.2" y="4.6" width="13.6" height="14.8" fill="none" stroke="#c9a25e" stroke-width=".6"/><path d="M9 8h6M9 10.6h6M9 13.2h4" stroke="#7a4a24" stroke-width="1.2" stroke-linecap="round"/><rect x="13.6" y="14.6" width="2.8" height="2.8" rx=".4" fill="#c0392b"/><rect x="3.2" y="2.9" width="17.6" height="2.8" rx="1.4" fill="#8a4b22"/><rect x="3.2" y="18.3" width="17.6" height="2.8" rx="1.4" fill="#8a4b22"/><circle cx="3.2" cy="4.3" r="1.3" fill="#f2c14e"/><circle cx="20.8" cy="4.3" r="1.3" fill="#f2c14e"/><circle cx="3.2" cy="19.7" r="1.3" fill="#f2c14e"/><circle cx="20.8" cy="19.7" r="1.3" fill="#f2c14e"/>',
    item:     '<path d="M12 4.2V2.6" stroke="#6b3e1d" stroke-width="1.4" stroke-linecap="round"/><path d="M12.4 3.2c1.6-1.4 3.6-1.2 4.4-.1-1.4 1-3 1.1-4.4.1z" fill="#4caf50"/><circle cx="12" cy="7.8" r="3.1" fill="#f0a93a"/><circle cx="12" cy="15.6" r="5.6" fill="#f0a93a"/><ellipse cx="9.8" cy="13.8" rx="1.6" ry="2.4" fill="#ffd27a" opacity=".85"/><circle cx="10.9" cy="6.8" r="1" fill="#ffd27a" opacity=".85"/><rect x="8.8" y="10.2" width="6.4" height="1.9" rx=".9" fill="#c0392b"/><path d="M14.4 12.1l1 3.2M15.2 12.1l1.6 2.6" stroke="#c0392b" stroke-width=".9" stroke-linecap="round"/>',
    monster:  '<path d="M6.6 6.2 4.4 1.8l4.4 2.6zM17.4 6.2l2.2-4.4-4.4 2.6z" fill="#f2c14e"/><path d="M4.6 10c0-4 3.3-6.6 7.4-6.6s7.4 2.6 7.4 6.6v2.4c0 5-3.3 8.8-7.4 8.8s-7.4-3.8-7.4-8.8z" fill="#c62f26"/><path d="M4.6 12.4c0 5 3.3 8.8 7.4 8.8V3.4C7.9 3.4 4.6 6 4.6 10z" fill="#e2483b" opacity=".55"/><path d="M7.2 9.8l3.6 1.4-1 1.8-2.8-.6zM16.8 9.8l-3.6 1.4 1 1.8 2.8-.6z" fill="#ffe066"/><circle cx="9.2" cy="11.5" r=".7" fill="#1a1a1a"/><circle cx="14.8" cy="11.5" r=".7" fill="#1a1a1a"/><path d="M8.4 15.6h7.2c-.6 1.8-1.8 2.6-3.6 2.6s-3-.8-3.6-2.6z" fill="#3a0d0a"/><path d="M9.6 15.6l.8 1.8.8-1.8zM12.8 15.6l.8 1.8.8-1.8z" fill="#fff"/>',
    skill:    '<path d="M3.6 20.8c5.4-.4 11-4.8 15-11" fill="none" stroke="#5ec8ff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/><path d="M20.8 3.2l-.9 4-9.6 9.6-2.9-2.9 9.6-9.6z" fill="#dfe7ef"/><path d="M20.8 3.2l-.9 4-9.6 9.6-1.45-1.45z" fill="#9fb0c2"/><path d="M5.8 12.6l5.6 5.6-1.2 1.2-5.6-5.6z" fill="#f2c14e"/><path d="M8.4 16.6 5 20" stroke="#8b1e1e" stroke-width="2" stroke-linecap="round"/><circle cx="4.4" cy="20.6" r="1.3" fill="#f2c14e"/>',
    exchange: '<circle cx="12" cy="12" r="9.6" fill="#f2c14e"/><circle cx="12" cy="12" r="8.4" fill="#f7f1e3"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8 4.2 4.2 0 0 1 0-8.4 4.2 4.2 0 0 0 0-8.4z" fill="#1f1f22"/><circle cx="12" cy="7.8" r="1.3" fill="#f7f1e3"/><circle cx="12" cy="16.2" r="1.3" fill="#1f1f22"/>',
    mapMenu:  '<path d="M8.4 2.6h7.2l5.8 5.8v7.2l-5.8 5.8H8.4l-5.8-5.8V8.4z" fill="#b07a32"/><path d="M8.9 3.8h6.2l5.1 5.1v6.2l-5.1 5.1H8.9l-5.1-5.1V8.9z" fill="#d9a54a"/><circle cx="12" cy="12" r="5.2" fill="#2b2016"/><path d="M12 7l1.5 5H10.5z" fill="#e74c3c"/><path d="M12 17l-1.5-5h3z" fill="#f3efe6"/><circle cx="12" cy="12" r="1" fill="#f2c14e"/><path d="M12 3.6v1.4M12 19v1.4M3.6 12H5M19 12h1.4" stroke="#6b4518" stroke-width="1.1" stroke-linecap="round"/>',
    updates:  '<path d="M6.4 2.4h11.2v19.2L12 19l-5.6 2.6z" fill="#f4d35e"/><path d="M6.4 2.4h11.2v19.2L12 19l-5.6 2.6z" fill="none" stroke="#c9952a" stroke-width=".6"/><circle cx="12" cy="6.4" r="2" fill="none" stroke="#c0392b" stroke-width="1.3"/><path d="M9 10.4h6M12 10.4v6.4M9.4 13.4l5.2 2.4M9.6 16.8h4.8" stroke="#c0392b" stroke-width="1.3" stroke-linecap="round"/>',
    jiang:    '<path d="M9.4 21.6c-.2-1.6.8-2.4 1.2-3.6.9 1 1.2 1.8 1.4 2.6.4-.9.9-1.4 1.6-1.9.2 1.1.6 2 .2 2.9z" fill="#ff7a1a"/><path d="M10 8.2c-1.2-1.3 0-2.5.9-3.6M13.8 8.2c1.2-1.4.1-2.7-.8-3.8" fill="none" stroke="#c9c1b1" stroke-width="1.1" stroke-linecap="round"/><rect x="3.2" y="9.4" width="17.6" height="2.4" rx="1.2" fill="#8a5a24"/><path d="M4.6 11.6h14.8c0 4-3.2 6.8-7.4 6.8s-7.4-2.8-7.4-6.8z" fill="#c08a3e"/><path d="M4.6 11.6h7.4v6.8c-4.2 0-7.4-2.8-7.4-6.8z" fill="#d9a54a"/><path d="M7.4 17.6 6.4 20.6M16.6 17.6l1 3" stroke="#8a5a24" stroke-width="1.6" stroke-linecap="round"/><path d="M3.6 9.4 2.4 7.2M20.4 9.4l1.2-2.2" stroke="#8a5a24" stroke-width="1.4" stroke-linecap="round"/>',
    autodata: '<circle cx="12" cy="12" r="9.6" fill="#3b2a6b"/><circle cx="12" cy="12" r="9.6" fill="none" stroke="#a78bfa" stroke-width="1.2"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#67e8f9" stroke-width=".9" stroke-dasharray="1.6 1.2"/><path d="M12 5.4l5.7 9.9H6.3zM12 18.6l-5.7-9.9h11.4z" fill="none" stroke="#c4b5fd" stroke-width="1"/><circle cx="12" cy="12" r="1.6" fill="#67e8f9"/>',
    trade:    '<circle cx="12" cy="12" r="9.6" fill="#b8862e"/><circle cx="12" cy="12" r="8.4" fill="#e0ab45"/><circle cx="12" cy="12" r="6.4" fill="none" stroke="#b8862e" stroke-width=".9"/><rect x="9.4" y="9.4" width="5.2" height="5.2" fill="#2b2016"/><rect x="11.1" y="4.6" width="1.8" height="2.6" rx=".4" fill="#8a5a1a"/><rect x="11.1" y="16.8" width="1.8" height="2.6" rx=".4" fill="#8a5a1a"/><rect x="4.6" y="11.1" width="2.6" height="1.8" rx=".4" fill="#8a5a1a"/><rect x="16.8" y="11.1" width="2.6" height="1.8" rx=".4" fill="#8a5a1a"/>',
    downloads:'<rect x="4" y="2.8" width="3.4" height="14" rx=".8" fill="#c9a86a"/><rect x="7.6" y="2.8" width="3.4" height="14" rx=".8" fill="#d8b97a"/><rect x="11.2" y="2.8" width="3.4" height="14" rx=".8" fill="#c9a86a"/><rect x="14.8" y="2.8" width="3.4" height="14" rx=".8" fill="#d8b97a"/><path d="M3.4 6h15.4M3.4 13.4h15.4" stroke="#c0392b" stroke-width="1.2"/><circle cx="18.6" cy="18.4" r="4" fill="#2f7d6d"/><path d="M18.6 16.2v4M16.9 18.9l1.7 1.6 1.7-1.6" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>',
    events:   '<rect x="3.2" y="4.6" width="17.6" height="16" rx="2.2" fill="#f7f1e3"/><rect x="3.2" y="4.6" width="17.6" height="16" rx="2.2" fill="none" stroke="#c9a25e" stroke-width=".7"/><path d="M3.2 6.8a2.2 2.2 0 0 1 2.2-2.2h13.2a2.2 2.2 0 0 1 2.2 2.2v2.6H3.2z" fill="#c0392b"/><rect x="7" y="2.6" width="1.8" height="4" rx=".9" fill="#7a4a24"/><rect x="15.2" y="2.6" width="1.8" height="4" rx=".9" fill="#7a4a24"/><path d="M6.4 12.2h2.4M10.8 12.2h2.4M15.2 12.2h2.4M6.4 15.4h2.4M10.8 15.4h2.4M6.4 18.4h2.4" stroke="#b9ab95" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.4" cy="16.9" r="2.6" fill="#f2c14e"/><path d="M15.2 16.9l.9.9 1.6-1.7" fill="none" stroke="#7a4a24" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>',
    more:     '<rect x="3.4" y="5" width="17.2" height="3" rx="1.5" fill="#d9b36a"/><rect x="3.4" y="10.5" width="17.2" height="3" rx="1.5" fill="#c9a25a"/><rect x="3.4" y="16" width="11" height="3" rx="1.5" fill="#b8925a"/>'
  };

  P.map = P.mapMenu;
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true" class="xxIco xxColor">${P[k]}</svg>`;
  window.SZO_NAV_ICON = k => (P[k] ? svg(k) : '');
  function apply(root){
    (root || document).querySelectorAll('#navGroup .navBtn.major .navIco').forEach(i => {
      const k = i.closest('[data-view]')?.dataset.view; if(P[k] && !i.querySelector('svg')) i.innerHTML = svg(k);
    });
    (root || document).querySelectorAll('#bottomNav button').forEach(b => {
      const k = b.dataset.view || (b.hasAttribute('data-bottom-menu') ? 'more' : ''); const i = b.querySelector('i');
      if(i && P[k] && !i.querySelector('svg')) i.innerHTML = svg(k);
    });
  }
  window.SZO_APPLY_NAV_ICONS = apply;
  apply();
})();
