// V281: appearance panel keeps only player-facing color controls.
// V677: theme cards with swatches, live mini preview, quick accent dots, 墨金/朱砂 themes.
(function(){
  const KEY = 'szo_ui_settings_v2';
  const DEFAULTS = {
    theme: 'paper',   // V999：預設改成淺色（宣紙）；深色為墨韻
    layout: 'normal',
    density: 'comfortable',
    cardStyle: 'soft',
    motion: 'normal',
    accent: '#2dd4bf',
    background: '#07111f'
  };
  const THEMES = {
    mo: { accent: '#d9b36a', accent2: '#8cc7a8', bg1: '#13110f', bg2: '#0e0d0b', panel: '#1b1916', panel2: '#151311', line: '#3b342b', text: '#efe7d8', muted: '#ab9f8c' },
    paper: { accent: '#a8322a', accent2: '#2f6f5e', bg1: '#f3ede0', bg2: '#e8dfcc', panel: '#fbf8f1', panel2: '#f5efe2', line: '#d3c5a8', text: '#2a2118', muted: '#6e6151' },
    ochre: { accent: '#e3a35c', accent2: '#d8c08c', bg1: '#1a140f', bg2: '#110d09', panel: '#231b14', panel2: '#1b150f', line: '#4a3726', text: '#f3e6d3', muted: '#b39c82' },
    amber: { accent: '#f2b443', accent2: '#9cc3a0', bg1: '#17120a', bg2: '#0f0b06', panel: '#211a10', panel2: '#1a140c', line: '#4d3c1f', text: '#f4ead6', muted: '#b5a283' },
    tea: { accent: '#c9a86a', accent2: '#a7c08a', bg1: '#12130e', bg2: '#0c0d09', panel: '#1b1c15', panel2: '#15160f', line: '#3b3d2b', text: '#ece8d8', muted: '#a8a48c' },
    rouge: { accent: '#ec8f8f', accent2: '#e6c27a', bg1: '#1a1013', bg2: '#12090c', panel: '#24161a', panel2: '#1c1014', line: '#4b2e35', text: '#f5e6e3', muted: '#b9989a' },
    jade: { accent: '#2dd4bf', accent2: '#60a5fa', bg1: '#07111f', bg2: '#101827', panel: '#101a2d', panel2: '#0b1527', line: '#263a58' },
    azure: { accent: '#38bdf8', accent2: '#818cf8', bg1: '#071321', bg2: '#111827', panel: '#0d1b30', panel2: '#08172b', line: '#28415f' },
    violet: { accent: '#a78bfa', accent2: '#22d3ee', bg1: '#0c1020', bg2: '#171326', panel: '#15162b', panel2: '#101328', line: '#3e315f' },
    ember: { accent: '#f59e0b', accent2: '#fcd34d', bg1: '#1a120c', bg2: '#120b07', panel: '#24180f', panel2: '#1c130c', line: '#533a22', text: '#f6e9d8', muted: '#bba184' },
    ink: { accent: '#d6b36a', accent2: '#a8a29e', bg1: '#0e0f11', bg2: '#17171a', panel: '#18181b', panel2: '#121214', line: '#3a352c', text: '#ece6da', muted: '#a8a093' },
    cinnabar: { accent: '#f05d5e', accent2: '#f6b26b', bg1: '#140b0d', bg2: '#1d1114', panel: '#1f1316', panel2: '#170e11', line: '#4a2a2f', text: '#f6e4e0', muted: '#bc9a96' },
    custom: null
  };

  function safeParse(raw){
    try{return raw ? JSON.parse(raw) : null;}catch(e){return null;}
  }

  function loadSettings(){
    const saved = safeParse(localStorage.getItem(KEY)) || safeParse(localStorage.getItem('szo_ui_settings_v1')) || {};
    return Object.assign({}, DEFAULTS, saved);
  }

  function saveSettings(next){
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  function setVar(name, value){
    document.documentElement.style.setProperty(name, value);
  }

  function colorMixHex(a, b, ratio){
    const parse = c => {
      const h = String(c||'').replace('#','');
      return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0);
    };
    const x=parse(a), y=parse(b), r=Math.max(0,Math.min(1,ratio));
    const out=x.map((v,i)=>Math.round(v*r+y[i]*(1-r)).toString(16).padStart(2,'0'));
    return '#'+out.join('');
  }

  function readablePanelColor(bg, strength){
    const h=String(bg||'').replace('#','');
    const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0);
    const luminance=(0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;
    return luminance>0.42 ? colorMixHex(bg,'#07111f',strength) : colorMixHex(bg,'#ffffff',0.88);
  }

  // V992：自訂背景色當「色調」用：網站是深色底淺色字，亮的背景會讓字看不清楚，
  // 所以保留色相、自動調暗到深色（亮度最多約 7%）；面板、框線從這個深色往上提亮
  function lum(c){ const h=String(c||'').replace('#',''); const v=[0,2,4].map(i=>(parseInt(h.slice(i,i+2),16)||0)/255).map(x=>x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)); return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]; }
  function darkTint(c){ let out=c||'#13110f'; for(let i=0;i<40&&lum(out)>0.012;i++) out=colorMixHex(out,'#000000',0.9); return out; }
  function applySettings(settings){
    const theme = THEMES[settings.theme] || THEMES.paper;
    const accent = settings.theme === 'custom' ? (settings.accent || DEFAULTS.accent) : theme.accent;
    const custom = settings.theme === 'custom';
    const accent2 = custom ? colorMixHex(accent, '#ffffff', 0.55) : theme.accent2;
    const bg1 = custom ? darkTint(settings.background || DEFAULTS.background) : theme.bg1;
    const bg2 = custom ? colorMixHex(bg1, '#000000', 0.7) : theme.bg2;
    const panel = custom ? colorMixHex(bg1, '#ffffff', 0.93) : theme.panel;
    const panel2 = custom ? colorMixHex(bg1, '#ffffff', 0.96) : theme.panel2;
    const line = custom ? colorMixHex(colorMixHex(bg1, '#ffffff', 0.8), accent, 0.85) : theme.line;
    document.body.dataset.theme = settings.theme || DEFAULTS.theme;
    document.documentElement.dataset.szoTheme = settings.theme || DEFAULTS.theme;
    // 冷色（碧海青、星藍、玄紫、自訂）用原本的藍色版面；其他都是暖色，套暖色共用樣式
    // 自訂也套「跟著主題變色」的版面（V992），不然頂端列等地方會留著藍色
    // 宣紙是淺色：warm 的變數樣式照用，再加 light 的淺色修正
    document.documentElement.dataset.szoTone = ['jade','azure','violet'].includes(settings.theme) ? 'cool' : settings.theme === 'paper' ? 'warm light' : 'warm';
    document.body.dataset.layout = DEFAULTS.layout;
    document.body.dataset.density = DEFAULTS.density;
    document.body.dataset.cardStyle = DEFAULTS.cardStyle;
    document.body.dataset.motion = DEFAULTS.motion;
    setVar('--accent', accent);
    setVar('--accent2', accent2);
    setVar('--bg', bg1);
    setVar('--bg2', bg2);
    setVar('--panel', panel);
    setVar('--panel2', panel2);
    setVar('--line', line);
    // 手機網址列／狀態列跟著主題背景色
    const tc = document.querySelector('meta[name="theme-color"]'); if(tc) tc.setAttribute('content', settings.theme === 'paper' ? '#1c1712' : bg1);
    // 主題可以自帶文字色（墨韻是暖白），其他主題用原本的藍白
    setVar('--text', custom ? '#f1ece4' : (theme.text || '#eaf2ff'));
    setVar('--muted', custom ? '#aca59b' : (theme.muted || '#9fb4d4'));
  }

  const THEME_INFO = [
    ['ochre','赭石','赭褐土色配橙金'],
    ['amber','琥珀','深木色配琥珀金'],
    ['tea','茶韻','茶褐配抹茶綠'],
    ['rouge','胭脂','深紅褐配胭脂粉'],
    ['ember','金焰','暖金烈焰'],
    ['ink','墨金','水墨黑底配金字'],
    ['cinnabar','朱砂','印泥紅與暖橘'],
    ['jade','碧海青','清透青綠（舊版預設）'],
    ['azure','星藍','冷靜夜空藍'],
    ['violet','玄紫','神秘紫青']
  ];
  const BASE_THEMES = [
    ['paper','淺色','米白宣紙・墨字朱紅（預設）'],
    ['mo','深色','暖炭黑・金與青瓷']
  ];
  const QUICK_ACCENTS = ['#2dd4bf','#38bdf8','#a78bfa','#f59e0b','#d6b36a','#f05d5e','#4ade80','#f472b6'];

  function themeCard(id, name, desc){
    const t = THEMES[id];
    return `<button type="button" class="uiThemeCard" data-ui-setting="theme" data-ui-value="${id}" style="--sw-bg:${t.bg1};--sw-panel:${t.panel};--sw-a:${t.accent};--sw-b:${t.accent2};--sw-line:${t.line}">
      <span class="uiSwatch" aria-hidden="true"><i></i><i></i><i></i></span>
      <span class="uiThemeText"><b>${name}</b><small>${desc}</small></span>
    </button>`;
  }

  function renderPanel(){
    if(document.getElementById('uiSettingsPanel')) return;
    const panel = document.createElement('div');
    panel.className = 'uiSettingsPanel';
    panel.id = 'uiSettingsPanel';
    panel.hidden = true;
    panel.innerHTML = `<div class="uiSettingsCard" role="dialog" aria-modal="true" aria-labelledby="uiSettingsTitle">
      <div class="uiSettingsHead">
        <div><h2 id="uiSettingsTitle">網頁外觀</h2><p>只改這台裝置的顏色，不影響資料與計算。</p></div>
        <button type="button" class="uiCloseBtn" id="closeUiSettingsBtn" aria-label="關閉">✕</button>
      </div>
      <div class="uiSettingsBody">
        <div class="uiSettingsPreview" aria-hidden="true">
          <div class="uiMiniTop"><span class="uiMiniLogo">神州</span><span class="uiMiniSearch"></span><span class="uiMiniBtn"></span></div>
          <div class="uiMiniMain">
            <div class="uiMiniNav"><i class="on"></i><i></i><i></i><i></i></div>
            <div class="uiMiniCard"><b>預覽</b><span class="uiMiniTag">掉落</span><span class="uiMiniLine"></span><span class="uiMiniLine short"></span><span class="uiMiniAction">搜尋</span></div>
          </div>
        </div>
        <div class="uiSettingsControls">
          <h3>主題</h3>
          <div class="uiThemeGrid uiBaseThemes">${BASE_THEMES.map(([id,n,d])=>themeCard(id,n,d)).join('')}</div>
          <h3>更多配色（深色）</h3>
          <div class="uiThemeGrid">${THEME_INFO.map(([id,n,d])=>themeCard(id,n,d)).join('')}</div>
          <h3>自訂顏色</h3>
          <div class="uiQuickAccents" role="group" aria-label="快速主題色">${QUICK_ACCENTS.map(c=>`<button type="button" class="uiDot" data-ui-accent="${c}" style="--dot:${c}" aria-label="主題色 ${c}"></button>`).join('')}</div>
          <div class="uiColorGrid">
            <label class="uiColorPicker"><span>主題色</span><input id="uiAccentColor" type="color" value="#2dd4bf"></label>
            <label class="uiColorPicker"><span>背景色<small>會自動調暗，文字才看得清楚</small></span><input id="uiBgColor" type="color" value="#13110f"></label>
          </div>
        </div>
      </div>
      <div class="uiSettingsFooter">
        <button type="button" class="ghost" id="resetUiSettingsBtn">恢復預設</button>
        <button type="button" class="uiDoneBtn" id="doneUiSettingsBtn">完成</button>
      </div>
    </div>`;
    document.body.appendChild(panel);
  }

  function syncPanel(settings){
    document.querySelectorAll('[data-ui-setting]').forEach(btn=>{
      btn.classList.toggle('active', settings[btn.dataset.uiSetting] === btn.dataset.uiValue);
    });
    const color = document.getElementById('uiAccentColor');
    if(color) color.value = settings.accent || DEFAULTS.accent;
    const bg = document.getElementById('uiBgColor');
    if(bg) bg.value = settings.background || DEFAULTS.background;
    const accent = settings.theme === 'custom' ? (settings.accent || DEFAULTS.accent) : (THEMES[settings.theme] || THEMES.paper).accent;
    document.querySelectorAll('[data-ui-accent]').forEach(btn=>btn.classList.toggle('active', settings.theme === 'custom' && btn.dataset.uiAccent.toLowerCase() === String(accent).toLowerCase()));
    const custom = document.querySelector('.uiColorGrid');
    if(custom) custom.classList.toggle('active', settings.theme === 'custom');
  }

  function setSettings(next){
    window.SZO_UI_SETTINGS = Object.assign({}, DEFAULTS, next);
    saveSettings(window.SZO_UI_SETTINGS);
    applySettings(window.SZO_UI_SETTINGS);
    syncPanel(window.SZO_UI_SETTINGS);
  }

  function openPanel(){
    renderPanel();
    syncPanel(window.SZO_UI_SETTINGS);
    const panel = document.getElementById('uiSettingsPanel');
    if(panel){panel.hidden = false;const active = panel.querySelector('.uiThemeCard.active') || panel.querySelector('.uiCloseBtn');if(active) active.focus({preventScroll:true});}
  }

  function closePanel(){
    const panel = document.getElementById('uiSettingsPanel');
    if(panel) panel.hidden = true;
  }

  window.SZO_UI_SETTINGS = loadSettings();
  applySettings(window.SZO_UI_SETTINGS);

  fetch('data/site_design.json', { cache: 'no-store' })
    .then(res=>res.ok ? res.json() : null)
    .then(design=>{
      if(!design || safeParse(localStorage.getItem(KEY))) return;
      window.SZO_UI_SETTINGS = Object.assign({}, window.SZO_UI_SETTINGS, design);
      applySettings(window.SZO_UI_SETTINGS);
      syncPanel(window.SZO_UI_SETTINGS);
    })
    .catch(()=>{});

  document.addEventListener('click', function(ev){
    if(ev.target.closest('#openUiSettingsBtn')){ev.preventDefault();openPanel();return;}
    if(ev.target.closest('#closeUiSettingsBtn,#doneUiSettingsBtn')){ev.preventDefault();closePanel();return;}
    const dot = ev.target.closest('[data-ui-accent]');
    if(dot){ev.preventDefault();setSettings(Object.assign({}, window.SZO_UI_SETTINGS, { theme: 'custom', accent: dot.dataset.uiAccent }));return;}
    if(ev.target.closest('#resetUiSettingsBtn')){ev.preventDefault();setSettings(DEFAULTS);return;}
    if(ev.target.id === 'uiSettingsPanel'){closePanel();return;}
    const choice = ev.target.closest('[data-ui-setting]');
    if(!choice) return;
    const next = Object.assign({}, window.SZO_UI_SETTINGS);
    next[choice.dataset.uiSetting] = choice.dataset.uiValue;
    setSettings(next);
  });

  document.addEventListener('keydown', function(ev){
    const panel = document.getElementById('uiSettingsPanel');
    if(ev.key === 'Escape' && panel && !panel.hidden) closePanel();
  });

  document.addEventListener('input', function(ev){
    if(ev.target.id !== 'uiAccentColor' && ev.target.id !== 'uiBgColor') return;
    const patch = ev.target.id === 'uiAccentColor' ? { accent: ev.target.value } : { background: ev.target.value };
    const next = Object.assign({}, window.SZO_UI_SETTINGS, { theme: 'custom' }, patch);
    setSettings(next);
  });
})();
