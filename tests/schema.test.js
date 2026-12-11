'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../core/schema.js');

function legacyState() {
  // Estado como o app antigo gravava (v1): datas em toDateString, marcações sem data.
  return {
    name: 'Ana', weightLbs: 180, lastSavedAt: new Date(2026, 11, 8, 21, 0).getTime(),
    log: [{ x: 1 }],
    water: 48, streak: 4,
    weightLog: [{ date: 'Mon Dec 07 2026', lbs: 181, ts: 1 }, { date: 'Tue Dec 08 2026', lbs: 180, ts: 2 }],
    workoutHistory: [{ date: 'Tue Dec 08 2026', ts: 3, title: 'Costas', done: 5, total: 6 }],
    progLog: { 'supino reto': [{ date: 'Tue Dec 08 2026', ts: 3, load: 100, reps: [8, 8, 7] }] },
    readiness: { 'Tue Dec 08 2026': 'ok' },
    sleepLog: { 'Tue Dec 08 2026': { h: 7.5, q: 3 } },
    extraFoods: { 'Tue Dec 08 2026': [{ name: 'ovo', kcal: 70, prot: 6, ts: 9 }] },
    customStart: { '1700000000000_Tue Dec 08 2026': 1234 },
    cardioLoggedKeys: { 'cardio_cu_1_ex_3_Tue Dec 08 2026': true },
    mealChecked: { day0_meal0: true, day0_meal1: true, day2_meal0: false },
    exChecked: { cu_1_ex_0: true, wos_cu_1_ex_0_s0: true },
    seriesData: { wos_cu_1_ex_0_s0: { reps: '8', load: '100', ts: new Date(2026, 11, 8, 19, 0).getTime() } },
    julyGoal: { start: 190, target: 175, byDate: '2026-07-31' },
    trainingFocus: 'Comecei em Mon Dec 07 2026 e gostei',
    coachChats: { trainer: [{ role: 'user', content: 'Mon Dec 07 2026' }], nutritionist: [] },
    biohack: { date: 'Tue Dec 08 2026', manha: [1] },
    homeTodayHidden: 'Tue Dec 08 2026',
  };
}

test('migração v1→v2: todas as datas viram ISO, em valores e em chaves', () => {
  const r = S.migrateState(legacyState(), { today: '2026-12-10' });
  const d = r.state;
  assert.strictEqual(r.from, 1); assert.strictEqual(r.to, S.SCHEMA_VERSION); assert.strictEqual(d.schemaVersion, S.SCHEMA_VERSION);
  assert.deepStrictEqual(d.weightLog.map(w => w.date), ['2026-12-07', '2026-12-08']);
  assert.strictEqual(d.workoutHistory[0].date, '2026-12-08');
  assert.strictEqual(d.progLog['supino reto'][0].date, '2026-12-08');
  assert.deepStrictEqual(Object.keys(d.readiness), ['2026-12-08']);
  assert.deepStrictEqual(d.sleepLog['2026-12-08'], { h: 7.5, q: 3 });
  assert.strictEqual(d.extraFoods['2026-12-08'][0].name, 'ovo');
  assert.deepStrictEqual(Object.keys(d.customStart), ['1700000000000_2026-12-08']);
  assert.deepStrictEqual(Object.keys(d.cardioLoggedKeys), ['cardio_cu_1_ex_3_2026-12-08']);
  assert.strictEqual(d.biohack, undefined, 'o checklist de biohacking sai na v3');
  assert.strictEqual(d.homeTodayHidden, '2026-12-08');
  assert.ok(!JSON.stringify(Object.assign({}, d, { coachChats: null, trainingFocus: null })).match(/(Mon|Tue) Dec/), 'não sobrou data antiga');
});

test('migração v1→v2: texto livre e chat não são tocados', () => {
  const d = S.migrateState(legacyState(), { today: '2026-12-10' }).state;
  assert.strictEqual(d.trainingFocus, 'Comecei em Mon Dec 07 2026 e gostei');
  assert.strictEqual(d.coachChats.trainer[0].content, 'Mon Dec 07 2026');
});

test('migração v1→v2: refeições marcadas ganham data e código morto sai', () => {
  const d = S.migrateState(legacyState(), { today: '2026-12-10' }).state;
  assert.deepStrictEqual(d.mealChecked, { '2026-12-08': { day0_meal0: true, day0_meal1: true } });
  assert.strictEqual(d.log, undefined);
  assert.strictEqual(d.exDay, '2026-12-08');
  assert.strictEqual(d.day, '2026-12-08');
});

test('migração v1→v2: meta de julho vencida vira meta configurável com data padrão', () => {
  const d = S.migrateState(legacyState(), { today: '2026-12-10' }).state;
  assert.strictEqual(d.julyGoal, undefined);
  assert.deepStrictEqual(d.goal, { startLbs: 190, targetLbs: 175, byDate: '2027-07-31' });
});

test('migração é idempotente e não rebaixa estado de versão mais nova', () => {
  const once = S.migrateState(legacyState(), { today: '2026-12-10' }).state;
  const snap = JSON.stringify(once);
  const twice = S.migrateState(JSON.parse(snap), { today: '2026-12-10' });
  assert.strictEqual(JSON.stringify(twice.state), snap);
  assert.deepStrictEqual(twice.notes, []);
  const newer = S.migrateState({ schemaVersion: 99, weightLog: [{ date: '2030-01-01', lbs: 1 }] });
  assert.strictEqual(newer.newer, true);
  assert.strictEqual(newer.state.schemaVersion, 99);
});

