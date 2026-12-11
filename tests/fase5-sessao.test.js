'use strict';
// Fase 5 — SCHEMA ÚNICO DE SESSÃO: plano padrão, plano próprio e treino rápido no mesmo formato versionado.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const SES = require('../core/session.js');
const SCH = require('../core/schema.js');
const { appTest } = require('./harness');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KEY = 'apex_v2_u1';
const NOW = '2026-12-10T10:00:00';
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const pick = (app, re) => { const b = [...app.document.querySelectorAll('.dlg-ov button')].find(x => re.test(x.textContent)); assert.ok(b, 'opção ' + re + ' existe'); b.click(); };
// formato que toda sessão tem de ter
function assertSession(s, where) {
  assert.strictEqual(s.v, SES.SESSION_SCHEMA, where + ': versão do schema');
  assert.ok(SES.SESSION_TYPES.includes(s.type), where + ': tipo ' + s.type);
  assert.ok(typeof s.name === 'string' && s.name.length > 0 && s.name.length <= 80, where + ': nome');
  assert.strictEqual(typeof s.focus, 'string', where + ': foco');
  assert.ok(Array.isArray(s.exercises), where + ': exercícios');
  if (s.type === 'rest') assert.strictEqual(s.exercises.length, 0, where + ': descanso não tem exercício');
  s.exercises.forEach((e, i) => {
    const w = where + ' ex ' + i;
    assert.ok(typeof e.name === 'string' && e.name.trim(), w + ': nome');
    assert.ok(Number.isInteger(e.sets) && e.sets >= 1 && e.sets <= 8, w + ': séries ' + e.sets);
    ['reps', 'rest', 'load', 'notes'].forEach(k => assert.strictEqual(typeof e[k], 'string', w + ': ' + k));
    assert.ok(e.reps.length > 0 && e.rest.length > 0, w + ': reps e descanso preenchidos');
  });
}

// ───────── contas puras ─────────
test('schema de sessão: qualquer formato antigo vira a mesma sessão versionada, sem lançar', () => {
  assert.strictEqual(SES.SESSION_SCHEMA, 1);
  const s = SES.normSession({ title: 'Peito', exercises: [{ name: '  Supino  ', sets: '4', reps: 10 }, { name: '' }, null, 'x', { name: 'Prancha', sets: 99, reps: '30s', rest: '' }], extra: 'fica' });
  assertSession(s, 'antigo');
  assert.strictEqual(s.name, 'Peito'); assert.strictEqual(s.type, 'lift'); assert.strictEqual(s.id, null); assert.strictEqual(s.extra, 'fica', 'campos próprios são preservados');
  assert.deepStrictEqual(s.exercises.map(e => [e.name, e.sets, e.reps, e.rest, e.load]), [['Supino', 4, '10', '60s', ''], ['Prancha', 8, '30s', '60s', '']]);
  assert.strictEqual(SES.normSession({ exercises: [{ name: 'Bike', reps: '20 min' }] }).type, 'cardio', 'só minutos = stamina');
  assert.strictEqual(SES.normSession({ type: 'rest', exercises: [{ name: 'x' }] }).exercises.length, 0);
  assert.strictEqual(SES.normSession({ type: 'xx', exercises: [] }).type, 'lift');
  [null, undefined, 'a', 3, [], [1]].forEach(v => assert.strictEqual(SES.normSession(v), null));
  assert.strictEqual(SES.normExercise({ name: 'A'.repeat(500) }).name.length, 120);
  // normalizar duas vezes dá o mesmo resultado
  assert.deepStrictEqual(SES.normSession(s), s);
});

test('schema de sessão: chaves de marcação iguais às antigas (nenhum treino marcado se perde)', () => {
  assert.strictEqual(SES.sessionExKey({ src: 'plan', day: 'Mon' }, 2), 'Mon_ex_2');
  assert.strictEqual(SES.sessionExKey({ src: 'custom', id: 1700 }, 0), 'cu_1700_ex_0');
  assert.strictEqual(SES.sessionExKey({ src: 'quick', id: 9 }, 1), 'cu_9_ex_1');
  assert.strictEqual(SES.sessionKind({ src: 'plan' }), 'wo'); assert.strictEqual(SES.sessionKind({ src: 'quick' }), 'cu');
});

