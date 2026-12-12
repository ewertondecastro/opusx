'use strict';
// Fase 2 — PRESCRIÇÃO DE TREINO (motor de dupla progressão) e FILTROS DE LIMITAÇÃO.
// Parte 1: rxDecide é puro, roda no Node. Parte 2: limites do perfil. Parte 3: o app inteiro (prescribe lê o estado).
const test = require('node:test');
const assert = require('node:assert');
const P = require('../core/progression.js');
const L = require('../core/limits.js');
const { appTest } = require('./harness');

const RG = { lo: 8, hi: 12 };
const day = n => { const d = new Date(2026, 11, 10, 12); d.setDate(d.getDate() - n); return d; };
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// uma sessão registrada há `ago` dias
const ses = (ago, load, reps, extra) => Object.assign({ date: iso(day(ago)), ts: day(ago).getTime(), load, reps, lo: 8, hi: 12, sets: reps.length }, extra || {});
const rx = (hist, o) => P.rxDecide(Object.assign({ rg: RG, baseSets: 3, hist, today: '2026-12-10', unit: 'lb', ctx: {} }, o || {}));

// ───────── dupla progressão: o que já funcionava continua igual ─────────
test('progressão: primeira vez calibra; topo da faixa sobe a carga; dentro da faixa sobe 1 rep', () => {
  const first = rx([]);
  assert.strictEqual(first.action, 'calibrate'); assert.strictEqual(first.load, null); assert.strictEqual(first.sets, 3);
  const up = rx([ses(2, 100, [12, 12, 12])]);
  assert.strictEqual(up.action, 'load'); assert.strictEqual(up.load, 105); assert.strictEqual(up.repsTarget, 8);
  const light = rx([ses(2, 30, [12, 12, 12])]);
  assert.strictEqual(light.load, 32.5, 'abaixo de 50 lb o passo é 2,5');
  const reps = rx([ses(2, 100, [10, 9, 9])]);
  assert.strictEqual(reps.action, 'reps'); assert.strictEqual(reps.load, 100); assert.strictEqual(reps.repsTarget, 10);
  const below = rx([ses(2, 100, [7, 7, 7])]);
  assert.strictEqual(below.action, 'hold'); assert.strictEqual(below.load, 100);
});

test('progressão: 3 sessões iguais sem subir pedem troca de exercício, nunca mais carga', () => {
  const r = rx([ses(8, 100, [9, 9, 9]), ses(5, 100, [9, 9, 9]), ses(2, 100, [9, 9, 9])]);
  assert.strictEqual(r.action, 'swap'); assert.ok(r.stall >= 3);
});

// ───────── retorno depois de pausa: 14, 28 e 56 dias ─────────
test('pausa: até 14 dias segue normal; acima de 14, 28 e 56 dias volta com 10%, 20% e 30% a menos', () => {
  assert.deepStrictEqual(P.RETURN_GAP, [14, 28, 56]);
  const top = ago => rx([ses(ago, 100, [12, 12, 12])]);
  assert.strictEqual(top(14).action, 'load', '14 dias exatos ainda não é pausa');
  const a = top(15);
  assert.strictEqual(a.action, 'return'); assert.strictEqual(a.load, 90); assert.strictEqual(a.sets, 3); assert.strictEqual(a.gap, 15); assert.strictEqual(a.locked, true);
  const b = top(29);
  assert.strictEqual(b.action, 'return'); assert.strictEqual(b.load, 80); assert.strictEqual(b.sets, 2, 'acima de 28 dias volta com 1 série a menos');
  const c = top(57);
  assert.strictEqual(c.action, 'return'); assert.strictEqual(c.load, 70); assert.strictEqual(c.sets, 2);
  assert.match(c.why, /57 dias sem este exercício/);
  // a volta nunca sobe a carga, mesmo que a última sessão tenha fechado o topo da faixa
  [a, b, c].forEach(r => assert.ok(r.load < 100));
  // em kg arredonda no passo de 0,5
  const kg = rx([ses(30, 62.5, [12, 12, 12])], { unit: 'kg' });
  assert.strictEqual(kg.load, 50); assert.match(kg.why, /kg/);
});

