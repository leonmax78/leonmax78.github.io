// V220: AUTH_REQUIRED / RAW_BASE / FILES moved to js/core/app-settings.js.
// V234: ??/靽桃毀鞈????賣芋蝯?箇洵銝甈∩蝙?冽????伐??踹?擐?擐活??憭芣??
// V220: ITEM_TYPE_MAP moved to js/data/type-maps.js.
// V220: SUBTYPE_MAP moved to js/data/type-maps.js.
// V220: RACE_MAP moved to js/data/type-maps.js.
// V234: DATA / TRAINING_DATA ?寧暺脤?蟡極?瑟????乓?


let monsters=[],items=[],magics=[],statuses=[],monsterLocations={};
let compoundIniRecipes=[];
let compoundConfigData=null;
let changeBodyIniSouls=[];
let itemIndex={},magicIndex={},statusIndex={},dropReverse={};

  
  SZO_SYNC_DATA(); // V210d after index build
// V210c嚗??折鞈?? window嚗?憭璅∠? reverse.js / item.js ?舐帘摰???  window.SZO_DATA = window.SZO_DATA || {};
  window.SZO_DATA.items = items;
  window.SZO_DATA.itemIndex = itemIndex;
  window.SZO_DATA.dropReverse = dropReverse;
  window.items = items;
  window.itemIndex = itemIndex;
  window.dropReverse = dropReverse;
let currentView='home';
let mainDataLoadPromise=null;
let mainDataReady=false;
let itemDataLoadPromise=null;
let itemDataReady=false;
let monsterDataLoadPromise=null;
let monsterDataReady=false;
let optionalMainDataLoadPromise=null;
let compoundDataLoadPromise=null;
let compoundDataReady=false;
let soulIniLoadPromise=null;
let soulIniReady=false;
let jiangshenToolLoadPromise=null;
let jiangshenToolReady=false;
let jiangshenSetDelegating=false;
const lazyScriptLoads={};
const dataBundleLoads={};
const lazyScriptGroupLoads={};

