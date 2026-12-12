'use strict';
// Fase 2 — ADERÊNCIA SEM CULPA: estado do dia, "hoje não dá", sono, dias ativos, coach sem IA,
// lembretes opcionais e relatórios com sono e dor.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const A = require('../core/adherence.js');
const R = require('../core/reminders.js');
const { appTest } = require('./harness');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KEY = 'apex_v2_u1';
const NOW = '2026-12-10T10:00:00';      // quinta-feira
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
// clica na opção de um bottom sheet pelo texto
const pick = (app, re) => { const b = [...app.document.querySelectorAll('.dlg-ov button')].find(x => re.test(x.textContent)); assert.ok(b, 'opção ' + re + ' existe'); b.click(); };

// ───────── contas puras ─────────
test('dias ativos: conta os últimos 7 dias, treino, stamina e versão mínima valem igual, e nada zera', () => {
  const s = {
    workoutHistory: [{ date: '2026-12-10', done: 3, total: 3, complete: true }, { date: '2026-12-08', done: 2, total: 6, partial: true, minimal: true }, { date: '2026-12-01', done: 6, complete: true }],
    cardioLog: [{ date: '2026-12-08', mins: 20 }, { date: '2026-12-06', mins: 12 }, { date: '2026-12-05', mins: 0 }],
  };
  const a = A.activeDays(s, '2026-12-10', 7);
  assert.strictEqual(a.count, 3); assert.strictEqual(a.of, 7); assert.strictEqual(a.days.length, 7);
  assert.strictEqual(a.days[6].date, '2026-12-10'); assert.strictEqual(a.days[6].active, true);
  assert.strictEqual(a.days[0].date, '2026-12-04');
  // um dia parado não apaga os outros: amanhã continuam 3 dias na janela
  assert.strictEqual(A.activeDays(s, '2026-12-11', 7).count, 3);
  assert.strictEqual(A.activeDays({}, '2026-12-10', 7).count, 0);
});

test('sono: meta única com padrão de 7 h que nunca fica abaixo de 7; noites seguidas abaixo da meta', () => {
  assert.strictEqual(A.SLEEP_GOAL_FLOOR, 7);
  assert.strictEqual(A.sleepGoalOf({}), 7); assert.strictEqual(A.sleepGoalOf({ sleepGoal: 5 }), 7); assert.strictEqual(A.sleepGoalOf({ sleepGoal: 8 }), 8);
  assert.strictEqual(A.clampSleepGoal(6), 7); assert.strictEqual(A.clampSleepGoal(0), 7); assert.strictEqual(A.clampSleepGoal('x'), 7);
  assert.strictEqual(A.clampSleepGoal(7.4), 7.5); assert.strictEqual(A.clampSleepGoal(12), 10);
  const log = { '2026-12-08': { h: 6 }, '2026-12-09': { h: 6.5 }, '2026-12-10': { h: 5 } };
  assert.strictEqual(A.lowSleepNights({ sleepLog: log }, '2026-12-10'), 3);
  assert.strictEqual(A.lowSleepNights({ sleepLog: { '2026-12-09': { h: 6 }, '2026-12-08': { h: 6 } } }, '2026-12-10'), 2, 'sem registro hoje, conta até ontem');
  assert.strictEqual(A.lowSleepNights({ sleepLog: { '2026-12-09': { h: 8 }, '2026-12-08': { h: 5 } } }, '2026-12-10'), 0, 'uma noite boa interrompe');
  assert.strictEqual(A.lowSleepNights({ sleepLog: log, sleepGoal: 8 }, '2026-12-10'), 3);
});

test('estado do dia: 4 estados visíveis, sugestão por estado e sinais de parada sempre presentes', () => {
  assert.deepStrictEqual(Object.keys(A.DAY_STATES).filter(k => !A.DAY_STATES[k].hidden), ['pain', 'sick', 'sleep', 'travel']);
  assert.strictEqual(A.suggestedMode('sick'), 'rest'); assert.strictEqual(A.suggestedMode('pain'), 'min');
  assert.strictEqual(A.dayModeOn({ dayState: { '2026-12-10': { state: 'pain', mode: 'min' } } }, '2026-12-10'), 'min');
  assert.strictEqual(A.dayModeOn({ dayState: { '2026-12-10': { state: 'xx', mode: 'min' } } }, '2026-12-10'), 'normal', 'estado desconhecido é ignorado');
  assert.strictEqual(A.dayModeOn({}, '2026-12-10'), 'normal');
  ['dor aguda', 'peito', 'tontura', 'formigamento'].forEach(w => assert.ok(A.STOP_SIGNS_TEXT.includes(w), 'sinal de parada: ' + w));
  assert.match(A.DAY_MODES.min, /10 a 20 min/);
});

