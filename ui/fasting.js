'use strict';
// ══════════════════════════════════
// FASTING
// ══════════════════════════════════
// Faixas de horas para leitura. Descrevem tendências gerais, não prometem cetose nem autofagia com hora marcada.
const ZONES = [
  {h:0, ck:'z0', color:'#52A878'},{h:4, ck:'z4', color:'#C9A96E'},
  {h:8, ck:'z8', color:'#E0A552'},{h:12, ck:'z12', color:'#9060B0'},
  {h:16, ck:'z16', color:'#5289C9'},
];
let fastTick = null;

function buildTimerTicks() {
  let h = '';
  for(let i=0;i<24;i++){
    const a=(i/24)*360-90, rad=a*Math.PI/180, isMaj=i%6===0;
    const r1=isMaj?116:120, r2=140;
    const x1=(130+r1*Math.cos(rad)).toFixed(1), y1=(130+r1*Math.sin(rad)).toFixed(1);
    const x2=(130+r2*Math.cos(rad)).toFixed(1), y2=(130+r2*Math.sin(rad)).toFixed(1);
    h += `<line x1="${esc(x1)}" y1="${esc(y1)}" x2="${esc(x2)}" y2="${esc(y2)}" stroke="var(--bg)" stroke-width="${esc(isMaj?1.5:.8)}" stroke-linecap="round"/>`;
    if(isMaj&&i>0){const lr=108,lx=(130+lr*Math.cos(rad)).toFixed(1),ly=(130+lr*Math.sin(rad)+4).toFixed(1);h+=`<text x="${esc(lx)}" y="${esc(ly)}" text-anchor="middle" font-size="10" fill="var(--dim)" font-family="'Inter',sans-serif">${esc(i)}h</text>`;}
  }
  const el = document.getElementById('t-ticks');
  if(el) el.innerHTML = h;
}

function buildZones() {
  const list = document.getElementById('zones-list');
  if(!list) return;
  const visible = ZONES.filter(z => z.h <= Math.max(D.fastH+2,12));
  list.innerHTML = visible.map(z => `
    <div class="zone-row" id="zr-${esc(z.h)}" data-from="${esc(z.h)}">
      <div class="zone-bar" style="background:${esc(z.color)}"></div>
      <div class="zone-info"><div class="zone-name">${esc(tr(z.ck+'_name'))}</div><div class="zone-desc">${esc(tr(z.ck+'_desc'))}</div></div>
      <div class="zone-h">${esc(z.h)}h</div>
    </div>`).join('');
}

function updateCoachRec() { /* sem recomendação automática de protocolo */ }

// O que se sabe e o que cuidar em cada protocolo. Linguagem educativa: nada aqui é prescrição.
const FAST_INFO = {
  14: { nome:'14:10', tag:'Mais leve',
    benef:['Costuma ser o mais fácil de encaixar: em geral é só não comer tarde da noite.','Sobram 10 horas para fazer as refeições e bater a proteína do dia.'],
    cuid:['Jejum não substitui o total de calorias e proteína do dia.','Beba água normalmente nas horas sem comer.','Não compense comendo demais depois.'] },
  16: { nome:'16:8', tag:'Mais usado',
    benef:['É o formato mais estudado de alimentação com horário restrito.','Para muita gente ajuda a organizar as refeições e a comer menos sem contar tudo.'],
    cuid:['Os estudos mostram resultado parecido com o de uma dieta comum com as mesmas calorias.','Garanta a proteína do dia dentro das 8 horas.','Tontura, fraqueza ou dor de cabeça forte: coma e encerre.'] },
  18: { nome:'18:6', tag:'Mais longo',
    benef:['Janela de 6 horas, para quem já se adaptou bem ao 16:8.'],
    cuid:['É o maior protocolo que o app oferece.','Fica mais difícil comer proteína e calorias suficientes em 6 horas.','Tontura, fraqueza ou compulsão na janela são sinais para voltar a um formato mais leve.'] },
};
const FAST_CONTRA = 'Jejum não é indicado para gestantes, lactantes, menores de idade, pessoas abaixo do peso, com diabetes em uso de insulina ou remédio para glicose, com condição cardíaca ou com histórico de transtorno alimentar. Quem usa medicação contínua deve conversar com o médico antes.';

