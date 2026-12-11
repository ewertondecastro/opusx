'use strict';
// ══════════════════════════════════
// MONTAR TREINO POR GRUPO MUSCULAR
// ══════════════════════════════════
const MUSCLE_META = {
  peito:{lbl:'Peito'}, costas:{lbl:'Costas'}, ombro:{lbl:'Ombro'},
  biceps:{lbl:'Bíceps'}, triceps:{lbl:'Tríceps'}, quadriceps:{lbl:'Quadríceps'},
  posterior:{lbl:'Posterior'}, gluteo:{lbl:'Glúteo'}, panturrilha:{lbl:'Panturrilha'}, abdomen:{lbl:'Abdômen'}
};
const BODY_PRESETS = {
  superior:{ name:'💪 Superior', muscles:['peito','costas','ombro','triceps','biceps'] },
  inferior:{ name:'🦵 Inferior', muscles:['quadriceps','posterior','gluteo','panturrilha'] },
  push:{ name:'⬆️ Empurrar (Push)', muscles:['peito','ombro','triceps'] },
  pull:{ name:'⬇️ Puxar (Pull)', muscles:['costas','biceps'] },
  fullbody:{ name:'🏋️ Corpo Inteiro', muscles:['peito','costas','quadriceps','ombro','posterior','abdomen'] },
  core:{ name:'🔥 Abdômen / Core', muscles:['abdomen'] }
};
// exercícios que agridem o joelho (agachamento profundo, impacto, unilateral instável)
const KNEE_AVOID = ['Agachamento Livre','Agachamento no Smith','Afundo (Passada)','Agachamento Búlgaro','Step-up no Banco','Agachamento Sumô','Afundo Reverso','Búlgaro (foco glúteo)','Nórdico (Nordic Curl)','Agachamento na Parede (Wall Sit)'];

function exDefaults(m){
  if(['quadriceps','posterior','gluteo'].includes(m)) return {sets:3,reps:'12-15',rest:'60s'};
  if(['peito','costas'].includes(m)) return {sets:3,reps:'10-12',rest:'60s'};
  if(m==='panturrilha') return {sets:3,reps:'15-20',rest:'30s'};
  if(m==='abdomen') return {sets:3,reps:'15',rest:'30s'};
  return {sets:3,reps:'12-15',rest:'45s'}; // ombro, bíceps, tríceps
}
function orderedPool(m, kneeSafe){
  let pool = (MUSCLE_ALTS[m]||[]).slice();
  if(kneeSafe && ['quadriceps','posterior','gluteo'].includes(m)) pool = pool.filter(e=>!KNEE_AVOID.includes(e.name));
  // limitações do perfil são filtro rígido: o que está bloqueado nem entra no sorteio
  return filterExercises(pool, D);
}
// cardio final de 15 min (baixo impacto) — mantém o treino dentro de 1h
function _cardioFinisher(){
  const min = (typeof cardioGoal==='function') ? cardioGoal() : 15;
  return { name:'🏁 Cardio final (baixo impacto)', sets:1, reps:min+' min', rest:'—', load:'Zona 2 · bike/remo/elíptico/esteira', notes:'Fecha o treino em 1h. Zona 2 (dá pra conversar). Ao marcar como feito, já conta na sua meta de cardio.', muscle:'' };
}

let _bpSel = [];
function openBodyPart(focusAI){
  _bpSel = [];
  const wrap = document.getElementById('bp-muscle-chips');
  if(wrap){
    wrap.innerHTML = Object.keys(MUSCLE_META).map(m=>
      `<button type="button" class="bp-chip" data-m="${esc(m)}" onclick="toggleBpChip(${jsArg(m)},this)" style="padding:8px 12px;background:var(--s2);border:1px solid var(--bdr);border-radius:20px;font-size:12px;font-weight:700;color:var(--mid);cursor:pointer">${esc(MUSCLE_META[m].lbl)}</button>`
    ).join('');
  }
  // começa marcado só para quem informou limitação de joelho no perfil
  const kn = document.getElementById('bp-knee'); if(kn) kn.checked = hasLimit(D, 'knee');
  openSheet('bodypart-ov');
  // abre o teclado no campo da IA — dá pra tocar no microfone 🎤 do teclado e falar
  if(focusAI){ setTimeout(()=>{ const t=document.getElementById('bp-ai-text'); if(t) t.focus(); }, 250); }
}
function toggleBpChip(m, el){
  const i = _bpSel.indexOf(m);
  if(i>=0){ _bpSel.splice(i,1); el.style.background='var(--s2)'; el.style.color='var(--mid)'; el.style.borderColor='var(--bdr)'; }
  else { _bpSel.push(m); el.style.background='var(--gold)'; el.style.color='var(--gold-ink)'; el.style.borderColor='var(--gold)'; }
}
function generateFromChips(){
  if(!_bpSel.length){ toast('Escolha ao menos um músculo'); return; }
  generateWorkout(_bpSel.slice());
}

function generateWorkout(sel){
  const kneeSafe = (document.getElementById('bp-knee') ? document.getElementById('bp-knee').checked : hasLimit(D, 'knee'));
  let muscles, name;
  if(typeof sel==='string' && BODY_PRESETS[sel]){ muscles = BODY_PRESETS[sel].muscles.slice(); name = BODY_PRESETS[sel].name; }
  else if(Array.isArray(sel)){ muscles = sel.slice(); name = '🎯 Treino — '+muscles.map(m=>MUSCLE_META[m]?MUSCLE_META[m].lbl:m).join(', '); }
  else return;

  // força ~45 min (5–6 exercícios) pra sobrar 15 min de cardio dentro de 1h
  const TARGET = Math.min(6, Math.max(muscles.length, muscles.length<=2?5:6));
  const pools = {}; muscles.forEach(m=>{ pools[m]=orderedPool(m, kneeSafe); });
  const picks = [];
  let gi=0, guard=0;
  while(picks.length<TARGET && guard<200){
    const m = muscles[gi%muscles.length];
    if(pools[m] && pools[m].length){
      const ex = pools[m].shift();
      const d = exDefaults(m);
      picks.push({ name:ex.name, sets:d.sets, reps:d.reps, rest:d.rest, load:'', notes:ex.detail, muscle:m });
    }
    gi++; guard++;
    if(muscles.every(mm=>!pools[mm] || !pools[mm].length)) break;
  }
  if(!picks.length){ toast('Sem exercícios disponíveis'); return; }
  // cardio final de 15 min — fecha o treino em 1h e conta na meta de cardio
  picks.push(_cardioFinisher());

  const focus = muscles.map(m=>MUSCLE_META[m]?MUSCLE_META[m].lbl:m).join(' · ') + (kneeSafe?' · poupa joelho':'') + ' · +15min cardio · 1h';
  D.quickWorkout = makeSession({ id: Date.now(), name, focus, exercises:picks, ts:Date.now(), quick:true });
  save();
  closeSheet('bodypart-ov');
  renderQuickWorkout();
  goPage('workout');
  setTimeout(()=>{ const c=document.getElementById('quick-workout-section'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); }, 80);
  toast('Treino montado 🔥');
}

