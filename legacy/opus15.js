'use strict';
// ══════════════════════════════════
// OPUS 15 DATA
// ══════════════════════════════════
const SECA_TREINO_A = [
  { name: 'Supino Reto', sets: '3', reps: '15–20', rest: '30–40s', yt: 'supino+reto+execução+correta', note: 'Amplitude completa. Controle a descida.' },
  { name: 'Puxador Frente', sets: '3', reps: '15–20', rest: '30–40s', yt: 'puxador+frente+execução', note: 'Pegada aberta. Puxar até o queixo. Cotovelos para baixo.' },
  { name: 'Rosca Direta (Barra W)', sets: '3', reps: '15–20', rest: '30–40s', yt: 'rosca+direta+barra+w+execução', note: 'Cotovelos fixos ao corpo. Supinação no topo.' },
  { name: 'Tríceps Corda', sets: '3', reps: '15–20', rest: '30–40s', yt: 'tríceps+corda+polia+execução', note: 'Cotovelos fixos. Extensão completa. Abrir as mãos no final.' },
  { name: 'Elevação Lateral', sets: '3', reps: '15–20', rest: '30–40s', yt: 'elevação+lateral+ombro+execução', note: 'Movimento controlado. Sem balançar o corpo.' },
  { name: 'Máquina Flexora', sets: '3', reps: '15–20', rest: '30–40s', yt: 'máquina+flexora+posterior+execução', note: 'Amplitude completa. Controle a volta.' },
  { name: 'Máquina Extensora', sets: '3', reps: '15–20', rest: '30–40s', yt: 'máquina+extensora+quadríceps+execução', note: 'Extensão completa. Segura 1 segundo no topo.' },
  { name: 'Máquina Abdutora', sets: '3', reps: '15–20', rest: '30–40s', yt: 'máquina+abdutora+glúteo+execução', note: 'Sem bater. Movimento controlado.' },
  { name: 'Panturrilha Máquina', sets: '3', reps: '15–20', rest: '30–40s', yt: 'panturrilha+máquina+execução', note: 'Amplitude total. Segura no topo.' },
  { name: 'Abdominal Supra', sets: '3', reps: '15–20', rest: '30–40s', yt: 'abdominal+supra+execução+correta', note: 'Não puxar o pescoço. Contrair no topo.' },
];

const SECA_TREINO_B = [
  { name: 'Tríceps Testa (Barra W)', sets: '3', reps: '15–20', rest: '30–40s', yt: 'tríceps+testa+barra+w+execução', note: 'Deitado. Cotovelos fixos. Leva à testa. Extensão completa.' },
  { name: 'Máquina Adutora', sets: '3', reps: '15–20', rest: '30–40s', yt: 'máquina+adutora+interno+coxa+execução', note: 'Amplitude controlada. Sem bater.' },
  { name: 'Crucifixo Inclinado', sets: '3', reps: '15–20', rest: '30–40s', yt: 'crucifixo+inclinado+peitoral+execução', note: 'Leve flexão do cotovelo. Amplitude controlada.' },
  { name: 'Desenvolvimento Máquina', sets: '3', reps: '15–20', rest: '30–40s', yt: 'desenvolvimento+máquina+ombro+execução', note: 'Sem arquear a lombar. Cotovelo a 90° na descida.' },
  { name: 'Panturrilha no Leg', sets: '3', reps: '15–20', rest: '30–40s', yt: 'panturrilha+leg+press+execução', note: 'Apenas a ponta do pé na plataforma. Amplitude total.' },
  { name: 'Remada Baixa com Triângulo', sets: '3', reps: '15–20', rest: '30–40s', yt: 'remada+baixa+triangulo+execução', note: 'Puxar até o umbigo. Retrair escápula no final.' },
  { name: 'Abdominal Infra', sets: '3', reps: '15–20', rest: '30–40s', yt: 'abdominal+infra+execução+correta', note: 'Pernas a 90°. Elevar o quadril. Não balançar.' },
  { name: 'Stiff', sets: '3', reps: '15–20', rest: '30–40s', yt: 'stiff+execução+isquiotibial', note: '⚠️ JOELHO: amplitude reduzida. Joelhos levemente flexionados. Parar se sentir dor.', warn: true },
  { name: 'Abdominal Oblíquo', sets: '3', reps: '15–20', rest: '30–40s', yt: 'abdominal+oblíquo+execução', note: 'Cotovelo ao joelho oposto. Controlado.' },
  { name: 'Rosca Alternada (Banco 45°)', sets: '3', reps: '15–20', rest: '30–40s', yt: 'rosca+alternada+banco+45+execução', note: 'Cotovelo atrás do corpo. Máximo alongamento do bíceps.' },
  { name: 'Agachamento Smith', sets: '3', reps: '15–20', rest: '30–40s', yt: 'agachamento+smith+execução+correta', note: '⚠️ JOELHO: amplitude meia, pés à frente da barra. Parar se sentir dor. Consulte seu médico.', warn: true },
];

// CARDIO DATA — protocolo Opus 15 (baixo impacto, adaptável a limitações de joelho)
const SECA_CARDIO_A = {
  label: 'CARDIO A — ESTEIRA INCLINADA',
  coach: 'Protocolo Opus 15: 10 sessões × 30s corrida intensa / 60s descanso. Adaptado: caminhada inclinada (joelhos).',
  steps: [
    { name: 'Aquecimento', detail: '5–8 min caminhada leve · Vel 2.5 · Incl 4%', timer: 0 },
    { name: '10 × Alta intensidade', detail: '30 seg · Vel 3.5–4.0 · Incl 12–15% · FC 120–140 bpm', timer: 30 },
    { name: '10 × Recuperação', detail: '60 seg · Vel 2.5 · Incl 6% · FC 90–100 bpm', timer: 60 },
    { name: 'Pós-treino', detail: '3 min caminhada leve · Incl 2% · Alongamento quadríceps 30 seg cada', timer: 0 },
  ]
};

