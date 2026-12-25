// V256: clean item/reverse pages, latest item list, and bundle self-loading.
let itemOptionalRefreshPromise=null;
let itemSeriesMapCache=null;
let itemSeriesOptionsCache=null;
let itemKindOptionsCache=null;
let itemSeriesRefreshPromise=null;

function itemTypeName(t){return ITEM_TYPE_MAP[String(t||'').trim()]||''}

function itemKind(it){
 const candidates=[it.Kind,it.kind,it.RaceKind,it.Race,it.TargetRace,it.TargetKind].filter(v=>v!==undefined&&String(v).trim()!=='');
 for(const v of candidates){
  const h=normHex(v);
  if(h&&h!=='0x00000000'){
   const n=raceName(h);
   if(n)return n;
  }
 }
 return '';
}

function itemRemovesStatus(it){return String(it?.StatusParam||'').split(/[,\s;]+/).includes('EFFECT_REMOVE');}

function itemStatusEntries(it){
 const entries=String(it?.ExtraStatus||'').split(/[,\s;]+/).filter(x=>x&&x!=='0').map(id=>({id,remove:itemRemovesStatus(it)}));
 for(const entry of window.SZO_ITEM_BUFFS?.specialById?.[String(it?.ID||it?.id)]||[]){
  const [action,id]=entry.key.split(':');
  const remove=action==='remove';
  if(!entries.some(e=>e.id===id&&e.remove===remove))entries.push({id,remove,label:entry.label});
 }
 return entries;
}
function itemStatus(it){
 return [...new Set(itemStatusEntries(it).map(e=>e.label||((e.remove?'解除':'')+(statusName(e.id)||magicName(e.id)||`StatusID:${e.id}`))))].join('、');
}
function itemDetailRows(it){
 const rows=[];
 const gem=window.SZO_JEWELS?.gems?.[String(it.ID)];
 if(gem){
  rows.push(['寶石形狀',['','圓弧','三角','四方','五稜','六緯'][Number(gem.Shape)]],['寶石品級',gem.Grade]);
  for(const [key,label] of [['Base_HP','生命'],['Base_MP','精力'],['Base_Con','體魄'],['Base_Str','力量'],['Base_Int','智慧'],['Base_Dex','敏捷'],['Extra_Def','防禦'],['Magic_Att','術攻'],['Magic_Def','術防']])if(Number(gem[key]))rows.push([label,'+'+gem[key]]);
  if(Number(gem.Grade)>6)rows.push(['開放狀態','資料預載；本次最高開放品級 6']);
 }
 for(const k of ITEM_DETAIL_ORDER){
  if(k==='DamageMin'&&ITEM_DETAIL_ORDER.includes('DamageMax')&&it.DamageMin!==undefined&&it.DamageMax!==undefined){
   rows.push([window.SZO_DISPLAY.label('Damage'),`${it.DamageMin}-${it.DamageMax}`]);
   continue;
  }
  if(k==='DamageMax'&&ITEM_DETAIL_ORDER.includes('DamageMin')&&it.DamageMin!==undefined&&it.DamageMax!==undefined)continue;
  if(k==='Damage'){
   if(it.DamageMin||it.DamageMax)rows.push([window.SZO_DISPLAY.label('Damage'),`${it.DamageMin||''}~${it.DamageMax||''}`]);
   continue;
  }
  if(k==='Type'){
   const typeName=itemTypeName(it.Type)||it.Type;
   if(typeName)rows.push([window.SZO_DISPLAY.label('Type'),typeName]);
   continue;
  }
  if(k==='Kind'){
   const kindName=itemKind(it);
   if(kindName)rows.push([window.SZO_DISPLAY.label('Kind'),kindName]);
   continue;
  }
  if(k==='ExtraStatus'){
   const st=itemStatus(it);
   if(st)rows.push([window.SZO_DISPLAY.label(itemRemovesStatus(it)?'RemoveStatus':'ExtraStatus'),st]);
   continue;
  }
  if(k in it&&String(it[k]??'').trim()!==''){
   let value=window.SZO_DISPLAY.value(k,it[k]);
   if((k==='HP'||k==='MP')&&['AFFECT_MAX_RATIO','AFFECT_RATIO'].includes(it[k+'Flag'])&&!value.endsWith('%'))value+='%';
   rows.push([window.SZO_DISPLAY.label(k,ITEM_DETAIL_RENAME[k]||k),value]);
  }
 }
 if(window.SZO_DISPLAY.itemVisible.includes('Help')&&it.Help)rows.push([window.SZO_DISPLAY.label('Help'),it.Help]);
 return gem?rows.filter((row,index)=>rows.findIndex(other=>other[0]===row[0])===index):rows;
}

function itemAbilityFields(it){
 const abilityKeys=new Set(['CLevel','HP','MP','Con','Str','Int','Dex','ExtraDef','Damage','MagicAttack','MagicDef','IceDef','FireDef','LightningDef','DarkDef','ParalysisRes','PosionRes','BlindRes','SilentRes','Value']);
 return itemDetailRows(it).filter(([label])=>{
  const reverse=Object.entries(ITEM_DETAIL_RENAME).find(([,v])=>v===label)?.[0];
  if(label===window.SZO_DISPLAY.label('Damage'))return true;
  return abilityKeys.has(reverse||label);
 });
}

function itemSearchText(it){
 return `${nameOf(it)} ${it.ID||''} ${it.Level||''} ${it.Type||''} ${itemTypeName(it.Type)} ${itemKind(it)} ${it.Help||''}`.toLowerCase();
}

function uniqText(arr){
 return [...new Set((arr||[]).map(v=>String(v??'').trim()).filter(Boolean))];
}

