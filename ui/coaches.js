'use strict';
// ══════════════════════════════════
// AI COACHES
// ══════════════════════════════════
// Monta o perfil do usuário a partir dos dados reais (D) — nunca dados fixos
function userProfileText(){
  const p = D.userProfile || {};
  const parts = [];
  if(D.name) parts.push('Nome: '+D.name);
  if(D.age) parts.push('Idade: '+D.age+' anos');
  if(D.weightLbs) parts.push('Peso: '+D.weightLbs.toFixed(1)+' lbs ('+(D.weightLbs*0.453592).toFixed(1)+' kg)');
  if(D.heightIn) parts.push("Altura: "+Math.floor(D.heightIn/12)+"'"+(D.heightIn%12)+'"');
  if(D.bodyFat) parts.push('Gordura: '+D.bodyFat+'%');
  if(D.targetLbs) parts.push('Meta de peso: '+D.targetLbs.toFixed(1)+' lbs');
  const goals = Array.isArray(p.goals)?p.goals:[];
  if(goals.length) parts.push('Objetivos: '+goals.join(', '));
  if(p.goalCustom) parts.push('Objetivo descrito pelo usuário: '+p.goalCustom);
  if(p.level) parts.push('Nível: '+p.level);
  if(Array.isArray(p.limitations) && p.limitations.length) parts.push('Limitações físicas: '+p.limitations.join(', '));
  if(p.limitationsNote) parts.push('Obs. de limitações: '+p.limitationsNote);
  if(Array.isArray(p.equipment) && p.equipment.length) parts.push('Equipamentos: '+p.equipment.join(', '));
  if(p.equipmentNote) parts.push('Obs. de equipamento: '+p.equipmentNote);
  if(p.days) parts.push('Treina '+p.days+'x/semana');
  if(D.trainingFocus) parts.push('FOCO/PRIORIDADES: '+D.trainingFocus);
  const prefs=D.exPref||{};
  const more=Object.keys(prefs).filter(k=>prefs[k].p==='more').map(k=>prefs[k].n);
  const less=Object.keys(prefs).filter(k=>prefs[k].p==='less').map(k=>prefs[k].n);
  if(more.length) parts.push('Exercícios que o usuário QUER MAIS (priorize e inclua estes ou variações próximas): '+more.join(', '));
  if(less.length) parts.push('Exercícios que o usuário QUER MENOS (evite ou reduza): '+less.join(', '));
  if(typeof activeRepScheme==='function'){ const sc=REP_SCHEMES[activeRepScheme()]; parts.push('FAIXA DE REPS ATIVA: '+sc.label+(sc.desc?' ('+sc.desc+')':'')+(hasKneeLimit()?'; quadríceps nunca abaixo de 10 reps por causa do joelho':'')+'. Ao montar treinos, use essas faixas.'); }
  if(typeof progSummaryText==='function'){ const ps=progSummaryText(); if(ps) parts.push(ps); }
  return parts.length ? parts.join(' | ') : 'Perfil ainda não preenchido — pergunte ao usuário o que precisar antes de orientar.';
}

const TRAINER_SYSTEM = (ispt) => `Você é um personal trainer de elite. Tom: direto, técnico, sem elogios vazios.
PERFIL DO USUÁRIO: ${userProfileText()}
Instruções: Direto, técnico. Sem motivação genérica. Respeite as limitações físicas informadas. Se o usuário relatar um treino, registre, analise e ajuste a carga se necessário. Se faltar informação no perfil, pergunte. Responda em ${ispt?'português brasileiro':'English'}.`;

const NUT_SYSTEM = (ispt) => `Você é um nutricionista esportivo de elite. Tom: direto, técnico, sem elogios vazios.
PERFIL DO USUÁRIO: ${userProfileText()}
Metodologia: Dieta Opus 15 / Seca Barriga. Jejum intermitente. 3 refeições. Rotação de alimentos. Sem ultraprocessados.
Refeições liberadas: café preto à vontade, gelatina diet, folhas verdes à vontade. Se faltar informação no perfil, pergunte. Responda em ${ispt?'português brasileiro':'English'}.`;

