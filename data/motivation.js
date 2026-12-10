'use strict';
// ══════════════════════════════════
// MOTIVAÇÃO — malhar a mente também
// ══════════════════════════════════
const MOTIVATION = [
  'Disciplina é fazer mesmo sem vontade. Hoje é dia de provar pra você mesmo.',
  'Ninguém nunca se arrependeu de ter treinado. Vai lá.',
  'O treino que você não quer fazer é exatamente o que mais te transforma.',
  'Você não precisa estar com vontade. Precisa só começar.',
  'Cada série feita é um voto na pessoa que você quer se tornar.',
  'O corpo segue. É a mente que decide. Decida agora.',
  'A versão de você daqui a 1 ano está sendo construída hoje.',
  'Não conte os dias. Faça os dias contarem. Começa pelo treino.',
  'Desculpa não constrói músculo. Repetição constrói.',
  'O esforço de hoje é o orgulho de amanhã. Não negocie com a preguiça.',
  'Foco no processo. O resultado é do tamanho do seu esforço.',
  'Você é mais forte do que a sua desculpa. Prova isso agora.',
];
function getDailyMotivation(){
  const d = new Date();
  const dayOfYear = Math.floor((d - new Date(d.getFullYear(),0,0)) / 86400000);
  return MOTIVATION[dayOfYear % MOTIVATION.length];
}

// Argumentos do modal "não vou fazer" — rotacionam a cada toque
const SKIP_ARGS = [
  { emoji:'🛑', title:'ESPERA AÍ',
    consequence:'Você ensina seu cérebro que desistir é uma opção. E amanhã vai ser mais fácil pular de novo — porque virou hábito.',
    benefit:'Você prova pra si mesmo que é maior que a preguiça. Constrói músculo E disciplina. Sai mais forte de corpo e de mente.' },
  { emoji:'🤔', title:'PENSA RÁPIDO',
    consequence:'Daqui a 1 hora você nem vai lembrar da preguiça de agora. Mas vai lembrar que desistiu. E isso pesa.',
    benefit:'Daqui a 1 hora você vai estar orgulhoso. Esse orgulho vale mais que os 10 minutos que você ia "economizar".' },
  { emoji:'🪞', title:'QUEM VOCÊ ESTÁ SENDO?',
    consequence:'Cada exercício pulado é um voto na versão de você que desiste. Você está se tornando essa pessoa?',
    benefit:'Cada exercício feito é um voto na pessoa disciplinada que você quer ser. É assim que se constrói identidade.' },
  { emoji:'📉', title:'A CONTA NÃO FECHA',
    consequence:'Não é um treino. É o efeito composto. Pular hoje custa barato — mas o desconto vai aparecer no espelho em semanas.',
    benefit:'Resultado é juros compostos de esforço. Cada série soma. A consistência é que transforma — e ela começa agora.' },
  { emoji:'💬', title:'DESCULPA NÃO TREINA',
    consequence:'A desculpa parece boa agora. Mas desculpa nenhuma já levantou um peso ou queimou uma caloria.',
    benefit:'Ação vence intenção. Você não precisa de vontade — precisa só começar a primeira repetição. O resto vem.' },
  { emoji:'🧠', title:'TREINE A MENTE TAMBÉM',
    consequence:'O corpo até aguentaria. É a mente querendo fugir. Se ela vencer hoje, ela manda em você amanhã.',
    benefit:'Fazer mesmo sem vontade é o treino mais importante: o da mente. É isso que te torna imparável.' },
  { emoji:'🔓', title:'DISCIPLINA É LIBERDADE',
    consequence:'Pular parece liberdade, mas é o contrário: te prende no ciclo de recomeçar. Sempre do zero, nunca à frente.',
    benefit:'Quem cumpre o combinado consigo mesmo vira livre. Confia em si. Faz o que precisa sem negociar.' },
  { emoji:'😤', title:'NINGUÉM SE ARREPENDE',
    consequence:'Pergunte a qualquer pessoa: ninguém nunca terminou um treino e pensou "que pena que eu fiz". O arrependimento é só de quem não foi.',
    benefit:'Você vai sair desse treino melhor do que entrou. Sempre. Esse é o único resultado garantido da vida.' },
  { emoji:'🏋️', title:'A SÉRIE QUE PESA',
    consequence:'O exercício que você quer pular é justamente o que mais te transforma. Fugir dele é fugir do progresso.',
    benefit:'A repetição difícil é a que conta dobrado. É no desconforto que o corpo muda. Encara ela.' },
  { emoji:'🔥', title:'NÃO QUEBRE O RITMO',
    consequence:'Você está com o momento a seu favor. Pular agora apaga a chama — e reacender custa muito mais energia.',
    benefit:'Terminar o que começou mantém o motor ligado. Amanhã será mais fácil porque hoje você não parou.' },
];
let _lastSkipArg = -1;

