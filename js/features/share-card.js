// V934 一頁式圖卡：怪物（數值＋掉落）與寶箱／錦囊（內容機率）畫成一張圖，手機可直接儲存或分享。
// 全部在瀏覽器用 canvas 畫，不經伺服器；機率照網站資料原樣顯示（不四捨五入，只去掉尾端的 0）。
(function(){
  const W = 540, S = 2, PAD = 24, MAX_ROWS = 20;
  // V1038：圖卡配色跟著網站主題（淺色主題＝宣紙底、深色字，不用金色字；道具圖示仍放深色底）
  const DARK = { gold: '#d8bd84', goldLine: 'rgba(201,168,92,.45)', text: '#e9eef5', white: '#ffffff', muted: '#9fb0c0', dim: '#7f90a3', rate: '#ffe08a',
    bg: ['#1d2b44', '#0f1828', '#0b1220'], capBg: ['#24211c', '#100f0d'], capFlat: '#14130f', heroBg: 'rgba(0,0,0,.33)', heroLine: 'rgba(201,168,92,.35)',
    chipBg: 'rgba(201,168,92,.14)', chipText: '#f1dcae', panel: 'rgba(255,255,255,.04)', line: 'rgba(255,255,255,.08)', row1: 'rgba(255,255,255,.05)', row2: 'rgba(255,255,255,.025)',
    skillBg: 'rgba(126,200,255,.10)', skillLine: 'rgba(126,200,255,.35)', skillText: '#cfe8ff', bar: ['#c9a85c', '#ffe08a'], iconBg: null };
  const LIGHT = { gold: '#9b2d20', goldLine: 'rgba(110,80,40,.35)', text: '#2b2116', white: '#1f160c', muted: '#6b5a46', dim: '#857259', rate: '#a3261b',
    bg: ['#fbf7ee', '#f4ecdb', '#ede2ca'], capBg: ['#fbf7ee', '#efe5cf'], capFlat: '#f6efe0', heroBg: '#2a241d', heroLine: 'rgba(110,80,40,.35)',
    chipBg: 'rgba(155,45,32,.08)', chipText: '#7a2a1c', panel: 'rgba(80,55,20,.05)', line: 'rgba(80,55,20,.16)', row1: 'rgba(80,55,20,.07)', row2: 'rgba(80,55,20,.03)',
    skillBg: 'rgba(47,111,94,.10)', skillLine: 'rgba(47,111,94,.35)', skillText: '#2f6f5e', bar: ['#c46a4f', '#a3261b'], iconBg: '#2a241d' };
  const C = Object.assign({}, DARK);
  const applyTheme = () => Object.assign(C, document.documentElement.matches('[data-szo-tone~="light"]') ? LIGHT : DARK);
  const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const num = v => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
  const big = v => { const n = num(v); if(n === null) return String(v ?? '—'); return n >= 1e8 ? `${+(n / 1e8).toFixed(2)} 億` : n >= 1e4 ? `${+(n / 1e4).toFixed(2)} 萬` : n.toLocaleString('en-US'); };
  const pct = r => Number.isFinite(r) ? r.toFixed(6).replace(/\.?0+$/, '') + '%' : '—';
  // 機率低到高：最稀有的排最前面；沒有機率的（改版待確認）放最後
  const rareFirst = (a, b) => (Number.isFinite(a.rate) ? a.rate : Infinity) - (Number.isFinite(b.rate) ? b.rate : Infinity);
  const font = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

  function loadImg(src){
    return new Promise(resolve => {
      if(!src) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        // V1010：頭像改用 webp；沒有 webp 時退回原本的 png
        if(/\.webp(\?|$)/.test(src) && !img.dataset.png){ img.dataset.png = '1'; img.src = src.replace(/\.webp(\?|$)/, '.png$1'); }
        else resolve(null);
      };
      img.src = src;
    });
  }
  function rr(ctx, x, y, w, h, r){
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fit(ctx, text, max){
    text = String(text ?? '');
    if(ctx.measureText(text).width <= max) return text;
    while(text && ctx.measureText(text + '…').width > max) text = text.slice(0, -1);
    return text + '…';
  }
  function drawPixel(ctx, img, x, y, box){
    if(!img) return;
    const k = Math.min(box / img.width, box / img.height, img.width <= 40 ? 2 : 1.4);
    const w = img.width * k, h = img.height * k;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x + (box - w) / 2, y + (box - h) / 2, w, h);
    ctx.imageSmoothingEnabled = true;
  }

  // 頁尾：網站標題字「神州-四海同舟」＋網址＋製圖日期
  let logoP = null;
  const LOGO = 'assets/title_logo_mobile_white.png?v=2606251';
  async function drawFoot(ctx, cw, H, date){
    logoP = logoP || loadImg(LOGO);
    const logo = await logoP;
    const y = H - 34;
    let x = PAD;
    if(logo){
      const h = 24, w = logo.width / logo.height * h;
      ctx.drawImage(logo, x, y - 6, w, h);
      x += w + 10;
    } else {
      ctx.fillStyle = C.gold; ctx.font = font(12, 700); ctx.fillText('神州-四海同舟', x, y);
      x += ctx.measureText('神州-四海同舟').width + 10;
    }
    ctx.fillStyle = C.dim; ctx.font = font(12); ctx.fillText('leonmax78.github.io', x, y);
    ctx.textAlign = 'right'; ctx.fillText(date, cw - PAD, y); ctx.textAlign = 'left';
  }

  // ---- 版面：先算高度，再畫 ----
  async function render(card){
    applyTheme();
    const heroBox = 96, rowH = 42;
    const rows = card.rows || [];
    const shown = rows.slice(0, MAX_ROWS);
    const more = rows.length - shown.length;
    const groups = card.statGroups || (card.stats?.length ? [{ title: '', stats: card.stats }] : []);
    // 技能標籤：先量好換行，才知道要多高
    const meas = document.createElement('canvas').getContext('2d');
    meas.font = font(13.5);
    const skillLines = [];
    for(const sk of card.skills || []){
      const w = meas.measureText(sk).width + 22;
      const line = skillLines[skillLines.length - 1];
      if(line && line.w + w + 6 <= W - PAD * 2){ line.items.push([sk, w]); line.w += w + 6; }
      else skillLines.push({ w, items: [[sk, w]] });
    }
    let H = PAD + 18 + 10 + heroBox;                       // kicker + head
    for(const gp of groups) H += 18 + (gp.title ? 24 : 0) + Math.ceil(gp.stats.length / 4) * 62 - 8;
    if(card.skills) H += 20 + 30 + Math.max(1, skillLines.length) * 36;
    if(card.rows) H += 20 + 24 + 8 + Math.max(1, shown.length) * rowH + (more > 0 ? 30 : 0);
    if(card.note) H += 30;
    H += 46;                                                // footer

    const canvas = document.createElement('canvas');
    canvas.width = W * S; canvas.height = Math.ceil(H * S);
    const ctx = canvas.getContext('2d');
    ctx.scale(S, S);
    const g = ctx.createRadialGradient(W / 2, 0, 10, W / 2, 0, H);
    g.addColorStop(0, C.bg[0]); g.addColorStop(.55, C.bg[1]); g.addColorStop(1, C.bg[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.goldLine; ctx.lineWidth = 1; rr(ctx, 10.5, 10.5, W - 21, H - 21, 14); ctx.stroke();

    const [hero, ...icons] = await Promise.all([loadImg(card.img), ...shown.map(r => loadImg(r.icon))]);
    let y = PAD;
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.gold; ctx.font = font(13, 600); ctx.fillText(card.kicker.split('').join(' '), PAD, y);
    y += 28;
    // 頭像框
    ctx.fillStyle = C.heroBg; rr(ctx, PAD, y, heroBox, heroBox, 14); ctx.fill();
    ctx.strokeStyle = C.heroLine; ctx.stroke();
    drawPixel(ctx, hero, PAD + 4, y + 4, heroBox - 8);
    const tx = PAD + heroBox + 16, tw = W - tx - PAD;
    ctx.fillStyle = C.white; ctx.font = font(card.title.length > 9 ? 24 : 30, 800); ctx.fillText(fit(ctx, card.title, tw), tx, y + 2);
    ctx.fillStyle = C.muted; ctx.font = font(14); ctx.fillText(fit(ctx, card.sub, tw), tx, y + 42);
    let cx = tx; ctx.font = font(12.5);
    for(const chip of card.chips || []){
      const w = ctx.measureText(chip).width + 18;
      if(cx + w > W - PAD) break;
      ctx.fillStyle = C.chipBg; rr(ctx, cx, y + 66, w, 24, 12); ctx.fill();
      ctx.strokeStyle = C.heroLine; ctx.stroke();
      ctx.fillStyle = C.chipText; ctx.fillText(chip, cx + 9, y + 71);
      cx += w + 6;
    }
    y += heroBox;
    // 數值格（可分組，例如封獸的 Lv.1／Lv.100）
    for(const gp of groups){
      y += 18;
      if(gp.title){ ctx.fillStyle = C.gold; ctx.font = font(15, 700); ctx.fillText(gp.title, PAD, y); if(gp.note){ ctx.fillStyle = C.dim; ctx.font = font(12); ctx.textAlign = 'right'; ctx.fillText(gp.note, W - PAD, y + 2); ctx.textAlign = 'left'; } y += 24; }
      const cw = (W - PAD * 2 - 8 * 3) / 4;
      gp.stats.forEach(([k, v], i) => {
        const x = PAD + (i % 4) * (cw + 8), yy = y + Math.floor(i / 4) * 62;
        ctx.fillStyle = C.panel; rr(ctx, x, yy, cw, 54, 10); ctx.fill();
        ctx.strokeStyle = C.line; ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = C.white; ctx.font = font(String(v).length > 9 ? 13 : 17, 700); ctx.fillText(fit(ctx, v, cw - 8), x + cw / 2, yy + 9);
        ctx.fillStyle = C.muted; ctx.font = font(11.5); ctx.fillText(k, x + cw / 2, yy + 33);
        ctx.textAlign = 'left';
      });
      y += Math.ceil(gp.stats.length / 4) * 62 - 8;
    }
    // 技能
    if(card.skills){
      y += 20;
      ctx.fillStyle = C.gold; ctx.font = font(15, 700); ctx.fillText('技能', PAD, y);
      y += 30;
      ctx.font = font(13.5);
      if(!skillLines.length){ ctx.fillStyle = C.muted; ctx.fillText('沒有技能資料', PAD, y + 6); }
      skillLines.forEach((line, li) => {
        let x = PAD;
        for(const [sk, w] of line.items){
          ctx.fillStyle = C.skillBg; rr(ctx, x, y + li * 36, w, 28, 8); ctx.fill();
          ctx.strokeStyle = C.skillLine; ctx.stroke();
          ctx.fillStyle = C.skillText; ctx.fillText(sk, x + 11, y + li * 36 + 6);
          x += w + 6;
        }
      });
      y += Math.max(1, skillLines.length) * 36 - 8;
    }
    // 清單
    if(card.rows){
      y += 20;
      ctx.fillStyle = C.gold; ctx.font = font(15, 700); ctx.fillText(card.listTitle, PAD, y + 2);
      ctx.fillStyle = C.dim; ctx.font = font(12); ctx.textAlign = 'right'; ctx.fillText(card.listNote || '', W - PAD, y + 4); ctx.textAlign = 'left';
      y += 32;
      const lw = W - PAD * 2;
      ctx.save(); rr(ctx, PAD, y, lw, Math.max(1, shown.length) * rowH, 12); ctx.clip();
      const maxRate = Math.max(...shown.map(r => Number.isFinite(r.rate) ? r.rate : 0), 0) || 1;
      if(!shown.length){
        ctx.fillStyle = C.panel; ctx.fillRect(PAD, y, lw, rowH);
        ctx.fillStyle = C.muted; ctx.font = font(14); ctx.fillText('沒有資料', PAD + 14, y + 12);
      }
      shown.forEach((r, i) => {
        const yy = y + i * rowH;
        ctx.fillStyle = i % 2 ? C.row1 : C.row2; ctx.fillRect(PAD, yy, lw, rowH);
        if(C.iconBg){ ctx.fillStyle = C.iconBg; rr(ctx, PAD + 8, yy + 3, 36, 36, 6); ctx.fill(); }
        drawPixel(ctx, icons[i], PAD + 10, yy + 5, 32);
        ctx.fillStyle = C.text; ctx.font = font(15); ctx.fillText(fit(ctx, r.name, lw - 190), PAD + 54, yy + 11);
        ctx.fillStyle = C.rate; ctx.font = font(14); ctx.textAlign = 'right';
        ctx.fillText(r.rateText || pct(r.rate), W - PAD - 12, yy + 11); ctx.textAlign = 'left';
        if(Number.isFinite(r.rate)){
          const bw = Math.max(4, r.rate / maxRate * 116);
          const bg = ctx.createLinearGradient(W - PAD - 12 - bw, 0, W - PAD - 12, 0); bg.addColorStop(0, C.bar[0]); bg.addColorStop(1, C.bar[1]);
          ctx.fillStyle = bg; rr(ctx, W - PAD - 12 - bw, yy + 32, bw, 3, 1.5); ctx.fill();
        }
      });
      ctx.restore();
      ctx.strokeStyle = C.line; rr(ctx, PAD + .5, y + .5, lw - 1, Math.max(1, shown.length) * rowH - 1, 12); ctx.stroke();
      y += Math.max(1, shown.length) * rowH;
      if(more > 0){ ctx.fillStyle = C.muted; ctx.font = font(13); ctx.fillText(`其餘 ${more} 項（機率較高）請見網站`, PAD + 4, y + 10); y += 30; }
    }
    if(card.note){ ctx.fillStyle = C.dim; ctx.font = font(12); ctx.fillText(fit(ctx, card.note, W - PAD * 2), PAD, y + 12); y += 30; }
    // 頁尾
    await drawFoot(ctx, W, H, card.date);
    return canvas;
  }

  // ---- 地圖怪物分布（橫式）：左邊地圖只畫怪物頭像縮圖，右邊列圖例（頭像、名字、等級、點數） ----
  // 每種怪物一個圈的顏色（照圖例順序），顏色彼此差很多，深色地圖上也看得清楚
  const MAP_COLORS = ['#ff4d4d', '#ffd23f', '#3ddc97', '#4cc9f0', '#c77dff', '#ff8c42', '#f72585', '#a3e635', '#ffffff', '#4361ee', '#ff99c8', '#00f5d4', '#e0b07a', '#9b5de5', '#fee440', '#2ec4b6', '#ff6b6b', '#b8f2e6', '#f15bb5', '#8ac926'];
  // 樣式：ring＝細彩色圈；foot＝不畫框，腳下墊一塊同色橢圓（兩種都可在分享視窗切換）
  // 描邊（墊底法）：把怪物圖剪成同色剪影，往八個方向各挪一點墊在下面，等於沿著怪物外形描一圈色邊
  const silCache = new Map();
  function silhouette(img, color){
    const key = img.src + color;
    if(silCache.has(key)) return silCache.get(key);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
    silCache.set(key, c); return c;
  }
  function drawFace(ctx, img, dx, dy, R, color = '#e8c97a', style = 'ring'){
    if(style === 'outline' && img){
      const s = Math.min((R * 2.5) / img.width, (R * 2.5) / img.height), w = img.width * s, h = img.height * s;
      const sil = silhouette(img, color), t = Math.max(1.4, R * .14);
      ctx.imageSmoothingEnabled = true;
      for(let a = 0; a < 8; a++){
        const ox = Math.cos(a * Math.PI / 4) * t, oy = Math.sin(a * Math.PI / 4) * t;
        ctx.drawImage(sil, dx - w / 2 + ox, dy - h / 2 + oy, w, h);
      }
      ctx.imageSmoothingEnabled = img.width > R * 3;
      ctx.drawImage(img, dx - w / 2, dy - h / 2, w, h);
      ctx.imageSmoothingEnabled = true;
      return;
    }
    if(style === 'foot'){
      ctx.save(); ctx.globalAlpha = .9;
      ctx.beginPath(); ctx.ellipse(dx, dy + R * .85, R * .95, R * .38, 0, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(dx, dy, R, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,14,22,.45)'; ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = color; ctx.stroke(); ctx.lineWidth = 1;
    }
    if(img){
      const s = Math.min((R * 2.5) / img.width, (R * 2.5) / img.height);
      ctx.imageSmoothingEnabled = img.width > R * 3;
      ctx.drawImage(img, dx - img.width * s / 2, dy - img.height * s / 2, img.width * s, img.height * s);
      ctx.imageSmoothingEnabled = true;
    }
  }

  async function renderMap(data, mode, style = 'ring'){
    applyTheme();
    // 同名同等級（只是分在不同區域／樓層）的併成一列，點數加總
    const merged = new Map();
    for(const r of (mode === 'sel' && data.selected.length ? data.selected : data.all)){
      const key = `${r.name}|${r.level}`;
      const hit = merged.get(key);
      if(hit) hit.points = hit.points.concat(r.points); else merged.set(key, { ...r, points: r.points.slice() });
    }
    const groups = [...merged.values()];
    const MAXW = 1500, GAP = 24, COLW = 300, ROWH = 32;
    // 經驗值：從怪物搜尋索引（search_monsters）用怪物 ID 查
    const idx = window.SZO_DATA_BUNDLES?.search_monsters?.monsters || window.SZO_DATA_BUNDLES?.search_index?.monsters || [];
    // 經驗寫短：990萬、1.2億（萬以下照原數字）
    const expShort = v => { const n = num(v); if(n === null) return String(v); return n >= 1e8 ? `${+(n / 1e8).toFixed(2)}億` : n >= 1e4 ? `${+(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}萬` : n.toLocaleString('en-US'); };
    const expOf = new Map(idx.map(m => [String(m.id), m.exp]));
    const [cx0, cy0, cw0, ch0] = data.crop || [0, 0, data.width, data.height];
    // 圖例最多兩欄（種類很多才三欄）；地圖高度跟圖例一樣高，地圖盡量放大
    const cols = groups.length <= 14 ? 1 : groups.length <= 44 ? 2 : 3;
    const pw = cols * COLW + (cols - 1) * 12;
    const per = Math.max(1, Math.ceil(groups.length / cols));
    const lh = 30 + per * ROWH;
    const k = Math.min((MAXW - PAD * 2 - pw - GAP) / cw0, Math.max(560, lh) / ch0);
    // 卡片寬度貼著地圖＋圖例，不留多餘空白
    const LW = Math.ceil(Math.max(PAD * 2 + cw0 * k + GAP + pw, 760));
    const mw = cw0 * k, mh = ch0 * k;
    const top = PAD + 50;
    const body = Math.max(mh, lh);
    const H = top + body + 12 + 22 + 46;
    const mx = PAD, lx = LW - PAD - pw;
    const canvas = document.createElement('canvas');
    canvas.width = LW * S; canvas.height = Math.ceil(H * S);
    const ctx = canvas.getContext('2d');
    ctx.scale(S, S);
    const g = ctx.createRadialGradient(LW / 2, 0, 10, LW / 2, 0, H * 1.4);
    g.addColorStop(0, C.bg[0]); g.addColorStop(.55, C.bg[1]); g.addColorStop(1, C.bg[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, LW, H);
    ctx.strokeStyle = C.goldLine; ctx.lineWidth = 1; rr(ctx, 10.5, 10.5, LW - 21, H - 21, 14); ctx.stroke();
    const [mapImg, ...faces] = await Promise.all([loadImg(data.image), ...groups.map(r => loadImg(r.portrait))]);
    // 標題列
    ctx.textBaseline = 'alphabetic';
    const pts = groups.reduce((n, r) => n + r.points.length, 0);
    ctx.fillStyle = C.gold; ctx.font = font(13, 600); ctx.fillText('地圖怪物分布'.split('').join(' '), PAD, PAD + 14);
    ctx.fillStyle = C.white; ctx.font = font(26, 800); ctx.fillText(fit(ctx, data.stageName, LW * .55), PAD, PAD + 44);
    ctx.fillStyle = C.muted; ctx.font = font(14); ctx.textAlign = 'right';
    ctx.fillText(groups.length ? `怪物 ${groups.length} 種・出生點 ${pts} 個${mode === 'sel' && data.selected.length && data.selected.length < data.all.length ? `（已勾選，全圖 ${data.all.length} 種）` : ''}` : '這張地圖沒有怪物', LW - PAD, PAD + 42);
    ctx.textAlign = 'left';
    // 地圖（只有怪物頭像）
    const y = top;
    ctx.save(); rr(ctx, mx, y, mw, mh, 10); ctx.clip();
    ctx.fillStyle = '#000'; ctx.fillRect(mx, y, mw, mh);
    if(mapImg){
      const sx = mapImg.width / data.width, sy = mapImg.height / data.height;
      ctx.drawImage(mapImg, cx0 * sx, cy0 * sy, cw0 * sx, ch0 * sy, mx, y, mw, mh);
    }
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(mx, y, mw, mh);
    const R = pts > 260 ? 8 : pts > 120 ? 10 : 12;
    groups.forEach((row, i) => {
      for(const [px, py] of row.points){
        const dx = mx + (px - cx0) * k, dy = y + (py - cy0) * k;
        if(dx < mx - R || dy < y - R || dx > mx + mw + R || dy > y + mh + R) continue;
        drawFace(ctx, faces[i], dx, dy, R, MAP_COLORS[i % MAP_COLORS.length], style);
      }
    });
    ctx.restore();
    ctx.strokeStyle = C.goldLine; rr(ctx, mx + .5, y + .5, mw - 1, mh - 1, 10); ctx.stroke();
    // 右邊圖例
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.gold; ctx.font = font(15, 700); ctx.fillText('怪物圖例', lx, y + 2);
    ctx.fillStyle = C.dim; ctx.font = font(12); ctx.textAlign = 'right'; ctx.fillText('右邊數字＝出生點數', lx + pw, y + 4); ctx.textAlign = 'left';
    if(!groups.length){ ctx.fillStyle = C.muted; ctx.font = font(14); ctx.fillText('沒有怪物', lx, y + 34); }
    groups.forEach((row, i) => {
      const c = Math.floor(i / per), r = i % per;
      const x = lx + c * (COLW + 12), yy = y + 30 + r * ROWH;
      ctx.fillStyle = r % 2 ? C.row1 : C.row2; rr(ctx, x, yy, COLW, ROWH - 2, 6); ctx.fill();
      drawFace(ctx, faces[i], x + 16, yy + (ROWH - 2) / 2, 11, MAP_COLORS[i % MAP_COLORS.length], style);
      const cnt = `×${row.points.length}`;
      ctx.font = font(13, 600); const cw = ctx.measureText(cnt).width;
      ctx.fillStyle = C.rate; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(cnt, x + COLW - 8, yy + (ROWH - 2) / 2); ctx.textAlign = 'left';
      const ex = expOf.get(String(row.id));
      const lv = [row.level ? `Lv.${row.level}` : '', ex != null && ex !== '' ? `經驗 ${expShort(ex)}` : ''].filter(Boolean).join('・');
      ctx.font = font(12); const lvw = lv ? ctx.measureText(lv).width + 6 : 0;
      ctx.fillStyle = C.text; ctx.font = font(14);
      const nm = fit(ctx, row.name, COLW - 36 - cw - 14 - lvw);
      ctx.fillText(nm, x + 34, yy + (ROWH - 2) / 2);
      if(lv){ const nx = x + 34 + ctx.measureText(nm).width + 6; ctx.fillStyle = C.muted; ctx.font = font(12); ctx.fillText(lv, nx, yy + (ROWH - 2) / 2 + 1); }
      ctx.textBaseline = 'top';
    });
    ctx.fillStyle = C.dim; ctx.font = font(12); ctx.textAlign = 'center';
    ctx.fillText('出生點依遊戲客戶端資料，實際以遊戲內為準', LW / 2, top + body + 12); ctx.textAlign = 'left';
    await drawFoot(ctx, LW, H, footDate());
    return canvas;
  }

  // ---- 資料 ----
  const media = () => window.SZO_ASSET_MEDIA || {};
  // itemIndex／monsters 是 app-core 的全域 let，不在 window 上，直接取用
  const itemIdx = () => (typeof itemIndex !== 'undefined' && itemIndex) || window.itemIndex || {};
  const monsterList = () => (typeof monsters !== 'undefined' && monsters) || window.monsters || [];
  const today = () => { const d = new Date(); return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`; };
  const footDate = () => `製圖 ${today()}`;

  function monsterCard(id, mode){
    const m = monsterList().find(x => String(x.ID).trim() === String(id).trim());
    if(!m) return null;
    const name = m.Name || m.name || `怪物 ${id}`;
    const loc = typeof locOf === 'function' ? locOf(name) : '';
    const chips = [];
    if(num(m.DropExp)) chips.push(`經驗 ${big(m.DropExp)}`);
    if(m.DropMoneyMin || m.DropMoneyMax) chips.push(`銀兩 ${num(m.DropMoneyMin) || 0}～${num(m.DropMoneyMax) || 0}`);
    const stats = [['生命', m.HP], ['精力', m.MP], ['體魄', m.Con], ['力量', m.Str], ['智慧', m.Int], ['靈敏', m.Dex], ['物理防禦', m.ExtraDef], ['術法防禦', m.MagicDef]]
      .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      .map(([k, v]) => [k, num(v) !== null ? num(v).toLocaleString('en-US') : String(v)]);
    const skills = skillNames(m);
    let rows = null;
    if(mode !== 'stats' && typeof monsterDropRows === 'function'){
      const idx = itemIdx();
      rows = monsterDropRows(m).map(([iid, iname, rateText]) => {
        const rate = parseFloat(rateText);
        const it = idx[String(iid).trim()];
        const prev = /改版前/.test(rateText);
        return { name: iname, rate: Number.isFinite(rate) ? rate : NaN, rateText: Number.isFinite(rate) ? (prev ? `${pct(rate)}（改版前）` : '') : rateText, icon: it ? media().itemIconSrc?.(it) : '' };
      }).sort(rareFirst);
    }
    return {
      kicker: '怪物資料卡', title: name, sub: [m.Level ? `Lv ${m.Level}` : '', loc].filter(Boolean).join('　｜　'),
      img: media().monsterPortraitSrc?.(m) || '', chips, stats: mode === 'drops' ? null : stats, skills: mode === 'drops' || !skills.length ? null : skills,
      rows, listTitle: '掉落道具', listNote: '每次擊殺的掉落機率・稀有在前', date: footDate(),
      note: m.DropRevision ? '10/29 改版後新機率未公布，「改版前」為舊客戶端機率，僅供參考' : ''
    };
  }

  function skillNames(m){
    const out = [];
    for(const k of ['Skill1', 'Skill2', 'Skill3', 'Skill4']){
      const t = typeof monsterSkillText === 'function' ? monsterSkillText(m?.[k]) : '';
      for(const n of String(t || '').split('、').map(x => x.trim()).filter(Boolean)) if(!out.includes(n)) out.push(n);
    }
    return out;
  }

  // 封獸：數值算法同封獸頁（beastDetailHTML）；有 Lv.100 實測就一起列
  function beastCard(index){
    const row = (Array.isArray(window.SZO_BEASTS) ? window.SZO_BEASTS : [])[Number(index)];
    if(!row) return null;
    const m = monsterList().find(x => String(x.ID || '') === String(row.monsterId || ''));
    const n = v => Number(v) || 0;
    const fmtN = v => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v))) ? String(v ?? '待補') : Math.round(Number(v)).toLocaleString('en-US');
    const speed = { 1: '最慢', 2: '次慢', 3: '普通', 4: '次快', 5: '最快' };
    const lv1 = m ? [['生命', fmtN(m.HP)], ['攻擊', row.attack == null ? '待補' : fmtN(row.attack)], ['防禦', fmtN(n(m.ExtraDef) + n(m.Con) * 0.2 + n(m.Dex) * 0.1)],
      ['術攻', fmtN(n(m.MagicAttack) + n(m.Int) * 2.4)], ['術防', fmtN(n(m.MagicDef) + n(m.Int) * 0.8)], ['攻擊速度', speed[m.Attack] || '待補'], ['移動速度', speed[m.Move] || '待補'], ['攻擊距離', m.AttackRange ?? '待補']]
      : [['攻擊', row.attack == null ? '待補' : fmtN(row.attack)]];
    const groups = [{ title: 'Lv.1 能力', stats: lv1 }];
    const lv = row.lv100;
    if(lv) groups.push({ title: 'Lv.100 能力', note: '遊戲內實測', stats: [['生命', fmtN(lv.hp)], ['攻擊', fmtN(lv.attack)], ['防禦', fmtN(lv.def)], ['術攻', fmtN(lv.matk)], ['術防', fmtN(lv.mdef)]] });
    if(m) groups.push({ title: '四圍', stats: [['體魄', fmtN(m.Con)], ['力量', fmtN(m.Str)], ['智慧', fmtN(m.Int)], ['靈敏', fmtN(m.Dex)]] });
    const race = m && typeof raceName === 'function' ? [raceName(m.Type), typeof subtypeName === 'function' ? subtypeName(m.Type, m.SubType) : ''].filter(Boolean).join('・') : '';
    const skills = m ? skillNames(m) : (row.skills || []).filter(Boolean);
    const chips = (row.captureLocations || []).map(p => p.stageName).filter(Boolean).slice(0, 3).map(s => `捕捉：${s}`);
    return {
      kicker: '封獸資料卡', title: row.name, sub: [`${row.stars} 星甕`, race].filter(Boolean).join('　｜　'),
      img: (m && media().monsterPortraitSrc?.(m)) || row.portrait || '', chips, statGroups: groups, skills: skills.length ? skills : null,
      note: row.note || '', date: footDate()
    };
  }

  // 畫面截圖卡：把頁面上的結果區（降神面板、推薦、寶石）截下來，上下加標題與網站資訊
  const SKIP = n => !(n.classList && (n.classList.contains('shareCardBtn') || n.classList.contains('noCapture') || n.tagName === 'DETAILS' || n.matches?.('.gemBatch,#gemRecNote,[data-rec-apply],.jsRecApply')));
  function trimBottom(c){
    const ctx = c.getContext('2d'), w = c.width, h = c.height;
    const data = ctx.getImageData(0, 0, w, h).data;
    const bg = [data[(h - 1) * w * 4], data[(h - 1) * w * 4 + 1], data[(h - 1) * w * 4 + 2]];
    let y = h - 1;
    rows: for(; y > 0; y--){
      for(let x = 0; x < w; x += 3){
        const i = (y * w + x) * 4;
        if(Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > 24) break rows;
      }
    }
    const keep = Math.min(h, y + 1 + 12 * S);
    if(keep >= h - 2) return c;
    const out = document.createElement('canvas'); out.width = w; out.height = keep;
    out.getContext('2d').drawImage(c, 0, 0);
    return out;
  }
  async function captureCard(selector, title, kicker){
    applyTheme();
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if(!el || !window.htmlToImage) return null;
    // 截圖時先藏起按鈕、展開表格捲軸，讓整張表都入鏡、底部也不留空白
    document.documentElement.classList.add('shareCapturing');
    const oldW = el.style.width;
    let shot;
    try {
      const w = Math.max(el.scrollWidth, el.offsetWidth);
      el.style.width = w + 'px';
      // 降神面板、寶石面板是固定比例的遊戲圖，高度不能加
      const fixedBox = getComputedStyle(el).aspectRatio !== 'auto';
      // iPhone 的 Safari 截圖時字型行高常比畫面高，先多留 8% 高度，截完再把底部空白裁掉
      const opts = { pixelRatio: S, backgroundColor: C.capFlat, filter: SKIP, cacheBust: false, width: w, height: fixedBox ? el.scrollHeight : Math.ceil(el.scrollHeight * 1.08) + 24 };
      await window.htmlToImage.toCanvas(el, opts).catch(() => null);          // Safari 第一次常漏圖，先跑一次暖身
      shot = await window.htmlToImage.toCanvas(el, opts);
    } finally {
      el.style.width = oldW;
      document.documentElement.classList.remove('shareCapturing');
    }
    shot = trimBottom(shot);
    const cw = Math.min(900, Math.max(W, shot.width / S + PAD * 2));
    const iw = cw - PAD * 2, ih = shot.height / shot.width * iw;
    const H = PAD + 18 + 12 + 36 + 14 + ih + 46;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cw * S); canvas.height = Math.ceil(H * S);
    const ctx = canvas.getContext('2d'); ctx.scale(S, S);
    // 截圖卡多半是遊戲介面，底色用接近遊戲石紋的炭黑，不用網站的藍
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, C.capBg[0]); g.addColorStop(1, C.capBg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, cw, H);
    ctx.strokeStyle = C.goldLine; rr(ctx, 10.5, 10.5, cw - 21, H - 21, 14); ctx.stroke();
    ctx.textBaseline = 'top';
    let y = PAD;
    ctx.fillStyle = C.gold; ctx.font = font(13, 600); ctx.fillText(kicker.split('').join(' '), PAD, y);
    y += 30;
    ctx.fillStyle = C.white; ctx.font = font(26, 800); ctx.fillText(fit(ctx, title, cw - PAD * 2), PAD, y);
    y += 36 + 14;
    ctx.drawImage(shot, PAD, y, iw, ih);
    await drawFoot(ctx, cw, H, footDate());
    return canvas;
  }

  function boxCard(id){
    const it = itemIdx()[String(id)];
    const contents = window.SZO_ITEM_CONTENTS?.[String(id)];
    if(!it || !contents) return null;
    const idx = itemIdx();
    const rows = contents.ids.map(cid => {
      const e = idx[cid];
      const rate = contents.rates?.[cid];
      return { name: e ? (e.Name || e.name) : `道具 ID ${cid}`, rate: Number.isFinite(rate) ? rate : NaN, rateText: Number.isFinite(rate) ? '' : '資料未提供', icon: e ? media().itemIconSrc?.(e) : '' };
    }).sort(rareFirst);
    const total = rows.reduce((s, r) => s + (Number.isFinite(r.rate) ? r.rate : 0), 0);
    return {
      kicker: '寶箱內容卡', title: it.Name || it.name, sub: '開啟後隨機獲得下列其中一項',
      img: media().itemIconSrc?.(it) || '', chips: [`共 ${rows.length} 種`],
      rows, listTitle: '內容與機率', listNote: total ? `合計 ${+total.toFixed(4)}%` : '', note: contents.revision || '', date: footDate()
    };
  }

  // ---- 底部選單 ----
  const state = { kind: '', id: '', mode: 'all', blob: null, url: '' };
  const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function sheet(){
    let el = document.querySelector('.shareCardSheet');
    if(el) return el;
    el = document.createElement('div');
    el.className = 'shareCardSheet';
    el.hidden = true;
    el.innerHTML = `<div class="shareCardDim" data-share-close></div>
      <div class="shareCardPanel" role="dialog" aria-label="分享圖卡">
        <div class="shareCardGrab"></div>
        <div class="shareCardHead"><h2>分享圖卡</h2><button type="button" class="shareCardX" data-share-close aria-label="關閉">✕</button></div>
        <div class="shareCardPreview"><div class="shareCardLoading">圖卡產生中…</div></div>
        <div class="shareCardModes"></div>
        <div class="shareCardActs"><button type="button" class="shareCardSave" data-share-save>${IOS ? '⬇ 存到照片' : '⬇ 儲存圖片'}</button><button type="button" class="shareCardShare" data-share-send>↗ 分享</button></div>
        <p class="shareCardTip">${IOS ? '按「存到照片」後，在選單點「儲存影像」就會存進照片 App；也可以長按上方圖片選「加入照片」。' : '也可以長按上方圖片，選「加入照片」或「儲存影像」。'}</p>
      </div>`;
    el.addEventListener('click', event => {
      if(event.target.closest('[data-share-close]')) return close();
      const mode = event.target.closest('[data-share-mode]');
      if(mode){ state.mode = mode.dataset.shareMode; return build(); }
      const st = event.target.closest('[data-share-style]');
      if(st){ try { localStorage.setItem('szoMapCardStyle', st.dataset.shareStyle); } catch(e) {} return build(); }
      if(event.target.closest('[data-share-save]')) return save();
      if(event.target.closest('[data-share-send]')) return send();
    });
    document.addEventListener('keydown', event => { if(event.key === 'Escape' && !el.hidden) close(); });
    document.body.append(el);
    return el;
  }
  function mapStyle(){ try { const v = localStorage.getItem('szoMapCardStyle'); return v === 'foot' || v === 'outline' ? v : 'ring'; } catch(e) { return 'ring'; } }
  function close(){
    const el = sheet(); el.hidden = true; document.documentElement.classList.remove('shareCardOpen');
  }
  function fileName(){
    const t = (state.card?.title || '圖卡').replace(/[\\/:*?"<>|\s]+/g, '');
    return `神州_${t}.png`;
  }
  async function build(){
    const el = sheet();
    const card = state.kind === 'capture' ? { title: state.capture.title } : state.kind === 'map' ? (state.map ? { title: state.map.stageName } : null) : state.kind === 'monster' ? monsterCard(state.id, state.mode) : state.kind === 'beast' ? beastCard(state.id) : boxCard(state.id);
    const modes = el.querySelector('.shareCardModes');
    const mapModes = state.kind === 'map' && state.map && state.map.selected.length && state.map.selected.length < state.map.all.length;
    const modeList = state.kind === 'monster' ? [['all', '數值＋掉落'], ['drops', '只有掉落'], ['stats', '只有數值']]
      : mapModes ? [['sel', `已勾選 ${state.map.selected.length} 種`], ['all', `全部 ${state.map.all.length} 種`]] : [];
    modes.innerHTML = modeList.map(([k, l]) => `<button type="button" data-share-mode="${k}" class="${state.mode === k ? 'on' : ''}">${l}</button>`).join('')
      + (state.kind === 'map' ? `${modeList.length ? '<i class="shareCardModeGap"></i>' : ''}${[['ring', '細彩色圈'], ['foot', '腳下色點'], ['outline', '描邊']].map(([k, l]) => `<button type="button" data-share-style="${k}" class="${mapStyle() === k ? 'on' : ''}">${l}</button>`).join('')}` : '');
    modes.hidden = !modeList.length && state.kind !== 'map';
    const box = el.querySelector('.shareCardPreview');
    if(!card){ box.innerHTML = '<div class="shareCardLoading">找不到資料，請重新整理後再試。</div>'; return; }
    state.card = card;
    box.innerHTML = '<div class="shareCardLoading">圖卡產生中…</div>';
    let canvas;
    try { canvas = state.kind === 'map' ? await renderMap(state.map, state.mode, mapStyle()) : state.kind === 'capture' ? await captureCard(state.capture.selector, state.capture.title, state.capture.kicker) : await render(card); }
    catch(e) { console.warn('[share-card]', e); canvas = null; }
    if(!canvas){ box.innerHTML = '<div class="shareCardLoading">圖卡產生失敗，請重新整理後再試。</div>'; return; }
    state.blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
    if(state.url) URL.revokeObjectURL(state.url);
    state.url = URL.createObjectURL(state.blob);
    box.innerHTML = `<img src="${state.url}" alt="${esc(card.title)} 圖卡">`;
  }
  async function save(){
    if(!state.url) return;
    // iPhone / iPad：用系統分享選單，選「儲存影像」直接進照片 App（下載只會存到「檔案」）
    if(IOS && state.blob){
      const file = new File([state.blob], fileName(), { type: 'image/png' });
      if(navigator.canShare?.({ files: [file] })){
        try { await navigator.share({ files: [file] }); } catch(e) {}
        return;
      }
    }
    downloadFile();
  }
  function downloadFile(){
    if(!state.url) return;
    const a = document.createElement('a');
    a.href = state.url; a.download = fileName();
    document.body.append(a); a.click(); a.remove();
  }
  async function send(){
    if(!state.blob) return;
    const file = new File([state.blob], fileName(), { type: 'image/png' });
    if(navigator.canShare?.({ files: [file] })){
      try { await navigator.share({ files: [file], title: state.card?.title || '神州圖卡' }); } catch(e) {}
    } else {
      downloadFile();
    }
  }
  function capture(selector, title, kicker){ state.capture = { selector, title, kicker: kicker || '神州圖卡' }; return open('capture', ''); }
  async function open(kind, id){
    Object.assign(state, { kind, id: String(id), mode: 'all' });
    if(kind === 'map'){
      state.map = typeof window.szoMapShareData === 'function' ? window.szoMapShareData() : null;
      if(state.map?.selected.length) state.mode = 'sel';
    }
    const el = sheet();
    // 從彈出視窗（<dialog>）按的話，要放進視窗裡才會蓋在視窗上面
    // 同時開著兩個視窗（例如地圖視窗上又開怪物預覽）時，要放進「按下按鈕的那個」視窗，才會蓋在最上面
    // （iPhone Safari 點按鈕不會給焦點，所以用 app-core 記下的最後點擊位置）
    const tapped = window.SZO_LAST_TAP?.isConnected ? window.SZO_LAST_TAP : document.activeElement;
    const host = tapped?.closest?.('dialog[open]') || [...document.querySelectorAll('dialog[open]')].pop() || document.body;
    if(el.parentElement !== host) host.append(el);
    el.hidden = false;
    document.documentElement.classList.add('shareCardOpen');
    el.querySelector('.shareCardPreview').innerHTML = '<div class="shareCardLoading">圖卡產生中…</div>';
    // 掉落／內容物要用道具名稱與圖示，先確定道具資料已載入
    try {
      if(kind === 'map'){ if(typeof ensureMonsterSearchIndexLoaded === 'function') await ensureMonsterSearchIndexLoaded(); }
      else if(kind === 'monster' && typeof syncMonsterItemDataForDrops === 'function' && !syncMonsterItemDataForDrops() && typeof ensureMonsterDropItemNames === 'function') await ensureMonsterDropItemNames(id);
      else if(kind !== 'map' && typeof ensureItemDataLoaded === 'function' && !Object.keys(itemIdx()).length) await ensureItemDataLoaded();
    } catch(e) {}
    await build();
  }

  window.SZO_SHARE_CARD = { open, capture, render, renderMap, monsterCard, beastCard, boxCard };
})();
