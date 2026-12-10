'use strict';
// Fase 2 — nutrição: metas com sexo real e pisos seguros, soma dos planos, Low Carb, Carnívora, peso.
const assert = require('node:assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { appTest } = require('./harness');
const N = require('../core/nutrition.js');

function loadPlans() {
  const ctx = { D: {}, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data', 'nutrition-plans.js'), 'utf8') + '\n;globalThis.__P = NUT_PLANS;', ctx);
  return ctx.__P;
}
const within = (a, b, tol) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * tol);

test('metas: usa o sexo real do perfil (mulher e homem iguais em tudo têm metas diferentes)', () => {
  const base = { wLbs: 165, heightIn: 65, age: 35, days: 3, goalLbs: 165 };
  const f = N.calcTargets(Object.assign({ sex: 'f' }, base)), m = N.calcTargets(Object.assign({ sex: 'm' }, base));
  assert.strictEqual(m.bmr - f.bmr, 166, 'diferença de Mifflin-St Jeor entre os sexos');
  assert.ok(f.maint < m.maint);
  assert.strictEqual(N.normSex('Feminino'), 'f');
  assert.strictEqual(N.normSex('m'), 'm');
  assert.strictEqual(N.normSex('prefiro não dizer'), null, 'texto livre com a letra f não vira feminino');
  assert.strictEqual(N.normSex('o'), null);
  const u = N.calcTargets(Object.assign({ sex: null }, base));
  assert.ok(u.bmr > f.bmr && u.bmr < m.bmr, 'sem sexo informado: ponto médio, e avisa');
  assert.ok(u.unknown.includes('sexo'));
});

test('metas: pisos seguros por sexo, peso e atividade; 800 kcal e 40 g são recusados com orientação', () => {
  const p = { wLbs: 150, heightIn: 64, age: 30, sex: 'f', days: 2, goalLbs: 130 };
  const fl = N.safeFloors(p);
  assert.ok(fl.cal >= 1200 && fl.protein >= 50);
  assert.ok(N.safeFloors(Object.assign({}, p, { sex: 'm' })).cal >= 1500);
  assert.ok(N.safeFloors(Object.assign({}, p, { days: 5 })).cal > fl.cal, 'quem treina mais tem piso maior');
  assert.ok(N.safeFloors(Object.assign({}, p, { wLbs: 300 })).cal > fl.cal, 'peso maior, piso maior');
  const c = N.checkCalGoal(800, p), pr = N.checkProteinGoal(40, p);
  assert.strictEqual(c.ok, false); assert.match(c.msg, /mínimo seguro/); assert.match(c.msg, /médico ou nutricionista/);
  assert.strictEqual(pr.ok, false); assert.match(pr.msg, /médico ou nutricionista/);
  assert.strictEqual(N.checkCalGoal(1800, p).ok, true);
  // mesmo que um valor perigoso chegue por backup ou sync, a meta exibida nunca fica abaixo do piso
  const t = N.calcTargets(Object.assign({}, p, { calGoal: 800, proteinGoal: 40 }));
  assert.strictEqual(t.cal, t.calFloor); assert.strictEqual(t.protein, t.protFloor);
  assert.ok(t.calClamped && t.protClamped);
  // déficit automático nunca passa de 25% da manutenção nem do piso
  const auto = N.calcTargets({ wLbs: 120, heightIn: 60, age: 60, sex: 'f', days: 0, goalLbs: 100 });
  assert.ok(auto.cal >= auto.calFloor && auto.cal >= Math.round(auto.maint * 0.75) - 1);
});

test('planos: todo alimento tem composição conhecida e as somas fecham (alimentos = refeição = dia)', () => {
  const P = loadPlans();
  assert.deepStrictEqual(N.unknownPlanFoods(P), [], 'alimento sem linha na tabela de composição');
  for (const k of Object.keys(P)) {
    const days = N.normalizeNutPlan(P[k]);
    assert.strictEqual(days.length, 7, k);
    days.forEach(d => {
      let dk = 0, dp = 0, dc = 0, df = 0;
      d.meals.forEach(m => {
        const s = N.sumMacros(m.foods);
        assert.ok(within(m.kcal, s.kcal, 0.05) && within(m.prot, s.prot, 0.05), `${k} ${d.day} ${m.name}: refeição ≠ soma dos alimentos`);
        m.foods.forEach(f => { dk += f.kcal; dp += f.prot; dc += f.carb; df += f.fat; });
      });
      assert.ok(within(d.kcal, dk, 0.05), `${k} ${d.day}: kcal do dia ${d.kcal} ≠ soma ${dk}`);
      assert.ok(within(d.prot, dp, 0.05) && within(d.carb, dc, 0.05) && within(d.fat, df, 0.05), `${k} ${d.day}: macros do dia ≠ soma`);
      assert.ok(within(4 * d.prot + 4 * d.carb + 9 * d.fat, d.kcal, 0.05), `${k} ${d.day}: 4P+4C+9G não fecha com as calorias`);
    });
  }
  // o arquivo de dados não carrega mais totais escritos à mão
  const src = fs.readFileSync(path.join(__dirname, '..', 'data', 'nutrition-plans.js'), 'utf8');
  assert.ok(!/day: '[^']+', kcal:/.test(src) && !/\{ name: '[^']+', kcal: \d+, foods:/.test(src));
});

test('Low Carb: menos de 100 g de carboidrato por dia e proteína alta, todos os dias', () => {
  const days = N.normalizeNutPlan(loadPlans().lowcarb);
  days.forEach(d => {
    assert.ok(d.carb < 100, `${d.day}: ${d.carb} g de carboidrato`);
    assert.ok(d.carb * 4 / d.kcal < 0.26, `${d.day}: carboidrato acima de 26% das calorias`);
    assert.ok(d.prot >= 120, `${d.day}: proteína ${d.prot} g`);
  });
});

test('Carnívora: zero carboidrato, só origem animal, calorias na meta e proteína no mínimo pedido', () => {
  const VEG = /arroz|batata|feij|aveia|fruta|banana|salada|br[óo]colis|legume|azeite|p[ãa]o|tapioca|quinoa|castanha|amendoim/i;
  for (const [cal, prot] of [[1500, 120], [2000, 185], [2300, 170], [2900, 150], [3400, 200]]) {
    const plan = N.buildCarnivorePlan(cal, prot);
    assert.strictEqual(plan.length, 7);
    plan.forEach(d => {
      assert.strictEqual(d.carb, 0, 'zero carboidrato');
      assert.ok(within(d.kcal, cal, 0.05), `${cal}/${prot} ${d.day}: ${d.kcal} kcal`);
      assert.ok(d.prot >= prot * 0.95, `${cal}/${prot} ${d.day}: proteína ${d.prot} g`);
      let k = 0;
      d.meals.forEach(m => m.foods.forEach(f => { k += f.kcal; assert.ok(!VEG.test(f.name), f.name); assert.strictEqual(f.carb, 0); }));
      assert.ok(within(d.kcal, k, 0.01), 'dia = soma dos alimentos');
    });
    const names = new Set(); plan.forEach(d => d.meals.forEach(m => m.foods.forEach(f => names.add(f.name))));
    assert.ok([...names].some(n => /caldo de ossos/i.test(n)) && [...names].some(n => /ovos/i.test(n)));
  }
  // fase muda as metas: corte fica abaixo da manutenção e com mais proteína por kg
  const p = { wLbs: 220, heightIn: 70, age: 40, sex: 'm', days: 4, goalLbs: 190, diet: 'carnivore' };
  const corte = N.calcTargets(Object.assign({ phase: 'corte' }, p)), man = N.calcTargets(Object.assign({ phase: 'manutencao' }, p));
  assert.ok(corte.cal < man.cal && corte.protein > man.protein);
  assert.strictEqual(man.cal, man.maint);
  assert.ok(corte.cal >= corte.calFloor);
  // prazo: acima de 4 semanas pede acompanhamento
  assert.strictEqual(N.carnivoreStatus({ phase: 'corte', weeks: 4, startISO: '2026-12-01' }, '2026-12-10').needsFollowUp, false);
  assert.strictEqual(N.carnivoreStatus({ phase: 'corte', weeks: 8, startISO: '2026-12-01' }, '2026-12-10').needsFollowUp, true);
  const late = N.carnivoreStatus({ phase: 'corte', weeks: 4, startISO: '2026-11-01' }, '2026-12-10');
  assert.ok(late.needsFollowUp && late.done && late.day === 40);
  const w = N.carnivoreWaterMl(220);
  assert.ok(w.min >= 2900 && w.min <= 3100 && w.max >= 3900 && w.max <= 4100, '30 a 40 ml por kg');
});

test('peso: média móvel de 7 dias, tendência por semana, rótulos de IMC sem termos estigmatizantes', () => {
  const log = []; for (let i = 0; i < 14; i++) log.push({ date: '2026-12-' + String(i + 1).padStart(2, '0'), lbs: 200 - i * 0.2 + (i % 2 ? 1.5 : -1.5) });
  const ma = N.weightMovingAvg(log, 7);
  assert.strictEqual(ma.length, 14);
  assert.strictEqual(ma[0].avg, log[0].lbs);
  assert.strictEqual(ma[13].n, 7);
  const jumps = ma.slice(7).map((r, i, a) => i ? Math.abs(r.avg - a[i - 1].avg) : 0);
  assert.ok(Math.max(...jumps) < 0.7, 'a média suaviza o sobe e desce diário de 3 lb');
  const tr = N.weightTrend(log);
  assert.ok(tr.perWeek < -1 && tr.perWeek > -2, 'cerca de 1,4 lb por semana');
  // pesagens espaçadas não entram na janela
  assert.strictEqual(N.weightMovingAvg([{ date: '2026-11-01', lbs: 210 }, { date: '2026-12-01', lbs: 200 }], 7)[1].avg, 200);
  for (const bmi of [16, 22, 27, 36]) assert.ok(!/obes|sobrepeso|gord|magr|normal/i.test(N.bmiLabel(bmi)), N.bmiLabel(bmi));
  assert.match(N.bmiLabel(22), /Dentro da faixa/);
});

test('peso: meta abaixo da faixa de referência é recusada; ritmo acima de ~1% por semana gera aviso com prazo mais seguro', () => {
  const low = N.checkWeightGoal({ currentLbs: 150, targetLbs: 100, heightIn: 68, days: 200 });
  assert.strictEqual(low.level, 'block'); assert.match(low.msg, /abaixo da faixa de referência/);
  const fast = N.checkWeightGoal({ currentLbs: 235, targetLbs: 185, heightIn: 70, days: 56 });
  assert.strictEqual(fast.level, 'warn'); assert.ok(fast.weeklyPct > 0.02); assert.ok(fast.saferDays > 140 && fast.saferDays < 160);
  const fine = N.checkWeightGoal({ currentLbs: 235, targetLbs: 185, heightIn: 70, days: 233 });
  assert.strictEqual(fine.level, 'ok');
});

const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ onboarded: true, name: 'Ana', weightLbs: 160, heightIn: 64, age: 34, gender: 'f', weightUnit: 'lbs', userProfile: { sex: 'f', days: 3, goals: ['emagrecer'], limitations: [] }, goal: { startLbs: 160, targetLbs: 140, byDate: '2027-07-31' }, lastSavedAt: Date.parse('2026-12-10T08:00:00') }, extra || {});

