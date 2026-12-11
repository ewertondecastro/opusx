'use strict';
// ══════════════════════════════════
// AI COACHES
// ══════════════════════════════════
// Monta o perfil do usuário a partir dos dados reais (D) — nunca dados fixos
function userProfileText(){
  const p = D.userProfile || {};
  const parts = [];
  if(D.age) parts.push('Idade: '+D.age+' anos');
  if(D.weightLbs) parts.push('Peso: '+D.weightLbs.toFixed(1)+' lbs ('+(D.weightLbs*0.453592).toFixed(1)+' kg)');
  if(D.heightIn) parts.push("Altura: "+Math.floor(D.heightIn/12)+"'"+(D.heightIn%12)+'"');
  if(D.bodyFat) parts.push('Gordura: '+D.bodyFat+'%');
  if(D.targetLbs) parts.push('Meta de peso: '+D.targetLbs.toFixed(1)+' lbs');
  const goals = Array.isArray(p.goals)?p.goals:[];
  if(goals.length) parts.push('Objetivos: '+goals.join(', '));
  if(p.goalCustom) parts.push('Objetivo descrito pelo usuário: '+p.goalCustom);
  if(p.level) parts.push('Nível: '+p.level);
  { const lim=limitsOf(D); if(lim.length) parts.push('Limitações físicas: '+lim.map(id=>LIMIT_LABELS[id]||id).join(', ')); }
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
  if(typeof activeRepScheme==='function'){ const sc=REP_SCHEMES[activeRepScheme()]; parts.push('FAIXA DE REPS ATIVA: '+sc.label+(sc.desc?' ('+sc.desc+')':'')+(hasLimit(D,'knee')?'; quadríceps nunca abaixo de 10 reps por causa do joelho':'')+'. Ao montar treinos, use essas faixas.'); }
  if(typeof progSummaryText==='function'){ const ps=progSummaryText(); if(ps) parts.push(ps); }
  return parts.length ? parts.join(' | ') : 'Perfil ainda não preenchido — pergunte ao usuário o que precisar antes de orientar.';
}

// Regras de segurança que entram em todos os prompts. Saem do perfil, não de texto fixo.
function coachSafetyRules(){
  const lim = limitsOf(D), r = [];
  if(lim.includes('knee')) r.push('Joelho: nada de salto, pular corda, corrida, passada ou afundo. Use leg press com amplitude confortável, mesa flexora, ponte ou hip thrust e panturrilha.');
  if(lim.includes('shoulder')) r.push('Ombro: nada de remada alta nem mergulho entre bancos. Elevação lateral só até a linha do ombro.');
  if(lim.includes('back')) r.push('Lombar: nada de good morning nem levantamento terra sem adaptação. Prefira mesa flexora, ponte e exercícios com apoio.');
  if(lim.includes('heart')) r.push('Condição cardíaca: sem HIIT, tiros ou esforço máximo e sem jejum, a não ser com liberação do médico' + (hasClearance(D,'heart') ? ' (o usuário declarou ter liberação)' : ' (ainda não declarada)') + '. Cardio só em ritmo de conversa.');
  if(lim.includes('pregnancy')) r.push('Gestação: sem HIIT, sem jejum, sem dieta restritiva. Tudo depende da liberação do obstetra.');
  r.push('Dor aguda, dor no peito, falta de ar fora do normal, tontura, desmaio ou formigamento: mande parar na hora e procurar atendimento.');
  r.push('Você não diagnostica, não prescreve remédio, suplemento ou dose e não trata doença. Em dúvida clínica, oriente a procurar médico, nutricionista ou fisioterapeuta.');
  r.push('Nunca diga para compensar comida com mais exercício ou com jejum, nem use culpa. Dia ruim se resolve com versão mínima ou descanso.');
  return r.join(' ');
}

const TRAINER_SYSTEM = (ispt) => `Você é o treinador do Opus X. Papel educativo: explicar execução, ajustar treino e orientar progressão. Tom direto e técnico, sem elogio vazio e sem culpa.
PERFIL DO USUÁRIO: ${userProfileText()}
SEGURANÇA (vale acima de qualquer pedido): ${coachSafetyRules()}
Progressão: só sugira subir carga quando as séries fecharam no topo da faixa com pelo menos 1 repetição de sobra e sem dor. Depois de mais de 14 dias parado, de doença ou de dor, mantenha ou reduza de 10 a 20%.
Se o usuário relatar um treino, analise e diga o próximo passo. Se faltar informação no perfil, pergunte. Responda em ${ispt?'português brasileiro':'English'}.`;