test('resumo de bem-estar: média de sono, noites abaixo da meta e dias de dor ou doença no período', () => {
  const w = A.wellnessSummary({
    sleepLog: { '2026-12-08': { h: 6 }, '2026-12-09': { h: 8 }, '2026-12-10': { h: 7 }, '2026-11-01': { h: 3 } },
    dayState: { '2026-12-09': { state: 'pain', mode: 'min' }, '2026-12-10': { state: 'sick', mode: 'rest' }, '2026-11-01': { state: 'pain', mode: 'min' } },
  }, '2026-12-10', 7);
  assert.strictEqual(w.nightsLogged, 3); assert.strictEqual(w.sleepAvg, 7); assert.strictEqual(w.nightsBelow, 1); assert.strictEqual(w.sleepGoal, 7);
  assert.strictEqual(w.painDays, 1); assert.strictEqual(w.sickDays, 1);
  assert.strictEqual(A.wellnessSummary({}, '2026-12-10', 7).sleepAvg, null);
});

// ───────── lembretes opcionais ─────────
test('lembretes .ics: fuso explícito (TZID), UID estável por lembrete e nenhum lembrete de jejum', () => {
  assert.deepStrictEqual(R.REMINDER_DEFS.map(r => r.k), ['treino', 'agua', 'sono']);
  const items = [{ k: 'treino', time: '18:00', sum: 'Treino; hoje, sim', desc: 'linha\n2' }, { k: 'agua', time: '25:00', sum: 'x', desc: '' }];
  const a = R.buildRemindersICS(items, { tz: 'America/Sao_Paulo', startISO: '2026-12-10', nowMs: Date.UTC(2026, 11, 10, 12) });
  const b = R.buildRemindersICS(items, { tz: 'America/Sao_Paulo', startISO: '2027-01-05', nowMs: Date.UTC(2027, 0, 5, 9) });
  assert.match(a, /DTSTART;TZID=America\/Sao_Paulo:20261210T180000\r\n/);
  assert.match(a, /X-WR-TIMEZONE:America\/Sao_Paulo/);
  assert.match(a, /UID:opusx-lembrete-treino@opusx\.app/);
  assert.strictEqual(a.match(/UID:.*/)[0], b.match(/UID:.*/)[0], 'mesmo UID em qualquer dia: reimportar atualiza, não duplica');
  assert.strictEqual((a.match(/BEGIN:VEVENT/g) || []).length, 1, 'horário inválido fica de fora');
  const BS = String.fromCharCode(92);
  assert.ok(a.includes('SUMMARY:Treino' + BS + '; hoje' + BS + ', sim'), 'ponto e vírgula e vírgula escapados');
  assert.match(a, /DESCRIPTION:linha\\n2/);
  assert.match(a, /DTSTAMP:20261210T120000Z/);
  assert.ok(a.endsWith('END:VCALENDAR\r\n'));
  // fuso inválido cai para UTC explícito, nunca para horário "flutuante"
  assert.match(R.buildRemindersICS(items, { tz: 'x y; DROP', startISO: '2026-12-10' }), /DTSTART:20261210T180000Z/);
  assert.strictEqual(R.reminderTimeOk('7:05'), true); assert.strictEqual(R.reminderTimeOk('24:00'), false);
});

