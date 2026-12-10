'use strict';
// ══════════════════════════════════
// CUSTOM PLAN BUILDER
// ══════════════════════════════════
let _editingSessionIdx = -1; // -1 = new session

function switchPlanMode(mode){
  D.customPlan.active = (mode === 'custom');
  save();
  const on = 'flex:1;padding:10px;background:var(--gold);color:var(--gold-ink);border:none;font-size:11px;font-weight:700;letter-spacing:1px;cursor:pointer';
  const off = 'flex:1;padding:10px;background:transparent;color:var(--mid);border:none;font-size:11px;font-weight:700;letter-spacing:1px;cursor:pointer';
  ['opusx','aiplan','custom'].forEach(m=>{
    const el = document.getElementById('toggle-'+m);
    if(el) el.style.cssText = m===mode ? on : off;
  });
  document.getElementById('workout-sessions').style.display       = mode==='opusx' ? '' : 'none';
  document.getElementById('aiplan-section').style.display         = mode==='aiplan' ? '' : 'none';
  document.getElementById('custom-plan-section').style.display    = mode==='custom' ? '' : 'none';
  const exp = document.getElementById('plan-mode-explain');
  if(exp){
    exp.innerHTML = mode==='custom' ? 'É o <strong>seu</strong> plano — o Queima 60 (que montei pra você) e qualquer sessão que você criar.'
      : mode==='aiplan' ? 'Gere um plano semanal pelo seu <strong>objetivo</strong> (hipertrofia, força, etc.).'
      : 'Plano <strong>pronto</strong> de fábrica (modelo padrão embutido no app).';
  }
  if(mode==='custom') renderCustomPlan();
  if(mode==='aiplan') renderAIPlan();
}

// abre/fecha a área "Meu plano semanal"
function togglePlanArea(force){
  const body = document.getElementById('plan-area-body');
  const chev = document.getElementById('plan-area-chev');
  if(!body) return;
  const open = (typeof force==='boolean') ? force : (body.style.display==='none');
  body.style.display = open ? '' : 'none';
  if(chev) chev.textContent = open ? '▾ fechar' : '▸ abrir';
}

// Card "Treino de hoje" no topo (sempre visível)
function renderTodayHero(){
  const el = document.getElementById('today-hero'); if(!el) return;
  const cust = (typeof getCustomTodaySession==='function') ? getCustomTodaySession() : undefined;
  // Se há treino montado na hora, ele já aparece na seção própria — não duplica aqui
  let inner;
  if(cust && cust!=='rest'){
    const total=(cust.exercises||[]).length;
    const done=(cust.exercises||[]).filter((_,i)=>(D.exChecked||{})['cu_'+cust.id+'_ex_'+i]).length;
    inner = `<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:3px">🎯 Treino de hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text);letter-spacing:.5px;line-height:1.05">${esc(cust.name)}</div>
      <div style="font-size:12px;color:var(--mid);margin-top:3px">${esc(cust.focus||'')} · ${esc(done)}/${esc(total)} feitos</div>
      <button onclick="openTodayInPlan(${jsVal(cust.id)})" class="btn btn-gold btn-full" style="padding:13px;margin-top:12px">COMEÇAR TREINO ↓</button>`;
  } else if(cust==='rest'){
    inner = `<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:3px">🎯 Treino de hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text)">😴 Descanso</div>
      <div style="font-size:12px;color:var(--mid);margin-top:3px">Recuperação ativa: caminhada leve, hidratação e sono.</div>`;
  } else {
    const hasBurn = ((D.customPlan||{}).sessions||[]).some(s=>s.preset==='burn60');
    inner = `<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:3px">🎯 Treino de hoje</div>
      <div style="font-size:14px;color:var(--mid);margin-top:2px">${esc(hasBurn?'Abra seu plano semanal e defina os dias — ou monte um treino avulso no botão abaixo.':'Você ainda não tem um plano ativo. Carregue o Queima 60 (força + cardio em 1h) ou monte um treino avulso.')}</div>
      ${hasBurn
        ? `<button onclick="togglePlanArea(true);switchPlanMode('custom')" class="btn btn-outline btn-full" style="padding:12px;margin-top:12px">📅 Abrir meu plano semanal</button>`
        : `<button onclick="loadBurnPlan()" class="btn btn-gold btn-full" style="padding:13px;margin-top:12px">🔥 Carregar plano Queima 60</button>`}`;
  }
  el.innerHTML = `<div style="margin:0 14px 12px;padding:16px;background:linear-gradient(135deg,var(--gold-bg),var(--s1));border:1px solid rgba(201,169,110,.35);border-radius:var(--r)">${inner}</div>`;
}

