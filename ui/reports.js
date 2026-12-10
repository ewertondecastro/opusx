'use strict';
// ══════════════════════════════════
// REPORTS ENGINE
// ══════════════════════════════════

const REPORT_PERIODS = {
  day:      { label:'DIÁRIO',      days:1,   badge:'HOJE' },
  week:     { label:'SEMANAL',     days:7,   badge:'7 DIAS' },
  biweek:   { label:'QUINZENAL',   days:14,  badge:'14 DIAS' },
  month3w:  { label:'3 SEMANAS',   days:21,  badge:'21 DIAS' },
  month:    { label:'MENSAL',      days:30,  badge:'30 DIAS' },
  quarter:  { label:'TRIMESTRAL',  days:90,  badge:'3 MESES' },
  semester: { label:'SEMESTRAL',   days:180, badge:'6 MESES' },
  year:     { label:'ANUAL',       days:365, badge:'1 ANO' },
};

function collectReportData(days) {
  const since = Date.now() - days * 86400000;
  const wo = (D.workoutHistory||[]).filter(h=>h.ts>=since);
  const fasts = (D.fastHistory||[]).filter(h=>h.ts>=since);
  const weights = (D.weightLog||[]).filter(h=>h.ts>=since);

  // Load progression: find best gains
  const loadGains = [];
  if(D.loadHistory) {
    Object.entries(D.loadHistory).forEach(([key, hist]) => {
      if(!hist||hist.length<2) return;
      const recent = hist.filter(h=>h.ts>=since);
      if(recent.length<2) return;
      const first = recent[0];
      const last = recent[recent.length-1];
      if(first.series && last.series) {
        const firstAvg = first.series.filter(s=>s&&s.load).map(s=>parseFloat(s.load)).filter(n=>!isNaN(n));
        const lastAvg = last.series.filter(s=>s&&s.load).map(s=>parseFloat(s.load)).filter(n=>!isNaN(n));
        if(firstAvg.length && lastAvg.length) {
          const gain = (lastAvg.reduce((a,b)=>a+b,0)/lastAvg.length) - (firstAvg.reduce((a,b)=>a+b,0)/firstAvg.length);
          if(gain > 0) loadGains.push({key, gain: gain.toFixed(1)});
        }
      }
    });
  }
  loadGains.sort((a,b)=>b.gain-a.gain);

  const fastComplete = fasts.filter(h=>h.complete).length;
  const firstW = weights.length ? weights[0].lbs : null;
  const lastW = weights.length ? weights[weights.length-1].lbs : null;
  const weightDiff = (firstW && lastW) ? (lastW - firstW).toFixed(1) : null;

  return {
    days,
    workoutCount: wo.length,
    workoutComplete: wo.filter(h=>h.complete).length,
    fastCount: fasts.length,
    fastComplete,
    fastRate: fasts.length ? Math.round(fastComplete/fasts.length*100) : 0,
    firstWeight: firstW,
    lastWeight: lastW,
    weightDiff,
    topGains: loadGains.slice(0,3),
    woDetails: wo.slice(-5),
    fastDetails: fasts.slice(-5),
  };
}

function buildReportPrompt(period, data) {
  const p = REPORT_PERIODS[period];
  return `Você é um coach de performance especializado em recomposição corporal. Tom: direto, sem elogios vazios, baseado em dados reais. 

PERFIL: ${userProfileText()}

DADOS DO PERÍODO (${p.label} — últimos ${data.days} dias):
- Treinos completados: ${data.workoutCount} (${data.workoutComplete} 100% concluídos)
- Jejuns: ${data.fastCount} feitos | ${data.fastComplete} completos | Taxa: ${data.fastRate}%
- Peso: ${data.firstWeight?data.firstWeight.toFixed(1)+' lbs (início)':' não registrado'} → ${data.lastWeight?data.lastWeight.toFixed(1)+' lbs (atual)':' não registrado'} ${data.weightDiff?'('+data.weightDiff+' lbs)':''}
- Maiores progressões de carga: ${data.topGains.length ? data.topGains.map(g=>g.key+': +'+g.gain+'lb').join(', ') : 'nenhuma registrada'}

GERE UM RELATÓRIO com estas seções obrigatórias:
1. **RESUMO** — 2 frases diretas sobre o período
2. **PONTOS FORTES** — o que foi bem (baseado nos dados)
3. **PONTOS A MELHORAR** — o que faltou (sem suavizar)
4. **PROGRESSÃO DE CARGA** — análise específica se houver dados
5. **META PRÓXIMO PERÍODO** — 1 ação concreta e mensurável

Seja específico com os números. Máximo 250 palavras. Responda em português brasileiro.`;
}