test('pausa: voltando de doença ou de dor também reduz 10% e trava aumento', () => {
  const sick = rx([ses(3, 100, [12, 12, 12])], { ctx: { health: 'sick' } });
  assert.strictEqual(sick.action, 'return'); assert.strictEqual(sick.load, 90); assert.match(sick.why, /doença/);
  const pain = rx([ses(3, 100, [12, 12, 12])], { ctx: { health: 'pain' } });
  assert.strictEqual(pain.action, 'return'); assert.strictEqual(pain.load, 90); assert.match(pain.why, /dor/);
});

// ───────── RIR ─────────
test('RIR: fechar a faixa sem nenhuma rep sobrando segura a carga; com 1 ou mais sobrando, sobe', () => {
  const h = [ses(1, 100, [12, 12, 12])];
  const ts = h[0].ts;
  const rir0 = rx(h, { effort: { rir: 0, ts } });
  assert.strictEqual(rir0.action, 'hold'); assert.strictEqual(rir0.load, 100); assert.match(rir0.why, /no limite/);
  const rir2 = rx(h, { effort: { rir: 2, ts } });
  assert.strictEqual(rir2.action, 'load'); assert.strictEqual(rir2.load, 105);
  const hard = rx(h, { effort: { r: 'hard', ts } });
  assert.strictEqual(hard.action, 'hold');
  // RIR 0 e abaixo da faixa: alivia 10%
  const low = [ses(1, 100, [7, 7, 6])];
  const red = rx(low, { effort: { rir: 0, ts: low[0].ts } });
  assert.strictEqual(red.action, 'reduce'); assert.strictEqual(red.load, 90);
  // reps muito abaixo da faixa (2 ou mais): recalibra pela força estimada, também para baixo
  const far = rx([ses(1, 100, [6, 6, 5])]);
  assert.strictEqual(far.action, 'reduce'); assert.ok(far.load < 100);
  // avaliação antiga (mais de 36 h longe da última sessão) não conta
  const stale = rx(h, { effort: { rir: 0, ts: ts - 5 * 86400000 } });
  assert.strictEqual(stale.action, 'load');
});

// ───────── botão de dor ─────────
test('dor: marcar dor no exercício alivia 10%, nunca sobe e manda parar se a dor voltar', () => {
  const h = [ses(1, 100, [12, 12, 12])];
  const r = rx(h, { effort: { pain: true, ts: h[0].ts } });
  assert.strictEqual(r.action, 'reduce'); assert.strictEqual(r.pain, true); assert.strictEqual(r.load, 90);
  assert.match(r.why, /dor/i); assert.match(r.why, /pare/i);
  // peso do corpo: sem carga para reduzir, reduz a amplitude
  const bw = [ses(1, null, [15, 15, 15])];
  const rb = rx(bw, { effort: { pain: true, ts: bw[0].ts } });
  assert.strictEqual(rb.action, 'reduce'); assert.strictEqual(rb.load, null); assert.match(rb.why, /amplitude/);
  // dor + semana leve: continua sem subir
  const rd = rx(h, { effort: { pain: true, ts: h[0].ts }, ctx: { deload: true } });
  assert.ok(rd.load < 100);
});

// ───────── sessão parcial ─────────
test('sessão parcial: encerrar antes do fim não cobra nada e não sobe carga na vez seguinte', () => {
  // a última foi parcial; a anterior completa tinha fechado o topo
  const h = [ses(4, 100, [12, 12, 12]), ses(2, 100, [12], { partial: true, reason: 'time', sets: 1 })];
  const r = rx(h);
  assert.strictEqual(r.action, 'hold'); assert.strictEqual(r.load, 100); assert.strictEqual(r.locked, true);
  assert.match(r.why, /encerrada antes do fim/); assert.match(r.why, /Sem problema/);
  assert.doesNotMatch(r.why, /falh|faltou|preguiç|desculpa/i);
  // parcial não serve de base: as reps de referência são as da sessão completa
  const h2 = [ses(4, 100, [10, 10, 9]), ses(2, 100, [5], { partial: true, sets: 1 })];
  const r2 = rx(h2);
  assert.strictEqual(r2.action, 'reps'); assert.strictEqual(r2.repsTarget, 10);
});

