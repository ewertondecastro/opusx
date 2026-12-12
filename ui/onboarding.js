'use strict';
// ══════════════════════════════════
// BOOT
// ══════════════════════════════════
// ══════════════════════════════════
// ONBOARDING
// ══════════════════════════════════
let obProfile = {
  name:'', sex:'', dob:'', weight:0, weightUnit:'lbs',
  heightFt:0, heightIn:0, heightCm:0, heightUnit:'ft',
  goals:[], goalCustom:'', training:true, level:'', limitations:[], limitationsNote:'',
  equipment:[], equipmentNote:'',
  days:'3', trainTime:'05:00', targetWeight:0
};
let obWeightUnit = 'lbs';
let obHeightUnit = 'ft';
const OB_TOTAL = 11;

function obShowScreen(n) {
  document.querySelectorAll('.ob-screen').forEach(s=>s.classList.remove('on'));
  const s = document.getElementById('ob-'+n);
  if(s) s.classList.add('on');
  // Update progress pips
  const prog = document.getElementById('ob-prog-'+n);
  if(prog) {
    prog.innerHTML = Array.from({length:OB_TOTAL},(_,i)=>
      `<div class="ob-pip${i<n?' done':i===n-1?' active':''}"></div>`
    ).join('');
  }
}

function obNext(from) {
  // Collect data from current screen
  if(from===1) {
    const n = document.getElementById('ob-name').value.trim();
    if(!n){toast('Digite seu nome');return;}
    obProfile.name = n;
  }
  if(from===2) {
    obProfile.sex = obProfile.sex||'m';
    obProfile.dob = document.getElementById('ob-dob').value;
  }
  if(from===3) {
    const w = parseFloat(document.getElementById('ob-weight').value);
    if(!w||w<5){toast('Digite seu peso');return;}
    obProfile.weight = w;
    obProfile.weightUnit = obWeightUnit;
  }
  if(from===4) {
    if(obHeightUnit==='ft') {
      obProfile.heightFt = parseInt(document.getElementById('ob-hft').value)||6;
      obProfile.heightIn = parseInt(document.getElementById('ob-hin').value)||0;
    } else {
      obProfile.heightCm = parseInt(document.getElementById('ob-hcm').value)||183;
    }
    obProfile.heightUnit = obHeightUnit;
  }
  if(from===5) {
    const gc = document.getElementById('ob-goal-custom');
    if(gc) obProfile.goalCustom = gc.value.trim();
    if((!obProfile.goals || !obProfile.goals.length) && !obProfile.goalCustom){toast('Escolha um objetivo ou descreva o seu');return;}
    if(!obProfile.appMode) obProfile.appMode='full';
    if(!obProfile.dietType) obProfile.dietType='balanced';
    obProfile.training = ['full','wo','wonut','wofast'].includes(obProfile.appMode);
    // If no training, skip workout steps 6-9 → go straight to step 10
    if(!obProfile.training){ obShowScreen(10); return; }
  }
  if(from===7) {
    const note = document.getElementById('ob-lim-note');
    if(note) obProfile.limitationsNote = note.value.trim();
  }
  if(from===8) {
    if(!obProfile.equipment || !obProfile.equipment.length){toast('Escolha ao menos um equipamento');return;}
    const note = document.getElementById('ob-equip-note');
    if(note) obProfile.equipmentNote = note.value.trim();
  }
  if(from===9) {
    obProfile.days = obProfile.days||'3';
    obProfile.trainTime = document.getElementById('ob-time').value||'05:00';
  }
  if(from===10) {
    const t = parseFloat(document.getElementById('ob-target').value);
    if(t) obProfile.targetWeight = t;
  }
  if(from===OB_TOTAL) { obFinish(); return; }
  obShowScreen(from+1);
  if(from+1===OB_TOTAL) {
    setEl('ob-done-name', esc('BEM-VINDO, '+String(obProfile.name||'').toUpperCase()+'.'));
  }
}

function obBack(from) {
  if(from<=1) return;
  // If no training, skipping workout steps 6-9, so back from 10 goes to 5
  if(from===10 && obProfile && !obProfile.training){ obShowScreen(5); return; }
  obShowScreen(from-1);
}

function obSel(field, val, el) {
  obProfile[field] = val;
  // Deselect siblings
  el.closest('.ob-grid, .ob-screen').querySelectorAll('.ob-option').forEach(o=>{
    if(!o.id||!o.id.startsWith('lim-')) o.classList.remove('sel');
  });
  el.classList.add('sel');
}

