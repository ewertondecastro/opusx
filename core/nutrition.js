'use strict';
// ══════════════════════════════════
// NUTRIÇÃO — contas. Nada aqui desenha tela.
//   · metas de caloria e proteína com sexo real, atividade e pisos seguros (uma conta só para Home e Nutrição)
//   · composição dos alimentos dos planos: refeição = soma dos alimentos, dia = soma das refeições
//   · plano Carnívora montado em gramas a partir do peso, da meta e da fase
//   · peso: média móvel de 7 dias, faixa de referência do IMC, ritmo seguro de mudança
// Tudo que é conta é função pura (recebe dados, devolve dados) para poder ser testado sem o app.
// ══════════════════════════════════
const NUT_LB_PER_KG = 2.2046226218;
const KCAL_FLOOR_BY_SEX = { f: 1200, m: 1500 };      // abaixo disso só com acompanhamento profissional
const PROT_FLOOR_BY_SEX = { f: 50, m: 60 };          // gramas por dia
const MAX_DEFICIT_SHARE = 0.25;                      // a meta automática nunca corta mais que 25% da manutenção
const SAFE_WEEKLY_CHANGE = 0.01;                     // ~1% do peso por semana
const BMI_REF_MIN = 18.5, BMI_REF_MAX = 24.9;

function normSex(v) {
  const s = String(v || '').trim().toLowerCase();
  if (/^(f|fem|feminino|female|mulher|woman)\b/.test(s)) return 'f';
  if (/^(m|masc|masculino|male|homem|man)\b/.test(s)) return 'm';
  return null;
}
function lbsToKg(lbs) { return (Number(lbs) || 0) / NUT_LB_PER_KG; }
function kgToLbs(kg) { return (Number(kg) || 0) * NUT_LB_PER_KG; }

// Fator de atividade pelos dias de treino por semana (1.2 = sedentário).
function activityFactor(days) {
  const d = Math.max(0, Math.min(7, Number(days) || 0));
  if (!d) return 1.3;                 // sem informação: leve, sem supor que treina todo dia
  return Math.min(1.6, 1.25 + 0.05 * d);
}

// Gasto de repouso (Mifflin-St Jeor). Sem sexo informado usa o ponto médio das duas fórmulas.
function bmrOf(p) {
  const kg = lbsToKg(p.wLbs), cm = (Number(p.heightIn) || 0) * 2.54, age = Number(p.age) || 0;
  if (!kg) return 0;
  if (!cm || !age) return Math.round(kg * 22);
  const sexK = p.sex === 'f' ? -161 : p.sex === 'm' ? 5 : -78;
  return Math.round(10 * kg + 6.25 * cm - 5 * age + sexK);
}

// Pisos: nunca sugerir nem aceitar menos que isto sem acompanhamento profissional.
function safeFloors(p) {
  const kg = lbsToKg(p.wLbs), days = Number(p.days) || 0;
  const sex = p.sex === 'f' ? 'f' : 'm';             // sexo desconhecido usa o piso mais alto
  const cal = Math.max(KCAL_FLOOR_BY_SEX[sex] + (days >= 4 ? 200 : 0), Math.round(kg * 15));
  const protein = Math.max(PROT_FLOOR_BY_SEX[sex], Math.round(kg * (days >= 2 ? 1.2 : 0.8)));
  return { cal, protein };
}

// Peso de referência para proteína: o peso-alvo quando a meta é perder, senão o atual.
function referenceWeightLbs(p) {
  const w = Number(p.wLbs) || 0, g = Number(p.goalLbs) || 0;
  return (g && g < w) ? g : w;
}