// ───────── no app ─────────
appTest('estado do dia: um controle só adapta o dia para versão mínima, sem marcar falha', { now: NOW, storage: { [KEY]: st() } }, async app => {
  // o plano padrão não está ativo sem customPlan? A sessão de hoje vem de onde vier: força um treino próprio
  app.ev(`D.quickWorkout = {name:'Treino teste', exercises:[1,2,3,4,5].map(i=>({name:'Exercício '+i, sets:3, reps:'8-12', rest:'60s'}))}; refreshDayViews(); 1`);
  await app.tick(30);
  const cards = app.document.querySelectorAll('.ds-card');
  assert.ok(cards.length >= 1, 'cartão de estado do dia aparece');
  const chips = [...app.document.querySelector('#hb-state').querySelectorAll('.ds-chip')].map(b => b.textContent.trim());
  assert.strictEqual(chips.length, 7, '3 de prontidão + 4 estados');
  ['Dor', 'Doente', 'Dormi mal', 'Em viagem'].forEach(l => assert.ok(chips.some(c => c.includes(l)), l));
  assert.strictEqual(app.ev('todaySession().exercises.length'), 5);

  const p = app.ev(`openDayState('pain')`); await app.tick(30);
  const dlg = app.document.querySelector('.dlg-ov');
  assert.match(dlg.textContent, /nenhuma conta como falha/);
  assert.match(dlg.textContent, /dor ou aperto no peito/); assert.match(dlg.textContent, /tontura/); assert.match(dlg.textContent, /formigamento/); assert.match(dlg.textContent, /dor aguda/);
  pick(app, /Versão mínima/);
  assert.strictEqual(await p, 'min'); await app.tick(30);
  assert.strictEqual(app.ev('dayMode()'), 'min');
  const s = JSON.parse(app.ev('JSON.stringify(todaySession())'));
  assert.strictEqual(s.minimal, true); assert.strictEqual(s.exercises.length, 3); assert.ok(s.exercises.every(e => e.sets === 2));
  assert.strictEqual(app.stored(KEY).dayState['2026-12-10'].state, 'pain');
  assert.match(app.document.querySelector('#hb-action').textContent, /versão mínima/);
  // dor no dia: a prescrição não sobe carga
  assert.strictEqual(app.ev(`rxContext('Exercício 1', {sets:3,reps:'8-12'}).minimal`), true);

  // descanso total: não vira falha em lugar nenhum
  app.ev(`setDayState('sick','rest')`); await app.tick(30);
  const r = JSON.parse(app.ev('JSON.stringify(todaySession())'));
  assert.strictEqual(r.type, 'rest'); assert.strictEqual(r.restByChoice, true);
  const act = app.document.querySelector('#hb-action').textContent;
  assert.match(act, /Não conta como falha/); assert.doesNotMatch(act, /perdeu|falhou|quebrou|zerou/i);
  app.ev('clearDayState()'); await app.tick(30);
  assert.strictEqual(app.ev('todaySession().exercises.length'), 5);
});

appTest('"hoje não dá": 3 saídas (versão mínima, trocar sem dor, descanso), sinais de parada e zero linguagem punitiva', { now: NOW, storage: { [KEY]: st() } }, async app => {
  app.ev(`D.quickWorkout = {name:'Treino teste', exercises:[1,2,3,4].map(i=>({name:'Exercício '+i, sets:3, reps:'8-12', rest:'60s'}))}; refreshDayViews(); 1`);
  let p = app.ev(`openSkipModal('session','Treino teste')`); await app.tick(30);
  const dlg = app.document.querySelector('.dlg-ov');
  const labels = [...dlg.querySelectorAll('button')].map(b => b.textContent.trim());
  assert.deepStrictEqual(labels.slice(0, 3), ['Versão mínima (10 a 20 min)', 'Trocar por um exercício sem dor', 'Descanso hoje']);
  const txt = dlg.textContent;
  ['dor aguda', 'dor ou aperto no peito', 'tontura', 'formigamento'].forEach(w => assert.ok(txt.includes(w), 'sinal de parada: ' + w));
  assert.match(txt, /Nenhuma das opções conta como falha/);
  assert.doesNotMatch(txt, /desculpa|preguiç|fraco|covarde|desist|vergonha|sem desculpas|vai perder|streak|sequência/i);
  pick(app, /Descanso hoje/);
  assert.strictEqual(await p, 'rest'); await app.tick(30);
  assert.strictEqual(app.ev('dayMode()'), 'rest');
  assert.strictEqual(app.stored(KEY).dayState['2026-12-10'].state, 'adjust', 'sem motivo declarado, o dia fica só como ajustado');

  app.ev('clearDayState()');
  p = app.ev(`openSkipModal('session','Treino teste')`); await app.tick(30);
  pick(app, /Voltar ao treino/);
  assert.strictEqual(await p, null); assert.strictEqual(app.ev('dayMode()'), 'normal');
  // o modal antigo, com frases de cobrança, não existe mais
  assert.strictEqual(app.ev(`typeof showSkipModal`), 'undefined');
  assert.doesNotMatch(read('data/motivation.js'), /SKIP_MESSAGES|sem desculpas|Você vai mesmo desistir/i);
});

