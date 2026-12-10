'use strict';
// ══════════════════════════════════
// FASTING
// ══════════════════════════════════
const ZONES = [
  {h:0, ck:'z0', color:'#52A878'},{h:4, ck:'z4', color:'#C9A96E'},
  {h:8, ck:'z8', color:'#E05252'},{h:12, ck:'z12', color:'#9060B0'},
  {h:18, ck:'z18', color:'#5289C9'},{h:24, ck:'z24', color:'#2A5080'},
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

function updateCoachRec() {
  const k = 'rec'+(D.fastH<=14?14:D.fastH<=16?16:D.fastH<=18?18:D.fastH<=20?20:D.fastH<=24?24:36);
  // Display in coach section if available - not separate card in this version
}

// Benefícios e cuidados de cada protocolo de jejum
const FAST_INFO = {
  14: { nome:'14:10', tag:'Iniciante',
    benef:['Porta de entrada ideal pra quem nunca jejuou — o corpo se adapta sem sofrimento.','Ajuda a cortar o hábito de beliscar à noite.','Melhora leve da sensibilidade à insulina e da digestão.','Janela de 10h confortável pra encaixar as refeições.'],
    cuid:['Resultados são graduais — consistência importa mais que pressa.','Hidrate-se bem mesmo nas horas de jejum.','Não compense comendo em excesso na janela.'] },
  16: { nome:'16:8', tag:'Popular',
    benef:['O protocolo mais estudado — melhor equilíbrio entre resultado e sustentabilidade.','Queima de gordura ganha força nas últimas horas do jejum.','Boa melhora da sensibilidade à insulina.','Fácil de manter no longo prazo.'],
    cuid:['Garanta proteína suficiente na janela de 8h.','Café preto, chá e água são liberados e ajudam.','Evite exagerar nos carboidratos ao quebrar o jejum.'] },
  18: { nome:'18:6', tag:'Avançado',
    benef:['Mais tempo em queima de gordura e cetose leve.','Bom pra furar estagnação de peso (platô).','Maior clareza mental relatada nas horas finais.'],
    cuid:['Adapte-se ao 16:8 antes de subir pra cá.','Atenção a tontura ou fraqueza — se aparecer, recue.','Janela de 6h exige planejar bem as refeições.'] },
  20: { nome:'20:4', tag:'Guerreiro',
    benef:['Janela curta — queima de gordura intensa.','A autofagia (limpeza celular) começa a aparecer.','Déficit calórico acontece quase naturalmente.'],
    cuid:['Difícil encaixar toda a proteína e os nutrientes em 4h.','Não faça todos os dias sem orientação.','Risco de compulsão na janela — coma com calma e qualidade.'] },
  24: { nome:'OMAD', tag:'1 refeição',
    benef:['Máxima simplicidade — uma refeição só por dia.','Autofagia ativa e déficit calórico forte.','Liberdade no resto do dia.'],
    cuid:['Muito difícil bater proteína e micronutrientes numa refeição.','Pode disparar compulsão — evite se tem histórico de transtorno alimentar.','Não recomendado diariamente pra iniciantes.'] },
  36: { nome:'36H', tag:'Estendido',
    benef:['Autofagia profunda — reparo e limpeza celular máximos.','Reset metabólico relatado.'],
    cuid:['NÃO é pra iniciantes — só ocasional e com preparo.','Risco de hipoglicemia, tontura e fraqueza.','Contraindicado pra diabéticos, gestantes e quem usa medicação contínua.','Quebre o jejum devagar, com algo leve.','Idealmente com acompanhamento profissional.'] },
};
const FAST_CONTRA = 'Jejum não é indicado para gestantes, lactantes, diabéticos tipo 1, pessoas abaixo do peso, menores de idade ou quem tem histórico de transtorno alimentar. Na dúvida, consulte um médico.';

function openFastInfo(h){
  const info = FAST_INFO[h];
  if(!info) return;
  setEl('fastinfo-title', 'JEJUM '+info.nome);
  setEl('fastinfo-sub', info.tag);
  document.getElementById('fastinfo-body').innerHTML = `
    <div style="background:var(--green-bg);border:1px solid rgba(82,168,120,.25);border-radius:var(--rs);padding:14px;margin-bottom:10px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--green);font-weight:700;margin-bottom:8px">✓ Benefícios</div>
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
  D.fastH = h;
  document.querySelectorAll('.proto-card').forEach(c=>c.classList.remove('on'));
  document.getElementById('cproto').classList.remove('on');
  el.classList.add('on');
  setEl('fm-goal', h+'H');
  buildZones(); save();
  openFastInfo(h);
}
function setCustom(v) {
  const h = parseInt(v); if(!h||h<1||h>47) return;
  D.fastH = h;
  document.querySelectorAll('.proto-card').forEach(c=>c.classList.remove('on'));
  document.getElementById('cproto').classList.add('on');
  setEl('fm-goal', h+'H'); save();
}