// abre/fecha uma sessão do plano (só a de hoje começa aberta)
function toggleCuSession(sid){
  D.cuOpen = D.cuOpen || {};
  const today = (typeof getCustomTodaySession==='function') ? getCustomTodaySession() : null;
  const isTodaySid = today && today!=='rest' && today.id===sid;
  const cur = Object.prototype.hasOwnProperty.call(D.cuOpen, sid) ? !!D.cuOpen[sid] : !!isTodaySid;
  D.cuOpen[sid] = !cur;
  save();
  renderCustomPlan();
}

// abre a área do plano, garante modo custom e rola até a sessão de hoje
function openTodayInPlan(sid){
  togglePlanArea(true);
  if(typeof switchPlanMode==='function') switchPlanMode('custom');
  D.cuOpen = D.cuOpen || {}; D.cuOpen[sid] = true; // garante a sessão aberta
  renderCustomPlan();
  setTimeout(()=>{ const c=document.getElementById('cs-card-'+sid); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); }, 90);
}

// ── AI PLAN — plano gerado pelo perfil do usuário ──────────────────────────
const _AI_PLAN_DATA = {
  hyper: {
    label:'Hipertrofia', color:'var(--gold)',
    sessions:[
      {title:'PUSH — Peito / Ombro / Tríceps', focus:'Volume e sobrecarga progressiva', exercises:[
        {name:'Supino Reto com Halteres',sets:'4',reps:'8–12',rest:'90s',load:'30–50 lb cada',notes:'Descida controlada 3s. Contração no topo.',yt:'supino+reto+halter+execução'},
        {name:'Desenvolvimento com Halteres',sets:'3',reps:'10–12',rest:'90s',load:'20–30 lb cada',notes:'Cotovelos 90° na descida. Sem arquear lombar.',yt:'desenvolvimento+halter+ombro'},
        {name:'Elevação Lateral',sets:'3',reps:'15',rest:'60s',load:'10–15 lb',notes:'Sem balançar. Pivô fora da articulação.',yt:'elevação+lateral+ombro'},
        {name:'Tríceps na Polia',sets:'3',reps:'12–15',rest:'60s',load:'25–35 lb',notes:'Cotovelos fixos. Extensão completa.',yt:'tríceps+polia+corda'},
        {name:'Flexão de Peito',sets:'3',reps:'15–20',rest:'60s',load:'Corporal',notes:'Corpo reto. Descida até tocar o chão.',yt:'flexão+peito+técnica'},
      ]},
      {title:'PULL — Costas / Bíceps',focus:'Amplitude e contração escápula',exercises:[
        {name:'Remada com Halteres (Unilateral)',sets:'4',reps:'10–12',rest:'90s',load:'35–50 lb',notes:'Puxar até o quadril. Retrair escápula.',yt:'remada+unilateral+halter+costas'},
        {name:'Pulldown na Polia',sets:'3',reps:'12',rest:'90s',load:'40–60 lb',notes:'Pegada aberta. Puxar até o queixo.',yt:'pulldown+polia+costas'},
        {name:'Remada Inclinada com Halteres',sets:'3',reps:'12',rest:'90s',load:'25–35 lb cada',notes:'Apoio no banco. Cotovelos próximos ao corpo.',yt:'remada+inclinada+halter'},
        {name:'Rosca Direta com Halteres',sets:'3',reps:'12',rest:'60s',load:'20–30 lb cada',notes:'Supinação no topo. Cotovelos fixos.',yt:'rosca+direta+halter'},
        {name:'Rosca Martelo',sets:'3',reps:'12',rest:'60s',load:'20–25 lb cada',notes:'Pegada neutra. Controle a descida.',yt:'rosca+martelo+bíceps'},
      ]},
      {title:'LEGS — Quadríceps / Posterior / Glúteos',focus:'Força e volume nas pernas',exercises:[
        {name:'Agachamento com Halteres (Goblet)',sets:'4',reps:'12–15',rest:'90s',load:'35–50 lb',notes:'Joelhos na linha dos pés. Desça abaixo do paralelo.',yt:'agachamento+goblet+halter+técnica'},
        {name:'Leg Press',sets:'4',reps:'10–15',rest:'90s',load:'Máquina',notes:'Pés na largura dos ombros. Não trave os joelhos.',yt:'leg+press+técnica+execução'},
        {name:'Stiff com Halteres',sets:'3',reps:'12',rest:'90s',load:'25–40 lb cada',notes:'Quadril para trás. Sensação de estiramento.',yt:'stiff+halter+posterior+coxa'},
        {name:'Cadeira Extensora',sets:'3',reps:'15',rest:'60s',load:'Máquina',notes:'Contração total no topo. Descida controlada.',yt:'cadeira+extensora+quadríceps'},
        {name:'Elevação de Panturrilha',sets:'4',reps:'20',rest:'45s',load:'Corporal / Halteres',notes:'Amplitude máxima. Segure 1s no topo.',yt:'panturrilha+elevação+técnica'},
      ]},
    ]
  },
  fat: {
    label:'Perda de gordura', color:'var(--red)',
    sessions:[
      {title:'FULL BODY A — Circuito',focus:'Alta intensidade, pouco descanso',exercises:[
        {name:'Agachamento com Salto',sets:'3',reps:'15',rest:'45s',load:'Corporal',notes:'Aterrisse suavemente. Joelhos absorvendo o impacto.',yt:'agachamento+salto+técnica'},
        {name:'Supino com Halteres',sets:'3',reps:'15',rest:'45s',load:'20–30 lb cada',notes:'Movimento controlado. Respiração constante.',yt:'supino+halter+técnica'},
        {name:'Remada com Halteres',sets:'3',reps:'15',rest:'45s',load:'25–35 lb',notes:'Puxar até o quadril. Sem girar o tronco.',yt:'remada+halter+técnica'},
        {name:'Passada com Halteres',sets:'3',reps:'12 cada',rest:'45s',load:'15–25 lb cada',notes:'Passo largo. Joelho traseiro quase no chão.',yt:'passada+halter+técnica'},
        {name:'Prancha',sets:'3',reps:'30–45s',rest:'30s',load:'Corporal',notes:'Abdômen contraído. Quadril neutro.',yt:'prancha+técnica+abdominal'},
      ]},
      {title:'FULL BODY B — Força + Cardio',focus:'Compostos pesados + intervalo',exercises:[
        {name:'Levantamento Terra com Halteres',sets:'4',reps:'10',rest:'60s',load:'30–50 lb cada',notes:'Barra junto ao corpo. Quadril empurra para frente.',yt:'levantamento+terra+halter+técnica'},
        {name:'Desenvolvimento com Halteres',sets:'3',reps:'12',rest:'60s',load:'20–30 lb cada',notes:'Cotovelos 90°. Core contraído.',yt:'desenvolvimento+halter+ombro'},
        {name:'Pulldown na Polia',sets:'3',reps:'12',rest:'60s',load:'40–55 lb',notes:'Puxar até o queixo. Escápula retraída.',yt:'pulldown+polia+técnica'},
        {name:'Afundo (Lunges)',sets:'3',reps:'12 cada',rest:'45s',load:'Corporal / Halteres',notes:'Tronco ereto. Joelho traseiro quase no chão.',yt:'afundo+lunges+técnica'},
        {name:'Burpee',sets:'3',reps:'10',rest:'60s',load:'Corporal',notes:'Movimento fluido. Salto com braços para cima.',yt:'burpee+técnica+execução'},
      ]},
    ]
  },
  strength: {
    label:'Força', color:'var(--blue)',
    sessions:[
      {title:'FORÇA A — Peito e Costas',focus:'Sobrecarga máxima — 5×5',exercises:[
        {name:'Supino com Halteres',sets:'5',reps:'5',rest:'3min',load:'45–60 lb cada',notes:'Movimento explosivo na subida. Descida 3s.',yt:'supino+halter+força'},
        {name:'Remada com Halteres (Unilateral)',sets:'5',reps:'5',rest:'3min',load:'50–65 lb',notes:'Carga máxima gerenciável. Forma estrita.',yt:'remada+unilateral+força'},
        {name:'Desenvolvimento com Halteres',sets:'4',reps:'6',rest:'2min',load:'35–45 lb cada',notes:'Força máxima. Sem compensações.',yt:'desenvolvimento+halter+força'},
        {name:'Pulldown com Pegada Fechada',sets:'4',reps:'6',rest:'2min',load:'55–70 lb',notes:'Carga pesada. Contrair dorsais.',yt:'pulldown+fechado+força'},
      ]},
      {title:'FORÇA B — Pernas',focus:'Agachamento e Terra pesados',exercises:[
        {name:'Agachamento Goblet Pesado',sets:'5',reps:'5',rest:'3min',load:'50–70 lb',notes:'Amplitude total. Carga máxima.',yt:'agachamento+goblet+pesado+força'},
        {name:'Levantamento Terra com Halteres',sets:'5',reps:'5',rest:'3min',load:'45–60 lb cada',notes:'Form estrita. Empurrar o chão com os pés.',yt:'terra+halter+força'},
        {name:'Stiff com Halteres',sets:'4',reps:'6',rest:'2min',load:'35–50 lb cada',notes:'Estiramento máximo. Sem curvar a coluna.',yt:'stiff+halter+força'},
        {name:'Leg Press (Pesado)',sets:'4',reps:'6',rest:'2min',load:'Máquina pesada',notes:'Amplitude total. Carga progressiva.',yt:'leg+press+pesado+força'},
      ]},
    ]
  },
  glutes: {
    label:'Glúteos & Pernas', color:'#C952A4',
    sessions:[
      {title:'LOWER A — Glúteos e Posterior',focus:'Ativação e volume glúteo',exercises:[
        {name:'Hip Thrust com Halteres',sets:'4',reps:'12–15',rest:'60s',load:'35–50 lb',notes:'Quadril até extensão total. Contraindo glúteo no topo.',yt:'hip+thrust+halter+glúteo'},
        {name:'Stiff com Halteres',sets:'4',reps:'12',rest:'90s',load:'25–40 lb cada',notes:'Posteriors. Quadril para trás. Estiramento máximo.',yt:'stiff+halter+posterior'},
        {name:'Passada Reversa com Halteres',sets:'3',reps:'12 cada',rest:'60s',load:'15–25 lb cada',notes:'Passo para trás. Joelho traseiro quase no chão.',yt:'passada+reversa+halter+glúteo'},
        {name:'Cadeira Abdutora',sets:'3',reps:'20',rest:'45s',load:'Máquina',notes:'Contração total na abertura. Descida controlada.',yt:'abdutora+glúteo+técnica'},
        {name:'Elevação de Panturrilha',sets:'4',reps:'20',rest:'45s',load:'Halteres',notes:'Amplitude máxima. Segure no topo.',yt:'panturrilha+técnica'},
      ]},
      {title:'LOWER B — Quadríceps e Volume',focus:'Força e definição nas pernas',exercises:[
        {name:'Agachamento com Halteres (Goblet)',sets:'4',reps:'12–15',rest:'90s',load:'35–50 lb',notes:'Abaixo do paralelo. Joelhos para fora.',yt:'agachamento+goblet+técnica'},
        {name:'Leg Press',sets:'4',reps:'15',rest:'90s',load:'Máquina',notes:'Pés afastados para mais glúteo.',yt:'leg+press+glúteo+pés+largos'},
        {name:'Cadeira Extensora',sets:'3',reps:'15–20',rest:'60s',load:'Máquina',notes:'Extensão total. Segure 1s no topo.',yt:'extensora+quadríceps'},
        {name:'Agachamento Sumô com Haltere',sets:'3',reps:'15',rest:'60s',load:'35–50 lb',notes:'Pés bem abertos. Pés em diagonal. Glúteo médio.',yt:'agachamento+sumo+halter+glúteo'},
        {name:'Elevação de Quadril no Chão',sets:'3',reps:'20',rest:'45s',load:'Corporal / Halter no colo',notes:'Squeeze total em cada rep. Sem acelerar.',yt:'glute+bridge+técnica'},
      ]},
    ]
  },
  default: {
    label:'Saúde Geral', color:'var(--green)',
    sessions:[
      {title:'FULL BODY A',focus:'Funcionais e compostos',exercises:[
        {name:'Agachamento com Halteres',sets:'3',reps:'12',rest:'60s',load:'20–35 lb cada',notes:'Joelhos alinhados. Desça abaixo do paralelo.',yt:'agachamento+halter+técnica'},
        {name:'Supino com Halteres',sets:'3',reps:'12',rest:'60s',load:'20–30 lb cada',notes:'Amplitude controlada. Respiração constante.',yt:'supino+halter+técnica'},
        {name:'Remada com Halteres',sets:'3',reps:'12',rest:'60s',load:'25–35 lb',notes:'Puxar até o quadril. Forma estrita.',yt:'remada+halter+técnica'},
        {name:'Prancha',sets:'3',reps:'30s',rest:'45s',load:'Corporal',notes:'Core firme. Respiração constante.',yt:'prancha+técnica'},
        {name:'Caminhada ou Bike',sets:'1',reps:'20 min',rest:'—',load:'Cardio leve',notes:'Zona 2 — consegue conversar.',yt:'caminhada+cardio+zona+2'},
      ]},
      {title:'FULL BODY B',focus:'Equilíbrio e resistência',exercises:[
        {name:'Levantamento Terra com Halteres',sets:'3',reps:'10',rest:'90s',load:'25–40 lb cada',notes:'Quadril para trás. Coluna neutra.',yt:'terra+halter+técnica'},
        {name:'Desenvolvimento com Halteres',sets:'3',reps:'12',rest:'60s',load:'15–25 lb cada',notes:'Core firme. Sem arquear lombar.',yt:'desenvolvimento+halter+técnica'},
        {name:'Passada com Halteres',sets:'3',reps:'10 cada',rest:'60s',load:'15–20 lb cada',notes:'Tronco ereto. Passo largo.',yt:'passada+halter+técnica'},
        {name:'Rosca Direta',sets:'3',reps:'12',rest:'45s',load:'15–20 lb cada',notes:'Supinação no topo.',yt:'rosca+direta+técnica'},
        {name:'Tríceps Francês com Haltere',sets:'3',reps:'12',rest:'45s',load:'20–25 lb',notes:'Cotovelos apontados para cima.',yt:'tríceps+francês+técnica'},
      ]},
    ]
  }
};

