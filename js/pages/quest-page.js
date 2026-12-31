// Quest guide built from the game's MISSION.INI (data/quests.json, tools/build_quests.py).
(function(){
  const state = { cat: '資料片任務', group: '', cls: '劍俠', query: '', open: new Set() };
  const CLASSES = ['劍俠', '勇士', '術者', '道人', '僧侶'];
  const GROUP_LABEL = { '資料片任務': '版本', '一般任務': '地圖', '新手任務': '地圖', '聯動任務': '活動', '迷你任務': '年份', '轉職任務': '分類', '職業任務': '城市' };
  // 職業任務 is split by class first, then by city
  const inCat = (x, data) => x.c === state.cat && (state.cat !== '職業任務' || x.cl === state.cls);
  let dataPromise = null;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => { v = String(v ?? ''); if(window.SZO_LANGUAGE) v = window.SZO_LANGUAGE.toSimple(v); return v.toLowerCase().replace(/[\s　]+/g, ''); };
  const LINK = /⟦(-?\d+),(\d+),(-?\d+),(-?\d+),([^⟧]*)⟧/g;

  function loadQuests(){
    if(!dataPromise){
      const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
      const starts = fetch('data/quest_starts.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      const simple = fetch('data/quest_simple.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      // V962：客戶端查不到掉落的任務道具，NPC 對話交代去哪打什麼怪（tools/build_quest_item_hints.py）
      const hints = fetch('data/quest_item_hints.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      // V1029：任務道具掉落機率（地圖事件的隨機條件，tools/build_quest_drop_rates.py）
      const drops = fetch('data/quest_drop_rates.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      // V1123：全地圖導覽的車站對照（遊戲地圖編號 → 車站名），給步驟旁的「怎麼去」用
      // V1131：常用小王重生時間（data/boss_respawn.json，地圖檔 MPC 設定），顯示在相關任務最後
      const bossRespawn = fetch('data/boss_respawn.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      const wmNames = fetch('data/worldmap.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).then(w => w.names || {}).catch(() => ({}));
      dataPromise = fetch('data/quests.json?v=' + v, { cache: 'force-cache' }).then(r => { if(!r.ok) throw Error('任務資料載入失敗'); return r.json(); })
        // V1040：每月迷你活動改放「活動與加倍」頁，任務查詢不再列
        .then(async d => { d.quests = d.quests.filter(q => q.c !== '迷你任務'); d.cats = (d.cats || []).filter(c => c !== '迷你任務'); if(d.groups) delete d.groups['迷你任務']; d.byId = new Map(d.quests.map(q => [q.i, q])); d.wmNames = await wmNames; d.starts = await starts; d.hints = await hints; d.drops = await drops; d.bossRespawn = await bossRespawn; const sj = await simple; d.simple = sj.s || sj; d.simpleMo = sj.mo || {}; d.simpleAll = sj.all || {}; return d; })
        .catch(e => { dataPromise = null; throw e; });
    }
    return dataPromise;
  }
  window.loadQuestData = loadQuests;
  // 「怎麼去」：開全地圖導覽，從京城查到目的地（預覽視窗開著的話先關掉）
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-quest-route]');
    if(!b) return;
    e.preventDefault(); e.stopPropagation();
    window.SZO_WM_PENDING = { from: '京城', to: b.dataset.questRoute };
    document.querySelectorAll('dialog[open]').forEach(d => { try{ d.close(); }catch(err){} });
    // 留一筆歷史紀錄：手機按「上一頁」回到任務查詢，不會直接離開網站
    try{ history.pushState(history.state, '', location.pathname + location.search + '#/worldmap'); }catch(err){}
    if(typeof setView === 'function') setView('worldmap');
  }, true);

  const plain = s => String(s || '').replace(LINK, (_, st, id, x, y, name) => name);

  // Item names inside quest text become buttons that open the item preview; hand-in amounts
  // from the NPC dialogue (q.ho) are noted after the name, and a shared name ending such as
  // 「真元碎片」 gets the whole set noted once (六種真元碎片 各 ×5（月服）／×20（免服）).
  function qtyNotes(q){
    const byName = new Map(), groups = [];
    const ho = (q?.ho || []).filter(([, n, qty]) => n && qty);
    for(const [, n, qty] of ho) if(!byName.has(n)) byName.set(n, qty);
    const byQty = new Map();
    for(const [n, qty] of byName) (byQty.get(qty) || byQty.set(qty, []).get(qty)).push(n);
    for(const [qty, names] of byQty){
      if(names.length < 2) continue;
      let suf = names[0];
      for(const n of names) while(suf && !n.endsWith(suf)) suf = suf.slice(1);
      if(suf.length >= 3) groups.push({ suf, qty, names });
    }
    return { byName, groups };
  }
  // V986：獎勵數字統一寫法（經驗 +1,452億5000萬 → +1,452.5億；+1萬5000 → +1.5萬；金錢 +100,000 兩 → +10萬 兩），每一項加小圖示
  function bigNum(t){
    let n = 0; for(const [, d, u] of String(t).replace(/,/g, '').matchAll(/(\d+)(億|萬|)/g)) n += Number(d) * (u === '億' ? 1e8 : u === '萬' ? 1e4 : 1);
    const trim = (v, unit) => { const [i, f] = (+v.toFixed(4)).toString().split('.'); return Number(i).toLocaleString('en-US') + (f ? '.' + f : '') + unit; };
    return n >= 1e8 ? trim(n / 1e8, '億') : n >= 1e4 ? trim(n / 1e4, '萬') : n.toLocaleString('en-US');
  }
  const rewardNums = r => String(r).replace(/(經驗|金錢) ([+\-])([\d,億萬]+)/g, (m, k, sg, v) => `${k} ${sg}${bigNum(v)}`);
  const REWARD_ICON = [[/^金錢/, '💰'], [/^經驗/, '✨'], [/^獲得/, '🎁'], [/^名聲/, '🏅'], [/^武魂經驗|^魂/, '🔥']];
  function rewardHTML(r, link){
    const parts = rewardNums(r).split(/、(?![^「]*」)/);
    return parts.map(p => { const ic = (REWARD_ICON.find(([re]) => re.test(p)) || [])[1]; return `<span class="qrw">${ic ? `<i aria-hidden="true">${ic}</i>` : ''}${link(p)}</span>`; }).join('<span class="qrwSep">、</span>');
  }
  function itemLinker(list, notes){
    const items = (list || []).filter(([id, n]) => id && n).sort((a,b) => b[1].length - a[1].length);
    const monsters = new Map((notes?.mons || []).map(([n, st]) => [n, st]));
    for(const n of monsters.keys()) if(!items.some(([, x]) => x === n)) items.push(['m', n]);
    items.sort((a,b) => b[1].length - a[1].length);
    const qtyHTML = t => `<small class="questQty">${esc(t)}</small>`;
    const groupNote = s => {
      let html = esc(s).replace(/\n/g, '<br>');
      for(const g of notes?.groups || []){
        if(!s.includes(g.suf) || g.names.some(n => s.includes(n))) continue;
        const i = html.indexOf(esc(g.suf));
        if(i >= 0) html = html.slice(0, i + esc(g.suf).length) + qtyHTML(` ${g.names.length} 種各 ${g.qty}`) + html.slice(i + esc(g.suf).length);
      }
      return html;
    };
    if(!items.length) return groupNote;
    const ids = new Map(items.map(([id, n]) => [n, id]));
    const re = new RegExp(items.map(([, n]) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    return s => {
      let out = '', last = 0;
      String(s).replace(re, (m, at) => {
        if(ids.get(m) === 'm'){
          const st = monsters.get(m), sn = notes.stages?.[st] || '';
          out += groupNote(s.slice(last, at)) + `<button type="button" class="questMonLink" title="${esc(sn ? `${sn}・點擊開啟地圖` : '點擊開啟地圖')}" data-quest-map="${esc(sn)}" data-quest-map-name="${esc(m)}" data-quest-map-npc="">${esc(m)}</button>`;
          last = at + m.length; return m;
        }
        out += groupNote(s.slice(last, at)) + `<button type="button" class="questItemLink" data-quest-item="${esc(ids.get(m))}">${esc(m)}</button>`;
        const qty = notes?.byName.get(m);
        // Only when the text does not already give the amount right after the name.
        if(qty && (/（/.test(qty) || (!/^\s*[\d０-９*×xX]/.test(s.slice(at + m.length)) && !/[\d０-９]+\s*[^\s\d、，]{0,2}$/.test(s.slice(0, at))))) out += qtyHTML(qty);
        last = at + m.length; return m;
      });
      return out + groupNote(s.slice(last));
    };
  }

  function richText(text, data, q){
    let out = '', last = 0;
    text = String(text || '');
    const link = itemLinker([...(q?.it || []), ...(q?.ri || []), ...(q?.ho || []).map(([id, n]) => [id, n])], Object.assign(qtyNotes(q), { mons: q?.mo || [], stages: data.stages }));
    text.replace(LINK, (m, st, id, x, y, name, at) => {
      out += link(text.slice(last, at));
      last = at + m.length;
      let stageName = data.stages[st] || '';
      if(!Number(id) && !(Number(x) || Number(y)) && Object.values(data.stages).includes(name)){
        // The link names a map itself: one chip that opens that map.
        out += `<button type="button" class="questMapLink" title="點擊開啟地圖" data-quest-map="${esc(name)}" data-quest-map-name="" data-quest-map-npc="">${esc(name)}</button>`;
        return m;
      }
      if(Number(id)){
        const xy = Number(x) || Number(y) ? ` (${x}, ${y})` : '';
        out += `<button type="button" class="questNpc" title="${esc(`${stageName}${xy}・點擊看對話與地圖位置`)}" data-quest-npc="${esc(st)}:${esc(id)}">${esc(name)}</button>`;
        return m;
      }else{
        // A place (no NPC): the game's own coordinates from the quest file, as shown in game.
        const has = Number(x) || Number(y);
        out += stageName
          ? `<button type="button" class="questMapLink" title="${esc(`${stageName}${has ? ` (${x}, ${y})` : ''}・點擊在地圖上標出位置`)}" data-quest-map="${esc(stageName)}" data-quest-map-name="${esc(name)}" data-quest-map-npc=""${has ? ` data-quest-map-x="${esc(x)}" data-quest-map-y="${esc(y)}"` : ''}>${esc(name)}</button>`
          : `<b class="questPlace">${esc(name)}</b>`;
        if(has) out += `<small class="questGameXY" title="遊戲內座標">(${esc(x)}, ${esc(y)})</small>`;
        return m;
      }
    });
    out += link(text.slice(last));
    return out;
  }

  // V872: 白話步驟（data/quest_simple.json，依任務 ID 對應每個步驟）。原文裡的 NPC／地點連結
  // 名稱若出現在白話句中就原地換成同一個連結；句中出現的地圖名稱也變成可開地圖的連結；
  // 對不上的 NPC 連結放在句子後面。原文收在「原文」裡。
  function simpleStepHTML(simple, orig, data, q, step){
    const toks = [...String(orig || '').matchAll(LINK)].map(m => ({ tok: m[0], name: m[5] }));
    const stageIds = data.stageIdByName || (data.stageIdByName = new Map(Object.entries(data.stages).map(([id, n]) => [n, id])));
    const names = data.stageNamesLong || (data.stageNamesLong = [...stageIds.keys()].filter(n => n && n.length >= 2).sort((a, b) => b.length - a.length));
    let text = String(simple), rest = [];
    const swap = (name, tok) => {
      // only outside links already placed
      const parts = text.split(/(⟦[^⟧]*⟧)/);
      for(let i = 0; i < parts.length; i += 2){
        const at = parts[i].indexOf(name);
        if(at >= 0){ parts[i] = parts[i].slice(0, at) + tok + parts[i].slice(at + name.length); text = parts.join(''); return true; }
      }
      return false;
    };
    for(const t of toks){
      if(!t.name) continue;
      const outside = text.split(/⟦[^⟧]*⟧/).some(part => part.includes(t.name));
      if(outside) swap(t.name, t.tok);
      else if(!text.includes(t.name) && Number(t.tok.split(',')[1])) rest.push(t.tok);
    }
    for(const n of names) if(text.includes(n)) swap(n, `⟦${stageIds.get(n)},0,0,0,${n}⟧`);
    const extra = [...new Set(rest)].map(t => richText(t, data, q)).join('<i>、</i>');
    const extraMo = data.simpleMo && data.simpleMo[q.i];
    const qs = extraMo ? Object.assign({}, q, { mo: [...(q.mo || []), ...extraMo] }) : q;
    // 同一張地圖點名兩隻以上的怪：一個按鈕把它們全標在地圖上（data/quest_simple.json 的 all）
    const groups = (data.simpleAll && data.simpleAll[q.i] && data.simpleAll[q.i][step]) || [];
    const allBtn = groups.filter(([st]) => data.stages[st]).map(([st, l]) => `<button type="button" class="questMonAll" title="${esc(l.join('、'))}" data-quest-map="${esc(data.stages[st])}" data-quest-map-name="${esc(l.join('、'))}" data-quest-map-npc="">全部標在地圖${groups.length > 1 ? `・${esc(data.stages[st])}` : ''}</button>`).join('');
    return `<span class="questSimple">${richText(text, data, qs)}</span>${allBtn}${extra ? `<span class="questSimpleNpc">${extra}</span>` : ''}<details class="questOrig"><summary>原文</summary><div>${richText(orig, data, q)}</div></details>`;
  }

  // V1091：轉職任務走到關卡地圖時，附上地圖頁「副本流程」的導引（#/map/<id>/flow 直接打開流程）
  const STEP_FLOWS = [['五派禁地', [[116, '五派禁地一層'], [117, '五派禁地二層']]], ['天授之間', [[211, '天授之間']]],
    ['神煉之間', [[212, '神煉之間']]], ['武冠台參與賽事', [[109, '神州武冠台']]]];
  function flowLinksHTML(text){
    const hit = STEP_FLOWS.filter(([k]) => String(text || '').includes(k)).flatMap(([, l]) => l);
    return hit.length ? `<div class="questFlowLinks"><div class="questFlowHead">⚔ 這一步有地圖流程，點開一步一步看怪物位置與過關條件</div><div class="questFlowBtns">${hit.map(([id, n]) => `<a class="questFlowLink" href="#/map/${id}/flow">${esc(n)}　副本流程 ›</a>`).join('')}</div></div>` : '';
  }

  function limits(q){
    const out = [];
    if(q.tag) out.push(q.tag);
    if(q.lv || q.mx) out.push(q.mx ? `等級 ${q.lv || 1}～${q.mx}` : `等級 ${q.lv}+`);
    if(q.cl) out.push('限' + q.cl);
    if(q.sx) out.push('限' + q.sx + '性');
    if(q.fm) out.push(q.fm);
    if(q.rp) out.push('可重解');
    if(q.tm) out.push('組隊任務');
    return out;
  }

  // V845: 接任務的 NPC 與位置——任務敘述的第一個 NPC 連結；沒有就用 NPC 對話找到的接任務者
  // （data/quest_starts.json，tools/build_quest_starts.py）；再沒有就用敘述裡指定的地點。
  // V1123：「怎麼去」按鈕——這個地點對得到全地圖導覽的車站，就從京城查路線過去
  function routeBtn(st, data){
    const to = data.wmNames && data.wmNames[String(st)];
    if(!to || to === '京城') return '';
    return `<button type="button" class="questRoute" data-quest-route="${esc(to)}" title="在全地圖導覽查從京城到「${esc(to)}」的路線">🧭 怎麼去${esc(to)}</button>`;
  }
  function stepStage(text){
    const m = String(text || '').match(/⟦(\d+),/);
    return m ? m[1] : '';
  }
  function questGiver(q, data){
    const d = String(q.d || '');
    let m = d.match(/⟦(\d+),([1-9]\d*),(\d+),(\d+),([^⟧]+)⟧/);
    if(m) return { st: m[1], id: m[2], x: m[3], y: m[4], name: m[5] };
    const f = data.starts && data.starts[q.i];
    if(f) return { st: String(f[0]), id: String(f[1]), x: String(f[2]), y: String(f[3]), name: f[4] };
    m = d.match(/⟦(\d+),0,(\d+),(\d+),([^⟧]+)⟧/);
    if(m && (Number(m[2]) || Number(m[3]))) return { st: m[1], id: '', x: m[2], y: m[3], name: m[4] };
    return null;
  }
  function questGiverHTML(q, data){
    const g = questGiver(q, data);
    if(!g) return '';
    const sn = data.stages[g.st] || '';
    const who = g.id
      ? `<button type="button" class="questNpc" title="點擊看對話與地圖位置" data-quest-npc="${esc(g.st)}:${esc(g.id)}">${esc(g.name)}</button>`
      : `<b class="questPlace">${esc(g.name)}</b>`;
    const map = sn ? `<button type="button" class="questMapLink questGiverMap" title="在地圖上標出位置" data-quest-map="${esc(sn)}" data-quest-map-name="${esc(g.name)}" data-quest-map-npc="${esc(g.id)}"${g.id ? '' : ` data-quest-map-x="${esc(g.x)}" data-quest-map-y="${esc(g.y)}"`}>${esc(sn)}</button>` : '';
    return `<div class="questGiver"><span>接任務</span>${who}${map}<b class="questSpotXY">(${esc(g.x)}, ${esc(g.y)})</b>${routeBtn(g.st, data)}</div>`;
  }

  // V963 任務道具取得提示（data/quest_item_hints.json）：對話交代的怪物，同一張地圖的併成一顆按鈕，點了在地圖上標出
  function hintButtons(id, data){
    const h = id && data.hints && data.hints[id];
    if(!h) return '';
    const byMap = new Map();
    for(const [mon, sts] of h.mo || []){
      const st = (sts || []).find(x => (h.st || []).includes(x)) || (sts || [])[0];
      if(!st || !data.stages[st]) continue;
      if(!byMap.has(st)) byMap.set(st, []);
      byMap.get(st).push(mon);
    }
    const btns = [...byMap].map(([st, mons]) => `<button type="button" class="questMonLink" title="${esc(h.t)}" data-quest-map="${esc(data.stages[st])}" data-quest-map-name="${esc(mons.join('、'))}" data-quest-map-npc=""${h.pt && h.pt[st] ? ` data-quest-map-pts="${esc(h.pt[st].map(p => p.join(',')).join(';'))}"` : ''}>${esc(mons.join('、'))}<small>${esc(data.stages[st])}</small></button>`);
    for(const st of h.st || []) if(!byMap.has(st) && data.stages[st]) btns.push(`<button type="button" class="questMapLink" title="${esc(h.t)}" data-quest-map="${esc(data.stages[st])}" data-quest-map-name="" data-quest-map-npc="">${esc(data.stages[st])}</button>`);
    return btns.join('<i>、</i>');
  }
  // 步驟裡提到、但客戶端查不到掉落的道具：在那一步下面直接列「道具：打 怪物（地圖）」；步驟本來就寫了那些怪就不重複
  function stepHintsHTML(q, step, data){
    if(!data.hints) return '';
    const text = plain(q.s[step]) + ' ' + String((data.simple && data.simple[q.i] && data.simple[q.i][step]) || '');
    const rows = [];
    // V1031：這一步提到的道具若有掉落機率（地圖事件），直接列在步驟下面；步驟文字已寫了 % 的不重複
    const covered = new Set();
    if(!/\d+(?:\.\d+)?\s*%/.test(text)) for(const r of ((data.drops || {})[q.i] || [])){
      const name = r[1], base = name.replace(/（.*?）/g, ''), tail = base.includes('的') ? base.slice(base.lastIndexOf('的') + 1) : '';
      const hit = [name, base, tail].find(n => n && n.length >= 2 && text.includes(n));
      // 地圖事件記得是哪一步掉的：有步驟就照步驟，沒有才看文字有沒有提到
      if(r[5] != null && r[5] >= 0 ? r[5] !== step : !hit) continue;
      if(hit) covered.add(hit);
      rows.push({ id: 'd' + r[0] + r[3], html: `<div class="questStepHint"><b>${esc(name)}</b><span class="questDropPct">約 ${+(+r[3]).toFixed(3)}%</span>${dropMonButtons(r[4], data)}</div>` });
    }
    for(const [id, name] of [...(q.ho || []), ...(q.it || [])].map(r => [String(r[0] || ''), r[1]])){
      const h = data.hints[id];
      if(!h || !name || !text.includes(name) || rows.some(r => r.id === id) || (h.stp && !h.stp.includes(step))) continue;
      if([...covered].some(c => c.includes(name) || name.includes(c))) continue;
      const mons = (h.mo || []).map(m => m[0]);
      if(mons.length && mons.every(m => text.includes(m))) continue;
      const btns = hintButtons(id, data);
      if(btns) rows.push({ id, html: `<div class="questStepHint"><b>${esc(name)}</b><span>${mons.length ? '打' : '在'}</span>${btns}${h.x ? `<small class="questHintNote">${esc(h.x)}</small>` : ''}</div>` });
    }
    return rows.map(r => r.html).join('');
  }
  function dropMonButtons(mons, data){
    const byMon = new Map();
    for(const [m, st] of mons) (byMon.get(m) || byMon.set(m, []).get(m)).push(String(st));
    return [...byMon].map(([m, sts]) => {
      const names = sts.map(st => data.stages[st]).filter(Boolean);
      return `<button type="button" class="questMonLink" title="點擊開啟地圖" data-quest-map="${esc(names[0] || '')}" data-quest-map-name="${esc(m)}" data-quest-map-npc="">${esc(m)}${names.length ? `<small>${esc(names.join('、'))}</small>` : ''}</button>`;
    }).join('<i>、</i>');
  }
  // V1029 掉落機率：同一道具、同一機率的怪合併；同名怪在多張地圖列成「怪（地圖、地圖）」
  function dropRatesHTML(q, data){
    const rows = (data.drops || {})[q.i];
    if(!rows || !rows.length) return '';
    const li = rows.map(([id, name, qty, pct, mons]) => {
      const monHtml = dropMonButtons(mons, data);
      return `<li><button type="button" class="questItemLink" data-quest-item="${esc(id)}">${esc(name)}</button>${qty > 1 ? ` ×${qty}` : ''}<span class="questDropPct">約 ${+(+pct).toFixed(3)}%</span>${monHtml}</li>`;
    }).join('');
    return `<div class="questMeta"><b>掉落機率</b><small class="questDropNote">依遊戲資料：每打倒一隻的機率</small><ul class="questDrops">${li}</ul></div>`;
  }
  // 連續任務：上一個（前置任務）／下一個（以這個任務為前置的任務）
  function questChainHTML(q, data){
    if(!data._next){
      data._next = new Map();
      for(const x of data.quests) for(const n of x.pre || []) (data._next.get(n) || data._next.set(n, []).get(n)).push(x.n);
    }
    const prev = q.pre || [], next = [...new Set(data._next.get(q.n) || [])];
    if(!prev.length && !next.length) return '';
    const btns = list => list.map(n => `<button type="button" class="questItem" data-quest-find="${esc(n)}">${esc(n)}</button>`).join('');
    return `<div class="questChain">${prev.length ? `<div><b>◀ 上一個任務</b><div class="questItems">${btns(prev)}</div></div>` : ''}${next.length ? `<div><b>下一個任務 ▶</b><div class="questItems">${btns(next)}</div></div>` : ''}</div>`;
  }
  function questBodyHTML(q, data){
    // V965：資料片主線任務的道具已列在上方「主線任務道具一覽」，卡片內不再重複列繳交道具與任務道具
    const inOverview = q.c === '資料片任務' && q.tag === '主線任務';
    const items = (q.it || []).map(([id, name]) => id ? `<button type="button" class="questItem" data-quest-item="${esc(id)}">${esc(name)}</button>` : `<span class="questItem">${esc(name)}</span>`).join('');
    return `<div class="questBody">
      ${questGiverHTML(q, data)}
      ${questChainHTML(q, data)}
      ${q.d ? `<p class="questStart"><span>開始</span>${richText(q.d, data, q)}</p>` : ''}
      ${q.s.length ? `<ol class="questSteps">${(() => { let prevTo = data.wmNames && data.wmNames[String((questGiver(q, data) || {}).st)] || ''; return q.s.map((s, i) => { const stTo = data.wmNames && data.wmNames[stepStage(s)] || ''; const route = stTo && stTo !== prevTo ? routeBtn(stepStage(s), data) : ''; if(stTo) prevTo = stTo; const sim = data.simple && data.simple[q.i] && data.simple[q.i][i]; const tg = (q.tg || []).find(t => t[0] === i); const pts = (q.pt || []).filter(t => t[0] === i); const hintRows = stepHintsHTML(q, i, data) + flowLinksHTML(s); const stepHtml = bossInline(sim ? simpleStepHTML(sim, s, data, q, i) : richText(s, data, q), q, i, data); return `<li>${hintRows && stepHtml.includes('<details class="questOrig">') ? stepHtml.replace('<details class="questOrig">', hintRows + '<details class="questOrig">') : stepHtml + hintRows}${pts.length ? `<div class="questSpots"><span>地點</span>${pts.map(([, st, x, y, msg]) => `<div class="questSpot"><button type="button" class="questCoord" title="在地圖上標出位置" data-quest-map="${esc(data.stages[st] || '')}" data-quest-map-name="觸發點" data-quest-map-npc="" data-quest-map-x="${esc(x)}" data-quest-map-y="${esc(y)}">${esc(data.stages[st] || '')}</button><b class="questSpotXY">(${esc(x)}, ${esc(y)})</b>${msg ? `<small>「${esc(msg)}」</small>` : ''}</div>`).join('')}</div>` : ''}${tg ? `<div class="questTargets"><span>對象</span>${tg[1].map(([st, id, nm]) => `<button type="button" class="questNpc" title="${esc(`${data.stages[st] || ''}・點擊看對話與地圖位置`)}" data-quest-npc="${esc(st)}:${esc(id)}">${esc(nm)}</button>`).join('<i>、</i>')}</div>` : ''}${route ? `<div class="questRouteRow">${route}</div>` : ''}</li>`; }).join(''); })()}</ol>` : ''}
      ${!inOverview && (q.ho || []).length ? `<div class="questMeta"><b>繳交道具與數量</b><ul class="questHandins">${q.ho.map(([id, n, qty, who]) => `<li>${id ? `<button type="button" class="questItemLink" data-quest-item="${esc(id)}">${esc(n)}</button>` : esc(n)} <span>${esc(qty).replace(/（(月服|免服)）/g, '<em class="questSrv" data-srv="$1">$1</em>')}</span>${who ? ` <small>${esc(who)}</small>` : ''}</li>`).join('')}</ul></div>` : ''}
      ${!inOverview && items ? `<div class="questMeta"><b>任務道具</b><div class="questItems">${items}</div></div>` : ''}
      ${!inOverview ? dropRatesHTML(q, data) : ''}
      ${q.r ? `<div class="questMeta"><b>獎勵${q.rx ? '<small class="questRewardNote">依選擇或結果不同，以下擇一</small>' : ''}</b><ul class="questRewards">${q.r.map(r => `<li>${rewardHTML(r, itemLinker(q.ri))}</li>`).join('')}</ul></div>` : ''}
    </div>`;
  }

  // V1131/V1133：打王的那一步，怪物名稱後面直接標重生時間（data/boss_respawn.json 的 steps；原文不動）
  function bossInline(html, q, i, data){
    const br = data && data.bossRespawn; const keys = br && br.steps && br.steps[String(q.i)] && br.steps[String(q.i)][String(i)];
    if(!keys || !keys.length) return html;
    const cut = html.indexOf('<details class="questOrig">');
    let head = cut >= 0 ? html.slice(0, cut) : html; const tail = cut >= 0 ? html.slice(cut) : '';
    for(const k of keys){
      const b = br.bosses[k]; if(!b) continue;
      const tip = `${b.map}${b.note ? '；' + b.note : ''}；${b.src}`;
      const tag = `<small class="questRespawn" title="${esc(tip)}">重生約 ${esc(b.time)}</small>`;
      // 只找畫面上的文字（避開標籤屬性裡的名字）
      let at = -1, name = '';
      for(const m of (b.match || [b.name])){
        const re = /<[^>]*>|[^<]+/g; let t;
        while((t = re.exec(head))){ if(t[0][0] !== '<'){ const k = t[0].indexOf(m); if(k >= 0){ at = t.index + k; break; } } }
        if(at >= 0){ name = m; break; }
      }
      if(at < 0){ head += tag; continue; }
      let pos = at + name.length;
      while(head.startsWith('</', pos)){ const gt = head.indexOf('>', pos); if(gt < 0) break; pos = gt + 1; }
      head = head.slice(0, pos) + tag + head.slice(pos);
    }
    return head + tail;
  }

  // V780: the closed card already tells level, where it starts, how long it is and what it pays
  function questFactsHTML(q, data){
    const g = data && data.stages ? questGiver(q, data) : null;
    const start = g ? g.name : (String(q.d || '').match(/⟦\d+,\d+,\d+,\d+,([^⟧]+)⟧/) || [])[1];
    const where = data && data.stages ? (g && data.stages[g.st]) || data.stages[q.m] : '';
    const reward = rewardNums((q.r || []).join('、'));
    const facts = [
      q.lv ? `<span class="qfLv">Lv.${esc(q.lv)}</span>` : '',
      start || where ? `<span class="qfFrom">${esc([where, start].filter(Boolean).join('・'))}</span>` : '',
      q.s && q.s.length ? `<span>${q.s.length} 個步驟</span>` : '',
      reward ? `<span class="qfReward" title="${esc(reward)}">${esc(reward.length > 40 ? reward.slice(0, 40) + '…' : reward)}</span>` : ''
    ].filter(Boolean);
    return facts.length ? `<span class="questFacts">${facts.join('')}</span>` : '';
  }
  function questHeadHTML(q, data){
    return `<span class="questName">${esc(q.n)}</span><span class="questTags">${limits(q).map(t => `<em${t === '主線任務' ? ' class="questMainTag"' : ''}>${esc(t)}</em>`).join('')}</span>${questFactsHTML(q, data)}`;
  }

  window.renderQuestPreviewHTML = async function(id){
    const data = await loadQuests();
    // 「任務ID@步驟」：全站搜尋點進來時標出那一步
    const [qid, stepRaw] = String(id).split('@');
    let q = data.byId.get(Number(qid));
    // V1120：分享連結可以直接寫任務名稱（#/quest/乾坤震，武論眾神）
    if(!q && !/^\d+$/.test(qid)){ const nm = String(qid).trim(); for(const x of data.byId.values()){ if(x.n === nm){ q = x; break; } } }
    if(!q) throw Error('找不到這個任務');
    let body = questBodyHTML(q, data);
    const step = stepRaw === undefined ? -1 : Number(stepRaw);
    if(step >= 0){
      const at = body.indexOf('<ol class="questSteps">');
      if(at >= 0){
        let pos = at, n = -1;
        while(n < step && (pos = body.indexOf('<li>', pos + 1)) >= 0) n++;
        if(pos >= 0) body = body.slice(0, pos) + '<li class="questStepHl" id="questStepHl">' + body.slice(pos + 4);
      }
    }
    setTimeout(() => document.getElementById('questStepHl')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
    return `<div class="itemGroupedDetail questPreview"><h1>${esc(q.n)}</h1><div class="questTags">${[q.c + '・' + q.g, ...limits(q)].map(t => `<em${t === '主線任務' ? ' class="questMainTag"' : ''}>${esc(t)}</em>`).join('')}</div>${body}</div>`;
  };

  // Items → quests that use or mention them (search).
  window.szoQuestRows = async function(raw, limit){
    const q = norm(raw); if(q.length < 2) return [];
    const data = await loadQuests();
    const out = [], seen = new Set();
    // 對到的是哪一步（任務道具名稱或文字出現在步驟裡）
    const stepOf = quest => (quest.s || []).findIndex(t => norm(plain(t)).includes(q));
    const push = (quest, why) => { if(seen.has(quest.i)) return; seen.add(quest.i); const st = norm(quest.n) === q ? -1 : stepOf(quest); out.push({ kind: 'quest', id: st >= 0 ? quest.i + '@' + st : quest.i, label: quest.n, sub: `${why}${st >= 0 ? `・第 ${st + 1} 步` : ''}${quest.lv ? '・Lv.' + quest.lv : ''}・${quest.c === '資料片任務' ? quest.g : (data.stages[quest.m] || quest.g)}` }); };
    for(const quest of data.quests) if(norm(quest.n) === q) push(quest, quest.c);
    for(const quest of data.quests) if((quest.it || []).some(([, n]) => norm(n) === q)) push(quest, `需要／取得「${raw.trim()}」`);
    for(const quest of data.quests) if(norm(quest.n).includes(q)) push(quest, quest.c);
    for(const quest of data.quests) if((quest.it || []).some(([, n]) => norm(n).includes(q))) push(quest, '任務道具：' + quest.it.filter(([, n]) => norm(n).includes(q)).map(x => x[1]).slice(0, 2).join('、'));
    if(q.length >= 2) for(const quest of data.quests){ if(limit && out.length >= limit) break; if(norm(plain(quest.d) + plain((quest.s || []).join(''))).includes(q)) push(quest, `內容提到「${raw.trim()}」`); }
    return limit ? out.slice(0, limit) : out;
  };

  function filtered(data){
    const q = norm(state.query);
    if(q){
      // 搜尋用文字只算一次（每打一個字都重算任務敘述會讓手機輸入變慢）
      return data.quests.filter(x => (x._q ||= norm(x.n + '\n' + plain(x.d) + plain((x.s || []).join('')) + '\n' + (x.it || []).map(([, n]) => n).join('\n'))).includes(q));
    }
    return data.quests.filter(x => inCat(x, data) && (!state.group || x.g === state.group));
  }

  // tab order chosen by the site owner; any new category goes after these
  // 分類上方的提醒（站長手寫）。鍵為「任務類別|分類」；每行一點。
  // 連結寫法：[[g:資料片分類]] 跳到該資料片的任務、[[q:任務名稱]] 開任務資訊、[[i:道具ID|道具名稱]] 開道具資訊。
  const GROUP_NOTES = {
    '轉職任務|四轉': [
      '需能進入香格里拉神廟（至少要完成[[g:五派頂峰]]的「[[q:香格里拉之路]]」取得[[i:24198|香格里拉之鑰]]，或使用[[i:24199|香格里拉遁天符]]入內）。',
      '建議先解完[[g:五派頂峰]]主線。'
    ],
    '轉職任務|五轉': [
      '等級 200 以上，名聲絕對值 ≥ 51000。',
      '需攜帶[[i:29271|寂滅淨元]]×1（終末之塔特定樓層守關者或[[i:21453|大將軍錦囊]]隨機取得），交給自己職業的皇城導師。',
      '免費伺服器另需[[i:29275|五階轉職心法]]×1，最後向飛雲大將軍晉階時使用。',
      '需完成[[g:無間煉獄]]、[[g:十字聖戰]]、[[g:問頂仙途]]、[[g:俠者無敵]]、[[g:勝者為王]]、[[g:唯我頂天]]等六大主線。',
      '劍俠需額外完成[[g:地火神兵]]「[[q:與狂戰將的對決]]」，取得進入神兵塚資格。'
    ]
  };
  function noteLineHTML(line){
    return line.split(/(\[\[[gqi]:[^\]]+\]\])/).map(part => {
      const m = /^\[\[([gqi]):([^\]]+)\]\]$/.exec(part);
      if(!m) return esc(part);
      if(m[1] === 'g') return `<button type="button" class="questNoteLink" data-quest-goto="${esc(m[2])}" title="查看「${esc(m[2])}」資料片任務">${esc(m[2])}</button>`;
      if(m[1] === 'q') return `<button type="button" class="questNoteLink" data-quest-find="${esc(m[2])}" title="查看任務內容">${esc(m[2])}</button>`;
      const [id, name] = m[2].split('|');
      return `<button type="button" class="questNoteLink questNoteItem" data-quest-item="${esc(id)}" title="查看道具資訊">${esc(name || id)}</button>`;
    }).join('');
  }
  function groupNoteHTML(cat, group){
    const lines = GROUP_NOTES[cat + '|' + group];
    if(!lines) return '';
    return `<div class="questGroupNote"><b>開始前請先確認</b><ul>${lines.map(l => `<li>${noteLineHTML(l)}</li>`).join('')}</ul></div>`;
  }
  const CAT_ORDER = ['資料片任務','一般任務','職業任務','轉職任務','聯動任務','新手任務'];
  // V792: 主線所需道具一覽 (data/quest_main_mats.json, tools/build_main_quest_mats.py)
  let matsPromise = null;
  function loadMainMats(){
    if(!matsPromise){
      const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
      const get = url => fetch(url + '?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      matsPromise = Promise.all([get('data/quest_main_mats.json'), get('data/search_icons.json')]).then(([mats, icons]) => ({ mats, icons }));
    }
    return matsPromise;
  }
  // V964：主線任務道具一覽（可收合，記住開關）—— 這個版本所有主線任務要交的道具，照主線順序、步驟先後排；
  // 要自己先準備的材料（data/quest_main_mats.json）用金框標出
  function mainMatsHTML(group, m, data){
    const prep = new Map((m?.mats?.[group] || []).map(([id, name, qty]) => [String(id), qty]));
    const mains = (data?.quests || []).filter(x => x.g === group && x.tag === '主線任務');
    if(!mains.length && !prep.size) return '';
    const media = window.SZO_ASSET_MEDIA;
    const icon = id => { try{ const ic = m.icons?.items?.[id]; const src = ic && media ? media.itemIconSrc({ ID: id, Icon: ic }) : ''; return src ? `<img src="${esc(src)}" alt="" loading="lazy">` : '<i></i>'; }catch(e){ return '<i></i>'; } };
    // V966：整個版本合成一張清單（照主線、步驟先後），同一道具跨任務、跨步驟要交好幾次的加總；
    // 需自己準備的材料用 quest_main_mats.json 的總數（已算進每一步與傳送消耗）
    const list = new Map();
    for(const q of mains){
      // 依道具在步驟裡第一次出現的位置排（原文找不到就看白話步驟，再找不到就去掉開頭的字找，例如「穹天冑甲片」→「冑甲片」）
      const texts = (q.s || []).map((t, k) => plain(t) + '\n' + String((data.simple && data.simple[q.i] && data.simple[q.i][k]) || ''));
      // 去掉開頭的字最多留到 3 個字，而且只在這個任務的繳交道具用（太短會對到別的，例如「白虎真元」→「真元」）
      const at = (name, strict) => {
        for(let cut = 0; cut <= (strict ? 0 : Math.max(0, name.length - 3)); cut++){
          const key = name.slice(cut);
          for(let k = 0; k < texts.length; k++){ const p = texts[k].indexOf(key); if(p >= 0) return k * 10000 + p; }
        }
        return 1e9;
      };
      // 需自己準備、但這個任務的繳交清單沒列的（例如傳送門消耗的祭錫、紀元裂片），步驟有提到就排在這個任務裡
      const extraPrep = [...prep.keys()].filter(id => !list.has(id) && !(q.ho || []).some(r => String(r[0]) === id))
        .map(id => ({ id, name: (m.mats[group].find(x => String(x[0]) === id) || [])[1] || id, qty: prep.get(id) }))
        .map(r => ({ ...r, step: at(r.name, true) })).filter(r => r.step < 1e9);
      // 步驟裡找不到名稱的（例如「6 種聖獸真元」沒寫出每種名字），跟著繳交清單裡前一個道具的位置走，維持清單原本的先後
      const hoRows = (q.ho || []).filter(([id]) => id).map(r => ({ id: String(r[0]), name: r[1], qty: String(r[2] || '').replace(/^×/, ''), step: at(r[1]) }));
      let prevStep = -1;
      for(const r of hoRows){ if(r.step >= 1e9) r.step = prevStep + 0.5; else prevStep = r.step; }
      for(const r of [...hoRows, ...extraPrep].sort((a, b) => a.step - b.step)){
        const hit = list.get(r.id);
        if(!hit){ list.set(r.id, { ...r, nums: [r.qty] }); continue; }
        hit.nums.push(r.qty);
      }
    }
    for(const [id, qty] of prep) if(!list.has(id)) list.set(id, { id, name: (m.mats[group].find(x => String(x[0]) === id) || [])[1] || id, nums: [qty] });
    const rows = [...list.values()].map(r => {
      if(prep.has(r.id)) return { ...r, qty: prep.get(r.id) };
      const n = r.nums.map(Number);
      return { ...r, qty: n.every(Number.isFinite) ? String(n.reduce((a, b) => a + b, 0)) : r.nums.join('＋') };
    });
    const blocks = `<div class="questMatList">${rows.map(r => `<button type="button" class="questMat${/^\d+$/.test(r.qty) ? '' : ' questMatLong'}${prep.has(r.id) ? ' questMatNeed' : ''}" data-item="${esc(r.id)}"${prep.has(r.id) ? ' title="需要自己先準備"' : ''}>${icon(r.id)}<span>${esc(r.name)}</span><b>×${esc(r.qty)}</b></button>`).join('')}</div>`;
    const extra = [];
    let open = false;
    try{ open = localStorage.getItem('szoQuestMatsOpen') === '1'; }catch(e){}
    return `<details class="questMats" data-quest-mats${open ? ' open' : ''}><summary><h2>主線任務道具一覽<small>${esc(group)}・主線全部任務加總${prep.size ? '・紅框為需自己準備' : ''}</small></h2></summary>${blocks}${extra.length ? `<div class="questMatQuest"><h3>其他需準備</h3><div class="questMatList">${extra.map(([id, qty]) => `<button type="button" class="questMat questMatNeed" data-item="${esc(id)}" title="需要自己先準備">${icon(id)}<span>${esc((m.mats[group].find(x => String(x[0]) === id) || [])[1] || id)}</span><b>×${esc(qty)}</b></button>`).join('')}</div></div>` : ''}</details>`;
  }
  const catsInOrder = cats => cats.slice().sort((a, b) => (CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99));
  // V858: 打字時只更新搜尋結果，不重畫輸入框；注音／倉頡等輸入法組字中不搜尋（以前整頁重畫會把正在打的字吃掉、像卡住）
  async function renderQuestPage(editingInput){
    const reader = document.getElementById('reader');
    if(!reader) return;
    let data;
    let mats = null;
    try{ [data, mats] = await Promise.all([loadQuests(), loadMainMats()]); }catch(e){ reader.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const groups = (data.groups[state.cat] || []).filter(g => data.quests.some(x => inCat(x, data) && x.g === g));
    // V962：版本／地圖／職業改成下拉選單，版面精簡
    const classRow = state.cat === '職業任務' ? `<label><span>職業</span><select data-quest-cls-select>${CLASSES.map(c => `<option value="${esc(c)}"${c === state.cls ? ' selected' : ''}>${esc(c)}（${data.quests.filter(x => x.c === state.cat && x.cl === c).length}）</option>`).join('')}</select></label>` : '';
    if(state.group && !groups.includes(state.group)) state.group = '';
    if(!state.group && !state.query) state.group = groups[0] || '';
    const list = filtered(data);
    // a small group opens its quests right away instead of leaving one closed bar
    if(!state.query && list.length <= 3) list.forEach(q => state.open.add(q.i));
    if(editingInput && !reader.contains(editingInput)) return;
    if(!editingInput) reader.innerHTML = `<section class="questPage">
      <div class="questHero"><h1>任務查詢</h1><p class="muted">資料取自遊戲任務檔，點 NPC 名稱看對話，點怪物或地點名稱直接在地圖上顯示位置。</p>
        <input id="questSearch" class="questSearch" type="search" placeholder="搜尋任務、NPC 或任務道具（例如：黑狗血）" value="${esc(state.query)}"></div>
      <div data-quest-results></div></section>`;
    reader.querySelector('[data-quest-results]').innerHTML = `
      ${state.query ? `<p class="questCount">「${esc(state.query)}」找到 ${list.length} 個任務 <button type="button" class="ghost" data-quest-clear>清除搜尋</button></p>` : `
      <div class="questTabs" role="tablist">${catsInOrder(data.cats).map(c => `<button type="button" role="tab" class="${c === state.cat ? 'active' : ''}" data-quest-cat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="questPick">${classRow}${groups.length ? `<label><span>${GROUP_LABEL[state.cat] || '分類'}</span><select data-quest-group-select>${groups.map(g => `<option value="${esc(g)}"${g === state.group ? ' selected' : ''}>${esc(g)}（${data.quests.filter(x => inCat(x, data) && x.g === g).length}）</option>`).join('')}</select></label>` : ''}</div>`}
      ${!state.query ? groupNoteHTML(state.cat, state.group) : ''}
      ${!state.query && state.cat === '資料片任務' ? mainMatsHTML(state.group, mats, data) : ''}
      <div class="questList">${list.slice(0, 200).map(q => `<details class="questCard${q.tag === '主線任務' ? ' questMain' : ''}" data-quest-id="${q.i}"${state.open.has(q.i) ? ' open' : ''}><summary>${questHeadHTML(q, data)}${state.query ? `<small>${esc(q.c)}・${esc(q.g)}</small>` : ''}</summary>${state.open.has(q.i) ? questBodyHTML(q, data) : ''}</details>`).join('') || '<div class="empty">沒有符合的任務。</div>'}</div>
      ${list.length > 200 ? `<p class="muted">只顯示前 200 筆，請輸入更精確的關鍵字。</p>` : ''}`;
  }
  window.renderQuestPage = renderQuestPage;
  window.openQuestPage = async function(query){
    state.query = query || '';
    if(typeof window.setView === 'function') await window.setView('quest');
  };

  let searchTimer = 0;
  const composing = new WeakSet();
  document.addEventListener('compositionstart', ev => { if(ev.target?.id === 'questSearch'){ clearTimeout(searchTimer); composing.add(ev.target); } });
  function scheduleQuestSearch(ev){
    if(ev.target?.id !== 'questSearch') return;
    clearTimeout(searchTimer);
    if(ev.isComposing || composing.has(ev.target)) return;
    const input = ev.target;
    searchTimer = setTimeout(() => {
      if(!input.isConnected) return;
      const q = input.value.trim();
      if(q === state.query) return;
      state.query = q;
      renderQuestPage(input);
    }, 250);
  }
  document.addEventListener('input', scheduleQuestSearch);
  document.addEventListener('compositionend', ev => { if(ev.target?.id !== 'questSearch') return; composing.delete(ev.target); scheduleQuestSearch(ev); });
  document.addEventListener('toggle', async ev => {
    const card = ev.target;
    if(!card?.matches?.('.questCard')) return;
    const id = Number(card.dataset.questId);
    if(card.open){
      state.open.add(id);
      if(!card.querySelector('.questBody')){ const data = await loadQuests(); card.insertAdjacentHTML('beforeend', questBodyHTML(data.byId.get(id), data)); }
    }else state.open.delete(id);
  }, true);
  document.addEventListener('toggle', ev => {
    if(ev.target?.matches?.('[data-quest-mats]')){ try{ localStorage.setItem('szoQuestMatsOpen', ev.target.open ? '1' : '0'); }catch(e){} }
  }, true);
  document.addEventListener('change', ev => {
    const t = ev.target;
    if(t.matches?.('[data-quest-group-select]')){ state.group = t.value; renderQuestPage(); }
    else if(t.matches?.('[data-quest-cls-select]')){ state.cls = t.value; state.group = ''; renderQuestPage(); }
  });
  document.addEventListener('click', async ev => {
    const t = ev.target;
    const cat = t.closest?.('[data-quest-cat]');
    if(cat){ state.cat = cat.dataset.questCat; state.group = ''; renderQuestPage(); return; }
    const cls = t.closest?.('[data-quest-cls]');
    if(cls){ state.cls = cls.dataset.questCls; renderQuestPage(); return; }
    const gotoGroup = t.closest?.('[data-quest-goto]');
    if(gotoGroup){
      state.cat = '資料片任務'; state.group = gotoGroup.dataset.questGoto; state.query = '';
      await renderQuestPage();
      document.querySelector('.questPage')?.scrollIntoView({ block: 'start' });
      return;
    }
    const group = t.closest?.('[data-quest-group]');
    if(group){ state.group = group.dataset.questGroup; renderQuestPage(); return; }
    if(t.closest?.('[data-quest-clear]')){ state.query = ''; renderQuestPage(); return; }
    const find = t.closest?.('[data-quest-find]');
    if(find){
      ev.preventDefault();
      const data = await loadQuests();
      const q = data.quests.find(x => x.n === find.dataset.questFind);
      if(q) window.SZO_PREVIEW?.open('quest', q.i);
      return;
    }
    const item = t.closest?.('[data-quest-item]');
    if(item){ ev.preventDefault(); window.SZO_PREVIEW?.open('item', item.dataset.questItem); return; }
    const npc = t.closest?.('[data-quest-npc]');
    if(npc){ ev.preventDefault(); window.SZO_PREVIEW?.open('npc', npc.dataset.questNpc); return; }
    const map = t.closest?.('[data-quest-map]');
    if(map){
      ev.preventDefault();
      if(typeof window.ensureMapPageLoaded === 'function') await window.ensureMapPageLoaded();
      const pts = map.dataset.questMapPts ? map.dataset.questMapPts.split(';').map(p => p.split(',').map(Number)) : null;
      const point = pts ? { x: pts[0][0], y: pts[0][1], pts } : map.dataset.questMapX ? { x: map.dataset.questMapX, y: map.dataset.questMapY } : undefined;
      await window.openMapSearchLocation?.(map.dataset.questMap, map.dataset.questMapName, map.dataset.questMapNpc || undefined, point);
    }
  });
})();
