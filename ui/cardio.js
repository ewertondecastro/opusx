'use strict';
// ══════════════════════════════════
// 🚴 CARDIO DIÁRIO
// ══════════════════════════════════
const CARDIO_TYPES=['🚶 Esteira inclinada','🚴 Bike','🚣 Remo','🌀 Elíptico','🏃 Outro'];
let _cardioType = CARDIO_TYPES[0];
function cardioGoal(){ return D.cardioGoal||15; }
function cardioTodayMins(){ return (D.cardioLog||[]).filter(c=>c.date===TODAY).reduce((a,c)=>a+(c.mins||0),0); }
function cardioStreak(){
  const goal=cardioGoal(); const by={};
  (D.cardioLog||[]).forEach(c=>{ by[c.date]=(by[c.date]||0)+(c.mins||0); });
  let streak=0, d=new Date();
  for(let i=0;i<400;i++){
    const key=isoDate(d); const met=(by[key]||0)>=goal;
    if(met) streak++;
    else if(i>0) break; // dia passado sem bater → para
    d.setDate(d.getDate()-1);
  }
  return streak;
}
function renderCardioToday(){
  const el=document.getElementById('cardio-today'); if(!el) return;
  const goal=cardioGoal(), mins=cardioTodayMins();
  const pct=Math.min(100,Math.round(mins/goal*100)), streak=cardioStreak(), met=mins>=goal;
  el.innerHTML=`<div style="margin:0 14px 12px;padding:14px;background:${esc(met?'rgba(82,168,120,.08)':'var(--s1)')};border:1px solid ${esc(met?'rgba(82,168,120,.35)':'var(--bdr)')};border-radius:var(--r)">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${esc(met?'var(--green)':'var(--gold)')};font-weight:800">🚴 Cardio de hoje${esc(met?' · feito ✓':'')}</div>
      ${streak>0?`<div style="font-size:12px;color:var(--gold);font-weight:700">🔥 ${esc(streak)} ${esc(streak>1?'dias':'dia')}</div>`:''}
    </div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:var(--text);line-height:1">${esc(mins)} <span style="font-size:15px;color:var(--mid)">/ ${esc(goal)} min</span> <span onclick="editCardioGoal()" style="font-size:12px;color:var(--gold);cursor:pointer;margin-left:4px">✎</span></div>
    <div style="height:8px;background:var(--s2);border-radius:5px;overflow:hidden;margin:8px 0"><div style="height:100%;width:${esc(pct)}%;background:${esc(met?'var(--green)':'var(--gold)')};transition:width .3s"></div></div>
    <div id="cardio-timer-line" style="font-size:12px;color:var(--gold);text-align:center;min-height:16px;margin-bottom:6px"></div>
    <div style="display:flex;gap:6px">
      <button onclick="startCardioTimer()" style="flex:1;padding:11px;background:var(--gold);color:var(--gold-ink);border:none;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer">▶ Cronômetro ${esc(goal)} min</button>
      <button onclick="openCardioLog()" style="flex:1;padding:11px;background:var(--s2);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-size:12px;font-weight:700;cursor:pointer">✎ Registrar minutos</button>
    </div>
    <div style="font-size:10px;color:var(--dim);margin-top:8px">Baixo impacto pro joelho: bike, remo, elíptico ou esteira inclinada. Zona 2, depois da musculação.</div>
  </div>`;
}
function logCardio(type, mins){
  mins=parseInt(mins)||0; if(mins<=0) return;
  if(!D.cardioLog) D.cardioLog=[];
  D.cardioLog.push({date:TODAY, type:type||'Cardio', mins:mins, ts:Date.now()});
  if(D.cardioLog.length>400) D.cardioLog=D.cardioLog.slice(-400);
  save();
  renderCardioToday();
}
function editCardioGoal(){
  const v=prompt('Meta de cardio por dia (minutos):', String(cardioGoal()));
  if(v==null) return; const n=parseInt(v); if(isNaN(n)||n<=0){ toast('Valor inválido'); return; }
  D.cardioGoal=n; save(); renderCardioToday(); toast('Meta de cardio: '+n+' min/dia ✓');
}
function openCardioLog(){
  _cardioType=CARDIO_TYPES[0];
  const wrap=document.getElementById('cardio-type-chips');
  if(wrap){
    wrap.innerHTML=CARDIO_TYPES.map((t,i)=>`<div class="cardio-chip" data-i="${esc(i)}" onclick="selCardioType(${jsVal(i)},this)" style="padding:8px 12px;background:${esc(i===0?'var(--gold)':'var(--s2)')};border:1px solid ${esc(i===0?'var(--gold)':'var(--bdr)')};border-radius:20px;font-size:12px;font-weight:700;color:${esc(i===0?'var(--gold-ink)':'var(--mid)')};cursor:pointer">${esc(t)}</div>`).join('');
  }
  const mi=document.getElementById('cardio-mins'); if(mi) mi.value=Math.max(1,cardioGoal());
  openSheet('cardio-ov');
}
function selCardioType(i,el){
  _cardioType=CARDIO_TYPES[i];
  document.querySelectorAll('#cardio-type-chips .cardio-chip').forEach(c=>{ const on=c===el; c.style.background=on?'var(--gold)':'var(--s2)'; c.style.color=on?'var(--gold-ink)':'var(--mid)'; c.style.borderColor=on?'var(--gold)':'var(--bdr)'; });
}
function saveCardioLog(){
  const mins=parseInt((document.getElementById('cardio-mins')||{}).value)||0;
  if(mins<=0){ toast('Informe os minutos'); return; }
  logCardio(_cardioType, mins);
  closeSheet('cardio-ov');
  toast(mins+' min de cardio registrados ✓');
}
let _cardioTimer=null, _cardioLeft=0;
function startCardioTimer(){
  const line=document.getElementById('cardio-timer-line');
  if(_cardioTimer){ clearInterval(_cardioTimer); _cardioTimer=null; if(line) line.textContent=''; toast('Cronômetro parado'); return; }
  const goal=cardioGoal(); _cardioLeft=goal*60;
  const tick=()=>{
    if(_cardioLeft<=0){
      clearInterval(_cardioTimer); _cardioTimer=null;
      if(line) line.textContent='';
      logCardio('Cardio', goal);
      try{ if(navigator.vibrate) navigator.vibrate([120,60,120]); }catch(e){}
      toast('Cardio de '+goal+' min concluído 🎉');
      return;
    }
    const m=Math.floor(_cardioLeft/60), s=_cardioLeft%60;
    if(line) line.textContent='⏱️ '+m+':'+(s<10?'0':'')+s+' — toque de novo pra parar';
    _cardioLeft--;
  };
  tick(); _cardioTimer=setInterval(tick,1000);
}

