// V1043 技能・狀態說明（data/effects.json，tools/build_effects.py 產生）
// 怪物技能、裝備特殊能力點下去開預覽視窗；全站搜尋也找得到技能、狀態名稱。
(function(){
  'use strict';
  let dataPromise = null;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => { v = String(v ?? ''); if(window.SZO_LANGUAGE) v = window.SZO_LANGUAGE.toSimple(v); return v.toLowerCase().replace(/[\s　．‧・]+/g, ''); };
  function load(){
    if(!dataPromise){
      const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
      dataPromise = fetch('data/effects.json?v=' + v, { cache: 'force-cache' }).then(r => { if(!r.ok) throw Error('技能、狀態資料載入失敗'); return r.json(); })
        .catch(e => { dataPromise = null; throw e; });
    }
    return dataPromise;
  }
  window.loadEffectsData = load;

  const icon = ic => ic ? `<img class="effIcon" src="assets/test-media/skill-icons/${esc(ic)}.webp" alt="" width="32" height="32" loading="lazy">` : '';
  const secs = t => t >= 60 && t % 60 === 0 ? `${t / 60} 分鐘` : `${t} 秒`;
  // 怪物／封獸清單：封獸放前面，多的收起來
  function whoHTML(d, ids, title){
    if(!ids || !ids.length) return '';
    const beasts = ids.filter(id => d.beast[id]), mons = ids.filter(id => !d.beast[id]);
    const btn = id => `<button type="button" class="effWho" data-preview-open="monster" data-id="${esc(id)}">${esc(d.mon[id] || id)}</button>`;
    const bBtn = id => `<button type="button" class="effWho effBeast" data-preview-open="monster" data-id="${esc(id)}">${esc(d.beast[id][0])}<small>${esc(d.beast[id][1])}星</small></button>`;
    const list = (arr, f) => arr.length > 30 ? `${arr.slice(0, 30).map(f).join('')}<details class="effMore"><summary>還有 ${arr.length - 30} 隻</summary>${arr.slice(30).map(f).join('')}</details>` : arr.map(f).join('');
    return `${beasts.length ? `<h2>${title}的封獸（${beasts.length}）</h2><div class="effWhoList">${list(beasts, bBtn)}</div>` : ''}
      ${mons.length ? `<h2>${title}的怪物（${mons.length}）</h2><div class="effWhoList">${list(mons, btn)}</div>` : ''}`;
  }
  function statusLines(s){
    return `<ul class="effLines">${s.l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${s.ok ? '<p class="effTag ok">站長已確認</p>' : '<p class="effTag guess">推測，未實測：遊戲資料只有參數沒寫單位，依同類狀態與道具、技能說明推算</p>'}`;
  }
  function magicHTML(d, id){
    const m = d.magic[id];
    if(!m) throw Error('找不到這個技能');
    const st = m.s && d.status[m.s[0]];
    const stName = m.s ? (st ? st.n : `狀態 ${m.s[0]}`) : '';
    return `<div class="itemGroupedDetail effDetail">
      <header class="effHead">${icon(m.ic)}<h1>${esc(m.n)}</h1><span class="effKind">${esc(m.k)}${m.aw ? '・限覺醒' : ''}</span></header>
      ${m.h ? `<p class="effHelp">${esc(m.h)}</p>` : ''}
      <div class="kvGrid itemSectionGrid">${m.f.map(([k, v]) => `<div class="kv"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join('')}${m.t ? `<div class="kv"><div class="k">持續時間</div><div class="v">${esc(secs(m.t))}</div></div>` : ''}</div>
      ${m.e.length ? `<h2>效果（遊戲資料）</h2><ul class="effLines">${m.e.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${m.s ? `<h2>${m.s[1] ? '解除狀態' : '附加狀態'}</h2>
        <button type="button" class="effStatusBtn" data-preview-open="status" data-id="${esc(m.s[0])}">${esc(stName)} ›</button>
        ${st && !m.s[1] ? statusLines(st) : ''}` : ''}
      ${m.sn ? `<p class="effTag guess">⚠ ${esc(m.sn)}</p>` : ''}
      ${m.e.length && m.t ? `<p class="muted effNote">能力增減、附加狀態持續 ${esc(secs(m.t))}。</p>` : ''}
      ${whoHTML(d, m.mo, '會用這招')}
    </div>`;
  }
  function statusHTML(d, id){
    const s = d.status[id];
    if(!s) throw Error('找不到這個狀態');
    const mg = (s.mg || []).filter(x => d.magic[x]);
    return `<div class="itemGroupedDetail effDetail">
      <header class="effHead"><h1>${esc(s.n)}</h1><span class="effKind">狀態</span>${s.raw ? `<small class="muted">遊戲內部名稱：${esc(s.raw)}</small>` : ''}</header>
      <h2>效果</h2>${statusLines(s)}
      ${s.p.length ? `<p class="muted">遊戲原始參數：${esc(s.p.join('、'))}</p>` : ''}
      ${(s.ev || []).length ? `<h2>道具、技能說明怎麼寫</h2>${s.ev.map(([n, t]) => `<blockquote class="effQuote">${esc(t)}<cite>— ${esc(n)}</cite></blockquote>`).join('')}` : ''}
      ${mg.length ? `<h2>會附加這個狀態的技能（${mg.length}）</h2><div class="effWhoList">${mg.slice(0, 60).map(x => `<button type="button" class="effWho" data-preview-open="magic" data-id="${esc(x)}">${esc(d.magic[x].n)}</button>`).join('')}</div>` : ''}
      ${(s.it || []).length ? `<h2>帶有這個狀態的道具、裝備（${s.itn}）</h2><div class="effWhoList">${s.it.map(([i, n]) => `<button type="button" class="effWho" data-preview-open="item" data-id="${esc(i)}">${esc(n)}</button>`).join('')}${s.itn > s.it.length ? `<span class="muted">…只列前 ${s.it.length} 件</span>` : ''}</div>` : ''}
      ${whoHTML(d, s.mo, '天生帶有')}
    </div>`;
  }
  window.renderEffectPreviewHTML = async (kind, id) => { const d = await load(); return kind === 'status' ? statusHTML(d, String(id)) : magicHTML(d, String(id)); };

  // 全站搜尋：技能名稱、狀態名稱（同名的只留一筆，會用的怪物最多的優先）
  window.szoEffectRows = async (raw, limit) => {
    const q = norm(raw); if(!q) return [];
    const d = await load();
    const out = [], seen = new Set();
    const rank = n => (norm(n) === q ? 0 : norm(n).startsWith(q) ? 1 : 2);
    const mg = Object.entries(d.magic).filter(([, m]) => m.mo && norm(m.n).includes(q))
      .sort((a, b) => rank(a[1].n) - rank(b[1].n) || (b[1].mo.length - a[1].mo.length));
    for(const [id, m] of mg){
      if(seen.has('m' + m.n)) continue; seen.add('m' + m.n);
      const nb = m.mo.filter(x => d.beast[x]).length;
      out.push({ kind: 'effect', ek: 'magic', id, label: m.n, sub: `怪物技能・${m.k}${nb ? `・${nb} 隻封獸` : ''}${m.mo.length - nb ? `・${m.mo.length - nb} 隻怪物` : ''}`, icon: m.ic });
      if(out.length >= limit) break;
    }
    for(const [id, s] of Object.entries(d.status)){
      if(out.length >= limit + 2) break;
      if(!norm(s.n).includes(q) || seen.has('s' + s.n + s.l.join())) continue;
      seen.add('s' + s.n + s.l.join());
      out.push({ kind: 'effect', ek: 'status', id, label: s.n, sub: '狀態・' + s.l[0] });
    }
    return out;
  };
})();