test('versão mínima: 3 primeiros exercícios, 2 séries, mesmas chaves; bloco de minutos e descanso ficam como estão', () => {
  const base = SES.normSession({ id: 7, name: 'A', exercises: [{ name: 'a', sets: 4 }, { name: 'b', sets: 1 }, { name: 'c', sets: 3, reps: '10 min' }, { name: 'd', sets: 3 }] });
  const m = SES.minimalSession(base);
  assert.strictEqual(m.minimal, true); assert.strictEqual(m.fullCount, 4); assert.strictEqual(m.id, 7);
  assert.deepStrictEqual(m.exercises.map(e => [e.name, e.sets]), [['a', 2], ['b', 1], ['c', 3]]);
  assert.strictEqual(base.exercises[0].sets, 4, 'a sessão original não é alterada');
  const rest = SES.normSession({ type: 'rest' });
  assert.strictEqual(SES.minimalSession(rest), rest);
});

test('estado: sessões do plano próprio e do treino rápido são normalizadas; treino rápido vazio some', () => {
  const d = { customPlan: { sessions: [{ name: 'A', exercises: [{ name: 'x', sets: '3' }] }, null, 'lixo', { v: 1, id: 2, name: 'B', focus: '', type: 'lift', exercises: [] }] }, quickWorkout: { name: 'Q', exercises: [] } };
  const n = SES.normalizeStateSessions(d);
  assert.strictEqual(n, 2, 'conta o que estava fora do formato (1 sessão própria e o treino rápido); a que já tinha versão não conta');
  assert.strictEqual(d.customPlan.sessions.length, 2); d.customPlan.sessions.forEach((s, i) => assertSession(s, 'custom ' + i));
  assert.strictEqual(d.quickWorkout, null);
  assert.strictEqual(SES.normalizeStateSessions({}), 0); assert.strictEqual(SES.normalizeStateSessions(null), 0);
});

test('migração v3→v4: sessões no formato único, unidade de carga, meta de sono, sem streak e lembretes desligados', () => {
  const d = { schemaVersion: 3, streak: 9, cardioGoal: 45, sleepGoal: 5, fastH: 20,
    customPlan: { active: true, sessions: [{ id: 5, name: 'Meu A', exercises: [{ name: 'Supino', sets: '3', reps: '8-12' }] }], schedule: { Mon: 5 } },
    quickWorkout: { id: 9, name: 'Rápido', exercises: [{ name: 'Rosca', sets: 2, reps: 12 }] },
    cardioLog: [{ date: '2026-11-01', mins: 20 }], reminders: { agua: { time: '15:00' }, treino: { time: '18:00', on: true } } };
  const r = SCH.migrateState(d);
  assert.strictEqual(r.from, 3); assert.strictEqual(r.to, 4); assert.strictEqual(SCH.SCHEMA_VERSION, 4);
  const s = r.state;
  assertSession(s.customPlan.sessions[0], 'custom'); assertSession(s.quickWorkout, 'rápido');
  assert.strictEqual(s.customPlan.sessions[0].id, 5, 'o id continua: o cronograma e as séries marcadas dependem dele');
  assert.deepStrictEqual(s.customPlan.schedule, { Mon: 5 });
  assert.strictEqual(s.loadUnit, 'lb'); assert.strictEqual(s.sleepGoal, 7); assert.strictEqual(s.fastH, 16);
  assert.strictEqual(s.streak, undefined); assert.strictEqual(s.cardioGoal, undefined);
  assert.strictEqual(s.cardioLog[0].kind, 'z2');
  assert.strictEqual(s.reminders.agua.on, false); assert.strictEqual(s.reminders.treino.on, true, 'o que a pessoa ligou continua ligado');
  assert.ok(r.notes.some(n => /formato único/.test(n)));
  // rodar de novo não muda nada
  const again = SCH.migrateState(JSON.parse(JSON.stringify(s)));
  assert.strictEqual(again.from, 4); assert.deepStrictEqual(again.state.customPlan, s.customPlan); assert.deepStrictEqual(again.notes, []);
  // estado novo já nasce na versão atual, com a unidade e os hábitos padrão e sem dado de ninguém
  const fresh = SCH.defaultState();
  assert.strictEqual(fresh.schemaVersion, 4); assert.strictEqual(fresh.sleepGoal, 7); assert.deepStrictEqual(fresh.habits, ['water', 'sleep']);
  assert.ok(!('streak' in fresh)); assert.strictEqual(fresh.quickWorkout || null, null);
});