const SECA_CARDIO_B = {
  label: 'CARDIO B — HIIT CORPO (TABATA)',
  coach: 'Protocolo Opus 15: 8 exercícios × 20s/10s, repetir 5x. Adaptado: sem salto/agachamento (joelhos). Use app Tabata Timer.',
  steps: [
    { name: 'Polichinelo', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
    { name: 'Corrida parado', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
    { name: 'Mountain Climber', detail: '20 seg esforço · 10 seg pausa · Corrida contra o chão', timer: 20 },
    { name: 'Abdominal Supra', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
    { name: 'Avanço alternado', detail: '20 seg esforço · 10 seg pausa · ⚠️ Amplitude reduzida (joelho)', timer: 20 },
    { name: 'Abdominal Remador', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
    { name: 'Flexão de braço', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
    { name: 'Prancha isométrica', detail: '20 seg esforço · 10 seg pausa', timer: 20 },
  ],
  rounds: 5,
  note: 'Repita a sequência completa 5 vezes. Total: ~20–25 min. FC máxima: 176 bpm.'
};

const SECA_DIETAS = [
  { dia: 'DIA 1', almoco: ['Arroz branco 165g + feijão 140g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Whey 30g', 'Aveia 15g', 'Melão 300g'], jantar: ['Mandioca 210g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 2', almoco: ['Macarrão 200g', 'Carne moída 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Pão de forma integral 1 fatia', 'Frango desfiado 60g + requeijão light 20g', 'Morango 205g'], jantar: ['Arroz branco 165g + feijão 140g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 3', almoco: ['Arroz branco 165g + lentilha 120g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Torrada integral 4 unidades', 'Queijo branco 40g', 'Melão 100g'], jantar: ['Mandioca 210g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 4', almoco: ['Arroz branco 165g + milho 110g', 'Tilápia grelhada 155g', 'Folhas à vontade + legumes à vontade'], lanche: ['Leite desnatado 300ml', 'Banana 85g', 'Aveia 20g'], jantar: ['Macarrão 200g', 'Carne moída 130g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 5', almoco: ['Arroz branco 225g', 'Salmão 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Iogurte desnatado 300ml', 'Granola sem açúcar 20g', 'Mamão 135g'], jantar: ['Inhame 225g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 6', almoco: ['Batata doce 345g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Pão francês 1 unidade', 'Ovos mexidos (3 claras 1 gema)', 'Requeijão light 15g'], jantar: ['Arroz branco 165g + feijão 140g', 'Peixe grelhado tilápia 155g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 7', almoco: ['Batata baroa 335g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Pão integral 2 fatias', 'Atum light 75g', 'Requeijão light 30g'], jantar: ['Macarrão 200g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 8', almoco: ['Arroz branco 165g + quinoa 25g', 'Salmão 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Torrada integral 4 unidades', 'Cottage 35g', 'Aveia 15g', 'Melão 165g'], jantar: ['Arroz branco 165g + ervilha 115g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 9', almoco: ['Mandioca 210g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Tapioca 60g', 'Carne moída 50g', 'Requeijão light 15g'], jantar: ['Macarrão 200g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 10', almoco: ['Mandioca 210g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Tapioca 60g', 'Carne moída 50g', 'Requeijão light 15g'], jantar: ['Macarrão 200g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 11', almoco: ['Arroz branco 165g + lentilha 120g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Aveia 30g (mingau)', 'Whey 30g', 'Banana 40g'], jantar: ['Arroz branco 165g + feijão 140g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 12', almoco: ['Arroz branco 220g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Leite desnatado 300ml', 'Mamão 130g', 'Whey 30g'], jantar: ['Arroz branco 165g + quinoa 25g', 'Peixe grelhado tilápia 155g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 13', almoco: ['Batata doce 345g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'], lanche: ['Uva 110g', 'Abacaxi 125g', 'Iogurte desnatado 300ml'], jantar: ['Mandioquinha 335g', 'Carne moída 130g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 14', almoco: ['Macarrão 200g', 'Peixe grelhado tilápia 155g', 'Folhas à vontade + legumes à vontade'], lanche: ['Torrada integral 4 unidades', 'Omelete 2 ovos inteiros'], jantar: ['Arroz branco 165g + feijão 140g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
  { dia: 'DIA 15', almoco: ['Batata baroa 335g', 'Bife grelhado 130g', 'Folhas à vontade + legumes à vontade'], lanche: ['Iogurte desnatado 300ml', 'Pera 100g', 'Aveia em flocos 15g'], jantar: ['Inhame 220g', 'Frango grelhado 140g', 'Folhas à vontade + legumes à vontade'] },
];

// Tabela de substituição de alimentos (ebook Renato Cariani)
const SUB_GROUPS = {
  carbcombo: { title:'Carboidrato + Leguminosa', desc:'Combinações equivalentes (~250 kcal · ~50g carbo · ~10g proteína)', items:[
    { name:'Arroz branco + feijão carioca', info:'165g + 140g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Arroz integral + feijão preto', info:'160g + 140g · 47g carbo · 10g prot · 246 kcal' },
    { name:'Cuscuz de milho + lentilha', info:'130g + 120g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Batata-doce + grão-de-bico', info:'150g + 120g · 48g carbo · 9g prot · 237 kcal' },
    { name:'Inhame + feijão-fradinho', info:'160g + 130g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Quinoa + lentilha', info:'130g + 130g · 49g carbo · 11g prot · 258 kcal' },
    { name:'Macarrão integral + ervilha', info:'140g + 130g · 48g carbo · 10g prot · 250 kcal' },
  ]},
  carb: { title:'Carboidratos complexos', desc:'Porções equivalentes (~50g carbo · ~170 kcal)', items:[
    { name:'Mandioca cozida', info:'210g · 50g carbo · 2,6g fibra · 170 kcal' },
    { name:'Arroz branco cozido', info:'185g · 50g carbo · 4g prot · 170 kcal' },
    { name:'Batata-doce cozida', info:'265g · 50g carbo · 4g fibra · 170 kcal' },
    { name:'Inhame cozido', info:'250g · 50g carbo · 3g fibra · 170 kcal' },
    { name:'Cuscuz de milho cozido', info:'220g · 50g carbo · 1,5g fibra · 170 kcal' },
    { name:'Aveia em flocos', info:'65g · 50g carbo · 7g prot · 273 kcal' },
    { name:'Milho verde cozido (grãos)', info:'200g · 50g carbo · 5g prot · 238 kcal' },
  ]},
  protein: { title:'Fontes de proteína', desc:'Porções equivalentes (~32g de proteína)', items:[
    { name:'Frango grelhado (sassami)', info:'140g · 32g prot · 3g gord · 165 kcal' },
    { name:'Carne bovina magra (patinho)', info:'145g · 32g prot · 6g gord · 190 kcal' },
    { name:'Tilápia grelhada', info:'160g · 32g prot · 3g gord · 160 kcal' },
    { name:'Ovos inteiros cozidos', info:'4 unidades (200g) · 28g prot · 280 kcal' },
    { name:'Whey protein concentrado', info:'1 scoop (30g) · 25g prot · 120 kcal' },
    { name:'Sardinha em lata (na água)', info:'2 latas (170g) · 30g prot · 210 kcal' },
    { name:'Tofu firme grelhado', info:'250g · 32g prot · 10g gord · 240 kcal' },
    { name:'Queijo cottage (baixa gordura)', info:'220g · 30g prot · 4g gord · 180 kcal' },
    { name:'Grão-de-bico cozido', info:'240g · 15g prot · 35g carbo · 250 kcal' },
  ]},
  whey: { title:'Substitutos do whey protein', desc:'Equivalentes a 1 scoop de whey (~24g proteína)', items:[
    { name:'Whey protein concentrado', info:'30g (1 scoop) · 24g prot · 120 kcal' },
    { name:'Frango grelhado (sassami)', info:'120g · 26g prot · 130 kcal' },
    { name:'Carne magra (patinho) grelhada', info:'120g · 25g prot · 160 kcal' },
    { name:'Tilápia grelhada', info:'140g · 26g prot · 130 kcal' },
    { name:'Clara de ovo cozida', info:'10 unidades (330g) · 28g prot · 145 kcal' },
    { name:'Tofu firme grelhado', info:'200g · 24g prot · 190 kcal' },
    { name:'Queijo cottage', info:'200g · 24g prot · 160 kcal' },
    { name:'Pasta de amendoim + ½ scoop whey', info:'15g + 15g · 23g prot · 150 kcal' },
    { name:'Proteína vegetal em pó (ervilha/arroz)', info:'30g · 22g prot · 125 kcal' },
  ]},
  cereal: { title:'Cereais e fibras', desc:'Opções equivalentes para o lanche', items:[
    { name:'Aveia em flocos', info:'15g · 9g carbo · 1,5g fibra · 57 kcal' },
    { name:'Farelo de aveia', info:'15g · 8g carbo · 2g fibra · 54 kcal' },
    { name:'Farelo de trigo', info:'10g · 4g carbo · 3,5g fibra · 35 kcal' },
    { name:'Granola sem açúcar', info:'15g · 10g carbo · 1,5g fibra · 60 kcal' },
    { name:'Farinha de linhaça dourada', info:'10g · 3g carbo · 3g fibra · 55 kcal' },
    { name:'Chia (sementes)', info:'10g · 4g carbo · 4g fibra · 58 kcal' },
  ]},
  fruit: { title:'Frutas e opções', desc:'Frutas equivalentes (~20g carbo · ~80 kcal)', items:[
    { name:'Melão', info:'300g · 21g carbo · 80 kcal' },
    { name:'Maçã com casca', info:'160g (1 grande) · 21g carbo · 82 kcal' },
    { name:'Laranja com bagaço', info:'180g (1 unid.) · 20g carbo · 78 kcal' },
    { name:'Melancia', info:'300g · 22g carbo · 85 kcal' },
    { name:'Mamão formosa', info:'220g (1 fatia) · 22g carbo · 90 kcal' },
    { name:'Banana-prata', info:'100g (1 média) · 22g carbo · 89 kcal' },
    { name:'Pêra', info:'150g (1 média) · 20g carbo · 85 kcal' },
    { name:'Água de coco natural', info:'300ml · 18g carbo · 70 kcal' },
  ]},
};

function foodSubGroup(f){
  const n = (f||'').toLowerCase();
  if(/folhas|legumes/.test(n)) return null;
  if(n.includes('+') && /feij[aã]o|lentilha|ervilha|gr[aã]o|milho|quinoa/.test(n)) return 'carbcombo';
  if(/whey/.test(n)) return 'whey';
  if(/frango|bife|carne|til[aá]pia|salm[aã]o|atum|sardinha|\bovo|omelete|tofu|cottage/.test(n)) return 'protein';
  if(/aveia|granola|farelo|linha[cç]a|\bchia/.test(n)) return 'cereal';
  if(/mel[aã]o|melancia|banana|mam[aã]o|morango|\buva|abacaxi|p[eê]ra|ma[cç][aã]|laranja/.test(n)) return 'fruit';
  if(/mandioca|arroz|batata|inhame|macarr[aã]o|cuscuz|mandioquinha|baroa|tapioca/.test(n)) return 'carb';
  return null;
}

function openFoodSub(groupKeyOrName, foodLabelOrSubs){
  // If second arg is an array, it's inline subs from NUT_PLANS
  if(Array.isArray(foodLabelOrSubs)){
    const foodName = groupKeyOrName;
    const subs = foodLabelOrSubs;
    setEl('foodsub-title', 'SUBSTITUIÇÕES');
    setEl('foodsub-desc', `Alternativas para <strong style="color:var(--gold)">${foodName}</strong>`);
    const list = document.getElementById('foodsub-list');
    list.innerHTML = subs.map(it=>`
      <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:13px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:3px">${it.name}</div>
          <div style="font-size:12px;color:var(--mid)">${it.qty}${it.kcal?' · '+it.kcal+' kcal':''}</div>
        </div>
        <div style="font-size:13px;color:var(--gold);font-weight:700">${it.kcal||'—'} kcal</div>
      </div>`).join('');
    track('food_sub_open', {food:foodName});
    openSheet('foodsub-ov');
    return;
  }
  // Legacy: groupKey + foodLabel from SUB_GROUPS
  const g = SUB_GROUPS[groupKeyOrName];
  if(!g) return;
  setEl('foodsub-title', g.title);
  setEl('foodsub-desc', `Substituições para <strong style="color:var(--gold)">${foodLabelOrSubs}</strong> — ${g.desc}`);
  const list = document.getElementById('foodsub-list');
  list.innerHTML = g.items.map(it=>`
    <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:13px">
      <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:3px">${it.name}</div>
      <div style="font-size:12px;color:var(--mid)">${it.info}</div>
    </div>`).join('');
  track('food_sub_open', {group:groupKeyOrName});
  openSheet('foodsub-ov');
}

let secaDayIdx = 0;

function showSecaTab(id, el) {
  document.querySelectorAll('#pg-seca .hist-tab').forEach(t => t.classList.remove('on'));
  ['hoje','treino','dieta','cardio','regras'].forEach(t => {
    const s = document.getElementById('seca-'+t); if(s) s.classList.remove('on');
  });
  if(el) el.classList.add('on');
  const sec = document.getElementById('seca-'+id); if(sec) sec.classList.add('on');
  if(id==='hoje') renderSecaHoje();
  if(id==='treino') buildSecaTreino();
  if(id==='dieta') renderSecaDiet();
}

// ── SECA LOGIC ──
// User decides when to train. App tracks last done and suggests next.
// Sequence: A → B → A → B...
const SECA_DAY_NAMES = {pt:['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'],en:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']};
let secaActiveDayIdx = null;
let restTimerInterval = null;

// SECA SEQUENCING
// Global log key: 'seca_global' = [{ts, type, dayLabel}]
// Next type is always opposite of last completed

function getNextSecaType() {
  const global = D.secaGlobal || [];
  if(!global.length) return 'A';
  // Find most recent completed
  const sorted = [...global].sort((a,b) => b.ts - a.ts);
  return sorted[0].type === 'A' ? 'B' : 'A';
}

function buildSecaDayTabs() {
  const wrap = document.getElementById('seca-day-tabs');
  if(!wrap) return;
  const names = SECA_DAY_NAMES[lang] || SECA_DAY_NAMES.pt;
  const todayPlanIdx = JS_TO_PLAN[new Date().getDay()];
  if(secaActiveDayIdx === null) secaActiveDayIdx = todayPlanIdx;

  // Build day labels with done/today markers
  wrap.innerHTML = [0,1,2,3,4,5,6].map(idx => {
    const isToday = idx === todayPlanIdx;
    // Check if this calendar-day (this week) was logged
    const weekKey = getCurrentWeekKey();
    const logged = (D.secaLog||{})[weekKey+'_'+idx];
    const isDone = logged && logged.done;
    let cls = 'seca-day-tab';
    if(idx === secaActiveDayIdx) cls += ' on';
    else if(isDone) cls += ' done-day';
    const dot = isToday ? '●' : '';
    return `<div class="${cls}" onclick="selectSecaDay(${idx})">${names[idx]} ${dot}</div>`;
  }).join('');
}

function getCurrentWeekKey() {
  const d = new Date();
  const startOfYear = new Date(d.getFullYear(),0,1);
  const week = Math.floor((d - startOfYear) / 604800000);
  return d.getFullYear()+'w'+week;
}

function selectSecaDay(idx) {
  secaActiveDayIdx = idx;
  buildSecaDayTabs();
  renderSecaHoje();
}

function setSecaType(planIdx, type) {
  if(!D.secaTypeOverride) D.secaTypeOverride = {};
  const weekKey = getCurrentWeekKey();
  D.secaTypeOverride[weekKey+'_'+planIdx] = type;
  save();
  renderSecaHoje();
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

function renderSecaHoje() {
  buildSecaDayTabs();
  const container = document.getElementById('seca-hoje-content');
  if(!container) return;

  const planIdx = secaActiveDayIdx !== null ? secaActiveDayIdx : JS_TO_PLAN[new Date().getDay()];
  const dayNames = {pt:['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'],en:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']};
  const todayName = (dayNames[lang]||dayNames.pt)[planIdx];
  const weekKey = getCurrentWeekKey();
  const loggedDay = (D.secaLog||{})[weekKey+'_'+planIdx];
  const isDone = loggedDay && loggedDay.done;
  // Auto-gravar horário de início ao abrir a tela (se sessão ainda não concluída)
  if(!isDone){
    if(!D.secaSessionStart) D.secaSessionStart = {};
    const _autoKey = weekKey+'_'+planIdx;
    if(!D.secaSessionStart[_autoKey]){ D.secaSessionStart[_autoKey] = Date.now(); save(); }
  }
  // Determine what type to show for this day (override manual > auto-detect)
  const _typeOverrideKey = weekKey+'_'+planIdx;
  const _typeOverride = (D.secaTypeOverride||{})[_typeOverrideKey];
  const type = isDone ? loggedDay.type : (_typeOverride || getNextSecaType());

  let html = '';

  // Header
  html += `<div style="margin:12px 14px 0;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px;display:flex;align-items:center;justify-content:space-between">
    <div>
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:4px">${todayName.toUpperCase()}</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;color:${type==='A'?'var(--gold)':'var(--blue)'};letter-spacing:.5px">TREINO ${type}</div>
      <div style="font-size:13px;color:var(--mid);margin-top:3px">3 séries × 15–20 reps · Descanso 40s · Aquecimento 10 min</div>
      ${!isDone?`<div style="display:flex;gap:6px;margin-top:10px">
        <button onclick="setSecaType(${planIdx},'A')" style="padding:5px 16px;border:1.5px solid ${type==='A'?'var(--gold)':'var(--bdr2)'};background:${type==='A'?'var(--gold-bg)':'transparent'};color:${type==='A'?'var(--gold)':'var(--dim)'};border-radius:6px;font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;cursor:pointer;transition:all .15s">A</button>
        <button onclick="setSecaType(${planIdx},'B')" style="padding:5px 16px;border:1.5px solid ${type==='B'?'var(--blue)':'var(--bdr2)'};background:${type==='B'?'rgba(82,137,201,.12)':'transparent'};color:${type==='B'?'var(--blue)':'var(--dim)'};border-radius:6px;font-family:'Bebas Neue',sans-serif;font-size:16px;letter-spacing:1px;cursor:pointer;transition:all .15s">B</button>
      </div>`:''}
    </div>
    ${isDone?'<div class="badge badge-green">✓ FEITO</div>':'<div class="badge badge-gold">PRÓXIMO</div>'}
  </div>`;

  // Banner de motivação diária
  html += `<div style="margin:10px 14px 0;background:var(--gold-bg);border:1px solid rgba(201,169,110,.25);border-left:3px solid var(--gold);border-radius:var(--rs);padding:13px 15px">
    <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:700;margin-bottom:4px">💬 FOCO DO DIA</div>
    <div style="font-size:14px;color:var(--text);line-height:1.5;font-style:italic">${getDailyMotivation()}</div>
  </div>`;

  const exercises = type === 'A' ? SECA_TREINO_A : SECA_TREINO_B;
  const SERIES_COUNT = 3;

  html += `<div style="margin:12px 14px 0;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden">`;
  if(typeof rxSessionSummary==='function'){
    const exForRx = exercises.map((e,ix)=>{ const sb=(D.exSub||{})[type+'_'+ix]; return sb?{...e,name:sb.name}:e; });
    html += rxSessionSummary(exForRx, {fixedRange:true, fixedSets:SERIES_COUNT});
  }

  exercises.forEach((origEx, i) => {
    // Aplica substituição de exercício, se houver
    const subKey = type+'_'+i;
    const sub = (D.exSub||{})[subKey];
    const ex = sub ? {
      ...origEx,
      name: sub.name,
      yt: encodeURIComponent(sub.name + ' execução técnica'),
      notes: sub.detail || origEx.notes,
      _substituted: true,
      _origName: origEx.name,
    } : origEx;
    const isAbs = muscleOf(ex.name) === 'abdomen';
    const loadKey = `load_seca_${type}_${i}`;
    const loadHistory = (D.loadHistory||{})[loadKey] || [];
    // Get last session's per-series data for reference
    const lastSession = loadHistory.length ? loadHistory[loadHistory.length-1] : null;
    const lastSeries = lastSession && lastSession.series ? lastSession.series : null;
    // 📈 prescrição (Opus 15 mantém a faixa do protocolo e 3 séries)
    const rx = (typeof prescribe==='function') ? prescribe(ex.name, ex, {fixedRange:true, fixedSets:SERIES_COUNT}) : null;
    window._secaMeta = window._secaMeta || {};
    window._secaMeta[planIdx+'_'+i] = { name:ex.name, reps:ex.reps };
    const rxLoad = (rx && rx.load!=null) ? String(rx.load) : '';

    // Build per-series rows
    const seriesRowsHtml = Array.from({length:SERIES_COUNT}, (_,s) => {
      const sk = `sb_${planIdx}_${i}_s${s}`;
      const sdone = (D.exChecked||{})[sk];
      const seriesData = (D.seriesData||{})[sk] || {};
      const lastSeriesLoad = lastSeries ? (lastSeries[s]?.load || '') : '';
      const lastSeriesReps = lastSeries ? (lastSeries[s]?.reps || '') : '';

      return `<div id="srow-${sk}" style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--bdr);background:${sdone?'rgba(82,168,120,.06)':''}">
        <!-- Serie number + checkbox -->
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;width:32px">
          <span style="font-size:10px;color:var(--dim);font-weight:700;letter-spacing:.5px">S${s+1}</span>
          <div onclick="secaSeriesDone('${sk}',this)" style="width:26px;height:26px;border-radius:6px;border:1.5px solid ${sdone?'var(--green)':'var(--bdr2)'};background:${sdone?'var(--green)':'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .2s;flex-shrink:0">
            <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${sdone?'block':'none'}"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        </div>
        <!-- Reps input -->
        <div style="flex:1;min-width:0">
          <div style="font-size:10px;color:var(--dim);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">REPS</div>
          <div style="display:flex;align-items:center;gap:6px">
            <input type="number" inputmode="numeric" pattern="[0-9]*" id="reps-${sk}" placeholder="${ex.reps.split('–')[0]||'15'}" value="${seriesData.reps || (rx&&rx.repsTarget ? rx.repsTarget : lastSeriesReps) || ''}"
              style="width:56px;background:var(--s2);border:1px solid var(--bdr);color:var(--text);font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center"
              onfocus="this.style.borderColor='var(--gold)'" onblur="this.style.borderColor='var(--bdr)'"
              onchange="saveSeriesData('${sk}','${loadKey}',${i},${s})">
            ${(!seriesData.reps && lastSeriesReps)?`<span style="font-size:10px;color:var(--dim);letter-spacing:.5px">↑ últ.</span>`:''}
          </div>
        </div>
        <!-- Load input (opcional em abdominais) -->
        <div style="flex:1;min-width:0">
          <div style="font-size:10px;color:var(--dim);font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px">CARGA${isAbs?' <span style="text-transform:none;letter-spacing:0;color:var(--dim)">(opc.)</span>':''}</div>
          <div style="display:flex;align-items:center;gap:6px">
            ${(isAbs && !seriesData.load && !lastSeriesLoad && !rxLoad) ? `<button id="loadbtn-${sk}" onclick="revealLoad('${sk}')" style="padding:7px 10px;background:var(--s2);border:1px dashed var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap">+ peso</button>` : ''}
            <input type="text" inputmode="decimal" id="load-${sk}" placeholder="${isAbs?'corporal':'lb'}" value="${seriesData.load || rxLoad || lastSeriesLoad || ''}"
              style="width:64px;background:var(--s2);border:1px solid var(--bdr);color:var(--gold);font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center;display:${(isAbs && !seriesData.load && !lastSeriesLoad && !rxLoad)?'none':'block'}"
              onfocus="this.style.borderColor='var(--gold)'" onblur="this.style.borderColor='var(--bdr)'"
              onchange="saveSeriesData('${sk}','${loadKey}',${i},${s})">
            ${(!seriesData.load && lastSeriesLoad)?`<span style="font-size:10px;color:var(--dim);letter-spacing:.5px">↑ últ.</span>`:''}
          </div>
        </div>
        <!-- Timer button -->
        <button onclick="secaSeriesDone('${sk}',this.previousElementSibling.previousElementSibling.querySelector('div div'),true);startRestTimer('${planIdx}-${i}-${s}',40)" 
          style="padding:8px 10px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap">
          ✓ 40s
        </button>
      </div>
      <!-- Rest timer for this series -->
      <div class="rest-timer-wrap" id="timer-${planIdx}-${i}-${s}">
        <div class="rest-timer-num" id="timer-num-${planIdx}-${i}-${s}">40</div>
        <div class="rest-timer-bar"><div class="rest-timer-fill" id="timer-bar-${planIdx}-${i}-${s}" style="width:100%"></div></div>
        <button class="btn-start-rest" onclick="startRestTimer('${planIdx}-${i}-${s}',40)">RESET</button>
        <button class="btn-start-rest" onclick="stopRestTimer('${planIdx}-${i}-${s}')" style="background:var(--s2);color:var(--mid);border:1px solid var(--bdr)">✕</button>
      </div>`;
    }).join('');

    // Build load history (per-session, shows all series)
    const histHtml = loadHistory.length ? `
      <div style="padding:10px 14px 12px;background:var(--s2);border-top:1px solid var(--bdr)">
        <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:8px">HISTÓRICO DE PROGRESSÃO</div>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${[...loadHistory].reverse().slice(0,5).map((h,hi) => {
            const origIdx = loadHistory.length - 1 - hi;
            if(h.series) {
              // Per-series history
              return `<div style="display:flex;align-items:center;gap:8px">
                <span style="font-size:11px;color:var(--dim);min-width:55px">${h.date}</span>
                ${h.series.map((s,si) => s ? `<div style="background:var(--s1);border:1px solid var(--bdr);border-radius:4px;padding:3px 7px;font-size:11px">
                  <span style="color:var(--dim)">S${si+1}</span>
                  ${s.reps?`<span style="color:var(--mid);margin:0 3px">${s.reps}×</span>`:''}
                  ${s.load?`<strong style="color:var(--gold)">${s.load}</strong>`:''}
                </div>` : '').join('')}
              </div>`;
            } else {
              // Legacy single load
              return `<div style="display:flex;align-items:center;gap:8px">
                <span style="font-size:11px;color:var(--dim);min-width:55px">${h.date}</span>
                <input type="text" value="${h.load||''}" id="ledit-${loadKey}-${hi}"
                  style="background:transparent;border:none;border-bottom:1px solid var(--bdr2);color:var(--gold);font-weight:700;font-size:12px;width:60px;outline:none;padding:2px 4px">
                <button onclick="editLoad('${loadKey}',${origIdx},'ledit-${loadKey}-${hi}')" style="background:none;border:none;color:var(--dim);font-size:11px;cursor:pointer">✓</button>
              </div>`;
            }
          }).join('')}
        </div>
      </div>` : '';

    // Exercise-level done count + expand state
    const exDoneCount = Array.from({length:SERIES_COUNT}, (_,s) => (D.exChecked||{})[`sb_${planIdx}_${i}_s${s}`] ? 1 : 0).reduce((a,b)=>a+b,0);
    const exAllDone = exDoneCount === SERIES_COUNT;
    const exExpanded = !!(D.secaExpand||{})[`${planIdx}_${i}`];

    html += `<div id="sbr-${planIdx}-${i}" style="border-bottom:1px solid var(--bdr)">
      <!-- Exercise header (clickable to toggle dropdown) -->
      <div style="display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--s2);cursor:pointer" onclick="toggleSecaExpand(${planIdx},${i})">
        <!-- Exercise-level checkbox -->
        <div onclick="event.stopPropagation();toggleSecaExAll(${planIdx},${i},'${type}')" id="excheck-${planIdx}-${i}" style="width:26px;height:26px;border-radius:6px;border:1.5px solid ${exAllDone?'var(--green)':'var(--bdr2)'};background:${exAllDone?'var(--green)':'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .2s;flex-shrink:0">
          <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${exAllDone?'block':'none'}"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:15px;color:var(--text);font-weight:700;line-height:1.2">${ex.name}${ex.warn?` <span style="color:var(--red);font-size:11px">⚠️ JOELHO</span>`:''}${ex._substituted?` <span style="color:var(--gold);font-size:10px;font-weight:700">↔ SUBSTITUÍDO</span>`:''}
          </div>
          <div style="font-size:12px;color:var(--mid);margin-top:2px">${ex.sets}×${ex.reps} · ${ex.rest} · <span id="exprog-${planIdx}-${i}" style="color:${exAllDone?'var(--green)':'var(--gold)'};font-weight:700">${exDoneCount}/${SERIES_COUNT}</span></div>
          ${rx?`<div style="margin-top:3px;font-size:11px;font-weight:800;color:${(RX_STYLE[rx.action]||{}).color||'var(--gold)'}">${rxShort(rx)}</div>`:''}
          ${(()=>{
            if(!lastSeries) return '';
            const parts = Array.from({length:SERIES_COUNT},(_,s)=>{
              const l=lastSeries[s]?.load, r=lastSeries[s]?.reps;
              if(!l&&!r) return null;
              return (r?r+'×':'')+(l||'—');
            }).filter(Boolean);
            if(!parts.length) return '';
            const unique=[...new Set(parts)];
            const txt = unique.length===1 ? unique[0] : parts.map((p,si)=>`S${si+1}:${p}`).join(' · ');
            return `<div style="margin-top:3px;display:flex;align-items:center;gap:4px"><span style="font-size:10px;color:var(--dim)">↑ última:</span><span style="font-size:11px;color:var(--gold);font-weight:700;background:rgba(201,169,110,.1);border:1px solid rgba(201,169,110,.2);border-radius:4px;padding:1px 7px">${txt}</span></div>`;
          })()}
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;align-items:center">
          <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${ex.yt}" target="_blank" onclick="event.stopPropagation()" style="font-size:10px;padding:6px 8px">YT</a>
          <div class="ex-yt-btn" onclick="event.stopPropagation();openAlternatives('${(ex._substituted?ex._origName:ex.name).replace(/'/g,'')}','${type}',${i})" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer;font-size:10px;padding:6px 8px">ALT</div>
          <div onclick="event.stopPropagation();toggleLoadPanel('hist-${planIdx}-${i}')" style="padding:6px 8px;background:var(--s1);border:1px solid var(--bdr);border-radius:6px;color:var(--dim);font-size:12px;cursor:pointer">📈</div>
          <div id="exchev-${planIdx}-${i}" style="padding:6px 4px;color:var(--dim);font-size:14px;transition:transform .2s;transform:rotate(${exExpanded?'180deg':'0deg'})">▾</div>
        </div>
      </div>
      <!-- Per-series rows (collapsible) -->
      <div id="exseries-${planIdx}-${i}" style="display:${exExpanded?'block':'none'}">
        ${rx ? rxBoxHTML(rx, ex, 'seca_'+planIdx+'_'+i, `openAlternatives('${(ex._substituted?ex._origName:ex.name).replace(/'/g,'')}','${type}',${i})`) : ''}
        ${warmupHint(rxLoad || (lastSeries&&lastSeries[0]&&lastSeries[0].load))}
        ${seriesRowsHtml}
        <div style="padding:10px 14px;border-bottom:1px solid var(--bdr)">
          ${exPrefControl(ex.name)}
          <button onclick="openSkipModal('exercise','${ex.name.replace(/'/g,'')}')" style="width:100%;padding:9px;background:transparent;border:1px dashed var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer">😮‍💨 Não vou fazer esse exercício</button>
        </div>
      </div>
      <!-- History panel -->
      <div class="load-input-wrap" id="hist-${planIdx}-${i}">
        ${histHtml || '<div style="padding:12px 14px;font-size:13px;color:var(--dim)">Nenhum histórico ainda. Complete a primeira sessão.</div>'}
      </div>
    </div>`;
  });

  html += `</div>`;

  // Exercícios extras (o usuário pode fazer mais do que o proposto)
  html += `<div style="margin:12px 14px 0;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);overflow:hidden">
    <div style="padding:12px 16px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--dim);font-weight:700">Exercícios extras</div>
    ${renderExtraEx('seca_'+type, 'Adicionar ao Treino '+type+'.')}
  </div>`;

  // FORÇA — botão concluído
  const _fkey = getCurrentWeekKey()+'_'+planIdx;
  const _fDone = !!(D.secaLog||{})[_fkey]?.strengthDone;
  html += `<div style="padding:0 14px;margin:10px 0 4px">
    <button class="btn-executed${_fDone?' done':''}" onclick="markSecaPartDone(${planIdx},'${type}','strength')">
      ${_fDone ? '✓ FORÇA CONCLUÍDA' : '💪 FORÇA CONCLUÍDA'}
    </button>
  </div>`;

  // CARDIO BLOCK — always shown after strength
  const cardio = type === 'A' ? SECA_CARDIO_A : SECA_CARDIO_B;
  const _cardioOpen = (D.secaCardioOpen||{})[planIdx] !== false; // default open
  const _cardioDoneHdr = !!(D.secaLog||{})[getCurrentWeekKey()+'_'+planIdx]?.cardioDone;
  html += `<div style="margin:12px 14px 0;background:var(--s1);border:1px solid rgba(82,137,201,.3);border-radius:var(--r);overflow:hidden">
    <div style="padding:14px 16px;background:rgba(82,137,201,.08);border-bottom:1px solid var(--bdr);display:flex;align-items:center;justify-content:space-between;cursor:pointer" onclick="toggleSecaCardio(${planIdx})">
      <div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:var(--blue);letter-spacing:.5px">${cardio.label}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:3px">Após o treino de força · Faça em dias alternados</div>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        ${_cardioDoneHdr?`<div class="badge badge-blue" style="font-size:10px;background:rgba(82,137,201,.15)">✓ FEITO</div>`:`<div class="badge badge-blue" style="font-size:10px">CARDIO</div>`}
        <div id="cardio-chevron-${planIdx}" style="color:var(--blue);font-size:16px;transition:transform .2s;transform:rotate(${_cardioOpen?'0':'180'}deg)">▾</div>
      </div>
    </div>
    <div id="cardio-body-${planIdx}" style="display:${_cardioOpen?'block':'none'}">
    <div style="padding:10px 16px;background:rgba(82,137,201,.05);border-bottom:1px solid var(--bdr)">
      <div style="font-size:12px;color:var(--blue);line-height:1.5">${cardio.coach}</div>
    </div>
    ${cardio.steps.map((s,si) => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--bdr)">
      <div style="width:22px;height:22px;border-radius:50%;background:rgba(82,137,201,.15);border:1px solid rgba(82,137,201,.3);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:11px;font-weight:700;color:var(--blue)">${si+1}</div>
      <div style="flex:1">
        <div style="font-size:15px;color:var(--text);font-weight:600">${s.name}</div>
        <div style="font-size:13px;color:var(--mid);margin-top:2px">${s.detail}</div>
      </div>
      ${s.timer?`<button onclick="startRestTimer('cardio-${planIdx}-${si}',${s.timer})" style="padding:6px 10px;background:var(--blue-bg);border:1px solid rgba(82,137,201,.3);border-radius:6px;color:var(--blue);font-size:11px;font-weight:700;cursor:pointer;flex-shrink:0">${s.timer}s</button>`:''}
    </div>
    <div class="rest-timer-wrap" id="timer-cardio-${planIdx}-${si}">
      <div class="rest-timer-num" id="timer-num-cardio-${planIdx}-${si}">${s.timer}</div>
      <div class="rest-timer-bar"><div class="rest-timer-fill" id="timer-bar-cardio-${planIdx}-${si}" style="width:100%"></div></div>
      <button class="btn-start-rest" onclick="startRestTimer('cardio-${planIdx}-${si}',${s.timer})">RESET</button>
      <button class="btn-start-rest" onclick="stopRestTimer('cardio-${planIdx}-${si}')" style="background:var(--s2);color:var(--mid);border:1px solid var(--bdr)">✕</button>
    </div>`).join('')}
    ${cardio.note?`<div style="padding:12px 16px;font-size:13px;color:var(--gold);font-weight:600">${cardio.note}</div>`:''}
    ${cardio.rounds?`<div style="padding:0 16px 14px;display:flex;align-items:center;gap:8px">
      ${Array.from({length:cardio.rounds},(_,r)=>{
        const rk='cardio_round_'+planIdx+'_'+r;
        const rdone=(D.exChecked||{})[rk];
        return `<div onclick="secaCheckSeries('${rk}',this,'cardio')" class="ex-checkbox${rdone?' done':''}" style="width:36px;height:36px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;justify-content:center;cursor:pointer;border:1.5px solid ${rdone?'var(--blue)':'var(--bdr2)'};background:${rdone?'var(--blue)':'transparent'}">
          <svg viewBox="0 0 24 24" style="width:14px;height:14px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${rdone?'block':'none'}"><polyline points="20 6 9 17 4 12"/></svg>
          <span style="font-size:12px;font-weight:700;color:var(--dim);display:${rdone?'none':'block'}">${r+1}</span>
        </div>`;
      }).join('')}
      <span style="font-size:13px;color:var(--dim);margin-left:4px">rounds</span>
    </div>`:''}
    <div style="padding:10px 16px 10px">
      <button onclick="openSkipModal('cardio','o cardio')" style="width:100%;padding:9px;background:transparent;border:1px dashed var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer">😮‍💨 Não vou fazer o cardio</button>
    </div>
    <div style="padding:0 14px 14px">
      ${(()=>{
        const _ckey2 = getCurrentWeekKey()+'_'+planIdx;
        const _cDone = !!(D.secaLog||{})[_ckey2]?.cardioDone;
        return `<button class="btn-executed${_cDone?' done':''}" style="background:${_cDone?'rgba(82,137,201,.15)':'var(--blue)'};color:${_cDone?'var(--blue)':'#fff'};border:${_cDone?'1.5px solid rgba(82,137,201,.4)':'none'};box-shadow:${_cDone?'none':'0 4px 20px rgba(82,137,201,.3)'}" onclick="markSecaPartDone(${planIdx},'${type}','cardio')">
          ${_cDone ? '✓ CARDIO CONCLUÍDO' : '🏃 CARDIO CONCLUÍDO'}
        </button>`;
      })()}
    </div>
    </div><!-- /cardio-body -->
  </div>`;
  // Horários e retroativo
  const _skey = getCurrentWeekKey()+'_'+planIdx;
  const _slog = (D.secaLog||{})[_skey];
  const _sstart = (D.secaSessionStart||{})[_skey];
  let timesHtml = '';
  if(_slog && _slog.done && _slog.startTs && _slog.endTs){
    const durMin = Math.round((_slog.endTs - _slog.startTs)/60000);
    const dh = Math.floor(durMin/60), dm = durMin%60;
    timesHtml = `<div style="margin-top:10px;display:flex;gap:8px;justify-content:center;font-size:12px;color:var(--mid)">
      <span>🕐 Início <strong style="color:var(--text)">${fmt12(new Date(_slog.startTs))}</strong></span>
      <span>·</span>
      <span>🏁 Fim <strong style="color:var(--text)">${fmt12(new Date(_slog.endTs))}</strong></span>
      <span>·</span>
      <span><strong style="color:var(--gold)">${dh?dh+'h ':''}${dm}min</strong></span>
    </div>`;
  } else if(_sstart && !(_slog && _slog.done)){
    timesHtml = `<div style="margin-top:10px;text-align:center;font-size:12px;color:var(--mid)">🕐 Treino iniciado às <strong style="color:var(--text)">${fmt12(new Date(_sstart))}</strong></div>`;
  }
  html += `<div style="padding:0 14px">
    ${timesHtml}
    <div style="margin-top:10px;display:flex;gap:8px;align-items:center">
      <div style="font-size:13px;color:var(--dim);flex:1">Esqueceu de marcar um dia anterior?</div>
      <button onclick="openRetroactive()" style="padding:8px 14px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:12px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;cursor:pointer">CORRIGIR ›</button>
    </div>
  </div>`;

  // Coach AI
  html += `<div style="margin:14px 14px 0">
    <div class="ai-chat-wrap" style="margin:0">
      <div class="ai-chat-hd">
        <div class="ai-chat-label">COACH IA</div>
        <div class="ai-chat-mode" style="background:var(--gold-bg);color:var(--gold)">Personal</div>
      </div>
      <div class="quick-chips" id="seca-qchips">
        <div class="qchip" onclick="secaAiQuick(this)">Como executar este treino?</div>
        <div class="qchip" onclick="secaAiQuick(this)">Quando aumentar a carga?</div>
        <div class="qchip" onclick="secaAiQuick(this)">Estou com dor muscular</div>
        <div class="qchip" onclick="secaAiQuick(this)">Posso trocar um exercício?</div>
        <div class="qchip" onclick="secaAiQuick(this)">Modo 2: treino de hoje</div>
      </div>
      <div class="ai-chat-feed" id="seca-chat-feed" style="max-height:280px"></div>
      <div class="ai-chat-input-row">
        <input class="ai-input" id="seca-ai-input" type="text" placeholder="Pergunte ao Coach…" onkeydown="if(event.key==='Enter')sendSecaMsg()">
        <button class="ai-send-btn" onclick="sendSecaMsg()"><svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
  </div>`;

  container.innerHTML = html;
  renderSecaChatHistory();
}

function revealLoad(sk){
  const inp = document.getElementById('load-'+sk);
  const btn = document.getElementById('loadbtn-'+sk);
  if(inp){ inp.style.display='block'; inp.focus(); }
  if(btn) btn.style.display='none';
}

function markSecaStart(sk){
  // Registra o horário de início do treino na 1ª série marcada
  const parts = sk.replace('sb_','').split('_'); // [planIdx, i, sS]
  const planIdx = parts[0];
  const key = getCurrentWeekKey()+'_'+planIdx;
  if(!D.secaSessionStart) D.secaSessionStart = {};
  if(!D.secaSessionStart[key]) D.secaSessionStart[key] = Date.now();
}

function secaSeriesDone(sk, el, autoTimer) {
  if(!D.exChecked) D.exChecked = {};
  const wasOff = !D.exChecked[sk];
  D.exChecked[sk] = !D.exChecked[sk];
  if(wasOff){ track('series_completed', {sk}); markSecaStart(sk); }
  // Update checkbox visual
  const parts = sk.split('_'); // sb_planIdx_i_sS
  const rowEl = document.getElementById('srow-'+sk);
  // Find the checkbox div inside the row
  if(rowEl) rowEl.style.background = D.exChecked[sk] ? 'rgba(82,168,120,.06)' : '';
  // Update the clicked element if it's the checkbox div
  if(el && el.tagName !== 'BUTTON') {
    el.style.background = D.exChecked[sk] ? 'var(--green)' : 'transparent';
    el.style.borderColor = D.exChecked[sk] ? 'var(--green)' : 'var(--bdr2)';
    const svg = el.querySelector('svg');
    if(svg) svg.style.display = D.exChecked[sk] ? 'block' : 'none';
  }
  save();
  if(D.exChecked[sk]) {
    // Auto-save series data from inputs when marking done
    const loadInp = document.getElementById('load-'+sk);
    const repsInp = document.getElementById('reps-'+sk);
    if(loadInp || repsInp) {
      const skParts = sk.replace('sb_','').split('_');
      const loadKey = `load_seca_${parts[1]==='0'?'A':'B'}_${skParts[1]}`;
      saveSeriesData(sk, loadKey, parseInt(skParts[1]), parseInt(skParts[2].replace('s','')));
    }
  }
  // Update exercise-level header (progress + checkbox state)
  const skParts2 = sk.replace('sb_','').split('_');
  const planIdx = parseInt(skParts2[0]);
  const exIdx = parseInt(skParts2[1]);
  refreshSecaExHeader(planIdx, exIdx, 3);
}

function refreshSecaExHeader(planIdx, i, total){
  const checked = D.exChecked||{};
  let doneCount = 0;
  for(let s=0;s<total;s++){ if(checked[`sb_${planIdx}_${i}_s${s}`]) doneCount++; }
  const allDone = doneCount === total;
  // 📈 todas as séries feitas → registra no motor de progressão
  if(allDone){
    const meta=(window._secaMeta||{})[planIdx+'_'+i];
    if(meta && typeof recordProgression==='function'){
      const series=Array.from({length:total},(_,s)=>(D.seriesData||{})[`sb_${planIdx}_${i}_s${s}`]||null);
      recordProgression(meta.name, series, meta.reps, total, true);
      if(typeof registerSetStats==='function' && !(D._secaStatDone||{})[TODAY+'_'+planIdx+'_'+i]){
        registerSetStats(meta.name, series, total);
        D._secaStatDone=D._secaStatDone||{}; D._secaStatDone[TODAY+'_'+planIdx+'_'+i]=true;
      }
      save();
    }
  }
  const prog = document.getElementById(`exprog-${planIdx}-${i}`);
  if(prog){ prog.textContent = `${doneCount}/${total}`; prog.style.color = allDone?'var(--green)':'var(--gold)'; }
  const cb = document.getElementById(`excheck-${planIdx}-${i}`);
  if(cb){
    cb.style.background = allDone?'var(--green)':'transparent';
    cb.style.borderColor = allDone?'var(--green)':'var(--bdr2)';
    const svg = cb.querySelector('svg');
    if(svg) svg.style.display = allDone?'block':'none';
  }
}

function toggleSecaExpand(planIdx, i){
  if(!D.secaExpand) D.secaExpand = {};
  const k = `${planIdx}_${i}`;
  D.secaExpand[k] = !D.secaExpand[k];
  const wrap = document.getElementById(`exseries-${planIdx}-${i}`);
  const chev = document.getElementById(`exchev-${planIdx}-${i}`);
  if(wrap) wrap.style.display = D.secaExpand[k] ? 'block' : 'none';
  if(chev) chev.style.transform = `rotate(${D.secaExpand[k]?'180deg':'0deg'})`;
  save();
}

function toggleSecaExAll(planIdx, i, type){
  if(!D.exChecked) D.exChecked = {};
  const total = 3;
  // If any series not done, mark all done. If all done, unmark all.
  let allDone = true;
  for(let s=0;s<total;s++){ if(!D.exChecked[`sb_${planIdx}_${i}_s${s}`]){ allDone = false; break; } }
  const newVal = !allDone;
  if(newVal) markSecaStart(`sb_${planIdx}_${i}_s0`);
  for(let s=0;s<total;s++){
    const sk = `sb_${planIdx}_${i}_s${s}`;
    D.exChecked[sk] = newVal;
    // Sync each series row visual
    const rowEl = document.getElementById('srow-'+sk);
    if(rowEl) rowEl.style.background = newVal ? 'rgba(82,168,120,.06)' : '';
    const rowCb = rowEl ? rowEl.querySelector(`[onclick*="secaSeriesDone('${sk}'"]`) : null;
    if(rowCb){
      rowCb.style.background = newVal?'var(--green)':'transparent';
      rowCb.style.borderColor = newVal?'var(--green)':'var(--bdr2)';
      const svg = rowCb.querySelector('svg');
      if(svg) svg.style.display = newVal?'block':'none';
    }
    // Auto-save data if marking done
    if(newVal){
      const loadKey = `load_seca_${type}_${i}`;
      saveSeriesData(sk, loadKey, i, s);
    }
  }
  save();
  refreshSecaExHeader(planIdx, i, total);
}

function saveSeriesData(sk, loadKey, exIdx, seriesIdx) {
  const loadInp = document.getElementById('load-'+sk);
  const repsInp = document.getElementById('reps-'+sk);
  const loadVal = loadInp ? loadInp.value.trim() : '';
  const repsVal = repsInp ? repsInp.value.trim() : '';
  if(!loadVal && !repsVal) return;

  if(!D.seriesData) D.seriesData = {};
  D.seriesData[sk] = { load: loadVal, reps: repsVal, ts: Date.now() };
  save();
}