// Metas do dia. p = { wLbs, heightIn, age, sex:'m'|'f'|null, days, goalLbs, calGoal, proteinGoal, diet, phase }
function calcTargets(p) {
  p = p || {};
  const w = Number(p.wLbs) || 0, goalW = Number(p.goalLbs) || w;
  const unknown = [];
  if (!w) unknown.push('peso');
  if (!p.heightIn) unknown.push('altura');
  if (!p.age) unknown.push('idade');
  if (!p.sex) unknown.push('sexo');
  const bmr = bmrOf(p);
  const maint = Math.round(bmr * activityFactor(p.days));
  const floors = w ? safeFloors(p) : { cal: KCAL_FLOOR_BY_SEX.m, protein: PROT_FLOOR_BY_SEX.m };
  const losing = !!(w && goalW < w - 0.5), gaining = !!(w && goalW > w + 0.5);

  let autoCal, autoProt;
  if (p.diet === 'carnivore') {
    const refKg = lbsToKg(referenceWeightLbs(p));
    if (p.phase === 'manutencao') { autoCal = maint; autoProt = Math.round(refKg * 1.8); }
    else { autoCal = Math.round(maint * 0.8); autoProt = Math.round(refKg * 2.2); }
  } else {
    autoCal = losing ? Math.max(maint - 500, Math.round(maint * (1 - MAX_DEFICIT_SHARE))) : gaining ? maint + 250 : maint;
    autoProt = Math.round(w * 0.85);                  // ~1,9 g por kg
  }
  const wantCal = Number(p.calGoal) || autoCal, wantProt = Number(p.proteinGoal) || autoProt;
  const cal = Math.max(floors.cal, Math.round(wantCal));
  const protein = Math.max(floors.protein, Math.round(wantProt));
  return {
    maint, bmr, cal, protein, goalW,
    calFloor: floors.cal, protFloor: floors.protein,
    calClamped: wantCal < floors.cal, protClamped: wantProt < floors.protein,
    custom: { cal: !!Number(p.calGoal), protein: !!Number(p.proteinGoal) },
    unknown,
  };
}

const PRO_GUIDANCE = 'Metas abaixo disso só com acompanhamento de médico ou nutricionista.';
function checkCalGoal(v, p) {
  const n = parseInt(v, 10), f = safeFloors(p || {});
  if (isNaN(n) || n <= 0) return { ok: false, min: f.cal, msg: 'Digite um número de calorias.' };
  if (n > 6000) return { ok: false, min: f.cal, msg: 'Valor alto demais. Confira o número.' };
  if (n < f.cal) return { ok: false, min: f.cal, msg: 'O mínimo seguro para você é ' + f.cal + ' kcal por dia. ' + PRO_GUIDANCE };
  return { ok: true, min: f.cal, msg: '' };
}
function checkProteinGoal(v, p) {
  const n = parseInt(v, 10), f = safeFloors(p || {});
  if (isNaN(n) || n <= 0) return { ok: false, min: f.protein, msg: 'Digite a proteína em gramas.' };
  if (n > 400) return { ok: false, min: f.protein, msg: 'Valor alto demais. Confira o número.' };
  if (n < f.protein) return { ok: false, min: f.protein, msg: 'O mínimo seguro para você é ' + f.protein + ' g por dia. ' + PRO_GUIDANCE };
  return { ok: true, min: f.protein, msg: '' };
}