// resumo do que o usuário treinou recentemente (para a IA montar com contexto)
function recentTrainingText(){
  const parts=[];
  const hist=(D.workoutHistory||[]).slice(0,5).map(h=>{
    let d=''; try{ d=new Date(h.ts).toLocaleDateString('pt-BR',{day:'numeric',month:'short'}); }catch(e){}
    return `${d}: ${h.title||'treino'} (${h.done||0}/${h.total||0})`;
  });
  if(hist.length) parts.push('Últimos treinos: '+hist.join(' | '));
  const byName=D.loadByName||{};
  const recent=Object.keys(byName).map(k=>({k,ts:byName[k].ts||0,series:byName[k].series}))
    .sort((a,b)=>b.ts-a.ts).slice(0,12)
    .map(x=>{ const l=(x.series||[]).filter(Boolean).map(s=>s.load).filter(Boolean); return x.k+(l.length?' ('+l[l.length-1]+'lb)':''); });
  if(recent.length) parts.push('Exercícios recentes e última carga: '+recent.join('; '));
  return parts.join('. ');
}

// texto com os exercícios do treino (para a IA saber do que o usuário fala)
function workoutContextText(dayKey){
  try{
    if(dayKey && dayKey.indexOf('cu_')===0){
      const sid=Number(dayKey.slice(3));
      const s=(typeof findCuSession==='function')?findCuSession(sid):null;
      if(s&&s.exercises) return s.exercises.map(e=>e.name+' ('+e.sets+'×'+e.reps+')').join('; ');
    } else {
      const plan=WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
      const s=plan&&plan[dayKey];
      if(s&&s.exercises) return s.exercises.map(e=>e.name+' ('+e.sets+'×'+e.reps+')').join('; ');
    }
  }catch(e){}
  return '';
}