function obToggle(elId, field, val) {
  if(!Array.isArray(obProfile[field])) obProfile[field]=[];
  const el = document.getElementById(elId);
  const idx = obProfile[field].indexOf(val);
  if(idx>-1) { obProfile[field].splice(idx,1); el.classList.remove('sel'); }
  else { obProfile[field].push(val); el.classList.add('sel'); }
  // Limitations: selecting any real limitation clears "Nenhuma"
  if(field==='limitations') {
    document.getElementById('lim-none')?.classList.remove('sel');
  }
}

function obClearLimitations(el){
  obProfile.limitations = [];
  // visually deselect every limitation option
  document.querySelectorAll('#ob-7 .ob-option').forEach(o=>o.classList.remove('sel'));
  el.classList.add('sel');
}

const EQUIP_PRESETS = {
  full: ['dumbbell','barbell','kettlebell','bench','rack','cable','legpress','smith','machines','hack','treadmill','bike','elliptical','rower','bands','bodyweight'],
  home: ['dumbbell','kettlebell','bench','bands','jumprope','bodyweight'],
  none: ['bodyweight'],
};
function obSetMode(mode, el){
  obProfile.appMode = mode;
  obProfile.training = ['full','wo','wonut','wofast'].includes(mode);
  obProfile.useNutrition = ['full','nut','nutfast','wonut'].includes(mode);
  obProfile.useFasting = ['full','fast','nutfast','wofast'].includes(mode);
  // visual: deselect all mode options
  document.querySelectorAll('#ob-5 [id^="mode-"]').forEach(o=>o.classList.remove('sel'));
  if(el) el.classList.add('sel');
  // Show/hide diet type based on mode
  const dw = document.getElementById('ob-diet-type-wrap');
  if(dw) dw.style.display = (mode==='fast'||mode==='wo'||mode==='wofast') ? 'none' : '';
}
function obSetDiet(diet, el){
  obProfile.dietType = diet;
  document.querySelectorAll('#ob-5 [id^="diet-"]').forEach(o=>o.classList.remove('sel'));
  if(el) el.classList.add('sel');
}

function applyTrainingMode(){
  const trainOn = !D.noTraining;
  const fastTab = D.fastTab !== false;                     // aba Jejum: biblioteca de estudo (e cronômetro, se a prática estiver ativa)
  const fastOn  = (typeof fastingOn==='function' && fastingOn()) || !!D.fastStart;   // prática: cronômetro e atalhos na Home
  const nutOn   = D.useNutrition !== false;
  const set = (id,show)=>{ const e=document.getElementById(id); if(e) e.style.display = show ? '' : 'none'; };
  // Abas
  set('nav-workout', trainOn);
  set('nav-fast', fastTab);
  set('nav-nutrition', nutOn);
  // Seções da Home
  set('h-muscle-targets', trainOn);
  set('h-fast-bar-wrap', fastOn);
  set('st-jejum', fastOn); set('st-nutri', nutOn);
  if(typeof renderFastGate==='function') renderFastGate();
}

// liga/desliga um módulo mantendo pelo menos um ativo
function toggleModule(k){
  const s = { treino:!D.noTraining, jejum:D.fastTab!==false, dieta:D.useNutrition!==false };
  const next = { ...s, [k]: !s[k] };
  if(!next.treino && !next.jejum && !next.dieta){ toast('Deixe pelo menos um módulo ligado'); return; }
  applyModuleState(next);
}
function setModulePreset(p){
  const map = {
    all:    {treino:true,  jejum:true,  dieta:true },
    treino: {treino:true,  jejum:false, dieta:false},
    jejum:  {treino:false, jejum:true,  dieta:false},
    dieta:  {treino:false, jejum:false, dieta:true },
  };
  if(map[p]) applyModuleState(map[p]);
}
function applyModuleState(s){
  D.noTraining   = !s.treino;
  D.fastTab      = s.jejum;                 // liga ou esconde a aba; a prática do jejum só muda dentro da aba, por decisão
  if(!s.jejum){ D.useFasting = false; D.fastManualAt = null; }
  D.useNutrition = s.dieta;
  save();
  applyTrainingMode();
  renderTrainingToggle();
  // se a página aberta pertence a um módulo desligado, volta pra Home
  const curPage = (document.querySelector('.page.on')||{}).id;
  const pageMod = {'pg-workout':'treino','pg-fast':'jejum','pg-nutrition':'dieta'};
  const need = pageMod[curPage];
  if(need && !s[need] && typeof goPage==='function') goPage('home');
  else if(curPage==='pg-home' && typeof initHome==='function') initHome();
  toast('Modo do app atualizado ✓');
}

