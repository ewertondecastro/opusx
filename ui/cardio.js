'use strict';
// ══════════════════════════════════
// Contexto de treino para a IA, cartão de exercício do plano próprio e registro da sessão.
// (Stamina e cardio ficam em ui/stamina.js.)
// ══════════════════════════════════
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
    chips.innerHTML = qs.map(q=>`<button type="button" class="qchip" onclick="askExChip(this)">${esc(q)}</button>`).join('');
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
    const reply=(await askClaude({system:sys,messages:[{role:'user',content:msg}]})).text;
    const d=document.getElementById('askex-typing'); if(d) d.remove();
    appendAiMsg(feed,'bot',reply);
  }catch(e){
    const d=document.getElementById('askex-typing'); if(d) d.remove();
    appendAiMsg(feed,'bot',aiErrorText(e));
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
    <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:3px">🔥 Aquecimento</div>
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
    <button onclick="setExPref(${jsArg(enc)},'more')" style="flex:1;padding:8px;background:${esc(on('more')?'var(--gold)':'var(--s2)')};border:1px solid ${esc(on('more')?'var(--gold)':'var(--bdr)')};border-radius:6px;color:${esc(on('more')?'var(--gold-ink)':'var(--mid)')};font-size:12px;font-weight:700;cursor:pointer">⭐ Quero mais</button>
    <button onclick="setExPref(${jsArg(enc)},'less')" style="flex:1;padding:8px;background:${esc(on('less')?'var(--red)':'var(--s2)')};border:1px solid ${esc(on('less')?'var(--red)':'var(--bdr)')};border-radius:6px;color:${esc(on('less')?'#fff':'var(--mid)')};font-size:12px;font-weight:700;cursor:pointer">⬇️ Quero menos</button>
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
  const nSeries  = isCardio ? 0 : exSetCount(ex, rx);
  window._exMeta[exKey].nSets = nSeries;
  const block = (typeof limitBannerHTML==='function') ? limitBannerHTML(ex.name, 'cu', exKey) : '';
  const restSecs = parseRestSecs(ex.rest);
  window._exMeta[exKey].restSecs = restSecs;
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
      <div style="font-size:12px;color:var(--dim);margin-top:8px">Marque no ✓ ao lado quando terminar.</div>
    </div>`;
  } else {
    const seriesRows = Array.from({length:nSeries},(_,sx)=>seriesRowHTML({
      exKey, idx:sx, total:nSeries, timed:isTimed, restSecs, ck:'cu_'+exKey+'_'+sx,
      // alvo da prescrição tem prioridade sobre "igual à última vez"
      tReps:(rx && rx.repsTarget) ? String(rx.repsTarget) : (lastSeries?.[sx]?.reps || ''),
      tLoad:(rx && rx.load!=null) ? String(rx.load) : (lastSeries?.[sx]?.load || ''),
      repsPh:(ex.reps||'').split(/[-–]/)[0].trim()||'10',
    })).join('');
    const noteTxt = ex.notes || (ex.load ? 'Carga sugerida: '+ex.load : '');
    const noteLbl = ex.notes ? (lang==='pt'?'EXECUÇÃO':'EXECUTION') : (lang==='pt'?'NOTA':'NOTE');
    // sem prescrição (faixa não numérica): só a última carga e o RIR em 1 toque
    const suggestBox = (()=>{
      if(isTimed) return '';
      const loads = (lastSeries||[]).filter(Boolean).map(s2=>s2.load).filter(Boolean);
      const pr = (D.prByName||{})[exNameNorm(ex.name)];
      return `<div style="padding:10px 14px;border-top:1px solid var(--bdr);background:rgba(201,169,110,.06)">
        ${loads.length?`<div style="font-size:12px;color:var(--mid)">Última vez: <strong style="color:var(--text)">${esc(loads.join(' / '))} ${esc(loadUnit())}</strong>${pr?` · recorde ${esc(pr.load)} ${esc(loadUnit())}`:''}.</div>`:''}
        ${rirButtonsHTML(ex.name)}
      </div>`;
    })();
    body = `${block}${rx ? rxBoxHTML(rx, ex, exKey) : ''}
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
    <button type="button" class="skip-btn" onclick="openSkipModal('exercise',${jsArg(ex.name)},'cu',${jsArg(exKey)})">Hoje não dá</button>
  </div>`;

  return `<div class="ex-row${esc(exDone?' done-ex':'')}" id="exrow-${esc(exKey)}">
    <div class="ex-top" style="cursor:pointer" onclick="toggleWoExpand(${jsArg(exKey)})">
      <button type="button" aria-label="Marcar exercício como feito" aria-pressed="${exDone?'true':'false'}" class="ex-checkbox${esc(exDone?' done':'')}" onclick="event.stopPropagation();cuToggleEx(${jsArg(exKey)},this,${jsArg('exrow-'+exKey)},${jsVal(s.id)})">
        <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
      </button>
      ${exThumb(ex.name)}
      <div class="ex-info">
        <div class="ex-name">${esc(ex.name)}${ex._substituted?` <span style="color:var(--gold);font-size:12px;font-weight:700;letter-spacing:.5px">↔ SUB</span>`:''}</div>
        <div class="ex-detail">${esc(ex.sets)}×${esc(ex.reps)}${esc(ex.rest?' · '+ex.rest:'')}${(!isTimed&&!isCardio&&ex.load&&!rx)?' · <span style="color:var(--gold)">'+esc(ex.load)+'</span>':''}</div>
        ${rx?`<div style="margin-top:3px;font-size:12px;font-weight:800;color:${esc((RX_STYLE[rx.action]||{}).color||'var(--gold)')}">${esc(rxShort(rx))}</div>`:''}
        ${lastBadge?`<div style="margin-top:2px;font-size:12px;color:var(--dim)">${esc(lastBadge)}</div>`:''}
      </div>
      <div class="ex-actions" onclick="event.stopPropagation()">
        <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${esc(ytQuery)}" target="_blank">
          <svg viewBox="0 0 24 24"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>YT
        </a>
        ${hasMuscle?`<button type="button" class="ex-yt-btn" onclick="openAlternatives(${jsArg(altName)},'cu',${jsArg(exKey)})" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer">ALT</button>`:''}
        <button type="button" class="ex-yt-btn" onclick="askExercise(${jsArg(exKey)})" style="background:rgba(82,137,201,.14);border-color:rgba(82,137,201,.3);color:var(--blue);cursor:pointer" title="Perguntar à IA sobre este exercício">🤖</button>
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
  el.classList.toggle('done', D.exChecked[exKey]); el.setAttribute('aria-pressed', D.exChecked[exKey]?'true':'false');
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
        if(typeof logCardio==='function') logCardio('Zona 2 (no treino)', mm, 'z2');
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

async function logCustomSession(sid){
  const s = findCuSession(sid);
  if(!s) return;
  const sfEl = document.getElementById('cu-sfb-'+sid);
  if(sfEl){ if(!D.sessionFeedback) D.sessionFeedback={}; D.sessionFeedback['cu_'+sid+'_fb'] = sfEl.value; }
  // na versão mínima do dia valem só os primeiros exercícios: fechar esses é treino completo
  const base = (typeof baseSessionToday==='function') ? baseSessionToday() : null;
  const minimal = (typeof dayMode==='function' && dayMode()==='min' && !!base && String(base.id)===String(sid));
  const exs = minimal ? (s.exercises||[]).slice(0, MINIMAL_EXERCISES) : (s.exercises||[]);
  const total = exs.length;
  const done = exs.filter((_,i)=>(D.exChecked||{})['cu_'+sid+'_ex_'+i]).length;
  let reason = null;
  if(done<total){
    reason = await askPartialReason(done, total);
    if(!reason || reason==='keep') return;
    recordPartialExercises(exs.map((_,i)=>'cu_'+sid+'_ex_'+i), reason);
  }
  track('workout_logged', {day:'cu_'+sid, done, total, complete:done===total});
  const startTs = (D.customStart||{})[sid+'_'+TODAY] || null;
  if(!D.workoutHistory) D.workoutHistory=[];
  D.workoutHistory.unshift({
    date:TODAY, ts:Date.now(), day:'cu_'+sid,
    title:s.name, done, total, complete:done===total,
    partial: done<total, reason: reason||undefined, minimal: minimal||undefined,
    feedback:(D.sessionFeedback||{})['cu_'+sid+'_fb']||'',
    startTs:startTs, endTs:Date.now()
  });
  D.workoutHistory = D.workoutHistory.slice(0,60);
  save();
  if(reason) partialToast(reason); else toast(minimal ? 'Versão mínima registrada. Conta como dia ativo.' : (typeof tr==='function'?tr('t_wo_logged'):'Treino registrado ✓'));
  if(typeof renderWorkoutHistory==='function') renderWorkoutHistory();
  if(typeof initHome==='function') initHome();
  refreshCustomProgress(sid);
  if(reason && typeof refreshWorkoutViews==='function') refreshWorkoutViews();
}