// mapa de palavras-chave → músculos (fallback sem IA + entendimento rápido)
function _kwToMuscles(txt){
  const t=(txt||'').toLowerCase();
  if(/upper|superior|parte de cima|tronco/.test(t)) return BODY_PRESETS.superior.muscles;
  if(/lower|inferior|\bperna|pernas|\bleg/.test(t)) return BODY_PRESETS.inferior.muscles;
  if(/push|empurr/.test(t)) return BODY_PRESETS.push.muscles;
  if(/pull|puxar|puxada/.test(t)) return BODY_PRESETS.pull.muscles;
  if(/full|corpo (inteiro|todo)|tudo/.test(t)) return BODY_PRESETS.fullbody.muscles;
  const map={peito:/peito|chest/, costas:/costas|dorsal|\bback/, ombro:/ombro|deltoid|shoulder/, biceps:/b[ií]ceps/, triceps:/tr[ií]ceps/, quadriceps:/quadr|coxa|agachament/, posterior:/posterior|isqui|femoral/, gluteo:/gl[uú]teo|bumbum/, panturrilha:/panturr|calf/, abdomen:/abd[oô]|core|barriga/};
  const found=Object.keys(map).filter(k=>map[k].test(t));
  return found.length?found:null;
}

// chip de exemplo: preenche o texto e já monta
function bpExample(txt){
  const el=document.getElementById('bp-ai-text');
  if(el) el.value=txt;
  runAIWorkout();
}

async function runAIWorkout(){
  const el=document.getElementById('bp-ai-text');
  const txt=(el?el.value:'').trim();
  if(!txt){ toast('Descreva o treino que você quer'); return; }
  const status=document.getElementById('bp-ai-status');
  const kneeSafe=(document.getElementById('bp-knee')?document.getElementById('bp-knee').checked:hasLimit(D,'knee'));

  // Sem IA → fallback por palavra-chave usando o gerador local
  if(!D.apiKey){
    const kw=_kwToMuscles(txt);
    if(kw){ generateWorkout(kw); return; }
    if(status) status.textContent='Sem IA configurada: não entendi. Use os botões abaixo ou ative sua API Key.';
    return;
  }

  const btn=document.getElementById('bp-ai-btn'); if(btn) btn.disabled=true;
  if(status) status.textContent='✨ Montando seu treino…';
  try{
    const _hist = (typeof recentTrainingText==='function') ? recentTrainingText() : '';
    const _rd = (typeof readinessToday==='function') ? readinessToday() : null;
    const _rdTxt = _rd==='low' ? 'HOJE o usuário marcou que está fraco ou cansado: reduza o volume, treino mais curto, foco em técnica e recuperação.' : _rd==='high' ? 'Hoje o usuário está bem disposto.' : '';
    const sys=`Você é um personal trainer de elite montando UM treino para HOJE. PERFIL DO USUÁRIO: ${userProfileText()}. ${_rdTxt} ${_hist?('HISTÓRICO RECENTE: '+_hist+'. Não repita à toa o mesmo grupo do último treino; se fizer sentido repetir, tudo bem. Não defina carga: o app calcula a carga de cada exercício pela progressão.'):''} REGRAS DE SEGURANÇA (obrigatórias): ${coachSafetyRules()} ${kneeSafe?'O usuário pediu para poupar o joelho neste treino: evite agachamento livre profundo, afundo, búlgaro e qualquer impacto; prefira leg press, mesa flexora, hip thrust e máquinas.':''} Respeite as prioridades do perfil. O treino cabe em 1 hora: 5 a 6 exercícios de força. Se couber, termine com um cardio leve em Zona 2 (reps "10 min" a "15 min"), sem HIIT e sem saltos. Retorne SOMENTE um JSON válido, sem markdown, neste formato exato: {"title":"título curto","focus":"grupos separados por vírgula","exercises":[{"name":"nome do exercício em português","sets":number,"reps":"faixa ex 10-12","rest":"ex 60s","notes":"uma dica curta de execução em português","muscle":"um de: peito,costas,ombro,biceps,triceps,quadriceps,posterior,gluteo,panturrilha,abdomen"}]}. Use nomes de exercícios comuns e reconhecíveis.`;
    const parsed=await askClaudeJson({system:sys,messages:[{role:'user',content:'Pedido: '+txt}],effort:'medium'});
    const exs=(parsed.exercises||[]).filter(e=>e&&e.name).map(e=>({
      name:String(e.name), sets:parseInt(e.sets)||3, reps:String(e.reps||'10-12'),
      rest:String(e.rest||'60s'), load:'', notes:String(e.notes||''), muscle:e.muscle||''
    }));
    if(!exs.length) throw new Error('vazio');
    D.quickWorkout=makeSession({ id:Date.now(), name:parsed.title||'✨ Treino IA', focus:(parsed.focus||'Personalizado')+(kneeSafe?' · poupa joelho':''), exercises:guardExercises(exs), ts:Date.now(), quick:true, ai:true });
    save();
    closeSheet('bodypart-ov');
    renderQuickWorkout();
    goPage('workout');
    setTimeout(()=>{ const c=document.getElementById('quick-workout-section'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); },80);
    toast('Treino montado pela IA 🔥');
  }catch(e){
    console.warn('[ai-workout]',e);
    const kw=_kwToMuscles(txt);
    if(kw){ generateWorkout(kw); if(isAiError(e)) toast(aiErrorText(e)); }
    else if(status) status.textContent=isAiError(e)?aiErrorText(e):'Não consegui montar. Descreva de outro jeito ou use os botões abaixo.';
  }finally{ const b=document.getElementById('bp-ai-btn'); if(b) b.disabled=false; }
}