function renderTrainingToggle(){
  const wrap = document.getElementById('training-toggle');
  if(!wrap) return;
  wrap.style.display = 'block';
  const mods = [
    {k:'treino', on:!D.noTraining,          icon:'🏋️', label:'Treino'},
    {k:'jejum',  on:D.fastTab!==false,      icon:'⏱️', label:'Jejum', onTxt:(typeof fastingOn==='function'&&fastingOn())?'PRÁTICA':'ESTUDO'},
    {k:'dieta',  on:D.useNutrition!==false, icon:'🥗', label:'Dieta'},
  ];
  const chips = mods.map(m=>`<div onclick="toggleModule(${jsArg(m.k)})" style="flex:1;text-align:center;cursor:pointer;padding:14px 8px;border-radius:12px;border:1.5px solid ${esc(m.on?'var(--gold)':'var(--bdr)')};background:${esc(m.on?'var(--gold-bg)':'var(--s2)')}">
      <div style="font-size:22px;margin-bottom:4px;opacity:${esc(m.on?1:.45)}">${esc(m.icon)}</div>
      <div style="font-size:13px;font-weight:700;color:${esc(m.on?'var(--gold)':'var(--mid)')}">${esc(m.label)}</div>
      <div style="font-size:12px;margin-top:3px;letter-spacing:1px;color:${esc(m.on?'var(--gold)':'var(--dim)')}">${esc(m.on?(m.onTxt||'LIGADO'):'DESLIGADO')}</div>
    </div>`).join('');
  const presets = [['🏋️⏱️🥗 Tudo','all'],['Só Treino','treino'],['Só Jejum','jejum'],['Só Dieta','dieta']]
    .map(([lbl,p])=>`<div onclick="setModulePreset(${jsArg(p)})" style="flex:1;text-align:center;cursor:pointer;padding:9px 4px;border-radius:8px;background:var(--s2);border:1px solid var(--bdr);font-size:12px;font-weight:700;color:var(--mid)">${esc(lbl)}</div>`).join('');
  wrap.innerHTML = `<div style="display:flex;gap:8px">${chips}</div>
    <div style="display:flex;gap:6px;margin-top:10px">${presets}</div>
    <div style="font-size:12px;color:var(--dim);margin-top:10px;line-height:1.5">Ligue só o que você usa. As abas e a Home se ajustam ao seu foco.</div>`;
}

function obEquipPreset(preset){
  const list = EQUIP_PRESETS[preset] || [];
  obProfile.equipment = [...list];
  // sync every equipment chip's visual state
  document.querySelectorAll('#ob-8 .eq-chip[id^="eq-"]').forEach(chip=>{
    const val = chip.id.replace('eq-','');
    chip.classList.toggle('sel', list.includes(val));
  });
}

function obSetUnit(type, unit, el) {
  if(type==='weight') {
    obWeightUnit = unit;
    document.getElementById('ob-wunit-lbs').style.background = unit==='lbs'?'var(--gold)':'var(--s1)';
    document.getElementById('ob-wunit-lbs').style.color = unit==='lbs'?'var(--bg)':'var(--mid)';
    document.getElementById('ob-wunit-kg').style.background = unit==='kg'?'var(--gold)':'var(--s1)';
    document.getElementById('ob-wunit-kg').style.color = unit==='kg'?'var(--bg)':'var(--mid)';
    document.getElementById('ob-wunit-lbs').style.border = unit==='lbs'?'none':'1px solid var(--bdr)';
    document.getElementById('ob-wunit-kg').style.border = unit==='kg'?'none':'1px solid var(--bdr)';
    // Meta de peso (tela 10) usa a mesma unidade escolhida aqui
    const tu = document.getElementById('ob-target-unit');
    if(tu) tu.textContent = unit==='kg'?'kg':'lbs';
  }
  if(type==='height') {
    obHeightUnit = unit;
    document.getElementById('ob-h-ft-wrap').style.display = unit==='ft'?'flex':'none';
    document.getElementById('ob-h-cm-wrap').style.display = unit==='cm'?'block':'none';
    document.getElementById('ob-hunit-ft').style.background = unit==='ft'?'var(--gold)':'var(--s1)';
    document.getElementById('ob-hunit-ft').style.color = unit==='ft'?'var(--bg)':'var(--mid)';
    document.getElementById('ob-hunit-cm').style.background = unit==='cm'?'var(--gold)':'var(--s1)';
    document.getElementById('ob-hunit-cm').style.color = unit==='cm'?'var(--bg)':'var(--mid)';
  }
}