// ── Peso ─────────────────────────────────────────────────────────
function bmiOf(wLbs, heightIn) {
  const kg = lbsToKg(wLbs), m = (Number(heightIn) || 0) * 0.0254;
  return (kg && m) ? kg / (m * m) : 0;
}
// Rótulo descritivo, sem julgamento: diz onde o número cai em relação à faixa de referência.
function bmiLabel(bmi) {
  if (!bmi) return '';
  if (bmi < BMI_REF_MIN) return 'Abaixo da faixa de referência';
  if (bmi <= BMI_REF_MAX) return 'Dentro da faixa de referência';
  return 'Acima da faixa de referência';
}
function healthyWeightRangeLbs(heightIn) {
  const m = (Number(heightIn) || 0) * 0.0254;
  if (!m) return null;
  return { min: kgToLbs(BMI_REF_MIN * m * m), max: kgToLbs(BMI_REF_MAX * m * m) };
}
// Média móvel: para cada registro, a média dos pesos dos últimos `days` dias (inclusive).
function weightMovingAvg(log, days) {
  const n = days || 7;
  const rows = (log || []).filter(e => e && e.date && Number(e.lbs) > 0).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const dayNum = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
  return rows.map((e, i) => {
    const d0 = dayNum(e.date); let sum = 0, c = 0;
    for (let j = i; j >= 0; j--) { if (d0 - dayNum(rows[j].date) >= n) break; sum += Number(rows[j].lbs); c++; }
    return { date: e.date, lbs: Number(e.lbs), avg: sum / c, n: c };
  });
}
// Tendência: média móvel de hoje contra a de ~7 dias antes. null se ainda não há dados para comparar.
function weightTrend(log) {
  const ma = weightMovingAvg(log, 7);
  if (ma.length < 2) return null;
  const last = ma[ma.length - 1];
  const dayNum = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
  let prev = null;
  for (let i = ma.length - 2; i >= 0; i--) { if (dayNum(last.date) - dayNum(ma[i].date) >= 6) { prev = ma[i]; break; } }
  if (!prev) return { avg: last.avg, perWeek: null, pctPerWeek: null };
  const weeks = (dayNum(last.date) - dayNum(prev.date)) / 7;
  const perWeek = (last.avg - prev.avg) / weeks;
  return { avg: last.avg, perWeek, pctPerWeek: perWeek / prev.avg };
}
// Meta de peso: recusa alvo abaixo da faixa de referência e avisa quando o prazo pede mais de ~1% por semana.
function checkWeightGoal(o) {
  const cur = Number(o.currentLbs) || 0, target = Number(o.targetLbs) || 0;
  const out = { ok: true, level: 'ok', msg: '', weeklyPct: 0, minLbs: null, saferDays: null };
  if (!target || target <= 0) return Object.assign(out, { ok: false, level: 'block', msg: 'Digite o peso-alvo.' });
  const range = healthyWeightRangeLbs(o.heightIn);
  if (range) {
    out.minLbs = range.min;
    if (target < range.min) return Object.assign(out, { ok: false, level: 'block', msg: 'Esse alvo fica abaixo da faixa de referência para a sua altura. O app não acompanha metas abaixo dela. Se for uma orientação médica, siga com o profissional.' });
  }
  if (!cur || !o.days || o.days <= 0) return out;
  const weeks = o.days / 7, diff = Math.abs(cur - target);
  out.weeklyPct = (diff / weeks) / cur;
  if (out.weeklyPct > SAFE_WEEKLY_CHANGE + 1e-9) {
    out.level = 'warn';
    out.saferDays = Math.ceil(diff / (cur * SAFE_WEEKLY_CHANGE) * 7);
    out.msg = 'Esse prazo pede cerca de ' + (out.weeklyPct * 100).toFixed(1).replace('.', ',') + '% do peso por semana. O ritmo que costuma ser sustentável fica perto de 1%. Com esse alvo, um prazo mais seguro seria de uns ' + out.saferDays + ' dias.';
  }
  return out;
}