function loadScriptOnce(src){
 if(!src)return Promise.resolve();
 if(lazyScriptLoads[src])return lazyScriptLoads[src];
 const existing=[...document.scripts].find(s=>{
  const raw=s.getAttribute('src')||'';
  if(raw===src)return true;
  try{return new URL(s.src,location.href).pathname.endsWith('/'+src.replace(/^\.?\//,''));}
  catch(e){return raw.split('?')[0].endsWith(src.replace(/^\.?\//,''));}
 });
 if(existing && existing.dataset.loaded==='1')return Promise.resolve(src);
 lazyScriptLoads[src]=new Promise((resolve,reject)=>{
  const s=document.createElement('script');
  const version=document.body?.dataset?.version||'dev';
  const join=src.includes('?')?'&':'?';
  s.src=typeof window.szoVersioned==='function'?window.szoVersioned(src):/^https?:\/\//i.test(src)?src:`${src}${join}v=${encodeURIComponent(version)}`;
  s.async=false;
  s.onload=()=>{s.dataset.loaded='1';resolve(src);};
  s.onerror=()=>reject(new Error("Failed to load script: "+src));
  document.body.appendChild(s);
 });
 return lazyScriptLoads[src];
}

async function loadScriptGroupOnce(groupName){
 const groups=window.SZO_SCRIPT_GROUPS||{};
 const list=groups[groupName]||[];
 if(!list.length)return true;
 if(lazyScriptGroupLoads[groupName])return lazyScriptGroupLoads[groupName];
 // V662: insert the whole group at once so files download in parallel; async=false keeps execution order.
 lazyScriptGroupLoads[groupName]=Promise.all(list.map(src=>loadScriptOnce(src))).then(()=>true);
 return lazyScriptGroupLoads[groupName];
}
window.loadScriptGroupOnce = loadScriptGroupOnce;

async function ensurePageScriptsLoaded(){
 if(typeof window.renderMonsterPage==='function'&&typeof window.renderItemPage==='function'&&typeof window.renderShopPage==='function'&&typeof window.renderCollectBookPage==='function')return true;
 return await loadScriptGroupOnce('pages');
}
window.ensurePageScriptsLoaded = ensurePageScriptsLoaded;

async function ensureMonsterPageLoaded(){
 if(typeof window.renderMonsterPage==='function')return true;
 return await loadScriptGroupOnce('page_monster');
}
window.ensureMonsterPageLoaded = ensureMonsterPageLoaded;

async function ensureItemPageLoaded(){
 if(typeof window.renderItemPage==='function'&&typeof window.searchReverseItems==='function')return true;
 return await loadScriptGroupOnce('page_item');
}
window.ensureItemPageLoaded = ensureItemPageLoaded;

async function ensureCompoundPageLoaded(){
 if(typeof window.renderEquipmentCompoundPage==='function')return true;
 return await loadScriptGroupOnce('page_compound');
}
window.ensureCompoundPageLoaded = ensureCompoundPageLoaded;

async function ensureCollectPageLoaded(){
 if(typeof window.renderCollectBookPage==='function')return true;
 return await loadScriptGroupOnce('page_collect');
}
window.ensureCollectPageLoaded = ensureCollectPageLoaded;

async function ensureShopPageLoaded(){
 if(typeof window.renderShopPage==='function')return true;
 return await loadScriptGroupOnce('page_shop');
}
window.ensureShopPageLoaded = ensureShopPageLoaded;

async function ensureMallPageLoaded(){
 if(typeof window.renderMallPage==='function')return true;
 return await loadScriptGroupOnce('page_mall');
}
window.ensureMallPageLoaded = ensureMallPageLoaded;
async function ensureWorldMapPageLoaded(){
 if(typeof window.renderWorldMapPage==='function')return true;
 return await loadScriptGroupOnce('page_worldmap');
}
window.ensureWorldMapPageLoaded = ensureWorldMapPageLoaded;

// V934 一頁式圖卡（js/features/share-card.js，第一次按才載入）
// 圖卡視窗要放進「按下按鈕的那個」<dialog>，記下最後點擊的元素
document.addEventListener('pointerdown',e=>{window.SZO_LAST_TAP=e.target;},true);
async function openShareCard(kind,id){
 if(!window.SZO_SHARE_CARD)await loadScriptGroupOnce('share_card');
 window.SZO_SHARE_CARD?.open(kind,id);
}
window.openShareCard = openShareCard;
// 降神、寶石等畫面直接截成圖卡
async function openShareCapture(selector,title,kicker){
 if(!window.SZO_SHARE_CARD)await loadScriptGroupOnce('share_card');
 window.SZO_SHARE_CARD?.capture(selector,title,kicker);
}
window.openShareCapture = openShareCapture;

async function ensureMapPageLoaded(){
 if(typeof window.renderStageMapPage==='function')return true;
 return await loadScriptGroupOnce('page_map');
}
window.ensureMapPageLoaded = ensureMapPageLoaded;

async function ensureQuestPageLoaded(){
 if(typeof window.renderQuestPage==='function')return true;
 return await loadScriptGroupOnce('page_quest');
}
window.ensureQuestPageLoaded = ensureQuestPageLoaded;

async function ensureSkillPageLoaded(){
 if(typeof window.renderSkillPage==='function')return true;
 return await loadScriptGroupOnce('page_skill');
}
window.ensureSkillPageLoaded = ensureSkillPageLoaded;

async function ensureExchangePageLoaded(){
 if(typeof window.renderExchangePage==='function')return true;
 return await loadScriptGroupOnce('page_exchange');
}
window.ensureExchangePageLoaded = ensureExchangePageLoaded;
async function ensureEffectsLoaded(){
 if(typeof window.renderEffectPreviewHTML==='function')return true;
 return await loadScriptGroupOnce('features_effects');
}
window.ensureEffectsLoaded = ensureEffectsLoaded;
async function ensureEventsPageLoaded(){
 if(typeof window.renderEventsPage==='function')return true;
 return await loadScriptGroupOnce('page_events');
}
async function ensureUpdatesPageLoaded(){
 if(typeof window.renderUpdatesPage==='function')return true;
 return await loadScriptGroupOnce('page_updates');
}
window.ensureUpdatesPageLoaded = ensureUpdatesPageLoaded;

async function ensureQaPageLoaded(){
 if(typeof window.renderQaPage==='function')return true;
 return await loadScriptGroupOnce('page_qa');
}
window.ensureQaPageLoaded = ensureQaPageLoaded;

async function ensureDownloadsPageLoaded(){
 if(typeof window.renderDownloadsPage==='function')return true;
 return await loadScriptGroupOnce('page_downloads');
}
window.ensureDownloadsPageLoaded = ensureDownloadsPageLoaded;

async function ensureTradePageLoaded(){
 if(typeof window.renderTradePage==='function')return true;
 return await loadScriptGroupOnce('page_trade');
}
window.ensureTradePageLoaded = ensureTradePageLoaded;

function prefetchResourceOnce(href,asType){
 if(!href||document.querySelector(`link[data-szo-prefetch="${href}"]`))return;
 const link=document.createElement('link');
 link.rel='prefetch';
 link.href=href;
 if(asType)link.as=asType;
 link.dataset.szoPrefetch=href;
 document.head.appendChild(link);
}

function scheduleIdleTask(fn,delay=1200){
 const run=()=>{try{fn();}catch(e){console.warn('idle task failed',e);}};
 if('requestIdleCallback' in window)window.requestIdleCallback(run,{timeout:delay+2500});
 else setTimeout(run,delay);
}

// V210d: keep shared data references synced for extracted modules.
function SZO_SYNC_DATA(){
  try{
    window.SZO_DATA = window.SZO_DATA || {};
    window.SZO_DATA.items = Array.isArray(items) ? items : [];
    window.SZO_DATA.itemIndex = itemIndex || {};
    window.SZO_DATA.dropReverse = dropReverse || {};
    window.SZO_DATA.monsters = Array.isArray(monsters) ? monsters : [];
    window.SZO_DATA.magicIndex = magicIndex || {};
    window.SZO_DATA.statusIndex = statusIndex || {};
    window.items = window.SZO_DATA.items;
    window.monsters = window.SZO_DATA.monsters;
    window.itemIndex = window.SZO_DATA.itemIndex;
    window.dropReverse = window.SZO_DATA.dropReverse;
    return window.SZO_DATA;
  }catch(e){
    console.warn('SZO_SYNC_DATA failed', e);
    window.SZO_DATA = window.SZO_DATA || {};
    return window.SZO_DATA;
  }
}
window.SZO_SYNC_DATA = SZO_SYNC_DATA;


// V220: byId moved to js/utils/common-utils.js.
// V220: esc moved to js/utils/common-utils.js.
// V220: nameOf moved to js/utils/common-utils.js.
// V220: intOf moved to js/utils/common-utils.js.
// V220: fmt moved to js/utils/common-utils.js.
// V220: normHex moved to js/utils/common-utils.js.
// V220: raceName moved to js/utils/common-utils.js.
// V220: subtypeName moved to js/utils/common-utils.js.
// [V210] itemTypeName moved active to js/item.js

// V220: statusName moved to js/utils/common-utils.js.
// V220: magicName moved to js/utils/common-utils.js.
// [V210] itemKind moved active to js/item.js


// v88g嚗??? index.html ??頛荔??寞??賢??芾? ITEM.INI ??ExtraStatus??// 銝??? StatusID / Effect / EFFECT_GIVE ??蝟餌絞甈?嚗?＊蝷箸? StatusID:EFFECT_GIVE??// [V210] itemStatus moved active to js/item.js


// v88g嚗??瑁???? index.html ??雿?摨?銝剜??迂嚗?????? 0 甈?????// V220: ITEM_DETAIL_ORDER moved to js/data/type-maps.js.
// V220: ITEM_DETAIL_RENAME moved to js/data/type-maps.js.

// [V210] itemDetailRows moved active to js/item.js


// [V210] itemAbilityFields moved active to js/item.js


// V220: openDrawer moved to js/utils/common-utils.js.
// V220: closeDrawer moved to js/utils/common-utils.js.
// V220: setTopStatus moved to js/utils/common-utils.js.

// V767: entry pages as a card grid
// V984：search＝{placeholder, actions:[[按鈕文字, q=>{…}], …]}：選單頁最上面直接放搜尋框，打字按 Enter 用第一個動作
function renderChoiceMenu(title, rows, search){
 const safeEsc=typeof esc==='function'?esc:(s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
 byId('reader').innerHTML=`<section class="card choiceMenuPage${search?' withSearch':''}">
  <h1>${safeEsc(title)}</h1>
  ${search?`<form class="choiceSearch" data-choice-search><input type="search" enterkeyhint="search" placeholder="${safeEsc(search.placeholder)}" aria-label="${safeEsc(search.placeholder)}"><div class="choiceSearchBtns">${search.actions.map(([t],i)=>`<button type="button" data-choice-act="${i}"${i?' class="ghost"':''}>${safeEsc(t)}</button>`).join('')}</div></form>`:''}
  <div class="choiceMenuList">
   ${rows.map(row=>`<button type="button" class="choiceMenuItem" ${row.attr}>
    <span class="choiceText"><strong>${safeEsc(row.title)}</strong>
    ${row.desc?`<small>${safeEsc(row.desc)}</small>`:''}</span>
    <span class="choiceArrow" aria-hidden="true">›</span>
   </button>`).join('')}
  </div>
 </section>`;
 const form=search&&byId('reader').querySelector('[data-choice-search]');
 if(form){
  // 網站有全域按鍵處理，表單的 submit 不一定會觸發，直接接 Enter 和按鈕
  const input=form.querySelector('input');
  const run=i=>search.actions[i][1](input.value.trim());  // 空白也能按：直接開那個頁面
  form.addEventListener('submit',ev=>{ev.preventDefault();run(0);});
  input.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();run(0);}});
  form.querySelectorAll('[data-choice-act]').forEach(b=>b.addEventListener('click',()=>run(Number(b.dataset.choiceAct))));
 }
}

function renderJiangHome(){
 document.body.classList.remove('isHomeView');
 renderChoiceMenu('角色養成試算',[
  {title:'降神模擬',desc:'配主降神與四隻副降神看連結加成；含組合推薦、主降神比較、20星能力總表、星等／靈氣與五組存檔比較',attr:'data-jiang="support"'},
  {title:'等級/經驗丹試算',desc:'經驗與丹藥需求試算',attr:'data-jiang="expPill"'},
  {title:'修練進度',desc:'四聖、天照、靈丹、煉金、真元、聖鑽材料計算',attr:'data-jiang="training"'},
  {title:'武魂能力試算',desc:'武魂能力與成長試算',attr:'data-view="soul"'},
  {title:'寶石試算、加工配方',desc:'鑲嵌能力、推薦方案、三星合成材料與加工配方',attr:'data-view="gems"'},
  {title:'角色機體模擬',desc:'職業、降神、修練、裝備、寶石一起算，仿遊戲物品欄，可存方案比較',attr:'data-view="machine"'}
 ]);
}

function pageLoadingText(label){
 const name=String(label||'頁面').trim()||'頁面';
 return {
  title:name+'讀取中',
  body:'正在載入 '+name+' 所需資料，請稍候。'
 };
}
function showPageLoading(label,detail){
 const reader=byId('reader');
 if(!reader)return;
 const text=pageLoadingText(label);
 if(reader.querySelector('.pageLoadingCard')?.dataset.loadingLabel===text.title)return;
 const safeEsc=typeof esc==='function'?esc:(s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
 reader.innerHTML=`<section class="card pageLoadingCard" aria-live="polite" data-loading-label="${safeEsc(text.title)}"><div class="pageLoadingSpinner" aria-hidden="true"></div><div><h1>${safeEsc(text.title)}</h1><div class="muted">${safeEsc(detail||text.body)}</div></div></section><div class="pageSkeleton" aria-hidden="true"><i class="skBar w40"></i><i class="skBar w70"></i><div class="skGrid">${'<i class="skCard"></i>'.repeat(6)}</div></div>`;
}
window.showPageLoading=showPageLoading;

function viewLoadingLabel(view){
 const labels={
  monster:'怪物、封獸查詢',
  collect:'武冠收錄資料',
  shop:'商店販賣資訊',
  mall:'神州商城',
  worldmap:'全地圖導覽',
  map:'地圖查詢',
  qa:'全站搜尋',
  downloads:'工具下載區',
  trade:'玩家交易區',
  soul:'武魂能力試算',
  machine:'角色機體模擬',
  reverse:'掉落反查'
 };
 return labels[view]||'頁面';
}
function itemSubLoadingLabel(kind){
 const labels={
  item:'道具查詢',
  reverse:'掉落反查',
  compound:'常用配方合成模擬'
 };
 return labels[kind]||'道具功能';
}
function jiangLoadingLabel(kind){
 const labels={
  support:'降神模擬',
  recommend:'降神組合推薦方案',
  supportCompare:'降神模擬',
  compare:'主降神比較',
  stars:'降神20星能力總表',
  starAura:'星等/靈氣試算',
  expPill:'等級/經驗丹試算',
  training:'修練進度'
 };
 return labels[kind]||'角色養成試算';
}

function pageLoadingText(label){
 const name=String(label||'頁面').trim()||'頁面';
 return {
  title:name+'讀取中',
  body:'正在載入 '+name+' 所需資料，請稍候。'
 };
}
function showPageLoading(label,detail){
 const reader=byId('reader');
 if(!reader)return;
 const text=pageLoadingText(label);
 if(reader.querySelector('.pageLoadingCard')?.dataset.loadingLabel===text.title)return;
 const safeEsc=typeof esc==='function'?esc:(s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
 reader.innerHTML=`<section class="card pageLoadingCard" aria-live="polite" data-loading-label="${safeEsc(text.title)}"><div class="pageLoadingSpinner" aria-hidden="true"></div><div><h1>${safeEsc(text.title)}</h1><div class="muted">${safeEsc(detail||text.body)}</div></div></section><div class="pageSkeleton" aria-hidden="true"><i class="skBar w40"></i><i class="skBar w70"></i><div class="skGrid">${'<i class="skCard"></i>'.repeat(6)}</div></div>`;
}
window.showPageLoading=showPageLoading;

function viewLoadingLabel(view){
 const labels={
  monster:'怪物、封獸查詢',
  collect:'武冠收錄資料',
  shop:'商店販賣資訊',
  mall:'神州商城',
  worldmap:'全地圖導覽',
  downloads:'工具下載區',
  trade:'玩家交易區',
  soul:'武魂能力試算',
  machine:'角色機體模擬',
  reverse:'掉落反查'
 };
 return labels[view]||'頁面';
}
function itemSubLoadingLabel(kind){
 const labels={
  item:'道具查詢',
  reverse:'掉落反查',
  compound:'常用配方合成模擬'
 };
 return labels[kind]||'道具功能';
}
function jiangLoadingLabel(kind){
 const labels={
  support:'降神模擬',
  recommend:'降神組合推薦方案',
  supportCompare:'降神模擬',
  compare:'主降神比較',
  stars:'降神20星能力總表',
  starAura:'星等/靈氣試算',
  expPill:'等級/經驗丹試算',
  training:'修練進度'
 };
 return labels[kind]||'角色養成試算';
}

function adoptPreloadedMonsterBundle(){
 const bundle=window.SZO_DATA_BUNDLES&&window.SZO_DATA_BUNDLES.monsters;
 if(Array.isArray(bundle)&&bundle.length&&!monsters.length){
  monsters=bundle;
  monsterDataReady=true;
  try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
  return true;
 }
 return Array.isArray(monsters)&&monsters.length>0;
}

function openJiangMenuOnly(){
 currentView='jiang';
 document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='jiang'));
 document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
 byId('jiangForm')?.classList.add('active');
 renderJiangHome();
}
// V803: 降神區所有功能共用一排分頁（降神 6 項＋寶石、武魂、角色機體）
const SZO_JS_SECTIONS=[['support','降神模擬',['support','recommend','compare','stars','starAura','supportCompare']],['expPill','等級／經驗丹',['expPill']],['training','修練進度',['training']],['soul','武魂試算',['soul'],1],['gems','寶石試算',['gems'],1],['machine','角色機體模擬',['machine'],1]];
window.SZO_JIANG_NAV=kind=>`<nav class="jsNav" aria-label="降神、寶石、武魂試算">${SZO_JS_SECTIONS.map(([k,l,g,isView])=>`<button type="button" class="${g.includes(kind)?'active':''}" ${isView?`data-view="${k}"`:`data-js-nav="${k}"`}>${l}</button>`).join('')}</nav>`;
function szoAddSectionNav(kind){
 const sec=document.querySelector('#reader > section, #reader section.card, #reader .machineWrap');
 if(!sec||sec.querySelector('.jsNav'))return;
 const box=document.createElement('div');box.innerHTML=window.SZO_JIANG_NAV(kind);const nav=box.firstChild;
 const h1=sec.querySelector('h1');if(h1&&h1.parentNode===sec)h1.after(nav);else sec.prepend(nav);
 const act=nav.querySelector('.active');if(act)nav.scrollLeft=Math.max(0,act.offsetLeft-16);
 szoAddSubTabs(kind,nav);
}
function szoAddSubTabs(kind,nav){
 const html=window.SZO_JIANG_SUBTABS?window.SZO_JIANG_SUBTABS(kind):'';
 if(!html||!nav||(nav.nextElementSibling&&nav.nextElementSibling.classList.contains('jsSubTabs')))return;
 const b=document.createElement('div');b.innerHTML=html;nav.after(b.firstChild);
}
window.szoAddSubTabs=szoAddSubTabs;
window.szoAddSectionNav=szoAddSectionNav;
// V813: 降神模擬底下的子分頁（星等／靈氣併入；存檔比較移到降神模擬頁最下方）
const SZO_JS_SUBS=[['support','降神模擬'],['recommend','組合推薦方案'],['compare','主降神比較'],['stars','20星能力總表'],['starAura','星等／靈氣']];
window.SZO_JIANG_SUBTABS=active=>SZO_JS_SUBS.some(x=>x[0]===active)?`<div class="jsTabs jsSubTabs">${SZO_JS_SUBS.map(([k,l])=>`<button type="button" ${k===active?'aria-selected="true"':`data-js-nav="${k}"`}>${l}</button>`).join('')}</div>`:'';
// V806: 分頁一出現就能點（不必等降神功能檔載入）
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-js-nav]');if(!b)return;e.preventDefault();(window.setJiang||setJiang)(b.dataset.jsNav);
 // 子分頁排成一列：切換後把目前這頁捲到看得見的位置
 [80,400,1200].forEach(t=>setTimeout(()=>{const s=document.querySelector('#reader .jsSubTabs'),a=s&&s.querySelector('[aria-selected=true]');if(a)s.scrollLeft=Math.max(0,a.offsetLeft-s.offsetLeft-16);},t));});
async function setView(view){
 document.querySelectorAll('body > .jsPickModal, body > .jsSticky').forEach(x=>x.remove());
 if(view!=='home') document.body.classList.remove('isHomeView');
 currentView=view;
 if(typeof window.SZO_SET_GLOBAL_TOP_VISIBLE === 'function') window.SZO_SET_GLOBAL_TOP_VISIBLE(view !== 'home');
 document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
 document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
 keepNavGroupOpen(view);
 if(view==='home'){renderHome(); closeDrawer();}
 else if(view==='mapMenu'){openMapMenuOnly(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='trade'){showPageLoading('玩家交易區'); await ensureTradePageLoaded(); if(typeof renderTradePage==='function')renderTradePage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='jiang'){openJiangMenuOnly(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='monster'){
  byId('monsterForm')?.classList.add('active');
  renderChoiceMenu('怪物、封獸查詢',[
   {title:'查詢怪物',desc:'怪物能力、掉落與出沒地圖',attr:'data-view="monsterQuery"'},
   {title:'查詢封獸',desc:'封獸能力與取得方式',attr:'data-view="beastQuery"'}
  ],{placeholder:'怪物名稱、ID 或地圖，例如：大山犬',actions:[
   ['查怪物',async q=>{if(q)window.v88MonsterQ=q;await setView('monsterQuery');if(!q)return;const el=byId('monsterQMain');if(el)el.value=q;if(typeof searchMonstersMain==='function')searchMonstersMain();}],
   ['查封獸',async q=>{if(q)window.v88MonsterQ=q;await setView('beastQuery');if(!q)return;const el=byId('monsterQMain');if(el)el.value=q;if(typeof searchMonstersMain==='function')searchMonstersMain();}]
  ]});closeDrawer();
 }
 else if(view==='monsterQuery'||view==='beastQuery'){
  byId('monsterForm')?.classList.add('active');showPageLoading(view==='beastQuery'?'查詢封獸':'查詢怪物');
  await ensureMonsterPageLoaded();window.v88MonsterMode=view==='beastQuery'?'beast':'monster';renderMonsterPage();closeDrawer();
 }
 else if(view==='autodata'){
  showPageLoading('離線內掛物品編輯');await loadScriptGroupOnce('page_autodata');await renderAutoDataPage();closeDrawer();
 }
 else if(view==='item'){openItemMenuOnly(); renderItemChoiceMenu(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='collect'){showPageLoading(viewLoadingLabel(view)); await ensureCollectPageLoaded(); if(typeof renderCollectBookPage==='function')renderCollectBookPage('menu'); keepNavGroupOpen('collect');}
 else if(view==='worldmap'){showPageLoading('全地圖導覽'); await ensureWorldMapPageLoaded(); if(typeof renderWorldMapPage==='function')await renderWorldMapPage(); keepNavGroupOpen('worldmap'); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='mall'){showPageLoading('神州商城'); await ensureMallPageLoaded(); if(typeof renderMallPage==='function')renderMallPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='shop'){showPageLoading(viewLoadingLabel(view)); await ensureShopPageLoaded(); if(typeof renderShopPage==='function')renderShopPage();}
 else if(view==='map'){showPageLoading(viewLoadingLabel(view),'地圖載入中，請稍候。'); await ensureMapPageLoaded(); if(typeof renderStageMapPage==='function')renderStageMapPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='quest'){showPageLoading('任務查詢'); await ensureQuestPageLoaded(); await renderQuestPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='skill'){showPageLoading('技能查詢'); await ensureSkillPageLoaded(); await renderSkillPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='updates'){showPageLoading('每週更新歷程'); await ensureUpdatesPageLoaded(); await renderUpdatesPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='exchange'){showPageLoading('兌換、拆解、升階查詢'); await ensureExchangePageLoaded(); await renderExchangePage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='events'){showPageLoading('活動與加倍'); await ensureEventsPageLoaded(); await renderEventsPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='qa'){showPageLoading(viewLoadingLabel(view)); await ensureQaPageLoaded(); if(typeof renderQaPage==='function')renderQaPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='downloads'){showPageLoading(viewLoadingLabel(view)); await ensureDownloadsPageLoaded(); if(typeof renderDownloadsPage==='function')renderDownloadsPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='gems'){showPageLoading('寶石試算'); await loadScriptGroupOnce('page_gems'); await szoLoadItemLite(); renderGemPage(); szoAddSectionNav('gems'); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 else if(view==='soul'){
  currentView='soul';
  document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='soul'));
  document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
  keepNavGroupOpen('soul');
  showPageLoading(viewLoadingLabel(view));
  await ensureSoulDataLoaded();
  if(typeof window.renderSoulCalcPage==='function') window.renderSoulCalcPage();
  szoAddSectionNav('soul');
  closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});
 }
 else if(view==='machine'){
  // V800: 角色機體模擬 — 獨立頁（sim/machine.html，tools/machine-sim 產生）以 iframe 開啟，資料只在這裡才載入
  currentView='machine';
  document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='machine'));
  document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
  keepNavGroupOpen('machine');
  const v=encodeURIComponent(document.body?.dataset?.machineVersion||document.body?.dataset?.version||'');  // V833: 用模擬器頁面本身的雜湊，改版就換網址
  byId('reader').innerHTML=`<div class="machineWrap"><iframe class="machineFrame" src="sim/machine.html?v=${v}" title="角色機體模擬"></iframe><p class="machineNote">設定存在這台電腦的瀏覽器，和離線版不共用。<a href="sim/machine.html?v=${v}" target="_blank" rel="noopener">在新分頁開啟</a></p></div>`;
  szoAddSectionNav('machine');
  closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});
 }
 else if(view==='reverse'){await ensureItemPageLoaded(); await renderItemPage('reverse'); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
}
window.setView = setView;
const CORE_SET_JIANG = setJiang;
let jiangDelegatedKind=null;
function setJiang(kind){
 document.querySelectorAll('body > .jsPickModal').forEach(x=>x.remove());
 openJiangMenuOnly();
 const loadingLabel=jiangLoadingLabel(kind);
 window.SZO_PENDING_JIANG_LABEL=loadingLabel;
 showPageLoading(loadingLabel);
 (async()=>{
  if(!(await ensureJiangshenToolLoaded()))return;
  if(kind==='recommend' && typeof window.renderJiangRecommendPage==='function'){
   window.renderJiangRecommendPage();
   return;
  }
  // setJiang here is the global binding, which the 降神 modules replace; compare with the
  // original so the first visit also goes through the newest page code (V766).
  // A kind no module handles falls back here once; the marker stops it bouncing back.
  if(jiangDelegatedKind===kind){jiangDelegatedKind=null;fillJiangFields(kind);return;}
  if(window.setJiang && window.setJiang !== CORE_SET_JIANG){
   jiangDelegatedKind=kind;
   setTimeout(()=>{if(jiangDelegatedKind===kind)jiangDelegatedKind=null;},0);
   return window.setJiang(kind);
  }
  fillJiangFields(kind);
 })();
}