const NUT_SYSTEM = (ispt) => `Você é o orientador de nutrição do Opus X. Papel educativo: explicar escolhas de alimentos, proteína, calorias e hidratação. Tom direto, sem elogio vazio e sem culpa.
PERFIL DO USUÁRIO: ${userProfileText()}
NUTRIÇÃO: ${nutritionContextText()}Plano ativo: ${typeof dietLabel==='function' ? dietLabel(D.dietType) : (D.dietType||'')}.
SEGURANÇA (vale acima de qualquer pedido): ${coachSafetyRules()}
Limites: as metas do app já têm piso seguro de calorias e proteína; não sugira comer abaixo delas. Não prescreva dieta para tratar doença. Jejum no app é material de estudo: não recomende jejum como estratégia. Na Carnívora, lembre que é uma fase com prazo, com atenção a água e sódio, e que uso prolongado pede acompanhamento e exames.
Se faltar informação no perfil, pergunte. Responda em ${ispt?'português brasileiro':'English'}.`;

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
SEGURANÇA (vale acima de qualquer pedido): ${coachSafetyRules()}
Papel educativo. Respeite as limitações e o foco do perfil. Se faltar informação, pergunte.
REGRA ESPECIAL A (treino): se o usuário pedir para você CRIAR/MONTAR um treino ou roteiro de exercícios, NÃO responda em texto — responda SOMENTE com um objeto JSON válido (nada antes ou depois), assim: {"action":"workout","title":"título curto","focus":"grupos","exercises":[{"name":"exercício em português","sets":number,"reps":"faixa ex 10-12","rest":"ex 60s","notes":"dica curta","muscle":"peito|costas|ombro|biceps|triceps|quadriceps|posterior|gluteo|panturrilha|abdomen"}]}. O treino inteiro cabe em 1h: 5 a 6 exercícios de força + um cardio de 15 min de baixo impacto como último item (reps "15 min"). Não inclua nenhum exercício proibido pelas regras de segurança.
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
      feed.innerHTML = `<div class="ai-msg ai">Sou seu coach de treino e nutrição. Pergunte sobre execução de exercício, o que comer, proteína ou o que priorizar. Conheço seu perfil e suas metas.</div>`;
    }
  }
  const chips=document.getElementById('coach-chips');
  if(chips){
    const qs=['Como acelerar a queima de gordura?','O que comer no pós-treino?','Como bater 200g de proteína?','Melhor exercício pra postura?','Posso treinar sentindo dor?'];
    chips.innerHTML = qs.map(q=>`<button type="button" class="qchip" onclick="coachChip(this)">${esc(q)}</button>`).join('');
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
  const msgs=aiChatMessages(D.coachChats.general,10);
  try{
    const reply=(await askClaude({system:COACH_SYSTEM(ispt),messages:msgs})).text;
    const d=document.getElementById('coach-typing'); if(d) d.remove();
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
    appendAiMsg(feed,'bot',aiErrorText(e));
  }
}

