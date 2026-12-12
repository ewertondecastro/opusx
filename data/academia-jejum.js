'use strict';
// ═══════════ ACADEMIA DO JEJUM, de Adriana Sant'Anna — biblioteca de estudo ═══════════
// Resumo, em palavras próprias, do método que ela ensina. É material de leitura e referência:
// o app não prescreve nada disso. Ficam só os roteiros por objetivo. Protocolos para doenças e
// condições clínicas, doses de suplemento e práticas sem base não entram aqui.
const AJ_AUTHOR = "Adriana Sant'Anna";
const AJ_SOURCE = "Academia do Jejum, de Adriana Sant'Anna";
const AJ_STUDY_NOTE = 'Material de estudo: resumo do método da ' + AJ_SOURCE + '. Não é prescrição do app nem orientação médica ou nutricional.';
const AJ_PROTOCOLS = [
  {key:'emagrecimento-homens',title:'Emagrecimento Homens',cat:'objetivo',icon:'🔥',summary:'Jejum para homens que querem perder gordura usando as reservas do corpo como energia e controlando a fome.',schedule:'Base no 16/8. Varie entre 12h, 14h e 16h para o corpo não se adaptar; 1 dia mais livre.',tips:['Quebre o jejum com verduras e proteína, carbo por último','Treine de 3 a 4 vezes por semana, mesmo que 15 min','Beba cerca de 35 ml de água por quilo de peso','Varie as horas de jejum para não estagnar','Depois de emagrecer, foque em ganhar massa'],favor:['Ovos e carnes magras','Verduras e legumes','Abacate e azeite','Peixes','Leguminosas'],avoid:['Carboidratos no início da refeição','Ultraprocessados','Excesso de calorias']},
  {key:'emagrecimento-mulheres',title:'Emagrecimento Mulheres',cat:'objetivo',icon:'🔥',summary:'Jejum para mulheres perderem gordura com déficit calórico leve, proteína em todas as refeições e boa hidratação.',schedule:'Comece em 12h e progrida até 16h em 1 dia; alterne 12h, 13h e 14h nos demais.',tips:['Inclua uma dose de proteína em cada refeição','Comece a refeição por proteína, verduras e legumes','Mastigue bem e mantenha a água em dia','Combine com caminhada ou musculação','Fique atenta ao sono nos dias de jejum mais longo'],favor:['Ovos','Whey com bebida vegetal','Folhas verdes','Frango grelhado','Chia e sementes'],avoid:['Excesso de calorias','Cortar água','Carboidrato refinado no início']},
  {key:'massa-homens',title:'Ganho de Massa Muscular Homens',cat:'objetivo',icon:'💪',summary:'Jejum para hipertrofia masculina: preserva o estímulo do treino sem exagerar no jejum, com proteína e carbo suficientes.',schedule:'Alterne 16/8 em dias sem treino com dias de 12h. Faça 16h no máximo 3x por semana.',tips:['Não exagere: 20 a 22h de jejum atrapalha a massa','Treine força 4x por semana','Faça 3 refeições sólidas e 1 líquida pós-treino','Durma de 7 a 8 horas'],favor:['Ovos e carnes','Frango e peixe','Batata-doce e quinoa','Arroz integral e aveia','Abacate e castanhas'],avoid:['Jejuns longos demais','Só verduras sem proteína','Ultraprocessados']},
  {key:'massa-mulheres',title:'Ganho de Massa Muscular Mulheres',cat:'objetivo',icon:'💪',summary:'Jejum para mulheres construírem músculo de forma natural, com superávit calórico e refeições frequentes.',schedule:'Jejum de 12 a 16h (média 14 a 16h) para caber 4 a 5 refeições. Em casos avançados até 18h.',tips:['Mantenha superávit calórico leve','Faça 4 a 5 refeições com intervalo de 2 a 3h','Concentre carbo nas 2 refeições pós-treino','Comece a refeição por proteína e fibra'],favor:['Proteína em toda refeição','Carboidratos complexos','Gorduras boas','Fibras','Ovos e peixes'],avoid:['Déficit calórico extremo','Picos de glicose','Cortar gordura']},
  {key:'massa-emagrecimento-homens',title:'Massa e Emagrecimento Homens',cat:'objetivo',icon:'⚖️',summary:'Perder gordura e ganhar músculo ao mesmo tempo em homens, com proteína em todas as refeições e treino de força.',schedule:'16/8 em 3 dias não consecutivos por semana; nos outros dias alimentação equilibrada.',tips:['Proteína de qualidade em cada refeição, não só whey','Varie e periodize os treinos','Durma 8 horas para melhores resultados','Use água mineral ou filtrada','Café algumas horas após acordar, sem exagero'],favor:['Ovos','Bife de frango ou carne','Whey isolado','Verduras e legumes','Gorduras boas'],avoid:['Quebrar jejum só com carbo','Rotina de treino sempre igual','Depender só de suplemento']},
  {key:'massa-emagrecimento-mulheres',title:'Massa e Perda de Gordura Mulheres',cat:'objetivo',icon:'⚖️',summary:'Equilíbrio entre perder gordura e ganhar músculo em mulheres, com flexibilidade e proteína em todas as refeições.',schedule:'Jejuns de 14 a 17h, 3 a 4 refeições por dia, com 3 dias de 16h na semana. Treino entre as refeições.',tips:['Evite déficit extremo (nada de 20 a 22h)','Proteína e fibra antes do carboidrato','Posicione o treino entre as refeições','Cardio em jejum tem impacto mínimo','Durma pelo menos 7 a 8 horas'],favor:['Proteína em toda refeição','Comida de verdade','Fibras','Gorduras boas','Carboidrato equilibrado'],avoid:['Déficit calórico extremo','Perder sono','Foco só em cardio']},
];
// Hábitos de rotina citados no método (leitura, sem checklist diário)
const AJ_ROUTINE = {
  manha:['Beba água ao acordar','Pegue alguns minutos de luz natural pela manhã','Café só depois de acordar de vez, sem exagero'],
  noite:['Evite comer tarde da noite','Reduza telas e luz forte perto da hora de dormir','Durma em horário parecido todos os dias, de 7 a 8 horas','Nunca jejue depois de beber álcool']
};
const AJ_FOODS = {
  favor:['Folhas verdes: alface, rúcula, espinafre, acelga, agrião','Legumes low carb: pepino, abobrinha, berinjela, brócolis, couve-flor','Proteínas: ovos, frango, peixe, carne magra, tofu','Gorduras boas: abacate, azeite, óleo de coco, castanhas, chia, linhaça','Carboidratos complexos: batata-doce, mandioca, arroz integral, quinoa, aveia','Leguminosas: feijão, lentilha, grão de bico (porções moderadas)','Frutas de baixo índice: morango, framboesa, mirtilo'],
  evitar:['Carboidratos refinados: açúcar, pão branco, farinha branca','Bebidas açucaradas e sucos de fruta','Ultraprocessados e industrializados','Adoçantes artificiais e stevia (mandam sinal de doce)','Álcool (quebra o jejum)','Óleos refinados','Iniciar a refeição pelo carboidrato'],
  prato:['50% do prato: verduras e legumes','25% do prato: proteínas','25% do prato: carboidratos e leguminosas','Ordem: verduras e legumes, depois proteína, carbo por último','Emagrecimento sem treino: deixe o carbo para a próxima refeição','Ganho de massa com treino: inclua carbo complexo como arroz e feijão','Mastigue cerca de 20 vezes por garfada']
};
function renderFastCoach(){
  const body = document.getElementById('fast-coach-body');
  if(!body) return;
  const s = suggestFastProtocol();
  const info = FAST_INFO[s.h];
  const isCurrent = D.fastH === s.h;
  body.innerHTML = `
    <div style="font-size:13px;color:var(--mid);line-height:1.6;margin-bottom:12px">${esc(s.why)}</div>
    <div style="display:flex;align-items:center;gap:12px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.25);border-radius:var(--rs);padding:14px">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--gold);letter-spacing:.5px;flex-shrink:0">${esc(info.nome)}</div>
      <div style="flex:1;font-size:12px;color:var(--mid)">Ponto de partida comum${esc(isCurrent?' · já selecionado ✓':'')}</div>
      ${isCurrent
        ? `<button onclick="openFastInfo(${jsVal(s.h)})" style="padding:9px 12px;background:var(--s1);border:1px solid var(--bdr);border-radius:6px;color:var(--gold);font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">Ver detalhes</button>`
        : `<button onclick="applyCoachProto(${jsVal(s.h)})" style="padding:9px 12px;background:var(--gold);border:none;border-radius:6px;color:var(--gold-ink);font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">Usar este</button>`}
    </div>`;
}

function applyCoachProto(h){
  if(!fastingOn() || FAST_PRESET_HOURS.indexOf(h) < 0) return;
  D.fastH = h;
  document.querySelectorAll('.proto-card').forEach(c=>{
    c.classList.toggle('on', c.querySelector('.proto-ratio') && c.getAttribute('onclick')==='setProto('+h+',this)');
  });
  const cp = document.getElementById('cproto'); if(cp) cp.classList.remove('on');
  setEl('fm-goal', h+'H');
  buildZones(); save();
  renderFastCoach();
  openFastInfo(h);
}