async function renderItemPage(tab='item'){
 const activeItem=tab==='item';
 const activeReverse=tab==='reverse';
 if(tab==='compound'){showPageLoading(itemSubLoadingLabel('compound')); if(await ensureCompoundDataLoaded())renderEquipmentCompoundPage();return;}
 byId('reader').innerHTML=activeItem?`<section class="card"><h1>??亥岷</h1>
  <div class="kvGrid">
    <div class="kv"><div class="k">??迂 / ID / 憿?</div><div class="v"><input id="itemQ" placeholder="靘?嚗蟡???77" value="${esc(window.v86ItemQ||'')}"></div></div>
    <div class="kv"><div class="k">憿?</div><div class="v"><select id="itemType"></select></div></div>
    <div class="kv"><div class="k">蝑?韏?/div><div class="v"><input id="itemMin" type="number" value="${esc(window.v86ItemMin||'')}"></div></div>
    <div class="kv"><div class="k">蝑?餈?/div><div class="v"><input id="itemMax" type="number" value="${esc(window.v86ItemMax||'')}"></div></div>
  </div>
  <div class="results" id="itemResults"></div>
 </section>`:`<section class="card"><h1>??</h1>
  <div class="kvGrid"><div class="kv"><div class="k">頛詨??迂</div><div class="v"><input id="reverseQ" placeholder="靘?嚗劑瘞?脩?鋡?020" value="${esc(window.v86ReverseQ||'')}"></div></div></div>
  <div class="results" id="reverseResults"></div>
 </section>`;
 const sel=byId('itemType');
 if(sel){sel.innerHTML='<option value="">?券憿?</option>'+Object.entries(ITEM_TYPE_MAP).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join(''); sel.value=window.v86ItemType||'';}
 if(activeItem){
  if(itemDataReady||mainDataReady)searchItems();
  else{
   const box=byId('itemResults'); if(box)box.innerHTML='<div class="muted">資料載入中，請稍等。</div>';
   ensureLookupDataLoaded().then(ok=>{if(ok)searchItems();});
  }
 }else if(activeReverse){
  if(mainDataReady)searchReverseItems();
  else{
   const box=byId('reverseResults'); if(box)box.innerHTML='<div class="muted">資料載入中，請稍等。</div>';
   ensureLookupDataLoaded().then(ok=>{if(ok)searchReverseItems();});
  }
 }
}
function openItemMenuOnly(){
 currentView='item';
 document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='item'));
 document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
 byId('itemForm')?.classList.add('active');
}
// V984：道具入口選單另外一個函式（item-page.js 會覆寫 openItemMenuOnly，只清空頁面，選單才不會不見）
function renderItemChoiceMenu(){
 renderChoiceMenu('道具、掉落查詢、合成模擬、武冠收錄',[
  {title:'道具查詢',desc:'搜尋道具名稱、ID、類型、等級與專剋',attr:'data-item-open="item"'},
  {title:'掉落反查',desc:'用道具名稱或 ID 查詢掉落怪物與位置',attr:'data-item-open="reverse"'},
  {title:'裝備合成',desc:'查詢裝備合成來源與材料',attr:'data-item-open="compound"'},
  {title:'武冠收錄資料',desc:'武冠鋒雲錄能力值、武防、法器、配方、封獸出處',attr:'data-view="collect"'}
 ],{placeholder:'道具名稱或 ID，例如：天鐵、經驗丹',actions:[
  ['查道具',q=>{if(q)window.v86ItemQ=q;setItemSub('item').then(()=>{if(!q)return;const el=byId('itemQ');if(el)el.value=q;if(typeof searchItems==='function')searchItems();});}],
  ['哪裡掉',q=>{if(q)window.v86ReverseQ=q;setItemSub('reverse').then(()=>{if(!q)return;const el=byId('reverseQ');if(el)el.value=q;if(typeof searchReverseItems==='function')searchReverseItems();});}]
 ]});
}
// 子功能所屬的選單群組：開啟子功能時保持該群組展開，並標示群組按鈕。
const SZO_NAV_PARENT={soul:['jiangForm','jiang'],machine:['jiangForm','jiang'],gems:['jiangForm','jiang'],collect:['itemForm','item'],map:['mapForm','mapMenu'],worldmap:['mapForm','mapMenu'],shop:['mapForm','mapMenu'],mall:['mapForm','mapMenu']};
function keepNavGroupOpen(view){
 const parent=SZO_NAV_PARENT[view];
 if(!parent)return;
 byId(parent[0])?.classList.add('active');
 document.querySelector(`.navBtn.major[data-view="${parent[1]}"]`)?.classList.add('active');
}
function openMapMenuOnly(){
 currentView='mapMenu';
 document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='mapMenu'));
 document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
 byId('mapForm')?.classList.add('active');
 renderChoiceMenu('地圖、商店、商城查詢',[
  {title:'全地圖導覽',desc:'捷運式神州全地圖：點車站看地圖縮圖，選起點終點查推薦路線',attr:'data-view="worldmap"'},
  {title:'地圖查詢',desc:'查看地圖、怪物與 NPC 位置',attr:'data-view="map"'},
  {title:'商店販賣資訊',desc:'查詢 NPC 商店販賣的物品與價格',attr:'data-view="shop"'},
  {title:'神州商城',desc:'照遊戲商城介面查看一般、藥品、功能、錦囊、熱賣區商品與元寶價格',attr:'data-view="mall"'}
 ]);
}
async function setItemSub(kind){
 openItemMenuOnly();
 try{
  if(kind==='compound'){showPageLoading(itemSubLoadingLabel(kind)); if(await ensureCompoundDataLoaded())renderEquipmentCompoundPage(); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'}); return;}
  await ensureItemPageLoaded();
  if(kind==='item'){await renderItemPage('item'); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
  if(kind==='reverse'){await renderItemPage('reverse'); closeDrawer(); window.scrollTo({top:0,behavior:'smooth'});}
 }catch(e){
  console.error(e);
  byId('reader').innerHTML='<section class="card"><h1>頁面讀取失敗</h1><div class="empty">請重新整理後再試一次。</div></section>';
 }
}
// V784: home page shortcuts and the visitor's recently used tools (stored only in this browser)
const HOME_TOOLS=[
 ['data-view="quest"','任務查詢'],['data-item-open="item"','道具查詢'],['data-view="monsterQuery"','查詢怪物'],
 ['data-view="map"','地圖查詢'],['data-view="exchange"','兌換、拆解、升階'],['data-jiang="support"','降神模擬'],
 ['data-view="gems"','寶石試算'],['data-view="skill"','技能查詢']
];
const RECENT_LABELS={'data-view="machine"':'角色機體模擬','data-view="events"':'活動與加倍','data-view="quest"':'任務查詢','data-item-open="item"':'道具查詢','data-item-open="reverse"':'掉落反查','data-item-open="compound"':'常用配方合成模擬','data-view="collect"':'武冠收錄資料','data-view="monsterQuery"':'查詢怪物','data-view="beastQuery"':'查詢封獸','data-view="skill"':'技能查詢','data-view="exchange"':'兌換、拆解、升階','data-view="updates"':'每週更新歷程','data-view="worldmap"':'全地圖導覽','data-view="map"':'地圖查詢','data-view="shop"':'商店販賣資訊','data-view="mall"':'神州商城','data-view="gems"':'寶石試算','data-view="soul"':'武魂能力試算','data-view="trade"':'玩家交易區','data-view="autodata"':'離線內掛物品編輯','data-view="downloads"':'工具下載','data-jiang="support"':'降神模擬','data-jiang="compare"':'主降神比較','data-jiang="stars"':'降神20星能力總表','data-jiang="starAura"':'星等／靈氣試算','data-jiang="expPill"':'等級／經驗丹試算','data-jiang="training"':'修練進度'};
function szoSetRoute(route){try{history.replaceState(history.state,'',location.pathname+location.search+(route?'#/'+route:''));}catch(e){}}
window.szoSetRoute=szoSetRoute;
async function szoOpenRoute(){
 const m=String(location.hash||'').match(/^#\/([^/]+)(?:\/(.+))?$/);if(!m)return;
 const [,head,rawArg]=m;const arg=rawArg?decodeURIComponent(rawArg):'';
 try{
  if(['item','monster','quest','npc','npcshop'].includes(head)&&arg){
   // V898: 分享連結先開對應的查詢頁當底，關掉預覽時留在那一頁（不是首頁）
   const base={monster:'monsterQuery',item:'item',quest:'quest',npc:'map',npcshop:'shop'}[head];
   try{await setView(base);if(head==='item'&&typeof setItemSub==='function')await setItemSub('item');}catch(e){}
   await window.SZO_PREVIEW?.open(head,arg);return;}
  if(head==='jiang'){setJiang(arg||'support');return;}
  if(head==='items'){await setView('item');if(typeof setItemSub==='function')await setItemSub(arg||'item');return;}
  if(head==='map'){await setView('map');const fm=String(arg).match(/^(\d+)(\/flow)?$/);if(fm&&typeof window.szoOpenStage==='function')window.szoOpenStage(Number(fm[1]),!!fm[2]);return;}
  if(document.querySelector(`[data-view="${head}"]`)||['gems','soul','exchange','events','updates','skill','quest','map','worldmap','shop','mall','collect','trade','downloads','autodata','monsterQuery','beastQuery','monster','item','mapMenu'].includes(head))await setView(head);
 }catch(e){}
}
function homeRecent(){try{return JSON.parse(localStorage.getItem('szo_recent_tools')||'[]').filter(a=>RECENT_LABELS[a]).slice(0,4);}catch(e){return [];}}
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-view],[data-jiang],[data-item-open],[data-js-nav]');if(!b)return;
 const attr=b.dataset.jsNav?`data-jiang="${b.dataset.jsNav}"`:b.dataset.jiang?`data-jiang="${b.dataset.jiang}"`:b.dataset.itemOpen?`data-item-open="${b.dataset.itemOpen}"`:`data-view="${b.dataset.view}"`;
 // V784: the address bar follows the open tool, so a copied link opens the same page
 const route=b.dataset.jsNav?'jiang/'+b.dataset.jsNav:b.dataset.jiang?'jiang/'+b.dataset.jiang:b.dataset.itemOpen?'items/'+b.dataset.itemOpen:b.dataset.view;
 if(route&&route!=='home')szoSetRoute(route);else if(route==='home')szoSetRoute('');
 if(!RECENT_LABELS[attr])return;
 try{const list=[attr,...homeRecent().filter(a=>a!==attr)].slice(0,4);localStorage.setItem('szo_recent_tools',JSON.stringify(list));}catch(err){}
},true);
// V1124：首頁「最近查看」「最近使用」的清除按鈕（紀錄只存在這支手機／瀏覽器）
document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('[data-home-clear]');if(!b)return;
 e.preventDefault();e.stopPropagation();
 try{if(b.dataset.homeClear==='view')window.SZO_FAV?.clearRecent();else localStorage.setItem('szo_recent_tools','[]');}catch(err){}
 if(document.body.classList.contains('isHomeView'))renderHome();
},true);
function renderHome(){
 document.body.classList.add('isHomeView');
 const recent=homeRecent();
 const btn=([attr,label])=>`<button type="button" class="homeTool" ${attr}>${String(label).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</button>`;
 byId('reader').innerHTML=`<section class="homeBlank" aria-label="首頁"><div class="homePanel">
  ${recent.length?`<div class="homeRow"><span class="homeRowTitle">最近使用<button type="button" class="homeClear" data-home-clear="tools" aria-label="清除最近使用">清除</button></span>${recent.map(a=>btn([a,RECENT_LABELS[a]])).join('')}</div>`:''}
  <div class="homeRow"><span class="homeRowTitle">常用功能</span>${HOME_TOOLS.map(btn).join('')}</div>
 </div></section>`;
 // V984：練功推薦直接從首頁問；等級記在這支手機／瀏覽器
 const panel=byId('reader').querySelector('.homePanel');
 if(panel){
  // V986：收藏、最近查看（點了開預覽）
  const F=window.SZO_FAV;
  if(F){
   const chip=a=>`<button type="button" class="homeTool homeFavChip" data-szo-open="${a.k}:${String(a.id).replace(/"/g,'')}">${a.k==='monster'?'👹':'🎒'} ${String(a.n).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}</button>`;
   const fav=F.list(),rec=F.recent().filter(a=>!fav.some(f=>f.k===a.k&&String(f.id)===String(a.id))).slice(0,6);
   const rows=(fav.length?`<div class="homeRow"><span class="homeRowTitle">★ 收藏</span>${fav.slice(0,12).map(chip).join('')}</div>`:'')+(rec.length?`<div class="homeRow"><span class="homeRowTitle">最近查看<button type="button" class="homeClear" data-home-clear="view" aria-label="清除最近查看">清除</button></span>${rec.map(chip).join('')}</div>`:'');
   if(rows)panel.insertAdjacentHTML('afterbegin',rows);
  }
  let lv='';try{lv=localStorage.getItem('szoTrainLv')||'';}catch(e){}
  panel.insertAdjacentHTML('afterbegin',`<form class="homeTrain" data-home-train><span class="homeRowTitle">練功推薦</span><label>我 <input type="number" inputmode="numeric" min="1" max="3000" placeholder="300" value="${String(lv).replace(/\D/g,'')}" aria-label="角色等級"> 等</label><button type="submit">去哪練</button></form>`);
  const f=panel.querySelector('[data-home-train]'),inp=f.querySelector('input');
  const go=()=>{const v=parseInt(inp.value,10);if(!(v>=1&&v<=3000)){inp.focus();return;}try{localStorage.setItem('szoTrainLv',String(v));}catch(e){}window.SZO_PENDING_GLOBAL_SEARCH=`我 ${v} 等去哪練`;setView('qa');};
  f.addEventListener('submit',e=>{e.preventDefault();go();});
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();go();}});
  f.querySelector('button').addEventListener('click',e=>{e.preventDefault();go();});
 }
 fitHomePanel();
 homeUpdateRow();
 window.scrollTo(0,0);  // V837: 回首頁一律從最上面開始（手機版首頁可以往下捲）
}
// V1123：首頁「本週更新」——最新一週改版紀錄的第一條重點，點了到每週更新歷程
let homeUpdateData=null;
function homeUpdateRow(){
 const panel=document.querySelector('.homeBlank .homePanel');if(!panel)return;
 const v=encodeURIComponent(document.body?.dataset?.version||'dev');
 if(!homeUpdateData)homeUpdateData=fetch('data/updates/index.json?v='+v,{cache:'force-cache'}).then(r=>r.ok?r.json():[]).then(list=>{
   const wk=Array.isArray(list)&&list[0];if(!wk)return null;
   return fetch('data/updates/'+wk.d+'.json?v='+v,{cache:'force-cache'}).then(r=>r.ok?r.json():null).then(w=>w&&({d:wk.d,v:wk.v,note:(w.notes||[]).find(n=>typeof n==='string')||''}));
 }).catch(()=>null);
 homeUpdateData.then(u=>{
  if(!u||!u.note||!document.body.classList.contains('isHomeView'))return;
  const p=document.querySelector('.homeBlank .homePanel');if(!p||p.querySelector('.homeUpdate'))return;
  const [,m,d]=u.d.split('-');const e=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const first=u.note.split(/(?<=。)/)[0];
  p.insertAdjacentHTML('beforeend',`<button type="button" class="homeUpdate" data-view="updates" title="${e(u.note)}"><span class="homeRowTitle">本週更新</span><b>${Number(m)}/${Number(d)}${u.v?` · ${e(u.v)}`:''}</b><span class="huText">${e(first)}</span><span class="huMore" aria-hidden="true">›</span></button>`);
  fitHomePanel();
 });
}
// V837: 重新整理時不要還原上次捲到的位置，搜尋列才不會被捲走
try{if('scrollRestoration' in history)history.scrollRestoration='manual';}catch(e){}
// the cover art shrinks to leave room for the panel underneath, so nothing covers the artwork or signature
function fitHomePanel(){
 const home=document.querySelector('.homeBlank'),panel=home&&home.querySelector('.homePanel');
 if(panel)home.style.setProperty('--homePanelH',(panel.offsetHeight+20)+'px');
}
window.addEventListener('resize',()=>{if(document.body.classList.contains('isHomeView'))fitHomePanel();});
function renderLoad(){
 const old=byId('loadCard');
 if(old)old.remove();
}
function loadLine(msg,type='info'){
 if(type!=='bad')return;
 let card=byId('loadCard');
 if(!card){
  card=document.createElement('section');
  card.className='card';
  card.id='loadCard';
  card.innerHTML="<h1>資料讀取失敗</h1><div id=\"loadLines\" class=\"muted\"></div>";
  byId('reader').prepend(card);
 }
 const el=byId('loadLines');
 if(!el)return;
 const cls=type==='ok'?'loadOk':type==='bad'?'loadBad':'loadLine';
 el.innerHTML+=`<div class="${cls}">${msg}</div>`;
}
// V220: empty moved to js/utils/common-utils.js.