function optionHtml(values,selected,label){
 return `<option value="">${esc(label)}</option>`+(values||[]).map(v=>`<option value="${esc(v)}" ${String(v)===String(selected||'')?'selected':''}>${esc(v)}</option>`).join('');
}

function itemEquipmentRows(){
 try{
  if(typeof eqEquipList==='function')return (eqEquipList()||[]).filter(Boolean);
  if(typeof eqData==='function')return ((eqData().equipment)||[]).filter(Boolean);
 }catch(e){}
 try{return ((typeof EQUIP_COMPOUND_DATA!=='undefined'&&EQUIP_COMPOUND_DATA&&EQUIP_COMPOUND_DATA.equipment)||[]).filter(Boolean)}catch(e){}
 return [];
}

function itemEquipmentId(eq){
 return String(eq?.item_id||eq?.Item||eq?.ID||'').trim();
}

function itemEquipmentSeries(eq){
 return String(eq?.series_group||eq?.series||'').trim();
}

function itemSeriesLabel(series){
 const raw=String(series||'').trim();
 if(!raw)return '';
 return raw.replace(/\(.+\)$/,'');
}

function itemSeriesMap(){
 if(itemSeriesMapCache)return itemSeriesMapCache;
 const bundle=window.SZO_DATA_BUNDLES&&window.SZO_DATA_BUNDLES.item_series;
 if(bundle&&bundle.byId){
  const map=new Map();
  Object.entries(bundle.byId).forEach(([id,list])=>{
   map.set(String(id),new Set((Array.isArray(list)?list:[]).map(itemSeriesLabel).filter(Boolean)));
  });
  itemSeriesMapCache=map;
  return itemSeriesMapCache;
 }
 const map=new Map();
 for(const eq of itemEquipmentRows()){
  const id=itemEquipmentId(eq);
  const series=itemSeriesLabel(itemEquipmentSeries(eq));
  if(!id||!series)continue;
  if(!map.has(id))map.set(id,new Set());
  map.get(id).add(series);
 }
 itemSeriesMapCache=map;
 return itemSeriesMapCache;
}

function resetItemSeriesCache(){
 itemSeriesMapCache=null;
 itemSeriesOptionsCache=null;
}

function itemKindBundle(){
 return window.SZO_DATA_BUNDLES&&window.SZO_DATA_BUNDLES.item_kind;
}

function itemKindOptions(){
 if(itemKindOptionsCache)return itemKindOptionsCache;
 const bundle=itemKindBundle();
 if(bundle&&Array.isArray(bundle.kinds)){
  itemKindOptionsCache=uniqText(bundle.kinds);
  return itemKindOptionsCache;
 }
 itemKindOptionsCache=uniqText((items||[]).map(it=>itemKind(it))).sort((a,b)=>a.localeCompare(b,'zh-Hant'));
 return itemKindOptionsCache;
}

function itemMatchesKind(it,kind){
 if(!kind)return true;
 const id=String(it?.ID||it?.id||'').trim();
 const bundle=itemKindBundle();
 if(bundle&&bundle.byId&&id)return bundle.byId[id]===kind;
 return itemKind(it)===kind;
}

function refreshAvailableItemKinds(rows){
 const select=byId('itemKind');
 if(!select)return window.v110ItemKind||'';
 const selected=window.v110ItemKind||'';
 const kinds=itemKindOptions().filter(kind=>!rows||rows.some(it=>itemMatchesKind(it,kind)));
 select.innerHTML=optionHtml(kinds,kinds.includes(selected)?selected:'','全部專剋');
 window.v110ItemKind=select.value;
 return select.value;
}

function itemSeriesOptions(){
 if(itemSeriesOptionsCache)return itemSeriesOptionsCache;
 const bundle=window.SZO_DATA_BUNDLES&&window.SZO_DATA_BUNDLES.item_series;
 if(bundle&&Array.isArray(bundle.series)){
  itemSeriesOptionsCache=uniqText(bundle.series);
  return itemSeriesOptionsCache;
 }
 const preferred=['職業裝','世貿裝','特仕裝','五佐','五絕','掉寶','經驗','仙器'];
 const rawSeries=uniqText(itemEquipmentRows().map(eq=>itemSeriesLabel(itemEquipmentSeries(eq))));
 itemSeriesOptionsCache=rawSeries.sort((a,b)=>{
  const ia=preferred.indexOf(a),ib=preferred.indexOf(b);
  if(ia>=0||ib>=0)return (ia>=0?ia:999)-(ib>=0?ib:999);
  return a.localeCompare(b,'zh-Hant');
 });
 return itemSeriesOptionsCache;
}

function fillItemAdvancedFilters(){
 const typeSel=byId('itemType');
 if(typeSel){
  typeSel.innerHTML='<option value="">全部類型</option>'+Object.entries(ITEM_TYPE_MAP||{}).map(([k,v])=>`<option value="${esc(k)}">${esc(v)}</option>`).join('');
  typeSel.value=window.v86ItemType||'';
 }
 const kindSel=byId('itemKind');
 if(kindSel){
  const kinds=itemKindOptions();
  kindSel.innerHTML=optionHtml(kinds,window.v110ItemKind||'','全部專剋');
 }
 const seriesSel=byId('itemEqSeries');
 if(seriesSel){
  const series=itemSeriesOptions();
  seriesSel.innerHTML=optionHtml(series,window.v110ItemEqSeries||'',series.length?'全部系列':'系列載入中');
 }
 window.SZO_ITEM_TAXONOMY?.refresh();
}

function itemMatchesSeries(it,series){
 if(!series)return true;
 const map=itemSeriesMap();
 const hit=map.get(String(it?.ID||'').trim());
 return !!(hit&&hit.has(series));
}

