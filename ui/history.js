'use strict';
// ══════════════════════════════════
// HISTORY
// ══════════════════════════════════
function renderWorkoutHistory() {
  const list = document.getElementById('workout-history-list'); if(!list) return;

  // Treinos regulares (plano semanal)
  const regular = (D.workoutHistory||[]).map(h=>({...h, _src:'wo'}));

  // Treinos Opus 15 (secaGlobal) — converte para o mesmo formato
  const secaEntries = (D.secaGlobal||[]).map(e=>{
    const log = (D.secaLog||{})[e.key]||{};
    return {
      _src:'seca',
      ts: e.ts||log.ts||0,
      title: 'Opus 15 — Treino '+e.type,
      complete: true,
      startTs: log.startTs,
      endTs: log.endTs,
    };
  });

  const merged = [...regular, ...secaEntries]
    .filter(h=>h.ts)
    .sort((a,b)=>(b.ts||0)-(a.ts||0))
    .slice(0,40);

  if(!merged.length){
    list.innerHTML='<div class="empty">'+(lang==='pt'?'Nenhum treino registrado ainda.<br>Complete uma sessão para ver aqui.':'No workouts logged yet.')+'</div>';
    return;
  }

  list.innerHTML = merged.map(h=>{
    const d=new Date(h.ts).toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{month:'short',day:'numeric'});
    let timeStr='';
    if(h.startTs&&h.endTs){
      const durMin=Math.round((h.endTs-h.startTs)/60000);
      const dh=Math.floor(durMin/60), dm=durMin%60;
      timeStr=` · 🕐 ${fmt12(new Date(h.startTs))}–${fmt12(new Date(h.endTs))} (${dh?dh+'h ':''}${dm}min)`;
    }
    const sub = h._src==='seca'
      ? 'Opus 15'+timeStr
      : `${h.done}/${h.total} ${lang==='pt'?'exercícios':'exercises'}${h.feedback?' · '+h.feedback.slice(0,40):''}${timeStr}`;
    return `<div class="hist-row">
      <div class="hist-date">${esc(d)}</div>
      <div class="hist-content"><div class="hist-title">${esc(h.title)}</div><div class="hist-sub">${esc(sub)}</div></div>
      <div class="hist-badge" style="${esc(h.complete?'background:var(--green-bg);color:var(--green)':'background:var(--gold-bg);color:var(--gold)')}">${esc(h.complete?'OK':(lang==='pt'?'PARCIAL':'PARTIAL'))}</div>
    </div>`;
  }).join('');
}

function renderFastHistory2() {
  const list = document.getElementById('fast-history-list'); if(!list) return;
  const hist = D.fastHistory||[];
  if(!hist.length){list.innerHTML='<div class="empty">'+(lang==='pt'?'Nenhum jejum registrado ainda.':'No fasts logged yet.')+'</div>';return;}
  list.innerHTML = hist.slice(0,20).map((h,i)=>{
    const d=new Date(h.ts).toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{month:'short',day:'numeric'});
    const hours=(h.elapsed/60).toFixed(1);
    return `<div class="hist-row" onclick="openFastEditEntry(${jsVal(i)})" style="cursor:pointer">
      <div class="hist-date">${esc(d)}</div>
      <div class="hist-content"><div class="hist-title">${esc(hours)}h / ${esc(h.goal)}h</div><div class="hist-sub">${esc(h.complete?(lang==='pt'?'Completo':'Complete'):(lang==='pt'?'Parcial':'Partial'))}</div></div>
      <div class="hist-badge" style="${esc(h.complete?'background:var(--green-bg);color:var(--green)':'background:var(--gold-bg);color:var(--gold)')}">${esc(h.complete?'OK':'PARCIAL')}</div>
      <div style="margin-left:8px;color:var(--dim);font-size:14px">✎</div>
    </div>`;
  }).join('');
}
