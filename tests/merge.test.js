'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { mergeStates, addTomb } = require('../core/merge.js');

const T = (d, h = 12) => new Date(2026, 11, d, h).getTime();

test('históricos se unem: o registro feito no outro aparelho não some', () => {
  const phone = { lastSavedAt: T(9, 20), weightLog: [{ date: '2026-12-08', lbs: 181, ts: T(8) }, { date: '2026-12-09', lbs: 180, ts: T(9) }], fastHistory: [{ ts: T(9, 6), elapsed: 960 }] };
  const mac   = { lastSavedAt: T(10, 8), weightLog: [{ date: '2026-12-08', lbs: 181, ts: T(8) }], fastHistory: [{ ts: T(7, 6), elapsed: 900 }], cardioLog: [{ date: '2026-12-10', mins: 30, ts: T(10, 7) }] };
  const m = mergeStates(phone, mac);
  assert.deepStrictEqual(m.weightLog.map(w => w.date), ['2026-12-08', '2026-12-09']);
  assert.deepStrictEqual(m.fastHistory.map(f => f.ts), [T(9, 6), T(7, 6)], 'jejuns: mais novo primeiro');
  assert.strictEqual(m.cardioLog.length, 1);
  // o merge antigo (Object.assign raso) teria apagado o peso do dia 9 e o jejum do dia 9
  const antigo = Object.assign({}, phone, mac);
  assert.strictEqual(antigo.weightLog.length, 1, 'reproduz a perda do merge antigo');
});

test('um registro por dia: fica o mais novo daquele dia', () => {
  const a = { lastSavedAt: 1, weightLog: [{ date: '2026-12-09', lbs: 180, ts: T(9, 7) }] };
  const b = { lastSavedAt: 2, weightLog: [{ date: '2026-12-09', lbs: 179.4, ts: T(9, 21) }] };
  assert.deepStrictEqual(mergeStates(a, b).weightLog, [{ date: '2026-12-09', lbs: 179.4, ts: T(9, 21) }]);
  assert.deepStrictEqual(mergeStates(b, a).weightLog, [{ date: '2026-12-09', lbs: 179.4, ts: T(9, 21) }]);
});

test('merge é simétrico e idempotente para registros', () => {
  const a = { lastSavedAt: T(9), workoutHistory: [{ ts: T(9), title: 'A' }, { ts: T(7), title: 'C' }], progLog: { supino: [{ date: '2026-12-07', ts: T(7), load: 100, reps: [8] }] } };
  const b = { lastSavedAt: T(10), workoutHistory: [{ ts: T(8), title: 'B' }], progLog: { supino: [{ date: '2026-12-08', ts: T(8), load: 105, reps: [6] }], remada: [{ date: '2026-12-08', ts: T(8), load: 80, reps: [10] }] } };
  const ab = mergeStates(a, b), ba = mergeStates(b, a);
  assert.deepStrictEqual(ab.workoutHistory, ba.workoutHistory);
  assert.deepStrictEqual(ab.progLog, ba.progLog);
  assert.deepStrictEqual(ab.workoutHistory.map(w => w.title), ['A', 'B', 'C']);
  assert.deepStrictEqual(ab.progLog.supino.map(e => e.load), [100, 105]);
  const again = mergeStates(ab, b);
  assert.deepStrictEqual(again.workoutHistory, ab.workoutHistory);
  assert.deepStrictEqual(again.progLog, ab.progLog);
});

test('configurações: vale quem salvou por último; segredo nunca vem da nuvem', () => {
  const local = { lastSavedAt: T(10), apiKey: 'sk-local', weightUnit: 'kg', name: 'Ana' };
  const remote = { lastSavedAt: T(9), apiKey: 'sk-vazou', weightUnit: 'lbs', name: 'Ana Velha', dietType: 'keto' };
  const m = mergeStates(local, remote);
  assert.strictEqual(m.weightUnit, 'kg');
  assert.strictEqual(m.name, 'Ana');
  assert.strictEqual(m.dietType, 'keto', 'campo que só existe de um lado é preservado');
  assert.strictEqual(m.apiKey, 'sk-local');
  const m2 = mergeStates({ lastSavedAt: 1 }, { lastSavedAt: 2, apiKey: 'sk-vazou' });
  assert.strictEqual(m2.apiKey, undefined);
});

test('exclusão viaja: registro apagado não volta do outro aparelho', () => {
  const phone = { lastSavedAt: T(10), fastHistory: [{ ts: T(8), elapsed: 900 }], extraFoods: { '2026-12-10': [{ ts: 111, name: 'pão' }] } };
  addTomb(phone, 'fastHistory', T(9), T(10));       // apagou no celular o jejum do dia 9
  addTomb(phone, 'extraFoods', 222, T(10));
  const mac = { lastSavedAt: T(9, 23), fastHistory: [{ ts: T(9), elapsed: 800 }, { ts: T(8), elapsed: 900 }], extraFoods: { '2026-12-10': [{ ts: 222, name: 'bolo' }] } };
  const m = mergeStates(phone, mac, { now: T(10, 13) });
  assert.deepStrictEqual(m.fastHistory.map(f => f.ts), [T(8)]);
  assert.deepStrictEqual(m.extraFoods['2026-12-10'].map(f => f.name), ['pão']);
  // e a lápide segue adiante para um terceiro aparelho
  assert.ok(m.tomb['fastHistory:' + T(9)]);
});

