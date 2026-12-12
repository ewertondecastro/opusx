'use strict';
// Fase 2 — 6-DAY CUT: data dinâmica, sem jejum, dia de recuperação, plano anterior devolvido sozinho, sono na meta do app.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 220, heightIn: 70, age: 40, gender: 'm', bodyFat: 28, weightUnit: 'lbs', userProfile: { sex: 'm', days: 4, limitations: [] }, lastSavedAt: Date.parse('2026-12-10T08:00:00') }, extra || {});
const myPlan = { active: true, sessions: [{ id: 11, name: 'Meu treino A', focus: 'Peito', exercises: [{ name: 'Supino', sets: 3, reps: '10', rest: '60s' }] }], schedule: { Mon: 11, Tue: 'rest', Wed: 11, Thu: 'rest', Fri: 11, Sat: 'rest', Sun: 'rest' } };

appTest('cut: começa na data escolhida (padrão hoje), sem jejum, com 1 dia de recuperação entre os 5 de força', { now: '2026-12-10T09:00:00', storage: { [KEY]: st({ customPlan: myPlan }) } }, async app => {
  app.ev(`goPage('cut')`); await app.tick(20);
  const body = app.document.getElementById('cut-body');
  assert.ok(!body.querySelector('input[name="cut-fast"]'), 'sem escolha de janela de jejum');
  assert.ok(!/16:8|18:6|27\/09|02\/10/.test(body.textContent));
  assert.strictEqual(app.document.getElementById('cut-start-date').value, '2026-12-10');
  app.document.getElementById('cut-w0').value = '220';
  app.ev(`cutStart()`); await app.tick(30);
  const c = JSON.parse(app.ev('JSON.stringify(D.cut)'));
  assert.deepStrictEqual(c.dates, ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']);
  assert.strictEqual(c.fastH, undefined);
  assert.deepStrictEqual(c.sessions.map(s => !!s.rest), [false, false, false, true, false, false], 'dia 4 é recuperação');
  assert.ok(c.sessions[3].exercises.every(e => !e.muscle), 'sem musculação no dia de recuperação');
  const all = c.sessions.map(s => s.exercises.map(e => e.name).join('|')).join('|');
  assert.ok(!/Remada Alta/i.test(all), 'remada alta fora do padrão');
  // a sessão de cada dia cai no dia da semana da sua data (10/12/2026 é quinta)
  const sch = JSON.parse(app.ev('JSON.stringify(D.customPlan.schedule)'));
  assert.strictEqual(sch.Thu, c.sessionIds[0]); assert.strictEqual(sch.Sun, c.sessionIds[3]); assert.strictEqual(sch.Wed, 'rest');
  const txt = app.document.getElementById('cut-body').textContent;
  assert.ok(!/quebra do jejum|em jejum|eating window|janela/i.test(txt), 'nenhuma instrução de jejum na tela do dia');
  assert.match(txt, /3 refeições/);
  assert.strictEqual(app.ev('D.useFasting'), false, 'o cut não liga o jejum');
  assert.strictEqual(app.ev('D.fastStart || null'), null);
  assert.deepStrictEqual(app.errors, []);
});

appTest('cut: dia de recuperação não tira ponto de treino; sono usa a meta do app (7 h, não 7,5)', { now: '2026-12-13T09:00:00',
  storage: { [KEY]: st({ customPlan: myPlan }) } }, async app => {
  app.setNow('2026-12-10T09:00:00');
  app.ev(`goPage('cut')`); await app.tick(20);
  app.document.getElementById('cut-w0').value = '220';
  app.ev(`cutStart()`); await app.tick(30);
  app.setNow('2026-12-13T09:00:00');
  app.ev(`checkDayRollover(); var l=cutLogOf('2026-12-13'); l.sleepH=7; l.kcal=D.cut.plan.kcal; l.prot=D.cut.plan.prot; l.steps=D.cut.plan.steps; l.waterOz=D.cut.plan.waterOz;`);
  const s = JSON.parse(app.ev(`JSON.stringify(cutScore('2026-12-13'))`));
  assert.strictEqual(s.score, 100, '7 h de sono e dia de recuperação valem tudo');
  assert.ok(s.parts.some(p => p.l === 'Recuperação' && p.s === 100));
  assert.strictEqual(app.ev('sleepGoalH()'), 7);
  app.ev('D.sleepGoal=6'); assert.strictEqual(app.ev('sleepGoalH()'), 7, 'meta de sono nunca abaixo de 7 h');
  app.ev('D.sleepGoal=8'); assert.strictEqual(app.ev('sleepGoalH()'), 8);
});

const endedCut = () => ({ startISO: '2026-12-01', dates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'], startedAt: 1, windowStart: '08:00', trainTime: '17:00',
  plan: { kcal: 1900, prot: 180, carb: 150, fat: 60, steps: 9000, waterOz: 120, tdee: 2700, sleepMin: 7, sleepMax: 9 }, sessions: [], sessionIds: [901], log: {}, stopped: false, planInstalled: true, splitVer: 4,
  prevPlan: myPlan });

appTest('cut: ao terminar, o plano de treino anterior volta sozinho no boot, sem abrir a tela do cut', { now: '2026-12-10T09:00:00',
  storage: { [KEY]: st({ cut: endedCut(), customPlan: { active: true, sessions: [{ id: 901, name: 'DIA 1 · Empurrar', preset: 'cut', exercises: [] }], schedule: { Mon: 901 } } }) } }, async app => {
  await app.tick(30);
  assert.strictEqual(app.ev('D.customPlan.sessions[0].name'), 'Meu treino A');
  assert.strictEqual(app.ev('D.cut.planInstalled'), false);
  assert.strictEqual(app.ev('location.hash.indexOf("cut")'), -1);
  const saved = app.stored(KEY);
  assert.strictEqual(saved.customPlan.sessions[0].name, 'Meu treino A', 'e já fica salvo');
  // as metas voltam a ser as do app, não as do cut
  assert.ok(!JSON.parse(app.ev('JSON.stringify(estTargets())')).cut);
});

appTest('cut: sem cut ativo a Home não mostra chamada com data fixa', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('home')`); await app.tick(20);
  assert.strictEqual(app.document.getElementById('h-cut').textContent.trim(), '');
  assert.ok(!/2026-09-27|CUT_START_ISO/.test(fs.readFileSync(path.join(__dirname, '..', 'ui', 'cut.js'), 'utf8')));
});