// Ativa protocolo de jejum, metas e plano de treino a partir do perfil do onboarding
// Agenda automática: de 2 a 5 dias de força, nunca 3 dias pesados seguidos e sempre com descanso de verdade.
// Quem pede 6 ou 7 dias recebe 5 de força; os outros dias ficam para stamina leve ou descanso total.
const AUTO_SCHEDULE = {
  2:['Mon','Thu'], 3:['Mon','Wed','Fri'], 4:['Mon','Tue','Thu','Fri'], 5:['Mon','Tue','Thu','Fri','Sat']
};
const MAX_STRENGTH_DAYS = 5;
function strengthDaysFor(days){ const n=parseInt(days)||3; return Math.max(2, Math.min(MAX_STRENGTH_DAYS, n)); }
function buildAutoSchedule(nSessions, days){
  const pick=AUTO_SCHEDULE[strengthDaysFor(days)];
  const sched={}; DAY_ORDER.forEach(d=>sched[d]='rest');
  pick.forEach((d,i)=>{ sched[d]= nSessions>0 ? (i%nSessions) : 'rest'; });
  return sched;
}
function installWeeklyPlanSilent(sessions, schedMap){
  if(!sessions||!sessions.length) return;
  D.customPlan = D.customPlan || {active:false, sessions:[]};
  D.customPlan.sessions = (D.customPlan.sessions||[]).filter(s=>s.preset!=='aiplan');
  const base=Date.now();
  const installed=guardSessions(sessions).map((s,i)=>({...s, preset:'aiplan', id:base+i}));
  D.customPlan.sessions = installed.concat(D.customPlan.sessions);
  const sch={};
  DAY_ORDER.forEach(day=>{ const v=schedMap[day]; if(v==='rest'||v==null) sch[day]='rest'; else { const si=parseInt(v); sch[day]=installed[si]?installed[si].id:'rest'; } });
  D.customPlan.schedule=sch; D.customPlan.active=true; D.cuOpen={};
}
function autoSetupFromProfile(){
  const p=D.userProfile||{};
  // Metas de calorias/proteína (se ainda não definidas manualmente)
  // metas de caloria e proteína ficam automáticas (estTargets) até a pessoa editar
  // Protocolo de jejum sugerido pelo objetivo
  // Plano de treino semanal (só se treino ligado e ainda sem plano ativo)
  if(!D.noTraining && !(D.customPlan&&D.customPlan.active)){
    try{
      const goals=Array.isArray(p.goals)?p.goals:[];
      const key = goals.includes('hyper')?'hyper' : goals.includes('strength')?'strength' : goals.includes('glutes')?'glutes' : goals.includes('fat')?'fat' : 'default';
      const data=_AI_PLAN_DATA[key]||_AI_PLAN_DATA.default;
      const sessions=(data.sessions||[]).map(s=>({name:s.title,focus:s.focus||'',exercises:(s.exercises||[]).map(e=>({name:e.name,sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:e.notes||''}))}));
      const days=parseInt(p.days)||3;
      installWeeklyPlanSilent(sessions, buildAutoSchedule(sessions.length, days));
    }catch(e){ console.warn('[autosetup]',e); }
  }
}

// Re-monta jejum + plano de treino a partir do objetivo atual (preserva sessões próprias)
function rebuildFromGoal(){
  const p=D.userProfile||{};
  if(!D.noTraining){
    try{
      const goals=Array.isArray(p.goals)?p.goals:[];
      const key = goals.includes('hyper')?'hyper' : goals.includes('strength')?'strength' : goals.includes('glutes')?'glutes' : goals.includes('fat')?'fat' : 'default';
      const data=_AI_PLAN_DATA[key]||_AI_PLAN_DATA.default;
      const sessions=(data.sessions||[]).map(s=>({name:s.title,focus:s.focus||'',exercises:(s.exercises||[]).map(e=>({name:e.name,sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:e.notes||''}))}));
      const days=parseInt(p.days)||3;
      installWeeklyPlanSilent(sessions, buildAutoSchedule(sessions.length, days));
    }catch(e){ console.warn('[rebuildFromGoal]',e); }
  }
  save();
}

