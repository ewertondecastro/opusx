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
  const secaSessions = Object.values(D.secaGlobal||[]).filter(e=>e.ts>=since);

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
    secaCount: secaSessions.length,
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
- Sessões Opus 15: ${data.secaCount}
- Jejuns: ${data.fastCount} feitos | ${data.fastComplete} completos | Taxa: ${data.fastRate}%
- Peso: ${data.firstWeight?data.firstWeight.toFixed(1)+' lbs (início)':' não registrado'} → ${data.lastWeight?data.lastWeight.toFixed(1)+' lbs (atual)':' não registrado'} ${data.weightDiff?'('+data.weightDiff+' lbs)':''}
- Maiores progressões de carga: ${data.topGains.length ? data.topGains.map(g=>g.key.replace('load_seca_','').replace('_',' ex ')+': +'+g.gain+'lb').join(', ') : 'nenhuma registrada'}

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
    return `<div style="padding:14px 16px;border-bottom:1px solid var(--bdr);cursor:pointer" onclick="viewSavedReport(${i})">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <div class="badge badge-gold" style="font-size:10px">${r.label}</div>
        <div style="font-size:11px;color:var(--dim)">${d}</div>
      </div>
      <div style="font-size:13px;color:var(--mid);line-height:1.5;margin-top:6px">${preview}</div>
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

function snapshotSeriesHistory(type, planIdx) {
  // Called when marking session as done — saves all series data to loadHistory
  const exercises = type === 'A' ? SECA_TREINO_A : SECA_TREINO_B;
  const today = new Date().toLocaleDateString('pt-BR',{month:'short',day:'numeric'});
  if(!D.loadHistory) D.loadHistory = {};

  exercises.forEach((ex, i) => {
    const loadKey = `load_seca_${type}_${i}`;
    if(!D.loadHistory[loadKey]) D.loadHistory[loadKey] = [];

    const series = Array.from({length:3}, (_,s) => {
      const sk = `sb_${planIdx}_${i}_s${s}`;
      return (D.seriesData||{})[sk] || null;
    });

    const hasData = series.some(s => s && (s.load || s.reps));
    if(!hasData) return;

    // Remove existing entry for today
    D.loadHistory[loadKey] = D.loadHistory[loadKey].filter(h => h.date !== today);
    D.loadHistory[loadKey].push({ date: today, ts: Date.now(), series });
    D.loadHistory[loadKey] = D.loadHistory[loadKey].slice(-20);
  });
  save();
}

function secaCheckSeries(sk, el, exIdx) {
  if(!D.exChecked) D.exChecked={};
  D.exChecked[sk] = !D.exChecked[sk];
  el.classList.toggle('done', D.exChecked[sk]);
  const check = el.querySelector('svg');
  const num = el.querySelector('span');
  if(check) check.style.display = D.exChecked[sk]?'block':'none';
  if(num) num.style.display = D.exChecked[sk]?'none':'block';
  el.style.background = D.exChecked[sk]?'var(--green)':'';
  el.style.borderColor = D.exChecked[sk]?'var(--green)':'';
  save();
}

function editLoad(loadKey, histIdx, inputId) {
  const inp = document.getElementById(inputId);
  if(!inp||!inp.value.trim()) return;
  if(!D.loadHistory) D.loadHistory={};
  if(!D.loadHistory[loadKey]) return;
  const arr = [...D.loadHistory[loadKey]].reverse();
  if(arr[histIdx]) {
    const origIdx = D.loadHistory[loadKey].length - 1 - histIdx;
    D.loadHistory[loadKey][origIdx].load = inp.value.trim();
    save();
    toast(lang==='pt'?'Carga atualizada!':'Load updated!');
  }
}

function renderSecaChatHistory() {
  const feed = document.getElementById('seca-chat-feed');
  if(!feed) return;
  const chats = (D.coachChats||{}).coach||[];
  feed.innerHTML = '';
  if(chats.length) {
    chats.slice(-8).forEach(m => appendAiMsg('seca-chat-feed', m.role, m.content));
  } else {
    appendAiMsg('seca-chat-feed','bot','Direto ao ponto: você está aqui para transformar o corpo. Siga o plano, não pule sessão, registre as cargas. Me chame quando tiver dúvida técnica ou precisar de ajuste.');
  }
}

function secaCheckEx(ck, el) {
  if(!D.exChecked) D.exChecked={};
  D.exChecked[ck] = !D.exChecked[ck];
  el.classList.toggle('done', D.exChecked[ck]);
  const row = document.getElementById('sbr-'+ck);
  if(row) row.style.background = D.exChecked[ck] ? 'rgba(82,168,120,.06)' : '';
  save();
}

function toggleLoadPanel(id) {
  const panel = document.getElementById(id);
  if(!panel) return;
  panel.classList.toggle('show', !panel.classList.contains('show'));
}

function saveLoad(loadKey, ck) {
  const inp = document.getElementById('load-inp-'+ck);
  if(!inp || !inp.value.trim()) return;
  if(!D.loadHistory) D.loadHistory={};
  if(!D.loadHistory[loadKey]) D.loadHistory[loadKey]=[];
  const today = new Date().toLocaleDateString('pt-BR',{month:'short',day:'numeric'});
  D.loadHistory[loadKey] = D.loadHistory[loadKey].filter(h=>h.date!==today);
  D.loadHistory[loadKey].push({date:today, load:inp.value.trim(), ts:Date.now()});
  D.loadHistory[loadKey] = D.loadHistory[loadKey].slice(-20);
  save();
  toast(lang==='pt'?'Carga salva!':'Load saved!');
  renderSecaHoje();
}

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

function toggleSecaCardio(planIdx) {
  if(!D.secaCardioOpen) D.secaCardioOpen = {};
  // default open = true, so first toggle closes it
  const wasOpen = D.secaCardioOpen[planIdx] !== false;
  D.secaCardioOpen[planIdx] = !wasOpen;
  save();
  const body = document.getElementById('cardio-body-'+planIdx);
  const chevron = document.getElementById('cardio-chevron-'+planIdx);
  if(body) body.style.display = D.secaCardioOpen[planIdx] ? 'block' : 'none';
  if(chevron) chevron.style.transform = `rotate(${D.secaCardioOpen[planIdx]?0:180}deg)`;
}

function markSecaPartDone(planIdx, type, part) {
  const weekKey = getCurrentWeekKey();
  const key = weekKey+'_'+planIdx;
  if(!D.secaLog) D.secaLog = {};
  if(!D.secaLog[key]) D.secaLog[key] = {type, ts: Date.now()};

  const partKey = part+'Done'; // 'strengthDone' or 'cardioDone'
  D.secaLog[key][partKey] = !D.secaLog[key][partKey];
  D.secaLog[key].ts = D.secaLog[key].ts || Date.now();

  const bothDone = D.secaLog[key].strengthDone && D.secaLog[key].cardioDone;
  const wasDone  = D.secaLog[key].done;

  if(bothDone && !wasDone) {
    // Ambos concluídos pela primeira vez → sessão completa
    D.secaLog[key].done    = true;
    D.secaLog[key].endTs   = Date.now();
    if(!D.secaLog[key].startTs && D.secaSessionStart?.[key])
      D.secaLog[key].startTs = D.secaSessionStart[key];
    if(!D.secaGlobal) D.secaGlobal = [];
    D.secaGlobal = D.secaGlobal.filter(e=>e.key!==key);
    D.secaGlobal.push({key, type, ts:Date.now()});
    D.secaGlobal = D.secaGlobal.slice(-60);
    // Clear manual type override for this day (session complete, type is locked in log)
    if(D.secaTypeOverride) delete D.secaTypeOverride[key];
    snapshotSeriesHistory(type, planIdx);
    celebrate(lang==='pt'?'TREINO COMPLETO! 💪':'WORKOUT DONE! 💪',
      lang==='pt'?'Força + Cardio. Isso é disciplina real.':'Strength + Cardio. That\'s real discipline.');
    track('workout_logged', {type, planIdx, part:'both'});
  } else if(!bothDone && wasDone) {
    // Desmarcou um dos dois — remove sessão completa
    D.secaLog[key].done = false;
    D.secaGlobal = (D.secaGlobal||[]).filter(e=>e.key!==key);
  } else if(D.secaLog[key][partKey]) {
    // Marcou apenas uma parte
    const label = part==='strength'?'Força':'Cardio';
    toast('✓ '+label+' concluído!');
    track('workout_logged', {type, planIdx, part});
  }

  save();
  buildSecaDayTabs();
  renderSecaHoje();
}

function markSecaDone(planIdx, type) {
  if(!D.secaLog) D.secaLog = {};
  if(!D.secaGlobal) D.secaGlobal = [];
  const weekKey = getCurrentWeekKey();
  const key = weekKey+'_'+planIdx;
  const alreadyDone = D.secaLog[key] && D.secaLog[key].done;

  if(alreadyDone) {
    // Undo: remove from global log too
    D.secaLog[key] = null;
    D.secaGlobal = D.secaGlobal.filter(e => e.key !== key);
  } else {
    // Mark done
    D.secaLog[key] = {done:true, type, ts:Date.now()};
    // Add to global sequence (remove existing same key first)
    D.secaGlobal = D.secaGlobal.filter(e => e.key !== key);
    D.secaGlobal.push({key, type, ts:Date.now()});
    D.secaGlobal = D.secaGlobal.slice(-60); // keep last 60 sessions
  if(!alreadyDone) {
    snapshotSeriesHistory(type, planIdx);
    if(D.secaSessionStart && D.secaSessionStart[key]){
      D.secaLog[key].startTs = D.secaSessionStart[key];
      D.secaLog[key].endTs = Date.now();
    }
    track('workout_logged', {type, planIdx});
    celebrate(
      lang==='pt'?'TREINO FEITO!':'WORKOUT DONE!',
      lang==='pt'?('Você não parou. 💪 Próximo: Treino '+(type==='A'?'B':'A')):('You showed up. Next: Workout '+(type==='A'?'B':'A'))
    );
    toast(lang==='pt'?'Sessão registrada! 💪 Próximo: '+(type==='A'?'B':'A'):'Logged! Next: '+(type==='A'?'B':'A'));
    // Auto-generate daily report after short delay
    if(D.apiKey) {
      setTimeout(() => generateReport('day'), 1200);
    }
  }
  }
  save();
  buildSecaDayTabs();
  renderSecaHoje();
}

function openRetroactive() {
  const sheet = document.getElementById('retro-ov');
  if(!sheet) return;
  const names = SECA_DAY_NAMES[lang]||SECA_DAY_NAMES.pt;
  const weekKey = getCurrentWeekKey();
  const list = document.getElementById('retro-list');
  if(!list) return;

  list.innerHTML = [0,1,2,3,4,5,6].map(idx => {
    const logged = (D.secaLog||{})[weekKey+'_'+idx];
    const isDone = logged && logged.done;
    const todayIdx = JS_TO_PLAN[new Date().getDay()];
    if(idx === todayIdx) return ''; // skip today
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--bdr)">
      <div>
        <div style="font-size:15px;color:var(--text);font-weight:600">${names[idx]}</div>
        ${isDone?`<div style="font-size:12px;color:var(--green);margin-top:2px">✓ ${logged.type} concluído</div>`:'<div style="font-size:12px;color:var(--dim);margin-top:2px">Não registrado</div>'}
      </div>
      <div style="display:flex;gap:6px">
        <button onclick="retroMark(${idx},'A')" style="padding:7px 12px;background:${isDone&&logged.type==='A'?'var(--gold)':'var(--s2)'};border:1px solid ${isDone&&logged.type==='A'?'var(--gold)':'var(--bdr)'};color:${isDone&&logged.type==='A'?'var(--bg)':'var(--mid)'};border-radius:6px;font-size:12px;font-weight:700;cursor:pointer">A</button>
        <button onclick="retroMark(${idx},'B')" style="padding:7px 12px;background:${isDone&&logged.type==='B'?'var(--blue)':'var(--s2)'};border:1px solid ${isDone&&logged.type==='B'?'var(--blue)':'var(--bdr)'};color:${isDone&&logged.type==='B'?'#fff':'var(--mid)'};border-radius:6px;font-size:12px;font-weight:700;cursor:pointer">B</button>
        ${isDone?`<button onclick="retroClear(${idx})" style="padding:7px 10px;background:var(--red-bg);border:1px solid rgba(224,82,82,.2);color:var(--red);border-radius:6px;font-size:12px;cursor:pointer">✕</button>`:''}
      </div>
    </div>`;
  }).join('');

  sheet.classList.add('show');
}