test('migração aguenta lixo sem lançar', () => {
  for (const junk of [null, undefined, 'x', 42, [], { weightLog: 'oi', customPlan: 7, mealChecked: [] }]) {
    const r = S.migrateState(junk);
    assert.ok(Array.isArray(r.state.weightLog));
    assert.ok(Array.isArray(r.state.customPlan.sessions));
    assert.strictEqual(typeof r.state.mealChecked, 'object');
  }
});

test('virada de dia: marcações de treino de ontem não reaparecem e a água zera', () => {
  const d = S.migrateState(legacyState(), { today: '2026-12-10' }).state;
  const now = new Date(2026, 11, 10, 9, 0).getTime();
  const r = S.rollDay(d, '2026-12-10', now);
  assert.strictEqual(r.dayChanged, true);
  assert.strictEqual(r.exCleared, true);
  assert.deepStrictEqual(d.exChecked, {});
  assert.deepStrictEqual(d.seriesData, {});
  assert.strictEqual(d.water, 0);
  assert.strictEqual(d.day, '2026-12-10');
  assert.strictEqual(d.exDay, '2026-12-10');
  // histórico continua intacto
  assert.strictEqual(d.progLog['supino reto'][0].load, 100);
  // chamar de novo no mesmo dia não muda nada
  d.exChecked.cu_1_ex_0 = true; d.water = 16;
  const r2 = S.rollDay(d, '2026-12-10', now + 1000);
  assert.strictEqual(r2.dayChanged, false);
  assert.strictEqual(d.exChecked.cu_1_ex_0, true);
  assert.strictEqual(d.water, 16);
});

test('virada de dia: treino que atravessa a meia-noite mantém as marcações', () => {
  const d = S.defaultState();
  d.day = '2026-12-09'; d.exDay = '2026-12-09';
  d.exChecked = { wos_a_s0: true };
  d.seriesData = { wos_a_s0: { reps: '8', load: '50', ts: new Date(2026, 11, 9, 23, 50).getTime() } };
  const r = S.rollDay(d, '2026-12-10', new Date(2026, 11, 10, 0, 10).getTime());
  assert.strictEqual(r.dayChanged, true);
  assert.strictEqual(r.exCleared, false);
  assert.strictEqual(d.exChecked.wos_a_s0, true);
  // de manhã, já sem atividade recente, limpa
  const r2 = S.rollDay(d, '2026-12-10', new Date(2026, 11, 10, 8, 0).getTime());
  assert.strictEqual(r2.exCleared, true);
  assert.deepStrictEqual(d.exChecked, {});
});

test('virada de dia: mapas por data são podados (nada cresce sem limite)', () => {
  const d = S.defaultState();
  d.day = '2026-12-09';
  d.mealChecked = { '2026-11-01': { a: true }, '2026-12-05': { a: true } };
  d.readiness = { '2026-01-01': 'ok', '2026-12-01': 'low' };
  d.customStart = { '1_2026-10-01': 1, '1_2026-12-09': 2 };
  S.rollDay(d, '2026-12-10', Date.now());
  assert.deepStrictEqual(Object.keys(d.mealChecked), ['2026-12-05']);
  assert.deepStrictEqual(Object.keys(d.readiness), ['2026-12-01']);
  assert.deepStrictEqual(Object.keys(d.customStart), ['1_2026-12-09']);
});

test('estado inicial não traz dado pessoal de ninguém', () => {
  const d = S.defaultState();
  assert.strictEqual(d.trainingFocus, '');
  assert.strictEqual(d.name, '');
  assert.ok(!JSON.stringify(d).match(/ewerton|corcunda|trap[eé]zio/i));
});

test('migração v2→atual: jejum vai para o modo estudo, protocolo extremo volta a 16 h, biohacking sai', () => {
  const r = S.migrateState({ schemaVersion: 2, useFasting: true, fastH: 36, fastHistory: [{ date: '2026-12-01', ts: 1, elapsed: 960, goal: 16 }], biohack: { date: '2026-12-09', manha: { 0: true } } }, { today: '2026-12-10' });
  const d = r.state;
  assert.strictEqual(r.from, 2); assert.strictEqual(d.schemaVersion, S.SCHEMA_VERSION);
  assert.strictEqual(d.useFasting, false);
  assert.strictEqual(d.fastTab, true, 'a aba continua visível para estudo');
  assert.strictEqual(d.fastH, 16);
  assert.strictEqual(d.biohack, undefined);
  assert.strictEqual(d.fastHistory.length, 1, 'histórico preservado');
  // quem tinha desligado o jejum continua sem a aba
  const off = S.migrateState({ schemaVersion: 2, useFasting: false }, { today: '2026-12-10' }).state;
  assert.strictEqual(off.fastTab, false); assert.strictEqual(off.useFasting, false);
  // estado novo nasce em modo estudo
  assert.strictEqual(S.defaultState().useFasting, false);
});