// contexto de nutrição pro coach (metas + consumo de hoje)
function nutritionContextText(){
  try{
    const t = (typeof estTargets==='function') ? estTargets() : null;
    const c = (typeof consumedToday==='function') ? consumedToday() : null;
    let s='';
    if(t) s+=`Metas diárias: ~${t.cal} kcal e ~${t.protein}g de proteína. `;
    if(c) s+=`Hoje já registrou ${c.kcal} kcal e ${c.prot}g de proteína. `;
    if(D.weightLbs) s+=`Peso atual ${D.weightLbs} lb`+(goalTargetLbs()?`, meta ${goalTargetLbs()} lb`:'')+'. ';
    return s;
  }catch(e){ return ''; }
}

// Coach IA combinado — treino + nutrição, perguntas gerais
const COACH_SYSTEM = (ispt) => `Você é o COACH pessoal do usuário: especialista tanto em TREINO quanto em NUTRIÇÃO. Responda perguntas gerais das duas áreas de forma direta e prática, sem enrolação.
PERFIL DO USUÁRIO: ${userProfileText()}
NUTRIÇÃO: ${nutritionContextText()}
Respeite as limitações (ex: joelho) e o foco/postura do perfil. Se faltar informação, pergunte.
REGRA ESPECIAL A (treino): se o usuário pedir para você CRIAR/MONTAR um treino ou roteiro de exercícios, NÃO responda em texto — responda SOMENTE com um objeto JSON válido (nada antes ou depois), assim: {"action":"workout","title":"título curto","focus":"grupos","exercises":[{"name":"exercício em português","sets":number,"reps":"faixa ex 10-12","rest":"ex 60s","notes":"dica curta","muscle":"peito|costas|ombro|biceps|triceps|quadriceps|posterior|gluteo|panturrilha|abdomen"}]}. O treino inteiro cabe em 1h: 5 a 6 exercícios de força + um cardio de 15 min de baixo impacto como último item (reps "15 min"). Poupe o joelho.
REGRA ESPECIAL B (refeição): se o usuário pedir para você MONTAR/REGISTRAR/LANÇAR uma refeição ou um dia de dieta (ex: "monta minha refeição", "o que comer e já lança"), responda SOMENTE com JSON válido: {"action":"meal","title":"nome da refeição","items":[{"name":"alimento com porção em português","kcal":number,"prot":number}]}. Respeite as metas de caloria/proteína e priorize proteína.
Para QUALQUER outra coisa (dúvidas, conselhos, explicações sobre treino ou nutrição), responda normalmente em texto.
Responda em ${ispt?'português brasileiro':'English'}.`;