test('lápide velha é descartada; registro recriado depois da exclusão sobrevive', () => {
  const a = { lastSavedAt: T(10), tomb: { 'weightLog:2026-12-09': T(9, 10), 'fastHistory:1': 1 }, weightLog: [{ date: '2026-12-09', lbs: 178, ts: T(9, 12) }] };
  const m = mergeStates(a, { lastSavedAt: 1 }, { now: T(10) });
  assert.strictEqual(m.weightLog.length, 1, 'peso regravado depois da exclusão fica');
  assert.strictEqual(m.tomb['fastHistory:1'], undefined);
});

test('treino de hoje: marcações dos dois aparelhos se somam no mesmo dia', () => {
  const a = { lastSavedAt: T(10, 9), exDay: '2026-12-10', exChecked: { s0: true }, seriesData: { s0: { reps: '8', load: '100', ts: 5 } } };
  const b = { lastSavedAt: T(10, 10), exDay: '2026-12-10', exChecked: { s1: true }, seriesData: { s1: { reps: '7', load: '100', ts: 9 }, s0: { reps: '9', load: '100', ts: 7 } } };
  const m = mergeStates(a, b);
  assert.deepStrictEqual(m.exChecked, { s0: true, s1: true });
  assert.strictEqual(m.seriesData.s0.reps, '9');
});

test('treino de ontem da nuvem não reaparece marcado hoje', () => {
  const local = { lastSavedAt: T(10, 8), day: '2026-12-10', exDay: '2026-12-10', exChecked: {}, seriesData: {}, water: 16 };
  const remote = { lastSavedAt: T(9, 22), day: '2026-12-09', exDay: '2026-12-09', exChecked: { s0: true, ex0: true }, seriesData: { s0: { reps: '8', ts: 1 } }, water: 96 };
  const m = mergeStates(local, remote);
  assert.deepStrictEqual(m.exChecked, {});
  assert.strictEqual(m.water, 16);
  assert.strictEqual(m.day, '2026-12-10');
  // e mesmo quando a nuvem é "mais nova" em savedAt mas de um dia anterior
  const m2 = mergeStates(Object.assign({}, local, { lastSavedAt: 1 }), remote);
  assert.deepStrictEqual(m2.exChecked, {});
  assert.strictEqual(m2.water, 16);
});

test('mapas por data se unem; no mesmo dia o lado mais novo vence por campo', () => {
  const a = { lastSavedAt: 1, sleepLog: { '2026-12-08': { h: 7 }, '2026-12-09': { h: 6 } }, readiness: { '2026-12-08': 'ok' } };
  const b = { lastSavedAt: 2, sleepLog: { '2026-12-09': { q: 2 }, '2026-12-10': { h: 8 } }, readiness: { '2026-12-10': 'high' } };
  const m = mergeStates(a, b);
  assert.deepStrictEqual(m.sleepLog, { '2026-12-08': { h: 7 }, '2026-12-09': { h: 6, q: 2 }, '2026-12-10': { h: 8 } });
  assert.deepStrictEqual(Object.keys(m.readiness).sort(), ['2026-12-08', '2026-12-10']);
});

test('recorde pessoal: fica a maior carga', () => {
  const m = mergeStates({ lastSavedAt: 2, prByName: { supino: { load: 100, ts: 9 } } }, { lastSavedAt: 1, prByName: { supino: { load: 110, ts: 3 } } });
  assert.strictEqual(m.prByName.supino.load, 110);
});

test('jejum encerrado em um aparelho não volta a contar no outro', () => {
  const start = T(9, 20);
  const phone = { lastSavedAt: T(10, 12), fastStart: null, fastHistory: [{ ts: start, endTs: T(10, 12), elapsed: 960 }] };
  const mac = { lastSavedAt: T(10, 13), fastStart: start, fastHistory: [] };   // abriu depois, ainda com o timer velho
  assert.strictEqual(mergeStates(mac, phone).fastStart, null);
});

test('merge aguenta entradas vazias ou malformadas', () => {
  assert.doesNotThrow(() => mergeStates(null, undefined));
  const m = mergeStates({ weightLog: 'lixo', progLog: null }, { weightLog: [{ date: '2026-12-01', lbs: 1, ts: 1 }], lastSavedAt: 5 });
  assert.strictEqual(m.weightLog.length, 1);
});