function openSkipModal(kind, label){
  setEl('skip-modal-target', esc(label || (kind==='cardio'?'o cardio':'esse exercício')));
  // sorteia um argumento diferente do último mostrado
  let idx = Math.floor(Math.random()*SKIP_ARGS.length);
  if(SKIP_ARGS.length>1 && idx===_lastSkipArg) idx = (idx+1)%SKIP_ARGS.length;
  _lastSkipArg = idx;
  const arg = SKIP_ARGS[idx];
  setEl('skip-emoji', arg.emoji);
  setEl('skip-title', arg.title);
  setEl('skip-consequence', arg.consequence);
  setEl('skip-benefit', arg.benefit);
  const punch = MOTIVATION[Math.floor(Math.random()*MOTIVATION.length)];
  setEl('skip-modal-punch', punch);
  document.getElementById('skip-ov')?.classList.add('show');
  track('skip_modal_open', {kind, arg:idx});
}
function skipConfirm(){
  closeSheet('skip-ov');
  toast('Tudo bem. Mas amanhã não dá pra fugir de novo. 👊');
  track('skip_confirmed');
}
function skipCancel(){
  closeSheet('skip-ov');
  toast('Essa é a atitude. 🔥 Bora!');
  track('skip_cancelled');
}

function toggleFast() { D.fastStart ? endFast() : beginFast(); }

function openManualFast(){
  const today = new Date().toISOString().slice(0,10);
  const d = document.getElementById('mf-date'); if(d) d.value = today;
  const s = document.getElementById('mf-start'); if(s) s.value = '20:00';
  const ed = document.getElementById('mf-end-date'); if(ed) ed.value = today;
  const e = document.getElementById('mf-end'); if(e) e.value = '12:00';
  openSheet('manual-fast-ov');
}

function saveManualFast(){
  const dateVal = document.getElementById('mf-date').value;
  const startVal = document.getElementById('mf-start').value;
  const endDateVal = document.getElementById('mf-end-date').value || dateVal;
  const endVal = document.getElementById('mf-end').value;
  if(!dateVal || !startVal || !endVal){ toast('Preencha data, início e fim'); return; }
  const start = new Date(dateVal+'T'+startVal);
  let end = new Date(endDateVal+'T'+endVal);
  // fallback: se a data fim não foi preenchida e end ficou antes do início, assume dia seguinte
  if(end <= start && endDateVal === dateVal) end = new Date(end.getTime() + 86400000);
  const elapsedMin = Math.floor((end - start)/60000);
  if(elapsedMin <= 0 || elapsedMin > 365*24*60){ toast('Duração inválida'); return; }
  const goal = D.fastH || 16;
  D.fastHistory = D.fastHistory || [];
  D.fastHistory.push({
    date: isoDate(start),
    ts: start.getTime(),
    endTs: end.getTime(),
    goal,
    elapsed: elapsedMin,
    complete: elapsedMin/60 >= goal,
    manual: true,
  });
  // mantém ordenado por data (mais recente primeiro) e limita
  D.fastHistory.sort((a,b)=>b.ts-a.ts);
  D.fastHistory = D.fastHistory.slice(0,60);
  save();
  closeSheet('manual-fast-ov');
  const h = Math.floor(elapsedMin/60), m = elapsedMin%60;
  toast(`Jejum de ${h}h${m?' '+m+'min':''} adicionado ✓`);
  renderFastHistory(); renderFastHistory2(); setEl('h-fasts',(D.fastHistory||[]).length);
}