function openCoach(){
  const feed=document.getElementById('coach-feed');
  if(feed && !feed.dataset.init){
    // reidrata histórico salvo
    const hist=(D.coachChats&&D.coachChats.general)||[];
    feed.innerHTML = hist.map(m=>`<div class="ai-msg ${esc(m.role==='bot'?'ai':'user')}"><div class="ai-bubble">${mdToHtml(m.content)}</div></div>`).join('');
    feed.dataset.init='1';
    if(!hist.length){
      feed.innerHTML = `<div class="ai-msg ai">👋 Sou seu coach de treino e nutrição. Pergunte o que quiser — execução de exercício, o que comer, proteína, jejum, dor, o que priorizar… Sei seu perfil e suas metas.</div>`;
    }
  }
  const chips=document.getElementById('coach-chips');
  if(chips){
    const qs=['Como acelerar a queima de gordura?','O que comer no pós-treino?','Como bater 200g de proteína?','Melhor exercício pra postura?','Posso treinar sentindo dor?'];
    chips.innerHTML = qs.map(q=>`<div class="qchip" onclick="coachChip(this)">${esc(q)}</div>`).join('');
  }
  openSheet('coach-ov');
  setTimeout(()=>{ const i=document.getElementById('coach-input'); if(i) i.focus(); },150);
}
function coachChip(el){ const i=document.getElementById('coach-input'); if(i){ i.value=el.textContent; sendCoachMsg(); } }
async function sendCoachMsg(){
  const inp=document.getElementById('coach-input'); if(!inp) return;
  const msg=inp.value.trim(); if(!msg) return;
  const feed='coach-feed';
  if(!D.apiKey){
    inp.value='';
    appendAiMsg(feed,'user',msg);
    appendAiMsg(feed,'bot','💡 '+_coachFallback(msg,'trainer')+'\n\n*Ative a IA (✨ no topo) para respostas personalizadas de treino e nutrição.*');
    return;
  }
  inp.value='';
  appendAiMsg(feed,'user',msg);
  showTypingInFeed(feed,'coach-typing');
  if(!D.coachChats) D.coachChats={};
  if(!D.coachChats.general) D.coachChats.general=[];
  D.coachChats.general.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const msgs=[...D.coachChats.general.slice(-10).map(m=>({role:m.role==='bot'?'assistant':'user',content:m.content}))];
  try{
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:700,system:COACH_SYSTEM(ispt),messages:msgs})});
    const data=await res.json();
    const d=document.getElementById('coach-typing'); if(d) d.remove();
    const reply=data.content?.[0]?.text||'Erro.';
    // Se o Coach devolveu um treino em JSON → monta cards clicáveis
    const rawJson = reply.trim().replace(/^```[a-z]*\n?/,'').replace(/\n?```$/,'');
    let handled=false;
    if(rawJson.charAt(0)==='{' && /"action"\s*:\s*"(workout|meal)"/.test(rawJson)){
      try{
        const p=JSON.parse(rawJson);
        if(p && p.action==='workout' && Array.isArray(p.exercises) && p.exercises.length) handled = installCoachWorkout(p);
        else if(p && p.action==='meal' && Array.isArray(p.items) && p.items.length) handled = installCoachMeal(p);
      }catch(_){}
    }
    if(!handled){
      appendAiMsg(feed,'bot',reply);
      D.coachChats.general.push({role:'bot',content:reply});
    }
    if(D.coachChats.general.length>40) D.coachChats.general=D.coachChats.general.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('coach-typing'); if(d) d.remove();
    appendAiMsg(feed,'bot',ispt?'Erro de conexão.':'Connection error.');
  }
}

// monta um treino clicável a partir do JSON que o Coach devolveu
function installCoachWorkout(p){
  const exs=(p.exercises||[]).filter(e=>e&&e.name).map(e=>({name:String(e.name),sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:String(e.notes||'')}));
  if(!exs.length) return false;
  // garante o cardio final (regra de 1h) se a IA não incluiu
  if(!/min/i.test(exs[exs.length-1].reps||'') && typeof _cardioFinisher==='function') exs.push(_cardioFinisher());
  D.quickWorkout={ id:Date.now(), name:(p.title||'🤖 Treino do Coach'), focus:(p.focus||'Personalizado'), exercises:exs, ts:Date.now(), quick:true, ai:true };
  save();
  if(typeof renderQuickWorkout==='function') renderQuickWorkout();
  // cartão no chat com resumo + botão pra abrir
  const el=document.getElementById('coach-feed');
  if(el){
    const summary=exs.map((e,i)=>`${esc(i+1)}. <strong>${esc(e.name)}</strong> — ${esc(e.sets)}×${esc(e.reps)}`).join('<br>');
    const div=document.createElement('div'); div.className='ai-msg ai';
    div.innerHTML=`<div class="ai-bubble"><div style="font-family:'Bebas Neue',sans-serif;color:var(--gold);font-size:20px;margin-bottom:2px">${esc((p.title||'TREINO').toUpperCase())}</div><div style="font-size:12px;color:var(--dim);margin-bottom:8px">${esc(p.focus||'')} · ${esc(exs.length)} exercícios</div><div style="font-size:13px;line-height:1.8">${summary}</div><button onclick="openCoachWorkout()" class="btn btn-gold btn-full" style="padding:12px;margin-top:12px">▶ Abrir treino clicável</button></div>`;
    el.appendChild(div); setTimeout(()=>el.scrollTop=el.scrollHeight,50);
  }
  // guarda no histórico como texto pra reidratar depois
  if(!D.coachChats) D.coachChats={}; if(!D.coachChats.general) D.coachChats.general=[];
  D.coachChats.general.push({role:'bot',content:'Montei o treino **'+(p.title||'Treino')+'** ('+exs.length+' exercícios). Abra na aba Treino, no card do topo.'});
  save();
  return true;
}
function openCoachWorkout(){
  closeSheet('coach-ov');
  goPage('workout');
  if(typeof renderQuickWorkout==='function') renderQuickWorkout();
  setTimeout(()=>{ const c=document.getElementById('quick-workout-section'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); }, 140);
}