function retroMark(dayIdx, type) {
  if(!D.secaLog) D.secaLog={};
  if(!D.secaGlobal) D.secaGlobal=[];
  const weekKey = getCurrentWeekKey();
  const key = weekKey+'_'+dayIdx;
  // Use a past timestamp (day of week offset)
  const todayIdx = JS_TO_PLAN[new Date().getDay()];
  const daysAgo = (todayIdx - dayIdx + 7) % 7;
  const ts = Date.now() - (daysAgo * 86400000) - 3600000;
  D.secaLog[key] = {done:true, type, ts};
  D.secaGlobal = D.secaGlobal.filter(e=>e.key!==key);
  D.secaGlobal.push({key, type, ts});
  D.secaGlobal.sort((a,b)=>a.ts-b.ts);
  save();
  openRetroactive(); // refresh
  buildSecaDayTabs();
  toast((lang==='pt'?'Treino ':'Session ')+type+(lang==='pt'?` marcado!`:` marked!`));
}

function retroClear(dayIdx) {
  const weekKey = getCurrentWeekKey();
  const key = weekKey+'_'+dayIdx;
  if(D.secaLog) D.secaLog[key] = null;
  if(D.secaGlobal) D.secaGlobal = D.secaGlobal.filter(e=>e.key!==key);
  save();
  openRetroactive();
  buildSecaDayTabs();
}