// ───────── plano padrão ─────────
test('plano padrão: mesmo schema, membros inferiores de baixo impacto, zero carga e zero dado pessoal', () => {
  const { WORKOUT_PLAN, DAY_ORDER } = (() => { global.normSession = SES.normSession; try { return require('../data/workout-plan.js'); } finally { delete global.normSession; } })();
  ['pt', 'en'].forEach(lg => {
    const plan = WORKOUT_PLAN[lg];
    assert.deepStrictEqual(Object.keys(plan), DAY_ORDER);
    DAY_ORDER.forEach(d => { assertSession(plan[d], lg + ' ' + d); assert.strictEqual(plan[d].src, 'plan'); assert.strictEqual(plan[d].day, d); });
  });
  const pt = WORKOUT_PLAN.pt;
  const types = DAY_ORDER.map(d => pt[d].type);
  assert.strictEqual(types.filter(t => t === 'lift').length, 3); assert.strictEqual(types.filter(t => t === 'cardio').length, 2); assert.strictEqual(types.filter(t => t === 'rest').length, 2);
  // força nunca em dias seguidos: a stamina fica entre eles
  DAY_ORDER.forEach((d, i) => { if (pt[d].type === 'lift' && i < 6) assert.notStrictEqual(pt[DAY_ORDER[i + 1]].type, 'lift'); });
  const lifts = DAY_ORDER.filter(d => pt[d].type === 'lift').flatMap(d => pt[d].exercises);
  const names = lifts.map(e => e.name).join(' | ');
  [/Leg Press/, /Mesa Flexora/, /Hip Thrust|Elevação Pélvica/, /Panturrilha/].forEach(re => assert.match(names, re));
  assert.doesNotMatch(names, /Agachamento|Afundo|Passada|Búlgaro|Salto|Burpee|Corrida|Levantamento Terra|Stiff/i, 'nada de impacto ou carga axial pesada no padrão');
  // nenhuma carga em número: a carga sai do motor de progressão
  DAY_ORDER.flatMap(d => pt[d].exercises).forEach(e => assert.doesNotMatch(e.load, /\d\s?(?:lb|lbs|kg|libras|quilos)\b/i, e.name + ' tem carga fixa: ' + e.load));
  lifts.filter(e => !/s$/.test(e.reps)).forEach(e => assert.match(e.load, /Comece leve/));
  DAY_ORDER.filter(d => pt[d].type === 'cardio').forEach(d => assert.match(pt[d].exercises[0].reps, /20-40 min/));
  const src = read('data/workout-plan.js');
  assert.doesNotMatch(src, /Ewerton|Decastro|235|\b\d+\s?(?:lb|lbs|kg)\b/i);
});

test('planos prontos e alternativas: nenhuma carga fixa em lb ou kg, nem nome de pessoa', () => {
  const files = ['ui/plan-builder.js', 'ui/muscle-builder.js', 'data/exercise-alternatives.js', 'core/progression.js', 'ui/cardio.js'];
  files.forEach(f => {
    const t = read(f);
    const loads = t.match(/load:\s*'[^']*\d+\s?(?:lb|lbs|kg)\b[^']*'/gi) || [];
    assert.deepStrictEqual(loads, [], f);
    assert.doesNotMatch(t, /Ewerton|Decastro/i, f);
  });
  assert.doesNotMatch(read('index.html'), /BOM DIA, EWERTON|id="bp-knee" checked/);
});

