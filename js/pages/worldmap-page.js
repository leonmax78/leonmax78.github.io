// 全地圖導覽：捷運式神州全地圖（data/worldmap.json），點車站看地圖縮圖與出口，選起點／終點查路線。
(function(){
  const NS = 'http://www.w3.org/2000/svg';
  const UX = 110, UY = 110;
  const state = { data: null, from: '', to: '', ver: '', useTele: true };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const version = () => encodeURIComponent(document.body?.dataset?.version || 'dev');
  const thumb = id => `assets/test-media/stage-maps-webp/stage${String(id).padStart(3, '0')}.webp`;

  async function load(){
    if(!state.data){
      state.data = fetch(`data/worldmap.json?v=${version()}`, { cache: 'force-cache' }).then(r => {
        if(!r.ok) throw new Error('load worldmap');
        return r.json();
      }).catch(e => { state.data = null; throw e; });
    }
    return state.data;
  }

  function css(){
    if(document.getElementById('wmStyle')) return;
    const s = document.createElement('style');
    s.id = 'wmStyle';
    s.textContent = `
@font-face{font-family:'WMSerif';src:url('assets/worldmap/wm-serif-bold.woff') format('woff');font-weight:700;font-display:swap}
.wmPage,.wmPage button,.wmPage select,.wmBox svg text{font-family:'WMSerif','Noto Serif TC','Noto Serif CJK TC','Source Han Serif TC','Songti TC','PMingLiU','MingLiU',serif}
.wmBox .bgmap{opacity:.32;pointer-events:none}
.wmPage h1{margin:0 0 4px}
.wmIntro{color:var(--muted,#7d7466);font-size:14px;margin:0 0 10px}
.wmRoute{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}
.wmPick{display:flex;gap:6px;align-items:center}.wmPick b{font-size:14px;white-space:nowrap}
.wmRoute select{padding:7px 8px;border-radius:10px;border:1px solid #cdbfa6;font-size:15px;background:#fff;color:#2b2b2b;max-width:12em}
.wmLegWrap{margin:0 0 8px}
.wmSec{border:1px solid #e3d8c6;border-radius:14px;padding:10px 14px;margin:0 0 10px;background:rgba(255,255,255,.35)}
.wmSec h2{font-size:16px;margin:0 0 8px;color:#8a3d12}
.wmSec .wmRoute{margin:0}
.wmVers{display:flex;flex-wrap:wrap;gap:6px}
.wmVers button{display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid #cdbfa6;background:#fff;color:#2b2b2b;font-size:14px;cursor:pointer}
.wmVers button i{width:12px;height:12px;border-radius:50%;display:inline-block}
.wmVers button.on{border-color:#8a3d12;background:#8a3d12;color:#fff}
.wmStage{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,380px);gap:12px;align-items:start}
.wmStage.noSide{grid-template-columns:minmax(0,1fr)}.wmStage.noSide .wmSide{display:none}
.wmHide{position:absolute!important;left:-99999px;top:0;width:1100px;visibility:hidden}
.wmBar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 6px}.wmBar b{font-size:17px;flex:1}
.wmBar label{font-size:14px;display:flex;gap:5px;align-items:center;white-space:nowrap;margin:0}.wmBar label input{margin:0;width:auto}
.wmBar button{padding:5px 12px;border-radius:999px;border:1px solid #8a3d12;background:#fff;color:#8a3d12;font-size:13.5px;cursor:pointer}
.wmSide{background:#fffdf8;border:1px solid #ddd3c2;border-radius:14px;padding:12px 14px;color:#2b2b2b;max-height:calc(100vh - 140px);overflow:auto;position:sticky;top:80px}
.wmSide h3{font-size:16px;margin:12px 0 6px;color:#8a3d12}.wmSide h3:first-child{margin-top:0}
.wmSide img{width:100%;height:auto;border-radius:10px;border:1px solid #ddd3c2;display:block;cursor:zoom-in}
.wmSide li{margin:6px 0;font-size:14.5px;line-height:1.55}.wmSide ol,.wmSide ul{padding-left:22px;margin:6px 0}
.wmSide .co{color:#b4532a;font-weight:700}.wmSide .mu{color:#7d7466;font-size:13px}.wmSide a{color:#b4532a}
.wmBox .ver .ln:not(.on),.wmBox .ver .st:not(.on),.wmBox .ver .tr:not(.on),.wmBox .ver .tbx,.wmBox .ver .tp:not(.on),.wmBox .ver .tpa,.wmBox .ver .yz:not(.on),.wmBox .ver .yzt,.wmBox .ver .sp:not(.on){display:none}
@media (max-width:900px){.wmStage{display:block}.wmSide{position:static;max-height:none;margin-top:10px}}.wmLegWrap summary{cursor:pointer;font-size:14px;color:#8a3d12;margin-bottom:4px}
.wmRoute button{padding:7px 14px;border-radius:999px;border:1px solid #b4532a;background:#fff;color:#8a3d12;font-size:14px;cursor:pointer}
.wmRoute button.pri{background:#b4532a;color:#fff}
.wmRoute label{font-size:14px;display:flex;gap:5px;align-items:center;white-space:nowrap;margin:0}
.wmRoute label input{margin:0;width:auto}
.wmLegend{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:13px;margin:0 0 8px}
.wmLegend span{display:flex;align-items:center;gap:5px;cursor:pointer;padding:2px 6px;border-radius:6px}
.wmLegend span.on{background:#efe6d6}
.wmLegend i{width:22px;height:6px;border-radius:3px;display:inline-block}
.wmLegend .dl i{height:0;border-top:3px dashed;border-radius:0}
.wmBox{position:relative;height:max(460px,calc(100vh - 290px));border:1px solid #ddd3c2;border-radius:14px;overflow:hidden;background:#f7f2e8;color:#2b2b2b;touch-action:none;cursor:grab}
.wmBox svg{display:block;width:100%;height:100%;position:absolute;inset:0}
.wmBox .ln{fill:none;stroke-width:9;stroke-linecap:round;stroke-linejoin:round}
.wmBox .st circle{fill:#fff;stroke:#2b2b2b;stroke-width:3}
.wmBox .st.hub circle{stroke-width:4}
.wmBox .st{cursor:pointer}
.wmBox .st text{font-size:17px;font-weight:700;fill:#2b2b2b;paint-order:stroke;stroke:#f7f2e8;stroke-width:5px;stroke-linejoin:round}
.wmBox .st.hub text{font-size:21px}
.wmBox .st.sel circle{fill:#ffd43b}
.wmBox .st.city circle{fill:#b3261e;stroke:#fff;stroke-width:4}
.wmBox .st.city text{font-size:34px;fill:#fff;stroke:none;letter-spacing:1px}
.wmBox .st.city .cb{fill:#b3261e;stroke:#fff;stroke-width:2.5;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
.wmBox .st.city.sel .cb{fill:#e67700}
.wmBox .tr{font-size:12.5px;fill:#7d7466;paint-order:stroke;stroke:#f7f2e8;stroke-width:4px}
.wmBox .sp{stroke:#495057;stroke-width:4;stroke-dasharray:14 9;fill:none}
.wmBox .yz{stroke-width:3.5;stroke-dasharray:10 8;fill:none;opacity:.8}
.wmBox .tp{stroke:#d6336c;stroke-width:3;stroke-dasharray:12 8;fill:none;opacity:.8}
.wmBox .tp.hot{stroke-width:5;opacity:1}
.wmBox .tpa{fill:#d6336c;opacity:.9}
.wmBox .tbx text{font-size:12.5px;fill:#b0204f;paint-order:stroke;stroke:#f7f2e8;stroke-width:4px}
.wmBox .tbx .h{font-weight:700}
.wmBox .bd{fill:#d6336c}.wmBox .bdt{font-size:10px;fill:#fff;font-weight:700;pointer-events:none}
.wmBox .notb .tbx,.wmBox .notb .tp,.wmBox .notb .tpa,.wmBox .notb .yz,.wmBox .notb .yzt{display:none}
.wmBox .dim .ln:not(.on),.wmBox .dim .sp{opacity:.13}
.wmBox .dim .st:not(.on){opacity:.28}
.wmBox .dim .tr,.wmBox .dim .tbx,.wmBox .dim .tp,.wmBox .dim .tpa,.wmBox .dim .yz{opacity:.08}
.wmBox .vj{cursor:pointer}.wmBox .vj text{fill:#fff;font-size:18px;font-weight:700}.wmBox .vj rect{stroke:#fff;stroke-width:2;filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
.wmPage a.wmLoc{color:#b4532a;text-decoration:underline dotted;text-underline-offset:3px;cursor:pointer}.wmPage a.wmNpc{color:inherit}.wmPage a.wmNpc b{color:#2b2b2b}
.wmBox .rt{fill:none;stroke:#ffd43b;stroke-width:22;stroke-linecap:round;stroke-linejoin:round;opacity:.85}
.wmBox .rtT{fill:none;stroke:#2b2b2b;stroke-width:4;stroke-dasharray:14 8;stroke-linecap:round}
.wmBox .rtN circle{fill:#2b2b2b}.wmBox .rtN text{fill:#fff;font-size:13px;font-weight:700}
.wmPanel{position:absolute;right:10px;top:10px;z-index:3;width:min(340px,calc(100% - 20px));max-height:calc(100% - 20px);overflow:auto;background:#fffdf8;border:1px solid #ddd3c2;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.14);padding:12px 14px;display:none;cursor:auto;color:#2b2b2b}
.wmPanel h2{font-size:18px;margin:0 0 4px}
.wmPanel .x{float:right;border:0;background:none;font-size:22px;cursor:pointer;color:#7d7466;line-height:1}
.wmPanel li{margin:6px 0;font-size:14.5px;line-height:1.5}
.wmPanel ol,.wmPanel ul{padding-left:22px;margin:6px 0}
.wmPanel .co{color:#b4532a;font-weight:700}.wmPanel .mu{color:#7d7466;font-size:13px}
.wmPanel a{color:#b4532a}
.wmPanel .thumb{display:block;margin:8px 0;border-radius:10px;overflow:hidden;border:1px solid #ddd3c2;background:#222}
.wmPanel .thumb img{display:block;width:100%;height:auto}
.wmPanel .btns{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}
.wmPanel .btns button,.wmPanel .btns a{padding:5px 12px;border-radius:999px;border:1px solid #b4532a;background:#fff;color:#8a3d12;font-size:13.5px;cursor:pointer;text-decoration:none}
.wmPanel .tag{display:inline-block;font-size:12px;padding:1px 7px;border-radius:999px;color:#fff;margin-right:4px}
.wmZoom{position:absolute;right:10px;bottom:10px;z-index:2;display:flex;flex-direction:column;gap:6px}
.wmZoom button{width:40px;height:40px;font-size:20px;border-radius:10px;border:1px solid #ddd3c2;background:#fffdf8;color:#2b2b2b;cursor:pointer}
@media (max-width:640px){.wmBox{height:min(62vh,560px)}.wmLegend{font-size:12.5px;gap:2px 4px}.wmLegend i{width:16px}.wmPick{width:100%}.wmPick select{flex:1;min-width:0}.wmPanel{top:auto;bottom:10px;max-height:55%}}
`;
    document.head.appendChild(s);
  }

  function render(D){
    const reader = document.getElementById('reader');
    const names = Object.keys(D.pos).filter(n => n[0] !== '@');
    const U0 = D.lines.filter((L, i, a) => a.findIndex(x => x.name === L.name) === i);
    const U = [U0[0], ...U0.slice(1).reverse()];
    const homeVer = {}, verSt = {};
    D.lines.forEach(L => L.stops.forEach(s => { if(s[0] === '@' || homeVer[s]) return; homeVer[s] = L.name; (verSt[L.name] = verSt[L.name] || []).push(s); }));
    const verOpts = '<option value="">選版本</option>' + U.map(L => `<option value="${esc(L.name)}">${esc(L.name)}</option>`).join('');
    reader.innerHTML = `<section class="card wmPage">
<h1>全地圖導覽</h1>
<p class="wmIntro">兩種查法：① 選起點和終點，標出怎麼走；② 選一個資料片版本，只看那一區的路線，並列出從哪裡可以到。</p>
<div class="wmSec"><h2>① 起訖站查路線</h2><div class="wmRoute">
 <span class="wmPick"><b>起點</b><select id="wmFromV">${verOpts}</select><select id="wmFrom"></select></span>
 <button type="button" id="wmSwap" title="起終點交換">⇄</button>
 <span class="wmPick"><b>終點</b><select id="wmToV">${verOpts}</select><select id="wmTo"></select></span>
 <button type="button" class="pri" id="wmGo">查路線</button>
 <button type="button" id="wmClear">清除</button>
 <label><input type="checkbox" id="wmTele" ${state.useTele ? 'checked' : ''}>可搭傳送</label>
</div></div>
<div class="wmSec"><h2>② 依資料片版本看</h2><div class="wmVers" id="wmVers">${U.map(L => `<button type="button" data-v="${esc(L.name)}"><i style="background:${L.color}"></i>${esc(L.name)}</button>`).join('')}</div></div>
<div class="wmStage wmHide" id="wmStage"><div class="wmMain"><div class="wmBar"><b id="wmTitle"></b><label><input type="checkbox" id="wmShowTp" checked>顯示傳送虛線</label><button type="button" id="wmAll">看全圖</button></div>
<div class="wmBox" id="wmBox">
 <svg id="wmSvg"><defs><marker id="wmAr" viewBox="0 0 10 10" refX="13" refY="5" markerWidth="7" markerHeight="7" markerUnits="strokeWidth" orient="auto"><path d="M0,0L10,5L0,10z" fill="context-stroke"/></marker></defs><g id="wmVp"><g id="wmBg"></g><g id="wmRt"></g><g id="wmTl"></g><g id="wmLs"></g><g id="wmTb"></g><g id="wmTrs"></g><g id="wmSs"></g><g id="wmRn"></g><g id="wmVj"></g></g></svg>
 <div class="wmPanel" id="wmPanel"></div>
 <div class="wmZoom"><button type="button" id="wmZi">＋</button><button type="button" id="wmZo">－</button><button type="button" id="wmZf" title="全圖">⤢</button></div>
</div></div><aside class="wmSide" id="wmSide"></aside></div>
</section>`;
    const $ = id => document.getElementById(id);
    function fillSt(which, ver, val){ const sel = $(which); const list = verSt[ver] || []; sel.innerHTML = '<option value="">選地圖</option>' + list.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''); if(val) sel.value = val; }
    function setPick(which, n){ const v = homeVer[n] || ''; $(which + 'V').value = v; fillSt(which, v, n); }
    ['wmFrom', 'wmTo'].forEach(w => { fillSt(w, ''); $(w + 'V').onchange = () => fillSt(w, $(w + 'V').value); $(w).onchange = () => { if($('wmFrom').value && $('wmTo').value) go(); }; });
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for(const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
    const P = n => [D.pos[n][0] * UX, D.pos[n][1] * UY];

    // ---- lines (parallel offset where several lines share a segment)
    const segUse = {};
    D.lines.forEach((L, li) => L.stops.slice(1).forEach((s, i) => { const k = [L.stops[i], s].sort().join('|'); const u = (segUse[k] = segUse[k] || []); if(!u.some(j => D.lines[j].name === L.name)) u.push(li); }));
    D.lines.forEach((L, li) => {
      let d = '';
      L.stops.forEach((s, i) => {
        const [x, y] = P(s); const ks = [];
        if(i) ks.push([L.stops[i - 1], s]);
        if(i < L.stops.length - 1) ks.push([s, L.stops[i + 1]]);
        let ox = 0, oy = 0;
        ks.forEach(([a, b]) => { const u = segUse[[a, b].sort().join('|')]; if(u.length > 1){ const [ax, ay] = P(a), [bx, by] = P(b); const len = Math.hypot(bx - ax, by - ay); const ix = u.findIndex(j => D.lines[j].name === L.name); const off = (ix - (u.length - 1) / 2) * 10; ox += -(by - ay) / len * off / ks.length; oy += (bx - ax) / len * off / ks.length; } });
        d += (i ? 'L' : 'M') + (x + ox) + ',' + (y + oy);
      });
      const p = el('path', { class: 'ln', d }, $('wmLs')); p.style.stroke = L.color; p.dataset.l = L.name; p.dataset.v = L.name;
    });
    (D.spEdges || []).forEach(([a, b, lab, wp]) => {
      const pts = [a, ...(wp || []), b].map(P);
      const spp = el('path', { class: 'sp', d: 'M' + pts.map(q => q.join(',')).join('L') }, $('wmLs')); spp.dataset.a = a; spp.dataset.b = b;
      const m = pts[Math.floor(pts.length / 2)], m0 = pts[Math.floor(pts.length / 2) - 1];
      const t = el('text', { class: 'tr', x: (m[0] + m0[0]) / 2, y: (m[1] + m0[1]) / 2 - 8, 'text-anchor': 'middle' }, $('wmTrs')); t.textContent = '特殊：' + lab; t.style.fill = '#495057'; t.dataset.a = a; t.dataset.b = b;
    });

    // ---- stations
    const onLine = {};
    D.lines.forEach(L => L.stops.filter(s => s[0] !== '@').forEach(s => { const o = (onLine[s] = onLine[s] || []); if(!o.includes(L.name)) o.push(L.name); }));
    const lineColor = {}; U.forEach(L => { lineColor[L.name] = L.color; });
    const SD = {};
    { const seen = new Set(); D.lines.forEach(L => L.stops.slice(1).forEach((b, i) => { const a = L.stops[i], k = [a, b].sort().join('|'); if(seen.has(k)) return; seen.add(k); SD[a] = (SD[a] || 0) + 1; SD[b] = (SD[b] || 0) + 1; })); }
    const ANCH = { n: [0, -20, 'middle'], s: [0, 32, 'middle'], e: [18, 6, 'start'], w: [-18, 6, 'end'] };
    const ST = {};
    const CITY = new Set(D.city || []), cityLabels = [];
    names.forEach(n => {
      const [x, y] = P(n); const hub = (SD[n] || 0) >= 3 || n === '京城';
      const g = el('g', { class: 'st' + (hub ? ' hub' : ''), transform: `translate(${x},${y})` }, $('wmSs'));
      el('circle', { r: (D.city || []).includes(n) ? 15 : hub ? 14 : 9 }, g);
      const a = ANCH[D.label[n] || 'n'];
      const city = CITY.has(n);
      if(city) g.classList.add('city');
      const t = el('text', { x: a[0] * (city ? 1.7 : hub ? 1.3 : 1), y: a[1] * (city ? (a[1] < 0 ? 1.75 : 1.35) : hub ? 1.2 : 1), 'text-anchor': a[2] }, g); t.textContent = n;
      if(city) cityLabels.push([g, t]);
      g.dataset.l = (onLine[n] || []).join(' ');
      g.addEventListener('click', e => { e.stopPropagation(); show(n); });
      ST[n] = g;
      if((D.note || {})[n]){ const t3 = el('text', { class: 'tr', x, y: y + (D.label[n] === 's' ? 50 : 26), 'text-anchor': 'middle' }, $('wmTrs')); t3.textContent = D.note[n]; t3.style.fill = '#0f4c81'; t3.style.fontWeight = '700'; t3.dataset.st = n; }
      const oth = (D.nb[n] || []).filter(m => !(m in D.pos));
      const home = D.grp[n];
      const fd = oth.map(m => { const r = (D.rename || {})[m] || m; return D.grp[m] && D.grp[m] !== home ? `${r}（${D.grp[m]}）` : r; });
      if(fd.length){
        const side = D.label[n] === 's' ? [0, hub ? 62 : 54] : D.label[n] === 'n' ? [0, -(hub ? 50 : 44)] : [a[0] * (hub ? 1.6 : 1.1), a[1] + (hub ? 26 : 20)];
        const t2 = el('text', { class: 'tr', x: x + side[0], y: y + side[1], 'text-anchor': a[2] }, $('wmTrs')); t2.textContent = '往 ' + fd.join('、'); t2.dataset.st = n;
      }
    });

    cityLabels.forEach(([g, t]) => { const b = t.getBBox(); const r = el('rect', { class: 'cb', x: b.x - 9, y: b.y - 5, width: b.width + 18, height: b.height + 10, rx: 8 }); g.insertBefore(r, t); });

    // ---- teleports
    const TPL = {}, TPATH = {};
    const isHelper = npc => /驛站伙計$/.test(npc);
    const done = new Set();
    for(const a in D.tele){
      D.tele[a].forEach(t => t.d.forEach(b => {
        if(!(b in D.pos) || isHelper(t.npc)) return;
        const k = [a, b].sort().join('|');
        if((D.solidPairs || []).includes(k) || done.has(k)) return;
        done.add(k);
        const both = (D.twoWay || []).includes(k) || (D.tele[b] || []).some(u => !isHelper(u.npc) && u.d.includes(a));
        const [x1, y1] = P(a), [x2, y2] = P(b); const cc = D.dc[k] || [(D.pos[a][0] + D.pos[b][0]) / 2, (D.pos[a][1] + D.pos[b][1]) / 2];
        const dstr = `M${x1},${y1}Q${cc[0] * UX},${cc[1] * UY} ${x2},${y2}`;
        TPATH[k] = { a, d: dstr };
        const pth = el('path', { class: 'tp', d: dstr }, $('wmTl')); pth.dataset.a = a; pth.dataset.b = b;
        if(D.dk[k] === 'ql') pth.style.stroke = '#7048e8';
        if(D.dk[k] === 'ld') pth.style.stroke = '#a0522d';
        if(!both){
          pth.setAttribute('marker-end', 'url(#wmAr)');
          const L0 = pth.getTotalLength(), m = pth.getPointAtLength(L0 / 2), m2 = pth.getPointAtLength(L0 / 2 + 2), ang = Math.atan2(m2.y - m.y, m2.x - m.x) * 180 / Math.PI;
          const tri = el('path', { class: 'tpa', d: 'M-16,-12L16,0L-16,12z', transform: `translate(${m.x},${m.y}) rotate(${ang})` }, $('wmTl'));
          tri.style.fill = pth.style.stroke || '#d6336c';
        }
        (TPL[a] = TPL[a] || []).push(pth); (TPL[b] = TPL[b] || []).push(pth);
      }));
      const [x, y] = P(a);
      if(!D.tele[a].some(t => !isHelper(t.npc))) continue;
      const g = el('g', { class: 'tbx' }, $('wmSs'));
      el('rect', { class: 'bd', x: -27, y: -27, width: 15, height: 15, rx: 3, transform: `translate(${x},${y})` }, g);
      const bt = el('text', { class: 'bdt', x: x - 19.5, y: y - 15.5, 'text-anchor': 'middle' }, g); bt.textContent = '傳';
      const off = []; D.tele[a].forEach(t => { if(isHelper(t.npc)) return; const o = t.d.filter(b => !(b in D.pos)); if(o.length) off.push([t.npc, o]); });
      if(off.length){
        const o = (D.tbox || {})[a] || [0, -40]; const g2 = el('g', { class: 'tbx' }, $('wmTb')); const rows = [];
        off.forEach(([npc, o2]) => { for(let i = 0; i < o2.length; i += 5) rows.push([i ? '' : 'h', (i ? '　' : npc + '→') + o2.slice(i, i + 5).join('、')]); });
        const anc = o[0] < 0 ? 'end' : o[0] > 0 ? 'start' : 'middle';
        rows.forEach((r, i) => { const tt = el('text', { x: x + o[0], y: y + o[1] - (rows.length - 1 - i) * 15, 'text-anchor': anc, class: r[0] }, g2); tt.textContent = r[1]; });
      }
    }
    (D.yizhan || []).forEach(([h, ms]) => {
      const [x1, y1] = P(h);
      ms.forEach(m => { if(!(m in D.pos)) return; const [x2, y2] = P(m); const k = [h, m].sort().join('|'); const cc = D.dc[k]; const dstr = cc ? `M${x1},${y1}Q${cc[0] * UX},${cc[1] * UY} ${x2},${y2}` : `M${x1},${y1}L${x2},${y2}`; TPATH[k] = TPATH[k] || { a: h, d: dstr }; const yp = el('path', { class: 'yz', d: dstr }, $('wmTl')); yp.dataset.a = h; yp.dataset.b = m; yp.style.stroke = (D.yzColor || {})[h] || '#d6336c'; });
      const t = el('text', { class: 'tr yzt', x: x1, y: y1 + (D.label[h] === 's' ? -24 : 44), 'text-anchor': 'middle' }, $('wmTrs')); t.textContent = '驛站伙計互聯'; t.style.fill = (D.yzColor || {})[h] || '#b0204f'; t.style.fontWeight = '700';
    });

    // ---- route graph
    const GR = {};
    const addE = (a, b, e) => { (GR[a] = GR[a] || []).push(Object.assign({ to: b }, e)); };
    D.lines.forEach(L => {
      let last = null, wp = [];
      L.stops.forEach(s => {
        if(s[0] === '@'){ wp.push(s); return; }
        if(last){ const pts = [last, ...wp, s]; addE(last, s, { kind: 'walk', w: 1, pts }); addE(s, last, { kind: 'walk', w: 1, pts: pts.slice().reverse() }); }
        last = s; wp = [];
      });
    });
    (D.spEdges || []).forEach(([a, b, lab, wp]) => { const pts = [a, ...(wp || []), b]; addE(a, b, { kind: 'sp', w: 1.2, lab, pts }); addE(b, a, { kind: 'sp', w: 1.2, lab, pts: pts.slice().reverse() }); });
    const teleEdges = [];
    for(const a in D.tele) D.tele[a].forEach(t => t.d.forEach(b => { if(b in D.pos && b !== a) teleEdges.push([a, b, { kind: 'tele', w: 0.9, npc: t.npc, x: t.x, y: t.y }]); }));
    (D.yizhan || []).forEach(([h, ms]) => ms.forEach(m => { if(!(m in D.pos)) return; const npc = ((D.tele[h] || []).find(t => isHelper(t.npc)) || {}).npc || '驛站伙計'; const npc2 = ((D.tele[m] || []).find(t => isHelper(t.npc)) || {}).npc || '驛站伙計'; teleEdges.push([h, m, { kind: 'tele', w: 0.9, npc }]); teleEdges.push([m, h, { kind: 'tele', w: 0.9, npc: npc2 }]); }));
    const twoWay = new Set(D.twoWay || []);
    function route(from, to, tele){
      const adj = {};
      for(const a in GR) adj[a] = GR[a].slice();
      if(tele){
        teleEdges.forEach(([a, b, e]) => (adj[a] = adj[a] || []).push(Object.assign({ to: b }, e)));
        twoWay.forEach(k => { const [a, b] = k.split('|'); [[a, b], [b, a]].forEach(([p, q]) => { if(!(adj[p] || []).some(e => e.to === q)) (adj[p] = adj[p] || []).push({ to: q, kind: 'walk', w: 1, pts: [p, q], exit: true }); }); });
      }
      const dist = { [from]: 0 }, prev = {}, seen = new Set();
      const q = [[0, from]];
      while(q.length){
        q.sort((x, y) => x[0] - y[0]);
        const [d, u] = q.shift();
        if(seen.has(u)) continue; seen.add(u);
        if(u === to) break;
        (adj[u] || []).forEach(e => { const nd = d + e.w; if(dist[e.to] === undefined || nd < dist[e.to]){ dist[e.to] = nd; prev[e.to] = [u, e]; q.push([nd, e.to]); } });
      }
      if(dist[to] === undefined) return null;
      const steps = []; let c = to;
      while(c !== from){ const [p, e] = prev[c]; steps.unshift([p, c, e]); c = p; }
      return steps;
    }

    // ---- panel
    const stageOf = n => D.names[(D.ids[n] || [])[0]] || n;
    const ptLink = (stage, x, y, label) => `<a href="#" class="co wmLoc" data-st="${esc(stage)}" data-q="${esc(label || '')}" data-x="${x}" data-y="${y}" title="在地圖上看這個位置">(${x},${y})</a>`;
    const npcLink = (n, t) => `<a href="#" class="wmLoc wmNpc" data-st="${esc(stageOf(n))}" data-q="${esc(t.npc)}" title="在地圖上看 NPC 位置"><b>${esc(t.npc)}</b>${t.x ? ` <span class="co">(${t.x},${t.y})</span>` : ''}</a>`;
    function stepText(a, b){
      const v = (D.via || {})[a + '>' + b];
      if(v) return v.replace(/<span class="co">\((\d+),(\d+)\)<\/span>/g, (m, x, y) => ptLink(stageOf(a), x, y, '往' + b));
      const d = (D.detail[a + '>' + b] || [])[0];
      return d ? `走 ${ptLink(D.names[d[0]] || stageOf(a), d[3], d[4], '往' + b)} 出口${d[5] ? ' <span class="mu">（有條件）</span>' : ''}` : '<span class="mu">沒有直接出口資料（可能靠 NPC 傳送）</span>';
    }
    function tags(n){ return (onLine[n] || []).map(l => `<span class="tag" style="background:${lineColor[l] || '#888'}">${esc(l)}</span>`).join(''); }
    function mapLinks(n){ return (D.ids[n] || []).map(i => `<a href="#/map/${i}">${esc(D.names[i] || i)}</a>`).join('、'); }
    function clearHot(){ document.querySelectorAll('#wmBox .tp.hot').forEach(x => x.classList.remove('hot')); document.querySelectorAll('#wmBox .st.sel').forEach(x => x.classList.remove('sel')); }
    function show(n){
      clearHot();
      const id = (D.ids[n] || [])[0];
      const panel = $('wmPanel');
      panel.innerHTML = `<button class="x" id="wmPx" aria-label="關閉">×</button><h2>${esc(n)}</h2><div>${tags(n)}</div>
${id ? `<a class="thumb" href="#/map/${id}" title="開啟地圖查詢"><img src="${thumb(id)}" alt="${esc(n)} 地圖縮圖" loading="lazy" onerror="this.parentNode.style.display='none'"></a>` : ''}
<div class="btns"><button type="button" data-set="from">設為起點</button><button type="button" data-set="to">設為終點</button>${id ? `<a href="#/map/${id}">開啟地圖查詢 ›</a>` : ''}</div>
${(D.nb[n] || []).length ? `<ol>${D.nb[n].map(m => `<li>往 <b>${esc((D.rename || {})[m] || m)}</b>：${stepText(n, m)}</li>`).join('')}</ol>` : ''}
${(D.tele[n] || []).length ? `<p style="margin:10px 0 4px;color:#b0204f;font-weight:700">傳送 NPC</p><ul>${D.tele[n].map(t => `<li>${npcLink(n, t)}：${t.d.map(esc).join('、')}</li>`).join('')}</ul>` : ''}
${(D.ids[n] || []).length > 1 ? `<p class="mu">包含地圖：${mapLinks(n)}</p>` : ''}`;
      panel.style.display = 'block';
      ST[n]?.classList.add('sel');
      (TPL[n] || []).forEach(x => x.classList.add('hot'));
      $('wmPx').onclick = () => { panel.style.display = 'none'; clearHot(); };
      panel.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { setPick(b.dataset.set === 'from' ? 'wmFrom' : 'wmTo', n); if($('wmFrom').value && $('wmTo').value) go(); });
    }
    function clearRoute(){ $('wmRt').innerHTML = ''; $('wmRn').innerHTML = ''; $('wmVp').classList.remove('dim'); document.querySelectorAll('#wmBox .on').forEach(x => x.classList.remove('on')); }
    function go(){
      const from = $('wmFrom').value, to = $('wmTo').value;
      const panel = $('wmSide');
      $('wmPanel').style.display = 'none';
      if(!(from in D.pos) || !(to in D.pos) || from[0] === '@' || to[0] === '@'){ reveal('查路線'); panel.innerHTML = `<h3>查路線</h3><p>請先選版本，再選起點與終點地圖。</p>`; return; }
      reveal(`${from} → ${to}`); setVer(null);
      state.from = from; state.to = to; state.useTele = $('wmTele').checked; state.ver = '';
      clearRoute(); clearHot();
      if(from === to){ show(from); return; }
      const steps = route(from, to, state.useTele);
      if(!steps){ panel.innerHTML = `<h3>${esc(from)} → ${esc(to)}</h3><p>找不到路線。${state.useTele ? '' : '可以勾選「可搭傳送」再試一次。'}</p>`; return; }
      $('wmVp').classList.add('dim');
      const onSet = new Set([from]);
      steps.forEach(([a, b, e]) => {
        onSet.add(b);
        let dstr;
        if(e.kind === 'tele'){ const k = [a, b].sort().join('|'); dstr = TPATH[k]?.d || `M${P(a).join(',')}L${P(b).join(',')}`; if(TPATH[k] && TPATH[k].a !== a){ const m = dstr.match(/^M([^Q]+)Q(\S+) (\S+)$/); if(m) dstr = `M${m[3]}Q${m[2]} ${m[1]}`; } }
        else dstr = 'M' + e.pts.map(s => P(s).join(',')).join('L');
        el('path', { class: 'rt', d: dstr }, $('wmRt'));
        if(e.kind !== 'walk') el('path', { class: 'rtT', d: dstr }, $('wmRt'));
      });
      onSet.forEach(n => ST[n]?.classList.add('on'));
      [from, ...steps.map(s => s[1])].forEach((n, i) => { const [x, y] = P(n); const g = el('g', { class: 'rtN', transform: `translate(${x - 22},${y + 18})` }, $('wmRn')); el('circle', { r: 10 }, g); const t = el('text', { y: 4.5, 'text-anchor': 'middle' }, g); t.textContent = i; });
      const nTele = steps.filter(s => s[2].kind === 'tele').length;
      panel.innerHTML = `<h3>${esc(from)} → ${esc(to)}</h3><div class="mu">推薦路線：經過 ${steps.length} 段${nTele ? `，其中傳送 ${nTele} 次` : ''}</div>
<ol>${steps.map(([a, b, e]) => `<li><b>${esc(a)}</b> → <b>${esc(b)}</b>：${e.kind === 'tele' ? `找 ${npcLink(a, e)} 傳送` : e.kind === 'sp' ? `特殊方式（${esc(e.lab)}）：${stepText(a, b)}` : stepText(a, b)}</li>`).join('')}</ol>
<p class="mu">推薦路線以最快為主：能傳送就傳送，不計傳送費用。部分傳送需要條件，請以遊戲內為準。</p>`;
      fitTo([...onSet]);
    }
    $('wmGo').onclick = go;
    reader.querySelector('.wmPage').addEventListener('click', async ev => {
      const a = ev.target.closest && ev.target.closest('.wmLoc'); if(!a) return;
      ev.preventDefault(); ev.stopPropagation();
      if(typeof window.ensureMapPageLoaded === 'function') await window.ensureMapPageLoaded();
      const pt = a.classList.contains('wmNpc') ? undefined : { x: a.dataset.x, y: a.dataset.y };
      await window.openMapSearchLocation?.(a.dataset.st, a.dataset.q, undefined, pt);
    });
    $('wmSwap').onclick = () => { const a = $('wmFrom').value, b = $('wmTo').value; setPick('wmFrom', b); setPick('wmTo', a); if(a && b) go(); };
    $('wmClear').onclick = () => { setPick('wmFrom', ''); setPick('wmTo', ''); clearRoute(); clearHot(); $('wmPanel').style.display = 'none'; setVer(null); $('wmStage').classList.add('wmHide'); state.from = state.to = ''; };

    // ---- 顯示地圖區
    function reveal(title){
      const st = $('wmStage'); const was = st.classList.contains('wmHide');
      st.classList.remove('wmHide', 'noSide'); $('wmTitle').textContent = title || '';
      if(was) st.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    $('wmAll').onclick = () => { clearRoute(); clearHot(); setVer(null); $('wmPanel').style.display = 'none'; reveal('神州全地圖'); $('wmStage').classList.add('noSide'); fit(); };

    // ---- 依版本看
    const VERIMG = { '中原地圖': 0, '修羅境': '0_xl', '蒼狼劫': '0_cl', '桃花仙境': 1, '東海龍宮': 2, '地火神兵': 3, '西域傳奇': 4, '決戰東瀛': 5, '梵天劫': 6, '無間煉獄': 7, '五派頂峰': 8, '波斯聖域': 9, '十字聖戰': 10, '問頂仙途': 11, '俠者無敵': 12, '勝者為王': 13, '唯我頂天': 14, '天罪': 15, '武俠神域': 16, '赤膽征長疆': 17, '神州20 II': 21, '六宇浮上': 22, '龍川事變': 23, '深淵': 24 };
    function setVer(v){
      document.querySelectorAll('#wmVers button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
      const vp = $('wmVp');
      vp.classList.toggle('ver', !!v);
      document.querySelectorAll('#wmBox .ver-on').forEach(x => x.classList.remove('on', 'ver-on'));
      $('wmVj').innerHTML = '';
      if(!v) return null;
      const inV = new Set(); D.lines.forEach(L => { if(L.name === v) L.stops.forEach(s => { if(s[0] !== '@') inV.add(s); }); });
      const mark = x => x.classList.add('on', 'ver-on');
      document.querySelectorAll('#wmBox .ln').forEach(x => { if(x.dataset.v === v) mark(x); });
      inV.forEach(n => ST[n] && mark(ST[n]));
      document.querySelectorAll('#wmBox .tr').forEach(x => { if((x.dataset.st && inV.has(x.dataset.st)) || (x.dataset.a && inV.has(x.dataset.a) && inV.has(x.dataset.b))) mark(x); });
      document.querySelectorAll('#wmBox .tp,#wmBox .yz,#wmBox .sp').forEach(x => { if(inV.has(x.dataset.a) && inV.has(x.dataset.b)) mark(x); });
      // 別的版本的站：標出版本，點了跳過去
      inV.forEach(n => {
        const hv = homeVer[n]; if(!hv || hv === v) return;
        const [x, y] = P(n); const below = (D.label[n] || 'n') === 's' ? -46 : 40;
        const g = el('g', { class: 'vj', transform: `translate(${x},${y + below})` }, $('wmVj'));
        const t = el('text', { 'text-anchor': 'middle', y: 6 }, g); t.textContent = `${hv} ›`;
        const b = t.getBBox(); const r = el('rect', { x: b.x - 10, y: b.y - 5, width: b.width + 20, height: b.height + 10, rx: 12 }); g.insertBefore(r, t);
        r.style.fill = lineColor[hv] || '#666';
        g.addEventListener('click', e => { e.stopPropagation(); showVer(hv); });
      });
      return inV;
    }
    function showVer(v){
      state.ver = v; state.from = state.to = '';
      clearRoute(); clearHot(); $('wmPanel').style.display = 'none';
      reveal(v);
      const inV = setVer(v);
      const own = new Set([...inV].filter(n => homeVer[n] === v));
      // 從其他版本走進來
      const walkIn = [], seen = new Set();
      D.lines.forEach(L => { let last = null; L.stops.forEach(s => { if(s[0] === '@') return; if(last){ [[last, s], [s, last]].forEach(([a, b]) => { if(!own.has(a) && own.has(b) && !seen.has(a + '>' + b)){ seen.add(a + '>' + b); walkIn.push([a, b]); } }); } last = s; }); });
      (D.spEdges || []).forEach(([a, b, lab]) => { [[a, b], [b, a]].forEach(([x, y]) => { if(!own.has(x) && own.has(y)) walkIn.push([x, y, lab]); }); });
      // 傳送進來
      const teleIn = [];
      for(const a in D.tele) if(!own.has(a)) D.tele[a].forEach(t => t.d.forEach(b => { if(own.has(b)) teleIn.push([a, b, t]); }));
      (D.yizhan || []).forEach(([h, ms]) => ms.forEach(m => { if(!own.has(h) && own.has(m)) teleIn.push([h, m, (D.tele[h] || []).find(t => isHelper(t.npc)) || { npc: '驛站伙計' }]); if(own.has(h) && !own.has(m)) teleIn.push([m, h, (D.tele[m] || []).find(t => isHelper(t.npc)) || { npc: '驛站伙計' }]); }));
      // 版本內傳送
      const teleInside = [];
      own.forEach(a => (D.tele[a] || []).forEach(t => { const ds = t.d.filter(b => own.has(b)); if(ds.length) teleInside.push([a, ds, t]); }));
      const verOf = n => homeVer[n] ? `（${homeVer[n]}）` : '';
      const img = VERIMG[v];
      $('wmSide').innerHTML = `${img !== undefined ? `<h3>遊戲內 ${esc(v)} 地圖</h3><a href="assets/worldmap/w${img}.webp" target="_blank" rel="noopener"><img src="assets/worldmap/w${img}.webp" alt="${esc(v)} 遊戲世界地圖" loading="lazy"></a>` : ''}
<h3>怎麼到 ${esc(v)}</h3>
${walkIn.length ? `<p class="mu">走過去</p><ul>${walkIn.map(([a, b, lab]) => `<li><b>${esc(a)}</b>${esc(verOf(a))} → <b>${esc(b)}</b>：${lab ? `特殊方式（${esc(lab)}）：` : ''}${stepText(a, b)}</li>`).join('')}</ul>` : ''}
${teleIn.length ? `<p class="mu">傳送過去</p><ul>${teleIn.map(([a, b, t]) => `<li><b>${esc(a)}</b>${esc(verOf(a))} 找 ${npcLink(a, t)} → <b>${esc(b)}</b></li>`).join('')}</ul>` : ''}
${!walkIn.length && !teleIn.length ? '<p class="mu">沒有找到從其他版本進來的路。</p>' : ''}
${teleInside.length ? `<h3>版本內傳送</h3><ul>${teleInside.map(([a, ds, t]) => `<li><b>${esc(a)}</b> 找 ${npcLink(a, t)} → ${ds.map(esc).join('、')}</li>`).join('')}</ul>` : ''}
<p class="mu">點地圖上的車站可看該地圖縮圖、出口座標與傳送 NPC。</p>`;
      fitTo([...inV]);
    }
    document.querySelectorAll('#wmVers button').forEach(b => b.onclick = () => showVer(b.dataset.v));
    $('wmTele').onchange = () => { if($('wmFrom').value && $('wmTo').value) go(); };
    $('wmShowTp').onchange = () => $('wmVp').classList.toggle('notb', !$('wmShowTp').checked);

    // ---- legend: highlight one version
    let curL = null;
    document.querySelectorAll('#wmLegend span[data-l]').forEach(s => s.onclick = () => {
      const l = s.dataset.l; clearRoute();
      document.querySelectorAll('#wmLegend span.on').forEach(x => x.classList.remove('on'));
      if(curL === l){ curL = null; return; }
      curL = l; s.classList.add('on'); $('wmVp').classList.add('dim');
      document.querySelectorAll('#wmBox [data-l]').forEach(x => { if(x.dataset.l.split(' ').includes(l)) x.classList.add('on'); });
    });

    // ---- pan / zoom
    const box = $('wmBox'), svg = $('wmSvg'), vp = $('wmVp');
    let vb = { x: 0, y: 0, s: 1 };
    const xs = names.map(n => P(n)[0]), ys = names.map(n => P(n)[1]);
    const BB = { x0: Math.min(...xs) - 200, x1: Math.max(...xs) + 260, y0: Math.min(...ys) - 90, y1: Math.max(...ys) + 110 };
    { const w = BB.x1 - BB.x0, h = BB.y1 - BB.y0, pad = 600; el('image', { class: 'bgmap', href: 'assets/worldmap/bg-shenzhou.webp', x: BB.x0 - pad, y: BB.y0 - pad, width: w + pad * 2, height: h + pad * 2, preserveAspectRatio: 'xMidYMid slice' }, $('wmBg')); }
    let curBB = null;
    const clampVb = () => { if(!curBB) return; const w = box.clientWidth, h = box.clientHeight, m = Math.min(120, w / 3); vb.x = Math.min(w - m - curBB.x0 * vb.s, Math.max(m - curBB.x1 * vb.s, vb.x)); vb.y = Math.min(h - m - curBB.y0 * vb.s, Math.max(m - curBB.y1 * vb.s, vb.y)); };
    const ap = () => { clampVb(); vp.setAttribute('transform', `translate(${vb.x},${vb.y}) scale(${vb.s})`); };
    function size(){}
    function fitBox(x0, x1, y0, y1, maxS){ curBB = { x0, x1, y0, y1 }; const w = box.clientWidth, h = box.clientHeight, s = Math.min(w / (x1 - x0), h / (y1 - y0), maxS); vb = { s, x: (w - (x1 - x0) * s) / 2 - x0 * s, y: (h - (y1 - y0) * s) / 2 - y0 * s }; ap(); }
    function fit(){ fitBox(BB.x0, BB.x1, BB.y0, BB.y1, 1.4); }
    function fitTo(ns){ const px = ns.map(n => P(n)); fitBox(Math.min(...px.map(p => p[0])) - 220, Math.max(...px.map(p => p[0])) + 220, Math.min(...px.map(p => p[1])) - 160, Math.max(...px.map(p => p[1])) + 160, 1.2); if(box.clientWidth < 700 && vb.s < .45){ const cx = (Math.min(...px.map(p => p[0])) + Math.max(...px.map(p => p[0]))) / 2, cy = (Math.min(...px.map(p => p[1])) + Math.max(...px.map(p => p[1]))) / 2; vb.s = .45; vb.x = box.clientWidth / 2 - cx * vb.s; vb.y = box.clientHeight / 2 - cy * vb.s; ap(); } }
    function zoomAt(f, cx, cy){ const ns = Math.min(4, Math.max(.12, vb.s * f)); f = ns / vb.s; vb.x = cx - (cx - vb.x) * f; vb.y = cy - (cy - vb.y) * f; vb.s = ns; ap(); }
    size(); fit();
    if(window.ResizeObserver){ const ro = new ResizeObserver(() => { if(!document.body.contains(box)){ ro.disconnect(); return; } size(); }); ro.observe(box); }
    box.addEventListener('wheel', e => { e.preventDefault(); const r = box.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const pts = new Map(); let last = null, pinch = null;
    box.addEventListener('pointerdown', e => { if(e.target.closest('.st,.wmPanel,.wmZoom')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId); if(pts.size === 1) last = [e.clientX, e.clientY]; });
    box.addEventListener('pointermove', e => { if(!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if(pts.size === 2){ const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = box.getBoundingClientRect(); if(pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch = d; return; } if(last){ vb.x += e.clientX - last[0]; vb.y += e.clientY - last[1]; last = [e.clientX, e.clientY]; ap(); } });
    const up = e => { pts.delete(e.pointerId); pinch = null; last = pts.size === 1 ? [...pts.values()][0] : null; };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    const C = () => [box.clientWidth / 2, box.clientHeight / 2];
    $('wmZi').onclick = () => zoomAt(1.25, ...C()); $('wmZo').onclick = () => zoomAt(.8, ...C()); $('wmZf').onclick = fit;

    if(state.from && state.to){ setPick('wmFrom', state.from); setPick('wmTo', state.to); go(); }
    else if(state.ver) showVer(state.ver);
  }

  window.renderWorldMapPage = async function(){
    // V1123：任務頁「怎麼去」帶入起點終點，開頁就查好路線
    const pend = window.SZO_WM_PENDING; window.SZO_WM_PENDING = null;
    if(pend && pend.to){ state.from = pend.from || '京城'; state.to = pend.to; state.ver = ''; }
    css();
    const reader = document.getElementById('reader');
    try{
      const D = await load();
      render(D);
      // 從任務頁「怎麼去」來的：手機上路線結果在表單下方，直接捲過去
      if(pend && pend.to && innerWidth <= 820) setTimeout(() => { const st = document.getElementById('wmStage'); if(st && !st.classList.contains('wmHide')) window.scrollTo({ top: st.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }); }, 250);
    }catch(e){
      console.error(e);
      if(reader) reader.innerHTML = '<section class="card"><h1>全地圖導覽</h1><div class="empty">資料載入失敗，請重新整理一次。</div></section>';
    }
  };
})();