// ───────── sono e prontidão ─────────
test('recuperação baixa (prontidão Fraco ou 2 noites abaixo da meta): 1 série a menos e carga travada', () => {
  const h = [ses(2, 100, [12, 12, 12])];
  const r = rx(h, { ctx: { lowRecovery: true, recoveryWhy: 'Sono abaixo de 7 h nas 2 últimas noites' } });
  assert.strictEqual(r.action, 'hold'); assert.strictEqual(r.load, 100); assert.strictEqual(r.sets, 2); assert.strictEqual(r.locked, true);
  assert.match(r.why, /Sono abaixo de 7 h/); assert.match(r.why, /1 série a menos/);
  // sem aumento também quando a progressão seria por série extra (peso do corpo)
  const bw = rx([ses(2, null, [12, 12, 12])], { ctx: { lowRecovery: true, recoveryWhy: 'Você marcou FRACO hoje' } });
  assert.notStrictEqual(bw.action, 'volume'); assert.ok(bw.sets <= 3);
  // nunca zera: com 1 série continua 1
  const one = rx(h, { baseSets: 1, ctx: { lowRecovery: true } });
  assert.strictEqual(one.sets, 1);
});

// ───────── teto de 20 séries ─────────
test('teto semanal: 20 séries por grupo; perto do teto corta séries, e nunca adiciona série extra', () => {
  assert.strictEqual(P.VOLUME_CAP_SETS, 20); assert.deepStrictEqual(P.VOLUME_BAND, [10, 20]);
  const h = [ses(2, 100, [10, 10, 10])];
  const free = rx(h, { baseSets: 4, ctx: { weeklySets: 10, volumeCap: 20, muscleLabel: 'peito' } });
  assert.strictEqual(free.sets, 4); assert.ok(!free.capHit);
  const near = rx(h, { baseSets: 4, ctx: { weeklySets: 17, volumeCap: 20, muscleLabel: 'peito' } });
  assert.strictEqual(near.sets, 3); assert.strictEqual(near.capHit, true); assert.match(near.why, /Teto semanal de 20 séries de peito/);
  const over = rx(h, { baseSets: 4, ctx: { weeklySets: 22, volumeCap: 20, muscleLabel: 'peito' } });
  assert.strictEqual(over.sets, 2, 'acima do teto ficam 2 séries de manutenção');
  // progressão por volume (peso do corpo no topo da faixa) é barrada pelo teto
  const bw = [ses(2, null, [12, 12, 12])];
  assert.strictEqual(rx(bw).action, 'volume');
  const capped = rx(bw, { ctx: { weeklySets: 19, volumeCap: 20 } });
  assert.notStrictEqual(capped.action, 'volume'); assert.ok(capped.sets <= 3);
});

// ───────── deload ─────────
test('semana leve (deload): 15% a menos de carga, 1 série a menos, reps no piso da faixa, sem falha', () => {
  const r = rx([ses(2, 100, [10, 10, 10])], { ctx: { deload: true } });
  assert.strictEqual(r.action, 'deload'); assert.strictEqual(r.load, 85); assert.strictEqual(r.sets, 2); assert.strictEqual(r.repsTarget, 8);
  assert.match(r.why, /Semana leve/); assert.match(r.why, /sem ir à falha/);
  // quem voltaria de pausa não recebe o desconto duas vezes
  const back = rx([ses(40, 100, [12, 12, 12])], { ctx: { deload: true } });
  assert.strictEqual(back.action, 'return'); assert.strictEqual(back.load, 80);
});