function refreshItemSeriesWhenReady(){
 const seriesSel=byId('itemEqSeries');
 if(!seriesSel||itemSeriesRefreshPromise)return;
 if(window.SZO_DATA_BUNDLES&&window.SZO_DATA_BUNDLES.item_series){
  resetItemSeriesCache();
  fillItemAdvancedFilters();
  searchItems();
  return;
 }
 if(typeof ensureCompoundDataLoaded!=='function')return;
 itemSeriesRefreshPromise=ensureCompoundDataLoaded().then(ok=>{
  if(!ok||!byId('itemEqSeries'))return;
  resetItemSeriesCache();
  fillItemAdvancedFilters();
  searchItems();
 }).finally(()=>{
  itemSeriesRefreshPromise=null;
 });
}
window.refreshItemSeriesWhenReady=refreshItemSeriesWhenReady;

function hasItemData(){
 return (Array.isArray(window.items)&&window.items.length)||(window.SZO_DATA&&Array.isArray(window.SZO_DATA.items)&&window.SZO_DATA.items.length);
}
function itemSearchIndexRows(){
 const bundles=window.SZO_DATA_BUNDLES||{};
 const data=bundles.search_items||bundles.search_index;
 return data&&Array.isArray(data.items)?data.items:[];
}
function hasItemSearchIndex(){return itemSearchIndexRows().length>0}
function itemIndexTypeName(row){return itemTypeName(row.type)||row.type||''}
function itemIndexSearchText(row){return `${row.name||''} ${row.id||''} ${row.level||''} ${row.type||''} ${itemIndexTypeName(row)}`.toLowerCase()}
function filterItemIndexList(q,type,min,max,series,kind,ignoreUnit=false){
 const qText=(q||'').trim().toLowerCase();
 const minLv=min?intOf(min):null;
 const maxLv=max?intOf(max):null;
 const rows=itemSearchIndexRows().filter(it=>
  (!window.SZO_ITEM_TAXONOMY||window.SZO_ITEM_TAXONOMY.matches(it,ignoreUnit))&&
  (!qText||itemIndexSearchText(it).includes(qText))&&
  (!type||it.type===type)&&
  (minLv===null||intOf(it.level)>=minLv)&&
  (maxLv===null||intOf(it.level)<=maxLv)&&
  (!series||itemMatchesSeries({ID:it.id},series))&&
  itemMatchesKind({ID:it.id},kind)
 );
 return window.SZO_ITEM_TAXONOMY&&!ignoreUnit?window.SZO_ITEM_TAXONOMY.sort(rows):rows;
}
function itemIndexResultsHTML(arr){
 return arr.map(it=>`<button class="resultItem" data-item="${esc(it.id)}"><div class="rName">${esc(it.name)}</div><div class="rSub">${Number(it.level)?'Lv.'+esc(it.level)+' / ':''}${esc(itemIndexTypeName(it))} / ID ${esc(it.id||'')}</div></button>`).join('')||'<div class="muted">找不到符合條件的道具。</div>';
}

function itemThumbHTML(it){const src=window.SZO_ASSET_MEDIA&&window.SZO_ASSET_MEDIA.itemIconSrc(it);return window.SZO_ASSET_MEDIA?window.SZO_ASSET_MEDIA.img(src,nameOf(it)||it.name,'assetThumb itemThumb'):''}
function startItemFullDataLoad(){
 if(hasItemData())return;
 const loader=typeof window.ensureItemDataLoaded==='function'?window.ensureItemDataLoaded:window.ensureLookupDataLoaded;
 if(typeof loader!=='function')return;
 loader().then(ok=>{
  if(!ok)return;
  if(byId('itemLatestList'))byId('itemLatestList').innerHTML=latestItemsHTML();
  if(byId('itemResults'))searchItems();
 });
}

function hasReverseData(){
 const d=window.SZO_DATA||{};
 return (d.dropReverse&&Object.keys(d.dropReverse).length)||(window.dropReverse&&Object.keys(window.dropReverse).length);
}
function hasReverseSearchData(){
 return hasItemSearchIndex() || hasItemData();
}

async function ensureReverseBundlesLoaded(){
 if(hasReverseSearchData())return true;
 try{
   if(typeof loadDataBundle==='function'){
    const searchData=await loadDataBundle('search_items');
    if(searchData&&Array.isArray(searchData.items)&&searchData.items.length)return true;
    const itemData=await loadDataBundle('items');
    if(Array.isArray(itemData)&&itemData.length){
     items=itemData;
     itemIndex={};
     for(const it of items)itemIndex[String(it.ID).trim()]=it;
     if(typeof window.SZO_SYNC_DATA==='function')window.SZO_SYNC_DATA();
     return true;
    }
   }
  }catch(e){console.warn('ensureReverseBundlesLoaded failed',e)}
 return hasReverseSearchData();
}

function ensureItemOptionalData(id){
 if(itemOptionalRefreshPromise)return itemOptionalRefreshPromise;
 if((statusIndex&&Object.keys(statusIndex).length)&&(magicIndex&&Object.keys(magicIndex).length))return Promise.resolve(true);
 if(typeof loadDataBundle!=='function')return Promise.resolve(false);
 itemOptionalRefreshPromise=Promise.allSettled([
  loadDataBundle('status').then(data=>{if(Array.isArray(data))statuses=data;}),
  loadDataBundle('magic').then(data=>{if(Array.isArray(data))magics=data;})
 ]).then(()=>{
  statusIndex={};magicIndex={};
  for(const s of statuses||[])statusIndex[String(intOf(s.ID))]=s;
  for(const m of magics||[])magicIndex[String(m.ID).trim()]=m;
  try{if(typeof SZO_SYNC_DATA==='function')SZO_SYNC_DATA();}catch(e){}
  itemOptionalRefreshPromise=null;
  if(id&&location.hash==='#item-'+id)showItem(id,true);
  return true;
 }).catch(()=>{itemOptionalRefreshPromise=null;return false;});
 return itemOptionalRefreshPromise;
}