// ── Composição dos alimentos dos planos ───────────────────────────
// Cada linha: [padrão do nome, parte das calorias que vem de proteína, de carboidrato, de gordura].
// A primeira que casar vale. Com isso, proteína (g) = kcal × parte ÷ 4, e 4P + 4C + 9G fecha com as calorias.
const FOOD_MACROS = [
  // preparos com mais de um ingrediente
  [/panqueca de aveia/i, .20, .50, .30], [/panqueca de banana/i, .19, .47, .34], [/panqueca de cream cheese/i, .18, .05, .77], [/panqueca proteica/i, .45, .30, .25],
  [/batata-doce \+ whey/i, .40, .55, .05], [/(yogurt|iogurte).*\+ whey|shake de whey com iogurte/i, .68, .24, .08],
  [/shake de whey \+ leite|whey protein \+ leite$/i, .58, .28, .14], [/whey protein \+ leite de am[êe]ndoa/i, .70, .10, .20], [/whey/i, .80, .10, .10],
  [/tapioca com frango/i, .30, .62, .08], [/tapioca com queijo/i, .14, .70, .16], [/tapioca/i, 0, .99, .01],
  [/hummus \+/i, .12, .48, .40], [/hummus/i, .12, .36, .52],
  [/sopa de legumes com ovo/i, .22, .45, .33], [/smoothie/i, .10, .60, .30], [/vitamina de banana/i, .15, .65, .20],
  [/salada.*\+ ovo/i, .30, .15, .55],
  [/ovos? .*(bacon|abacate)/i, .25, .04, .71], [/omelete|ovos? (mexid|frit|scrambled|cozid)|^ovo/i, .32, .03, .65],
  [/tofu xadrez/i, .32, .20, .48], [/lentilha e cenoura/i, .26, .68, .06], [/carne mo[ií]da com legumes/i, .48, .04, .48],
  [/gr[ãa]o-de-bico/i, .22, .60, .18],
  // laticínios e bebidas
  [/caf[ée] bulletproof/i, 0, 0, 1], [/creme de leite \+|creme de leite no caf[ée]/i, .10, .05, .85], [/creme de leite/i, .04, .05, .91],
  [/caf[ée].*leite/i, .40, .57, .03], [/caf[ée]/i, .20, .80, 0],
  [/leite.*cacau/i, .22, .36, .42], [/leite de soja/i, .35, .25, .40], [/leite de am[êe]ndoa/i, .13, .12, .75], [/leite desnatado/i, .40, .57, .03], [/leite integral/i, .21, .30, .49],
  [/(iogurte|yogurt).*(sementes|chia|linha[çc]a)/i, .40, .25, .35], [/(iogurte|yogurt).*(integral|molho)/i, .30, .20, .50], [/iogurte|yogurt/i, .70, .26, .04],
  [/cream cheese light/i, .20, .12, .68], [/cream cheese/i, .08, .05, .87], [/cottage/i, .56, .16, .28],
  [/queijo minas \+ presunto/i, .45, .05, .50], [/presunto/i, .70, .05, .25], [/queijo coalho/i, .28, .03, .69], [/queijo minas/i, .40, .06, .54],
  [/parmes[ãa]o/i, .36, .03, .61], [/queijo/i, .25, .02, .73],
  // carnes, aves e peixes
  [/bacon/i, .27, .01, .72], [/costela bovina/i, .35, 0, .65], [/costelinha/i, .40, 0, .60],
  [/carne mo[ií]da/i, .50, 0, .50], [/hamb[úu]rguer|picanha|ancho|contrafil[ée]|cordeiro|carne bovina assada|^bife grelhado/i, .45, 0, .55],
  [/bife|alcatra|carne bovina|lombo/i, .62, 0, .38],
  [/frango.*(pele|sobrecoxa|leite)/i, .50, 0, .50], [/frango assado/i, .62, 0, .38], [/frango.*coxa/i, .65, 0, .35], [/frango/i, .75, 0, .25], [/peru/i, .82, .02, .16],
  [/salm[ãa]o/i, .45, 0, .55], [/atum em azeite/i, .58, 0, .42], [/atum/i, .90, 0, .10], [/til[áa]pia.*manteiga/i, .68, 0, .32], [/til[áa]pia/i, .82, 0, .18],
  [/camar[ãa]o.*(azeite|alho)/i, .75, .03, .22], [/camar[ãa]o/i, .85, .02, .13],
  // proteínas vegetais e leguminosas
  [/tofu/i, .43, .08, .49], [/tempeh/i, .40, .17, .43], [/seitan/i, .75, .14, .11], [/edamame/i, .37, .28, .35],
  [/lentilha/i, .30, .67, .03], [/feij[ãa]o/i, .26, .70, .04],
  // cereais, raízes e frutas
  [/arroz/i, .09, .83, .08], [/quinoa/i, .15, .70, .15], [/batata[- ]doce|batata inglesa/i, .08, .91, .01], [/mandioca|mandioquinha|inhame/i, .04, .95, .01],
  [/ab[óo]bora/i, .10, .86, .04], [/aveia/i, .15, .68, .17], [/granola/i, .10, .60, .30], [/p[ãa]o integral/i, .16, .72, .12], [/macarr[ãa]o/i, .15, .80, .05],
  [/mel\b/i, 0, 1, 0], [/banana|ma[çc][ãa]|laranja|uva|morango|mirtilo|framboesa|frutas|t[âa]mara/i, .04, .93, .03],
  // oleaginosas e gorduras
  [/amendoim/i, .17, .13, .70], [/am[êe]ndoa/i, .14, .14, .72], [/nozes/i, .09, .08, .83], [/castanha/i, .08, .07, .85], [/macad[âa]mia/i, .04, .07, .89], [/chia/i, .14, .35, .51],
  [/maionese/i, .01, .02, .97], [/azeitona/i, .03, .12, .85], [/abacate/i, .05, .19, .76],
  [/azeite|[óo]leo de coco|manteiga ghee/i, 0, .02, .98],
  // vegetais (os preparados na gordura vêm antes)
  [/gratinad/i, .20, .20, .60], [/(br[óo]colis|couve|espinafre|abobrinha).*(manteiga|azeite)/i, .14, .30, .56],
  [/abobrinha|br[óo]colis|couve|espinafre|aspargo|legumes|chuchu|cenoura|tomate|passata|salada|r[úu]cula|alface|cogumelo|pepino/i, .25, .60, .15],
  // temperos
  [/alho|cebola|ervas|lim[ãa]o|sal\b|molho de soja|shoyu/i, .10, .88, .02],
];
function foodMacroShare(name) {
  for (const r of FOOD_MACROS) if (r[0].test(String(name || ''))) return [r[1], r[2], r[3]];
  return null;
}
const _r1 = n => Math.round(n * 10) / 10;
// Alimento com proteína, carboidrato e gordura em gramas. Se já vier com os três, respeita.
function foodWithMacros(f) {
  const kcal = Number(f.kcal) || 0;
  if (f.prot != null && f.carb != null && f.fat != null) return Object.assign({}, f, { kcal });
  const s = foodMacroShare(f.name) || [.15, .55, .30];
  return Object.assign({}, f, { kcal, prot: _r1(kcal * s[0] / 4), carb: _r1(kcal * s[1] / 4), fat: _r1(kcal * s[2] / 9) });
}
function sumMacros(items) {
  const t = { kcal: 0, prot: 0, carb: 0, fat: 0 };
  (items || []).forEach(i => { t.kcal += Number(i.kcal) || 0; t.prot += Number(i.prot) || 0; t.carb += Number(i.carb) || 0; t.fat += Number(i.fat) || 0; });
  return { kcal: Math.round(t.kcal), prot: Math.round(t.prot), carb: Math.round(t.carb), fat: Math.round(t.fat) };
}
// Dia do plano com as contas fechadas: refeição = soma dos alimentos, dia = soma das refeições.
function normalizeNutDay(day) {
  const meals = (day.meals || []).map(m => {
    const foods = (m.foods || []).map(foodWithMacros);
    return Object.assign({}, m, { foods }, sumMacros(foods));
  });
  const all = [].concat.apply([], meals.map(m => m.foods));
  return Object.assign({}, day, { meals }, sumMacros(all));
}
function normalizeNutPlan(days) { return (days || []).map(normalizeNutDay); }
// Alimentos de um conjunto de planos que nenhuma linha da tabela reconhece (o teste exige lista vazia).
function unknownPlanFoods(plans) {
  const out = new Set();
  Object.keys(plans || {}).forEach(k => (plans[k] || []).forEach(d => (d.meals || []).forEach(m => (m.foods || []).forEach(f => { if (!foodMacroShare(f.name)) out.add(f.name); }))));
  return Array.from(out);
}