// ───────── versão mínima ─────────
test('versão mínima do dia: no máximo 2 séries e nenhum aumento', () => {
  const r = rx([ses(2, 100, [12, 12, 12])], { ctx: { minimal: true } });
  assert.strictEqual(r.minimal, true); assert.strictEqual(r.sets, 2); assert.strictEqual(r.load, 100); assert.notStrictEqual(r.action, 'load');
  assert.strictEqual(rx([], { ctx: { minimal: true } }).sets, 2);
});

// ───────── kg / lb ─────────
test('kg e lb: passo e arredondamento por unidade; converter muda os registros e a unidade do estado', () => {
  assert.strictEqual(P.progStep(100, 'lb'), 5); assert.strictEqual(P.progStep(40, 'lb'), 2.5);
  assert.strictEqual(P.progStep(40, 'kg'), 2.5); assert.strictEqual(P.progStep(15, 'kg'), 1);
  assert.strictEqual(P.progRound(101.2, 'lb'), 100); assert.strictEqual(P.progRound(45.3, 'kg'), 45.5);
  assert.strictEqual(P.convertLoadNumber(100, 'kg'), 45.5); assert.strictEqual(P.convertLoadNumber(45.5, 'lb'), 100);
  const up = rx([ses(2, 40, [12, 12, 12])], { unit: 'kg' });
  assert.strictEqual(up.load, 42.5); assert.match(up.why, /42\.5 kg/);
  const st = {
    loadUnit: 'lb',
    progLog: { supino: [{ date: '2026-12-08', ts: 1, load: 100, reps: [8, 8] }, { date: '2026-12-09', ts: 2, load: null, reps: [10] }] },
    prByName: { supino: { load: 110, prev: { load: 100 } } },
    seriesData: { wos_Mon_ex_0_s0: { reps: '8', load: '100' }, wos_Mon_ex_0_s1: { reps: '8', load: '' } },
    loadHistory: { Mon_ex_0: [{ ts: 1, series: [{ reps: '8', load: '50' }] }] },
  };
  const n = P.convertLoads(st, 'kg');
  assert.strictEqual(st.loadUnit, 'kg'); assert.ok(n >= 5);
  assert.strictEqual(st.progLog.supino[0].load, 45.5); assert.strictEqual(st.progLog.supino[1].load, null, 'peso do corpo continua sem carga');
  assert.strictEqual(st.prByName.supino.load, 50); assert.strictEqual(st.prByName.supino.prev.load, 45.5);
  assert.strictEqual(st.seriesData.wos_Mon_ex_0_s0.load, '45.5'); assert.strictEqual(st.seriesData.wos_Mon_ex_0_s1.load, '', 'campo vazio continua vazio');
  assert.strictEqual(st.seriesData.wos_Mon_ex_0_s0.reps, '8', 'reps não mudam');
  assert.strictEqual(st.loadHistory.Mon_ex_0[0].series[0].load, '22.5');
  P.convertLoads(st, 'lb');
  assert.strictEqual(st.loadUnit, 'lb'); assert.strictEqual(st.progLog.supino[0].load, 100, 'ida e volta chega no mesmo número');
});

// ═════════════════ FILTROS DE LIMITAÇÃO ═════════════════
const prof = (lims, extra) => Object.assign({ userProfile: { limitations: lims } }, extra || {});

test('limitação · joelho: impacto e passada ficam de fora; leg press, flexora, ponte e panturrilha passam', () => {
  const st = prof(['knee']);
  ['Agachamento com Salto', 'Burpee', 'Pular Corda', 'Corrida na Esteira', 'Sprint', 'Polichinelo', 'Mountain Climber', 'Afundo com Halteres', 'Passada', 'Agachamento Búlgaro', 'Jump Squat']
    .forEach(n => assert.ok(L.exerciseBlock(n, st), n + ' deveria ser bloqueado'));
  ['Leg Press (amplitude confortável)', 'Mesa Flexora', 'Elevação Pélvica (Hip Thrust)', 'Panturrilha em Pé na Máquina', 'Supino Reto com Halteres', 'Bike em ritmo de conversa']
    .forEach(n => assert.strictEqual(L.exerciseBlock(n, st), null, n + ' deveria passar'));
  const b = L.exerciseBlock('Afundo', st);
  assert.strictEqual(b.limit, 'knee'); assert.strictEqual(b.label, 'joelho'); assert.match(b.swap, /Leg Press/);
  assert.strictEqual(L.exerciseBlock('Burpee', prof([])), null, 'sem limitação nada é bloqueado');
  // texto livre do perfil também vale
  assert.ok(L.hasLimit({ userProfile: { limitations: [], limitationsNote: 'dor no JOELHO direito' } }, 'knee'));
});