// lança uma refeição do Coach no diário de hoje (kcal + proteína)
function installCoachMeal(p){
  const items=(p.items||[]).filter(f=>f&&f.name).map(f=>({name:String(f.name),kcal:parseInt(f.kcal)||0,prot:parseInt(f.prot)||0}));
  if(!items.length) return false;
  if(!D.extraFoods) D.extraFoods={};
  if(!D.extraFoods[TODAY]) D.extraFoods[TODAY]=[];
  const now=new Date(); const time=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  items.forEach(f=>{ D.extraFoods[TODAY].push({name:f.name,kcal:f.kcal,prot:f.prot,ts:Date.now(),time,coach:true}); });
  save();
  if(typeof renderExtraFoods==='function') renderExtraFoods();
  if(typeof renderGoalCard==='function') renderGoalCard();
  const totK=items.reduce((a,f)=>a+f.kcal,0), totP=items.reduce((a,f)=>a+f.prot,0);
  const el=document.getElementById('coach-feed');
  if(el){
    const rows=items.map(f=>`<strong>${esc(f.name)}</strong> — <span style="color:var(--gold)">${esc(f.kcal)} kcal</span> · ${esc(f.prot)}g P`).join('<br>');
    const div=document.createElement('div'); div.className='ai-msg ai';
    div.innerHTML=`<div class="ai-bubble"><div style="font-family:'Bebas Neue',sans-serif;color:var(--gold);font-size:20px;margin-bottom:4px">${esc((p.title||'REFEIÇÃO').toUpperCase())}</div><div style="font-size:13px;line-height:1.8">${rows}</div><div style="font-size:13px;margin-top:8px;font-weight:700">Total: <span style="color:var(--gold)">${esc(totK)} kcal</span> · ${esc(totP)}g proteína</div><div style="font-size:12px;color:var(--green);margin-top:6px;font-weight:700">✓ Lançado no seu dia</div></div>`;
    el.appendChild(div); setTimeout(()=>el.scrollTop=el.scrollHeight,50);
  }
  if(!D.coachChats) D.coachChats={}; if(!D.coachChats.general) D.coachChats.general=[];
  D.coachChats.general.push({role:'bot',content:'Lancei **'+(p.title||'refeição')+'** no seu dia: '+totK+' kcal, '+totP+'g proteína.'});
  save();
  return true;
}

function initTrainerChat() {
  const chats = D.coachChats||{};
  if(chats.trainer&&chats.trainer.length) {
    // Restore chats to each session's feed (simplified: show in first session)
  } else {
    // No init needed — coach responds on first message
  }
}

function initNutChat() {
  const feed = document.getElementById('nut-chat-feed');
  if(!feed) return;
  const chats = (D.coachChats||{}).nutritionist||[];
  if(chats.length){
    chats.slice(-10).forEach(m=>appendAiMsg('nut-chat-feed',m.role,m.content));
  } else {
    const intro = lang==='pt'
      ?'Pronto. Seu plano de 7 dias está carregado. Tire suas dúvidas, peça substituições ou ajustes.'
      :'Ready. Your 7-day plan is loaded. Ask questions, request substitutions or adjustments.';
    appendAiMsg('nut-chat-feed','bot',intro);
  }
}

function renderQuickChips(elId, keys, sendFn) {
  const wrap = document.getElementById(elId); if(!wrap) return;
  wrap.innerHTML = keys.map(k=>`<div class="qchip" onclick="${sendFn}(this)">${esc(tr(k))}</div>`).join('');
}