async function generateReport(period, sessionData) {
  const p = REPORT_PERIODS[period];
  // Show sheet
  document.getElementById('report-period-label').textContent = p.label;
  document.getElementById('report-title').textContent = 'ANÁLISE';
  document.getElementById('report-badge').textContent = p.badge;
  document.getElementById('report-saved').style.display = 'none';
  document.getElementById('report-content').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px;gap:12px">
      <div class="ai-spin"></div>
      <div style="font-size:14px;color:var(--dim)">Analisando seus dados...</div>
    </div>`;
  openSheet('report-ov');

  if(!D.apiKey) {
    document.getElementById('report-content').innerHTML = `<div style="padding:16px;font-size:14px;color:var(--red)">Configure sua API Key primeiro (ícone de engrenagem).</div>`;
    return;
  }

  const data = sessionData || collectReportData(p.days);
  const prompt = buildReportPrompt(period, data);

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': D.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: 'claude-opus-4-5',
        max_tokens: 800,
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const resp = await res.json();
    const text = resp.content?.[0]?.text || 'Erro ao gerar relatório.';

    // Render
    const html = text
      .replace(/\*\*(.*?)\*\*/g, '<strong style="color:var(--gold)">$1</strong>')
      .replace(/\n\n/g, '</p><p style="margin-bottom:10px">')
      .replace(/\n/g, '<br>');

    document.getElementById('report-content').innerHTML = `<div style="font-size:15px;color:var(--text);line-height:1.8;padding:4px 0"><p style="margin-bottom:10px">${html}</p></div>`;

    // Save to history
    if(!D.reports) D.reports = [];
    const entry = {
      ts: Date.now(),
      period,
      label: p.label,
      text,
      data,
    };
    D.reports.unshift(entry);
    D.reports = D.reports.slice(0, 50);
    save();
    document.getElementById('report-saved').style.display = 'block';
    renderReportsHistory();

  } catch(e) {
    document.getElementById('report-content').innerHTML = `<div style="padding:16px;font-size:14px;color:var(--red)">Erro de conexão. Tente novamente.</div>`;
  }
}

function renderReportsHistory() {
  const list = document.getElementById('reports-history-list');
  if(!list) return;
  const reports = D.reports||[];
  if(!reports.length) {
    list.innerHTML = '<div class="empty">Nenhuma análise gerada ainda.</div>';
    return;
  }
  list.innerHTML = reports.slice(0,20).map((r,i) => {
    const d = new Date(r.ts).toLocaleDateString('pt-BR',{month:'short',day:'numeric',year:'2-digit'});
    const preview = r.text.replace(/\*\*/g,'').slice(0,80)+'…';
    return `<div style="padding:14px 16px;border-bottom:1px solid var(--bdr);cursor:pointer" onclick="viewSavedReport(${jsVal(i)})">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div class="badge badge-gold" style="font-size:10px">${esc(r.label)}</div>
        <div style="font-size:11px;color:var(--dim)">${esc(d)}</div>
      </div>
      <div style="font-size:13px;color:var(--mid);line-height:1.5;margin-top:6px">${esc(preview)}</div>
    </div>`;
  }).join('');
}

function viewSavedReport(idx) {
  const r = (D.reports||[])[idx];
  if(!r) return;
  const p = REPORT_PERIODS[r.period]||{label:r.label,badge:r.label};
  document.getElementById('report-period-label').textContent = p.label;
  document.getElementById('report-title').textContent = new Date(r.ts).toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'});
  document.getElementById('report-badge').textContent = p.badge;
  document.getElementById('report-saved').style.display = 'none';
  const html = r.text
    .replace(/\*\*(.*?)\*\*/g,'<strong style="color:var(--gold)">$1</strong>')
    .replace(/\n\n/g,'</p><p style="margin-bottom:10px">')
    .replace(/\n/g,'<br>');
  document.getElementById('report-content').innerHTML = `<div style="font-size:15px;color:var(--text);line-height:1.8;padding:4px 0"><p style="margin-bottom:10px">${html}</p></div>`;
  openSheet('report-ov');
}

function checkPeriodicReports() {
  // Called on app open — check if a new period started
  const now = Date.now();
  const last = D.lastReportCheck || 0;
  if(now - last < 3600000) return; // max once per hour
  D.lastReportCheck = now;
  save();

  const periods = ['week','biweek','month3w','month','quarter','semester','year'];
  const lastReport = {};
  (D.reports||[]).forEach(r => {
    if(!lastReport[r.period]) lastReport[r.period] = r.ts;
  });

  periods.forEach(period => {
    const p = REPORT_PERIODS[period];
    const last = lastReport[period] || 0;
    const daysSinceLast = (now - last) / 86400000;
    if(daysSinceLast >= p.days) {
      // New period — show toast notification
      setTimeout(() => {
        toast(`📊 Relatório ${p.label} disponível! Veja em Histórico → Análises`);
      }, 2000);
    }
  });
}

function showHistTab(id, el) {
  document.querySelectorAll('.hist-tab').forEach(t=>t.classList.remove('on'));
  document.querySelectorAll('.hist-section').forEach(s=>s.classList.remove('on'));
  el.classList.add('on');
  const sec = document.getElementById('hs-'+id);
  if(sec) sec.classList.add('on');
  if(id==='reports') renderReportsHistory();
  if(id==='weight' && typeof renderWeightPage==='function') renderWeightPage();
}

// intervalo do timer de descanso em andamento
let restTimerInterval = null;
function startRestTimer(ck, seconds) {
  stopRestTimer(ck);
  const wrap = document.getElementById('timer-'+ck);
  const numEl = document.getElementById('timer-num-'+ck);
  const barEl = document.getElementById('timer-bar-'+ck);
  if(!wrap||!numEl||!barEl) return;
  wrap.classList.add('show');
  let remaining = seconds;
  numEl.textContent = remaining;
  barEl.style.width = '100%';
  barEl.style.transition = 'none';
  restTimerInterval = setInterval(() => {
    remaining--;
    numEl.textContent = remaining;
    barEl.style.transition = 'width 1s linear';
    barEl.style.width = Math.round((remaining/seconds)*100)+'%';
    if(remaining <= 0) {
      clearInterval(restTimerInterval);
      restTimerInterval = null;
      numEl.textContent = '✓';
      barEl.style.width = '0%';
      if(navigator.vibrate) navigator.vibrate([200,100,200]);
      toast(lang==='pt'?'Descansou! Próxima série.':'Rest done! Next set.');
    }
  }, 1000);
}

function stopRestTimer(ck) {
  if(restTimerInterval) { clearInterval(restTimerInterval); restTimerInterval=null; }
  const wrap = document.getElementById('timer-'+ck);
  if(wrap) wrap.classList.remove('show');
}


function toggleProfileDetails(){
  const list = document.getElementById('profile-details-list');
  const chev = document.getElementById('profile-details-chevron');
  if(!list) return;
  const open = list.style.display === 'none';
  list.style.display = open ? 'block' : 'none';
  if(chev) chev.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
}

// ── QUICK WEIGHT ──
let qwUnit = 'lbs';
function openQuickWeight() {
  qwUnit = D.weightUnit||'lbs';
  document.getElementById('qw-input').value = '';
  document.getElementById('qw-input').placeholder = qwUnit==='kg'?'ex: 75':'ex: 165';
  document.getElementById('qw-lbs').style.background = qwUnit==='lbs'?'var(--gold)':'var(--s2)';
  document.getElementById('qw-lbs').style.color = qwUnit==='lbs'?'var(--bg)':'var(--mid)';
  document.getElementById('qw-kg').style.background = qwUnit==='kg'?'var(--gold)':'var(--s2)';
  document.getElementById('qw-kg').style.color = qwUnit==='kg'?'var(--bg)':'var(--mid)';
  openSheet('quick-weight-ov');
}
function setQWUnit(u) {
  qwUnit = u;
  document.getElementById('qw-lbs').style.background = u==='lbs'?'var(--gold)':'var(--s2)';
  document.getElementById('qw-lbs').style.color = u==='lbs'?'var(--bg)':'var(--mid)';
  document.getElementById('qw-kg').style.background = u==='kg'?'var(--gold)':'var(--s2)';
  document.getElementById('qw-kg').style.color = u==='kg'?'var(--bg)':'var(--mid)';
  document.getElementById('qw-input').placeholder = u==='kg'?'ex: 75':'ex: 165';
}
function logWeightQuick() {
  const v = parseFloat(document.getElementById('qw-input').value);
  if(!v||v<5||v>700){toast(tr('t_weight_inv'));return;}
  const lbs = qwUnit==='kg'?v/0.453592:v;
  if(!D.weightLog) D.weightLog=[];
  D.weightLog = D.weightLog.filter(w=>w.date!==TODAY);
  D.weightLog.push({date:TODAY, lbs, ts:Date.now()});
  D.weightLog = D.weightLog.slice(-90);
  D.weightLbs = lbs;
  save();
  setEl('h-weight', dispW(lbs));
  closeSheet('quick-weight-ov');
  toast(tr('t_weight_ok'));
}

// ── STREAK DETAIL ──
function openStreakDetail() {
  const content = document.getElementById('streak-detail-content');
  if(!content) return;
  const fastStreak = D.streak||0;
  const woCount = (D.workoutHistory||[]).length;
  const fastCount = (D.fastHistory||[]).length;
  const fastComplete = (D.fastHistory||[]).filter(h=>h.complete).length;

  content.innerHTML = [
    {label:'Jejum', icon:'⏱', val:fastStreak, sub:'dias consecutivos', color:'var(--gold)'},
    {label:'Treinos logados', icon:'💪', val:woCount, sub:'sessões totais', color:'var(--green)'},
    {label:'Jejuns completos', icon:'✅', val:fastComplete+'/'+fastCount, sub:'meta atingida', color:'var(--green)'},
  ].map(s=>`
    <div style="display:flex;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--bdr)">
      <div style="font-size:24px">${esc(s.icon)}</div>
      <div style="flex:1">
        <div style="font-size:14px;color:var(--mid);font-weight:600">${esc(s.label)}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:2px">${esc(s.sub)}</div>
      </div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;color:${esc(s.color)};letter-spacing:.5px">${esc(s.val)}</div>
    </div>`).join('');

  openSheet('streak-detail-ov');
}

// ── SHEET / MODAL
// ══════════════════════════════════
function openSheet(id){
  const apiF = document.getElementById('api-field'); if(apiF) apiF.value = D.apiKey || '';
  const gistF = document.getElementById('gist-field'); if(gistF) gistF.value = getGistToken();
  if(id==='api-ov'){ setSyncStatus(getGistToken() && getGistId() ? 'synced' : 'idle'); renderThemePicker(); }
  document.getElementById(id).classList.add('show');
}
function closeSheet(id){document.getElementById(id).classList.remove('show');}
function saveKey(){D.apiKey=document.getElementById('api-field').value.trim();_lsDel('apex_api');save();closeSheet('api-ov');toast(tr('t_api_saved'));refreshAIBadge();}
function refreshAIBadge(){
  const b=document.getElementById('ai-activate-btn');
  if(b) b.style.display = D.apiKey ? 'none' : '';
  const f=document.getElementById('api-field');
  if(f && D.apiKey && !f.value) f.value = D.apiKey;
}

async function shareApp(){
  const url = 'https://ewertondecastro.com/opusx/';
  const text = 'Tô usando o Opus X — protocolo de força, jejum e nutrição. Dá uma olhada:';
  track('invite_share');
  if(navigator.share){
    try { await navigator.share({title:'Opus X', text, url}); return; } catch(e){}
  }
  try { await navigator.clipboard.writeText(url); toast('Link copiado!'); }
  catch(e){ prompt('Copie o link:', url); }
}