const FAST_START_MSGS = [
  'Jejum iniciado. Cada hora agora trabalha a seu favor. 🔥',
  'Começou. Disciplina é o que separa quem quer de quem faz.',
  'Relógio rodando. Seu corpo já está trocando o combustível por gordura.',
  'Iniciado. Lembre: a fome vem em ondas — e passa. O orgulho fica.',
  'Vai com tudo. O mais difícil é começar — e você já começou.',
  'Jejum ON. Bebe água, respira fundo e confia no processo.',
  'Tá valendo. Cada hora sem comer é uma hora de reparo do corpo.',
  'Foco. Você não está com fome — está com hábito. Deixa ele passar.',
];
const FAST_END_MSGS = [
  'Jejum concluído. Você cumpriu o combinado consigo mesmo. 💪',
  'Feito. Agora quebre o jejum com calma e comida de verdade.',
  'Concluído. Foi você maior que a vontade — mais uma vez.',
  'Mais um no histórico. É a soma dos dias que transforma.',
  'Encerrado com disciplina. Coma com consciência, sem atropelar.',
  'Missão cumprida. Comece a janela com proteína e vegetais.',
];

function beginFast() {
  D.fastStart = Date.now(); save();
  document.getElementById('fast-btn').textContent = tr('fast_end_btn');
  document.getElementById('fast-btn').classList.remove('btn-gold');
  document.getElementById('fast-btn').classList.add('btn-red');
  document.getElementById('fast-badge').className = 'badge badge-green';
  setEl('fast-badge-txt', tr('fast_active'));
  document.getElementById('fast-pulse').style.display = '';
  setEl('t-state', tr('fast_going'));
  clearInterval(fastTick); fastTick = setInterval(tickFast,1000); tickFast();
  toast(FAST_START_MSGS[Math.floor(Math.random()*FAST_START_MSGS.length)]);
}

function endFast(endTsOverride) {
  const endTs = endTsOverride || Date.now();
  const elapsed = Math.floor((endTs-D.fastStart)/1000);
  const goal = D.fastH*3600; const pct = elapsed/goal;
  track('fast_ended', {goal_h:D.fastH, elapsed_h:Math.round(elapsed/3600), complete:pct>=1});
  D.fastHistory = D.fastHistory||[];
  D.fastHistory.unshift({date:isoDate(new Date(D.fastStart)), ts:D.fastStart, endTs:endTs, goal:D.fastH, elapsed:Math.floor(elapsed/60), complete:pct>=1});
  D.fastHistory = D.fastHistory.slice(0,30);
  D.fastStart = null; save();
  clearInterval(fastTick);
  document.getElementById('fast-btn').textContent = tr('fast_start_btn');
  document.getElementById('fast-btn').classList.add('btn-gold');
  document.getElementById('fast-btn').classList.remove('btn-red');
  document.getElementById('fast-badge').className = 'badge badge-gold';
  setEl('fast-badge-txt', tr('fast_done'));
  document.getElementById('fast-pulse').style.display = 'none';
  setEl('t-state', tr('fast_done')); setEl('fm-rem','—');
  arcFast(805,1); dotFast(1);
  document.getElementById('t-arc').style.stroke = 'var(--green)';
  const now=new Date(endTs), eatH=24-D.fastH, end=new Date(now.getTime()+eatH*3600000);
  document.getElementById('win-card').classList.add('show');
  setEl('win-eye',tr('win_eye'));
  const endMsg = FAST_END_MSGS[Math.floor(Math.random()*FAST_END_MSGS.length)];
  setEl('win-info', `${esc(tr('win_ended'))} <strong>${esc(fmt12(now))}</strong><br>${esc(lang==='pt'?'Janela:':'Window:')} <strong>${esc(eatH)}h</strong><br>${esc(tr('win_eat_by'))} <strong style="color:var(--gold)">${esc(fmt12(end))}</strong><br><br><span style="color:var(--gold);font-weight:600">${esc(endMsg)}</span><br><br>${esc(tr('win_tip'))}`);
  updateHomeFast(); renderFastHistory(); setEl('h-fasts',(D.fastHistory||[]).length);
  toast(endMsg);
}