// ── modo estudo × prática ──
function fastingOn(){ return fastGate(D, TODAY).mode === 'practice'; }
function fastDateBR(iso){ return String(iso||'').split('-').reverse().join('/'); }
function renderFastGate(){
  const g = fastGate(D, TODAY);
  const showPractice = g.mode === 'practice' || !!D.fastStart;
  document.querySelectorAll('.fast-practice-only').forEach(e => { e.style.display = showPractice ? '' : 'none'; });
  setEl('fast-ey', g.mode === 'practice' ? 'PRÁTICA' : 'MODO ESTUDO');
  const el = document.getElementById('fast-gate'); if(!el) return;
  const btn = (label, fn, gold) => `<button type="button" onclick="${fn}()" class="btn ${gold?'btn-gold':'btn-outline'}" style="flex:1;min-height:48px;font-size:12px">${esc(label)}</button>`;
  const card = (title, text, btns, extra) => `<div class="card" style="border-color:rgba(201,169,110,.3)">
    <div class="card-hd"><div class="card-title" style="color:var(--gold)">${esc(title)}</div></div>
    <div style="font-size:14px;color:var(--mid);line-height:1.6">${esc(text)}</div>
    ${extra?`<div style="font-size:13px;color:var(--text);line-height:1.5;margin-top:10px">${esc(extra)}</div>`:''}
    ${btns?`<div style="display:flex;gap:8px;margin-top:14px">${btns}</div>`:''}
  </div>`;
  const running = (D.fastStart && g.mode !== 'practice') ? 'Há um jejum em andamento. Você pode encerrar pelo cronômetro abaixo.' : '';
  const study = 'Esta aba é uma biblioteca: o método da Academia do Jejum, de Adriana Sant\'Anna, para estudar com calma. O app não prescreve jejum e o cronômetro fica guardado.';
  if(g.mode === 'practice'){
    el.innerHTML = card('⏱️ PRÁTICA ATIVA', 'Você ativou o cronômetro por decisão sua. O app oferece no máximo 18 h, e 16 h no personalizado. Tontura, fraqueza ou mal-estar: coma e encerre.', btn('VOLTAR AO MODO ESTUDO','fastDeactivate'));
  } else if(g.blocked === 'pregnancy'){
    el.innerHTML = card('📚 MODO ESTUDO', study, '', 'Com gestação marcada no perfil, o app não libera o cronômetro de jejum. ' + running);
  } else if(g.blocked === 'heart'){
    el.innerHTML = card('📚 MODO ESTUDO', study, btn('TENHO LIBERAÇÃO MÉDICA','fastDeclareClearance'), 'Com condição cardíaca marcada no perfil, o cronômetro só é liberado com a liberação do seu médico. ' + running);
  } else if(g.dateOk){
    el.innerHTML = card('📚 MODO ESTUDO', study, btn('ADIAR','fastEditUnlock') + btn('ATIVAR A PRÁTICA','fastActivate',true), 'A data que você marcou chegou (' + fastDateBR(g.unlockISO) + '). A prática só começa se você ativar. ' + running);
  } else {
    el.innerHTML = card('📚 MODO ESTUDO', study, btn('MUDAR A DATA','fastEditUnlock') + btn('ATIVAR AGORA','fastActivate'), 'Prática liberada a partir de ' + fastDateBR(g.unlockISO) + '. ' + running);
  }
}
function refreshFastPage(){
  renderFastGate();
  if(typeof applyTrainingMode==='function') applyTrainingMode();
  if(fastingOn() && typeof renderFastCoach==='function') renderFastCoach();
  if(typeof updateHomeFast==='function') updateHomeFast();
}
async function fastActivate(){
  const g = fastGate(D, TODAY);
  if(g.blocked){ toast('O perfil tem uma limitação que bloqueia o jejum'); return; }
  const ok = await uiConfirm((g.dateOk ? '' : 'A data que você marcou para começar é ' + fastDateBR(g.unlockISO) + '. Ativar antes é uma decisão sua. ') + FAST_CONTRA + ' O app só marca o tempo: não é orientação médica.',
    { title: g.dateOk ? 'Ativar a prática do jejum?' : 'Ativar antes da data?', ok: 'Ativar', cancel: 'Continuar estudando' });
  if(!ok) return;
  D.useFasting = true; D.fastManualAt = Date.now(); D.fastTab = true;
  if(!(D.fastH >= 1) || D.fastH > FAST_MAX_H) D.fastH = 14;
  save(); refreshFastPage(); toast('Prática do jejum ativada');
}
async function fastDeactivate(){
  if(!(await uiConfirm('O cronômetro some e a aba volta a ser só a biblioteca. Seu histórico continua salvo.', { title: 'Voltar ao modo estudo?', ok: 'Voltar', cancel: 'Manter a prática' }))) return;
  D.useFasting = false; D.fastManualAt = null;
  save(); refreshFastPage(); toast('Jejum em modo estudo');
}
async function fastEditUnlock(){
  const g = fastGate(D, TODAY);
  const v = await uiPrompt({ title: 'Data de liberação', label: 'A partir de quando a prática pode ser ativada', type: 'date', value: g.unlockISO > TODAY ? g.unlockISO : '',
    validate: x => (isISODate(x) && x > TODAY) ? '' : 'Escolha uma data depois de hoje' });
  if(v == null) return;
  D.fastUnlockISO = v; save(); renderFastGate(); toast('Liberação marcada para ' + fastDateBR(v));
}
async function fastDeclareClearance(){
  if(!(await uiConfirm('Marque só se o seu médico conhece a sua condição e liberou jejum para você. O app não confere essa informação.', { title: 'Você tem liberação médica?', ok: 'Tenho liberação', cancel: 'Ainda não' }))) return;
  D.proClearance = Object.assign({}, D.proClearance || {}, { heart: TODAY });
  save(); refreshFastPage();
  if(typeof refreshWorkoutViews==='function') refreshWorkoutViews();
}