async function discardQuickWorkout(){
  if(!(await uiConfirm('Descartar este treino montado?', {title:'Descartar treino', ok:'Descartar', cancel:'Manter', danger:true}))) return;
  D.quickWorkout = null; save(); renderQuickWorkout();
  toast('Treino descartado');
}

function renderQuickWorkout(){
  const sec = document.getElementById('quick-workout-section');
  if(!sec) return;
  const qw = D.quickWorkout;
  if(!qw){ sec.innerHTML=''; return; }
  const total=(qw.exercises||[]).length;
  const done=(qw.exercises||[]).filter((_,ei)=>(D.exChecked||{})['cu_'+qw.id+'_ex_'+ei]).length;
  const progPct=total?Math.round(done/total*100):0;
  const ckey='cu_'+qw.id;
  const sfb=(D.sessionFeedback||{})['cu_'+qw.id+'_fb']||'';
  const st=(D.customStart||{})[qw.id+'_'+TODAY];
  sec.innerHTML = `
  <div id="cs-card-${esc(qw.id)}" style="margin:0 14px 16px;background:var(--s1);border:1px solid var(--gold);border-radius:var(--r);overflow:hidden;box-shadow:0 0 0 1px rgba(201,169,110,.15)">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:linear-gradient(135deg,var(--gold-bg),var(--s2));border-bottom:1px solid var(--bdr)">
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800">Treino de hoje · montado</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:var(--text);letter-spacing:.5px">${esc(qw.name)}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:2px">${esc(qw.focus)} · ${esc(total)} exercícios</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px">
        <span class="badge badge-gold" id="cu-cnt-${esc(qw.id)}" style="white-space:nowrap">${esc(done)}/${esc(total)}</span>
        <button onclick="toggleQuickWorkout(event)" style="background:transparent;border:1px solid var(--bdr2);border-radius:6px;color:var(--dim);font-size:13px;font-weight:700;padding:6px 10px;cursor:pointer">${esc(D.qwCollapsed?'+':'−')}</button>
      </div>
    </div>
    <div style="height:4px;background:var(--s2)"><div id="cu-spb-${esc(qw.id)}" style="height:100%;width:${esc(progPct)}%;background:var(--gold);transition:width .3s"></div></div>
    ${D.qwCollapsed ? `<div style="padding:11px 16px;display:flex;align-items:center;justify-content:space-between">
      <span onclick="toggleQuickWorkout(event)" style="font-size:12px;color:var(--gold);font-weight:700;cursor:pointer">Abrir treino ›</span>
      <span onclick="discardQuickWorkout()" style="font-size:12px;color:var(--dim);cursor:pointer">descartar</span>
    </div>` : `
    ${typeof rxSessionSummary==='function' ? rxSessionSummary(qw.exercises) : ''}
    ${(qw.exercises||[]).map((ex,ei)=>buildCustomExerciseHTML(qw, ex, ei)).join('')}
    <div style="padding:10px 14px 0">
      <button onclick="openAddEx({t:'quick'}, 'Adicionar a este treino montado.')" style="width:100%;padding:12px;background:var(--gold-bg);border:1px dashed rgba(201,169,110,.45);border-radius:10px;color:var(--gold);font-size:13px;font-weight:700;letter-spacing:.5px;cursor:pointer">+ Adicionar exercício</button>
    </div>
    <div style="padding:12px 14px;border-top:1px solid var(--bdr)">
      <textarea id="cu-sfb-${esc(qw.id)}" placeholder="${esc(tr('session_fb_ph'))}" style="width:100%;background:var(--s2);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-size:13px;padding:10px;min-height:54px;outline:none;resize:vertical;box-sizing:border-box">${esc(sfb)}</textarea>
      <button onclick="logCustomSession(${jsVal(qw.id)})" class="btn btn-gold btn-full" style="padding:13px;margin-top:10px">${esc(tr('log_session_btn'))}</button>
      <div id="cu-start-${esc(qw.id)}" style="margin-top:8px;text-align:center;font-size:12px;color:var(--mid)">${st?`🕐 ${esc(lang==='pt'?'Iniciado às':'Started at')} <strong style="color:var(--text)">${esc(fmt12(new Date(st)))}</strong>`:''}</div>
    </div>
    <div class="ai-chat-wrap" style="margin:0 14px 14px">
      <div class="ai-chat-hd"><div class="ai-chat-label">${esc(tr('wo_ai_label'))}</div><div class="ai-chat-mode">Online</div></div>
      <div class="quick-chips">${['wo_qr1','wo_qr2','wo_qr3','wo_qr4'].map(k=>`<button type="button" class="qchip" onclick="woQuick(this,${jsArg(ckey)})">${esc(tr(k))}</button>`).join('')}</div>
      <div class="ai-chat-feed" id="wo-feed-${esc(ckey)}" style="max-height:250px"></div>
      <div class="ai-chat-input-row">
        <input class="ai-input" id="wo-input-${esc(ckey)}" type="text" placeholder="${esc(lang==='pt'?'Pergunte ao seu personal…':'Ask your trainer…')}" onkeydown="if(event.key==='Enter')sendWoMsg(${jsArg(ckey)})">
        <button aria-label="Enviar pergunta" class="ai-send-btn" onclick="sendWoMsg(${jsArg(ckey)})"><svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
    <div style="padding:0 16px 14px;text-align:right"><span onclick="discardQuickWorkout()" style="font-size:12px;color:var(--dim);cursor:pointer">descartar este treino</span></div>`}
  </div>`;
}
// ✕ fecha o card do treino montado sem apagar nada
function toggleQuickWorkout(e){
  if(e&&e.stopPropagation) e.stopPropagation();
  D.qwCollapsed = !D.qwCollapsed; save(); renderQuickWorkout();
}