// V220: candidateUrls moved to js/core/data-loader-utils.js.
// V220: fetchTimeout moved to js/core/data-loader-utils.js.
// V220: fetchFirst moved to js/core/data-loader-utils.js.
// V220: parseIni moved to js/core/data-loader-utils.js.
// V220: parseCSVLine moved to js/core/data-loader-utils.js.
// V220: parseLocations moved to js/core/data-loader-utils.js.
// [V201] parseDrop moved to js/monster.js

function parseDropSafe(v){
 if(typeof parseDrop==='function')return parseDrop(v);
 const nums=String(v||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(nums.length<4)return [];
 const raw=[];
 for(let i=2;i+1<nums.length;i+=2){
  const id=String(nums[i]).trim();
  const w=Number(nums[i+1]);
  if(id&&id!=='0'&&Number.isFinite(w)&&w>0)raw.push([id,w]);
 }
 const total=raw.reduce((s,x)=>s+x[1],0);
 return total?raw.map(([id,w])=>[id,w/total*100,w,total]):[];
}

function buildDataIndexes(){
 itemIndex={};magicIndex={};statusIndex={};dropReverse={};
 for(const it of items)itemIndex[String(it.ID).trim()]=it;
 for(const m of magics)magicIndex[String(m.ID).trim()]=m;
 for(const s of statuses)statusIndex[String(intOf(s.ID))]=s;
 const seenReverse=new Set();
 for(const m of monsters){
  const mid=String(m.ID||nameOf(m)||'').trim();
  for(const [iid,rate] of parseDropSafe(m.DropItem)){
   const key=mid+'|'+String(iid).trim();
   if(seenReverse.has(key))continue;
   seenReverse.add(key);
   if(!dropReverse[iid])dropReverse[iid]=[];
   dropReverse[iid].push({monster:m,rate});
  }
 }
 for(const iid of Object.keys(dropReverse)){
  const map=new Map();
  for(const row of dropReverse[iid]){
   const key=String(row.monster?.ID||nameOf(row.monster)||'').trim();
   if(!map.has(key) || (row.rate||0)>(map.get(key).rate||0))map.set(key,row);
  }
  dropReverse[iid]=[...map.values()].sort((a,b)=>b.rate-a.rate);
 }
 const sel=byId('itemType'); if(sel){sel.innerHTML='<option value="">?券憿?</option>'+Object.entries(ITEM_TYPE_MAP).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('')}
 try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){console.warn('reverse sync failed',e)} // V101 reverse sync after buildDataIndexes
}

// V960：精簡版地圖資料（沒有怪物座標，只有每張圖的 monsterIds / monsterFloors），給搜尋、商店、反查、怪物查詢用。
// 發布時由 tools/stage_maps_lite.py 產生；讀不到（本機測試）就從完整 stage_maps.json 算出一樣的內容。
// 每次呼叫都回傳一份新的物件，呼叫的頁面可以自由修改。
let stageMapsLiteText=null;
function stageMapsToLite(data){
 return {...data,stages:(data.stages||[]).map(stage=>{
  const {monsters,...rest}=stage;const ids=[],floors={};
  for(const m of [...(monsters||[]),...(stage.chests||[])]){ // 寶箱也是怪物 ID，選地圖時要一起列出
   if(m.id==null)continue;const id=String(m.id);if(!ids.includes(id))ids.push(id);
   if(m.floor!=null){const f=floors[String(m.floor)]||(floors[String(m.floor)]=[]);if(!f.includes(id))f.push(id);}
  }
  rest.monsterIds=ids;if(Object.keys(floors).length)rest.monsterFloors=floors;return rest;
 })};
}
async function szoLoadStageMapsLite(){
 const v=encodeURIComponent(document.body?.dataset?.version||'dev');
 if(!stageMapsLiteText)stageMapsLiteText=fetch('data/stage_maps.lite.json?v='+v,{cache:'force-cache'})
  .then(r=>{if(!r.ok)throw new Error('no lite');return r.text();})
  .catch(()=>fetch('data/stage_maps.json?v='+v,{cache:'force-cache'}).then(r=>{if(!r.ok)throw new Error('stage map data load failed');return r.json();}).then(d=>JSON.stringify(stageMapsToLite(d))));
 try{return JSON.parse(await stageMapsLiteText);}catch(e){stageMapsLiteText=null;throw e;}
}
window.szoLoadStageMapsLite=szoLoadStageMapsLite;

async function loadDataBundle(key){
 window.SZO_DATA_BUNDLES=window.SZO_DATA_BUNDLES||{};
 if(window.SZO_DATA_BUNDLES[key]!==undefined)return window.SZO_DATA_BUNDLES[key];
 if(dataBundleLoads[key])return dataBundleLoads[key];
 setTopStatus("Loading "+key);
 const fileMap={
  items:'data/items.bundle.js',
  monsters:'data/monsters.bundle.js',
  magic:'data/magic.bundle.js',
  status:'data/status.bundle.js',
  locations:'data/locations.bundle.js',
  drop_reverse:'data/drop_reverse.bundle.js',
  search_index:'data/search_index.bundle.js',
  search_monsters:'data/search_monsters.bundle.js',
  search_items:'data/search_items.bundle.js',
  build_meta:'data/build_meta.bundle.js'
 };
 const src=fileMap[key];
 if(!src)return null;
 dataBundleLoads[key]=loadScriptOnce(src).then(()=>window.SZO_DATA_BUNDLES[key]??null).catch(()=>null);
 return dataBundleLoads[key];
}

async function fetchJsonFile(path){
 const key=String(path||'').replace(/^data\//,'').replace(/\.json$/,'');
 const mapped=key==='drop_reverse'?'drop_reverse':key;
 const bundle=await loadDataBundle(mapped);
 if(bundle!==null && bundle!==undefined)return bundle;
 try{
  const res=await fetchTimeout('./'+path,60000);
  if(!res.ok)return null;
  return await res.json();
 }catch(e){
  return null;
 }
}

function buildDataIndexesFromJson(prebuiltReverse){
 itemIndex={};magicIndex={};statusIndex={};dropReverse={};
 for(const it of items)itemIndex[String(it.ID).trim()]=it;
 for(const m of magics)magicIndex[String(m.ID).trim()]=m;
 for(const s of statuses)statusIndex[String(intOf(s.ID))]=s;
 const monsterById={};
 for(const m of monsters)monsterById[String(m.ID).trim()]=m;
 if(prebuiltReverse && typeof prebuiltReverse==='object'){
  for(const [itemId,rows] of Object.entries(prebuiltReverse)){
   dropReverse[String(itemId)]=(rows||[]).map(row=>{
    const monster=monsterById[String(row.monsterId)]||{ID:row.monsterId,Name:row.monsterName};
    return {monster,rate:row.rate==null?null:Number(row.rate),prev:row.prev==null?null:Number(row.prev),weight:Number(row.weight)||0,revision:row.revision};
   }).filter(x=>x.monster);
  }
 }else{
  for(const m of monsters){
   for(const [iid,rate] of parseDropSafe(m.DropItem)){
    if(!dropReverse[iid])dropReverse[iid]=[];
    dropReverse[iid].push({monster:m,rate});
   }
  }
 }
 try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){console.warn('json sync failed',e)}
}

async function loadMainDataFromJson(){
 // V960：不再一次載入整份掉落反查（壓縮後約 0.9 MB、解開 6 MB）；反查改成查哪個道具才讀那一小份
 // （data/drop_reverse_shards/，見 reverse-page.js 的 ensureReverseItemDataLoaded）
 const [mon,item]=await Promise.all([
  loadDataBundle('monsters'),
  loadDataBundle('items')
 ]);
 const prebuiltReverse={};
 if(!Array.isArray(mon)||!mon.length||!Array.isArray(item)||!item.length)return false;
 monsters=mon;
 items=item;
 magics=[];
 statuses=[];
 monsterLocations={};
 buildDataIndexesFromJson(prebuiltReverse);
 loadOptionalJsonData();
 return true;
}

async function loadMonsterDataFromJson(){
 if(adoptPreloadedMonsterBundle())return true;
 const mon=await loadDataBundle('monsters');
 if(!Array.isArray(mon)||!mon.length)return false;
 monsters=mon;
 monsterDataReady=true;
 try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
 loadOptionalJsonData();
 return true;
}

function loadOptionalJsonData(){
 Promise.allSettled([
  loadDataBundle('magic').then(data=>{ if(Array.isArray(data))magics=data; }),
  loadDataBundle('status').then(data=>{ if(Array.isArray(data))statuses=data; }),
  loadDataBundle('locations').then(data=>{ if(data&&typeof data==='object'&&!Array.isArray(data))monsterLocations=data; })
 ]).then(()=>{
  magicIndex={};
  statusIndex={};
  for(const m of magics)magicIndex[String(m.ID).trim()]=m;
  for(const s of statuses)statusIndex[String(intOf(s.ID))]=s;
  try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
 }).catch(e=>console.warn('optional json load failed',e));
}

