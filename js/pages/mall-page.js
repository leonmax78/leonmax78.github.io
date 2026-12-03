// 神州商城：照遊戲商城介面（wnd3/7-1、7-3 與分頁按鈕）排出 MALL.INI 的一般～熱賣區商品。
(function(){
  const TABS = [[1, '一般'], [2, '藥品'], [3, '功能'], [4, '錦囊'], [5, '熱賣區']];
  const FLAG_TEXT = { hot: '好評熱賣！', limit: '限時搶購！', new: '新品上市！' };
  const WEEK = '日一二三四五六';
  const state = { tab: 1, data: null };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const version = () => encodeURIComponent(document.body?.dataset?.version || 'dev');

  async function load(){
    if(!state.data){
      state.data = fetch(`data/mall.json?v=${version()}`, { cache: 'force-cache' }).then(res => {
        if(!res.ok) throw new Error('load mall');
        return res.json();
      });
    }
    return state.data;
  }

  function icon(row){
    const src = window.SZO_ASSET_MEDIA?.itemIconSrc?.({ Icon: row.icon, Type: row.itype }) || '';
    return src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">` : '';
  }

  function when(row){
    const a = new Date(row.from), b = new Date(row.to);
    if(isNaN(a) || isNaN(b)) return '';
    const hm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return `${a.getMonth() + 1}/${a.getDate()}(${WEEK[a.getDay()]}) ${hm(a)}～${hm(b)}`;
  }

  function cell(row){
    const price = row.sp
      ? `<span class="mallPrice"><s>單價：${row.p.toLocaleString()}</s><b>特價：${row.sp.toLocaleString()}</b></span>`
      : `<span class="mallPrice">單價：${row.p.toLocaleString()}</span>`;
    const tag = FLAG_TEXT[row.f] || '';
    const time = row.from ? `<span class="mallTime">${esc(when(row))}</span>` : '';
    return `<button type="button" class="mallCell" data-item="${row.item}" title="${esc(row.name)}">
      <span class="mallIcon">${icon(row)}<i>${row.n}</i></span>
      <span class="mallName" translate="no">${esc(row.name)}</span>${price}
      <span class="mallTag">${time || (tag ? `<em>${tag}</em>` : '')}</span>
    </button>`;
  }

  function rowsFor(tab){
    const now = Date.now();
    // 限時商品過了結束時間就不列；還沒開賣的照遊戲資料先列出，並標出販售時段
    return (state.rows || []).filter(row => row.t === tab && !(row.to && new Date(row.to).getTime() < now));
  }

  function paint(){
    const page = document.querySelector('.mallPage');
    if(!page) return;
    page.querySelectorAll('[data-mall-tab]').forEach(btn => btn.classList.toggle('on', Number(btn.dataset.mallTab) === state.tab));
    const rows = rowsFor(state.tab);
    const list = page.querySelector('.mallList');
    list.innerHTML = rows.length ? rows.map(cell).join('') : '<p class="mallEmpty">這一區目前沒有商品</p>';
    list.scrollTop = 0;
    page.querySelector('.mallCount').textContent = `共 ${rows.length} 項`;
  }

  async function renderMallPage(){
    window.v86LastView = 'mall';
    const reader = document.getElementById('reader');
    if(!reader) return;
    reader.innerHTML = `<section class="card mallPage">
      <h1>神州商城</h1>
      <p class="mallNote">依遊戲客戶端商城設定（MALL.INI）整理，價格單位為商城元寶；點商品可看道具資訊。限時商品只列尚未結束的時段，實際上架以遊戲內為準。</p>
      <div class="mallFrame">
        <div class="mallTabs">${TABS.map(([id, label]) => `<button type="button" class="mallTab" data-mall-tab="${id}" aria-label="${label}"><img class="n" src="assets/test-media/ui/mall/tab${id}n.png" alt=""><img class="d" src="assets/test-media/ui/mall/tab${id}d.png" alt=""></button>`).join('')}</div>
        <div class="mallList" role="list"></div>
        <span class="mallCount"></span>
      </div>
    </section>`;
    reader.querySelector('.mallTabs').addEventListener('click', event => {
      const tab = event.target.closest('[data-mall-tab]');
      if(!tab) return;
      state.tab = Number(tab.dataset.mallTab);
      paint();
    });
    try {
      state.rows = (await load()).rows || [];
      paint();
    } catch(error) {
      console.warn('[mall]', error);
      reader.querySelector('.mallList').innerHTML = '<p class="mallEmpty">商城資料讀取失敗，請重新整理再試一次。</p>';
    }
  }

  window.renderMallPage = renderMallPage;
})();