// converte markdown simples da IA em HTML com o estilo do app
function mdToHtml(t){
  if(t==null) return '';
  let s = String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // títulos
  s = s.replace(/^###\s+(.+)$/gm,'<div style="font-weight:800;color:var(--gold);margin:9px 0 2px;font-size:13px;letter-spacing:.3px;text-transform:uppercase">$1</div>');
  s = s.replace(/^##\s+(.+)$/gm,'<div style="font-family:\'Bebas Neue\',sans-serif;color:var(--text);margin:11px 0 3px;font-size:19px;letter-spacing:.5px">$1</div>');
  s = s.replace(/^#\s+(.+)$/gm,'<div style="font-family:\'Bebas Neue\',sans-serif;color:var(--gold);margin:8px 0 4px;font-size:23px;letter-spacing:.5px">$1</div>');
  // negrito / itálico
  s = s.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+?)\*(?=[^*\w]|$)/g,'$1<em>$2</em>');
  // listas com marcador
  s = s.replace(/^\s*[-*•]\s+(.+)$/gm,'<div style="padding-left:15px;position:relative;margin:3px 0"><span style="position:absolute;left:0;color:var(--gold)">•</span>$1</div>');
  // listas numeradas
  s = s.replace(/^\s*(\d+)\.\s+(.+)$/gm,'<div style="padding-left:20px;position:relative;margin:3px 0"><span style="position:absolute;left:0;color:var(--gold);font-weight:700">$1.</span>$2</div>');
  // linha divisória
  s = s.replace(/^\s*---+\s*$/gm,'<div style="height:1px;background:var(--bdr);margin:10px 0"></div>');
  // quebras de linha (sem duplicar em volta dos blocos)
  s = s.replace(/\n{2,}/g,'<br><br>').replace(/\n/g,'<br>');
  s = s.replace(/<\/div>\s*<br>/g,'</div>').replace(/<br>\s*(<div)/g,'$1');
  return s;
}
function appendAiMsg(feedId, role, text) {
  const feed = document.getElementById(feedId); if(!feed) return;
  const time = new Date().toLocaleTimeString(lang==='pt'?'pt-BR':'en-US',{hour:'2-digit',minute:'2-digit'});
  const div = document.createElement('div'); div.className='ai-msg '+role;
  div.innerHTML = `<div class="ai-bubble">${mdToHtml(text)}</div><div class="ai-msg-time">${esc(time)}</div>`;
  feed.appendChild(div);
  setTimeout(()=>feed.scrollTop=feed.scrollHeight,50);
}

function showTypingInFeed(feedId, typingId) {
  const feed = document.getElementById(feedId); if(!feed) return;
  const d = document.createElement('div'); d.className='ai-msg bot'; d.id=typingId;
  d.innerHTML='<div class="ai-bubble"><div class="typing-ind"><div class="td"></div><div class="td"></div><div class="td"></div></div></div>';
  feed.appendChild(d); setTimeout(()=>feed.scrollTop=feed.scrollHeight,50);
}

const COACH_TIPS_NUT = [
  {k:['proteína','protein','carne','frango'],r:'Mire em 1.6–2.2g de proteína por kg de peso. Para 80kg, isso é 130–180g/dia. Distribua em 3–4 refeições. Frango, ovos, peixe e whey são fontes densas.'},
  {k:['caloria','kcal','déficit','superávit'],r:'Para perda de gordura: déficit de 300–500 kcal/dia. Para ganho muscular: superávit de 200–300 kcal. Calcule sua TMB × fator de atividade primeiro.'},
  {k:['jejum','janela','comer'],r:'Na janela alimentar do jejum, priorize proteína e vegetais primeiro. Evite compensar as horas de jejum com excesso calórico — isso anula o benefício.'},
  {k:['café','manhã','breakfast'],r:'Café da manhã rico em proteína melhora saciedade e mantém massa muscular. Ovos, iogurte grego, queijo cottage ou whey são ótimas opções.'},
  {k:['carbo','carb','arroz','massa','pão'],r:'Carbs peri-treino (antes/depois) potencializam performance e recuperação. Fora do treino, prefira fontes de baixo índice glicêmico: arroz integral, batata-doce, aveia.'},
  {k:['gordura','fat','azeite','abacate'],r:'Gorduras boas (omega-3, azeite, abacate) são essenciais para hormônios e absorção de vitaminas. Mire em 20–35% das calorias totais vindas de gordura.'},
  {k:['suplemento','whey','creatina'],r:'Creatina monoidrato (3–5g/dia) é o suplemento mais estudado e eficaz para força e volume. Whey é conveniente pós-treino mas não substituí comida real.'},
  {k:['água','hidrat'],r:'Meta: 35ml por kg de peso corporal por dia. Em dias de treino intenso, adicione 500–700ml. Urina amarelo-claro é o indicador mais simples de hidratação adequada.'},
  {k:['dieta','keto','paleo','low'],r:'Toda dieta que funciona tem um ponto em comum: controle calórico e adesão. A melhor dieta é a que você consegue manter. Keto, paleo e low-carb funcionam — o que importa é consistência.'},
];
const COACH_TIPS_TRAIN = [
  {k:['série','rep','volume','set'],r:'Para hipertrofia: 10–20 séries por músculo por semana, 6–12 reps por série, com carga próxima à falha (2–3 reps de reserva). Progrida carga ou volume semana a semana.'},
  {k:['descanso','rest','recover'],r:'Músculos crescem no descanso, não no treino. Durma 7–9h. Respeite 48h de recuperação entre sessões do mesmo grupo muscular.'},
  {k:['cardio','aeróbico','corrida'],r:'Para saúde cardiovascular: 150min/semana de cardio moderado. Para perda de gordura: cardio LISS em jejum matinal ou HIIT 2–3x/semana de 15–20min pós-treino de força.'},
  {k:['aquecimento','warm'],r:'5–10min de aquecimento geral (bike, pular corda) + séries de aquecimento com 40–60% da carga. Aquecimento reduz lesão e melhora performance.'},
  {k:['progresso','progressão','platô'],r:'Sem progressão de carga ou volume, não há ganho. Aumente carga quando conseguir todas as reps com boa técnica. Se travou, varie o estímulo: tempo sob tensão, drop sets, super sets.'},
  {k:['joelho','costas','dor','lesão'],r:'Dor é sinal. Pare o exercício que dói e substitua por uma variação sem dor. Nunca treine em cima de inflamação. Consulte um fisioterapeuta para lesões persistentes.'},
  {k:['hipertrofia','músculo','volume','massa'],r:'Pilares da hipertrofia: tensão mecânica (carga alta), dano muscular (excêntrico lento) e estresse metabólico (pouco descanso). Você precisa dos três.'},
  {k:['força','1rm','powerlifting'],r:'Para força máxima: 3–6 reps, 3–6 séries, 3–5min de descanso, foco em agachamento/terra/supino/desenvolvimento. Periodize com semanas de descarga a cada 4–6 semanas.'},
  {k:['iniciante','começ','começar'],r:'Como iniciante, qualquer treino funciona — o estímulo novidade já gera adaptação. Foque em aprender a técnica antes de adicionar carga. 3x por semana full body é o melhor ponto de partida.'},
  {k:['frequência','quantas vezes','por semana'],r:'Cada músculo se beneficia de ser treinado 2x/semana. Com 3 dias: full body. Com 4 dias: upper/lower. Com 5–6 dias: push/pull/leg. Consistência bate qualquer split complexo.'},
];

function _coachFallback(msg, type){
  const lower = msg.toLowerCase();
  const tips = type==='nut' ? COACH_TIPS_NUT : COACH_TIPS_TRAIN;
  const match = tips.find(t=>t.k.some(k=>lower.includes(k)));
  return match ? match.r : (type==='nut'
    ? 'Dica geral: foque em proteína suficiente, déficit calórico moderado e consistência. Ative o coach IA com sua API Key para perguntas personalizadas.'
    : 'Dica geral: progressive overload, descanso adequado e consistência são os pilares. Ative o coach IA com sua API Key para orientações personalizadas.');
}

async function sendNutMsg() {
  const inp = document.getElementById('nut-input');
  const msg = inp.value.trim(); if(!msg) return;
  if(!D.apiKey){
    const q = document.getElementById('nut-input')?.value?.trim()||'';
    if(!q) return;
    document.getElementById('nut-input').value='';
    const feed = document.getElementById('nut-chat-feed');
    if(feed){ feed.innerHTML += `<div class="ai-msg user">${esc(q)}</div><div class="ai-msg ai">💡 ${esc(_coachFallback(q,'nut'))}<br><br><span style="font-size:11px;color:var(--dim)">Ative o Coach IA com sua API Key para respostas personalizadas →</span></div>`; feed.scrollTop=9999; }
    return;
  }
  inp.value=''; document.getElementById('nut-send-btn').disabled=true;
  appendAiMsg('nut-chat-feed','user',msg);
  showTypingInFeed('nut-chat-feed','nut-typing');
  if(!D.coachChats) D.coachChats={trainer:[],nutritionist:[]};
  D.coachChats.nutritionist.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const msgs=[...D.coachChats.nutritionist.slice(-10).map(m=>({role:m.role==='bot'?'assistant':'user',content:m.content})),{role:'user',content:msg}];
  try{
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:500,system:NUT_SYSTEM(ispt),messages:msgs})});
    const data=await res.json();
    const d=document.getElementById('nut-typing');if(d)d.remove();
    const reply=data.content?.[0]?.text||'Erro.';
    appendAiMsg('nut-chat-feed','bot',reply);
    D.coachChats.nutritionist.push({role:'bot',content:reply});
    if(D.coachChats.nutritionist.length>40)D.coachChats.nutritionist=D.coachChats.nutritionist.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('nut-typing');if(d)d.remove();
    appendAiMsg('nut-chat-feed','bot',ispt?'Erro de conexão.':'Connection error.');
  }finally{document.getElementById('nut-send-btn').disabled=false;}
}