function _getAIPlanKey() {
  const goals = D.userProfile?.goals || [];
  if(goals.includes('hyper')||goals.includes('recomp')) return 'hyper';
  if(goals.includes('fat'))    return 'fat';
  if(goals.includes('strength')) return 'strength';
  if(goals.includes('glutes')) return 'glutes';
  return 'default';
}

const AI_GOALS = [
  {k:'hipertrofia', l:'Hipertrofia', d:'Músculo e volume (8–12 reps)'},
  {k:'forca',       l:'Força',       d:'Cargas altas, menos reps (4–6)'},
  {k:'resistencia', l:'Resistência', d:'Mais reps, pausa curta (15–20)'},
  {k:'estamina',    l:'Estamina',    d:'Condicionamento + cardio'},
  {k:'emagrecimento', l:'Emagrecimento', d:'Gasto alto, circuitos'},
];

function renderAIPlan() {
  const sec = document.getElementById('aiplan-section');
  if(!sec) return;
  const cur = D.aiPlanGoal||'';
  sec.innerHTML = `
    <div style="margin:0 14px 12px;padding:14px;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r)">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:4px">✨ Gerar plano por objetivo</div>
      <div style="font-size:12px;color:var(--dim);margin-bottom:12px">Escolha o objetivo. A IA monta a semana inteira usando seu perfil e seu foco, e instala aqui no "Meu Plano".</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px">
        ${AI_GOALS.map(g=>`<button onclick="generateWeeklyPlan(${jsArg(g.k)})" style="text-align:left;padding:13px 14px;background:${esc(cur===g.k?'var(--gold-bg)':'var(--s2)')};border:1px solid ${esc(cur===g.k?'rgba(201,169,110,.5)':'var(--bdr)')};border-radius:10px;color:var(--text);font-size:14px;font-weight:700;cursor:pointer">${esc(g.l)}<div style="font-size:11px;color:var(--dim);font-weight:500;margin-top:2px">${esc(g.d)}</div></button>`).join('')}
      </div>
      <div id="aiplan-status" style="font-size:12px;color:var(--gold);text-align:center;min-height:16px"></div>
      <div style="margin-top:10px;padding-top:12px;border-top:1px solid var(--bdr)">
        <div style="font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:4px">🎯 Meu foco (a IA usa isto em tudo)</div>
        <div style="font-size:12px;color:var(--mid);line-height:1.5" id="focus-text">${esc(D.trainingFocus||'—')}</div>
        <button onclick="editFocus()" style="margin-top:8px;background:transparent;border:1px solid var(--bdr);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;padding:7px 12px;cursor:pointer">✎ Editar meu foco</button>
      </div>
    </div>`;
}