function sbTodayToggle(key, rowId, el) { secaCheckEx(key, el); }

function buildSecaTreino() {
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>';
  const buildList = (exercises, prefix) => {
    return exercises.map((ex, i) => {
      const key = prefix+'_'+i;
      const done = (D.exChecked||{})[key];
      return `<div class="ex-row${done?' done-ex':''}" id="sb-${key}">
        <div class="ex-top">
          <div class="ex-checkbox${done?' done':''}" onclick="sbToggle('${key}','sb-${key}',this)">
            ${CHECK_SVG}
          </div>
          <div class="ex-info">
            <div class="ex-name">${ex.name}${ex.warn?` <span style="color:var(--red);font-size:12px">⚠️ JOELHO</span>`:''}  </div>
            <div class="ex-detail">${ex.sets}×${ex.reps} · ${ex.rest}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${ex.yt}" target="_blank">
              <svg viewBox="0 0 24 24"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>
              YT
            </a>
            <div class="ex-yt-btn" onclick="openAlternatives('${ex.name}')" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer">ALT</div>
            <div class="ex-expand-btn" onclick="toggleExPanel('sbdet-${key}',this)">+</div>
          </div>
        </div>
        <div class="ex-detail-panel" id="sbdet-${key}">
          <div class="ex-notes"><strong>EXECUÇÃO</strong>${ex.note}</div>
        </div>
      </div>`;
    }).join('');
  };

  const listA = document.getElementById('seca-treino-a-list');
  if(listA) listA.innerHTML = buildList(SECA_TREINO_A, 'seca_a');
  const listB = document.getElementById('seca-treino-b-list');
  if(listB) listB.innerHTML = buildList(SECA_TREINO_B, 'seca_b');
}