// ── Troca rápida de objetivo (sem refazer o onboarding) ──
const GOAL_OPTIONS=[
  {k:'recomp',icon:'⚡',t:'Recomposição',s:'Perder gordura e ganhar músculo'},
  {k:'hyper',icon:'💪',t:'Hipertrofia',s:'Ganho de massa muscular'},
  {k:'fat',icon:'🔥',t:'Perda de gordura',s:'Emagrecer mantendo músculo'},
  {k:'strength',icon:'🏋️',t:'Força',s:'Levantar mais peso'},
  {k:'endurance',icon:'🏃',t:'Condicionamento',s:'Resistência e fôlego'},
  {k:'glutes',icon:'🍑',t:'Glúteos & pernas',s:'Foco em membros inferiores'},
  {k:'mobility',icon:'🧘',t:'Mobilidade',s:'Flexibilidade e postura'},
  {k:'health',icon:'❤️',t:'Saúde geral',s:'Qualidade de vida e energia'},
];
let _goalPick=[];
function goalLabelList(goals){
  if(!goals||!goals.length) return '—';
  return goals.map(g=>{ const o=GOAL_OPTIONS.find(x=>x.k===g); return o?o.t:g; }).join(', ');
}
function openGoalEdit(){
  _goalPick = Array.isArray((D.userProfile||{}).goals) ? [...D.userProfile.goals] : [];
  renderGoalPick();
  openSheet('goal-ov');
}
function renderWoGoalStrip(){
  const el=document.getElementById('wo-goal-strip'); if(!el) return;
  const goals=(D.userProfile||{}).goals;
  const txt=(typeof goalLabelList==='function')?goalLabelList(goals):(goals&&goals.length?goals.join(', '):'—');
  el.innerHTML=`<div onclick="openGoalEdit()" style="display:flex;align-items:center;gap:10px;padding:11px 14px;background:var(--s1);border:1px solid var(--bdr);border-radius:10px;cursor:pointer">
    <span style="font-size:16px">🎯</span>
    <div style="flex:1;min-width:0"><span style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--dim);font-weight:700">Objetivo</span> <span style="font-size:13px;color:var(--text);font-weight:600">${esc(txt)}</span>${typeof activeRepScheme==='function'?`<div style="font-size:12px;color:var(--dim);margin-top:2px">Reps: ${esc(REP_SCHEMES[activeRepScheme()].label)}${esc(activeRepScheme()!=='plan'?' · '+REP_SCHEMES[activeRepScheme()].desc:'')}</div>`:''}</div>
    <span style="font-size:12px;color:var(--gold);font-weight:700;letter-spacing:.5px">TROCAR ›</span>
  </div>`;
}
function renderGoalPick(){
  const el=document.getElementById('goal-pick-grid'); if(!el) return;
  if(typeof renderRepSchemePick==='function') setTimeout(renderRepSchemePick,0);
  el.innerHTML=GOAL_OPTIONS.map(o=>{
    const on=_goalPick.includes(o.k);
    return `<div onclick="toggleGoalPick(${jsArg(o.k)})" style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid ${esc(on?'var(--gold)':'var(--bdr)')};background:${esc(on?'var(--gold-bg)':'var(--s2)')};cursor:pointer">
      <div style="font-size:22px;flex-shrink:0">${esc(o.icon)}</div>
      <div style="flex:1;min-width:0"><div style="font-size:15px;color:var(--text);font-weight:700">${esc(o.t)}</div><div style="font-size:12px;color:var(--dim)">${esc(o.s)}</div></div>
      <div style="width:22px;height:22px;border-radius:6px;border:2px solid ${esc(on?'var(--gold)':'var(--bdr2)')};background:${esc(on?'var(--gold)':'transparent')};display:flex;align-items:center;justify-content:center;flex-shrink:0">${on?'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="var(--gold-ink)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>':''}</div>
    </div>`;
  }).join('');
}
function toggleGoalPick(k){
  const i=_goalPick.indexOf(k);
  if(i>=0) _goalPick.splice(i,1); else _goalPick.push(k);
  renderGoalPick();
}
function renderRepSchemePick(){
  const el=document.getElementById('rep-scheme-pick'); if(!el||typeof REP_SCHEMES==='undefined') return;
  const cur=D.repScheme||'auto';
  const eff=activeRepScheme();
  const order=['auto','hyper','strength','classic','endurance','plan'];
  el.innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:6px">`+order.map(key=>{
    const on=cur===key;
    return `<button onclick="setRepScheme(${jsArg(key)})" style="padding:8px 12px;border-radius:18px;border:1px solid ${esc(on?'var(--gold)':'var(--bdr)')};background:${esc(on?'var(--gold)':'var(--s2)')};color:${esc(on?'var(--gold-ink)':'var(--mid)')};font-size:12px;font-weight:700;cursor:pointer">${esc(REP_SCHEMES[key].label)}</button>`;
  }).join('')+`</div>
  <div style="font-size:12px;color:var(--mid);line-height:1.5;margin-top:8px">${cur==='auto'?`Automática → <strong style="color:var(--text)">${esc(REP_SCHEMES[eff].label)}</strong>: `:''}${esc(REP_SCHEMES[eff].desc)}${esc(hasKneeLimit()?'. Joelho: quadríceps nunca abaixo de 10 reps.':'')}</div>`;
}
function setRepScheme(key){
  D.repScheme=key; save();
  renderRepSchemePick();
  if(typeof renderWoGoalStrip==='function') renderWoGoalStrip();
  if(typeof refreshWorkoutViews==='function') refreshWorkoutViews();
  toast('Faixa de reps: '+REP_SCHEMES[key].label+' ✓');
}
function saveGoal(rebuild){
  if(!_goalPick.length){ toast('Escolha ao menos um objetivo'); return; }
  D.userProfile=D.userProfile||{};
  D.userProfile.goals=[..._goalPick];
  save();
  if(rebuild){
    rebuildFromGoal();
    toast('Objetivo atualizado — jejum e treino refeitos ✓');
  } else {
    toast('Objetivo atualizado ✓');
  }
  closeSheet('goal-ov');
  if(typeof renderProfilePage==='function') renderProfilePage();
  if(typeof renderWoGoalStrip==='function') renderWoGoalStrip();
  if(rebuild && typeof renderCustomPlan==='function'){ try{ renderCustomPlan(); }catch(e){} }
}

