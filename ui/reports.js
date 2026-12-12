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
    // sono, dor e doença do período (entram em todo relatório)
    wellness: wellnessSummary(D, TODAY, days),
    activeDays: activeDays(D, TODAY, Math.min(days, 60)).count,
    partialCount: wo.filter(h=>h.partial).length,
    minimalCount: wo.filter(h=>h.minimal).length,
    z2Mins: (D.cardioLog||[]).filter(c=>c && c.ts>=since && c.kind!=='cond').reduce((a,c)=>a+(c.mins||0),0),
    painExercises: Object.entries(D.effortByName||{}).filter(([,e])=>e && e.pain && (e.ts||0)>=since).map(([k])=>k).slice(0,6),
  };
}

// Linhas de sono e de dor para o relatório (as mesmas que vão para a IA e para o resumo local)
function reportSleepLine(w){
  if(!w || !w.nightsLogged) return 'sem registro no período';
  return 'média de '+String(w.sleepAvg).replace('.',',')+' h em '+w.nightsLogged+' noites registradas; '+w.nightsBelow+' abaixo da meta de '+String(w.sleepGoal).replace('.',',')+' h';
}
function reportPainLine(data){
  const w=data.wellness||{}, parts=[];
  if(w.painDays) parts.push(w.painDays+(w.painDays===1?' dia com dor':' dias com dor'));
  if(w.sickDays) parts.push(w.sickDays+(w.sickDays===1?' dia doente':' dias doente'));
  if(w.badSleepDays) parts.push(w.badSleepDays+(w.badSleepDays===1?' dia marcado como sono ruim':' dias marcados como sono ruim'));
  if((data.painExercises||[]).length) parts.push('dor marcada em: '+data.painExercises.join(', '));
  return parts.length ? parts.join('; ') : 'nenhum registro';
}

// Dados do período em tela, sem depender da IA: dias ativos, treinos, Zona 2, sono e dor.
function reportDataHTML(data){
  if(!data || !data.wellness) return '';
  const row=(k,v)=>`<div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--bdr);font-size:14px"><span style="color:var(--mid);flex-shrink:0">${esc(k)}</span><strong style="color:var(--text);text-align:right;font-weight:600">${esc(v)}</strong></div>`;
  return `<div data-report-data style="background:var(--s2);border-radius:12px;padding:6px 14px;margin-bottom:14px">
    ${row('Dias ativos', data.activeDays+' de '+Math.min(data.days,60))}
    ${row('Treinos', data.workoutCount+' ('+data.minimalCount+' em versão mínima)')}
    ${row('Zona 2', data.z2Mins+' min')}
    ${row('Sono', reportSleepLine(data.wellness))}
    ${row('Dor e doença', reportPainLine(data))}
  </div>`;
}

function buildReportPrompt(period, data) {
  const p = REPORT_PERIODS[period];
  return `Você é um coach de treino e hábitos. Tom: direto, respeitoso, baseado nos dados, sem elogio vazio e sem culpa.

PERFIL: ${userProfileText()}

DADOS DO PERÍODO (${p.label} — últimos ${data.days} dias):
- Dias ativos: ${data.activeDays} de ${Math.min(data.days,60)} (treino, stamina ou versão mínima contam igual)
- Treinos registrados: ${data.workoutCount} (${data.workoutComplete} completos, ${data.minimalCount} em versão mínima, ${data.partialCount} encerrados antes do fim)
- Zona 2: ${data.z2Mins} min no período
- Sono: ${reportSleepLine(data.wellness)}
- Dor e doença: ${reportPainLine(data)}${data.fastCount?`
- Jejuns registrados: ${data.fastCount}`:''}
- Peso: ${data.firstWeight?data.firstWeight.toFixed(1)+' lbs (início)':' não registrado'} → ${data.lastWeight?data.lastWeight.toFixed(1)+' lbs (atual)':' não registrado'} ${data.weightDiff?'('+data.weightDiff+' lbs)':''}
- Maiores progressões de carga: ${data.topGains.length ? data.topGains.map(g=>g.key+': +'+g.gain+' '+loadUnit()).join(', ') : 'nenhuma registrada'}

GERE UM RELATÓRIO com estas seções obrigatórias:
1. **RESUMO** — 2 frases diretas sobre o período
2. **O QUE FUNCIONOU** — baseado nos dados
3. **ONDE TRAVOU** — fatos, sem culpa nem cobrança
4. **SONO E DOR** — o que os registros de sono, dor e doença pedem (menos volume, mais descanso, avaliação profissional)
5. **PROGRESSÃO DE CARGA** — análise específica se houver dados
6. **1 AJUSTE PRÁTICO** — uma ação concreta e pequena para o próximo período

${typeof coachSafetyRules==='function'?coachSafetyRules():''}
Dia de descanso, versão mínima e sessão encerrada antes do fim não são falha. Nunca sugira compensar depois.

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

  const data = sessionData || collectReportData(p.days);
  if(!D.apiKey) {
    // sem IA o relatório ainda mostra os dados do período, com sono e dor
    document.getElementById('report-content').innerHTML = reportDataHTML(data)+`<div style="font-size:14px;color:var(--mid);line-height:1.6">A análise comentada usa a IA, que é opcional. Para ligar, cadastre sua chave em Perfil.</div>`;
    return;
  }
  const prompt = buildReportPrompt(period, data);

  try {
    const text = (await askClaude({ messages: [{ role: 'user', content: prompt }], effort: 'medium' })).text;

    // Render
    document.getElementById('report-content').innerHTML = reportDataHTML(data)+`<div style="font-size:15px;color:var(--text);line-height:1.8;padding:4px 0">${mdToHtml(text)}</div>`;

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
    document.getElementById('report-content').innerHTML = reportDataHTML(data)+`<div style="padding:16px 0;font-size:14px;color:var(--red)">${esc(aiErrorText(e))}</div>`;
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
    const preview = String(r.text||'').replace(/[*#]/g,'').slice(0,80)+'…';
    return `<div style="padding:14px 16px;border-bottom:1px solid var(--bdr);cursor:pointer" onclick="viewSavedReport(${jsVal(i)})">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div class="badge badge-gold" style="font-size:12px">${esc(r.label)}</div>
        <div style="font-size:12px;color:var(--dim)">${esc(d)}</div>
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
  document.getElementById('report-content').innerHTML = reportDataHTML(r.data)+`<div style="font-size:15px;color:var(--text);line-height:1.8;padding:4px 0">${mdToHtml(r.text)}</div>`;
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
  if(id==='evo' && typeof renderEvoPanel==='function') renderEvoPanel();
  if(id==='weight' && typeof renderWeightPage==='function') renderWeightPage();
}

// (timers de descanso: core/timers.js)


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
  const ad = activeDays(D, TODAY, 7);
  const woCount = (D.workoutHistory||[]).length;
  const fastCount = (D.fastHistory||[]).length;
  const fastComplete = (D.fastHistory||[]).filter(h=>h.complete).length;

  content.innerHTML = [
    {label:'Dias ativos', icon:'📅', val:ad.count+'/7', sub:'nos últimos 7 dias (treino, stamina ou versão mínima)', color:'var(--gold)'},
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
  catch(e){ uiPrompt({ title:'Copie o link', label:'Selecione e copie:', value:url, ok:'Fechar', cancel:'Cancelar' }); }
}
