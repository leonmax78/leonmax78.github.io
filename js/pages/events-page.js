// V1040 活動與加倍：最上面是常駐的每週加倍時段，下面是官方公告的本期活動（data/events.json，手動整理），
// 每月迷你活動的任務流程也放這裡（任務資料仍在 data/quests.json，任務查詢頁不再顯示）。
(function(){
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  let dataPromise = null;
  function load(){
    if(!dataPromise){
      const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
      const get = (url, fb) => fetch(url + '?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : fb).catch(() => fb);
      dataPromise = Promise.all([get('data/events.json', { weekly: [], events: [] }), get('data/quests.json', { quests: [], stages: {} })])
        .then(([ev, q]) => ({ ...ev, quests: new Map((q.quests || []).filter(x => x.c === '迷你任務').map(x => [x.i, x])), stages: q.stages || {} }));
    }
    return dataPromise;
  }
  // 台灣時間
  const twNow = () => { const d = new Date(Date.now() + 8 * 3600e3); return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes(), date: d.toISOString().slice(0, 10) }; };
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };
  const daysText = days => {
    const d = days.slice().sort((a, b) => (a || 7) - (b || 7));
    return '週' + d.map(x => WEEK[x]).join('、');
  };
  const slotText = ([a, b]) => `${a}～${b === '24:00' ? '翌日 0:00' : b}`;
  function weeklyHTML(list){
    const now = twNow();
    let live = null, next = null;
    for(let add = 0; add < 8 && !next; add++){
      const day = (now.day + add) % 7;
      for(const w of list){
        if(!w.days.includes(day)) continue;
        for(const s of w.slots){
          const a = toMin(s[0]) + add * 1440, b = toMin(s[1]) + add * 1440;
          if(add === 0 && now.min >= a && now.min < b) live = { w, s };
          else if(a > now.min && (!next || a < next.a)) next = { w, s, a, day };
        }
      }
    }
    const status = live
      ? `<div class="evNow on"><b>現在進行中</b>${esc(live.w.label)}（到 ${esc(live.s[1] === '24:00' ? '0:00' : live.s[1])}）</div>`
      : next ? `<div class="evNow"><b>下一段</b>${next.day === now.day ? '今天' : `週${WEEK[next.day]}`} ${esc(next.s[0])} 起・${esc(next.w.label)}</div>` : '';
    const rows = list.map(w => {
      const today = w.days.includes(now.day);
      return `<li class="evWeek ${esc(w.type)}${today ? ' today' : ''}"><div class="evWeekHead"><b>${esc(daysText(w.days))}</b>${today ? '<span class="evToday">今天</span>' : ''}<span class="evKind">${esc(w.label)}</span></div>
        <div class="evSlots">${w.slots.map(s => `<span class="evSlot${live && live.w === w && live.s === s ? ' on' : ''}">${esc(slotText(s))}</span>`).join('')}</div><p>${esc(w.note)}</p></li>`;
    }).join('');
    return `<section class="evBlock"><h2>每週固定加倍時段</h2>${status}<ul class="evWeeks">${rows}</ul></section>`;
  }
  // V1049：還沒開始的顯示「x/x 開始」，沒公布結束日的不算天數
  // V1125：活動結束的時刻。結束說明寫「維護前」的，在結束日當天 11:00（週四維修開始）就結束；
  // 也可以在活動資料直接寫 toTime（例如 "11:00"）。都沒有的照舊到結束日午夜。
  const endTime = e => e.toTime || (/維護前|維修前/.test(e.toNote || '') ? '11:00' : '24:00');
  const endAt = e => e.to ? Date.parse(e.to + 'T00:00:00+08:00') + toMin(endTime(e)) * 60e3 : Infinity;
  const dayLeft = e => {
    const { to, from } = e;
    if(from && from > twNow().date) return `${md(from)} 開始`;
    if(!to) return '進行中';
    const end = endAt(e), now = Date.now();
    if(twNow().date === to){ const t = endTime(e); return t === '24:00' ? '最後一天' : `今天 ${t} 結束`; }
    const d = Math.ceil((Date.parse(to + 'T00:00:00+08:00') - now) / 86400e3);
    return d <= 0 || end <= now ? '最後一天' : `還剩 ${d} 天`;
  };
  const md = s => { const [, m, d] = s.split('-'); return `${+m}/${+d}`; };
  // ⟦地圖,NPC,x,y,名稱⟧ → 可點的 NPC
  const linkify = (s, stages) => esc(s).replace(/⟦(\d+),(\d+),(\d+),(\d+),([^⟧]+)⟧/g, (_, sid, nid, x, y, n) => `<button type="button" class="evNpc" data-ev-npc="${sid}:${nid}">${n}<small>${esc(stages[sid] || '')} (${x}, ${y})</small></button>`);
  function questHTML(q, stages){
    if(!q) return '';
    return `<div class="evQuest"><div class="evQuestMeta">等級 ${q.lv || 1} 以上${q.rp ? '・可重複' : ''}</div>
      <ol class="evSteps">${(q.s || []).map(s => `<li>${linkify(s, stages)}</li>`).join('')}</ol>
      ${(q.r || []).length ? `<div class="evRewards"><b>獎勵</b><ul>${q.r.map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>` : ''}</div>`;
  }
  function eventHTML(e, data){
    const links = (e.links || []).map(l => `<button type="button" class="evLink" ${l.exchange ? `data-ev-exchange="${esc(l.exchange)}"` : `data-ev-view="${esc(l.view)}"`}>${esc(l.label)} ›</button>`).join('');
    return `<article class="evCard"><header><span class="evTag">${esc(e.tag)}</span><span class="evLeft">${dayLeft(e)}</span></header>
      <h3>${esc(e.title)}</h3><p class="evPeriod">${md(e.from)}～${esc(e.toNote || (e.to ? md(e.to) : ''))}</p>
      ${e.quest ? questHTML(data.quests.get(e.quest), data.stages) : ''}
      ${(e.lines || []).length ? `<ul class="evLines">${e.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      ${(e.tables || []).map(t => `<div class="evTableWrap">${t.cap ? `<b class="evTableCap">${esc(t.cap)}</b>` : ''}<table class="evTable"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, i) => i ? `<td${/^(約 )?[\d.,]+%$/.test(c) ? ' class="evNum"' : ''}>${esc(c).replace(/\n/g, '<br>')}</td>` : `<th scope="row">${esc(c).replace(/\n/g, '<br>')}</th>`).join('')}</tr>`).join('')}</tbody></table>${t.note ? `<p class="evTableNote">${esc(t.note)}</p>` : ''}</div>`).join('')}
      <footer>${links}${e.src ? `<a class="evSrc" href="${esc(e.src)}" target="_blank" rel="noopener">${esc(e.srcLabel || '官方公告原文')} ↗</a>` : ''}</footer></article>`;
  }
  async function renderEventsPage(){
    const reader = document.getElementById('reader'); if(!reader) return;
    const data = await load();
    const today = twNow().date;
    const live = (data.events || []).filter(e => Date.now() < endAt(e)).sort((a, b) => ((a.from > today) - (b.from > today)) || (a.to || '9').localeCompare(b.to || '9'));
    reader.innerHTML = `<section class="questPage evPage">
      <div class="questHero"><h1>活動與加倍</h1><p class="muted">每週固定的經驗、掉寶加倍時段，以及官方公告中正在進行的活動。時間皆為台灣時間。</p></div>
      ${weeklyHTML(data.weekly || [])}
      <section class="evBlock"><h2>進行中的活動</h2>${live.length ? `<div class="evCards">${live.map(e => eventHTML(e, data)).join('')}</div>` : '<p class="muted">目前沒有整理到進行中的活動。</p>'}
      <p class="evFoot muted">內容整理自官方公告（最後整理 ${esc(data.updated || '')}），活動結束後自動移除；實際以官方公告為準。</p></section></section>`;
  }
  window.renderEventsPage = renderEventsPage;
  document.addEventListener('click', ev => {
    const t = ev.target; if(!t.closest?.('.evPage')) return;
    const npc = t.closest('[data-ev-npc]'); if(npc){ ev.preventDefault(); window.SZO_PREVIEW?.open('npc', npc.dataset.evNpc); return; }
    const ex = t.closest('[data-ev-exchange]'); if(ex){ ev.preventDefault(); (window.ensureExchangePageLoaded ? window.ensureExchangePageLoaded() : Promise.resolve()).then(() => window.openExchangeTab ? window.openExchangeTab(ex.dataset.evExchange) : setView('exchange')); return; }
    const v = t.closest('[data-ev-view]'); if(v){ ev.preventDefault(); setView(v.dataset.evView); }
  });
})();
