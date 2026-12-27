'use strict';
// Histórico sem corte em 60, troca lb/kg convertendo cada carga uma vez só, e progressão pela carga de cada série.
const test = require('node:test');
const assert = require('node:assert');
const P = require('../core/progression.js');
const E = require('../core/evolution.js');
const { mergeStates } = require('../core/merge.js');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const WED = '2026-12-09T18:00:00';      // quarta-feira: FORÇA B no plano padrão
const NOW = new Date(WED).getTime();
const st = extra => Object.assign({ onboarded: true, name: 'Rui Silva', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const past = n => Array.from({ length: n }, (_, i) => ({ date: '2026-10-01', ts: NOW - (i + 1) * 86400000, day: 'Mon', title: 'Treino ' + (n - i), done: 6, total: 6, complete: true }));
const clone = x => JSON.parse(JSON.stringify(x));

// ───────── histórico ─────────
appTest('histórico: o 61º treino não apaga o mais antigo e o Modo Academia fecha', { now: WED, storage: { [KEY]: st({ workoutHistory: past(60) }) } }, async app => {
  app.ev(`setDayState('sleep','min')`); await app.tick(30);
  app.ev('openGym()'); await app.tick(20);
  for (let i = 0; i < 3; i++) { app.ev('gymSetDone(); gymSetDone(); gymGo(1)'); await app.tick(10); }
  await app.ev('gymFinish()'); await app.tick(30);
  const h = app.stored(KEY).workoutHistory;
  assert.strictEqual(h.length, 61);
  assert.strictEqual(h[60].title, 'Treino 1', 'o mais antigo continua lá');
  assert.strictEqual(app.ev('gymOpen()'), false, 'a tela fecha depois de salvar');
});

appTest('histórico: sessão do plano personalizado também não corta em 60', { now: WED, storage: { [KEY]: st({ workoutHistory: past(60), customPlan: { sessions: [{ id: 7, name: 'Meu treino', exercises: [{ name: 'Supino Reto', sets: 1, reps: '8-12' }] }] }, exDay: '2026-12-09', exChecked: { cu_7_ex_0: true } }) } }, async app => {
  assert.strictEqual(await app.ev('logCustomSession(7)'), true, 'devolve que salvou');
  assert.strictEqual(app.stored(KEY).workoutHistory.length, 61);
});

appTest('Modo Academia: "Continuar treinando" não salva nem fecha a tela', { now: WED, storage: { [KEY]: st({ workoutHistory: past(60) }) } }, async app => {
  app.ev('openGym()'); await app.tick(20);
  const p = app.ev('gymFinish()'); await app.tick(30);
  [...app.document.querySelectorAll('.dlg-ov button')].find(b => /Continuar treinando/.test(b.textContent)).click();
  await p; await app.tick(30);
  assert.strictEqual(app.ev('gymOpen()'), true); assert.strictEqual(app.ev('D.workoutHistory.length'), 60);
});

test('histórico: juntar aparelhos não corta em 200', () => {
  const m = mergeStates({ lastSavedAt: 2, workoutHistory: past(300) }, { lastSavedAt: 1, workoutHistory: past(10) });
  assert.strictEqual(m.workoutHistory.length, 300);
});

// ───────── lb / kg ─────────
const shared = () => {
  const s = [{ reps: '10', load: '100', ts: 5 }, { reps: '10', load: '100', ts: 6 }];
  return { loadUnit: 'lb', lastSavedAt: 10,
    seriesData: { wos_Mon_ex_0_s0: s[0], wos_Mon_ex_0_s1: s[1] },
    loadHistory: { load_wo_Mon_ex_0: [{ date: '2026-12-09', ts: 7, series: s }] },
    loadByName: { supino: { series: s, date: '2026-12-09', ts: 7, prev: { series: [{ reps: '10', load: '90' }], date: '2026-12-07', ts: 1 } } },
    progLog: { supino: [{ date: '2026-12-09', ts: 7, load: 100, loads: [80, 100], reps: [10, 10] }] } };
};
test('lb/kg: carga guardada em mais de um lugar é convertida uma vez só, inclusive a sessão anterior', () => {
  const s = shared(); P.convertLoads(s, 'kg');
  assert.strictEqual(s.seriesData.wos_Mon_ex_0_s0.load, '45.5');
  assert.strictEqual(s.loadHistory.load_wo_Mon_ex_0[0].series[1].load, '45.5');
  assert.strictEqual(s.loadByName.supino.series[0].load, '45.5');
  assert.strictEqual(s.loadByName.supino.prev.series[0].load, '41');
  assert.strictEqual(s.progLog.supino[0].load, 45.5); assert.deepStrictEqual(s.progLog.supino[0].loads, [36.5, 45.5]);
});

appTest('lb/kg: trocar a unidade logo depois de concluir o exercício não estraga a carga', { now: WED, storage: { [KEY]: st() } }, async app => {
  app.ev('openGym()'); await app.tick(20);
  const sk = [0, 1, 2].map(i => 'wos_Wed_ex_0_s' + i);
  app.ev(`${JSON.stringify(sk)}.forEach((k,i)=>woSeriesDone(k,'Wed_ex_0',i,3,true,{reps:'12',load:'100'}))`); await app.tick(20);
  assert.strictEqual(app.ev(`D.seriesData['${sk[0]}'].load`), '100');
  app.ev(`convertLoads(D,'kg')`);
  assert.strictEqual(app.ev(`D.seriesData['${sk[0]}'].load`), '45.5');
  assert.strictEqual(app.ev(`D.loadHistory.load_wo_Wed_ex_0[0].series[0].load`), '45.5');
});

test('lb/kg: juntar com a nuvem ainda em lb não traz números em lb para o aparelho em kg', () => {
  const cloud = shared(), local = clone(cloud); P.convertLoads(local, 'kg'); local.lastSavedAt = 20;
  cloud.progLog.remada = [{ date: '2026-12-08', ts: 3, load: 100, reps: [8] }];
  cloud.prByName = { supino: { load: 100, ts: 1 } }; local.prByName = { supino: { load: 50, ts: 2 } };
  const before = clone(cloud);
  for (const m of [mergeStates(local, cloud), mergeStates(cloud, local)]) {
    assert.strictEqual(m.loadUnit, 'kg');
    assert.strictEqual(m.progLog.supino[0].load, 45.5); assert.strictEqual(m.progLog.remada[0].load, 45.5);
    assert.strictEqual(m.seriesData.wos_Mon_ex_0_s0 ? m.seriesData.wos_Mon_ex_0_s0.load : '45.5', '45.5');
    assert.strictEqual(m.loadByName.supino.series[0].load, '45.5');
    assert.strictEqual(m.prByName.supino.load, 50, 'o recorde maior é o de 50 kg, não o de 100 lb');
  }
  assert.deepStrictEqual(cloud, before, 'a junção não altera os objetos de entrada');
});

// ───────── progressão ─────────
const ses = (date, load, reps, extra) => Object.assign({ date, ts: new Date(date + 'T12:00:00').getTime(), load, reps, lo: 8, hi: 12, sets: reps.length }, extra || {});
const rx = (hist, o) => P.rxDecide(Object.assign({ rg: { lo: 8, hi: 12 }, baseSets: 3, hist, today: '2026-12-10', unit: 'lb', ctx: {} }, o || {}));

test('progressão: uma série pesada entre séries leves não faz a carga subir', () => {
  const r = rx([ses('2026-12-08', 100, [12, 12, 12], { loads: [20, 100, 20] })]);
  assert.strictEqual(r.action, 'hold'); assert.strictEqual(r.load, 100); assert.strictEqual(r.repsTarget, 12);
  assert.match(r.why, /só 1 de 3 séries foi com 100 lb/);
  const over = rx([ses('2026-12-08', 100, [15, 15, 15], { loads: [20, 100, 20] })]);
  assert.strictEqual(over.load, 100, 'nem pela força estimada');
  const hard = rx([ses('2026-12-08', 100, [12, 12, 12], { loads: [20, 100, 20] })], { effort: { r: 'hard', rir: 0, ts: new Date('2026-12-08T12:00:00').getTime() } });
  assert.strictEqual(hard.repsTarget, 8, 'se foi no limite, recomeça no mínimo da faixa');
});

test('progressão: conta só as séries com a carga de trabalho', () => {
  const up = rx([ses('2026-12-08', 100, [15, 12, 12, 12], { loads: [60, 100, 100, 100] })]);
  assert.strictEqual(up.action, 'load'); assert.strictEqual(up.load, 105, 'as 3 séries pesadas fecharam a faixa');
  const back = rx([ses('2026-12-08', 100, [12, 12, 12, 6], { loads: [100, 100, 100, 80] })]);
  assert.strictEqual(back.load, 105, 'a série leve no fim não segura a carga');
  const same = rx([ses('2026-12-08', 100, [12, 12, 12])]);
  assert.strictEqual(same.load, 105, 'carga igual em todas continua subindo');
});

test('progressão: fazer mais séries com a carga de trabalho conta como avanço', () => {
  const h = [ses('2026-12-04', 100, [12, 12, 12], { loads: [20, 100, 20] }), ses('2026-12-06', 100, [12, 12, 12], { loads: [20, 100, 100] }), ses('2026-12-08', 100, [12, 12, 12])];
  assert.strictEqual(P.progStallSessions(h), 0);
});

test('1RM estimado usa a carga e as reps da mesma série', () => {
  const s = E.e1rmSeries([{ date: '2026-12-08', load: 100, reps: [12, 5], loads: [20, 100] }]);
  assert.strictEqual(s[0].e1rm, E.epley1RM(100, 5));
});

appTest('progressão: o registro guarda a carga de cada série só quando elas diferem', { now: WED, storage: { [KEY]: st() } }, async app => {
  const rec = loads => { app.ev(`recordProgression('Supino Reto', ${JSON.stringify(loads.map(l => ({ reps: '12', load: l })))}, '8-12', 3)`); return clone(app.ev(`JSON.parse(JSON.stringify(D.progLog['supino reto'][0]))`)); };
  const mixed = rec(['20', '100', '20']);
  assert.strictEqual(mixed.load, 100); assert.deepStrictEqual(mixed.loads, [20, 100, 20]);
  assert.strictEqual(rec(['100', '100', '100']).loads, undefined);
  const blank = rec(['100', '', '']);
  assert.strictEqual(blank.load, 100); assert.strictEqual(blank.loads, undefined, 'carga em branco vale a mesma da série anotada');
  assert.match(app.ev(`(recordProgression('Supino Reto', [{reps:'12',load:'20'},{reps:'10',load:'100'}], '8-12', 2), progHistoryText('Supino Reto'))`), /12×20, 10×100 lb/);
});

appTest('progressão: registro antigo ganha a carga por série a partir do histórico de séries', { now: WED, storage: { [KEY]: st({
  customPlan: { sessions: [{ id: 7, name: 'Meu treino', exercises: [{ name: 'Supino Reto', sets: 3, reps: '8-12' }] }] },
  loadHistory: { load_wo_cu_7_ex_0: [{ date: '2026-12-07', ts: NOW - 2 * 86400000, series: [{ reps: '12', load: '20' }, { reps: '12', load: '100' }, { reps: '12', load: '20' }] }] },
  progLog: { 'supino reto': [ses('2026-12-07', 100, [12, 12, 12])] } }) } }, async app => {
  const r = clone(app.ev(`JSON.parse(JSON.stringify(prescribe('Supino Reto',{name:'Supino Reto',sets:3,reps:'8-12'})))`));
  assert.strictEqual(r.load, 100); assert.strictEqual(r.action, 'hold');
});