function sbToggle(key, rowId, el) {
  if(!D.exChecked) D.exChecked={};
  D.exChecked[key] = !D.exChecked[key];
  el.classList.toggle('done', D.exChecked[key]);
  const row = document.getElementById(rowId);
  if(row) row.classList.toggle('done-ex', D.exChecked[key]);
  save();
}

function renderSecaDiet() {
  const day = SECA_DIETAS[secaDayIdx];
  setEl('seca-day-label', day.dia);
  const MEAL_COLORS = ['var(--gold)','var(--green)','var(--blue)'];
  const MEAL_NAMES = ['ALMOÇO','LANCHE DA TARDE','JANTAR'];
  const meals = [day.almoco, day.lanche, day.jantar];
  const container = document.getElementById('seca-diet-content');
  if(!container) return;
  container.innerHTML = meals.map((foods, mi) => {
    const mealKey = secaDayIdx+'_'+mi;
    const mealDone = (D.secaMealCheck||{})[mealKey];
    return `
    <div style="margin:12px 14px 0;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden">
      <div style="padding:12px 16px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;gap:10px">
        <div onclick="toggleSecaMeal(${mi})" style="width:24px;height:24px;border-radius:6px;border:1.5px solid ${mealDone?'var(--green)':'var(--bdr2)'};background:${mealDone?'var(--green)':'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0">
          <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${mealDone?'block':'none'}"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div style="font-size:14px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${MEAL_COLORS[mi]}">${MEAL_NAMES[mi]}</div>
        <div style="margin-left:auto;font-size:13px;color:var(--dim)">${mi===0?'516 kcal':mi===1?'273 kcal':'516 kcal'}</div>
      </div>
      ${foods.map(f => {
        const grp = foodSubGroup(f);
        return `<div style="padding:11px 16px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;gap:10px">
          <span style="flex:1;font-size:15px;color:var(--text)">${f}</span>
          ${grp?`<button onclick="openFoodSub('${grp}','${f.replace(/'/g,'')}')" style="flex-shrink:0;padding:6px 10px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">⇄ substituir</button>`:''}
        </div>`;
      }).join('')}
      <div style="padding:10px 16px;font-size:13px;color:var(--dim)">
        ${mi===0||mi===2?'Temperar com sal, limão ou qualquer molho zero.':''}
      </div>
    </div>`;
  }).join('') +
    `<div style="margin:12px 14px 0;background:var(--gold-bg);border:1px solid rgba(201,169,110,.2);border-radius:var(--rs);padding:12px 16px;font-size:15px;color:var(--gold);font-weight:600;text-align:center">
      Total: 1.305 kcal/dia${D.weightLbs?` · Meta de água: ${((D.weightLbs*0.453592)*40).toFixed(0)} ml (${(D.weightLbs*0.453592).toFixed(1)} kg × 40ml)`:''}
    </div>`;
}