function editFocus(){
  const v = prompt('Seu foco de treino — o que priorizar, limitações, estética, postura:', D.trainingFocus||'');
  if(v==null) return;
  D.trainingFocus = (v||'').trim();
  save();
  toast('Foco atualizado ✓');
  if(typeof renderAIPlan==='function') renderAIPlan();
}

async function generateWeeklyPlan(goal){
  const LBL = {hipertrofia:'Hipertrofia',forca:'Força',resistencia:'Resistência',estamina:'Estamina',emagrecimento:'Emagrecimento'};
  D.aiPlanGoal = goal; save();
  const setStatus = t => { const e=document.getElementById('aiplan-status'); if(e) e.textContent=t; };

  // Fallback sem IA: usa os planos internos por objetivo
  if(!D.apiKey){
    const map={hipertrofia:'hyper',forca:'strength',emagrecimento:'fat',resistencia:'default',estamina:'default'};
    const data=_AI_PLAN_DATA[map[goal]||'default']||_AI_PLAN_DATA.default;
    const sessions=(data.sessions||[]).map(s=>({name:s.title,focus:s.focus||'',exercises:(s.exercises||[]).map(e=>({name:e.name,sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:e.notes||''}))}));
    installWeeklyPlan(sessions, null, '✨ '+(LBL[goal]||goal));
    setStatus('Plano criado (offline). Ative a IA pra planos sob medida.');
    return;
  }

  setStatus('✨ Montando seu plano semanal…');
  try{
    const sys=`Você é um personal trainer de elite. Monte um PLANO SEMANAL para o objetivo "${LBL[goal]||goal}". PERFIL DO USUÁRIO: ${userProfileText()}. Poupe o joelho (sem agachamento profundo/impacto; prefira máquinas, leg press, mesa flexora, hip thrust). Respeite as PRIORIDADES/FOCO do perfil (postura, grupos a priorizar, progressão conservadora). RESTRIÇÃO: cada sessão cabe em 1 HORA — ~45 min de força (5-6 exercícios) + terminar SEMPRE com um cardio de 15 min de baixo impacto (reps "15 min"). Crie de 3 a 4 SESSÕES coerentes com o objetivo e um cronograma de 7 dias. Retorne SOMENTE JSON válido, sem markdown: {"plan_name":"nome curto","sessions":[{"name":"nome da sessão","focus":"grupos","exercises":[{"name":"exercício em português","sets":number,"reps":"faixa ex 10-12","rest":"ex 60s","notes":"dica curta de execução","muscle":"peito|costas|ombro|biceps|triceps|quadriceps|posterior|gluteo|panturrilha|abdomen"}]}],"schedule":{"Mon":0,"Tue":"rest","Wed":1,"Thu":"rest","Fri":2,"Sat":"rest","Sun":"rest"}}. No schedule, cada dia recebe o ÍNDICE da sessão (0,1,2,...) ou "rest".`;
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:2500,system:sys,messages:[{role:'user',content:'Gere o plano de '+(LBL[goal]||goal)+'.'}]})});
    if(!res.ok) throw new Error('HTTP '+res.status);
    const j=await res.json();
    const raw=j.content[0].text.trim().replace(/^```[a-z]*\n?/,'').replace(/\n?```$/,'');
    const parsed=JSON.parse(raw);
    const sessions=(parsed.sessions||[]).filter(s=>s&&s.name).map(s=>({name:String(s.name),focus:String(s.focus||''),exercises:(s.exercises||[]).filter(e=>e&&e.name).map(e=>({name:String(e.name),sets:parseInt(e.sets)||3,reps:String(e.reps||'10-12'),rest:String(e.rest||'60s'),load:'',notes:String(e.notes||'')}))}));
    if(!sessions.length) throw new Error('vazio');
    installWeeklyPlan(sessions, parsed.schedule, parsed.plan_name||LBL[goal]);
  }catch(e){
    console.warn('[weekly-plan]',e);
    setStatus('Não consegui gerar. Tente de novo ou escolha outro objetivo.');
  }
}

