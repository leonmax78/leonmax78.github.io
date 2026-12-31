// 兌換查詢: what to bring, which NPC, what you get. Data: data/exchanges.json (owner-approved list).
(function(){
  'use strict';
  const MATS_TAB = '常用拆解';
  const MATS_LABEL = '常用拆解・升階';
  // V1035：常用裡加入不是單一材料的熱門項目（以 @ 開頭），例：四聖祭台 無式仙者的發光／消光變換
  const MATS_SPECIAL = [{ key: '@發光消光變換', label: '發光消光變換（無式仙者）', hint: '四聖祭台的無式仙者：同一件 155、168、222 級限定神兵在發光／消光外觀之間互換。', rows: d => d.rows.filter(r => !r.dup && r.h === '發光消光變換') }];
  const JIGUAN_TAB = '@機關工坊';
  const WUGUAN_TAB = '@武冠摸彩';
  // V1036：抽獎類集中一個選單（tools/build_lottery.py → data/lottery.json）
  // V1042：侯利勇的三種神兵摸彩券
  const CHAO_TAB = '@超神兵摸彩', ZHEN_TAB = '@真神兵摸彩', SHEN_TAB = '@神兵摸彩';
  const LOTTERY = [[JIGUAN_TAB, '機關工坊速成軸'], [WUGUAN_TAB, '武冠兵甲摸彩券'], [CHAO_TAB, '超‧神兵摸彩券'], [ZHEN_TAB, '真‧神兵摸彩券'], [SHEN_TAB, '神兵摸彩券']];
  const isLot = t => LOTTERY.some(([k]) => k === t);
  // V1135：常用兌換（依資料片上方）：名聲兌換＝梵天劫 血宮寶物商；封獸兌換＝各資料片能換封獸禮券的地方（data/exchange_beasts.json）
  const FAME_TAB = '@名聲兌換', BEAST_TAB = '@封獸兌換';
  const COMMON = [[FAME_TAB, '名聲兌換'], [BEAST_TAB, '封獸兌換']];
  const isCommon = t => COMMON.some(([k]) => k === t);
  const state = { tab: MATS_TAB, map: '', pick: '', query: '', more: 0, view: (() => { try{ return localStorage.getItem('szo_ex_view') === 'game' ? 'game' : 'list'; }catch(e){ return 'list'; } })() };
  const CITIES = ['京城', '祁州城', '玄州城', '鬼城'];
  // An NPC standing in two or more main cities is listed once under 三城共通.
  const mapOf = npc => { const st = [...new Set(npc.p.map(p => p[2]))]; return st.filter(s => CITIES.includes(s)).length >= 2 ? '三城共通' : (st.find(s => CITIES.includes(s)) || st[0] || ''); };
  const PAGE = 600;
  let dataPromise = null;
  // V1134：月服／免服改成切換（分組名稱是「月服」「免服」或結尾「・月服」「・免服」）
  const srvOf = h => { const m = /(?:^|・)(月服|免服)$/.exec(h || ''); return m ? m[1] : ''; };
  let srvOn = false;  // 這次畫面有切換鈕：分組標題就不再寫月服／免服
  const hLabel = h => srvOn ? String(h || '').replace(/・?(月服|免服)$/, '') : (h || '');
  const defaultServer = () => { try{ return localStorage.getItem('szo-shop-server') === 'free' ? '免服' : '月服'; }catch(e){ return '月服'; } };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = v => { v = String(v ?? ''); if(window.SZO_LANGUAGE) v = window.SZO_LANGUAGE.toSimple(v); return v.toLowerCase().replace(/[\s　]+/g, ''); };

  function load(){
    if(!dataPromise){
      const v = encodeURIComponent(document.body?.dataset?.version || 'dev');
      // V856: 活動限定兌換另放在 data/exchanges_limited.json（手動整理自官方公告），活動結束後自動不顯示
      const limited = fetch('data/exchanges_limited.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
      const beasts = fetch('data/exchange_beasts.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      const lottery = fetch('data/lottery.json?v=' + v, { cache: 'force-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
      dataPromise = fetch('data/exchanges.json?v=' + v, { cache: 'force-cache' })
        .then(r => { if(!r.ok) throw Error('兌換資料載入失敗'); return r.json(); })
        .then(async d => {
          const raw = await limited;
          const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);  // 台灣日期
          // V909：可同時有多個限時活動（events），也可直接從 exchanges.json 依分組（h）挑出，例：S13 大秘境月服／免服
          d.limits = [];
          for(const L of (raw?.events || (raw ? [raw] : [])).slice().reverse()){
            // V1125：有 toTime（例如維修開始 11:00）就在那個時刻結束，沒有的到結束日午夜
            if(!L || !L.ver || (L.to && Date.now() >= Date.parse(L.to + 'T00:00:00+08:00') + (L.toTime ? (+L.toTime.split(':')[0] * 60 + +(L.toTime.split(':')[1] || 0)) : 1440) * 60e3)) continue;
            if(L.fromH){
              const hs = new Set(L.fromH.map(x => x[1]));
              d.rows = d.rows.concat(d.rows.filter(r => hs.has(r.h)).map(r => ({ ...r, v: L.ver, dup: 1 })));
            }else{
              const base = d.npcs.length;
              d.npcs = d.npcs.concat(L.npcs || []);
              d.rows = d.rows.concat((L.rows || []).map(r => ({ ...r, v: L.ver, p: base + r.p })));
              d.keep = (d.keep || []).concat((L.npcs || []).map((_, i) => base + i));  // 照公告順序列，不重排
            }
            d.vers = [L.ver, ...d.vers.filter(x => x !== L.ver)];
            d.limits.unshift(L);
          }
          d.lottery = await lottery;
          d.beasts = await beasts;
          return d;
        })
        .catch(e => { dataPromise = null; throw e; });
    }
    return dataPromise;
  }

  // 300,000,000,000 經驗 → 3000億
  const bigNum = n => n >= 1e8 && n % 1e6 === 0 ? `${(n / 1e8).toLocaleString()}億` : Number(n).toLocaleString();
  const item = ([name, qty, id]) => `${id ? `<button type="button" class="exItem" data-ex-item="${id}"><span class="exIcon" data-ex-icon="${id}"></span>${esc(name)}</button>` : `<span class="exItem plain">${esc(name)}</span>`}${typeof qty === 'string' ? `<span class="exQty">×${esc(qty)}</span>` : qty > 1 ? `<span class="exQty">×${bigNum(qty)}</span>` : ''}`;
  const items = list => list.map(item).join('<span class="exPlus">＋</span>');
  const rowHTML = r => `<li class="exRow"><span class="exGive">${r.m.length ? items(r.m) : '<span class="exItem plain">—</span>'}</span><b class="exArrow">→</b><span class="exGet">${r.pick ? `<span class="exItem plain">下列其中一款</span>${r.r[0][1] > 1 ? `<span class="exQty">×${Number(r.r[0][1]).toLocaleString()}</span>` : ''}` : items(r.r)}</span>${r.c ? `<small class="exTag">${esc(r.c)}</small>` : ''}${r.l ? `<small class="exTag dim">${esc(r.l)}</small>` : ''}${r.pick ? `<div class="exPickList">${r.r.map(x => item([String(x[0]).replace(/^降神魂魄/, ''), 1, x[2]])).join('、')}</div>` : ''}</li>`;
  const placesHTML = npc => npc.p.map(([sid, nid, stage, x, y]) => `<button type="button" class="exPlace" data-ex-npc="${sid}:${nid}" title="看 NPC 對話與地圖位置">${esc(stage)} <small>(${x}, ${y})</small></button>`).join('');

  // Many equipment pieces that all give the same thing (拆解 a whole set) read as one line:
  // 「玄宙武觀特仕神裝 第一階（任一件，共 12 件）→ 皇龍虹鉻 ×8」.
  const sig = list => list.map(x => x[0] + '×' + x[1]).join('|');
  // 「玉旭戰鑑神兵，最終第 5 階拆解」→「玉旭神兵第五階」、「帝星流特仕神裝， 2 星級」→「帝星流特仕 2 星」
  const ZHN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  function shortName(g){
    const s = String(g || '').replace(/\s+/g, '').replace(/^(拆解|升級|進化|晉升)/, '');
    const [head, rest = ''] = s.split(/[，,]/);
    if(!head) return '以下任一件';
    const star = head.match(/^.{1,2}流/); const series = star ? star[0] : head.slice(0, 2);
    const kind = ['特仕', '神兵', '稀有防具', '防具飾品', '防具、飾品', '防具', '飾品'].find(k => head.includes(k)) || head.slice(series.length).replace(/裝備$/, '');
    let m = (rest + head).match(/第([一二三四五六七八九十\d]+)階/);
    const lv = m ? `第${ZHN[Number(m[1])] || m[1]}階` : ((m = (rest + head).match(/(\d+)星級/)) ? `${m[1]}星` : '');
    // V840: 無限流的「稀有防具」就是無限流特仕
    const kindShown = series === '無限流' && kind === '稀有防具' ? '特仕' : kind;
    return lv ? series + kindShown + lv : head.replace(/(拆解|升級|升階|兌換|晉升)$/, '');
  }
  // common tail of the item names, e.g. 圓弧霜白寶石Ⅰ / 三角橄欖寶石Ⅰ → 寶石Ⅰ
  const head = names => { let t = names[0] || ''; for(const n of names) while(t && !n.startsWith(t)) t = t.slice(0, -1); return t; };
  let IV = {}, KEEP = new Set();
  // V843: 四轉第四重 → 4-4、四轉第一~三重 → 4-1~3（與其他四轉武器寫法一致）
  const fourX = t => String(t || '').replace(/四轉第([一二三四五六七八九十]+)(?:[~～]([一二三四五六七八九十]+))?重/g, (_, a, b) => `4-${zhNum(a)}${b ? '~' + zhNum(b) : ''}`);
  // 新星之驚雷劍、新星之火魄刀… → 新星武器；same level → 222級武器
  // 冠聖鑽 under the heading 聖鑽 → 聖鑽 (宇以太核 → 以太)
  const shortHead = (label, h) => h && !/[・]|月服|免服/.test(h) && label.includes(h) && !/第.+階|星|級/.test(label) ? h : label;
  function setName(many, g, headed){
    const names = many.map(m => m[0]), info = many.map(m => IV[m[2]]);
    const kind = info.every(x => x) ? (info.every(x => x[1] === 1) ? '武器' : '裝備') : '';
    if(/第[一二三四五六七八九十\d]+階|\d+星級/.test(String(g || '').replace(/\s+/g, ''))) return shortName(g);
    const pre = head(names).replace(/[之‧·]+$/, '');
    if(kind && pre.length >= 2) return pre + kind;
    // 四轉 weapons carry their 重 (7–20) as the level: 4-14武器
    const lv = n => n < 30 ? `4-${n}` : `${n}級`;
    if(kind && info.every(x => x[0])) return [...new Set(info.map(x => x[0]))].sort((a, b) => a - b).map(lv).join('、') + kind;
    const t = tail(names);
    return t.length >= (headed ? 2 : 3) ? t : shortName(g);
  }
  const tail = names => { let t = names[0] || ''; for(const n of names) while(t && !n.endsWith(t)) t = t.slice(1); return t; };
  function collapse(rs){
    const out = [], byKey = new Map();
    for(const r of rs){
      if(r.x){ out.push(r); continue; }  // 活動限定：每一列照公告分開列
      // same rewards and same other materials, only the first material differs
      // …or an upgrade of the same piece (騰陽威冕Ⅰ → 騰陽威冕Ⅱ, 圓弧霜白寶石Ⅰ → 圓弧霜白寶石Ⅱ)
      const up = r.m.length && r.r.length === 1 && r.m[0][0].length > 1 && r.m[0][0].slice(0, -1) === r.r[0][0].slice(0, -1);
      // 「將劍聖冑第四階升級至第五階」: every piece of one tier step is one line
      const tt = String(r.g || '').replace(/\s+/g, '').match(/第([一二三四五六七八九十\d]+)階升級至(?:終極|最終)?第([一二三四五六七八九十\d]+)階/);
      if(tt && r.m.length && r.r.length === 1){
        const k = ['T', tt[1], tt[2], r.m[0][1], sig(r.m.slice(1)), r.r[0][1], r.c || '', r.l || ''].join('#');
        if(!byKey.has(k)){ const box = { set: [], step: tt }; byKey.set(k, box); out.push(box); }
        byKey.get(k).set.push(r); continue;
      }
      const key = !r.m.length ? null : (r.h ? '' : r.g) + '#' + (up
        ? ['UP', r.m[0][1], sig(r.m.slice(1)), r.r[0][1], r.m[0][0] === r.r[0][0] ? '=' : r.m[0][0].slice(-1) + r.r[0][0].slice(-1), r.c || '', r.l || ''].join('#')
        : [r.m[0][1], sig(r.m.slice(1)), sig(r.r), r.c || '', r.l || ''].join('#'));
      if(key === null){ out.push(r); continue; }
      if(!byKey.has(key)){ const box = { set: [] }; byKey.set(key, box); out.push(box); }
      byKey.get(key).set.push(r);
    }
    return out.flatMap(x => {
      if(!x.set) return [x];
      if(x.set.length < (x.step ? 2 : 3) || x.set.some(r => IV[r.m[0][2]]?.[1] === 2)) return x.set;   // 仙器: list each
      const many = x.set.map(r => r.m[0]);
      const t = tail(many.map(m => m[0]));
      if(x.step) return [{ ...x.set[0], many, rest: x.set[0].m.slice(1), label: `第${x.step[1]}階`, same: true, stepN: tier(`第${x.step[1]}階`), r: [[`第${x.step[2]}階（同款）`, x.set[0].r[0][1], 0]] }];
      const row = { ...x.set[0], many, rest: x.set[0].m.slice(1), label: fourX(shortHead(setName(many, x.set[0].g, !!x.set[0].h), x.set[0].h)) };
      const r0 = x.set[0];
      if(r0.r.length === 1 && r0.m[0][0].slice(0, -1) === r0.r[0][0].slice(0, -1)){
        const rt = tail(x.set.map(r => r.r[0][0]));
        row.same = true;   // the piece itself is upgraded: N of the same piece, not any piece
        row.r = [[r0.m[0][0] === r0.r[0][0] ? (/光效/.test(r0.g) ? '原裝備（發光／消光）' : '原裝備') : rt.length >= 3 ? '同款' + rt : '同款下一階', r0.r[0][1], 0]];
      }
      return [row];
    });
  }
  // One line for the whole set, the pieces listed underneath as a note (first few, tap for all).
  const manyHTML = r => {
    const names = r.many.map(x => x[0]);
    const short = names.slice(0, 6).join('、') + (names.length > 6 ? `…等 ${names.length} 件` : '');
    return `<li class="exRow"><span class="exGive"><span class="exItem plain">${esc(r.label)}</span>${r.many[0][1] > 1 ? `<span class="exQty">×${Number(r.many[0][1]).toLocaleString()}</span>` : ''}<small class="exTag dim">${r.same ? '同一件' : '任一件'}</small>${r.rest.length ? '<span class="exPlus">＋</span>' + items(r.rest) : ''}</span><b class="exArrow">→</b><span class="exGet">${items(r.r)}</span>${r.c ? `<small class="exTag">${esc(r.c)}</small>` : ''}${r.l ? `<small class="exTag dim">${esc(r.l)}</small>` : ''}`
      + `<details class="exSetNote"><summary>包含：${esc(short)}</summary><div>${r.many.map(x => item([x[0], 1, x[2]])).join('、')}</div></details></li>`;
  };

  // 高階在前: 第四階 > 第一階, 3 星級 > 1 星級, Ⅵ > Ⅰ
  const ZH = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const ROMAN = { Ⅰ: 1, Ⅱ: 2, Ⅲ: 3, Ⅳ: 4, Ⅴ: 5, Ⅵ: 6, Ⅶ: 7, Ⅷ: 8, Ⅸ: 9, Ⅹ: 10 };
  const zhNum = t => { if(/^\d+$/.test(t)) return Number(t); let n = 0, cur = 0; for(const ch of t){ if(ch === '十'){ n += (cur || 1) * 10; cur = 0; } else cur = ZH[ch] || 0; } return n + cur; };
  function tier(text){
    const s = String(text || '').replace(/\s+/g, '');
    let m = s.match(/第([一二三四五六七八九十\d]+)[階重]/) || s.match(/([一二三四五六七八九十\d]+)星級/) || s.match(/品級(\d+)/) || s.match(/(\d+)級/);
    if(m) return zhNum(m[1]);
    m = s.match(/[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]/);
    return m ? ROMAN[m[0]] : 0;
  }

  // Same materials, one of several rewards (西域裝甲禮券 → 劍／勇／術／道／僧裝錦囊) read as one line.
  // 奇蹟摸彩券 → 奇蹟彩票 ×1／×2／…／×255 is one random draw: 「奇蹟彩票 ×1～255（隨機）」
  function randomAmounts(list){
    const by = new Map(), out = [];
    for(const r of list){
      const key = r.r.length === 1 ? [sig(r.m), r.r[0][0], r.c || '', r.h || ''].join('#') : null;
      if(key === null){ out.push(r); continue; }
      if(!by.has(key)){ const box = { set: [] }; by.set(key, box); out.push(box); }
      by.get(key).set.push(r);
    }
    return out.flatMap(x => {
      if(!x.set) return [x];
      const q = [...new Set(x.set.map(r => r.r[0][1]))].sort((a, b) => a - b);
      if(q.length < 4) return x.set;
      return [{ ...x.set[0], r: [[x.set[0].r[0][0], `${q[0]}～${q[q.length - 1]}（隨機）`, x.set[0].r[0][2]]], l: '' }];
    });
  }
  function choices(list){
    list = randomAmounts(list);
    const by = new Map(), out = [];
    for(const r of list){
      // same materials, one of several rewards of the same amount (巨門: 「換取下列其中一款 4 個」)
      const key = r.r.length === 1 ? [sig(r.m), r.r[0][1], r.c || '', r.l || ''].join('#') : null;
      if(key === null){ out.push(r); continue; }
      if(!by.has(key)){ const box = { set: [] }; by.set(key, box); out.push(box); }
      by.get(key).set.push(r);
    }
    return out.flatMap(x => {
      if(!x.set) return [x];
      const names = new Set(x.set.map(r => r.r[0][0]));
      if(x.set.length < 2 || names.size < x.set.length) return x.set;
      const hs = new Set(x.set.map(r => r.h || '').filter(Boolean));
      return [{ ...x.set[0], r: x.set.map(r => r.r[0]), pick: true, n: x.set.length, h: hs.size === 1 ? [...hs][0] : '' }];
    });
  }

  // 由少到多: same first material kept together (in first-seen order), smaller amounts first
  function fewFirst(list){
    const seen = new Map();
    const k0 = r => r.stepN ? '#STEP' : r.many ? '#' + r.label : (r.m[0]?.[0] || '');
    // 五年禮、六年禮… after the others, in year order
    const year = k => { const m = String(k).match(/^([一二三四五六七八九十]+)年禮/); return m ? zhNum(m[1]) : 0; };
    list.forEach(r => { const k = k0(r); if(!seen.has(k)) seen.set(k, seen.size); });
    for(const [k, v] of seen) if(year(k)) seen.set(k, 1000 + year(k));
    const key = r => seen.get(k0(r));
    return list.map((r, i) => [r, i]).sort((a, b) => key(a[0]) - key(b[0]) || (a[0].stepN || 0) - (b[0].stepN || 0) || (a[0].m[0]?.[1] || 0) - (b[0].m[0]?.[1] || 0) || (a[0].r[0]?.[1] || 0) - (b[0].r[0]?.[1] || 0) || a[1] - b[1]).map(x => x[0]);
  }

  // rows → NPC blocks → sub-groups (選單／分類)
  // ═══ V1126：遊戲畫面（照遊戲內兌換視窗排版）═══
  // 底圖 assets/exchange/exchange-main.webp：遊戲 DATA2 shape/wnd2/exchange/EXCHANGE_MAIN.SHP（635×455）。
  // 每頁 7 列、每列高 33px（y 90 起）；左邊名稱格 x 31～145、獎勵 5 格 x 145～310；
  // 右邊材料 5 格 x 322～487、第 6 格 x 491～524、寬格 x 524～589（放名聲、靈氣這類非道具花費）。
  const EXG_W = 635, EXG_H = 455, EXG_ROWS = 7;
  const exgWins = new Map(); let exgSeq = 0;
  const pct = (v, total) => `${(v / total * 100).toFixed(3)}%`;
  const box = (x, y, w, h) => `left:${pct(x, EXG_W)};top:${pct(y, EXG_H)};width:${pct(w, EXG_W)};height:${pct(h, EXG_H)}`;
  const exgNum = n => { n = Number(n) || 0; return n >= 10000 && n % 10000 === 0 ? `${n / 10000}萬` : n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}萬` : n.toLocaleString(); };
  const exgCell = (e, x, y) => `<button type="button" class="exgCell" style="${box(x, y, 33, 33)}" data-ex-item="${e[2]}" title="${esc(e[0])}${e[1] > 1 || typeof e[1] === 'string' ? ` ×${esc(e[1])}` : ''}"><span class="exIcon" data-ex-icon="${e[2]}"></span>${e[1] > 1 || typeof e[1] === 'string' ? `<b class="exgQty">${esc(e[1])}</b>` : ''}</button>`;
  function exgPageHTML(win){
    const { rows, page, sel } = win;
    const pages = Math.max(1, Math.ceil(rows.length / EXG_ROWS));
    let out = '';
    for(let i = 0; i < EXG_ROWS; i++){
      const r = rows[page * EXG_ROWS + i]; if(!r) break;
      const y = 90 + i * 33;
      const gets = r.r.filter(e => e[2]), gives = r.m.filter(e => e[2]), costs = r.m.filter(e => !e[2]);
      out += `<div class="exgRow${i === sel ? ' sel' : ''}" style="${box(31, y, 558, 33)}" data-exg-row="${i}"></div>`;
      out += `<div class="exgName" style="${box(33, y, 110, 33)}" data-exg-row="${i}">${esc((r.r[0] || [])[0] || '')}</div>`;
      gets.slice(0, 5).forEach((e, j) => { out += exgCell(e, 145 + j * 33, y); });
      if(gets.length > 5) out += `<span class="exgMore" style="${box(277, y, 33, 33)}">+${gets.length - 4}</span>`;
      gives.slice(0, 6).forEach((e, j) => { out += exgCell(e, j < 5 ? 322 + j * 33 : 491, y); });
      if(costs.length) out += `<div class="exgCost" style="${box(524, y, 65, 33)}" data-exg-row="${i}">${costs.map(c => `<span>${esc(c[0])}</span><b>${esc(exgNum(c[1]))}</b>`).join('')}</div>`;
    }
    const cur = rows[page * EXG_ROWS + sel];
    const cost = name => { const c = cur && cur.m.find(e => !e[2] && e[0] === name); return c ? exgNum(c[1]) : ''; };
    out += `<span class="exgLabel" style="${box(44, 337, 40, 18)}">負重</span>`;
    out += `<span class="exgLabel" style="${box(30, 391, 38, 18)}">靈氣</span><span class="exgVal" style="${box(69, 391, 75, 18)}">${esc(cost('靈氣') || '0')}</span>`;
    out += `<span class="exgLabel" style="${box(145, 391, 31, 18)}">名聲</span><span class="exgVal" style="${box(176, 391, 75, 18)}">${esc(cost('名聲') || '0')}</span>`;
    out += `<span class="exgLabel" style="${box(253, 391, 33, 18)}">重量</span>`;
    out += `<span class="exgVal exgPage" style="${box(508, 391, 38, 18)}">${page + 1}/${pages}</span>`;
    out += `<button type="button" class="exgBtn" style="${box(461, 421, 59, 17)}" data-exg-page="-1"${page <= 0 ? ' disabled' : ''}>上一頁</button>`;
    out += `<button type="button" class="exgBtn" style="${box(534, 421, 59, 17)}" data-exg-page="1"${page >= pages - 1 ? ' disabled' : ''}>下一頁</button>`;
    return out;
  }
  function exgDetailHTML(win){
    const r = win.rows[win.page * EXG_ROWS + win.sel];
    return r ? `<ul class="exRows">${rowHTML(r)}</ul>` : '';
  }
  function exgWindowHTML(rows, label){
    const id = `exg${++exgSeq}`;
    const win = { rows, page: 0, sel: 0 };
    exgWins.set(id, win);
    return `<div class="exgWrap">${label ? `<h4>${esc(label)}</h4>` : ''}<div class="exg" data-exg="${id}"><img class="exgBg" src="assets/exchange/exchange-main.webp" alt="" width="${EXG_W}" height="${EXG_H}" decoding="async"><div class="exgLayer">${exgPageHTML(win)}</div></div><div class="exgDetail" data-exg-detail="${id}">${exgDetailHTML(win)}</div></div>`;
  }
  function exgRefresh(id){
    const el = document.querySelector(`[data-exg="${id}"]`), win = exgWins.get(id); if(!el || !win) return;
    el.querySelector('.exgLayer').innerHTML = exgPageHTML(win);
    const det = document.querySelector(`[data-exg-detail="${id}"]`); if(det) det.innerHTML = exgDetailHTML(win);
    fillExIcons(el.parentNode);
  }
  function npcGameHTML(list){
    // 同一個 NPC 的同一個選單分類（與伺服器分組）是遊戲裡的一個兌換視窗
    const wins = new Map();
    for(const r of list){ const k = `${r.h || ''}\u0001${r.g || ''}`; if(!wins.has(k)) wins.set(k, []); wins.get(k).push(r); }
    return [...wins].map(([k, rs]) => { const [h, g] = k.split('\u0001'); return exgWindowHTML(rs, [hLabel(h), fourX(g)].filter(Boolean).join('・')); }).join('');
  }

  function blocksHTML(data, rows, showVer, highFirst){
    if(highFirst){
      // newest expansion first (中原 last), then the higher tier first inside each NPC
      const rank = v => v === '中原（常駐）' ? 999 : Math.max(0, data.vers.indexOf(v));
      // V840: 同一個 NPC 內，換到的材料數量由多到少
      const amt = r => (r.r.find(x => x[0] === state.pick) || [])[1] || 0;
      rows = rows.slice().sort((a, b) => rank(a.v) - rank(b.v) || a.p - b.p || amt(b) - amt(a) || tier(b.g) - tier(a.g) || tier(b.m[0]?.[0]) - tier(a.m[0]?.[0]));
    }
    const byNpc = new Map();
    for(const r of rows){ if(!byNpc.has(r.p)) byNpc.set(r.p, []); byNpc.get(r.p).push(r); }
    let shown = 0; const limit = PAGE * (state.more + 1); let out = '';
    for(const [p, list] of byNpc){
      if(shown >= limit) break;
      const npc = data.npcs[p];
      // 遊戲畫面：要在下面「列表」計數之前處理，否則筆數會被重複計算
      if(state.view === 'game'){
        const take = list.slice(0, Math.max(0, limit - shown)); shown += take.length;
        out += `<section class="exNpc exNpcGame"><header><h3>${esc(npc.n)}</h3>${showVer ? `<span class="exVer">${esc(list[0].v)}</span>` : ''}<div class="exPlaces">${placesHTML(npc)}</div></header>${npcGameHTML(take)}</section>`;
        continue;
      }
      const groups = new Map();
      for(const r of choices(list)){ if(shown >= limit) break; const g = r.h || ''; if(!groups.has(g)) groups.set(g, []); groups.get(g).push(r); shown += r.n || 1; }
      out += `<section class="exNpc"><header><h3>${esc(npc.n)}</h3>${showVer ? `<span class="exVer">${esc(list[0].v)}</span>` : ''}<div class="exPlaces">${placesHTML(npc)}</div></header>
        ${[...groups].map(([g, rs]) => { const sort = x => highFirst || KEEP.has(p) ? collapse(x) : fewFirst(collapse(x)); const head = !!hLabel(g); const ul = x => `<ul class="exRows">${sort(x).map(r => r.many ? manyHTML(r) : rowHTML(r)).join('')}</ul>`;
          // V842: 項目很多時照遊戲 NPC 選單的分類收合（例：上師藥班禪「淬煉身上持有之珍貴符咒」）
          const cats = new Map(); for(const r of rs){ const c = r.g || ''; if(!cats.has(c)) cats.set(c, []); cats.get(c).push(r); }
          const shown = [...cats.values()].reduce((t, x) => t + sort(x).length, 0);  // 合併「任一件」之後實際顯示的列數
          if(shown > 12 && cats.size >= 2 && cats.size <= 10 && cats.size * 3 <= shown && !cats.has('')){
            const label = c => fourX(c.replace(/^淬煉身上持有之/, '').replace(/[！!]$/, ''));
            return `${head ? `<h4>${esc(fourX(hLabel(g)))}</h4>` : ''}${[...cats].map(([c, x]) => `<details class="exCat"${sort(x).length <= 2 ? ' open' : ''}><summary><span>${esc(label(c))}</span><b>${sort(x).length}</b></summary>${ul(x)}</details>`).join('')}`;
          }
          return `${head ? `<h4>${esc(fourX(hLabel(g)))}</h4>` : ''}${ul(rs)}`; }).join('')}</section>`;
    }
    if(rows.length > limit) out += `<button type="button" class="ghost exMore" data-ex-more>顯示更多（還有 ${rows.length - limit} 筆）</button>`;
    return out || '<div class="empty">沒有符合的兌換。</div>';
  }

  // V787: item icons next to every material / reward (item data loads once, in the background)
  let iconLoad = null;
  function fillExIcons(root){
    const spots = root.querySelectorAll('[data-ex-icon]:empty'); if(!spots.length) return;
    const paint = () => {
      const media = window.SZO_ASSET_MEDIA; if(!media || typeof window.szoItemBasic !== 'function') return;
      root.querySelectorAll('[data-ex-icon]:empty').forEach(sp => {
        const it = window.szoItemBasic(sp.dataset.exIcon); const src = it && media.itemIconSrc(it);
        if(src) sp.innerHTML = `<img src="${src}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.remove()">`; else sp.remove();
      });
    };
    if(window.SZO_ITEM_LITE || (window.itemIndex && Object.keys(window.itemIndex).length)) return paint();
    // V1119：只要圖示，載精簡版道具表就好（不必載整份 5MB 道具資料）
    if(!iconLoad && typeof window.szoLoadItemLite === 'function') iconLoad = window.szoLoadItemLite().catch(() => {});
    iconLoad && iconLoad.then(() => paint());
  }
  async function renderExchangePage(editingInput){
    const reader = document.getElementById('reader');
    if(!reader) return;
    let data;
    try{ data = await load(); IV = data.iv || {}; KEEP = new Set(data.keep || []); }catch(e){ reader.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const tabs = [MATS_TAB, ...LOTTERY.map(([k]) => k), ...COMMON.map(([k]) => k), ...data.vers];
    if(!tabs.includes(state.tab)) state.tab = MATS_TAB;
    const q = norm(state.query);
    const limit = (data.limits || []).find(L => L.ver === state.tab);
    let chips = '', mapChips = '', body = '', subTabs = '', srvBar = '';
    srvOn = false;
    // 同時有月服、免服兩份的：上面放切換鈕，只列選的那一服（其他共通的照列）
    const bySrv = rows => {
      const has = new Set(rows.map(r => srvOf(r.h)).filter(Boolean));
      if(has.size < 2) return rows;
      if(state.server !== '月服' && state.server !== '免服') state.server = defaultServer();
      srvOn = true;
      srvBar = `<div class="exViewToggle exSrvToggle" role="group" aria-label="伺服器">${['月服', '免服'].map(x => `<button type="button" class="${x === state.server ? 'active' : ''}" data-ex-server="${x}" aria-pressed="${x === state.server}">${x}</button>`).join('')}</div>`;
      return rows.filter(r => { const x = srvOf(r.h); return !x || x === state.server; });
    };
    exgWins.clear();
    const matCounts = data.mats.map(([m]) => [m, data.rows.filter(r => !r.dup && r.r.some(x => x[0] === m)).length]).filter(([, n]) => n)
      .concat(MATS_SPECIAL.map(s => [s.key, s.rows(data).length]).filter(([, n]) => n));
    const matLabel = m => (MATS_SPECIAL.find(s => s.key === m) || {}).label || m;
    if(q){
      const hit = data.rows.filter(r => !r.dup && (r.m.some(x => norm(x[0]).includes(q)) || r.r.some(x => norm(x[0]).includes(q)) || norm(data.npcs[r.p].n).includes(q)));
      body = `<p class="questCount">「${esc(state.query)}」找到 ${hit.length} 筆 <button type="button" class="ghost" data-ex-clear>清除搜尋</button></p>${blocksHTML(data, bySrv(hit), true)}`;
    }else if(state.tab === JIGUAN_TAB){
      // V1037：四間工坊各一張地圖，用地圖分頁切換，不要一路排下去
      const ws = (data.lottery || {}).jiguan || [];
      const mapName = w => (w.loc[0] || [])[1] || w.title;
      if(!ws.some(w => mapName(w) === state.map)) state.map = ws[0] ? mapName(ws[0]) : '';
      mapChips = `<div class="exChipRow"><span class="exChipLabel">地圖</span><div class="questGroups exMaps">${ws.map(w => `<button type="button" class="${mapName(w) === state.map ? 'active' : ''}" data-ex-map="${esc(mapName(w))}">${esc(mapName(w))}<b>${w.r.length}</b></button>`).join('')}</div></div>`;
      body = jiguanHTML(ws.filter(w => mapName(w) === state.map));
    }else if(state.tab === WUGUAN_TAB){
      body = wuguanHTML((data.lottery || {}).wuguan);
    }else if(state.tab === CHAO_TAB){
      const w = (data.lottery || {}).chao;
      body = w ? wuguanHTML(w, `拿 ${item([w.ticket[1], 1, w.ticket[0]])} 找侯利勇選【以超　神兵摸彩券兌換摸彩箱！】，1 張換 1 個 ${item([w.box[1], 1, w.box[0]])}。開箱得到下列獎包之一，點獎包看裡面每樣東西的機率。`) : '';
    }else if(state.tab === ZHEN_TAB || state.tab === SHEN_TAB){
      const b = ((data.lottery || {}).shenbing || []).find(x => x.key === (state.tab === ZHEN_TAB ? 'zhen' : 'shen'));
      body = b ? shenbingHTML(b, state.tab === ZHEN_TAB ? '【以真　神兵摸彩券進行摸彩！】' : '【以神兵摸彩券進行摸彩！】') : '';
    }else if(state.tab === FAME_TAB){
      const rows = data.rows.filter(r => !r.dup && r.m.some(x => x[0] === '名聲'));
      body = `<p class="muted exHint">用名聲換寶物。月服、免服的清單不一樣（同樣東西免服要花比較多），上面可以切換。</p>${blocksHTML(data, bySrv(rows), true)}`;
    }else if(state.tab === BEAST_TAB){
      body = beastHTML(data.beasts);
    }else if(state.tab === MATS_TAB){
      if(!matCounts.some(([m]) => m === state.pick)) state.pick = matCounts[0]?.[0] || '';
      const sp = MATS_SPECIAL.find(s => s.key === state.pick);
      const rows = sp ? sp.rows(data) : data.rows.filter(r => !r.dup && r.r.some(x => x[0] === state.pick));
      body = `<p class="muted exHint">${sp ? esc(sp.hint) : `想要「${esc(state.pick)}」：拿左邊的東西去找 NPC 換。`}</p>${blocksHTML(data, bySrv(rows), true, true)}`;
    }else if(limit){
      // 活動限定只有幾個 NPC：全部一起列，照公告順序（直接購買 → 材料兌換 → 寶石兌換）
      let rows = data.rows.filter(r => r.v === state.tab);
      if(limit.fromH){
        if(!limit.fromH.some(x => x[0] === state.server)) state.server = defaultServer();
        const h = (limit.fromH.find(x => x[0] === state.server) || limit.fromH[0])[1];
        rows = rows.filter(r => r.h === h);
        subTabs = `<div class="exChipRow"><span class="exChipLabel">伺服器</span><div class="questGroups exNpcChips">${limit.fromH.map(([label, hh]) => `<button type="button" class="${label === state.server ? 'active' : ''}" data-ex-server="${esc(label)}">${esc(label)}<b>${data.rows.filter(r => r.v === state.tab && r.h === hh).length}</b></button>`).join('')}</div></div>`;
      }
      body = blocksHTML(data, rows, false);
    }else{
      const rows = data.rows.filter(r => r.v === state.tab);
      const mapCount = new Map();
      for(const r of rows){ const m = mapOf(data.npcs[r.p]); mapCount.set(m, (mapCount.get(m) || 0) + 1); }
      const maps = [...mapCount].sort((a, b) => { const ia = CITIES.concat('三城共通').indexOf(a[0]), ib = CITIES.concat('三城共通').indexOf(b[0]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || b[1] - a[1]; });
      if(!mapCount.has(state.map)) state.map = maps[0]?.[0] || '';
      mapChips = maps.length > 1 ? `<div class="exChipRow"><span class="exChipLabel">地圖</span><div class="questGroups exMaps">${maps.map(([m, n]) => `<button type="button" class="${m === state.map ? 'active' : ''}" data-ex-map="${esc(m)}">${esc(m)}<b>${n}</b></button>`).join('')}</div></div>` : '';
      const npcCount = new Map();
      for(const r of rows) if(mapOf(data.npcs[r.p]) === state.map) npcCount.set(r.p, (npcCount.get(r.p) || 0) + 1);
      if(state.pick === '' || !npcCount.has(Number(state.pick))) state.pick = String([...npcCount.keys()][0] ?? '');
      chips = [...npcCount].map(([p, n]) => `<button type="button" class="${String(p) === String(state.pick) ? 'active' : ''}" data-ex-pick="${p}">${esc(data.npcs[p].n)}<b>${n}</b></button>`).join('');
      body = blocksHTML(data, bySrv(rows.filter(r => String(r.p) === String(state.pick))), false);
    }
    if(editingInput?.id === 'exSearch' && !reader.contains(editingInput)) return;
    if(editingInput?.id !== 'exSearch') reader.innerHTML = `<section class="questPage exPage">
      <div class="questHero"><h1>兌換、拆解、升階查詢</h1><p class="muted">什麼東西找誰換什麼。點道具看資料，點地點看 NPC 對話與地圖位置。</p>
        <input id="exSearch" class="questSearch" type="search" placeholder="搜尋道具或 NPC（例如：皇龍虹鉻、藥煉之菁、敖姬）" value="${esc(state.query)}"></div>
      <div data-ex-results></div></section>`;
    const viewToggle = (isLot(state.tab) || state.tab === BEAST_TAB) && !q ? '' : `<div class="exViewToggle" role="group" aria-label="顯示方式"><button type="button" class="${state.view === 'list' ? 'active' : ''}" data-ex-view="list" aria-pressed="${state.view === 'list'}">列表</button><button type="button" class="${state.view === 'game' ? 'active' : ''}" data-ex-view="game" aria-pressed="${state.view === 'game'}">遊戲畫面</button></div>`;
    body = (viewToggle || srvBar ? `<div class="exToggles">${viewToggle}${srvBar}</div>` : '') + body;
    reader.querySelector('[data-ex-results]').innerHTML = `${q ? '' : `<div class="exTop"><label class="exVerPick${state.tab === MATS_TAB ? ' active' : ''}"><span>${esc(MATS_LABEL)}</span><select id="exMatSel" aria-label="選擇材料"><option value="">選擇材料…</option>${matCounts.map(([m, n]) => `<option value="${esc(m)}" ${state.tab === MATS_TAB && m === state.pick ? 'selected' : ''}>${esc(matLabel(m))}（${n}）</option>`).join('')}</select></label><label class="exVerPick${isLot(state.tab) ? ' active' : ''}"><span>常用抽獎</span><select id="exLotSel" aria-label="選擇抽獎"><option value="">選擇抽獎…</option>${LOTTERY.map(([k, label]) => `<option value="${k}" ${k === state.tab ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label class="exVerPick${isCommon(state.tab) ? ' active' : ''}"><span>常用兌換</span><select id="exComSel" aria-label="選擇常用兌換"><option value="">選擇常用兌換…</option>${COMMON.map(([k, label]) => `<option value="${k}" ${k === state.tab ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label class="exVerPick${state.tab !== MATS_TAB && !isLot(state.tab) && !isCommon(state.tab) ? ' active' : ''}"><span>依資料片</span><select id="exVerSel" aria-label="選擇資料片"><option value="">選擇資料片…</option>${data.vers.map(v => `<option value="${esc(v)}" ${v === state.tab ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>${(data.limits || []).length ? '<p class="exLimitHead">限時活動</p>' : ''}${(data.limits || []).map(L => `<button type="button" class="exLimitBtn${state.tab === L.ver ? ' active' : ''}" data-ex-limited="${esc(L.ver)}">${esc(L.label || L.ver)}</button>`).join('')}</div>
      ${state.tab === JIGUAN_TAB ? `<div class="exChips">${mapChips}</div>` : state.tab === MATS_TAB || isLot(state.tab) || isCommon(state.tab) ? '' : limit ? (subTabs ? `<div class="exChips">${subTabs}</div>` : '') : `<div class="exChips">${mapChips}<div class="exChipRow"><span class="exChipLabel">NPC</span><div class="questGroups exNpcChips">${chips}</div></div></div>`}`}
      ${!q && limit ? `<p class="exLimitNote">${esc(limit.note || '')}</p>` : ''}<div class="exList">${body}</div>`;
    fillExIcons(reader);
  }
  // V1135：封獸兌換：先列道具（換到哪隻封獸），再寫找誰、用什麼換
  function beastHTML(b){
    const secs = (b && b.sections) || [];
    if(!secs.length) return '<div class="empty">沒有封獸兌換資料。</div>';
    const way = e => `<li class="exBeastWay"><span class="exBeastMats">${e.mats.map(item).join('<i>＋</i>')}</span><span class="exArrow">→</span><span class="exBeastNpc">找 <b>${esc(e.npc)}</b>${e.h ? `<em class="exBeastTag">${esc(e.h)}</em>` : ''}</span><span class="exPlaces">${e.places.map(([sid, nid, stage, x, y]) => `<button type="button" class="exPlace" data-ex-npc="${sid}:${nid}" title="看 NPC 對話與地圖位置">${esc(stage)} <small>(${x}, ${y})</small></button>`).join('')}</span></li>`;
    return `<p class="muted exHint">各資料片能換到封獸禮券的地方。禮券拿到京城找「馴獸劍俠」換成封獸。</p>` + secs.map(sec => {
      const by = new Map();
      for(const e of sec.list){ if(!by.has(e.name)) by.set(e.name, []); by.get(e.name).push(e); }
      return `<section class="exNpc exBeastSec"><header><h3>${esc(sec.v)}</h3></header><ul class="exRows exBeastList">${[...by].map(([name, ws]) => { const e = ws[0];
        const what = e.pack ? `<small class="exBeastDesc">${esc(e.desc || '')}</small>` : `<small class="exBeastDesc">${esc(e.stars)}封獸「${esc(e.beast)}」</small>`;
        return `<li class="exRow exBeast"><div class="exBeastHead">${item([e.name, e.qty, e.id])}${what}</div><ul class="exBeastWays">${ws.map(way).join('')}</ul></li>`; }).join('')}</ul></section>`;
    }).join('');
  }
  // V1035：機關工坊速成軸抽獎（tools/build_jiguan_gacha.py 從 NPC 對話算出的機率）
  function jiguanHTML(list){
    return `<p class="muted exHint">拿「機關工坊速成軸」找慕容智選【我要用機關速成軸立刻造出寶物！】，立刻得到一次工坊成果（不影響原本 24 小時的造物進度）。需有五轉頭銜。機率依遊戲資料：先隨機進入 5 個製程之一，製程內依序判定。</p>` +
      list.map(w => `<section class="exNpc"><header><h3>${esc(w.n)}</h3><span class="exVer">${esc(w.title)}</span><div class="exPlaces">${w.loc.map(([sid, stage, x, y]) => `<button type="button" class="exPlace" data-ex-npc="${sid}:${w.npc}" title="看 NPC 對話與地圖位置">${esc(stage)} <small>(${x}, ${y})</small></button>`).join('')}</div></header>
        <ul class="exRows exGacha">${w.r.map(([id, name, qty, pct]) => `<li class="exRow"><span class="exGet">${item([name, qty, id])}</span><b class="exPct">${+pct.toFixed(3)}%</b></li>`).join('')}</ul></section>`).join('');
  }
  const npcPlaces = npcs => npcs.map(n => `<section class="exNpc"><header><h3>${esc(n.n)}</h3><div class="exPlaces">${n.loc.map(([sid, stage, x, y]) => `<button type="button" class="exPlace" data-ex-npc="${sid}:${n.npc}" title="看 NPC 對話與地圖位置">${esc(stage)} <small>(${x}, ${y})</small></button>`).join('')}</div></header></section>`).join('');
  // V1042：神兵／真‧神兵摸彩券（tools/build_lottery.py 從侯利勇的對話樹算出的機率）
  function shenbingHTML(b, opt){
    return `<p class="muted exHint">拿 ${item([b.ticket[1], 1, b.ticket[0]])} 找侯利勇選${esc(opt)}，1 張摸 1 次，直接得到下列其中一樣。機率依遊戲資料的對話樹計算。「神兵摸彩豪禮券」可找京城錢莊旁的侯利紅跟班換超、真、神兵摸彩券各 50 張。</p>${npcPlaces(b.npcs)}
      <section class="exNpc"><header><h3>${esc(b.ticket[1])}</h3></header><ul class="exRows exGacha">${b.r.map(([id, name, qty, pct]) => `<li class="exRow"><span class="exGet">${item([name, qty, id])}</span><b class="exPct">${+(+pct).toFixed(4)}%</b></li>`).join('')}</ul></section>`;
  }
  function wuguanHTML(w, hint){
    if(!w) return '';
    const pct = x => x == null ? '' : `<b class="exPct">${+(+x).toFixed(3)}%</b>`;
    const places = npcPlaces(w.npcs);
    return `<p class="muted exHint">${hint || `拿 ${item([w.ticket[1], 1, w.ticket[0]])} 找侯利勇，1 張換 1 個 ${item([w.box[1], 1, w.box[0]])}（也可一次 5 張換 5 個）。開箱得到下列寶袋之一，點寶袋看裡面每樣東西的機率。`}</p>${places}
      <section class="exNpc"><header><h3>${esc(w.box[1])}</h3></header><div class="exGachaBags">${w.bags.map(([id, name, p, inner]) => `<details class="exCat"><summary><span>${item([name, 1, id])}</span>${pct(p)}</summary><ul class="exRows exGacha">${inner.map(([iid, iname, ip]) => `<li class="exRow"><span class="exGet">${item([iname, 1, iid])}</span>${pct(ip)}</li>`).join('')}</ul></details>`).join('')}</div></section>`;
  }
  window.renderExchangePage = renderExchangePage;
  // open the page already searched (item 取得方式 / global search)
  // V1040：活動與加倍頁直接開某個限時兌換
  window.openExchangeTab = async tab => { state.query = ''; state.tab = tab; state.map = ''; state.pick = ''; state.more = 0; if(typeof setView === 'function') await setView('exchange'); else await renderExchangePage(); };
  window.openExchangeSearch = async q => { state.query = String(q || '').trim(); state.more = 0; if(typeof setView === 'function') await setView('exchange'); else await renderExchangePage(); };

  let timer = 0;
  const composing = new WeakSet();
  document.addEventListener('compositionstart', ev => {
    if(ev.target?.id === 'exSearch'){ clearTimeout(timer); composing.add(ev.target); }
  });
  function scheduleSearch(ev){
    if(ev.target?.id !== 'exSearch') return;
    clearTimeout(timer);
    if(ev.isComposing || composing.has(ev.target)) return;
    timer = setTimeout(() => {
      if(!ev.target.isConnected) return;
      state.query = ev.target.value.trim(); state.more = 0;
      renderExchangePage(ev.target);
    }, 250);
  }
  document.addEventListener('input', scheduleSearch);
  // V838: 資料片改用下拉選單，畫面只留「常用拆解」與一個選單
  document.addEventListener('change', ev => { if((ev.target?.id !== 'exLotSel' && ev.target?.id !== 'exComSel') || !ev.target.value) return; state.tab = ev.target.value; state.map = ''; state.pick = ''; state.more = 0; renderExchangePage(); });
  document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-ex-limited]'); if(!b) return; load().then(d => { const L = (d.limits || []).find(x => x.ver === b.dataset.exLimited); if(!L) return; state.tab = L.ver; state.map = ''; state.pick = ''; state.more = 0; renderExchangePage(); }); });
  document.addEventListener('click', ev => { const b = ev.target.closest?.('[data-ex-server]'); if(!b) return; state.server = b.dataset.exServer; try{ localStorage.setItem('szo-shop-server', state.server === '免服' ? 'free' : 'month'); }catch(e){} state.more = 0; renderExchangePage(); });
  document.addEventListener('change', ev => { if(ev.target?.id === 'exMatSel'){ if(!ev.target.value) return; state.tab = MATS_TAB; state.pick = ev.target.value; state.map = ''; state.more = 0; renderExchangePage(); return; } if(ev.target?.id !== 'exVerSel') return; state.tab = ev.target.value || MATS_TAB; state.map = ''; state.pick = ''; state.more = 0; renderExchangePage(); });
  document.addEventListener('compositionend', ev => { composing.delete(ev.target); scheduleSearch(ev); });
  document.addEventListener('click', ev => {
    const t = ev.target;
    if(!t.closest?.('.exPage')) return;
    const tab = t.closest('[data-ex-tab]');
    if(tab){ state.tab = tab.dataset.exTab; state.map = ''; state.pick = ''; state.more = 0; renderExchangePage(); return; }
    const map = t.closest('[data-ex-map]');
    if(map){ state.map = map.dataset.exMap; state.pick = ''; state.more = 0; renderExchangePage(); return; }
    const pick = t.closest('[data-ex-pick]');
    if(pick){ state.pick = pick.dataset.exPick; state.more = 0; renderExchangePage(); return; }
    const vw = t.closest('[data-ex-view]');
    if(vw){ state.view = vw.dataset.exView === 'game' ? 'game' : 'list'; try{ localStorage.setItem('szo_ex_view', state.view); }catch(e){} renderExchangePage(); return; }
    const pg = t.closest('[data-exg-page]');
    if(pg){ const id = pg.closest('[data-exg]')?.dataset.exg, win = exgWins.get(id); if(win){ const pages = Math.ceil(win.rows.length / EXG_ROWS); win.page = Math.min(pages - 1, Math.max(0, win.page + Number(pg.dataset.exgPage))); win.sel = 0; exgRefresh(id); } return; }
    const row = t.closest('[data-exg-row]');
    if(row && !t.closest('[data-ex-item]')){ const id = row.closest('[data-exg]')?.dataset.exg, win = exgWins.get(id); if(win){ win.sel = Number(row.dataset.exgRow); exgRefresh(id); } return; }
    if(t.closest('[data-ex-more]')){ state.more++; renderExchangePage(); return; }
    if(t.closest('[data-ex-clear]')){ state.query = ''; state.more = 0; renderExchangePage(); return; }
    const it = t.closest('[data-ex-item]');
    if(it){ ev.preventDefault(); window.SZO_PREVIEW?.open('item', it.dataset.exItem); return; }
    const npc = t.closest('[data-ex-npc]');
    if(npc){ ev.preventDefault(); window.SZO_PREVIEW?.open('npc', npc.dataset.exNpc); }
  });
})();
