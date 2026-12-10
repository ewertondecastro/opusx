'use strict';
// ══════════════════════════════════════
// THEMES — troca a cor de acento (variáveis CSS)
// ══════════════════════════════════════
const THEMES = {
  gold:     { name:'Gold',      swatch:'#C9A96E', gold:'#C9A96E', gold2:'#E8CC99', goldD:'#8A6A2A', goldBg:'rgba(201,169,110,.10)' },
  rose:     { name:'Rosé',      swatch:'#CE8FA4', gold:'#CE8FA4', gold2:'#E8BCCB', goldD:'#8E5C6C', goldBg:'rgba(206,143,164,.12)' },
  lavender: { name:'Lavanda',   swatch:'#A48FCE', gold:'#A48FCE', gold2:'#C9BCE8', goldD:'#5F5C8E', goldBg:'rgba(164,143,206,.12)' },
  emerald:  { name:'Esmeralda', swatch:'#6FB58C', gold:'#6FB58C', gold2:'#A5D9BC', goldD:'#3F7558', goldBg:'rgba(111,181,140,.12)' },
};
function applyTheme(themeKey){
  const t = THEMES[themeKey] || THEMES.gold;
  const r = document.documentElement.style;
  r.setProperty('--gold', t.gold);
  r.setProperty('--gold2', t.gold2);
  r.setProperty('--gold-d', t.goldD);
  r.setProperty('--gold-bg', t.goldBg);
  localStorage.setItem('apex_theme', themeKey);
}
function setTheme(themeKey){
  applyTheme(themeKey);
  renderThemePicker();
  toast((lang==='pt'?'Tema: ':'Theme: ')+(THEMES[themeKey]||THEMES.gold).name);
}
function applyMode(mode){
  const light = mode === 'light';
  document.documentElement.classList.toggle('light', light);
  localStorage.setItem('apex_mode', light?'light':'dark');
  const tc = document.querySelector('meta[name="theme-color"]');
  if(tc) tc.content = light ? '#F2EEE4' : '#080A0C';
}
function setMode(mode){
  applyMode(mode);
  renderThemePicker();
  toast(mode==='light' ? 'Modo claro' : 'Modo escuro');
}
function renderThemePicker(){
  const wraps = document.querySelectorAll('.theme-picker');
  if(!wraps.length) return;
  const current = localStorage.getItem('apex_theme') || 'gold';
  const mode = localStorage.getItem('apex_mode') || 'dark';
  const modeRow = `<div style="display:flex;gap:8px;margin-bottom:14px">
    ${[['dark','🌙 Escuro'],['light','☀️ Claro']].map(([m,lbl])=>{
      const on = m===mode;
      return `<div onclick="setMode('${m}')" style="flex:1;text-align:center;cursor:pointer;padding:10px;border-radius:8px;border:1.5px solid ${on?'var(--gold)':'var(--bdr)'};background:${on?'var(--gold-bg)':'var(--s2)'};font-size:13px;font-weight:700;color:${on?'var(--gold)':'var(--mid)'}">${lbl}</div>`;
    }).join('')}
  </div>`;
  const swatches = `<div style="display:flex;gap:10px">${Object.keys(THEMES).map(k=>{
    const t = THEMES[k];
    const on = k===current;
    return `<div onclick="setTheme('${k}')" style="flex:1;min-width:60px;cursor:pointer;text-align:center">
      <div style="width:100%;height:38px;border-radius:8px;background:${t.swatch};border:2.5px solid ${on?'var(--text)':'transparent'};box-shadow:0 0 0 1px var(--bdr)"></div>
      <div style="font-size:11px;margin-top:5px;color:${on?'var(--text)':'var(--dim)'};font-weight:${on?'700':'400'}">${t.name}</div>
    </div>`;
  }).join('')}</div>`;
  wraps.forEach(w=>{ w.innerHTML = modeRow + swatches; });
}
applyTheme(localStorage.getItem('apex_theme') || 'gold');
applyMode(localStorage.getItem('apex_mode') || 'dark');