test('limitação · ombro: remada alta e mergulho entre bancos saem; elevação lateral e tríceps na polia ficam', () => {
  const st = prof(['shoulder']);
  ['Remada Alta com Barra', 'Upright Row', 'Mergulho entre Bancos', 'Tríceps no Banco'].forEach(n => assert.ok(L.exerciseBlock(n, st), n));
  ['Elevação Lateral', 'Tríceps na Polia', 'Face Pull na Polia', 'Remada na Máquina (Sentado)'].forEach(n => assert.strictEqual(L.exerciseBlock(n, st), null, n));
  assert.match(L.exerciseBlock('Remada Alta', st).swap, /Elevação Lateral/);
  // risco: desenvolvimento não é bloqueado, mas sobe de risco para quem tem ombro
  assert.ok(L.exerciseRisk('Desenvolvimento com Halteres', st) > L.exerciseRisk('Desenvolvimento com Halteres', prof([])));
});

test('limitação · lombar: good morning e terra convencional saem; terra com barra hexagonal e ponte passam', () => {
  const st = prof(['back']);
  ['Good Morning', 'Levantamento Terra', 'Deadlift', 'RDL com Barra'].forEach(n => assert.ok(L.exerciseBlock(n, st), n));
  ['Levantamento Terra com Barra Hexagonal', 'Rack Pull', 'Mesa Flexora', 'Elevação Pélvica (Hip Thrust)', 'Prancha Isométrica'].forEach(n => assert.strictEqual(L.exerciseBlock(n, st), null, n));
  assert.ok(L.hasLimit({ userProfile: { limitationsNote: 'hérnia de disco' } }, 'back'));
});

test('limitação · cardíaco: alta intensidade só com liberação médica; Zona 2 sempre liberada', () => {
  const st = prof(['heart']);
  ['HIIT na Bike', 'Tabata', 'Sprint', 'Tiros de 30s', 'Burpee', 'Treino Intervalado'].forEach(n => assert.ok(L.exerciseBlock(n, st), n));
  assert.strictEqual(L.exerciseBlock('Cardio Zona 2 (ritmo de conversa)', st), null);
  assert.strictEqual(L.hiitBlocked(st), true); assert.deepStrictEqual(L.pendingClearance(st), ['heart']);
  const ok = prof(['heart'], { proClearance: { heart: '2026-12-01' } });
  assert.strictEqual(L.exerciseBlock('HIIT na Bike', ok), null, 'com liberação o bloqueio cai');
  assert.strictEqual(L.hiitBlocked(ok), false); assert.deepStrictEqual(L.pendingClearance(ok), []);
  assert.strictEqual(L.fastGate(st, '2027-06-01').blocked, 'heart', 'jejum também fica travado sem liberação');
});

test('limitação · gestação: alta intensidade só com liberação do obstetra e jejum sempre bloqueado', () => {
  const st = prof(['pregnancy']);
  ['HIIT', 'Tabata', 'Burpee', 'Pular Corda'].forEach(n => assert.ok(L.exerciseBlock(n, st), n));
  assert.match(L.exerciseBlock('HIIT', st).why, /obstetra/);
  assert.strictEqual(L.exerciseBlock('Caminhada leve', st), null);
  assert.strictEqual(L.hiitBlocked(st), true);
  const ok = prof(['pregnancy'], { proClearance: { pregnancy: '2026-12-01' } });
  assert.strictEqual(L.hiitBlocked(ok), false);
  assert.strictEqual(L.fastGate(ok, '2027-06-01').blocked, 'pregnancy', 'liberação de treino não libera jejum na gestação');
  assert.ok(L.hasLimit({ userProfile: { limitationsNote: 'estou grávida de 5 meses' } }, 'pregnancy'));
});