// ── Carnívora ─────────────────────────────────────────────────────
// Só alimentos de origem animal, zero carboidrato. Valores por 100 g do alimento pronto (ovo e caldo por unidade).
// As calorias são sempre 4 × proteína + 9 × gordura, então a soma fecha por construção.
const CARNIVORE_FOODS = {
  patinho:    { name: 'Patinho grelhado', prot: 35.9, fat: 7.3 },
  alcatra:    { name: 'Alcatra grelhada', prot: 31.9, fat: 11.6 },
  acem:       { name: 'Acém cozido', prot: 27.3, fat: 10.9 },
  moida:      { name: 'Carne moída refogada', prot: 26.7, fat: 10.9 },
  sardinha:   { name: 'Sardinha assada', prot: 32.2, fat: 3.0 },
  coxa:       { name: 'Coxa de frango assada com pele', prot: 28.5, fat: 10.4 },
  contrafile: { name: 'Contrafilé grelhado com gordura', prot: 32.0, fat: 15.5 },
  picanha:    { name: 'Picanha grelhada com gordura', prot: 26.4, fat: 19.5 },
  costela:    { name: 'Costela bovina assada', prot: 28.8, fat: 27.7 },
  salmao:     { name: 'Salmão grelhado', prot: 23.9, fat: 14.0 },
  sobrecoxa:  { name: 'Sobrecoxa de frango assada com pele', prot: 28.7, fat: 15.2 },
  manteiga:   { name: 'Manteiga', prot: 0.4, fat: 82 },
};
const CARNIVORE_EGG = { prot: 6.5, fat: 4.8 };            // por ovo cozido (50 g)
const CARNIVORE_BROTH = { prot: 9, fat: 1 };              // por caneca de 250 ml
const CARNIVORE_DAYS = [                                   // [corte mais magro, corte mais gordo]
  ['patinho', 'costela'], ['sardinha', 'contrafile'], ['alcatra', 'picanha'], ['coxa', 'salmao'],
  ['moida', 'costela'], ['patinho', 'sobrecoxa'], ['acem', 'picanha'],
];
const CARNIVORE_PHASES = {
  corte: { label: 'Corte / definição', desc: 'Fase temporária: cerca de 20% abaixo da manutenção e 2,2 g de proteína por kg.' },
  manutencao: { label: 'Manutenção', desc: 'Calorias de manutenção e 1,8 g de proteína por kg.' },
};
const CARNIVORE_MAX_WEEKS_ALONE = 4;                       // acima disso, só com acompanhamento e exames
const kcalPF = (p, f) => 4 * p + 9 * f;
function _carnFood(key, grams) {
  const f = CARNIVORE_FOODS[key], k = grams / 100;
  return { name: f.name, qty: grams + ' g', kcal: Math.round(kcalPF(f.prot, f.fat) * k), prot: _r1(f.prot * k), carb: 0, fat: _r1(f.fat * k) };
}
// Um dia da Carnívora que bate a meta de calorias e entrega pelo menos a proteína pedida.
function buildCarnivoreDay(i, cal, protein) {
  const base = CARNIVORE_DAYS[i % CARNIVORE_DAYS.length];
  const fatPerProt = k => kcalPF(CARNIVORE_FOODS[k].prot, CARNIVORE_FOODS[k].fat) / CARNIVORE_FOODS[k].prot;
  // meta com muita caloria para pouca proteína pede o corte mais gordo, senão a proteína dispara
  const needFat = (cal / Math.max(1, protein)) > 12 && fatPerProt(base[1]) < 10;
  const pair = [base[0], needFat ? 'costela' : base[1]];
  const A = CARNIVORE_FOODS[pair[0]], B = CARNIVORE_FOODS[pair[1]];
  const eggs = cal >= 2600 ? 4 : cal >= 1700 ? 3 : 2;
  const eggFood = { name: 'Ovos cozidos ou mexidos', qty: eggs + ' unidades', kcal: Math.round(kcalPF(CARNIVORE_EGG.prot, CARNIVORE_EGG.fat) * eggs), prot: _r1(CARNIVORE_EGG.prot * eggs), carb: 0, fat: _r1(CARNIVORE_EGG.fat * eggs) };
  const broth = { name: 'Caldo de ossos com sal', qty: '1 caneca (250 ml)', kcal: Math.round(kcalPF(CARNIVORE_BROTH.prot, CARNIVORE_BROTH.fat)), prot: CARNIVORE_BROTH.prot, carb: 0, fat: CARNIVORE_BROTH.fat };
  const Kr = Math.max(0, cal - eggFood.kcal - broth.kcal), Pr = Math.max(0, protein - eggFood.prot - broth.prot);
  const pA = A.prot / 100, kA = kcalPF(A.prot, A.fat) / 100, pB = B.prot / 100, kB = kcalPF(B.prot, B.fat) / 100;
  // duas incógnitas (gramas do corte magro e do gordo), duas equações (proteína e calorias)
  const det = pA * kB - pB * kA;
  let a = det ? (Pr * kB - pB * Kr) / det : 0, b = det ? (pA * Kr - Pr * kA) / det : 0;
  let butterFirst = 0;
  if (a < 0) {                                            // sobra caloria: proteína no corte mais gordo, o resto primeiro na manteiga
    a = 0; b = Pr / pB;
    const gap = Kr - b * kB, kBut = kcalPF(CARNIVORE_FOODS.manteiga.prot, CARNIVORE_FOODS.manteiga.fat) / 100;
    butterFirst = Math.max(0, Math.min(50, gap / kBut));
    b += Math.max(0, gap - butterFirst * kBut) / kB;
  }
  if (b < 0) { b = 0; a = Math.max(Pr / pA, Kr / kA); }   // falta caloria para a proteína: só o corte magro
  const r10 = g => Math.max(0, Math.round(g / 10) * 10);
  let gA = r10(a), gB = r10(b);
  const meals = [];
  const m1 = [eggFood];
  const fA = gA ? _carnFood(pair[0], gA) : null, fB = gB ? _carnFood(pair[1], gB) : null;
  const sofar = eggFood.kcal + broth.kcal + (fA ? fA.kcal : 0) + (fB ? fB.kcal : 0);
  const butterG = Math.max(0, Math.min(butterFirst ? 60 : 40, Math.round((cal - sofar) / (kcalPF(CARNIVORE_FOODS.manteiga.prot, CARNIVORE_FOODS.manteiga.fat) / 100) / 5) * 5));
  if (butterG >= 5) m1.push(_carnFood('manteiga', butterG));
  meals.push({ name: 'REFEIÇÃO 1', foods: m1 });
  if (fA) meals.push({ name: 'REFEIÇÃO 2', foods: [fA, { name: 'Sal', qty: 'a gosto', kcal: 0, prot: 0, carb: 0, fat: 0 }] });
  meals.push({ name: fA ? 'REFEIÇÃO 3' : 'REFEIÇÃO 2', foods: (fB ? [fB] : []).concat([broth]) });
  return normalizeNutDay({ day: 'DIA ' + (i + 1), meals });
}
function buildCarnivorePlan(cal, protein) {
  const out = [];
  for (let i = 0; i < 7; i++) out.push(buildCarnivoreDay(i, cal, protein));
  return out;
}
// Situação da fase: dias corridos, semanas planejadas e se já pede acompanhamento.
function carnivoreStatus(state, todayISO) {
  const s = state || {};
  const phase = CARNIVORE_PHASES[s.phase] ? s.phase : 'corte';
  const weeks = Math.max(1, Math.min(52, parseInt(s.weeks, 10) || CARNIVORE_MAX_WEEKS_ALONE));
  let day = 0;
  if (s.startISO && todayISO) {
    const n = iso => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86400000);
    day = Math.max(0, n(todayISO) - n(s.startISO)) + 1;
  }
  const plannedDays = weeks * 7;
  return {
    phase, weeks, day, plannedDays, started: !!s.startISO,
    done: !!s.startISO && day > plannedDays,
    needsFollowUp: weeks > CARNIVORE_MAX_WEEKS_ALONE || day > CARNIVORE_MAX_WEEKS_ALONE * 7,
  };
}
// Água sugerida na adaptação: 30 a 40 ml por kg, sem exagero.
function carnivoreWaterMl(wLbs) {
  const kg = lbsToKg(wLbs);
  return kg ? { min: Math.round(kg * 30 / 50) * 50, max: Math.round(kg * 40 / 50) * 50 } : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    KCAL_FLOOR_BY_SEX, PROT_FLOOR_BY_SEX, normSex, lbsToKg, kgToLbs, activityFactor, bmrOf, safeFloors, calcTargets, checkCalGoal, checkProteinGoal,
    bmiOf, bmiLabel, healthyWeightRangeLbs, weightMovingAvg, weightTrend, checkWeightGoal,
    FOOD_MACROS, foodMacroShare, foodWithMacros, sumMacros, normalizeNutDay, normalizeNutPlan, unknownPlanFoods,
    CARNIVORE_FOODS, CARNIVORE_PHASES, CARNIVORE_MAX_WEEKS_ALONE, buildCarnivoreDay, buildCarnivorePlan, carnivoreStatus, carnivoreWaterMl,
  };
}