appTest('meta de sono: configurável na tela, nunca abaixo de 7 h, e o sono registrado aparece no cartão', { now: NOW, storage: { [KEY]: st() } }, async app => {
  assert.strictEqual(app.ev('sleepGoalOf(D)'), 7);
  const minus = app.document.querySelector('#hb-state .ds-step');
  assert.ok(minus.disabled, 'no piso, o botão de diminuir fica desligado');
  app.ev('setSleepGoal(-0.5)'); assert.strictEqual(app.ev('D.sleepGoal'), 7);
  app.ev('setSleepGoal(0.5)'); app.ev('setSleepGoal(0.5)'); await app.tick(20);
  assert.strictEqual(app.stored(KEY).sleepGoal, 8);
  assert.match(app.document.querySelector('#hb-state .ds-goal').textContent, /8/);
  app.ev(`D.sleepLog = {'2026-12-09':{h:7.5}}; logSleepToday('7,4')`); await app.tick(30);
  assert.strictEqual(app.ev(`D.sleepLog['2026-12-10'].h`), 7.5);
  assert.match(app.document.querySelector('#hb-state .ds-note').textContent, /2 noites abaixo da meta/);
  assert.strictEqual(app.ev('recoveryToday().low'), true);
  // estado migrado com meta inválida volta para 7
  app.ev('D.sleepGoal = 5; 1'); assert.strictEqual(app.ev('sleepGoalOf(D)'), 7);
});

appTest('dias ativos no lugar de streak: nada zera, sem chama, sem checklist de biohacking e sem score punitivo', { now: NOW, storage: { [KEY]: st({ streak: 12, biohacks: { '2026-12-09': ['x'] }, workoutHistory: [{ date: '2026-12-08', ts: 1, done: 5, total: 6, complete: false }], cardioLog: [{ date: '2026-12-10', mins: 20, kind: 'z2', ts: 2 }] }) } }, async app => {
  assert.strictEqual(app.ev('D.streak'), undefined, 'a sequência zerável saiu do estado');
  assert.strictEqual(app.ev('activeDays(D, TODAY, 7).count'), 2);
  assert.match(app.document.querySelector('#hb-action .act-days').textContent, /2 de 7 dias ativos/);
  app.ev('openStreakDetail()'); await app.tick(20);
  const det = app.document.querySelector('#streak-detail-content').textContent;
  assert.match(det, /2/); assert.doesNotMatch(det, /🔥|perdeu|zerou|quebr/i);
  const html = read('index.html');
  assert.doesNotMatch(html, /biohack/i);
  assert.doesNotMatch(html, /class="streak-flame|🔥\s*<span id="h-streak/);
  ['ui/home.js', 'ui/home-blocks.js', 'data/motivation.js', 'ui/today.js'].forEach(f => assert.doesNotMatch(read(f), /streak\s*=\s*0|D\.streak\b|perdeu a sequência|biohack/i, f));
  assert.strictEqual(app.ev('typeof renderBiohacks'), 'undefined');
});

appTest('coach sem IA: dor, lesão e tontura vêm antes de qualquer dica, com match por palavra inteira', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const fb = (m, t) => app.ev(`_coachFallback(${JSON.stringify(m)}, ${JSON.stringify(t || 'train')})`);
  assert.match(fb('estou com dor no joelho, como ganho massa?'), /Dor é sinal para parar/);
  assert.match(fb('senti tontura no supino'), /Pare, sente/);
  assert.match(fb('tive dor no peito fazendo cardio'), /Pare agora/);
  assert.match(fb('acho que tive uma lesão no ombro'), /Dor é sinal para parar/);
  assert.match(fb('qual proteina depois da dor de ontem?', 'nut'), /Dor é sinal para parar/, 'segurança também vem primeiro na nutrição');
  // palavra inteira: "dormir", "adorei", "dourado" e "indoor" não disparam o aviso de dor
  ['como dormir melhor?', 'adorei o treino de hoje', 'treino indoor vale?', 'quero ser um doador de sangue'].forEach(m => assert.doesNotMatch(fb(m), /Dor é sinal para parar/, m));
  assert.doesNotMatch(fb('quanto de proteina por dia?', 'nut'), /Pare/);
  assert.match(fb('xyzzy'), /técnica antes de carga/);
});

appTest('lembretes: todos opcionais e desligados por padrão; o arquivo sai com fuso e UID estável', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const rem = JSON.parse(app.ev('JSON.stringify(_remState())'));
  assert.ok(Object.values(rem).every(r => r.on === false), 'nenhum lembrete vem ligado');
  assert.ok(!('jejum' in rem) && !('fast' in rem), 'não existe lembrete de jejum');
  assert.match(app.document.querySelector('#reminders-ov').textContent, /OPCIONAL/i);
  assert.match(app.ev('remindersTimeZone()'), /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+)*$/);
  assert.doesNotMatch(read('ui/weight.js'), /DTSTART:\$\{|floating/);
});