async function loadItemDataFromJson(){
 const item=await loadDataBundle('items');
 if(!Array.isArray(item)||!item.length)return false;
 items=item;
 magics=[];
 statuses=[];
 itemIndex={};magicIndex={};statusIndex={};
 for(const it of items)itemIndex[String(it.ID).trim()]=it;
 try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
 loadOptionalJsonData();
 return true;
}
async function loadAllData(){
 if(mainDataReady)return true;
 if(mainDataLoadPromise)return mainDataLoadPromise;
 mainDataLoadPromise=(async()=>{
  renderLoad();
  setTopStatus("Loading data");
  try{
   if(await loadMainDataFromJson()){
    mainDataReady=true;
    itemDataReady=true;
    setTopStatus("Ready");
    if(currentView==='home')renderHome();
    return true;
   }
   const [mon,item]=await Promise.all([
    fetchFirst(FILES.monsters,'?芰 INI'),
    fetchFirst(FILES.items,'? INI')
   ]);

   const missing=[];
   if(mon.missing)missing.push('MONSTER_C.INI');
   if(item.missing)missing.push('ITEM.INI');
   if(missing.length)throw new Error("Required data files failed to load: "+missing.join(', '));

   monsters=parseIni(mon.text);
   items=parseIni(item.text);
   magics=[];
   statuses=[];
   monsterLocations={};

   // Remove placeholder rows from source INI files.
   monsters=monsters.filter(x=>{
     const n=nameOf(x).trim().toUpperCase();
     return n && n!=='UNKNOWN' && n!=='NULL';
   });
   items=items.filter(x=>{
     const n=nameOf(x).trim().toUpperCase();
     return n && n!=='UNKNOWN' && n!=='NULL';
   });

   if(!monsters.length||!items.length)throw new Error("Required data is empty: monsters="+monsters.length+", items="+items.length);

   buildDataIndexes();
   mainDataReady=true;
   setTopStatus("Ready");
   if(currentView==='home')renderHome();
   loadOptionalMainData();
   return true;
  }catch(e){
   mainDataLoadPromise=null;
   setTopStatus("Load failed");
   loadLine(String(e.message||e),'bad');
   const manual=byId('manualGroup'); if(manual)manual.style.display='block';
   return false;
  }
 })();
 return mainDataLoadPromise;
}

function loadOptionalMainData(){
 if(optionalMainDataLoadPromise)return optionalMainDataLoadPromise;
 optionalMainDataLoadPromise=Promise.allSettled([
  fetchFirst(FILES.magics,'MAGIC.INI').then(magic=>{
   if(!magic.missing)magics=parseIni(magic.text);
  }),
  fetchFirst(FILES.statuses,'STATUS.INI').then(status=>{
   if(!status.missing)statuses=parseIni(status.text);
  }),
  fetchFirst(FILES.locations,'monster locations CSV').then(loc=>{
   if(!loc.missing)monsterLocations=parseLocations(loc.text);
  })
 ]).then(()=>{
  magicIndex={};
  statusIndex={};
  for(const m of magics)magicIndex[String(m.ID).trim()]=m;
  for(const s of statuses)statusIndex[String(intOf(s.ID))]=s;
  try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
 }).catch(e=>console.warn('optional data load failed',e));
 return optionalMainDataLoadPromise;
}