async function sendWoMsg(dayKey) {
  const inp = document.getElementById('wo-input-'+dayKey);
  const feed = 'wo-feed-'+dayKey;
  const msg = inp.value.trim(); if(!msg) return;
  if(!D.apiKey){
    const q = inp?.value?.trim()||msg;
    inp.value='';
    const feedEl = document.getElementById(feed);
    if(feedEl){ feedEl.innerHTML += `<div class="ai-msg user">${esc(q)}</div><div class="ai-msg ai">💡 ${esc(_coachFallback(q,'trainer'))}<br><br><span style="font-size:11px;color:var(--dim)">Ative o Coach IA com sua API Key para respostas personalizadas →</span></div>`; feedEl.scrollTop=9999; }
    return;
  }
  inp.value='';
  appendAiMsg(feed,'user',msg);
  showTypingInFeed(feed,'wo-typing-'+dayKey);
  if(!D.coachChats) D.coachChats={trainer:[],nutritionist:[]};
  D.coachChats.trainer.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const _ctx = (typeof workoutContextText==='function') ? workoutContextText(dayKey) : '';
  const _sys = _ctx ? (TRAINER_SYSTEM(ispt)+'\n\nEXERCÍCIOS DO TREINO DE HOJE: '+_ctx+'\nQuando o usuário citar "o exercício", um número ou um nome, use esta lista pra saber do que ele fala.') : TRAINER_SYSTEM(ispt);
  const msgs=[...D.coachChats.trainer.slice(-10).map(m=>({role:m.role==='bot'?'assistant':'user',content:m.content})),{role:'user',content:msg}];
  try{
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:600,system:_sys,messages:msgs})});
    const data=await res.json();
    const d=document.getElementById('wo-typing-'+dayKey);if(d)d.remove();
    const reply=data.content?.[0]?.text||'Erro.';
    appendAiMsg(feed,'bot',reply);
    D.coachChats.trainer.push({role:'bot',content:reply});
    if(D.coachChats.trainer.length>40)D.coachChats.trainer=D.coachChats.trainer.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('wo-typing-'+dayKey);if(d)d.remove();
    appendAiMsg(feed,'bot',lang==='pt'?'Erro de conexão.':'Connection error.');
  }
}

function woQuick(el, dayKey) {
  document.getElementById('wo-input-'+dayKey).value = el.textContent;
  sendWoMsg(dayKey);
}

function renderNutQChips() {
  const wrap = document.getElementById('nut-qchips'); if(!wrap) return;
  wrap.innerHTML = ['nut_qr1','nut_qr2','nut_qr3','nut_qr4'].map(k=>`<div class="qchip" onclick="nutQuick(this)">${esc(tr(k))}</div>`).join('');
}

function nutQuick(el) {
  document.getElementById('nut-input').value = el.textContent;
  sendNutMsg();
}