function obFinish() {
  // Save to D
  const wu = obProfile.weightUnit;
  const wLbs = wu==='kg' ? obProfile.weight/0.453592 : obProfile.weight;
  D.name = obProfile.name || D.name;
  D.weightLbs = wLbs || D.weightLbs;
  D.weightUnit = wu || D.weightUnit;
  // quem pesa em kg começa com as cargas em kg (dá para trocar depois, em Treino ou Perfil)
  if(wu && !Object.keys(D.progLog||{}).length) D.loadUnit = (wu==='kg') ? 'kg' : 'lb';
  if(obProfile.targetWeight) D.targetLbs = wu==='kg'?obProfile.targetWeight/0.453592:obProfile.targetWeight;
  D.age = obProfile.dob ? Math.floor((Date.now()-new Date(obProfile.dob))/(365.25*86400000)) : D.age;
  // Height to inches
  if(obProfile.heightUnit==='ft') {
    D.heightIn = (obProfile.heightFt||6)*12 + (obProfile.heightIn||0);
  } else if(obProfile.heightCm) {
    D.heightIn = Math.round(obProfile.heightCm/2.54);
  }
  D.userProfile = {...obProfile};
  D.appMode = obProfile.appMode || 'full';
  D.dietType = obProfile.dietType || 'balanced';
  D.noTraining = !obProfile.training;
  D.useNutrition = obProfile.useNutrition !== false;
  D.fastTab = obProfile.useFasting !== false;   // o onboarding só decide se a aba de estudo aparece
  D.useFasting = false;                          // a prática do jejum nunca liga sozinha
  D.onboarded = true;
  if(!D.weightLog) D.weightLog=[];
  if(wLbs) {
    D.weightLog = D.weightLog.filter(w=>w.date!==TODAY);
    D.weightLog.push({date:TODAY,lbs:wLbs,ts:Date.now()});
  }
  // Ativa jejum + metas + plano de treino a partir do que foi respondido
  autoSetupFromProfile();
  save();
  document.getElementById('ob-overlay').classList.remove('show');
  applyTrainingMode();
  initHome();
  renderWeightPage();
  renderProfilePage();
  toast('Bem-vindo ao Opus X, '+D.name+'! 💪');
}

function obSkip() {
  D.onboarded = true;
  save();
  document.getElementById('ob-overlay').classList.remove('show');
}