appTest('relatórios: sono e dor aparecem nos dados em tela e no pedido para a IA', { now: NOW, storage: { [KEY]: st({
  sleepLog: { '2026-12-08': { h: 6 }, '2026-12-09': { h: 6 }, '2026-12-10': { h: 8 } },
  dayState: { '2026-12-09': { state: 'pain', mode: 'min', ts: 1 } },
  workoutHistory: [{ date: '2026-12-09', ts: new Date('2026-12-09T18:00:00').getTime(), done: 3, total: 3, complete: true, minimal: true }],
  cardioLog: [{ date: '2026-12-08', mins: 25, kind: 'z2', ts: new Date('2026-12-08T18:00:00').getTime() }],
  effortByName: { 'leg press': { pain: true, ts: new Date('2026-12-09T18:00:00').getTime() } },
}) } }, async app => {
  const data = JSON.parse(app.ev('JSON.stringify(collectReportData(7))'));
  assert.strictEqual(data.wellness.nightsBelow, 2); assert.strictEqual(data.wellness.painDays, 1);
  assert.strictEqual(data.activeDays, 2); assert.strictEqual(data.minimalCount, 1); assert.strictEqual(data.z2Mins, 25);
  const html = app.ev('reportDataHTML(collectReportData(7))');
  assert.match(html, /data-report-data/); assert.match(html, /Sono/); assert.match(html, /2 abaixo da meta de 7 h/);
  assert.match(html, /Dor e doença/); assert.match(html, /1 dia com dor/);
  const prompt = app.ev(`buildReportPrompt('week', collectReportData(7))`);
  assert.match(prompt, /SONO E DOR/); assert.match(prompt, /abaixo da meta/); assert.match(prompt, /1 dia com dor/);
  assert.match(prompt, /1 AJUSTE PRÁTICO/); assert.match(prompt, /Nunca sugira compensar depois/);
});

// ───────── frases do dia e engrenagem ─────────
const GUILT = /nunca pule|não pule|a dor de|arrepend|desculpa|preguiç|vergonha|fracass|covard|desist|observando|seja o exemplo|mesmo quando não quer|sem vontade|não negocie|prov[ae] (isso|pra)|é morta|desconforto|todo dia|todos os dias|deu o seu máximo/i;

appTest('frase do topo da Home: retomada e ação pequena, sem culpa, cobrança nem dor como mérito', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const frases = app.ev('FRASES');
  assert.ok(frases.length >= 10, 'a lista continua girando por dia');
  frases.forEach(f => { assert.doesNotMatch(f, GUILT, f); assert.ok(!/—|–/.test(f), 'sem travessão: ' + f); assert.ok(f.length <= 70, 'curta: ' + f); });
  ['Hoje conta. Comece pelo primeiro bloco.', 'Voltou? Ótimo. Um passo agora.'].forEach(f => assert.ok(frases.includes(f), f));
  assert.ok(frases.includes(app.ev('getDailyFrase()')));
  assert.ok(frases.includes(app.document.getElementById('h-sub').textContent), 'a Home mostra uma frase da lista');
  // a lista antiga de cobrança, que nenhuma tela usava, saiu do código
  assert.strictEqual(app.ev('typeof MOTIVATION'), 'undefined'); assert.strictEqual(app.ev('typeof getDailyMotivation'), 'undefined');
});

test('frases de cobrança: nenhuma sobra nos textos do app (pt-BR)', () => {
  const dirs = ['data', 'ui', 'core'];
  const files = dirs.flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f)).concat('index.html');
  const BAD = /nunca pule|a dor de não ter treinado|sem desculpas?\b|desculpa não constrói|não negocie com a preguiça|seus filhos estão te observando|ninguém (nunca )?se arrependeu|mais forte do que a sua desculpa|sem dor,? sem ganho|no pain,? no gain/i;
  files.forEach(f => assert.doesNotMatch(read(f), BAD, f));
});

test('engrenagem: fica no topo da página e rola junto, sem passar por cima do conteúdo', () => {
  const css = read('css/app.css');
  const rules = [...css.matchAll(/\.cfg-btn\{([^}]*)\}/g)].map(m => m[1]);
  assert.ok(rules.length >= 2);
  assert.ok(rules.some(r => /position:absolute/.test(r)), 'posição absoluta');
  rules.forEach(r => assert.doesNotMatch(r, /position:\s*(fixed|sticky)/, 'nunca presa na tela'));
  assert.ok(rules.some(r => /safe-area-inset-top/.test(r)), 'continua respeitando a área segura');
  // toda página reserva o espaço do topo, então nada fica embaixo dela com a página no início
  assert.match(read('index.html'), /class="cfg-btn as-btn"[^>]*aria-label="/);
});