test('limitações: filtrar, trocar pelo seguro e ordenar alternativas do menor para o maior risco', () => {
  const st = prof(['knee', 'shoulder']);
  const list = [{ name: 'A1) Afundo', sets: 3, reps: '12', load: '20 lb' }, { name: 'Remada Alta', sets: 3 }, { name: 'Supino Reto', sets: 3 }, { name: 'Leg Press (amplitude confortável)', sets: 3 }];
  assert.deepStrictEqual(L.filterExercises(list, st).map(e => e.name), ['Supino Reto', 'Leg Press (amplitude confortável)']);
  const sw = L.swapBlocked(list, st);
  assert.deepStrictEqual(sw.map(e => e.name), ['A1) Leg Press (amplitude confortável)', 'Elevação Lateral até a linha do ombro', 'Supino Reto'], 'troca mantém o prefixo e não duplica o leg press');
  assert.strictEqual(sw[0].sets, 3); assert.strictEqual(sw[0].load, '', 'carga do exercício antigo não é herdada');
  assert.strictEqual(sw[0].swappedFrom, 'A1) Afundo'); assert.match(sw[0].notes, /No lugar de Afundo/);
  const ranked = L.rankAlternatives('Agachamento Livre', ['Afundo', 'Agachamento Livre', 'Leg Press', 'Agachamento no Smith'], prof(['knee']));
  assert.deepStrictEqual(ranked.map(x => x.alt), ['Leg Press', 'Agachamento Livre', 'Agachamento no Smith'], 'bloqueado sai; menor risco primeiro');
  assert.strictEqual(ranked[0].kind, 'regressao');
  assert.strictEqual(L.exerciseRisk('Afundo', prof(['knee'])), 3);
});

test('agenda segura: no máximo 5 dias de força e sempre 1 dia livre', () => {
  const full = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  const s = L.sanitizeSchedule(full, 5);
  const on = L.WEEK_DAYS.filter(d => s[d] !== 'rest');
  assert.strictEqual(on.length, 5);
  assert.strictEqual(L.WEEK_DAYS.filter(d => L.sanitizeSchedule(full, 9)[d] !== 'rest').length, 6, 'nunca 7 dias');
  assert.deepStrictEqual(L.sanitizeSchedule({ Mon: 1, Wed: 2 }, 5), { Mon: 1, Tue: 'rest', Wed: 2, Thu: 'rest', Fri: 'rest', Sat: 'rest', Sun: 'rest' });
});

// ═════════════════ NO APP INTEIRO ═════════════════
const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const EX = `{name:'Supino Reto com Halteres', sets:3, reps:'8-12', rest:'90s'}`;
const NAME = 'Supino Reto com Halteres';
const log = (app, entries) => app.ev(`D.progLog = D.progLog || {}; D.progLog[exNameNorm(${JSON.stringify(NAME)})] = ${JSON.stringify(entries)}; 1`);
const pres = app => JSON.parse(app.ev(`JSON.stringify(prescribe(${JSON.stringify(NAME)}, ${EX}, {fixedRange:true}))`));
const NOW = '2026-12-10T10:00:00';      // quinta-feira
const at = (isoDay, load, reps, extra) => Object.assign({ date: isoDay, ts: new Date(isoDay + 'T18:00:00').getTime(), load, reps, lo: 8, hi: 12, sets: reps.length }, extra || {});