function installWeeklyPlan(sessions, schedule, planName){
  if(!sessions||!sessions.length){ toast('Plano vazio'); return; }
  D.customPlan = D.customPlan || { active:false, sessions:[] };
  // remove um plano-IA anterior; preserva Queima 60 e suas sessões
  D.customPlan.sessions = (D.customPlan.sessions||[]).filter(s=>s.preset!=='aiplan');
  const base = Date.now();
  const installed = sessions.map((s,i)=>({ ...s, preset:'aiplan', id: base+i }));
  D.customPlan.sessions = installed.concat(D.customPlan.sessions);
  // cronograma
  const sch = {};
  if(schedule){
    DAY_ORDER.forEach(day=>{
      const v = schedule[day];
      if(v==='rest'||v==null) sch[day]='rest';
      else { const si=parseInt(v); sch[day]= installed[si]?installed[si].id:'rest'; }
    });
  } else {
    const spread=['Mon','Wed','Fri','Sat','Tue','Thu'];
    installed.forEach((s,i)=>{ if(spread[i]) sch[spread[i]]=s.id; });
    DAY_ORDER.forEach(d=>{ if(!sch[d]) sch[d]='rest'; });
  }
  D.customPlan.schedule = sch;
  D.customPlan.active = true;
  D.cuOpen = {}; // recolhe tudo; a sessão de hoje reabre sozinha
  save();
  switchPlanMode('custom');
  if(typeof togglePlanArea==='function') togglePlanArea(true);
  renderCustomPlan();
  if(typeof renderTodayHero==='function') renderTodayHero();
  toast((planName||'Plano')+' criado no Meu Plano 🔥');
}