function changeSecaDay(dir) {
  secaDayIdx = Math.max(0, Math.min(SECA_DIETAS.length-1, secaDayIdx+dir));
  renderSecaDiet();
}

function resetApp(){
  if(!confirm('Apagar TODOS os dados do app neste aparelho e recomeçar do zero?\n\nIsto não pode ser desfeito. Se quiser guardar, exporte seus dados antes.')) return;
  if(!confirm('Tem certeza? Tudo será apagado: perfil, treinos, jejuns, peso e configurações.')) return;
  const uid = currentUser?.uid || '';
  ['apex_v2','apex_v2_'+uid,'apex_v1','apex_api','apex_api_'+uid,'apex_lang',
   'apex_date2','apex_prev2','apex_gist_token','apex_gist_token_'+uid,
   'apex_gist_id','apex_gist_id_'+uid,'apex_theme','apex_mode'].forEach(k=>{
    try { localStorage.removeItem(k); } catch(e){}
  });
  location.reload();
}

function toggleProfileDetails(){
  const list = document.getElementById('profile-details-list');
  const chev = document.getElementById('profile-details-chevron');
  if(!list) return;
  const open = list.style.display === 'none';
  list.style.display = open ? 'block' : 'none';
  if(chev) chev.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
}

function toggleSecaMeal(mi){
  if(!D.secaMealCheck) D.secaMealCheck = {};
  const key = secaDayIdx+'_'+mi;
  D.secaMealCheck[key] = !D.secaMealCheck[key];
  save();
  renderSecaDiet();
  if(D.secaMealCheck[key]) track('seca_meal_checked', {day:secaDayIdx, meal:mi});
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
  const secaDone = Object.values(D.secaLog||{}).filter(v=>v&&v.done).length;
  const fastCount = (D.fastHistory||[]).length;
  const fastComplete = (D.fastHistory||[]).filter(h=>h.complete).length;

  content.innerHTML = [
    {label:'Jejum', icon:'⏱', val:fastStreak, sub:'dias consecutivos', color:'var(--gold)'},
    {label:'Treinos logados', icon:'💪', val:woCount, sub:'sessões totais', color:'var(--green)'},
    {label:'Opus 15', icon:'⭐', val:secaDone, sub:'sessões concluídas', color:'var(--gold)'},
    {label:'Jejuns completos', icon:'✅', val:fastComplete+'/'+fastCount, sub:'meta atingida', color:'var(--green)'},
  ].map(s=>`
    <div style="display:flex;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--bdr)">
      <div style="font-size:24px">${s.icon}</div>
      <div style="flex:1">
        <div style="font-size:14px;color:var(--mid);font-weight:600">${s.label}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:2px">${s.sub}</div>
      </div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;color:${s.color};letter-spacing:.5px">${s.val}</div>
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
function saveKey(){D.apiKey=document.getElementById('api-field').value.trim();localStorage.setItem('apex_api',D.apiKey);closeSheet('api-ov');toast(tr('t_api_saved'));refreshAIBadge();}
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