function resetFast() {
  D.fastStart = null; save(); clearInterval(fastTick);
  document.getElementById('fast-btn').textContent = tr('fast_start_btn');
  document.getElementById('fast-btn').classList.add('btn-gold');
  document.getElementById('fast-btn').classList.remove('btn-red');
  document.getElementById('fast-badge').className = 'badge badge-gold';
  setEl('fast-badge-txt', tr('fast_ready'));
  document.getElementById('fast-pulse').style.display = 'none';
  setEl('t-state',tr('fast_standby')); setEl('t-num','00:00');
  setEl('fm-rem','—'); setEl('fm-pct','0%');
  const zp = document.getElementById('t-zone'); if(zp){zp.textContent='';zp.style='background:transparent';}
  document.getElementById('t-arc').style.stroke = 'var(--gold)';
  arcFast(805,0); dotFast(0); zoneHL(-1);
  document.getElementById('win-card').classList.remove('show');
  updateHomeFast();
}

function arcFast(c,p){const e=document.getElementById('t-arc');if(e)e.style.strokeDashoffset=c-(c*Math.min(p,1));}
function dotFast(pct){
  if(pct<=0||pct>1){document.getElementById('t-dot').setAttribute('r','0');return;}
  const a=(pct*360-90)*Math.PI/180,r=118;
  const x=(130+r*Math.cos(a)).toFixed(2), y=(130+r*Math.sin(a)).toFixed(2);
  const d=document.getElementById('t-dot');
  d.setAttribute('cx',x);d.setAttribute('cy',y);d.setAttribute('r',pct>=1?'0':'7');d.setAttribute('opacity','1');
}
function zoneHL(eh) {
  let active=-1; ZONES.forEach(z=>{if(z.h<=eh)active=z.h;});
  document.querySelectorAll('.zone-row').forEach(r=>{r.classList.toggle('active',parseInt(r.dataset.from)===active);});
}
function getZone(eh){let z=null; ZONES.forEach(x=>{if(x.h<=eh)z=x;}); return z;}

function tickFast() {
  if(!D.fastStart) return;
  const elapsed = Math.floor((Date.now()-D.fastStart)/1000);
  const goal = D.fastH*3600; const pct = Math.min(elapsed/goal,1); const rem = Math.max(goal-elapsed,0);
  const hh=Math.floor(elapsed/3600), mm=Math.floor(elapsed%3600/60);
  setEl('t-num', pad(hh)+':'+pad(mm));
  setEl('fm-pct', Math.round(pct*100)+'%');
  const rh=Math.floor(rem/3600), rm=Math.floor(rem%3600/60);
  setEl('fm-rem', rem>0?rh+'h '+pad(rm)+'m':tr('fast_done'));
  arcFast(805,pct); dotFast(pct);
  const edh=hh+mm/60, zone=getZone(edh);
  const zc={0:'#52A878',4:'#C9A96E',8:'#E05252',12:'#9060B0',18:'#5289C9',24:'#2A5080'};
  document.getElementById('t-arc').style.stroke = zone?zc[zone.h]:'var(--gold)';
  if(pct>=1) setEl('t-state',tr('fast_goal_reached'));
  const zp = document.getElementById('t-zone');
  if(zone){zp.style.background=zone.color+'18';zp.style.color=zone.color;zp.textContent=tr(zone.ck+'_name');}
  zoneHL(edh); updateHomeFast(pad(hh)+':'+pad(mm),pct);
}