function renderCustomPlan(){
  const sec = document.getElementById('custom-plan-section');
  if(!sec) return;
  const sessions = D.customPlan.sessions || [];
  if(!sessions.length){
    sec.innerHTML = `
      <div style="text-align:center;padding:40px 20px">
        <div style="font-size:48px;margin-bottom:12px">🏗️</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text);letter-spacing:.5px;margin-bottom:8px">CRIE SEU TREINO</div>
        <div style="font-size:14px;color:var(--dim);line-height:1.6;max-width:280px;margin:0 auto 24px">Monte suas sessões com os exercícios, séries e cargas que você escolher.</div>
        <button onclick="loadBurnPlan()" class="btn btn-gold btn-full" style="padding:14px;max-width:320px;margin:0 auto 10px">🔥 CARREGAR PLANO QUEIMA 60</button>
        <div style="font-size:12px;color:var(--dim);margin-bottom:18px">Força + cárdio em 1h · 3 sessões prontas · adaptado p/ joelho</div>
        <button onclick="openNewSession()" class="btn btn-outline" style="padding:12px 28px">+ Criar sessão do zero</button>
      </div>`;
    return;
  }
  const today = getTodayKey();
  const sch = D.customPlan.schedule || {};
  const hasSchedule = Object.keys(sch).length > 0;
  const todaySess = getCustomTodaySession(); // sessão | 'rest' | null | undefined

  // ── Card HOJE ──
  let heroInner;
  if(todaySess && todaySess!=='rest'){
    heroInner = `<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:4px">${esc(WEEKDAY_PT[today])} · Hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text);letter-spacing:.5px;line-height:1.05">${esc(todaySess.name)}</div>
      <div style="font-size:12px;color:var(--mid);margin-top:4px">${esc(todaySess.focus||'')}${esc(todaySess.focus?' · ':'')}${esc((todaySess.exercises||[]).length)} exercícios</div>
      <button onclick="scrollToEl(${jsArg('cs-card-'+todaySess.id)})" class="btn btn-gold btn-full" style="padding:12px;margin-top:12px">VER TREINO DE HOJE ↓</button>`;
  } else if(hasSchedule){
    heroInner = `<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:4px">${esc(WEEKDAY_PT[today])} · Hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text);letter-spacing:.5px">😴 Descanso</div>
      <div style="font-size:12px;color:var(--mid);margin-top:4px">Recuperação ativa: caminhada leve, hidratação e sono.</div>`;
  } else {
    heroInner = `<div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:4px">Sem dias definidos</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text);letter-spacing:.5px">Defina seu cronograma</div>
      <div style="font-size:12px;color:var(--mid);margin-top:4px">Diga qual treino fazer em cada dia da semana e o app cuida do resto.</div>
      <button onclick="openSchedule()" class="btn btn-gold btn-full" style="padding:12px;margin-top:12px">🗓️ DEFINIR DIAS DA SEMANA</button>`;
  }
  const hero = `<div style="margin:0 14px 10px;padding:16px;background:linear-gradient(135deg,var(--gold-bg),var(--s1));border:1px solid rgba(201,169,110,.35);border-radius:var(--r)">${heroInner}</div>`;

  // ── Tira da semana ──
  let strip = '';
  if(hasSchedule){
    strip = `<div onclick="openSchedule()" style="display:flex;gap:5px;margin:0 14px 4px;cursor:pointer">`
      + DAY_ORDER.map(day=>{
          const tag=schedTag(sch[day]); const isT=day===today;
          return `<div style="flex:1;text-align:center;padding:7px 2px;border-radius:8px;background:${esc(isT?'var(--gold)':'var(--s2)')};border:1px solid ${esc(isT?'var(--gold)':'var(--bdr)')}">
            <div style="font-size:12px;font-weight:800;letter-spacing:.5px;color:${esc(isT?'var(--gold-ink)':'var(--dim)')}">${esc(WEEKDAY_SHORT[day])}</div>
            <div style="font-size:12px;font-weight:700;margin-top:3px;line-height:1.2;color:${esc(isT?'var(--gold-ink)':(tag.rest?'var(--dim)':'var(--mid)'))}">${esc(tag.rest?'😴':tag.t)}</div>
          </div>`;
        }).join('')
      + `</div><div style="text-align:right;margin:0 14px 14px"><button onclick="openSchedule()" style="background:transparent;border:none;color:var(--gold);font-size:12px;font-weight:700;letter-spacing:.5px;cursor:pointer">✎ Ajustar dias</button></div>`;
  }

  sec.innerHTML = hero + strip + sessions.map((s,si)=>{
    const isToday = todaySess && todaySess!=='rest' && todaySess.id===s.id;
    const total = (s.exercises||[]).length;
    const doneCount = (s.exercises||[]).filter((_,ei)=>(D.exChecked||{})['cu_'+s.id+'_ex_'+ei]).length;
    const progPct = total?Math.round(doneCount/total*100):0;
    const ckey = 'cu_'+s.id;
    const sfb = (D.sessionFeedback||{})['cu_'+s.id+'_fb']||'';
    const openMap = D.cuOpen||{};
    const isOpen = Object.prototype.hasOwnProperty.call(openMap, s.id) ? !!openMap[s.id] : !!isToday;
    return `
    <div id="cs-card-${esc(s.id)}" style="margin:0 14px 12px;background:var(--s1);border:1px solid ${esc(isToday?'var(--gold)':'var(--bdr)')};border-radius:var(--r);overflow:hidden">
      <div onclick="toggleCuSession(${jsVal(s.id)})" style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:var(--s2);border-bottom:1px solid var(--bdr);cursor:pointer">
        <div style="flex:1;min-width:0">
          <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:var(--text);letter-spacing:.5px">${esc(s.name||'Sessão '+(si+1))}${isToday?' <span style="font-size:12px;background:var(--gold);color:var(--gold-ink);padding:2px 7px;border-radius:4px;letter-spacing:1px;margin-left:6px;vertical-align:middle">HOJE</span>':''}</div>
          <div style="font-size:12px;color:var(--dim);margin-top:2px">${esc(s.focus||'—')} · ${esc(total)} exercícios</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <span class="badge badge-gold" id="cu-cnt-${esc(s.id)}" style="white-space:nowrap">${esc(doneCount)}/${esc(total)}</span>
          <button onclick="event.stopPropagation();openEditSession(${jsVal(si)})" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:12px;font-weight:700;padding:6px 9px;cursor:pointer">✎</button>
          <button onclick="event.stopPropagation();deleteCustomSession(${jsVal(si)})" style="background:transparent;border:1px solid var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:700;padding:6px 9px;cursor:pointer">✕</button>
          <span style="color:var(--dim);font-size:13px;width:14px;text-align:center">${esc(isOpen?'▾':'▸')}</span>
        </div>
      </div>
      <div style="height:4px;background:var(--s2)"><div id="cu-spb-${esc(s.id)}" style="height:100%;width:${esc(progPct)}%;background:var(--gold);transition:width .3s"></div></div>
      ${isOpen ? `
      ${typeof rxSessionSummary==='function' ? rxSessionSummary(s.exercises) : ''}
      ${(s.exercises||[]).map((ex,ei)=>buildCustomExerciseHTML(s, ex, ei)).join('')}
      <div style="padding:10px 14px 0">
        <button onclick="quickAddExercise(${jsVal(si)})" style="width:100%;padding:12px;background:var(--gold-bg);border:1px dashed rgba(201,169,110,.45);border-radius:10px;color:var(--gold);font-size:13px;font-weight:700;letter-spacing:.5px;cursor:pointer">+ Adicionar exercício</button>
      </div>
      <div style="padding:12px 14px;border-top:1px solid var(--bdr)">
        <textarea id="cu-sfb-${esc(s.id)}" placeholder="${esc(tr('session_fb_ph'))}" style="width:100%;background:var(--s2);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-size:13px;padding:10px;min-height:54px;outline:none;resize:vertical;box-sizing:border-box">${esc(sfb)}</textarea>
        <button onclick="logCustomSession(${jsVal(s.id)})" class="btn btn-gold btn-full" style="padding:13px;margin-top:10px">${esc(tr('log_session_btn'))}</button>
        <div id="cu-start-${esc(s.id)}" style="margin-top:8px;text-align:center;font-size:12px;color:var(--mid)">${(()=>{const st=(D.customStart||{})[s.id+'_'+TODAY];return st?`🕐 ${esc(lang==='pt'?'Iniciado às':'Started at')} <strong style="color:var(--text)">${esc(fmt12(new Date(st)))}</strong>`:'';})()}</div>
      </div>
      <div class="ai-chat-wrap" style="margin:0 14px 14px">
        <div class="ai-chat-hd">
          <div class="ai-chat-label">${esc(tr('wo_ai_label'))}</div>
          <div class="ai-chat-mode">Online</div>
        </div>
        <div class="quick-chips">
          ${['wo_qr1','wo_qr2','wo_qr3','wo_qr4'].map(k=>`<button type="button" class="qchip" onclick="woQuick(this,${jsArg(ckey)})">${esc(tr(k))}</button>`).join('')}
        </div>
        <div class="ai-chat-feed" id="wo-feed-${esc(ckey)}" style="max-height:250px"></div>
        <div class="ai-chat-input-row">
          <input class="ai-input" id="wo-input-${esc(ckey)}" type="text" placeholder="${esc(lang==='pt'?'Pergunte ao seu personal…':'Ask your trainer…')}" onkeydown="if(event.key==='Enter')sendWoMsg(${jsArg(ckey)})">
          <button aria-label="Enviar pergunta" class="ai-send-btn" onclick="sendWoMsg(${jsArg(ckey)})"><svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
        </div>
      </div>` : ''}
    </div>`;}).join('')
  + `<div style="padding:0 14px 20px">
      <button onclick="openSchedule()" class="btn btn-outline btn-full" style="padding:13px;margin-bottom:8px">🗓️ Definir dias da semana</button>
      <button onclick="openNewSession()" class="btn btn-outline btn-full" style="padding:13px;margin-bottom:8px">+ NOVA SESSÃO</button>
      <button onclick="loadBurnPlan()" class="btn btn-outline btn-full" style="padding:13px;font-size:12px;opacity:.85">🔥 Recarregar plano Queima 60</button>
    </div>`;
}