appTest('app: prescribe aplica pausa de 15, 29 e 57 dias lendo o histórico real', { now: NOW, storage: { [KEY]: st() } }, async app => {
  log(app, [at('2026-12-08', 100, [12, 12, 12])]);
  assert.strictEqual(pres(app).action, 'load');
  log(app, [at('2026-11-25', 100, [12, 12, 12])]);          // 15 dias
  let r = pres(app); assert.strictEqual(r.action, 'return'); assert.strictEqual(r.load, 90);
  log(app, [at('2026-11-11', 100, [12, 12, 12])]);          // 29 dias
  r = pres(app); assert.strictEqual(r.load, 80); assert.strictEqual(r.sets, 2);
  log(app, [at('2026-10-14', 100, [12, 12, 12])]);          // 57 dias
  r = pres(app); assert.strictEqual(r.load, 70);
});

appTest('app: sono abaixo da meta por 2 noites ou prontidão Fraco tira 1 série e trava a carga', { now: NOW, storage: { [KEY]: st() } }, async app => {
  log(app, [at('2026-12-08', 100, [12, 12, 12])]);
  app.ev(`D.sleepLog = {'2026-12-09':{h:6}, '2026-12-10':{h:6.5}}; 1`);
  let r = pres(app);
  assert.strictEqual(r.action, 'hold'); assert.strictEqual(r.sets, 2); assert.strictEqual(r.load, 100); assert.match(r.why, /Sono abaixo de 7 h/);
  // uma noite só não trava
  app.ev(`D.sleepLog = {'2026-12-09':{h:8}, '2026-12-10':{h:6}}; 1`);
  assert.strictEqual(pres(app).action, 'load');
  // meta de sono configurada para 8 h: 7,5 h por 2 noites passa a contar
  app.ev(`D.sleepLog = {'2026-12-09':{h:7.5}, '2026-12-10':{h:7.5}}; D.sleepGoal = 8; 1`);
  assert.strictEqual(pres(app).action, 'hold');
  app.ev(`D.sleepLog = {}; D.sleepGoal = 7; D.readiness = {'2026-12-10':'low'}; 1`);
  r = pres(app);
  assert.strictEqual(r.action, 'hold'); assert.strictEqual(r.sets, 2); assert.match(r.why, /FRACO/);
});

appTest('app: botão de dor (RIR) grava dor, a próxima prescrição alivia e a dor entra nos sinais de deload', { now: NOW, storage: { [KEY]: st() } }, async app => {
  log(app, [at('2026-12-09', 100, [12, 12, 12])]);
  app.ev(`rateRir(encodeURIComponent(${JSON.stringify(NAME)}), 'pain', null)`); await app.tick(30);
  const eff = JSON.parse(app.ev(`JSON.stringify(D.effortByName[exNameNorm(${JSON.stringify(NAME)})])`));
  assert.strictEqual(eff.pain, true);
  // a avaliação vale para a última sessão registrada (dentro de 36 h)
  app.ev(`D.effortByName[exNameNorm(${JSON.stringify(NAME)})].ts = ${new Date('2026-12-09T18:10:00').getTime()}; 1`);
  const r = pres(app);
  assert.strictEqual(r.action, 'reduce'); assert.strictEqual(r.pain, true); assert.strictEqual(r.load, 90);
});

appTest('app: teto de 20 séries por grupo na semana e deload por fadiga', { now: NOW, storage: { [KEY]: st() } }, async app => {
  log(app, [at('2026-12-08', 100, [10, 10, 10])]);
  const m = app.ev(`muscleOf(${JSON.stringify(NAME)})`);
  assert.ok(m, 'o exercício tem grupo muscular');
  // 19 séries do mesmo grupo já feitas nesta semana (segunda a quarta)
  app.ev(`D.volumeLog = [{muscle:${JSON.stringify(m)}, sets:10, date:'2026-12-07', ts:1}, {muscle:${JSON.stringify(m)}, sets:9, date:'2026-12-09', ts:2}]; 1`);
  let r = pres(app);
  assert.strictEqual(r.capHit, true); assert.strictEqual(r.sets, 2); assert.match(r.why, /Teto semanal de 20 séries/);
  // semana passada não conta
  app.ev(`D.volumeLog = [{muscle:${JSON.stringify(m)}, sets:19, date:'2026-12-04', ts:1}]; 1`);
  assert.strictEqual(pres(app).sets, 3);
  // fadiga: 2 dias fracos + 3 noites abaixo da meta → 2 sinais → deload indicado
  app.ev(`D.volumeLog = []; D.readiness = {'2026-12-08':'low','2026-12-09':'low'}; D.sleepLog = {'2026-12-07':{h:5},'2026-12-08':{h:6},'2026-12-09':{h:6}}; 1`);
  const sig = JSON.parse(app.ev('JSON.stringify(deloadSignals())'));
  assert.strictEqual(sig.length, 2);
  assert.strictEqual(app.ev('deloadDue()'), true);
  app.ev('startDeload()'); await app.tick(20);
  assert.strictEqual(app.ev('isDeloadActive()'), true);
  assert.strictEqual(app.ev('deloadDue()'), false, 'com a semana leve ativa não sugere de novo');
  app.ev(`D.readiness = {}; D.sleepLog = {}; 1`);
  r = pres(app);
  assert.strictEqual(r.action, 'deload'); assert.strictEqual(r.load, 85); assert.strictEqual(r.sets, 2);
});