// ── IA por exercício (dúvida durante as séries) ──
let _askExCtx = null;
function askExercise(exKey){
  const m = (window._exMeta||{})[exKey];
  _askExCtx = m || { name:'exercício', sets:'', reps:'', notes:'', siblings:[] };
  const t=document.getElementById('askex-title');
  if(t) t.textContent = _askExCtx.name + (_askExCtx.sets?` · ${_askExCtx.sets}×${_askExCtx.reps}`:'');
  const feed=document.getElementById('askex-feed'); if(feed) feed.innerHTML='';
  const inp=document.getElementById('askex-input'); if(inp) inp.value='';
  const chips=document.getElementById('askex-chips');
  if(chips){
    const qs=['Como é a execução certa?','Tô sentindo no lugar errado','Posso trocar por outro?','Qual carga começar?'];
    chips.innerHTML = qs.map(q=>`<div class="qchip" onclick="askExChip(this)">${esc(q)}</div>`).join('');
  }
  openSheet('askex-ov');
  setTimeout(()=>{ const i=document.getElementById('askex-input'); if(i) i.focus(); },150);
}
function askExChip(el){ const i=document.getElementById('askex-input'); if(i){ i.value=el.textContent; sendAskEx(); } }
async function sendAskEx(){
  const inp=document.getElementById('askex-input'); if(!inp) return;
  const msg=inp.value.trim(); if(!msg) return;
  const feed='askex-feed';
  const ex=_askExCtx||{};
  if(!D.apiKey){
    inp.value='';
    appendAiMsg(feed,'user',msg);
    appendAiMsg(feed,'bot','💡 '+_coachFallback(msg,'trainer')+'\n\n*Ative a IA (✨ no topo) para respostas específicas deste exercício.*');
    return;
  }
  inp.value='';
  appendAiMsg(feed,'user',msg);
  showTypingInFeed(feed,'askex-typing');
  const ispt=lang==='pt';
  const sys = `${TRAINER_SYSTEM(ispt)}

EXERCÍCIO EM FOCO AGORA: ${ex.name} (${ex.sets}×${ex.reps}).${ex.notes?' Execução sugerida: '+ex.notes+'.':''}
OUTROS EXERCÍCIOS DO TREINO DE HOJE: ${(ex.siblings||[]).join('; ')||'—'}.
${ex.target?'PRESCRIÇÃO DO MOTOR DE PROGRESSÃO PARA HOJE: '+ex.target+'. Respeite essa prescrição (dupla progressão) ao orientar carga e reps.':''}
${(typeof progHistoryText==='function')?progHistoryText(ex.name):''}
O usuário está no meio do treino. Responda curto e prático (2 a 5 frases) sobre ESTE exercício ou o treino de hoje. Se ele disser "esse exercício", é o em foco.`;
  try{
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:500,system:sys,messages:[{role:'user',content:msg}]})});
    const data=await res.json();
    const d=document.getElementById('askex-typing'); if(d) d.remove();
    appendAiMsg(feed,'bot',data.content?.[0]?.text||'Erro.');
  }catch(e){
    const d=document.getElementById('askex-typing'); if(d) d.remove();
    appendAiMsg(feed,'bot',ispt?'Erro de conexão.':'Connection error.');
  }
}

// miniatura do exercício (tile colorido por grupo muscular) — estilo Fitbod, sem fotos
function exThumb(name){
  const m = (typeof muscleOf==='function') ? muscleOf(name) : null;
  const isCardio = /caminhada|bike|remo|el[íi]ptico|intervalado|corrida|\bcardio\b|esteira|panturrilha/i.test(name||'');
  let col = '#C9A96E';
  if(['costas','biceps','gluteo','posterior'].includes(m)) col='#B5786A';
  else if(['quadriceps','panturrilha'].includes(m)) col='#6E9E9E';
  const cardioIcon='<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>';
  const liftIcon='<path d="M6.5 6.5h11M6.5 17.5h11M3 12h18M7 3l1 4M16 3l1 4M7 21l1-4M16 21l1-4"/>';
  const icon = (/caminhada|bike|remo|el[íi]ptico|intervalado|corrida|\bcardio\b|esteira/i.test(name||'')) ? cardioIcon : liftIcon;
  return `<div style="width:46px;height:46px;border-radius:11px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg, ${esc(col)}30, ${esc(col)}0d);border:1px solid ${esc(col)}45">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${esc(col)}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>
  </div>`;
}