function latestItemsHTML(limit=320){
 if(!hasItemData())return '<div class="muted">資料載入中，請稍等。</div>';
 return (items||[]).slice().reverse().slice(0,limit).map(it=>`<button type="button" class="resultItem withAsset" data-item="${esc(it.ID)}">${itemThumbHTML(it)}<span class="resultText"><div class="rName">${esc(nameOf(it))}</div><div class="rSub">${Number(it.Level)?'Lv.'+esc(it.Level)+' / ':''}${esc(itemTypeName(it.Type)||it.Type||'')} / ID ${esc(it.ID||'')}</div></span></button>`).join('');
}

async function renderItemPage(tab='item'){
 const activeItem=tab==='item';
 const activeReverse=tab==='reverse';
 if(tab==='compound'){
  if(typeof showPageLoading==='function')showPageLoading('常用配方合成模擬');
  else byId('reader').innerHTML='<section class="card pageLoadingCard"><h1>常用配方合成模擬讀取中</h1><div class="muted">正在載入配方與裝備資料，請稍等。</div></section>';
  if(typeof ensureCompoundDataLoaded==='function'){
   const ok=await ensureCompoundDataLoaded();
   if(!ok)return;
  }
  renderEquipmentCompoundPage();
  return;
 }
 byId('reader').innerHTML=activeItem?`<section class="card latestSearchPage itemAdvancedSearchPage"><h1>道具查詢</h1>
  <div class="latestQueryLayout">
    <div class="latestMainPane">
      <div class="kvGrid">
        <div class="kv"><div class="k">道具名稱 / ID / 類型</div><div class="v"><input id="itemQ" placeholder="例如：經驗丹、藥草、277、火傷" value="${esc(window.v86ItemQ||'')}" oninput="searchItems()"></div></div>
        <div class="kv"><div class="k">大類</div><div class="v"><select id="itemCategory" aria-label="大類" onchange="SZO_ITEM_TAXONOMY.categoryChanged()"></select></div></div>
        <div class="kv" hidden><div class="k">用途</div><div class="v"><select id="itemMode" onchange="SZO_ITEM_TAXONOMY.modeChanged()"></select></div></div>
        <div class="kv" hidden><div class="k">增益效果</div><div class="v"><select id="itemBuffEffect" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv" hidden><div class="k">效果單位</div><div class="v"><select id="itemBuffUnit" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv" hidden><div class="k">使用對象</div><div class="v"><select id="itemBuffTarget" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv"><div class="k">系列</div><div class="v"><select id="itemFamily" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv"><div class="k">細分類 / 武匣</div><div class="v"><select id="itemCollection" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv"><div class="k">職業／特仕系列</div><div class="v"><select id="itemProfession" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
        <div class="kv"><div class="k">類型</div><div class="v"><select id="itemType" onchange="searchItems()"></select></div></div>
        <div class="kv"><div class="k">最低 Lv</div><div class="v"><input id="itemMin" type="number" inputmode="numeric" aria-label="最低 Lv" value="${esc(window.v86ItemMin||'')}" oninput="searchItems()"></div></div>
        <div class="kv"><div class="k">最高 Lv</div><div class="v"><input id="itemMax" type="number" inputmode="numeric" aria-label="最高 Lv" value="${esc(window.v86ItemMax||'')}" oninput="searchItems()"></div></div>
        <div class="kv"><div class="k">專剋屬性</div><div class="v"><select id="itemKind" onchange="searchItems()"></select></div></div>
        <div class="kv"><div class="k">特殊效果</div><div class="v"><select id="itemSpecial" onchange="SZO_ITEM_TAXONOMY.changed()"></select></div></div>
      </div>
      <div class="itemFilterActions"><button type="button" data-equipment-compare>裝備比較</button><button type="button" onclick="clearItemSearchFilters()">清空篩選</button></div>
      <div class="results" id="itemResults"></div>
    </div>
    <aside class="latestSidePane">
      <div class="latestSideTitle">最新道具清單</div>
      <div class="latestSideHint">依 ITEM.INI 原始順序反向顯示，越新的道具越上面。</div>
      <div class="latestList" id="itemLatestList">${latestItemsHTML()}</div>
    </aside>
  </div>
 </section>`:`<section class="card"><h1>掉落反查</h1>
  <div class="kvGrid"><div class="kv"><div class="k">輸入道具名稱</div><div class="v"><input id="reverseQ" placeholder="例如：獄魔灼血、30200" value="${esc(window.v86ReverseQ||'')}" oninput="searchReverseItems()"></div></div></div>
  <div class="results" id="reverseResults"></div>
 </section>`;
 fillItemAdvancedFilters();
 if(activeItem)window.SZO_ITEM_FILTER_SEARCH?.enhance();
 if(activeItem){
  startItemFullDataLoad();
  if(hasItemData()||hasItemSearchIndex())searchItems();
  else{
   byId('itemResults').innerHTML='<div class="muted">資料載入中，請稍等。</div>';
   const loader=typeof window.ensureItemSearchIndexLoaded==='function'?window.ensureItemSearchIndexLoaded:(typeof window.ensureSearchIndexLoaded==='function'?window.ensureSearchIndexLoaded:window.ensureLookupDataLoaded);
   if(typeof loader==='function')loader().then(ok=>{if(ok)renderItemPage('item');else byId('itemResults').innerHTML='<div class="empty">?????????</div>';});
  }
  }else if(activeReverse){
   if(hasReverseSearchData())searchReverseItems();
  else{
   byId('reverseResults').innerHTML='<div class="muted">資料載入中，請稍等。</div>';
   ensureReverseBundlesLoaded().then(ok=>{if(ok)searchReverseItems();else byId('reverseResults').innerHTML='<div class="empty">反查資料載入失敗。</div>';});
  }
 }
}