// ── Histórico de carga POR NOME do exercício (compartilhado entre todas as abas) ──
window._exKeyName = window._exKeyName || {};
function exNameNorm(name){
  return (name||'').toString()
    .replace(/^[A-D]\d\)\s*/,'')                          // tira "A1) "
    .normalize('NFD').replace(/[̀-ͯ]/g,'')      // tira acentos
    .toLowerCase()
    .replace(/\([^)]*\)/g,' ')                            // tira "(...)"
    .replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
}
function recordLoadByName(name, series){
  const k = exNameNorm(name); if(!k) return;
  if(!D.loadByName) D.loadByName = {};
  const cur = D.loadByName[k];
  // guarda a sessão anterior (de outro dia) para poder desfazer o registro de hoje
  const prev = cur ? (cur.date===TODAY ? (cur.prev||null) : { series: cur.series, date: cur.date, ts: cur.ts }) : null;
  D.loadByName[k] = { series: series, date: TODAY, ts: Date.now(), prev: prev };
}
function unrecordLoadByName(name){
  const k = exNameNorm(name); if(!k || !D.loadByName) return;
  const cur = D.loadByName[k];
  if(!cur || cur.date!==TODAY) return;
  if(cur.prev) D.loadByName[k] = { series: cur.prev.series, date: cur.prev.date, ts: cur.prev.ts, prev: null };
  else delete D.loadByName[k];
}
function lastLoadByName(name){
  const k = exNameNorm(name); if(!k) return null;
  const r = (D.loadByName||{})[k];
  return (r && r.series && r.series.length) ? r.series : null;
}
// Motor de progressão: analisa a tendência de carga por nome
function progressionInsight(name){
  const arr=(D.loadTrend||{})[exNameNorm(name)]||[];
  if(arr.length<2) return null;
  const L=arr.map(e=>e.load);
  const last=L[L.length-1], prev=L[L.length-2];
  if(last>prev) return {state:'up', msg:'📈 Progredindo: '+prev+' → '+last+' lb. Boa, mantenha o ritmo.', color:'var(--green)'};
  const best=Math.max(...L);
  const sinceBest=L.length-1-L.indexOf(best);
  if(sinceBest>=2) return {state:'flat', msg:'⚠️ Sem novo recorde há '+sinceBest+' sessões (topo '+best+' lb). Faça 1 deload (−10%) e volte subindo, ou baixe 2 reps e aumente a carga.', color:'var(--gold)'};
  return null;
}