// Render rico de exercício do plano custom — séries/cargas + substitutos, igual ao Opus 15
// Sugestão de aquecimento a partir da carga de trabalho (só quando há número).
function warmupHint(loadStr){
  if(loadStr==null) return '';
  const m=String(loadStr).replace(',','.').match(/(\d+(?:\.\d+)?)/);
  if(!m) return '';                       // carga corporal / "moderada" → sem aquecimento numérico
  const w=parseFloat(m[1]); if(!w||w<=0) return '';
  const step=w>=40?5:2.5;
  const r=x=>Math.max(step, Math.round(w*x/step)*step);
  const s1=r(.5), s2=r(.7);
  if(s2>=w) return '';                     // carga muito leve → aquecimento não agrega
  return `<div style="margin:0;padding:10px 14px;border-top:1px solid var(--bdr);background:rgba(201,169,110,.05)">
    <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:3px">🔥 Aquecimento</div>
    <div style="font-size:13px;color:var(--mid);line-height:1.5">Antes de valer: <strong style="color:var(--text)">${esc(s1)} × 8</strong> · <strong style="color:var(--text)">${esc(s2)} × 5</strong> · descanso curto. Prepara a articulação sem cansar.</div>
  </div>`;
}

// Preferência por exercício que a IA aprende (mais/menos)
function setExPref(nameEnc, p){
  const name=decodeURIComponent(nameEnc);
  const key=exNameNorm(name);
  D.exPref=D.exPref||{};
  if(D.exPref[key] && D.exPref[key].p===p){ delete D.exPref[key]; toast('Preferência removida'); }
  else { D.exPref[key]={p:p, n:name}; toast(p==='more'?'A IA vai priorizar esse ✓':'A IA vai evitar esse ✓'); }
  save();
  if(typeof refreshWorkoutViews==='function') refreshWorkoutViews();
}
function exPrefControl(name){
  const key=exNameNorm(name);
  const cur=(D.exPref||{})[key];
  const enc=encodeURIComponent(name);
  const on=p=>cur&&cur.p===p;
  return `<div style="display:flex;gap:6px;margin-top:8px">
    <button onclick="setExPref(${jsArg(enc)},'more')" style="flex:1;padding:8px;background:${esc(on('more')?'var(--gold)':'var(--s2)')};border:1px solid ${esc(on('more')?'var(--gold)':'var(--bdr)')};border-radius:6px;color:${esc(on('more')?'var(--gold-ink)':'var(--mid)')};font-size:11px;font-weight:700;cursor:pointer">⭐ Quero mais</button>
    <button onclick="setExPref(${jsArg(enc)},'less')" style="flex:1;padding:8px;background:${esc(on('less')?'var(--red)':'var(--s2)')};border:1px solid ${esc(on('less')?'var(--red)':'var(--bdr)')};border-radius:6px;color:${esc(on('less')?'#fff':'var(--mid)')};font-size:11px;font-weight:700;cursor:pointer">⬇️ Quero menos</button>
  </div>`;
}