function openFastInfo(h){
  const info = FAST_INFO[h];
  if(!info) return;
  setEl('fastinfo-title', 'JEJUM '+info.nome);
  setEl('fastinfo-sub', info.tag);
  document.getElementById('fastinfo-body').innerHTML = `
    <div style="background:var(--green-bg);border:1px solid rgba(82,168,120,.25);border-radius:var(--rs);padding:14px;margin-bottom:10px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--green);font-weight:700;margin-bottom:8px">Como costuma ser</div>
      ${info.benef.map(b=>`<div style="font-size:14px;color:var(--text);line-height:1.55;margin-bottom:6px">• ${esc(b)}</div>`).join('')}
    </div>
    <div style="background:var(--red-bg);border:1px solid rgba(224,82,82,.25);border-radius:var(--rs);padding:14px;margin-bottom:10px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--red);font-weight:700;margin-bottom:8px">⚠ Cuidados</div>
      ${info.cuid.map(c=>`<div style="font-size:14px;color:var(--text);line-height:1.55;margin-bottom:6px">• ${esc(c)}</div>`).join('')}
    </div>
    <div style="font-size:12px;color:var(--dim);line-height:1.55;padding:0 4px">${esc(FAST_CONTRA)}</div>`;
  track('fast_info_open', {h});
  openSheet('fastinfo-ov');
}

function setProto(h, el) {
  if(!fastingOn() || FAST_PRESET_HOURS.indexOf(h) < 0) return;
  D.fastH = h;
  document.querySelectorAll('.proto-card').forEach(c=>c.classList.remove('on'));
  document.getElementById('cproto').classList.remove('on');
  el.classList.add('on');
  setEl('fm-goal', h+'H');
  buildZones(); save();
  openFastInfo(h);
}
// Personalizado: de 1 a 16 horas. Acima disso o app não marca.
function setCustom(v) {
  if(!fastingOn()) return;
  const raw = parseInt(v); if(!raw || raw < 1) return;
  const h = clampFastHours(raw, FAST_MAX_CUSTOM_H);
  if(raw > FAST_MAX_CUSTOM_H){ const inp = document.getElementById('ch'); if(inp) inp.value = h; toast('O personalizado vai até ' + FAST_MAX_CUSTOM_H + ' h'); }
  D.fastH = h;
  document.querySelectorAll('.proto-card').forEach(c=>c.classList.remove('on'));
  document.getElementById('cproto').classList.add('on');
  setEl('fm-goal', h+'H'); buildZones(); save();
}