function updateHomeFast(ts,pct) {
  if(D.fastStart){
    setEl('h-fast-t', ts||'00:00'); setEl('h-fast-s', tr('fast_going'));
    setEl('h-fast-pct', Math.round((pct||0)*100)+'%');
    arcSetR('h-fast-arc',163,pct||0);
  } else {
    setEl('h-fast-t','—'); setEl('h-fast-s',lang==='pt'?'Não ativo':'Not active');
    setEl('h-fast-pct','0%'); arcSetR('h-fast-arc',163,0);
  }
}

function initFastTimer() {
  buildTimerTicks(); buildZones();
  if(D.fastStart){
    document.getElementById('fast-btn').textContent = tr('fast_end_btn');
    document.getElementById('fast-btn').classList.remove('btn-gold');
    document.getElementById('fast-btn').classList.add('btn-red');
    document.getElementById('fast-badge').className = 'badge badge-green';
    setEl('fast-badge-txt', tr('fast_active'));
    document.getElementById('fast-pulse').style.display = '';
    clearInterval(fastTick); fastTick = setInterval(tickFast,1000); tickFast();
  }
}

function renderWeek() {
  const wrap = document.getElementById('week-strip'); if(!wrap) return;
  const days = tr('days'), today = new Date().getDay();
  wrap.innerHTML = days.map((d,i) => `
    <div class="wd-cell"><div class="wd-day">${esc(d)}</div>
    <div class="wd-pip${i===today?' today':i<today?' done':''}">${esc(i===today?'●':'·')}</div></div>`).join('');
  setEl('streak-n', D.streak||0);
}

function renderFastHistory() {
  const list = document.getElementById('fh-list'); if(!list) return;
  const hist = D.fastHistory||[];
  const statsEl = document.getElementById('fh-stats');
  if(hist.length&&statsEl){const c=hist.filter(h=>h.complete).length;statsEl.textContent=`${c}/${hist.length}`;}
  if(!hist.length){list.innerHTML=`<div class="empty" style="padding:14px 0">${esc(tr('fh_empty'))}</div>`;return;}
  list.innerHTML = hist.slice(0,8).map((h,i) => {
    const hours=(h.elapsed/60).toFixed(1);const pct=Math.min(h.elapsed/60/h.goal,1);
    const d=new Date(h.ts).toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{month:'short',day:'numeric'});
    return `<div class="fh-row" onclick="openFastEditEntry(${jsVal(i)})" style="cursor:pointer">
      <div class="fh-bar-wrap"><div class="fh-bar" style="width:${Math.round(pct*100)}%"></div></div>
      <div class="fh-info"><div class="fh-date">${esc(d)}</div><div class="fh-dur">${esc(hours)}h / ${esc(h.goal)}h</div></div>
      <div class="fh-badge-sm ${esc(h.complete?'ok':'partial')}">${esc(h.complete?tr('fh_complete'):tr('fh_partial'))}</div>
      <div style="margin-left:8px;color:var(--dim);font-size:13px">✎</div>
    </div>`;
  }).join('');
}

// Motivational phrases (daily, rotates)
const FRASES = [
  'Disciplina é fazer o que precisa ser feito mesmo quando não quer.',
  'O peso que você levanta hoje é o corpo que você terá amanhã.',
  'Consistência bate talento quando o talento não é consistente.',
  'Cada série completa é uma vitória. Some as vitórias.',
  'Ninguém que deu o seu máximo se arrependeu.',
  'O desconforto de hoje é a transformação de amanhã.',
  'Você não vai conseguir fazer um treino ruim se aparecer todo dia.',
  'Não compare seu progresso. Compare com quem você era ontem.',
  'A dor de treinar passa. A dor de não ter treinado fica.',
  'Fé sem obra é morta. Convicção sem execução também.',
  'Feito é melhor que perfeito. Apareça. Treine.',
  'Seus filhos estão te observando. Seja o exemplo.',
  'Legado se constrói uma repetição de cada vez.',
  'O corpo alcança o que a mente acredita.',
  'Nunca pule segunda. O resto fica mais fácil depois disso.',
];

function getDailyFrase() {
  const day = Math.floor(Date.now() / 86400000);
  return FRASES[day % FRASES.length];
}