function buildCustomExerciseHTML(s, origEx, i){
  const checked = D.exChecked||{};
  const exKey = 'cu_'+s.id+'_ex_'+i;
  const subKey = 'cu_'+exKey;                 // type 'cu' → D.exSub['cu_'+exKey]
  const woSub = (D.exSub||{})[subKey];
  const ex = woSub ? { ...origEx, name:woSub.name, notes:(woSub.detail||origEx.notes||''), _substituted:true, _origName:origEx.name } : origEx;
  window._exKeyName = window._exKeyName || {}; window._exKeyName[exKey] = ex.name;
  window._exMeta = window._exMeta || {};
  window._exMeta[exKey] = { name:ex.name, sets:ex.sets, reps:ex.reps, notes:ex.notes||'', siblings:(s.exercises||[]).map(e=>e.name+' '+e.sets+'×'+e.reps) };

  const isTimed  = isTimedEx(ex);
  const isCardio = /min/i.test(ex.reps||'');
  // 📈 prescrição de hoje (dupla progressão)
  const rx = (!isCardio && typeof prescribe==='function') ? prescribe(ex.name, ex) : null;
  if(rx) window._exMeta[exKey].target = rxShort(rx)+' — '+rx.why;
  const nSeries  = isCardio ? 0 : Math.max(1, (rx&&rx.sets) ? rx.sets : (parseInt(ex.sets)||3));
  const restSecs = parseRestSecs(ex.rest);
  const isExpanded = !!(D.woExpand||{})[exKey];

  const exAllDone = nSeries>0 && Array.from({length:nSeries},(_,sx)=>!!checked['wos_'+exKey+'_s'+sx]).every(Boolean);
  const exDone = !!checked[exKey] || exAllDone;

  // referência da última sessão (carga/reps) — posição-específica OU, se não houver,
  // a última carga usada nesse exercício em QUALQUER aba (por nome)
  const histKey = 'load_wo_'+exKey;
  const loadHistory = (D.loadHistory||{})[histKey]||[];
  const lastSeries = (loadHistory.length ? loadHistory[loadHistory.length-1]?.series : null) || lastLoadByName(ex.name);
  const lastBadge = (()=>{
    if(!lastSeries) return '';
    const parts = lastSeries.filter(Boolean).map((s2,si)=>`S${si+1}:${s2.reps?s2.reps+'×':''}${s2.load||'—'}`);
    return parts.length ? '↑ '+parts.join(' · ') : '';
  })();

  const ytQuery = encodeURIComponent(ex.name.replace(/^[A-D]\d\)\s*/,'').replace(/^🏁\s*Finalizador\s*—\s*/i,'').trim()+' execução técnica');
  const altName = (ex._substituted?ex._origName:ex.name).replace(/^[A-D]\d\)\s*/,'').replace(/^🏁\s*Finalizador\s*—\s*/i,'').trim();
  const hasMuscle = !!muscleOf(altName);

  // corpo expandível
  let body;
  if(isCardio){
    body = `<div style="padding:12px 14px;border-top:1px solid var(--bdr)">
      <div style="font-size:13px;color:var(--mid);line-height:1.6">⏱️ <strong style="color:var(--text)">${esc(ex.reps)}</strong>${ex.load?` · <span style="color:var(--gold)">${esc(ex.load)}</span>`:''}${ex.notes?`<br>${esc(ex.notes)}`:''}</div>
      <div style="font-size:11px;color:var(--dim);margin-top:8px">Marque no ✓ ao lado quando terminar.</div>
    </div>`;
  } else {
    const seriesRows = Array.from({length:nSeries},(_,sx)=>{
      const sk = 'wos_'+exKey+'_s'+sx;
      const sdone = !!checked[sk];
      const sd = (D.seriesData||{})[sk]||{};
      // alvo da prescrição tem prioridade sobre "igual à última vez"
      const refReps = (rx && rx.repsTarget) ? String(rx.repsTarget) : (lastSeries?.[sx]?.reps || '');
      const refLoad = (rx && rx.load!=null) ? String(rx.load) : (lastSeries?.[sx]?.load || '');
      const fillReps = sd.reps || refReps || '';
      const fillLoad = sd.load || refLoad || '';
      const repsHasRef = !sd.reps && refReps;
      const loadHasRef = !sd.load && refLoad;
      const ck = 'cu_'+exKey+'_'+sx;
      const repsPh = isTimed ? 'seg' : ((ex.reps||'').split(/[-–]/)[0].trim()||'10');
      return `<div id="srow-${esc(sk)}" style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--bdr);background:${esc(sdone?'rgba(82,168,120,.06)':'')}">
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;width:32px">
          <span style="font-size:10px;color:var(--dim);font-weight:700;letter-spacing:.5px">S${esc(sx+1)}</span>
          <div id="wochk-${esc(sk)}" onclick="woSeriesDone(${jsArg(sk)},${jsArg(exKey)},${jsVal(sx)},${jsVal(nSeries)})" style="width:26px;height:26px;border-radius:6px;border:1.5px solid ${esc(sdone?'var(--green)':'var(--bdr2)')};background:${esc(sdone?'var(--green)':'transparent')};display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0">
            <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${esc(sdone?'block':'none')}"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:9px;color:var(--dim);font-weight:700;letter-spacing:1px;margin-bottom:3px">${esc(isTimed?'TEMPO (seg)':'REPS')}</div>
          <input type="number" inputmode="numeric" id="woreps-${esc(sk)}" placeholder="${esc(repsPh)}" value="${esc(fillReps)}"
            style="width:${esc(isTimed?'80px':'56px')};background:var(--s2);border:1px solid ${esc(repsHasRef?'rgba(201,169,110,.35)':'var(--bdr)')};color:${esc(repsHasRef?'var(--gold)':'var(--text)')};font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center"
            onfocus="this.style.borderColor='var(--gold)';this.style.color='var(--text)'" onblur="this.style.borderColor='var(--bdr)'" onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(exKey)})">
        </div>
        ${isTimed ? '' : `<div style="flex:1;min-width:0">
          <div style="font-size:9px;color:var(--dim);font-weight:700;letter-spacing:1px;margin-bottom:3px">CARGA</div>
          <input type="text" inputmode="decimal" id="woload-${esc(sk)}" placeholder="lbs" value="${esc(fillLoad)}"
            style="width:64px;background:var(--s2);border:1px solid ${esc(loadHasRef?'rgba(201,169,110,.35)':'var(--bdr)')};color:var(--gold);font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center"
            onfocus="this.style.borderColor='var(--gold)'" onblur="this.style.borderColor='var(--bdr)'" onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(exKey)})">
        </div>`}
        <button onclick="woSeriesDone(${jsArg(sk)},${jsArg(exKey)},${jsVal(sx)},${jsVal(nSeries)},true);startRestTimer(${jsArg(ck)},${jsVal(restSecs)})"
          style="padding:8px 10px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap">✓ ${esc(restSecs>=60?Math.floor(restSecs/60)+'m':restSecs+'s')}</button>
      </div>
      <div class="rest-timer-wrap" id="timer-${esc(ck)}">
        <div class="rest-timer-num" id="timer-num-${esc(ck)}">${esc(restSecs)}</div>
        <div class="rest-timer-bar"><div class="rest-timer-fill" id="timer-bar-${esc(ck)}" style="width:100%"></div></div>
        <button class="btn-start-rest" onclick="startRestTimer(${jsArg(ck)},${jsVal(restSecs)})">RESET</button>
        <button class="btn-start-rest" onclick="stopRestTimer(${jsArg(ck)})" style="background:var(--s2);color:var(--mid);border:1px solid var(--bdr)">✕</button>
      </div>`;
    }).join('');
    const noteTxt = ex.notes || (ex.load ? 'Carga sugerida: '+ex.load : '');
    const noteLbl = ex.notes ? (lang==='pt'?'EXECUÇÃO':'EXECUTION') : (lang==='pt'?'NOTA':'NOTE');
    // Sugestão de carga: histórico do app inteiro (por nome) + como você avaliou o esforço.
    const suggestBox = (()=>{
      if(isTimed || !lastSeries) return '';
      const loads = lastSeries.filter(Boolean).map(s2=>s2.load).filter(Boolean);
      if(!loads.length) return '';
      const lastLoad = loads[loads.length-1];
      const L = parseFloat(String(lastLoad).replace(/[^0-9.]/g,''));
      const eff = (D.effortByName||{})[exNameNorm(ex.name)];
      let suggested = lastLoad, note = 'repita a carga — sem forçar';
      if(eff && !isNaN(L)){
        if(eff.r==='easy'){ suggested=(L+2.5); note='da última vez tava fácil → tente '+suggested+' lb'; }
        else if(eff.r==='hard'){ suggested=Math.max(0,L-5); note='tava difícil → alivie pra '+suggested+' lb'; }
        else { suggested=L; note='tava na medida → mantenha '+L+' lb'; }
      }
      // ☀️ prontidão do dia sobrepõe: se está fraco, não sobe carga
      const _rd = (typeof readinessToday==='function') ? readinessToday() : null;
      if(_rd==='low' && !isNaN(L)){
        if(eff && eff.r==='hard'){ suggested=Math.max(0,L-5); note='você marcou FRACO hoje → vá leve, '+suggested+' lb'; }
        else { suggested=L; note='você marcou FRACO hoje → mantenha '+L+' lb, foco na técnica'; }
      }
      const pr = (D.prByName||{})[exNameNorm(ex.name)];
      const enc = encodeURIComponent(ex.name);
      const insight = (typeof progressionInsight==='function') ? progressionInsight(ex.name) : null;
      return `<div style="padding:10px 14px;border-top:1px solid var(--bdr);background:rgba(201,169,110,.06)">
        <div style="font-size:12px;color:var(--mid)">Última vez: <strong style="color:var(--text)">${esc(loads.join(' / '))} lb</strong>${pr?` · 🏆 recorde ${esc(pr.load)} lb`:''}.</div>
        ${insight?`<div style="font-size:12px;color:${esc(insight.color)};font-weight:700;margin-top:4px;line-height:1.4">${esc(insight.msg)}</div>`:''}
        <div style="font-size:13px;color:var(--gold);font-weight:700;margin-top:2px">💡 Sugestão hoje: ${esc(suggested)} lb — ${esc(note)}.</div>
        <div style="font-size:10px;color:var(--dim);margin-top:8px;margin-bottom:4px">Como foi a carga hoje?</div>
        <div style="display:flex;gap:6px">
          <button onclick="rateEffort(${jsArg(enc)},'easy')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">😅 Fácil</button>
          <button onclick="rateEffort(${jsArg(enc)},'ok')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">👍 Na medida</button>
          <button onclick="rateEffort(${jsArg(enc)},'hard')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">🥵 Difícil</button>
        </div>
      </div>`;
    })();
    body = `${rx ? rxBoxHTML(rx, ex, exKey) : ''}
      ${warmupHint((rx&&rx.load!=null) ? rx.load : (ex.load || (lastSeries&&lastSeries[0]&&lastSeries[0].load)))}
      <div style="background:var(--s1);border-top:1px solid var(--bdr)">${seriesRows}</div>
      ${rx ? '' : suggestBox}
      ${noteTxt?`<div style="padding:10px 14px;border-top:1px solid var(--bdr)"><div class="ex-notes"><strong>${esc(noteLbl)}</strong>${esc(noteTxt)}</div></div>`:''}`;
  }

  // feedback por exercício + pular (igual Opus 15)
  const fbKey = exKey+'_fb';
  const fb = (D.exFeedback||{})[fbKey]||'';
  const exFooter = `<div style="padding:10px 14px;border-top:1px solid var(--bdr)">
    <textarea class="ex-feedback-input" id="fb-${esc(fbKey)}" placeholder="${esc(tr('feedback_ph'))}">${esc(fb)}</textarea>
    <button class="ex-feedback-save" onclick="saveExFeedback(${jsArg(fbKey)})">${esc(lang==='pt'?'SALVAR':'SAVE')}</button>
    <div style="clear:both;margin-top:8px"></div>
    ${exPrefControl(ex.name)}
    <button onclick="openSkipModal('exercise',${jsArg(ex.name)})" style="width:100%;padding:9px;background:transparent;border:1px dashed var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer;margin-top:6px">😮‍💨 Não vou fazer esse exercício</button>
  </div>`;

  return `<div class="ex-row${esc(exDone?' done-ex':'')}" id="exrow-${esc(exKey)}">
    <div class="ex-top" style="cursor:pointer" onclick="toggleWoExpand(${jsArg(exKey)})">
      <div class="ex-checkbox${esc(exDone?' done':'')}" onclick="event.stopPropagation();cuToggleEx(${jsArg(exKey)},this,${jsArg('exrow-'+exKey)},${jsVal(s.id)})">
        <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      ${exThumb(ex.name)}
      <div class="ex-info">
        <div class="ex-name">${esc(ex.name)}${ex._substituted?` <span style="color:var(--gold);font-size:10px;font-weight:700;letter-spacing:.5px">↔ SUB</span>`:''}</div>
        <div class="ex-detail">${esc(ex.sets)}×${esc(ex.reps)}${esc(ex.rest?' · '+ex.rest:'')}${(!isTimed&&!isCardio&&ex.load&&!rx)?' · <span style="color:var(--gold)">'+esc(ex.load)+'</span>':''}</div>
        ${rx?`<div style="margin-top:3px;font-size:11px;font-weight:800;color:${esc((RX_STYLE[rx.action]||{}).color||'var(--gold)')}">${esc(rxShort(rx))}</div>`:''}
        ${lastBadge?`<div style="margin-top:2px;font-size:11px;color:var(--dim)">${esc(lastBadge)}</div>`:''}
      </div>
      <div class="ex-actions" onclick="event.stopPropagation()">
        <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${esc(ytQuery)}" target="_blank">
          <svg viewBox="0 0 24 24"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>YT
        </a>
        ${hasMuscle?`<div class="ex-yt-btn" onclick="openAlternatives(${jsArg(altName)},'cu',${jsArg(exKey)})" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer">ALT</div>`:''}
        <div class="ex-yt-btn" onclick="askExercise(${jsArg(exKey)})" style="background:rgba(82,137,201,.14);border-color:rgba(82,137,201,.3);color:var(--blue);cursor:pointer" title="Perguntar à IA sobre este exercício">🤖</div>
        <div class="ex-expand-btn" id="woexp-btn-${esc(exKey)}">${esc(isExpanded?'−':'+')}</div>
      </div>
    </div>
    <div id="woexp-${esc(exKey)}" style="display:${esc(isExpanded?'block':'none')}">${body}${exFooter}</div>
  </div>`;
}

// carimbo de início da sessão custom (1ª interação do dia)
function cuMarkStart(sid){
  if(!D.customStart) D.customStart={};
  const k = sid+'_'+TODAY;
  if(!D.customStart[k]){
    D.customStart[k] = Date.now();
    save();
  }
  const slot = document.getElementById('cu-start-'+sid);
  if(slot && !slot.innerHTML){
    slot.innerHTML = `🕐 ${esc(lang==='pt'?'Iniciado às':'Started at')} <strong style="color:var(--text)">${esc(fmt12(new Date(D.customStart[k])))}</strong>`;
  }
}

// check de exercício do plano custom + atualização de progresso ao vivo
function cuToggleEx(exKey, el, rowId, sid){
  if(!D.exChecked) D.exChecked={};
  D.exChecked[exKey] = !D.exChecked[exKey];
  el.classList.toggle('done', D.exChecked[exKey]);
  const row = document.getElementById(rowId);
  if(row) row.classList.toggle('done-ex', D.exChecked[exKey]);
  if(D.exChecked[exKey]) cuMarkStart(sid);
  // se for um exercício de cardio marcado como feito → conta na meta de cardio (1x)
  if(D.exChecked[exKey]){
    const s2 = (typeof findCuSession==='function') ? findCuSession(sid) : null;
    const idx = parseInt(exKey.split('_ex_')[1]);
    const cex = s2 && s2.exercises && s2.exercises[idx];
    if(cex && /min/i.test(cex.reps||'')){
      const gk = 'cardio_'+exKey+'_'+TODAY;
      if(!D.cardioLoggedKeys) D.cardioLoggedKeys={};
      if(!D.cardioLoggedKeys[gk]){
        const mm = parseInt((String(cex.reps).match(/(\d+)\s*min/i)||[])[1]) || 15;
        D.cardioLoggedKeys[gk]=true;
        if(typeof logCardio==='function') logCardio('Cardio (treino)', mm);
      }
    }
  }
  save();
  refreshCustomProgress(sid);
}

// acha uma sessão pelo id — no plano custom OU no treino rápido gerado
function findCuSession(sid){
  if(D.quickWorkout && D.quickWorkout.id===sid) return D.quickWorkout;
  return ((D.customPlan||{}).sessions||[]).find(x=>x.id===sid);
}

function refreshCustomProgress(sid){
  const s = findCuSession(sid);
  if(!s) return;
  const total = (s.exercises||[]).length;
  const done = (s.exercises||[]).filter((_,i)=>(D.exChecked||{})['cu_'+sid+'_ex_'+i]).length;
  const cnt = document.getElementById('cu-cnt-'+sid);
  if(cnt) cnt.textContent = done+'/'+total;
  const bar = document.getElementById('cu-spb-'+sid);
  if(bar) bar.style.width = (total?Math.round(done/total*100):0)+'%';
}

function logCustomSession(sid){
  const s = findCuSession(sid);
  if(!s) return;
  const sfEl = document.getElementById('cu-sfb-'+sid);
  if(sfEl){ if(!D.sessionFeedback) D.sessionFeedback={}; D.sessionFeedback['cu_'+sid+'_fb'] = sfEl.value; }
  const total = (s.exercises||[]).length;
  const done = (s.exercises||[]).filter((_,i)=>(D.exChecked||{})['cu_'+sid+'_ex_'+i]).length;
  track('workout_logged', {day:'cu_'+sid, done, total, complete:done===total});
  const startTs = (D.customStart||{})[sid+'_'+TODAY] || null;
  if(!D.workoutHistory) D.workoutHistory=[];
  D.workoutHistory.unshift({
    date:TODAY, ts:Date.now(), day:'cu_'+sid,
    title:s.name, done, total, complete:done===total,
    feedback:(D.sessionFeedback||{})['cu_'+sid+'_fb']||'',
    startTs:startTs, endTs:Date.now()
  });
  D.workoutHistory = D.workoutHistory.slice(0,60);
  save();
  toast(typeof tr==='function'?tr('t_wo_logged'):'Treino registrado ✓');
  if(typeof renderWorkoutHistory==='function') renderWorkoutHistory();
  if(typeof initHome==='function') initHome();
  refreshCustomProgress(sid);
}