appTest('app: Home e Nutrição mostram a mesma meta, calculada com o sexo do perfil', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  const t = JSON.parse(app.ev('JSON.stringify(estTargets())'));
  const expected = N.calcTargets({ wLbs: 160, heightIn: 64, age: 34, sex: 'f', days: 3, goalLbs: 140 });
  assert.strictEqual(t.cal, expected.cal); assert.strictEqual(t.protein, expected.protein);
  app.ev(`goPage('home')`); await app.tick(20);
  const home = app.document.getElementById('h-nutrition').textContent;
  app.ev(`goPage('nutrition')`); await app.tick(20);
  const nut = app.document.getElementById('nut-target-note').textContent;
  assert.ok(home.includes(String(t.protein)), 'Home mostra a proteína da meta');
  assert.ok(nut.includes(t.cal + ' kcal') && nut.includes(t.protein + ' g'), 'Nutrição mostra a mesma meta');
  // o cabeçalho do cardápio é a soma real dos alimentos
  const sum = Array.from(app.document.querySelectorAll('#nut-meals-container .food-kcal')).reduce((s, e) => s + parseInt(e.textContent, 10), 0);
  assert.strictEqual(parseInt(app.document.getElementById('nut-kcal').textContent, 10), sum);
});

appTest('app: meta perigosa vinda de backup (800 kcal, 40 g) é exibida no mínimo seguro, com orientação', { now: '2026-12-10T09:00:00', storage: { [KEY]: st({ calGoal: 800, proteinGoal: 40 }) } }, async app => {
  const t = JSON.parse(app.ev('JSON.stringify(estTargets())'));
  assert.ok(t.cal >= 1200 && t.protein >= 50 && t.calClamped);
  app.ev(`goPage('nutrition')`); await app.tick(20);
  assert.match(app.document.getElementById('nut-target-note').textContent, /mínimo seguro/);
  assert.match(app.document.getElementById('nut-target-note').textContent, /médico ou nutricionista/);
});