// ───────── no app: todo ponto de gravação sai no mesmo formato ─────────
appTest('gravação: treino montado, treino do coach, rotina de postura e sessão própria saem no schema único', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const quick = () => app.stored(KEY).quickWorkout;
  app.ev(`generateWorkout('core')`); await app.tick(30);
  assertSession(quick(), 'montado'); assert.strictEqual(quick().quick, true);
  assert.ok(app.ev('todaySession().src') === 'quick');
  assert.strictEqual(app.ev('installCoachWorkout({title:"Do coach", exercises:[{name:"Supino", sets:"3", reps:"10"},{name:""}]})') !== false, true); await app.tick(20);
  assertSession(quick(), 'coach'); assert.strictEqual(quick().ai, true); assert.strictEqual(quick().exercises[0].sets, 3);
  app.ev('startPostureRoutine()'); await app.tick(30);
  assertSession(quick(), 'postura'); assert.strictEqual(quick().posture, true);
  // sessão própria criada pela tela
  app.ev(`D.customPlan = {active:true, sessions:[]}; _editingSessionIdx = -1; _csExercises = [{name:'Remada', sets:'4', reps:'8-10', rest:'90s'}, {name:'  ', sets:3}];
          document.getElementById('cs-name').value='Costas'; document.getElementById('cs-focus').value='Puxar'; saveCustomSession()`); await app.tick(30);
  const cs = app.stored(KEY).customPlan.sessions;
  assert.strictEqual(cs.length, 1); assertSession(cs[0], 'própria'); assert.strictEqual(cs[0].exercises.length, 1); assert.strictEqual(cs[0].exercises[0].sets, 4); assert.ok(cs[0].id);
  // editar preserva o id e continua no formato
  app.ev(`_editingSessionIdx = 0; _csExercises = [{name:'Remada', sets:3, reps:'10'}, {name:'Pulldown', sets:3, reps:'10'}];
          document.getElementById('cs-name').value='Costas B'; saveCustomSession()`); await app.tick(30);
  const ed = app.stored(KEY).customPlan.sessions[0];
  assertSession(ed, 'editada'); assert.strictEqual(ed.id, cs[0].id); assert.strictEqual(ed.name, 'Costas B'); assert.strictEqual(ed.exercises.length, 2);
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('gravação: Queima 60, plano semanal por objetivo e o Cut instalam sessões no schema único', { now: NOW, storage: { [KEY]: st() } }, async app => {
  await app.ev('loadBurnPlan()'); await app.tick(40);
  let ss = app.stored(KEY).customPlan.sessions;
  assert.strictEqual(ss.length, 3); ss.forEach((s, i) => { assertSession(s, 'queima ' + i); assert.strictEqual(s.preset, 'burn60'); });
  assert.strictEqual(ss[2].type, 'lift'); assert.doesNotMatch(ss[0].focus, /joelho/);
  app.ev(`installWeeklyPlan([{name:'IA 1', focus:'x', exercises:[{name:'Leg Press', sets:3, reps:'12'}]}, {name:'IA 2', exercises:[{name:'Zona 2', sets:1, reps:'30 min'}]}], null, 'Plano')`); await app.tick(40);
  ss = app.stored(KEY).customPlan.sessions.filter(s => s.preset === 'aiplan');
  assert.strictEqual(ss.length, 2); ss.forEach((s, i) => assertSession(s, 'objetivo ' + i));
  assert.strictEqual(ss[1].type, 'cardio');
  const cut = JSON.parse(app.ev('JSON.stringify(guardSessions(cutBuildSessions()))'));
  assert.ok(cut.length >= 4); cut.forEach((s, i) => assertSession(s, 'cut ' + i));
});

appTest('rede de segurança: qualquer sessão fora do formato é normalizada antes de ir para o disco', { now: NOW, storage: { [KEY]: st() } }, async app => {
  app.ev(`D.quickWorkout = {title:'Cru', exercises:[{name:'Rosca', sets:'5', reps:12}]}; D.customPlan = {active:false, sessions:[{name:'Sem versão', exercises:[{name:'x'}]}, null]}; save()`);
  const s = app.stored(KEY);
  assertSession(s.quickWorkout, 'rápido'); assert.strictEqual(s.quickWorkout.name, 'Cru'); assert.strictEqual(s.quickWorkout.exercises[0].sets, 5);
  assert.strictEqual(s.customPlan.sessions.length, 1); assertSession(s.customPlan.sessions[0], 'próprio');
  assert.strictEqual(app.ev('_sessionsNeedNorm(D)'), false);
});

appTest('estado antigo (v3) com plano próprio: abre migrado, o treino de hoje aparece e as séries já marcadas continuam', { now: NOW, storage: { [KEY]: st({
  schemaVersion: 3, streak: 4,
  customPlan: { active: true, sessions: [{ id: 77, name: 'Meu treino', focus: 'Tudo', exercises: [{ name: 'Supino Reto com Halteres', sets: '3', reps: '8-12', rest: '90s' }, { name: 'Remada na Máquina (Sentado)', sets: 3, reps: '10-12' }] }], schedule: { Thu: 77 } },
  exDay: '2026-12-10', exChecked: { cu_77_ex_0: true, wos_cu_77_ex_0_s0: true, wos_cu_77_ex_0_s1: true, wos_cu_77_ex_0_s2: true },
}) } }, async app => {
  assert.strictEqual(app.ev('D.schemaVersion'), 4);
  const s = JSON.parse(app.ev('JSON.stringify(todaySession())'));
  assertSession(s, 'hoje'); assert.strictEqual(s.src, 'custom'); assert.strictEqual(s.name, 'Meu treino'); assert.strictEqual(s.id, 77);
  const pr = JSON.parse(app.ev('JSON.stringify(sessionProgress(todaySession()))'));
  assert.strictEqual(pr.total, 2); assert.strictEqual(pr.done, 1, 'o exercício marcado antes da migração continua marcado');
  assert.match(app.document.querySelector('#hb-action').textContent, /Meu treino/);
  assert.match(app.document.querySelector('#hb-action .act-main').textContent, /Continuar/);
  // os três caminhos (padrão, próprio, rápido) entregam o mesmo formato para as telas
  app.ev('D.customPlan.active = false; 1');
  assertSession(JSON.parse(app.ev('JSON.stringify(todaySession())')), 'padrão');
  app.ev(`D.quickWorkout = normSession({id:1, name:'Q', exercises:[{name:'Rosca', sets:2, reps:'12'}]}); 1`);
  const q = JSON.parse(app.ev('JSON.stringify(todaySession())'));
  assertSession(q, 'rápido'); assert.strictEqual(q.src, 'quick');
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});