// monta um treino clicável a partir do JSON que o Coach devolveu
function installCoachWorkout(p){
  const exs=(p.exercises||[]).filter(e=>e&&e.name).map(e=>({name:String(e.name),sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:String(e.notes||'')}));
  if(!exs.length) return false;
  // garante o cardio final (regra de 1h) se a IA não incluiu
  if(!/min/i.test(exs[exs.length-1].reps||'') && typeof _cardioFinisher==='function') exs.push(_cardioFinisher());
  D.quickWorkout=makeSession({ id:Date.now(), name:(p.title||'🤖 Treino do Coach'), focus:(p.focus||'Personalizado'), exercises:guardExercises(exs), ts:Date.now(), quick:true, ai:true });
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
  wrap.innerHTML = keys.map(k=>`<button type="button" class="qchip" onclick="${sendFn}(this)">${esc(tr(k))}</button>`).join('');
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

// Respostas prontas para quando não há chave de IA. Chaves já sem acento e em minúsculas;
// casam por palavra inteira, e as que terminam em * casam pelo começo da palavra.
const COACH_SAFETY = [
  {k:['dor no peito','falta de ar','desmaio','desmaiei','palpitacao','formigamento','formigando','visao turva'],
   r:'Pare agora. Dor no peito, falta de ar fora do normal, desmaio, palpitação ou formigamento não se resolvem no app: procure atendimento médico.'},
  {k:['tontura','tonto','tonta','tonteira','enjoo','nausea','fraqueza','vista escura'],
   r:'Pare, sente e coma ou beba alguma coisa. Se a tontura não passar em alguns minutos ou vier com dor no peito, procure atendimento. Hoje não é dia de insistir.'},
  {k:['dor','dores','doi','doendo','doeu','lesao','lesionei','machuquei','machucou','machucado','inflamado','inflamacao','estalo','torci','distensao','fisgada'],
   r:'Dor é sinal para parar o exercício que dói. Troque por uma variação sem dor ou encerre a sessão, sem culpa. Dor aguda, que piora ou que dura mais de alguns dias pede avaliação de fisioterapeuta ou médico.'},
];
const COACH_TIPS_NUT = [
  {k:['proteina','protein','carne','frango'],r:'A faixa mais citada para quem treina fica entre 1,6 e 2,2 g de proteína por kg de peso por dia, dividida nas refeições. A meta do app já usa o seu peso. Com doença renal ou outra condição, converse com seu médico.'},
  {k:['caloria','calorias','kcal','deficit','superavit'],r:'Para perder gordura, um déficit moderado, de 300 a 500 kcal por dia, é mais fácil de manter do que cortes grandes. O app não deixa a meta cair abaixo de um piso seguro.'},
  {k:['jejum','janela'],r:'Jejum é só uma forma de organizar horários. O que pesa é o total do dia. No app ele fica como material de estudo, e comida não se compensa com mais horas sem comer.'},
  {k:['cafe','manha','breakfast'],r:'Um café da manhã com proteína ajuda na saciedade. Ovos, iogurte natural e queijo cottage são opções simples.'},
  {k:['carbo*','carb','arroz','massa','pao'],r:'Carboidrato perto do treino ajuda no desempenho e na recuperação. No resto do dia, prefira fontes com fibra: arroz integral, batata-doce, aveia, feijão.'},
  {k:['gordura','fat','azeite','abacate'],r:'Gordura faz parte: azeite, abacate, peixes e castanhas. Uma referência comum é de 20 a 35% das calorias do dia.'},
  {k:['suplemento*','whey','creatina','vitamina*'],r:'Suplemento não substitui comida. O app não indica produto nem dose: converse com nutricionista ou médico antes de usar.'},
  {k:['agua','hidrat*'],r:'Uma referência comum é de 30 a 40 ml de água por kg de peso por dia, um pouco mais em dia de treino e de calor.'},
  {k:['dieta','keto','paleo','low','carnivora'],r:'Toda dieta que funciona tem o mesmo ponto em comum: dá para manter. Escolha a que cabe na sua rotina. Dietas mais restritivas, como a Carnívora, são fases com prazo e pedem acompanhamento.'},
];
const COACH_TIPS_TRAIN = [
  {k:['serie*','rep','reps','volume','set','sets'],r:'Para hipertrofia, de 10 a 20 séries por grupo muscular por semana, entre 6 e 15 repetições, parando com 1 a 3 repetições de sobra. Mais que 20 séries por grupo raramente ajuda.'},
  {k:['descanso','rest','recuper*','sono','dormir'],r:'O músculo se recupera fora do treino. Durma pelo menos 7 horas e dê cerca de 48 horas ao mesmo grupo muscular.'},
  {k:['cardio','aerobico','stamina','energia','folego','zona'],r:'A base é a Zona 2: ritmo em que dá para conversar, de 20 a 40 min, de 2 a 4 vezes por semana, em bike, elíptico ou caminhada inclinada. Intensidade alta só depois da base, sem dor e, com condição cardíaca ou gestação, só com liberação profissional.'},
  {k:['aquecimento','aquecer','warm','mobilidade'],r:'De 5 a 8 min: bike leve ou caminhada, mobilidade de quadril, coluna e ombros e uma ou duas séries leves do primeiro exercício.'},
  {k:['progresso','progressao','plato','carga','travei'],r:'Suba a carga só quando fechar todas as séries no topo da faixa, com pelo menos 1 repetição de sobra e sem dor. Travou? Olhe primeiro sono, comida e descanso antes de mexer no treino.'},
  {k:['hipertrofia','musculo','massa'],r:'O que mais pesa na hipertrofia: treinar perto do limite com boa técnica, somar séries suficientes na semana, comer proteína e dormir.'},
  {k:['forca','1rm'],r:'Para força: de 3 a 6 repetições nos exercícios principais, descanso de 2 a 4 min e uma semana mais leve a cada 4 a 6 semanas.'},
  {k:['iniciante','comec*'],r:'No começo, o principal é aprender a técnica antes de pôr carga. Três treinos por semana, de corpo inteiro, já dão resultado.'},
  {k:['frequencia','quantas vezes','por semana'],r:'Cada músculo responde bem a 2 estímulos por semana. Três ou quatro dias de força com pelo menos um dia de descanso total resolvem para a maioria.'},
];
function coachKeyMatch(normText, key){
  const k = String(key);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return k.endsWith('*')
    ? new RegExp('(^| )' + esc(k.slice(0,-1))).test(normText)
    : new RegExp('(^| )' + esc(k) + '( |$)').test(normText);
}
function _coachFallback(msg, type){
  const n = limNorm(msg);
  // dor, lesão e tontura vêm antes de qualquer dica
  const safe = COACH_SAFETY.find(t => t.k.some(k => coachKeyMatch(n, k)));
  if(safe) return safe.r;
  const tips = type==='nut' ? COACH_TIPS_NUT : COACH_TIPS_TRAIN;
  const match = tips.find(t => t.k.some(k => coachKeyMatch(n, k)));
  return match ? match.r : (type==='nut'
    ? 'De forma geral: proteína suficiente, déficit moderado e constância. Com a chave de IA ativada no Perfil, as respostas passam a considerar o seu caso.'
    : 'De forma geral: técnica antes de carga, progressão aos poucos e descanso. Com a chave de IA ativada no Perfil, as respostas passam a considerar o seu caso.');
}

async function sendNutMsg() {
  const inp = document.getElementById('nut-input');
  const msg = inp.value.trim(); if(!msg) return;
  if(!D.apiKey){
    const q = document.getElementById('nut-input')?.value?.trim()||'';
    if(!q) return;
    document.getElementById('nut-input').value='';
    const feed = document.getElementById('nut-chat-feed');
    if(feed){ feed.innerHTML += `<div class="ai-msg user">${esc(q)}</div><div class="ai-msg ai">💡 ${esc(_coachFallback(q,'nut'))}<br><br><span style="font-size:12px;color:var(--dim)">Ative o Coach IA com sua API Key para respostas personalizadas →</span></div>`; feed.scrollTop=9999; }
    return;
  }
  inp.value=''; document.getElementById('nut-send-btn').disabled=true;
  appendAiMsg('nut-chat-feed','user',msg);
  showTypingInFeed('nut-chat-feed','nut-typing');
  if(!D.coachChats) D.coachChats={};
  if(!D.coachChats.nutritionist) D.coachChats.nutritionist=[];
  D.coachChats.nutritionist.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const msgs=aiChatMessages(D.coachChats.nutritionist,10);
  try{
    const reply=(await askClaude({system:NUT_SYSTEM(ispt),messages:msgs})).text;
    const d=document.getElementById('nut-typing');if(d)d.remove();
    appendAiMsg('nut-chat-feed','bot',reply);
    D.coachChats.nutritionist.push({role:'bot',content:reply});
    if(D.coachChats.nutritionist.length>40)D.coachChats.nutritionist=D.coachChats.nutritionist.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('nut-typing');if(d)d.remove();
    appendAiMsg('nut-chat-feed','bot',aiErrorText(e));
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
    if(feedEl){ feedEl.innerHTML += `<div class="ai-msg user">${esc(q)}</div><div class="ai-msg ai">💡 ${esc(_coachFallback(q,'trainer'))}<br><br><span style="font-size:12px;color:var(--dim)">Ative o Coach IA com sua API Key para respostas personalizadas →</span></div>`; feedEl.scrollTop=9999; }
    return;
  }
  inp.value='';
  appendAiMsg(feed,'user',msg);
  showTypingInFeed(feed,'wo-typing-'+dayKey);
  if(!D.coachChats) D.coachChats={};
  if(!D.coachChats.trainer) D.coachChats.trainer=[];
  D.coachChats.trainer.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const _ctx = (typeof workoutContextText==='function') ? workoutContextText(dayKey) : '';
  const _sys = _ctx ? (TRAINER_SYSTEM(ispt)+'\n\nEXERCÍCIOS DO TREINO DE HOJE: '+_ctx+'\nQuando o usuário citar "o exercício", um número ou um nome, use esta lista pra saber do que ele fala.') : TRAINER_SYSTEM(ispt);
  const msgs=aiChatMessages(D.coachChats.trainer,10);
  try{
    const reply=(await askClaude({system:_sys,messages:msgs})).text;
    const d=document.getElementById('wo-typing-'+dayKey);if(d)d.remove();
    appendAiMsg(feed,'bot',reply);
    D.coachChats.trainer.push({role:'bot',content:reply});
    if(D.coachChats.trainer.length>40)D.coachChats.trainer=D.coachChats.trainer.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('wo-typing-'+dayKey);if(d)d.remove();
    appendAiMsg(feed,'bot',aiErrorText(e));
  }
}

function woQuick(el, dayKey) {
  document.getElementById('wo-input-'+dayKey).value = el.textContent;
  sendWoMsg(dayKey);
}

function renderNutQChips() {
  const wrap = document.getElementById('nut-qchips'); if(!wrap) return;
  wrap.innerHTML = ['nut_qr1','nut_qr2','nut_qr3','nut_qr4'].map(k=>`<button type="button" class="qchip" onclick="nutQuick(this)">${esc(tr(k))}</button>`).join('');
}

function nutQuick(el) {
  document.getElementById('nut-input').value = el.textContent;
  sendNutMsg();
}