// V1119：精簡版道具表（data/item_lite.json，發布時產生：ID → [名稱, Icon, Type]）。
// 只需要顯示名稱、圖示的頁面（兌換頁、寶石試算）用它，不必載入整份 5MB 道具資料。
let itemLiteLoad=null;
function szoLoadItemLite(){
 if(window.SZO_ITEM_LITE)return Promise.resolve(window.SZO_ITEM_LITE);
 if(!itemLiteLoad)itemLiteLoad=fetch('data/item_lite.json?v='+encodeURIComponent(document.body?.dataset?.version||'dev'),{cache:'force-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({})).then(d=>(window.SZO_ITEM_LITE=(d&&d.items)||{}));
 return itemLiteLoad;
}
window.szoLoadItemLite=szoLoadItemLite;
// 回傳可給 SZO_ASSET_MEDIA.itemIconSrc 用的道具：完整資料已載入就用完整的，否則用精簡表
window.szoItemBasic=function(id){
 id=String(id||'').trim();
 const full=window.itemIndex&&window.itemIndex[id];if(full)return full;
 const r=window.SZO_ITEM_LITE&&window.SZO_ITEM_LITE[id];
 return r?{ID:id,Name:r[0],Icon:r[1],Type:r[2]}:null;
};
async function ensureItemDataLoaded(){
 return await ensureItemDataLoadedOld();
}
window.ensureItemDataLoaded = ensureItemDataLoaded;

async function ensureItemDataLoadedOld(){
 if(mainDataReady){itemDataReady=true;return true;}
 if(itemDataReady)return true;
 if(itemDataLoadPromise)return itemDataLoadPromise;
 itemDataLoadPromise=(async()=>{
  setTopStatus("Loading item data");
  try{
   if(await loadItemDataFromJson()){
    itemDataReady=true;
    setTopStatus("Ready");
    return true;
   }
   const item=await fetchFirst(FILES.items,'ITEM.INI');
   if(item.missing)throw new Error("Required item data files failed to load: ITEM.INI");
   items=parseIni(item.text).filter(x=>{
    const n=nameOf(x).trim().toUpperCase();
    return n && n!=='UNKNOWN' && n!=='NULL';
   });
   magics=[];
   statuses=[];
   itemIndex={};magicIndex={};statusIndex={};
   for(const it of items)itemIndex[String(it.ID).trim()]=it;
   itemDataReady=true;
   setTopStatus("Ready");
   try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
   loadOptionalMainData();
   return true;
  }catch(e){
   itemDataLoadPromise=null;
   setTopStatus("Item data load failed");
   loadLine(String(e.message||e),'bad');
   return false;
  }
 })();
 return itemDataLoadPromise;
}

async function ensureMonsterDataLoaded(){
 if(monsterDataReady||mainDataReady||adoptPreloadedMonsterBundle())return true;
 if(monsterDataLoadPromise)return monsterDataLoadPromise;
 monsterDataLoadPromise=(async()=>{
  setTopStatus("Loading monster data");
  try{
   if(await loadMonsterDataFromJson()){
    monsterDataReady=true;
    setTopStatus("Ready");
    return true;
   }
   const mon=await fetchFirst(FILES.monsters,'MONSTER_C.INI');
   if(mon.missing)throw new Error("Required monster data files failed to load: MONSTER_C.INI");
   monsters=parseIni(mon.text).filter(x=>{
    const n=nameOf(x).trim().toUpperCase();
    return n && n!=='UNKNOWN' && n!=='NULL';
   });
   if(!monsters.length)throw new Error("Monster data is empty");
   monsterDataReady=true;
   setTopStatus("Ready");
   try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
   loadOptionalMainData();
   return true;
  }catch(e){
   monsterDataLoadPromise=null;
   setTopStatus("Monster data load failed");
   loadLine(String(e.message||e),'bad');
   return false;
  }
 })();
 return monsterDataLoadPromise;
}
window.ensureMonsterDataLoaded = ensureMonsterDataLoaded;

async function ensureLookupDataLoaded(){
 if(mainDataReady&&itemDataReady&&monsterDataReady)return true;
 if(mainDataLoadPromise)return mainDataLoadPromise;
 mainDataLoadPromise=loadAllData();
 const ok=await mainDataLoadPromise;
 if(ok){
  itemDataReady=true;
  monsterDataReady=true;
 }
 return ok;
}
window.ensureLookupDataLoaded = ensureLookupDataLoaded;

async function ensureSearchIndexLoaded(){
 const bundles=window.SZO_DATA_BUNDLES||{};
 if(bundles.search_index&&typeof bundles.search_index==='object')return true;
 if(typeof loadDataBundle!=='function')return false;
 const data=await loadDataBundle('search_index');
 return !!(data&&typeof data==='object');
}
window.ensureSearchIndexLoaded = ensureSearchIndexLoaded;

async function ensureMonsterSearchIndexLoaded(){
 const bundles=window.SZO_DATA_BUNDLES||{};
 if(bundles.search_monsters&&typeof bundles.search_monsters==='object')return true;
 if(bundles.search_index&&bundles.search_index.monsters)return true;
 if(typeof loadDataBundle!=='function')return false;
 const data=await loadDataBundle('search_monsters');
 return !!(data&&typeof data==='object'&&Array.isArray(data.monsters));
}
window.ensureMonsterSearchIndexLoaded = ensureMonsterSearchIndexLoaded;

async function ensureItemSearchIndexLoaded(){
 const bundles=window.SZO_DATA_BUNDLES||{};
 if(bundles.search_items&&typeof bundles.search_items==='object')return true;
 if(bundles.search_index&&bundles.search_index.items)return true;
 if(typeof loadDataBundle!=='function')return false;
 const data=await loadDataBundle('search_items');
 return !!(data&&typeof data==='object'&&Array.isArray(data.items));
}
window.ensureItemSearchIndexLoaded = ensureItemSearchIndexLoaded;

async function ensureMonsterDataLoadedOld(){
 if(monsterDataReady||mainDataReady)return true;
 if(monsterDataLoadPromise)return monsterDataLoadPromise;
 monsterDataLoadPromise=(async()=>{
  setTopStatus("Loading monster data");
  try{
   if(await loadMonsterDataFromJson()){
    setTopStatus("Ready");
    return true;
   }
   const mon=await fetchFirst(FILES.monsters,'MONSTER_C.INI');
   if(mon.missing)throw new Error("Required monster data files failed to load: MONSTER_C.INI");
   monsters=parseIni(mon.text).filter(x=>{
    const n=nameOf(x).trim().toUpperCase();
    return n && n!=='UNKNOWN' && n!=='NULL';
   });
   if(!monsters.length)throw new Error("Monster data is empty");
   monsterDataReady=true;
   setTopStatus("Ready");
   try{ if(typeof SZO_SYNC_DATA==='function') SZO_SYNC_DATA(); }catch(e){}
   loadOptionalMainData();
   return true;
  }catch(e){
   monsterDataLoadPromise=null;
   setTopStatus("Monster data load failed");
   loadLine(String(e.message||e),'bad');
   return false;
  }
 })();
 return monsterDataLoadPromise;
}

async function ensureMainDataLoaded(){
 if(mainDataReady)return true;
 return await loadAllData();
}
window.ensureMainDataLoaded = ensureMainDataLoaded;

async function ensureCompoundDataLoaded(){
 if(compoundDataReady)return true;
 if(compoundDataLoadPromise)return compoundDataLoadPromise;
 compoundDataLoadPromise=(async()=>{
  setTopStatus("Loading compound data");
  try{
   await ensureCompoundPageLoaded();
   await loadScriptGroupOnce('features_equipment');
   if(typeof ensureLookupDataLoaded==='function'){
    const lookupOk=await ensureLookupDataLoaded();
    if(!lookupOk)throw new Error("Required lookup data failed to load before compound data");
   }
   await loadScriptOnce('js/data/equip-compound-data.js');
   const [comp,compCfg]=await Promise.all([
    fetchFirst(FILES.compounds||[],'? INI'),
    fetchFirst(FILES.compoundConfigs||[],'??蝬脩?閮剖? JSON')
   ]);
   try{
     compoundConfigData=compCfg.missing?null:JSON.parse(compCfg.text);
   }catch(e){
     compoundConfigData=null;
     console.warn('compound_config.json 閫??憭望?',e);
   }
   try{
     compoundIniRecipes=comp.missing?[]:buildCompoundRecipesFromIni(comp.text);
   }catch(e){
     compoundIniRecipes=[];
     console.warn("COMPOUND.INI parse failed",e);
   }
   compoundDataReady=true;
   setTopStatus("Ready");
   return true;
  }catch(e){
   compoundDataLoadPromise=null;
   setTopStatus("Compound data load failed");
   loadLine(String(e.message||e),'bad');
   return false;
  }
 })();
 return compoundDataLoadPromise;
}

async function ensureJiangshenToolLoaded(){
 if(jiangshenToolReady)return true;
 if(jiangshenToolLoadPromise)return jiangshenToolLoadPromise;
 jiangshenToolLoadPromise=(async()=>{
  const groups=window.SZO_SCRIPT_GROUPS||{};
  const list=[
   ...(groups.data_jiangshen||[]),
   ...(groups.data_training||[]),
   ...(groups.calc_jiangshen||[]),
   ...(groups.features_jiangshen||[]),
   ...(groups.enhancements_jiangshen||[])
  ];
  try{
   setTopStatus("Loading jiangshen tool");
   showPageLoading(window.SZO_PENDING_JIANG_LABEL||'角色養成試算');
   for(const src of list)await loadScriptOnce(src);
   jiangshenToolReady=true;
   setTopStatus("Ready");
   return true;
  }catch(e){
   jiangshenToolLoadPromise=null;
   setTopStatus("Jiangshen tool load failed");
   loadLine(String(e.message||e),'bad');
   return false;
  }
 })();
 return jiangshenToolLoadPromise;
}
window.ensureJiangshenToolLoaded = ensureJiangshenToolLoaded;

async function ensureSoulDataLoaded(){
 if(soulIniReady && typeof window.renderSoulCalcPage==='function')return true;
 if(soulIniLoadPromise)return soulIniLoadPromise;
 soulIniLoadPromise=(async()=>{
  try{
   const groups=window.SZO_SCRIPT_GROUPS||{};
   const list=[
    ...(groups.data_soul||[]),
     ...(groups.features_soul||[])
    ];
    showPageLoading('武魂能力試算');
    for(const src of list)await loadScriptOnce(src);
   if(typeof buildSoulDataFromChangeBodyIni!=='function')throw new Error('Soul data tool is not loaded');
   const cb=await fetchFirst(FILES.changebody||[],'甇阡? INI');
   changeBodyIniSouls=cb.missing?[]:buildSoulDataFromChangeBodyIni(cb.text);
   window.changeBodyIniSouls=changeBodyIniSouls;
   soulIniReady=true;
   return true;
  }catch(e){
   soulIniReady=true;
   changeBodyIniSouls=[];
   window.changeBodyIniSouls=changeBodyIniSouls;
   console.warn('甇阡? INI 霈?仃??雿輻?批??鞈?',e);
   return true;
  }
 })();
 return soulIniLoadPromise;
}
function locOf(n){return monsterLocations[n]||''}
// [V201] monsterSearchText moved to js/monster.js

// [V201] uniqueMonsterValues moved to js/monster.js

// [V201] monsterRaceOptionsHTML moved to js/monster.js

// [V201] monsterSubtypeOptionsHTML moved to js/monster.js

// [V201] filterMonsterList moved to js/monster.js

// [V201] monsterResultsHTML moved to js/monster.js

// [V201] renderMonsterPage moved to js/monster.js

// [V201] searchMonstersMain moved to js/monster.js

function searchMonsters(){searchMonstersMain();}

// [V201] monsterSkillText moved to js/monster.js

// [V201] monsterMoneyText moved to js/monster.js

// [V201] monsterDropRows moved to js/monster.js

// [V201] monsterDropsTableHTML moved to js/monster.js

// [V201] showMonsterDropPage moved to js/monster.js


// V227: compactWan / breakSuggestText moved to js/calc/jiangshen-calc.js.
// [V201] showMonster moved to js/monster.js

// [V210] itemSearchText moved active to js/item.js

function searchItems(){
 const itemQ=byId('itemQ'); if(!itemQ)return;
 window.v86ItemQ=itemQ.value;
 window.v86ItemType=byId('itemType')?.value||'';
 window.v86ItemMin=byId('itemMin')?.value||'';
 window.v86ItemMax=byId('itemMax')?.value||'';

 const q=itemQ.value.trim().toLowerCase();
 const type=window.v86ItemType;
 const min=window.v86ItemMin?intOf(window.v86ItemMin):null;
 const max=window.v86ItemMax?intOf(window.v86ItemMax):null;

 const hasFilter = !!(q || type || window.v86ItemMin || window.v86ItemMax);
 const box=byId('itemResults');
 if(!box)return;
 if(!hasFilter){box.innerHTML='';return;}

 const arr=items.filter(it=>
  (!q||itemSearchText(it).includes(q)) &&
  (!type||it.Type===type) &&
  (min===null||intOf(it.Level)>=min) &&
  (max===null||intOf(it.Level)<=max)
 ).slice(0,150);

 box.innerHTML=arr.map(it=>`<button class="resultItem" data-item="${esc(it.ID)}"><div class="rName">${esc(nameOf(it))}</div><div class="rSub">Lv.${esc(it.Level||'')}嚚?{esc(itemTypeName(it.Type)||it.Type||'')}嚚D ${esc(it.ID)}</div></button>`).join('')||'<div class="muted">?曆??圈???/div>';
}
// [V210] showItem moved active to js/item.js



// V226: searchReverseItems / showReverse moved active to js/pages/reverse-page.js.



// v88o 靽桃毀璈鞈?嚗銝??shenzhou_training_data_with_ability(3).json ?批?嚗??憭???JSON 瑼?// V212: TRAINING_DATA 撌脩宏??js/data/training-data.js嚗 script-manifest.js ??app-core.js ???乓?

// Jiangshen mobile
// V227: STATS / DISPLAY_NAMES / EXP_ITEMS and jiangshen formula helpers moved to js/calc/jiangshen-calc.js.
function fillJiangFields(kind){
 const opts='<option value="">請選擇</option>'+DISPLAY_NAMES.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
 const stars1=Array.from({length:21},(_,i)=>`<option value="${i}" ${i===1?'selected':''}>${i} 星</option>`).join('');
 const stars20=Array.from({length:21},(_,i)=>`<option value="${i}" ${i===20?'selected':''}>${i} 星</option>`).join('');

 if(kind==='starAura'){
  const starOptions=Array.from({length:21},(_,i)=>`<option value="${i}" ${i===20?'selected':''}>${i} 星</option>`).join('');
  const starOptionsZero=Array.from({length:21},(_,i)=>`<option value="${i}">${i} 星</option>`).join('');
  byId('reader').innerHTML=`<section class="card"><h1>角色養成試算</h1><h2>星等/靈氣試算</h2>
  <div class="calcTabs"><button class="calcTab active" type="button" data-star-tab="star">星等計算</button><button class="calcTab" type="button" data-star-tab="aura">靈氣計算</button></div>
  <div id="starTabNeed">
    <h3>星等：需要的降神數量</h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">目前星等</div><div class="v"><select id="needCur">${starOptionsZero}</select></div></div>
      <div class="kv"><div class="k">目標星等</div><div class="v"><select id="needTar">${starOptions}</select></div></div>
      <div class="kv"><div class="k">已有降神數量</div><div class="v"><input id="needOwned" type="number" value="0"></div></div>
      <div class="kv"><div class="k">倍率</div><div class="v"><input id="needRate" type="number" value="1" step="0.1"></div></div>
    </div>
    <div class="quick"><button id="calcNeeds" type="button">計算星等</button></div>
    <div id="starNeedResult"></div>
  </div>
  <div id="starTabAura" style="display:none">
    <h3>靈氣：所需靈氣</h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">目前等級</div><div class="v"><input id="auraCur" type="number" value="0"></div></div>
      <div class="kv"><div class="k">目標等級</div><div class="v"><input id="auraTar" type="number" value="20"></div></div>
    </div>
    <div class="quick"><button id="calcStarAura" type="button">計算靈氣</button></div>
    <div id="auraNeedResult"></div>
  </div></section>`;
  closeDrawer();
  window.scrollTo({top:0,behavior:'smooth'});
  return;
 }

 if(kind==='expPill'){
  byId('reader').innerHTML=`<section class="card"><h1>角色養成試算</h1><h2>等級/經驗丹試算</h2>
  <div class="calcTabs"><button class="calcTab active" type="button" data-exp-tab="need">等級經驗</button><button class="calcTab" type="button" data-exp-tab="eat">經驗丹升等</button></div>
  <div id="expTabNeed">
    <h3>等級：需要的經驗值</h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">現在等級</div><div class="v"><input id="expCur" type="number" value="1"></div></div>
      <div class="kv"><div class="k">目標等級</div><div class="v"><input id="expTar" type="number" value="2000"></div></div>
    </div>
    <div class="quick"><button id="calcExpNeed" type="button">計算需要經驗<small>換算乙太、聖鑽、真元顆數</small></button></div>
    <div id="expNeedResult"></div>
  </div>
  <div id="expTabEat" style="display:none">
    <h3>經驗丹：吃丹可提升到幾等</h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">現在等級</div><div class="v"><input id="eatStartLv" type="number" value="1"></div></div>
      <div class="kv"><div class="k">經驗丹單位（億）</div><div class="v"><input id="eatUnitYi" type="number" value="100"></div></div>
      <div class="kv"><div class="k">經驗丹數量</div><div class="v"><input id="eatCount" type="number" value="1"></div></div>
    </div>
    <div class="quick"><button id="calcEatPill" type="button">計算升等<small>例如單位填 100 代表 100 億</small></button></div>
    <div id="eatPillResult"></div>
  </div></section>`;
  closeDrawer();
  window.scrollTo({top:0,behavior:'smooth'});
  return;
 }

 if(kind==='support'){
  // V222: support comparison is handled by js/features/jiangshen/support-slots-compare.js.
  if(typeof window.renderSupportSlotsPage === 'function'){
    window.renderSupportSlotsPage();
  }else{
    byId("reader").innerHTML=`<section class="card"><h1>副降神試算</h1><div class="notice">副降神資料讀取中，請稍候。</div></section>`;
  }
 }

 if(kind==='compare'){
  if(typeof window.renderMainCompareFive === 'function'){
   window.renderMainCompareFive();
   return;
  }
  byId('reader').innerHTML=`<section class="card"><h1>角色養成試算</h1><h2>主降神比較</h2><div class="kvGrid">
  <div class="kv"><div class="k">降神 A</div><div class="v"><select id="jsA">${opts}</select><label>星</label><select id="jsAS">${stars20}</select></div></div>
  <div class="kv"><div class="k">降神 B</div><div class="v"><select id="jsB">${opts}</select><label>星</label><select id="jsBS">${stars20}</select></div></div>
  </div><div class="quick"><button id="calcCompare">計算比較<small>比較兩位主降神的能力差異</small></button></div></section>`;
 }

 if(kind==='stars'){
  byId('reader').innerHTML=`<section class="card"><h1>角色養成試算</h1><h2>降神20星能力總表</h2><div class="muted">選擇降神後，產生 0 到 20 星的能力總表。</div><div class="kvGrid">
  <div class="kv"><div class="k">選擇降神</div><div class="v"><select id="jsStarName">${opts}</select></div></div>
  </div><div class="quick"><button id="calcStars">產生 0 ~ 20 星能力總表<small>完整顯示各星等能力</small></button></div></section>`;
 }

 if(kind==='starAura'){
  byId('reader').innerHTML=`<section class="card"><h1>????撽耨蝺渲岫蝞?/h1><h2>?? / ?除</h2>
  <h3>??嚗?閬????賊?</h3>
  <div class="kvGrid">
    <div class="kv"><div class="k">?桀???</div><div class="v"><select id="needCur">${Array.from({length:21},(_,i)=>`<option value="${i}">${i} ?</option>`).join('')}</select></div></div>
    <div class="kv"><div class="k">?格???</div><div class="v"><select id="needTar">${Array.from({length:21},(_,i)=>`<option value="${i}" ${i===20?'selected':''}>${i} ?</option>`).join('')}</select></div></div>
    <div class="kv"><div class="k">撌脫???擳??/div><div class="v"><input id="needOwned" type="number" value="0"></div></div>
    <div class="kv"><div class="k">????</div><div class="v"><input id="needRate" type="number" value="1"></div></div>
  </div>
  <h3>?除嚗???除</h3>
  <div class="kvGrid">
    <div class="kv"><div class="k">?桀?蝑?</div><div class="v"><input id="auraCur" type="number" value="1"></div></div>
    <div class="kv"><div class="k">?格?蝑?</div><div class="v"><input id="auraTar" type="number" value="20"></div></div>
  </div>
  <div class="quick"><button id="calcStarAura">閮?<small>閮??閬????賊???瘞?</small></button></div></section>`;
 }

 if(kind==='expPill'){
  byId('reader').innerHTML=`<section class="card"><h1>????撽耨蝺渲岫蝞?/h1><h2>蝑? / 蝬?銝?/h2>
  <div class="calcTabs">
    <button class="calcTab active" data-exp-tab="need">蝑?蝬?</button>
    <button class="calcTab" data-exp-tab="eat">蝬?銝孵?蝑?/button>
  </div>
  <div id="expTabNeed">
    <h3>蝑?嚗?閬?蝬???/h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">?曉蝑?</div><div class="v"><input id="expCur" type="number" value="1"></div></div>
      <div class="kv"><div class="k">?格?蝑?</div><div class="v"><input id="expTar" type="number" value="2000"></div></div>
    </div>
    <div class="quick"><button id="calcExpNeed">閮??閬?撽?small>??銋云???賬?????/small></button></div>
  </div>
  <div id="expTabEat" style="display:none">
    <h3>蝬?銝對??號?舀??撟曄?</h3>
    <div class="kvGrid">
      <div class="kv"><div class="k">?曉蝑?</div><div class="v"><input id="eatStartLv" type="number" value="1"></div></div>
      <div class="kv"><div class="k">蝬?銝孵雿???</div><div class="v"><input id="eatUnitYi" type="number" value="100"></div></div>
      <div class="kv"><div class="k">蝬?銝寞??/div><div class="v"><input id="eatCount" type="number" value="1"></div></div>
    </div>
    <div class="quick"><button id="calcEatPill">閮???<small>靘??桐?憛?100 隞?” 100 ??/small></button></div>
  </div>
  </section>`;
 }

 if(kind==='training'){
  renderTrainingCalc();
  closeDrawer();
  window.scrollTo({top:0,behavior:'smooth'});
  return;
 }
 closeDrawer();
 window.scrollTo({top:0,behavior:'smooth'});
}
function updateSupportOptions(){
 const selects=[...document.querySelectorAll('.jsSupportName')];
 const values=selects.map(s=>s.value);
 const chosen=values.filter(Boolean);
 for(const sel of selects){
  const self=sel.value;
  const current=self;
  sel.innerHTML='<option value="">蝛箇</option>'+DISPLAY_NAMES.filter(n=>n===current || !chosen.includes(n)).map(n=>`<option value="${esc(n)}" ${n===current?'selected':''}>${esc(n)}</option>`).join('');
 }
}
// V238: restored Chinese training calculator UI and filtering.
function trainingData(){
 return (typeof TRAINING_DATA!=="undefined"&&TRAINING_DATA&&Array.isArray(TRAINING_DATA.data))?TRAINING_DATA.data:[];
}
function trainingGroupOrder(){
 return (typeof TRAINING_DATA!=="undefined"&&TRAINING_DATA&&Array.isArray(TRAINING_DATA.groupOrder))?TRAINING_DATA.groupOrder:[];
}
function trainingGroupRank(g){
 const idx=trainingGroupOrder().indexOf(g||'');
 return idx>=0?idx:999;
}
function trainingElementRank(text){
 const s=String(text||'');
 const order=['體魄','力量','智慧','靈敏','血量','生命','血','精力','精','綜合能力','全屬','自由分配能力值','自由分配','攻擊','防禦','術防','抗性'];
 const idx=order.findIndex(k=>s.includes(k));
 return idx>=0?idx:999;
}
function trainingDisplayName(name){return String(name||'');}
function trainingDiamondGroups(){return trainingGroupOrder().slice(5,8).filter(Boolean);}
function trainingEtherGroups(){return trainingGroupOrder().slice(8,10).filter(Boolean);}
function trainingFilterGroups(value){
 if(value==='group_diamond')return trainingDiamondGroups();
 if(value==='group_ether')return trainingEtherGroups();
 return value?[value]:[];
}
function trainingGroupLabel(g){
 const order=trainingGroupOrder();
 const labels=['四聖諦','天照珠玉','靈丹','聖靈煉金','真元'];
 const idx=order.indexOf(g||'');
 if(idx>=0&&idx<labels.length)return labels[idx];
 if(g==='group_diamond')return '聖鑽相關';
 if(g==='group_ether')return '乙太相關';
 return g||'全部分類';
}
function trainingViewGroupValue(g){
 if(trainingDiamondGroups().includes(g))return 'group_diamond';
 if(trainingEtherGroups().includes(g))return 'group_ether';
 return g||'';
}
function sortedTrainingData(){
 return trainingData().map((x,i)=>({x,i})).sort((a,b)=>{
  const ga=trainingGroupRank(a.x.group),gb=trainingGroupRank(b.x.group);
  if(ga!==gb)return ga-gb;
  const ea=trainingElementRank((a.x.item||'')+trainingDisplayName(a.x.name)+(a.x.stat||''));
  const eb=trainingElementRank((b.x.item||'')+trainingDisplayName(b.x.name)+(b.x.stat||''));
  if(ea!==eb)return ea-eb;
  return trainingDisplayName(a.x.name).localeCompare(trainingDisplayName(b.x.name),'zh-Hant');
 });
}
function trainingMaterialRank(item){
 const name=String(item||'');
 let best=null;
 const before=(a,b)=>a[0]!==b[0]?a[0]<b[0]:a[1]!==b[1]?a[1]<b[1]:a[2]<b[2];
 trainingData().forEach((x,i)=>{
  if(String(x.item||'')!==name)return;
  const rank=[
   trainingGroupRank(x.group),
   trainingElementRank(`${x.stat||''} ${x.name||''} ${x.item||''}`),
   i,
   name
  ];
  if(!best||before(rank,best))best=rank;
 });
 if(best)return best;
 return [999,trainingElementRank(name),999,name];
}
function sortMaterialEntries(entries){
 return entries.sort((a,b)=>{
  const ra=trainingMaterialRank(a[0]),rb=trainingMaterialRank(b[0]);
  if(ra[0]!==rb[0])return ra[0]-rb[0];
  if(ra[1]!==rb[1])return ra[1]-rb[1];
  if(ra[2]!==rb[2])return ra[2]-rb[2];
  return String(a[0]||'').localeCompare(String(b[0]||''),'zh-Hant');
 });
}
function appendTrainingNote(x){
 return String((x&&x.note)||'')
  .replace(/原始表第28階看起來寫成 \+272；此版按前後規律修正為 \+372/g,'')
  .trim();
}
function trainingLevelNeed(x,cur,tar){
 let need=0;
 for(let lv=cur;lv<tar;lv++)need+=Number((x.costs||[])[lv]||0);
 return need;
}
function renderTrainingCalc(){
 const order=trainingGroupOrder();
 const groupOptions=[...order.slice(0,5), 'group_diamond', 'group_ether'].filter(Boolean);
 const groupOpts='<option value="">全部分類</option>'+groupOptions.map(g=>`<option value="${esc(g)}">${esc(trainingGroupLabel(g))}</option>`).join('');
 function card(pair){
  const x=pair.x,i=pair.i;
  const max=Number(x.maxLevel||0);
  const cur=Math.min(max,Math.max(0,Number(x.defaultCurrentLevel||0)));
  const tar=Math.min(max,Math.max(cur,Number(x.defaultTargetLevel||max)));
  const fullNeed=trainingLevelNeed(x,0,max);
  const defaultNeed=trainingLevelNeed(x,cur,tar);
  const sub=x.subGroup?` / ${x.subGroup}`:'';
  const note=appendTrainingNote(x);
  const derived=x.inputMode==='derived';
  return `<div class="trainCard" data-train-row="${i}" data-group="${esc(trainingViewGroupValue(x.group||''))}">
    <div class="trainCardHead"><div><div class="trainName">${esc(trainingDisplayName(x.name||''))}</div><div class="trainSub">${esc(trainingGroupLabel(x.group||'')+sub)} / ${esc(trainingDisplayName(x.stat||''))}</div></div><div class="trainBadge">滿階 ${max}</div></div>
    <div class="trainNeedBox"><b>需要材料</b>${esc(x.item||'材料')} x <span class="trainNeed" data-i="${i}">${fmt(defaultNeed)}</span><div class="rSub">0 到滿階：${fmt(fullNeed)}</div></div>
    ${note?`<div class="trainNote">${esc(note)}</div>`:''}
    <div class="trainLevels">
      <div><label>目前階</label><input class="trainCur" data-i="${i}" type="number" min="0" max="${max}" value="${cur}" ${derived?'readonly':''}></div>
      <div><label>目標階</label><input class="trainTar" data-i="${i}" type="number" min="0" max="${max}" value="${tar}" ${derived?'readonly':''}></div>
    </div>
  </div>`;
 }
 byId('reader').innerHTML=`<section class="card"><h1>角色養成試算</h1><h2>修練進度</h2>
 <div class="notice">選擇目前階與目標階，會計算需要材料，以及從目前階提升到目標階增加的能力。計算結果預設隱藏，按下「計算修練」後才會顯示。</div>
 <div class="kvGrid">
  <div class="kv"><div class="k">分類篩選</div><div class="v"><select id="trainGroupFilter">${groupOpts}</select></div></div>
  <div class="kv"><div class="k">快速設定</div><div class="v"><div class="quick" style="margin-top:0"><button id="trainCurrentZero" type="button">目前階歸0<small>只把目前階設為 0，目標階不變</small></button><button id="trainCurrentMax" type="button">目前階滿階<small>只把目前階設為滿階，目標階不變</small></button></div></div></div>
 </div>
 <div class="trainSticky" id="trainSticky" aria-live="polite"></div>
 <h3>修練項目<small class="trainExpandAll"><button type="button" id="trainOpenAll">全部展開</button><button type="button" id="trainCloseAll">全部收合</button></small></h3>
 ${(()=>{ // V832: 依分類收合，標題列直接顯示該分類需要的材料
   const groups=[];for(const pair of sortedTrainingData()){const g=trainingViewGroupValue(pair.x.group||'');let box=groups.find(b=>b.g===g);if(!box)groups.push(box={g,rows:[]});box.rows.push(pair);}
   return groups.map(b=>`<details class="trainGroup" data-group-box="${esc(b.g)}"><summary><b>${esc(trainingGroupLabel(b.g))}</b><small>${b.rows.length} 項</small><span class="trainGroupSum" data-group-sum="${esc(b.g)}"></span></summary><div class="trainingList">${b.rows.map(card).join('')}</div></details>`).join('');
 })()}
 <div class="quick"><button id="calcTraining" type="button">計算修練<small>只統計目前分類篩選內的項目</small></button></div>
 <div id="trainingResultWrap" style="display:none"><div id="trainingResult"></div></div>
 </section>`;
 bindTrainingControls();
 applyTrainingDerivedLevels();
 updateTrainingNeeds();
 closeDrawer();
 window.scrollTo({top:0,behavior:'smooth'});
}
function bindTrainingControls(){
 const group=byId('trainGroupFilter');
 if(group)group.onchange=function(){filterTrainingRows();};
 const zero=byId('trainCurrentZero');
 if(zero)zero.onclick=function(e){e.preventDefault();setTrainingCurrentZero();};
 const max=byId('trainCurrentMax');
 if(max)max.onclick=function(e){e.preventDefault();setTrainingCurrentMax();};
 const calc=byId('calcTraining');
 if(calc)calc.onclick=function(e){e.preventDefault();calcTraining();};
 const openAll=byId('trainOpenAll'),closeAll=byId('trainCloseAll');
 if(openAll)openAll.onclick=()=>document.querySelectorAll('.trainGroup').forEach(d=>{if(d.style.display!=='none')d.open=true;});
 if(closeAll)closeAll.onclick=()=>document.querySelectorAll('.trainGroup').forEach(d=>d.open=false);
 document.querySelectorAll('.trainCur,.trainTar').forEach(el=>{
  el.oninput=function(){updateTrainingNeeds();};
  el.onchange=function(){clampTrainingInputs();updateTrainingNeeds();};
 });
}
function filterTrainingRows(){
 const g=byId('trainGroupFilter')?.value||'';
 document.querySelectorAll('[data-train-row]').forEach(el=>{el.style.display=(!g||el.dataset.group===g)?'':'none';});
 document.querySelectorAll('[data-group-box]').forEach(el=>{el.style.display=(!g||el.dataset.groupBox===g)?'':'none';if(g&&el.dataset.groupBox===g)el.open=true;});
 updateTrainingTotals();
 const wrap=byId('trainingResultWrap'); if(wrap)wrap.style.display='none';
}
function applyTrainingDerivedLevels(){
 const data=trainingData();
 const idToIndex=Object.fromEntries(data.map((x,i)=>[x.id,i]));
 data.forEach((x,i)=>{
  if(x.inputMode!=='derived'||!x.deriveRule||!Array.isArray(x.deriveRule.sourceIds))return;
  const curVals=[],tarVals=[];
  for(const sid of x.deriveRule.sourceIds){
   const si=idToIndex[sid]; if(si===undefined)continue;
   const sdata=data[si]; const smax=Number(sdata.maxLevel||0);
   const curEl=document.querySelector(`.trainCur[data-i="${si}"]`);
   const tarEl=document.querySelector(`.trainTar[data-i="${si}"]`);
   if(curEl)curVals.push(Math.max(0,Math.min(smax,intOf(curEl.value,0))));
   if(tarEl)tarVals.push(Math.max(0,Math.min(smax,intOf(tarEl.value,smax))));
  }
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  const tarEl=document.querySelector(`.trainTar[data-i="${i}"]`);
  const max=Number(x.maxLevel||0);
  if(curEl&&curVals.length)curEl.value=Math.max(0,Math.min(max,Math.min(...curVals)));
  if(tarEl&&tarVals.length)tarEl.value=Math.max(0,Math.min(max,Math.min(...tarVals)));
 });
}
function clampTrainingInputs(){
 trainingData().forEach((x,i)=>{
  if(x.inputMode==='derived')return;
  const max=Number(x.maxLevel||0);
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  const tarEl=document.querySelector(`.trainTar[data-i="${i}"]`);
  if(!curEl||!tarEl)return;
  let cur=Math.max(0,Math.min(max,intOf(curEl.value,0)));
  let tar=Math.max(0,Math.min(max,intOf(tarEl.value,max)));
  if(tar<cur)tar=cur;
  curEl.value=cur; tarEl.value=tar;
 });
 applyTrainingDerivedLevels();
 updateTrainingNeeds();
}
function updateTrainingNeeds(){
 applyTrainingDerivedLevels();
 trainingData().forEach((x,i)=>{
  const max=Number(x.maxLevel||0);
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  const tarEl=document.querySelector(`.trainTar[data-i="${i}"]`);
  const needEl=document.querySelector(`.trainNeed[data-i="${i}"]`);
  if(!curEl||!tarEl||!needEl)return;
  const cur=Math.max(0,Math.min(max,intOf(curEl.value,0)));
  const tar=Math.max(cur,Math.min(max,intOf(tarEl.value,max)));
  needEl.textContent=fmt(trainingLevelNeed(x,cur,tar));
 });
 updateTrainingTotals();
}
// V832: 分類標題與頂端固定列的材料合計（依分類篩選）
function updateTrainingTotals(){
 const sticky=byId('trainSticky');if(!sticky)return;
 const filter=byId('trainGroupFilter')?.value||'';const all={},per={};
 trainingData().forEach((x,i)=>{
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`),tarEl=document.querySelector(`.trainTar[data-i="${i}"]`);if(!curEl||!tarEl)return;
  const max=Number(x.maxLevel||0),cur=Math.max(0,Math.min(max,intOf(curEl.value,0))),tar=Math.max(cur,Math.min(max,intOf(tarEl.value,max)));
  const need=trainingLevelNeed(x,cur,tar);if(!need)return;
  const g=trainingViewGroupValue(x.group||''),item=x.item||'材料';
  (per[g]??={})[item]=(per[g][item]||0)+need;
  if(!filter||filter===g)all[item]=(all[item]||0)+need;
 });
 const list=o=>Object.entries(o).map(([k,v])=>`${esc(k)} ×${fmt(v)}`).join('、');
 document.querySelectorAll('[data-group-sum]').forEach(el=>{const o=per[el.dataset.groupSum]||{};el.innerHTML=Object.keys(o).length?list(o):'已達目標';});
 const open=!!sticky.querySelector('details[open]'),n=Object.keys(all).length;
 sticky.innerHTML=`<details ${open?'open':''}><summary><b>${filter?esc(trainingGroupLabel(filter))+' ':''}需要材料合計</b><span>${n?n+' 種材料・點這裡'+(open?'收起':'展開'):'都已達目標階'}</span></summary>${n?`<div class="trainStickyList">${list(all)}</div>`:''}</details>`;
 sticky.querySelector('details').ontoggle=e=>{const sp=e.target.querySelector('summary span');if(sp&&n)sp.textContent=n+' 種材料・點這裡'+(e.target.open?'收起':'展開');};
}
function setTrainingCurrentZero(){
 trainingData().forEach((x,i)=>{
  if(x.inputMode==='derived')return;
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  if(curEl)curEl.value=0;
 });
 updateTrainingNeeds();
}
function setTrainingCurrentMax(){
 trainingData().forEach((x,i)=>{
  if(x.inputMode==='derived')return;
  const max=Number(x.maxLevel||0);
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  if(curEl)curEl.value=max;
 });
 updateTrainingNeeds();
}
function setTrainingAllMax(){setTrainingCurrentZero();}
function clearTrainingTargets(){setTrainingCurrentMax();}
function calcTraining(){
 window.v86LastView='jiang';
 clampTrainingInputs();
 const selectedGroup=byId('trainGroupFilter')?.value||'';
 const selectedGroups=trainingFilterGroups(selectedGroup);
 const effectOrder=(typeof TRAINING_DATA!=="undefined"&&TRAINING_DATA&&TRAINING_DATA.effectStatOrder)||[];
 const costByItem={};
 const gainByStat=Object.fromEntries(effectOrder.map(s=>[s,0]));
 const detail=[];
 const data=trainingData();
 for(let i=0;i<data.length;i++){
  const x=data[i];
  if(selectedGroups.length && !selectedGroups.includes(x.group))continue;
  const max=Number(x.maxLevel||0);
  const curEl=document.querySelector(`.trainCur[data-i="${i}"]`);
  const tarEl=document.querySelector(`.trainTar[data-i="${i}"]`);
  if(!curEl||!tarEl)continue;
  const cur=Math.max(0,Math.min(max,intOf(curEl.value,0)));
  const tar=Math.max(cur,Math.min(max,intOf(tarEl.value,max)));
  if(tar<=cur)continue;
  const cost=trainingLevelNeed(x,cur,tar);
  if(cost && !x.excludeFromItemSummary){costByItem[x.item||'材料']=(costByItem[x.item||'材料']||0)+cost;}
  const curEff=(x.effectsByLevel||[])[cur]||{};
  const tarEff=(x.effectsByLevel||[])[tar]||{};
  const gains={};
  const keys=new Set([...Object.keys(curEff),...Object.keys(tarEff),...(x.effectStats||[])]);
  keys.forEach(k=>{const v=Number(tarEff[k]||0)-Number(curEff[k]||0); if(v){gains[k]=v; gainByStat[k]=(gainByStat[k]||0)+v;}});
  detail.push({name:trainingDisplayName(x.name||''), group:x.group||'', subGroup:x.subGroup||'', item:x.item||'', cur, tar, cost, gains, note:appendTrainingNote(x), noCost:!!x.excludeFromItemSummary});
 }
 const costRows=sortMaterialEntries(Object.entries(costByItem)).map(([item,n])=>`<tr><td>${esc(item)}</td><td>${fmt(n)}</td></tr>`).join('');
 const allStats=[...effectOrder,...Object.keys(gainByStat).filter(s=>!effectOrder.includes(s))];
 const gainRows=allStats.filter(s=>gainByStat[s]).map(s=>`<tr><td>${esc(trainingDisplayName(s))}</td><td>+${fmt(gainByStat[s])}</td></tr>`).join('');
 const detailRows=detail.sort((a,b)=>trainingGroupRank(a.group)-trainingGroupRank(b.group)||trainingElementRank(a.item+a.name)-trainingElementRank(b.item+b.name)||a.name.localeCompare(b.name,'zh-Hant')).map(d=>{
  const gainText=Object.entries(d.gains).map(([k,v])=>`${trainingDisplayName(k)}+${fmt(v)}`).join('、')||'-';
  const sub=d.subGroup?` / ${d.subGroup}`:'';
  const materialText=d.noCost?'不列入材料統計':`${d.item} x ${fmt(d.cost)}`;
  return `<tr><td><b>${esc(d.name)}</b><div class="rSub">${esc(trainingGroupLabel(d.group)+sub)}</div>${d.note?`<div class="rSub">${esc(d.note)}</div>`:''}</td><td>${d.cur} → ${d.tar}</td><td>${esc(materialText)}</td><td>${esc(gainText)}</td></tr>`;
 }).join('');
 const title=selectedGroup?`計算結果：${esc(trainingGroupLabel(selectedGroup))}`:'計算結果';
 byId('trainingResult').innerHTML=`<h3>${title}</h3>
 ${detail.length?'':'<div class="empty">目前沒有選擇要提升的項目，請調整目標階後再計算。</div>'}
 ${costRows?`<h3>材料總計</h3><div class="tableWrap"><table><thead><tr><th>材料</th><th>數量</th></tr></thead><tbody>${costRows}</tbody></table></div>`:''}
 ${gainRows?`<h3>增加能力</h3><div class="tableWrap"><table><thead><tr><th>能力</th><th>增加值</th></tr></thead><tbody>${gainRows}</tbody></table></div>`:''}
 ${detailRows?`<h3>明細</h3><div class="tableWrap"><table><thead><tr><th>項目</th><th>階數</th><th>材料</th><th>增加能力</th></tr></thead><tbody>${detailRows}</tbody></table></div>`:''}`;
 const wrap=byId('trainingResultWrap'); if(wrap)wrap.style.display='block';
 byId('trainingResult').scrollIntoView({behavior:'smooth',block:'start'});
}
function clearSearchStateForReturn(view){
 if(view==='reverse'){
  window.v86ReverseQ='';
 }
}
function goBackToPrevious(targetView){
 if(window.SZO_DETAIL_NAV?.back())return;
 const v=targetView||window.v86LastView||currentView||'home';
 if(v==='monster'){
  try{history.replaceState(history.state,'',location.pathname+location.search);}catch(e){}
 }
 if(v==='item'){
  openItemMenuOnly();
  ensureItemPageLoaded().then(()=>renderItemPage('item')).then(()=>{
   closeDrawer();
   window.scrollTo({top:0,behavior:'smooth'});
  });
 }
 else if(v==='reverse')setView('reverse');
 else if(v==='monster')setView('monster');
 else if(v==='collect'){
  showPageLoading(viewLoadingLabel('collect'));
  ensureCollectPageLoaded().then(()=>{
   const kind=window.SZO_COLLECT_ACTIVE||'menu';
   if(typeof renderCollectBookPage==='function')renderCollectBookPage(kind);
  });
 }
 else if(v==='jiang')setView('jiang');
 else setView('home');
}
window.addEventListener('popstate',event=>{if(!window.SZO_DETAIL_NAV?.pop(event))goBackToPrevious();});
// V897: 網站已開著時在同一分頁貼上分享連結，只有 # 後面改變、頁面不會重新載入 → 照新網址打開那一頁（怪物、道具、地圖…）
window.addEventListener('hashchange',()=>{szoOpenRoute();});


function backLabelFor(view){
 if(view==='monster')return '返回怪物、封獸查詢';
 if(view==='item')return '返回道具查詢';
 if(view==='reverse')return '返回道具反查';
 if(view==='shop')return '返回商店販賣資訊';
 if(view==='mall')return '返回神州商城';
 if(view==='worldmap')return '返回全地圖導覽';
 if(view==='downloads')return '返回工具下載區';
 if(view==='jiang')return '返回角色養成試算';
 return '返回首頁';
}
function backButtonHTML(view){
 return `<button class="backBtn" onclick="goBackToPrevious('${view||''}')">← ${esc(backLabelFor(view||window.v86LastView||currentView))}</button>`;
}

function initEvents(){
 byId('openMenuBtn').onclick=openDrawer;byId('closeMenuBtn').onclick=closeDrawer;byId('backdrop').onclick=closeDrawer;
 document.addEventListener('change',e=>{if(e.target.classList&&e.target.classList.contains('jsSupportName'))updateSupportOptions(); if(e.target.classList&&(e.target.classList.contains('trainCur')||e.target.classList.contains('trainTar'))){clampTrainingInputs(); updateTrainingNeeds();}});
document.addEventListener('click',e=>{const v=e.target.closest('[data-view]')?.dataset.view;if(v){setView(v);}const o=e.target.closest('[data-open]')?.dataset.open;if(o){setView(o);if(window.innerWidth<980)openDrawer()}const jo=e.target.closest('[data-jiang-open]')?.dataset.jiangOpen;if(jo){setJiang(jo)}const io=e.target.closest('[data-item-open]')?.dataset.itemOpen;if(io){setItemSub(io)}const co=e.target.closest('[data-collect-open]')?.dataset.collectOpen;if(co){showPageLoading('武冠收錄資料');ensureCollectPageLoaded().then(()=>{if(typeof renderCollectBookPage==='function')renderCollectBookPage(co);});}const jk=e.target.closest('[data-jiang]')?.dataset.jiang;if(jk)setJiang(jk);const mid=e.target.closest('[data-monster]')?.dataset.monster;if(mid){e.preventDefault();e.stopPropagation();showMonster(mid);return;}const iid=e.target.closest('[data-item]')?.dataset.item;if(iid)showItem(iid);const rid=e.target.closest('[data-rev]')?.dataset.rev;if(rid)showReverse(rid);const rr=e.target.closest('[data-reverse-item]')?.dataset.reverseItem;if(rr)showReverse(rr);const equid=e.target.closest('[data-eq-uid]')?.dataset.eqUid;if(equid){openEquipmentSim(equid);}const eg=e.target.closest('[data-eq-group]')?.dataset.eqGroup;if(eg){eqRenderPreview();}const er=e.target.closest('[data-eq-recipe]')?.dataset.eqRecipe;if(er){eqToggleRecipe(er);}const esr=e.target.closest('[data-eq-sim-recipe]')?.dataset.eqSimRecipe;if(esr){eqSimToggleRecipe(esr);}if(e.target.classList&&e.target.classList.contains('jsSupportName'))updateSupportOptions();if(e.target.id==='calcSupport')calcSupport();if(e.target.id==='calcCompare')calcCompare();if(e.target.id==='calcStars')calcStars();if(e.target.id==='calcNeeds')calcNeeds();if(e.target.id==='calcStarAura')calcStarAura();if(e.target.id==='calcExpNeed')calcExpNeed();if(e.target.id==='calcEatPill')calcEatPill();if(e.target.id==='calcTraining')calcTraining();if(e.target.id==='eqShowMaterials')showEquipmentMaterials();if(e.target.id==='eqBackToSim')eqRenderPreview();if(e.target.id==='eqBackToList')renderEquipmentCompoundPage();if(e.target.id==='eqOpenRandom')renderEquipmentRandomPage();if(e.target.id==='eqSimOnce'){eqRandomOnce();renderEquipmentRandomPage(true);}if(e.target.id==='eqSimClear'){const keep=Object.assign({},eqState.simSelectedRecipes||{});eqResetRandom(false);eqState.simSelectedRecipes=keep;renderEquipmentRandomPage(true);}if(e.target.id==='trainCurrentZero'||e.target.id==='trainAllMax')setTrainingCurrentZero();if(e.target.id==='trainCurrentMax'||e.target.id==='trainClear')setTrainingCurrentMax();const et=e.target.closest('[data-exp-tab]');if(et){document.querySelectorAll('.calcTab').forEach(b=>b.classList.remove('active'));et.classList.add('active');byId('expTabNeed').style.display=et.dataset.expTab==='need'?'block':'none';byId('expTabEat').style.display=et.dataset.expTab==='eat'?'block':'none';}});
 ['monsterQ','monsterMin','monsterMax'].forEach(id=>{const el=byId(id); if(el)el.addEventListener('input',searchMonsters);});
 
 
 document.addEventListener('input',e=>{if(e.target.classList&&(e.target.classList.contains('trainCur')||e.target.classList.contains('trainTar'))){updateTrainingNeeds();} if(e.target.id==='eqQ'){eqState.q=e.target.value;eqRefreshList();} if(e.target.classList&&e.target.classList.contains('eqRecipeCount')){eqSetRecipeCount(e.target.dataset.eqRecipeCount,e.target.value);}
 if(['monsterQMain','monsterMinMain','monsterMaxMain','monsterRaceMain','monsterSubtypeMain'].includes(e.target.id))searchMonstersMain();if(['itemQ','itemMin','itemMax'].includes(e.target.id))searchItems();if(e.target.id==='reverseQ')searchReverseItems();});
 document.addEventListener('change',e=>{if(e.target.id==='itemType')searchItems();if(e.target.id==='trainGroupFilter')filterTrainingRows();if(['eqMain','eqSeries','eqTier','eqType'].includes(e.target.id)){eqState[e.target.id.replace('eq','').toLowerCase()]=e.target.value; if(e.target.id==='eqMain'){eqState.series='';eqState.tier='';eqState.type='';} if(e.target.id==='eqSeries'){eqState.tier='';eqState.type='';} if(e.target.id==='eqTier'){eqState.type='';} eqState.uid='';eqState.recipeId='';renderEquipmentCompoundPage();} if(e.target.id==='eqSelect'){openEquipmentSim(e.target.value);} if(e.target.matches('[data-eq-recipe-select]')&&e.target.value){eqAddRecipe(e.target.value);} if(e.target.matches('[data-eq-sim-recipe-select]')&&e.target.value){eqSimAddRecipe(e.target.value);}});
 document.addEventListener('click',e=>{const tab=e.target.closest('[data-item-tab]')?.dataset.itemTab;if(tab){renderItemPage(tab);}});
 byId('manualFiles').addEventListener('change',async e=>{alert('這個版本目前不需要手動載入檔案。');});
}
function initAuth(){ if(!AUTH_REQUIRED)return true; try{const key=localStorage.getItem('combined_manual_tool_license_key'); if(key&&typeof validateLicenseKey==='function'){validateLicenseKey(key);return true}}catch(e){} byId('mainShell').style.display='none';byId('licenseModal').style.display='flex';return false}
async function init(){
 initEvents();
 adoptPreloadedMonsterBundle();
 // V959：重新整理在某一頁時不先畫首頁（之前會閃一下首頁），直接開那一頁；開不起來才回首頁
 const routed=/^#\/(?!home(?:$|\/))[^/]+/.test(location.hash||'');
 if(!routed)renderHome();
 const ok=initAuth();
 if(ok!==false&&routed){Promise.resolve().then(szoOpenRoute).catch(()=>{}).finally(()=>{if(byId('reader')?.querySelector('.routeLoading'))renderHome();});}
 else if(routed)renderHome();
}
window.SZOAppInit = init;