appTest('app: ativar a Carnívora pede confirmação, monta o cardápio em gramas e mostra guia e aviso', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('nutrition'); switchDietType('carnivore')`);
  await app.tick(30);
  assert.match(app.document.body.textContent, /dieta restritiva/i);
  assert.strictEqual(app.ev('D.dietType'), 'balanced', 'só troca depois do sim');
  const btns = Array.from(app.document.querySelectorAll('.dlg-opts button'));
  btns[btns.length - 1].click();
  await app.tick(40);
  assert.strictEqual(app.ev('D.dietType'), 'carnivore');
  assert.strictEqual(app.ev('D.carnivore.startISO'), '2026-12-10');
  const t = JSON.parse(app.ev('JSON.stringify(estTargets())'));
  assert.strictEqual(parseInt(app.document.getElementById('nut-carb').textContent, 10), 0);
  assert.ok(within(parseInt(app.document.getElementById('nut-kcal').textContent, 10), t.cal, 0.05));
  const card = app.document.getElementById('carnivore-card').textContent;
  assert.match(card, /Guia de adaptação/); assert.match(card, /30 a 40 ml por kg/); assert.match(card, /tontura/); assert.match(card, /médico nem nutricionista/);
  // manutenção sobe as calorias
  app.ev(`setCarnivorePhase('manutencao')`); await app.tick(20);
  assert.ok(JSON.parse(app.ev('JSON.stringify(estTargets())')).cal > t.cal);
  // marcar uma refeição soma exatamente os alimentos dela
  app.document.querySelector('#nut-meals-container .meal-check').click(); await app.tick(20);
  const first = app.document.querySelector('#nut-meals-container .meal-block');
  const sum = Array.from(first.querySelectorAll('.food-kcal')).reduce((s, e) => s + parseInt(e.textContent, 10), 0);
  assert.strictEqual(app.ev('consumedToday().kcal'), sum);
  assert.deepStrictEqual(app.errors, []);
});