appTest('app: seletor kg/lb aparece no Treino e no Perfil, converte os registros e muda a prescrição', { now: NOW, storage: { [KEY]: st() } }, async app => {
  log(app, [at('2026-12-08', 100, [12, 12, 12])]);
  app.ev(`goPage('workout')`); await app.tick(30);
  const seg = app.document.querySelectorAll('[data-load-unit] .lu-btn');
  assert.strictEqual(seg.length, 4, 'kg e lb no Treino e no Perfil');
  assert.strictEqual(app.document.querySelector('[data-load-unit] .lu-btn.on').textContent, 'lb');
  assert.strictEqual(pres(app).load, 105);
  const p = app.ev(`setLoadUnit('kg')`); await app.tick(30);
  const dlg = app.document.querySelector('.dlg-ov');
  assert.ok(dlg, 'pede confirmação antes de converter o histórico');
  assert.match(dlg.textContent, /convertidas para kg/);
  dlg.querySelector('.btn-gold').click();
  assert.strictEqual(await p, true); await app.tick(30);
  assert.strictEqual(app.ev('D.loadUnit'), 'kg'); assert.strictEqual(app.ev('loadUnit()'), 'kg');
  assert.strictEqual(app.ev(`D.progLog[exNameNorm(${JSON.stringify(NAME)})][0].load`), 45.5);
  const r = pres(app);
  assert.strictEqual(r.load, 48); assert.match(r.why, /kg/);
  assert.strictEqual(app.document.querySelector('[data-load-unit] .lu-btn.on').textContent, 'kg');
  assert.strictEqual(app.stored(KEY).loadUnit, 'kg', 'a unidade fica salva');
  assert.strictEqual(await app.ev(`setLoadUnit('kg')`), false, 'pedir a mesma unidade não converte duas vezes');
});

appTest('app: geradores de treino respeitam as limitações do perfil', { now: NOW, storage: { [KEY]: st({ userProfile: { sex: 'm', days: 3, limitations: ['knee', 'shoulder', 'back'] } }) } }, async app => {
  const plan = JSON.parse(app.ev('JSON.stringify(WORKOUT_PLAN.pt)'));
  const names = Object.values(plan).flatMap(s => (s.exercises || []).map(e => e.name));
  const stt = JSON.parse(app.ev('JSON.stringify({userProfile:D.userProfile})'));
  names.forEach(n => assert.strictEqual(L.exerciseBlock(n, stt), null, 'plano padrão não pode ter ' + n));
  // alternativas oferecidas na troca rápida nunca incluem exercício bloqueado
  const alts = JSON.parse(app.ev(`JSON.stringify(rankAlternatives('Leg Press (amplitude confortável)', ['Afundo','Agachamento com Salto','Cadeira Extensora','Mesa Flexora'], D).map(x=>x.alt))`));
  assert.ok(!alts.includes('Afundo') && !alts.includes('Agachamento com Salto'));
  assert.ok(alts.includes('Mesa Flexora'));
});