// ── PRESET: Plano "Queima 60" — força + cárdio em 1h, adaptado p/ joelho ──
async function loadBurnPlan(){
  D.customPlan = D.customPlan || { active:false, sessions:[] };
  D.customPlan.sessions = D.customPlan.sessions || [];
  if(D.customPlan.sessions.some(s=>s.preset==='burn60')){
    if(!(await uiConfirm('Isso substitui as sessões deste preset. As suas outras sessões ficam como estão.', { title:'Recarregar o Queima 60?', ok:'Recarregar' }))) return;
  }
  // remove versão anterior deste preset, preserva sessões criadas por você
  D.customPlan.sessions = D.customPlan.sessions.filter(s=>s.preset!=='burn60');
  const base = Date.now();
  const mk=(i,name,focus,exercises)=>({name,focus,exercises,preset:'burn60',id:base+i});
  const presets = [
    mk(1,'🔥 Força A — Corpo Inteiro','Supersets · ~60 min · baixo impacto',[
      {name:'A1) Leg Press (amplitude confortável)',sets:3,reps:'12-15',rest:'60s',load:'Moderada',notes:'Pés na largura do quadril. Desça só até onde o joelho ficar confortável (sem dor). Empurre pelo calcanhar, sem travar o joelho no topo.'},
      {name:'A2) Supino com Halteres',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Desça os halteres controlando 2-3s até a linha do peito. Cotovelos a ~45° do tronco. Contraia o peito ao subir.'},
      {name:'B1) Terra Romeno (RDL) c/ Halteres',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Dobra de QUADRIL, não de joelho. Empurre o bumbum pra trás, costas retas, halteres rente às pernas. Sinta o posterior alongar.'},
      {name:'B2) Remada na Máquina',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Puxe com os cotovelos, não com as mãos. Aperte as escápulas no fim. Volte controlando, sem soltar o peso.'},
      {name:'C1) Desenvolvimento de Ombro',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Empurre acima da cabeça sem arquear a lombar. Não trave os cotovelos. Desça até a orelha.'},
      {name:'C2) Puxada na Polia (Pulldown)',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Puxe a barra até a parte alta do peito, peito estufado. Conduza com os cotovelos pra baixo. Sem balançar o tronco.'},
      {name:'D1) Mesa Flexora (posterior)',sets:3,reps:'12-15',rest:'45s',load:'',notes:'Joelho amigo: trabalha posterior sem carga axial. Flexione controlado, segure 1s no fim, volte devagar.'},
      {name:'D2) Prancha',sets:3,reps:'30-45s',rest:'45s',load:'Isométrico',notes:'Corpo numa linha reta — sem cair o quadril nem empinar. Aperte abdômen e glúteo. Respire normal.'},
      {name:'🏁 Finalizador — Intervalado Bike/Remo',sets:1,reps:'15 min',rest:'—',load:'30s forte / 75s leve',notes:'Baixo impacto pro joelho. 30s puxando forte, 75s leve pra recuperar. Fecha o treino em 1h e conta na meta de cardio.'},
    ]),
    mk(2,'🔥 Força B — Corpo Inteiro','Variação · supersets · ~60 min',[
      {name:'A1) Elevação Pélvica (Hip Thrust)',sets:3,reps:'12-15',rest:'60s',load:'',notes:'Costas apoiadas no banco, olhar para a frente. Suba pelo calcanhar e aperte o glúteo no topo 1s. Não force a lombar.'},
      {name:'A2) Crucifixo / Peck Deck',sets:3,reps:'12-15',rest:'60s',load:'',notes:'Cotovelos levemente flexionados e fixos. Abra controlando o alongamento do peito, feche apertando no centro.'},
      {name:'B1) Stiff com Halteres',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Igual ao RDL: empurre o quadril pra trás, joelhos quase retos, costas neutras. Desça até sentir o posterior, sem arredondar.'},
      {name:'B2) Remada Baixa (Cabo)',sets:3,reps:'10-12',rest:'60s',load:'',notes:'Tronco firme, puxe até o umbigo, aperte as escápulas. Não use impulso da lombar.'},
      {name:'C1) Elevação Lateral',sets:3,reps:'15',rest:'45s',load:'',notes:'Suba até a linha dos ombros liderando com os cotovelos. Sem balançar. Carga leve, foco na técnica.'},
      {name:'C2) Tríceps na Polia',sets:3,reps:'12-15',rest:'45s',load:'',notes:'Cotovelos colados ao corpo e fixos. Estenda totalmente, volte controlando só o antebraço.'},
      {name:'D1) Rosca Direta',sets:3,reps:'12',rest:'45s',load:'',notes:'Cotovelos fixos ao lado do corpo. Suba sem balançar, aperte o bíceps no topo, desça controlando.'},
      {name:'D2) Abdominal / Core',sets:3,reps:'15',rest:'45s',load:'',notes:'Movimento controlado, expira ao contrair. Não puxe o pescoço — a força vem do abdômen.'},
      {name:'🏁 Finalizador — Intervalado Remo/Elíptico',sets:1,reps:'15 min',rest:'—',load:'30s forte / 75s leve',notes:'Baixo impacto. 30s intenso / 75s leve. Fecha o treino em 1h e conta na meta de cardio.'},
    ]),
    mk(3,'🚶 Condicionamento — Cárdio + Core','Zona 2 · baixo impacto · 45-55 min',[
      {name:'Caminhada Inclinada (Zona 2)',sets:1,reps:'30-40 min',rest:'—',load:'Incl. 8-12%',notes:'Ritmo que dá pra conversar com um pouco de esforço (Zona 2). Não segure no corrimão — deixa o trabalho valer.'},
      {name:'Bike ou Elíptico (opcional)',sets:1,reps:'10-15 min',rest:'—',load:'Moderado',notes:'Opção extra de baixo impacto. Ritmo moderado e constante. Bom pra somar gasto sem castigar o joelho.'},
      {name:'Prancha',sets:3,reps:'45s',rest:'30s',load:'Isométrico',notes:'Linha reta do corpo, abdômen e glúteo apertados. Se doer a lombar, apoie nos joelhos.'},
      {name:'Abdominal Infra (elevação de pernas)',sets:3,reps:'15',rest:'30s',load:'',notes:'Lombar colada no chão. Suba as pernas controlando, desça sem deixar bater no chão.'},
      {name:'Prancha Lateral',sets:3,reps:'30s/lado',rest:'30s',load:'',notes:'Corpo alinhado, quadril pra cima. Aperte o oblíquo. Faça os dois lados.'},
    ]),
  ];
  // preset primeiro, depois suas sessões
  D.customPlan.sessions = guardSessions(presets).concat(D.customPlan.sessions);
  D.customPlan.active = true;
  // cronograma semanal padrão: Força A/B 4x + cárdio 2x + descanso domingo
  const idA = base+1, idB = base+2, idC = base+3;
  D.customPlan.schedule = { Mon:idA, Tue:idC, Wed:idB, Thu:idC, Fri:idA, Sat:idB, Sun:'rest' };
  D.cuOpen = {};
  save();
  switchPlanMode('custom');
  if(typeof togglePlanArea==='function') togglePlanArea(true);
  if(typeof renderTodayHero==='function') renderTodayHero();
  setTimeout(()=>{ const c=document.getElementById('plan-area-body'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); }, 90);
  toast('Plano Queima 60 carregado 🔥');
}

// ── Cronograma semanal do plano custom ──
const WEEKDAY_PT = { Mon:'Segunda', Tue:'Terça', Wed:'Quarta', Thu:'Quinta', Fri:'Sexta', Sat:'Sábado', Sun:'Domingo' };
const WEEKDAY_SHORT = { Mon:'SEG', Tue:'TER', Wed:'QUA', Thu:'QUI', Fri:'SEX', Sat:'SÁB', Sun:'DOM' };

// retorna: objeto-sessão de hoje | 'rest' | null (sem agenda/sessão) | undefined (plano inativo)
function getCustomTodaySession(){
  if(!(D.customPlan && D.customPlan.active)) return undefined;
  const sch = D.customPlan.schedule; if(!sch) return null;
  const v = sch[getTodayKey()];
  if(v==null) return null;
  if(v==='rest') return 'rest';
  return (D.customPlan.sessions||[]).find(s=>s.id===v) || null;
}

// tag curta pra tira da semana
function schedTag(v){
  if(v==='rest'||v==null) return {t:'Descanso', rest:true};
  const s=(D.customPlan.sessions||[]).find(x=>x.id===v);
  if(!s) return {t:'—', rest:true};
  let n=s.name.replace(/^[^\p{L}]+/u,'').trim().split('—')[0].trim();
  n=n.replace(/^Força\s+/i,'F-').replace(/Condicionamento.*/i,'Cárdio');
  if(n.length>7) n=n.slice(0,6)+'…';
  return {t:n, rest:false, name:s.name};
}

function openSchedule(){
  const sch = (D.customPlan && D.customPlan.schedule) || {};
  const sessions = (D.customPlan && D.customPlan.sessions) || [];
  const today = getTodayKey();
  const list = document.getElementById('sched-list');
  list.innerHTML = DAY_ORDER.map(day=>{
    const cur = sch[day];
    const opts = `<option value="rest"${esc(cur==='rest'||cur==null?' selected':'')}>😴 Descanso</option>`
      + sessions.map(s=>`<option value="${esc(s.id)}"${esc(String(cur)===String(s.id)?' selected':'')}>${esc(s.name)}</option>`).join('');
    const isToday = day===today;
    return `<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;margin-bottom:6px;background:${esc(isToday?'var(--gold-bg)':'var(--s2)')};border:1px solid ${esc(isToday?'rgba(201,169,110,.4)':'var(--bdr)')};border-radius:8px">
      <div style="width:46px;font-size:12px;font-weight:800;letter-spacing:1px;color:${esc(isToday?'var(--gold)':'var(--mid)')}">${esc(WEEKDAY_SHORT[day])}</div>
      <select id="sched-sel-${esc(day)}" style="flex:1;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:8px 10px;color:var(--text);font-size:13px">${opts}</select>
    </div>`;
  }).join('');
  openSheet('sched-ov');
}

function saveSchedule(){
  D.customPlan = D.customPlan || { active:false, sessions:[] };
  const sch = {};
  DAY_ORDER.forEach(day=>{
    const el = document.getElementById('sched-sel-'+day);
    if(!el) return;
    sch[day] = el.value==='rest' ? 'rest' : Number(el.value);
  });
  D.customPlan.schedule = sch;
  save();
  closeSheet('sched-ov');
  renderCustomPlan();
  if(typeof initHome==='function') initHome();
  if(typeof renderTodayWorkout==='function') renderTodayWorkout();
  toast('Dias da semana salvos ✓');
}

function openNewSession(){
  _editingSessionIdx = -1;
  document.getElementById('cs-title').textContent = 'NOVA SESSÃO';
  document.getElementById('cs-name').value = '';
  document.getElementById('cs-focus').value = '';
  _renderCsExercises([]);
  openSheet('custom-session-ov');
}

function openEditSession(idx){
  _editingSessionIdx = idx;
  const s = D.customPlan.sessions[idx];
  document.getElementById('cs-title').textContent = 'EDITAR SESSÃO';
  document.getElementById('cs-name').value = s.name || '';
  document.getElementById('cs-focus').value = s.focus || '';
  _renderCsExercises(s.exercises || []);
  openSheet('custom-session-ov');
}

let _csExercises = [];

function _renderCsExercises(exList){
  _csExercises = exList.map(e=>({...e}));
  const list = document.getElementById('cs-exercises-list');
  if(!list) return;
  if(!_csExercises.length){
    list.innerHTML = '<div style="font-size:13px;color:var(--dim);text-align:center;padding:8px 0;margin-bottom:4px">Nenhum exercício ainda.</div>';
    return;
  }
  list.innerHTML = _csExercises.map((ex,i)=>`
    <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:8px;padding:10px 12px;margin-bottom:8px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <input value="${esc(ex.name||'')}" onchange="_csExercises[${jsVal(i)}].name=this.value"
          style="flex:1;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:7px 10px;color:var(--text);font-size:14px"
          placeholder="Nome do exercício">
        <button onclick="_csRemoveEx(${jsVal(i)})" style="background:transparent;border:none;color:var(--dim);font-size:18px;cursor:pointer;padding:0 4px">×</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:6px">
        <div>
          <div style="font-size:12px;letter-spacing:1px;color:var(--dim);font-weight:700;margin-bottom:3px">SÉRIES</div>
          <input type="number" inputmode="numeric" value="${esc(ex.sets||4)}" onchange="_csExercises[${jsVal(i)}].sets=this.value"
            style="width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:6px 8px;color:var(--text);font-size:14px;text-align:center">
        </div>
        <div>
          <div style="font-size:12px;letter-spacing:1px;color:var(--dim);font-weight:700;margin-bottom:3px">REPS</div>
          <input value="${esc(ex.reps||'10-12')}" onchange="_csExercises[${jsVal(i)}].reps=this.value"
            style="width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:6px 8px;color:var(--text);font-size:14px;text-align:center">
        </div>
        <div>
          <div style="font-size:12px;letter-spacing:1px;color:var(--dim);font-weight:700;margin-bottom:3px">PAUSA</div>
          <input value="${esc(ex.rest||'60s')}" onchange="_csExercises[${jsVal(i)}].rest=this.value"
            style="width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:6px 8px;color:var(--text);font-size:14px;text-align:center">
        </div>
        <div>
          <div style="font-size:12px;letter-spacing:1px;color:var(--dim);font-weight:700;margin-bottom:3px">CARGA</div>
          <input value="${esc(ex.load||'')}" placeholder="—" onchange="_csExercises[${jsVal(i)}].load=this.value"
            style="width:100%;background:var(--bg);border:1px solid var(--bdr);border-radius:6px;padding:6px 8px;color:var(--text);font-size:14px;text-align:center">
        </div>
      </div>
    </div>`).join('');
}

function csAddExercise(){
  _csExercises.push({name:'',sets:4,reps:'10-12',rest:'60s',load:''});
  _renderCsExercises(_csExercises);
  // scroll to bottom of sheet
  const sheet = document.querySelector('#custom-session-ov .sheet');
  if(sheet) setTimeout(()=>{ sheet.scrollTop = sheet.scrollHeight; },50);
}

function _csRemoveEx(i){
  _csExercises.splice(i,1);
  _renderCsExercises(_csExercises);
}

// ── ADICIONAR EXERCÍCIO — universal (qualquer treino do app) ──────────────
// alvo: {t:'custom',idx} | {t:'quick'} | {t:'extra',key,label}
let _addexTarget = null;
function openAddEx(target, contextLabel){
  _addexTarget = target;
  const ctx = document.getElementById('addex-context');
  if(ctx) ctx.textContent = contextLabel || 'Faça mais do que o proposto de hoje.';
  ['name','load'].forEach(f=>{ const el=document.getElementById('addex-'+f); if(el) el.value=''; });
  const s=document.getElementById('addex-sets'); if(s) s.value='3';
  const r=document.getElementById('addex-reps'); if(r) r.value='10-12';
  const p=document.getElementById('addex-rest'); if(p) p.value='60s';
  openSheet('addex-ov');
  setTimeout(()=>{ const n=document.getElementById('addex-name'); if(n) n.focus(); }, 80);
}
function confirmAddEx(){
  const name=(document.getElementById('addex-name').value||'').trim();
  if(!name){ toast('Digite o nome do exercício'); return; }
  const ex={
    name,
    sets:(document.getElementById('addex-sets').value||'3').trim(),
    reps:(document.getElementById('addex-reps').value||'10-12').trim(),
    rest:(document.getElementById('addex-rest').value||'60s').trim(),
    load:(document.getElementById('addex-load').value||'').trim()
  };
  const t=_addexTarget||{};
  if(t.t==='custom'){
    const s=D.customPlan.sessions[t.idx]; if(!s) return;
    s.exercises=s.exercises||[]; s.exercises.push(ex); save();
    if(typeof renderCustomPlan==='function') renderCustomPlan();
  } else if(t.t==='quick'){
    if(!D.quickWorkout) return;
    D.quickWorkout.exercises=D.quickWorkout.exercises||[]; D.quickWorkout.exercises.push(ex); save();
    if(typeof renderQuickWorkout==='function') renderQuickWorkout();
  } else if(t.t==='extra'){
    D.extraEx=D.extraEx||{}; (D.extraEx[t.key]=D.extraEx[t.key]||[]).push(ex); save();
    refreshWorkoutViews();
  }
  closeSheet('addex-ov');
  toast(name+' adicionado ✓');
}
// Atalho para sessões do plano custom
function quickAddExercise(si){ openAddEx({t:'custom',idx:si}, 'Adicionar à sessão de hoje.'); }

// ── EXERCÍCIOS EXTRAS — camada por cima dos treinos prontos (Opus 15, plano pronto) ──
function renderExtraEx(key, label){
  const list=(D.extraEx&&D.extraEx[key])||[];
  const rows=list.map((ex,i)=>{
    const ck='xx_'+key+'_'+i;
    const done=!!(D.exChecked||{})[ck];
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--bdr)">
      <div onclick="toggleExtraDone(${jsArg(key)},${jsVal(i)})" style="width:24px;height:24px;border-radius:7px;border:2px solid ${esc(done?'var(--gold)':'var(--bdr2)')};background:${esc(done?'var(--gold)':'transparent')};display:flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer">
        ${done?'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="var(--gold-ink)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>':''}
      </div>
      <div style="flex:1;min-width:0">
        <div style="font-size:15px;color:var(--text);font-weight:600${esc(done?';opacity:.5;text-decoration:line-through':'')}">${esc(ex.name)}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:1px">${esc(ex.sets)}×${esc(ex.reps)}${esc(ex.load?' · '+ex.load:'')} · <span style="color:var(--gold)">extra</span></div>
      </div>
      <button onclick="removeExtraEx(${jsArg(key)},${jsVal(i)})" style="background:transparent;border:1px solid var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:700;padding:6px 9px;cursor:pointer;flex-shrink:0">✕</button>
    </div>`;
  }).join('');
  return `<div style="margin-top:2px">${rows}
    <div style="padding:12px 16px;border-top:1px solid var(--bdr)">
      <button onclick="openAddEx({t:'extra',key:${jsArg(key)}}, ${jsArg(label||'Adicionar exercício extra')})" style="width:100%;padding:12px;background:var(--gold-bg);border:1px dashed rgba(201,169,110,.45);border-radius:10px;color:var(--gold);font-size:13px;font-weight:700;letter-spacing:.5px;cursor:pointer">+ Adicionar exercício</button>
    </div></div>`;
}
function toggleExtraDone(key,i){
  D.exChecked=D.exChecked||{}; const ck='xx_'+key+'_'+i;
  D.exChecked[ck]=!D.exChecked[ck]; save(); refreshWorkoutViews();
}
function removeExtraEx(key,i){
  if(!(D.extraEx&&D.extraEx[key])) return;
  D.extraEx[key].splice(i,1);
  // reindexa os checks dos extras deste treino
  const old=D.exChecked||{}, nw={};
  Object.keys(old).forEach(k=>{ if(!k.startsWith('xx_'+key+'_')) nw[k]=old[k]; });
  D.extraEx[key].forEach((_,j)=>{ /* checks reiniciam após remoção para evitar deslocamento */ });
  D.exChecked=nw; save(); refreshWorkoutViews();
}
function refreshWorkoutViews(){
  try{ if(typeof buildWorkoutUI==='function') buildWorkoutUI(); }catch(e){}
  try{ if(typeof renderQuickWorkout==='function') renderQuickWorkout(); }catch(e){}
  try{ if(typeof renderCustomPlan==='function') renderCustomPlan(); }catch(e){}
}

function saveCustomSession(){
  const name = (document.getElementById('cs-name').value||'').trim();
  const focus = (document.getElementById('cs-focus').value||'').trim();
  if(!name){ toast('Digite um nome para a sessão'); return; }
  const exercises = _csExercises.filter(e=>e.name.trim());
  if(_editingSessionIdx >= 0){
    // preserva id (cronograma + sets marcados usam o id) e demais campos como preset
    const prev = D.customPlan.sessions[_editingSessionIdx] || {};
    D.customPlan.sessions[_editingSessionIdx] = makeSession({ ...prev, name, focus, exercises });
  } else {
    D.customPlan.sessions.push(makeSession({ name, focus, exercises, id: Date.now() }));
  }
  save();
  closeSheet('custom-session-ov');
  toast(name+' salvo ✓');
  renderCustomPlan();
}

async function deleteCustomSession(idx){
  if(!(await uiConfirm('Apagar esta sessão do seu plano?', {title:'Apagar sessão', ok:'Apagar', cancel:'Manter', danger:true}))) return;
  D.customPlan.sessions.splice(idx,1);
  save();
  renderCustomPlan();
}

function renderNutHistory() {
  const list = document.getElementById('nutrition-history-list'); if(!list) return;
  const days = nutritionDays(30);
  if(!days.length){ list.innerHTML='<div class="empty">Nenhum registro ainda. Marque as refeições feitas ou registre o que comeu na aba Nutrição.</div>'; return; }
  const t = (typeof estTargets==='function') ? estTargets() : null;
  list.innerHTML = days.map(h=>{
    const parts=[];
    if(h.meals) parts.push(h.meals+(h.meals===1?' refeição do plano':' refeições do plano'));
    if(h.items) parts.push(h.items+(h.items===1?' item registrado':' itens registrados'));
    const vs = (t && t.cal) ? ' · '+Math.round(h.kcal/t.cal*100)+'% da meta' : '';
    return `<div class="hist-row">
      <div class="hist-date">${escapeHtml(h.date===TODAY?'Hoje':fmtDateShort(h.date))}</div>
      <div class="hist-content"><div class="hist-title">${esc(h.kcal)} kcal · ${esc(h.prot)} g de proteína</div><div class="hist-sub">${escapeHtml(parts.join(' · '))}${esc(vs)}</div></div>
      <div class="hist-val">${esc(h.kcal)}</div>
    </div>`;
  }).join('');
}