function openItemMenuOnly(){
 currentView='item';
 document.querySelectorAll('.navBtn[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view==='item'));
 document.querySelectorAll('.formBox').forEach(f=>f.classList.remove('active'));
 byId('itemForm')?.classList.add('active');
 byId('reader').innerHTML='';
}

async function setItemSub(kind){
 openItemMenuOnly();
 if(kind==='item'){await renderItemPage('item');closeDrawer();window.scrollTo({top:0,behavior:'smooth'});}
 if(kind==='reverse'){await renderItemPage('reverse');closeDrawer();window.scrollTo({top:0,behavior:'smooth'});}
 if(kind==='compound'){await renderItemPage('compound');closeDrawer();window.scrollTo({top:0,behavior:'smooth'});}
}

function searchItems(){
 const itemQ=byId('itemQ'); if(!itemQ)return;
 window.v86ItemQ=itemQ.value;
 window.v86ItemType=byId('itemType')?.value||'';
 window.v86ItemMin=byId('itemMin')?.value||'';
 window.v86ItemMax=byId('itemMax')?.value||'';
 window.v110ItemEqSeries=byId('itemEqSeries')?.value||'';
 window.v110ItemKind=byId('itemKind')?.value||'';
 const q=itemQ.value.trim().toLowerCase();
 const type=window.v86ItemType;
 const min=window.v86ItemMin?intOf(window.v86ItemMin):null;
 const max=window.v86ItemMax?intOf(window.v86ItemMax):null;
 const series=window.v110ItemEqSeries;
 const kind=window.v110ItemKind;
 const box=byId('itemResults'); if(!box)return;
 if(!hasItemData()&&!hasItemSearchIndex()){box.innerHTML='<div class="muted">資料載入中，請稍等。</div>';return;}
 if(!(q||type||window.v86ItemMin||window.v86ItemMax||series||kind||window.SZO_ITEM_TAXONOMY?.active())){refreshAvailableItemKinds(null);box.innerHTML='';return;}
 if(!hasItemData()){
  const unitCandidates=filterItemIndexList(q,type,window.v86ItemMin,window.v86ItemMax,series,'',true);
  window.SZO_ITEM_TAXONOMY?.refreshUnits(unitCandidates);
  const candidates=unitCandidates.filter(it=>!window.SZO_ITEM_TAXONOMY||window.SZO_ITEM_TAXONOMY.matches(it));
  const availableKind=refreshAvailableItemKinds(candidates);
  const filtered=candidates.filter(it=>itemMatchesKind(it,availableKind));
  renderItemSearchResults(window.SZO_ITEM_TAXONOMY?window.SZO_ITEM_TAXONOMY.sort(filtered):filtered,true);
  return;
 }
 const arr=items.filter(it=>
  (!window.SZO_ITEM_TAXONOMY||window.SZO_ITEM_TAXONOMY.matches(it,true))&&
  (!q||itemSearchText(it).includes(q))&&
  (!type||it.Type===type)&&
  (min===null||intOf(it.Level)>=min)&&
  (max===null||intOf(it.Level)<=max)&&
  itemMatchesSeries(it,series)
 );
 window.SZO_ITEM_TAXONOMY?.refreshUnits(arr);
 const unitRows=arr.filter(it=>!window.SZO_ITEM_TAXONOMY||window.SZO_ITEM_TAXONOMY.matches(it));
 const availableKind=refreshAvailableItemKinds(unitRows);
 const filtered=unitRows.filter(it=>itemMatchesKind(it,availableKind));
 renderItemSearchResults(window.SZO_ITEM_TAXONOMY?window.SZO_ITEM_TAXONOMY.sort(filtered):filtered,false);
}
// V787: up to three headline numbers on each search result — attributes first (力量、靈敏、智慧),
// then 體魄, life / energy, and attack / defence only when there is room
const ITEM_KEY_STATS=[['Str','力量'],['Dex','靈敏'],['Int','智慧'],['Con','體魄'],['HP','生命'],['MP','精力'],['Damage','攻擊'],['MagicAttack','術攻'],['ExtraDef','防禦'],['MagicDef','術防']];
function itemKeyStatsHTML(it){
 const out=[];
 for(const [k,label] of ITEM_KEY_STATS){
  const raw=it[k];const n=Number(raw);if(!raw||!Number.isFinite(n)||n===0)continue;
  const pct=(k==='HP'||k==='MP')&&['AFFECT_MAX_RATIO','AFFECT_RATIO'].includes(it[k+'Flag']);
  out.push([Math.abs(n)*(pct?0:1),`${label} ${n>0?'+':''}${n.toLocaleString()}${pct?'%':''}`]);
 }
 if(!out.length)return '';
 return `<div class="rKeys">${out.slice(0,3).map(x=>`<em>${esc(x[1])}</em>`).join('')}</div>`;
}
let itemResultPage=1,itemResultRows=[],itemResultIsIndex=false;
function renderItemSearchResults(rows,indexOnly,more=false){
 if(!more){itemResultPage=1;itemResultRows=rows;itemResultIsIndex=indexOnly;}
 const visible=rows.slice(0,itemResultPage*180),box=byId('itemResults');
 const html=visible.map(raw=>{
  const it=indexOnly?{ID:raw.id,Name:raw.name,Level:raw.level,Type:raw.type}:raw;
  const parts=[Number(it.Level)?`Lv.${esc(it.Level)}`:'',esc(itemTypeName(it.Type)||it.Type||''),itemKind(it)?`專剋 ${esc(itemKind(it))}`:'',`ID ${esc(it.ID)}`].filter(Boolean);
  const effect=window.SZO_ITEM_TAXONOMY?.summary(it);if(effect)parts.unshift(esc(effect));
  const keys=indexOnly?'':itemKeyStatsHTML(it);
  return `<button class="resultItem withAsset" data-item="${esc(it.ID)}">${itemThumbHTML(it)}<span class="resultText"><div class="rName">${esc(nameOf(it))}</div><div class="rSub">${parts.join(' / ')}</div>${keys}</span></button>`;
 }).join('')||'<div class="muted">沒有符合的道具。</div>';
 box.innerHTML=`<div class="muted">共 ${rows.length} 筆，已顯示 ${visible.length} 筆</div>`+html+(rows.length>visible.length?'<button type="button" onclick="showMoreItemResults()">顯示更多</button>':'');
}
function showMoreItemResults(){itemResultPage++;renderItemSearchResults(itemResultRows,itemResultIsIndex,true);}

function clearItemSearchFilters(){
 window.v86ItemQ='';
 window.v86ItemType='';
 window.v86ItemMin='';
 window.v86ItemMax='';
 window.v110ItemEqSeries='';
 window.v110ItemKind='';
 window.SZO_ITEM_TAXONOMY?.clear();
 ['itemQ','itemType','itemMin','itemMax','itemEqSeries','itemKind'].forEach(id=>{
  const el=byId(id);
  if(el)el.value='';
 });
 searchItems();
}

function itemApprovedStatusHTML(it){
 if(itemRemovesStatus(it))return '';
 const ids=[...new Set(itemStatusEntries(it).filter(e=>!e.remove).map(e=>e.id))];
 // V1043：每個狀態都可點開看效果說明（站長確認過的照舊直接列在下面）
 const links=ids.filter(id=>statusName(id)).map(id=>`<button type="button" class="effStatusBtn" data-szo-open="status:${esc(id)}">${esc(statusName(id))} 效果說明 ›</button>`).join('');
 return (links?`<div class="effStatusLinks">${links}</div>`:'')+ids.map(id=>{
  const entry=window.SZO_APPROVED_STATUS_DESCRIPTIONS?.[id];
  if(!entry)return '';
  return `<div class="itemStatusDescription" data-status-description="${esc(id)}">${ids.length>1?`<strong>${esc(entry.name)}</strong>`:''}${entry.lines.map(line=>`<div>${esc(line)}</div>`).join('')}</div>`;
 }).join('');
}
function itemContentsHTML(it){
 if(it.Type!=='BONUS')return '';
 const contents=window.SZO_ITEM_CONTENTS?.[String(it.ID)];
 if(!contents)return '<div class="muted itemContentsUnavailable">目前資料未提供可確認的內容物清單。</div>';
 const trade=window.SZO_ITEM_TRADE||{};
 return `<button type="button" class="shareCardBtn inline" onclick="openShareCard('box','${esc(it.ID)}')">📷 內容機率存成圖卡</button><details class="itemContents"><summary>查看內容物（${contents.ids.length} 項）</summary><p class="muted">${esc(contents.revision||'機率依原始內容物權重換算。')}</p><div class="itemContentsGrid">${contents.ids.map((id,i)=>{
  const entry=itemIndex[id];
  const rate=Number.isFinite(contents.rates?.[id])?contents.rates[id].toFixed(6).replace(/\.?0+$/,'')+'%':'資料未提供';
  const card=entry?`<button type="button" class="resultItem" data-item="${esc(id)}">${itemThumbHTML(entry)}<span><span class="rName">${esc(nameOf(entry))}</span><span class="rSub">ID ${esc(id)}</span><span class="itemContentRate">機率 ${rate}</span></span></button>`:`<div class="muted">道具 ID ${esc(id)}（名稱資料未提供）<div class="itemContentRate">機率 ${rate}</div></div>`;
  return `<div class="itemContentCell" data-order="${i}" data-price="${trade[id]?.s?.[0]||0}">${card}${itemTradeHTML(trade[id])}</div>`;
 }).join('')}</div></details>`;
}
// V878: 內容物卡片下方：最高收購價與收購 NPC（只列地圖上找得到的 NPC）、可拆解成什麼（data/item-trade.js）
function itemTradeMoney(n){n=Number(n)||0;return n>=10000?(Math.round(n/100)/100).toString().replace(/\.?0+$/,'')+'萬':n.toLocaleString('en-US');}
function itemTradeNpc(r){return `<button type="button" class="itemTradeNpc" data-trade-map="${esc(r[1])}" data-trade-npc="${esc(r[2])}" data-trade-name="${esc(r[0])}">${esc(r[0])}＠${esc(r[1])}</button>${r[5]?`<small class="itemTradeCond">${esc(r[5])}</small>`:''}${r[6]?`<small class="itemTradeCond">${esc(r[6])}</small>`:''}`;}
function itemTradeHTML(t){
 if(!t)return '<div class="itemTrade"><span class="itemTradeNone">無 NPC 收購</span></div>';
 let h='';
 // V919：特殊商人收購：銀兩直接存入錢莊，不受 50 萬兩上限，排最前面
 if(t.v){const [bp,bw]=t.v;h+=`<div class="itemTradeSell itemTradeBank">🏦 特殊商人收購 <b>${itemTradeMoney(bp)}</b>｜${bw.map(itemTradeNpc).join('')}<small class="itemTradeBankNote">銀兩直接存入錢莊，不受 50 萬兩上限</small></div>`;}
 if(t.s){const [price,where]=t.s;h+=`<div class="itemTradeSell">💰 最高賣 <b>${itemTradeMoney(price)}</b>｜${itemTradeNpc(where[0])}${where.length>1?`<details class="itemTradeMore"><summary>等 ${where.length} 處</summary>${where.slice(1).map(itemTradeNpc).join('')}</details>`:''}</div>`;}
 else h+='<div class="itemTradeNone">無 NPC 收購</div>';
 for(const d of t.d||[]){
  const rewards=d[5].map(([rid,rn,rc])=>itemIndex[rid]?`<button type="button" class="itemTradeItem" data-item="${esc(rid)}">${esc(rn)}×${esc(rc)}</button>`:`<b>${esc(rn)}×${esc(rc)}</b>`).join('、');
  const extra=d[6].length?`（另需 ${d[6].map(([n,c])=>esc(n)+'×'+esc(c)).join('、')}）`:'';
  h+=`<div class="itemTradeDec">🔨 拆解 → ${rewards}${extra}${d[7]?`<span class="itemTradeSrv">${esc(d[7])}</span>`:''}｜${itemTradeNpc(d)}</div>`;
 }
 return `<div class="itemTrade">${h}</div>`;
}
document.addEventListener('click',async e=>{
 const sort=e.target.closest?.('[data-item-trade-sort]');
 if(sort){
  const box=sort.closest('.itemContents');const grid=box?.querySelector('.itemContentsGrid');if(!grid)return;
  box.querySelectorAll('[data-item-trade-sort]').forEach(b=>b.classList.toggle('active',b===sort));
  const key=sort.dataset.itemTradeSort;
  [...grid.children].sort((a,b)=>key==='price'?(b.dataset.price-a.dataset.price)||(a.dataset.order-b.dataset.order):a.dataset.order-b.dataset.order).forEach(c=>grid.appendChild(c));
  return;
 }
 const npc=e.target.closest?.('[data-trade-map]');
 if(npc){
  e.preventDefault();e.stopPropagation();
  const go=async()=>{if(typeof window.ensureMapPageLoaded==='function')await window.ensureMapPageLoaded();await window.openMapSearchLocation?.(npc.dataset.tradeMap,npc.dataset.tradeName,npc.dataset.tradeNpc);};
  if(npc.closest('dialog[open]')&&window.SZO_PREVIEW?.close)window.SZO_PREVIEW.close(()=>go().catch(console.error));else go().catch(console.error);
 }
},true);
function itemRecipeFlowHTML(it){
 if(it.Type!=='PRESCRIPTION')return '';
 const recipes=window.SZO_RECIPE_FLOWS?.[String(it.ID)];
 if(!recipes)return '<div class="muted">目前資料未提供可確認的合成流程。</div>';
 const link=id=>itemIndex[id]?`<button type="button" class="itemRecipeLink" data-item="${esc(id)}">${esc(nameOf(itemIndex[id]))}</button>`:`道具 ID ${esc(id)}`;
 const conditions=recipe=>{const stable=window.SZO_REFINING?.value(recipe)??recipe.stable;return [Number.isFinite(stable)?`<span class="itemRecipeStable">安定值：${stable}${stable!==recipe.stable?'（限時；原 '+recipe.stable+'）':''}</span>`:'',stable!==recipe.stable?`<span>${esc(SZO_REFINING.notice)}</span>`:'',Number.isFinite(recipe.failRate)?`<span class="itemRecipeFailure">失敗率：${recipe.failRate}%</span>`:''].filter(Boolean).join('');};
 return `<section class="itemRecipeFlows"><h2>合成流程</h2>${recipes.map(recipe=>`<details class="itemRecipeFlow" ${recipes.length===1?'open':''}><summary>${esc(recipe.name)}${recipes.length>1?' / '+(recipe.output?esc(nameOf(itemIndex[recipe.output]||{Name:recipe.output})):'配方 '+esc(recipe.id)):''}</summary>${conditions(recipe)?`<div class="itemRecipeConditions">${conditions(recipe)}</div>`:''}${recipe.input?`<p>合成對象：${link(recipe.input)}</p>`:''}<ol>${recipe.steps.map(step=>`<li><h3>步驟 ${step.slot}</h3><div class="tableWrap"><table><thead><tr><th>材料</th><th>數量</th></tr></thead><tbody>${step.materials.map(m=>`<tr><td>${link(m.id)}</td><td>${m.qty}</td></tr>`).join('')}</tbody></table></div></li>`).join('')}</ol>${recipe.output?`<p class="itemRecipeOutput">合成產物：${link(recipe.output)}${recipe.count!==null?' × '+recipe.count:''}</p>`:'<p class="muted">此配方未指定新道具產物，效果請參閱配方說明。</p>'}</details>`).join('')}</section>`;
}
let recipeUseIndex=null;
function itemUsedInRecipesHTML(it){
 const flows=window.SZO_RECIPE_FLOWS;if(!flows)return '';
 if(!recipeUseIndex){recipeUseIndex=new Map();for(const [rid,list] of Object.entries(flows))for(const f of list)for(const st of f.steps||[])for(const m of st.materials||[]){const k=String(m.id);if(!recipeUseIndex.has(k))recipeUseIndex.set(k,[]);const arr=recipeUseIndex.get(k);if(!arr.some(x=>x.rid===rid&&x.f===f))arr.push({rid,f,qty:m.qty});}}
 const uses=recipeUseIndex.get(String(it.ID));if(!uses?.length)return '';
 const link=id=>itemIndex[id]?`<button type="button" class="itemRecipeLink" data-item="${esc(id)}">${esc(nameOf(itemIndex[id]))}</button>`:esc(id);
 return `<details class="itemRecipeFlows itemUsedIn"${uses.length<=6?' open':''}><summary><h2>可用於配方（${uses.length}）</h2></summary><div class="tableWrap"><table><thead><tr><th>配方</th><th>需要</th><th>產物</th></tr></thead><tbody>${uses.map(u=>`<tr><td>${link(u.rid)}</td><td>× ${esc(u.qty)}</td><td>${u.f.output?link(String(u.f.output)):'<span class="muted">見配方說明</span>'}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function itemDetailBodyHTML(it){
 const rows=itemDetailRows(it).filter(x=>x[1]!==''&&x[1]!==undefined&&x[1]!==null&&String(x[1]).trim()!=='0');
 const labels=keys=>new Set(keys.map(k=>window.SZO_DISPLAY.label(k)));
 const ability=labels(['HP','MP','Con','Str','Int','Dex','Damage','DamageMin','DamageMax','MagicAttack','ExtraDef','MagicDef']);
 const element=labels(['IceAttack','IceProb','FireAttack','FireProb','LightningAttack','LightningProb','DarkAttack','DarkProb','IceDef','FireDef','LightningDef','DarkDef','ParalysisRes','PosionRes','BlindRes','SilentRes']);
 const special=labels(['ExtraStatus','RemoveStatus','StatusProb']);
 const helpLabel=window.SZO_DISPLAY.label('Help'),groups={basic:[],ability:[],element:[],help:[],special:[]};
 for(const row of rows){
  const label=row[0];
  groups[label===helpLabel?'help':special.has(label)?'special':ability.has(label)?'ability':element.has(label)?'element':'basic'].push(row);
 }
 const elementOrder=[...element];
 groups.element.sort((a,b)=>elementOrder.indexOf(a[0])-elementOrder.indexOf(b[0]));
 const section=(key,title)=>groups[key].length?`<section class="itemDetailSection itemSection-${key}" data-item-section="${key}" aria-label="${title}"><h2>${title}</h2><div class="itemSectionGrid">${groups[key].map(([k,v])=>`<div class="kv"><div class="k${key==='special'&&k===title?' itemRepeatedLabel':''}">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>${key==='special'?itemApprovedStatusHTML(it):''}</section>`:'';
 const hero=itemThumbHTML(it).replace('assetThumb itemThumb','assetHero itemHero');
 return `<div class="itemGroupedDetail"><header class="itemIdentity">${hero}<h1>${esc(nameOf(it))}</h1></header>${window.SZO_EQUIPMENT_COMPARE?.toolbar(it)||''}${section('basic','基本資料')}${section('ability','能力數值')}${section('element','屬性傷害與抗性')}${section('special',window.SZO_DISPLAY.label(itemRemovesStatus(it)?'RemoveStatus':'ExtraStatus'))}${section('help','道具說明')}${itemNotesHTML(it)}${window.SZO_ABYSS_ITEM_HTML?.(it)||''}${itemContentsHTML(it)}${itemRecipeFlowHTML(it)}${itemUsedInRecipesHTML(it)}</div>`;
}

// 道具功用整理（js/data/item-notes.js）
function itemNotesHTML(it){
 const n=window.SZO_ITEM_NOTES?.[String(it&&it.ID)];
 if(!n)return '';
 const table=n.rows?.length?`<div class="itemNotesTableWrap"><table class="itemNotesTable"><thead><tr>${n.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${n.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 return `<section class="itemDetailSection itemNotes" aria-label="${esc(n.title)}"><h2>${esc(n.title)}</h2>${n.intro?`<p>${esc(n.intro)}</p>`:''}${table}${n.foot?`<p class="itemNotesFoot">${esc(n.foot)}</p>`:''}</section>`;
}

function showItem(id,skipPush){
 const returnKey=!skipPush?window.SZO_DETAIL_NAV?.capture():null;
 window.v86LastView='item';
 if(!skipPush){try{history.pushState({app:'detail',view:'item',szoReturn:returnKey,szoDetail:{kind:'item',id}},'','#item-'+id);}catch(e){}}
 if(!hasItemData()&&typeof window.ensureItemDataLoaded==='function'){
  byId('reader').innerHTML=`<section class="card"><button class="backBtn" type="button" onclick="goBackToPrevious('item')">← 返回道具查詢</button><h1>道具資料讀取中</h1><div class="muted">正在載入完整道具資料，請稍等。</div></section>`;
  window.ensureItemDataLoaded().then(ok=>{if(ok)showItem(id,true);});
  return;
 }
 const it=itemIndex[String(id).trim()]; if(!it)return;
 ensureItemOptionalData(String(id));
 byId('reader').innerHTML=`<section class="card itemCompact itemDetailCompact"><button class="backBtn" type="button" onclick="goBackToPrevious('item')">← 返回道具查詢</button>${itemDetailBodyHTML(it)}<div class="quick"><button type="button" data-reverse-item="${esc(it.ID)}">反查掉落怪物<small>查看哪些怪物會掉這個道具</small></button></div></section>`;
 closeDrawer();window.scrollTo({top:0,behavior:'smooth'});
}

window.SZO_ITEM_MODULE={itemTypeName,itemKind,itemStatus,itemDetailRows,itemAbilityFields,itemSearchText,renderItemPage,openItemMenuOnly,setItemSub,searchItems,showItem};
window.renderItemPage=renderItemPage;
window.openItemMenuOnly=openItemMenuOnly;
window.setItemSub=setItemSub;
window.searchItems=searchItems;
window.ensureReverseBundlesLoaded=ensureReverseBundlesLoaded;
window.clearItemSearchFilters=clearItemSearchFilters;
window.showItem=showItem;
