'use strict';
// Fase 3 — MODO ACADEMIA, HOME DE 5 SEGUNDOS e PAINEL DE EVOLUÇÃO.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const E = require('../core/evolution.js');
const { appTest } = require('./harness');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ onboarded: true, name: 'Rui Silva', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const pick = (app, re) => { const b = [...app.document.querySelectorAll('.dlg-ov button')].find(x => re.test(x.textContent)); assert.ok(b, 'opção ' + re + ' existe'); b.click(); };
const WED = '2026-12-09T18:00:00';      // quarta-feira: FORÇA B no plano padrão
const THU = '2026-12-10T10:00:00';

// ───────── evolução: contas puras ─────────
test('evolução: 1RM estimado (Epley) com a melhor série de cada dia, em ordem de data', () => {
  assert.strictEqual(E.epley1RM(100, 10), 133.3); assert.strictEqual(E.epley1RM(100, 30), 140, 'reps limitadas a 12');
  assert.strictEqual(E.epley1RM(0, 10), null); assert.strictEqual(E.epley1RM(100, 0), null);
  const hist = [{ date: '2026-12-08', load: 110, reps: [8, 8, 7] }, { date: '2026-12-01', load: 100, reps: [10, 9, 9] }, { date: '2026-12-05', load: null, reps: [12] }, { date: 'x', load: 50, reps: [5] }];
  const s = E.e1rmSeries(hist);
  assert.deepStrictEqual(s.map(p => p.date), ['2026-12-01', '2026-12-08']);
  assert.strictEqual(s[0].e1rm, 133.3); assert.strictEqual(s[1].e1rm, 139.3);
  const ex = E.evoExercises({ supino: hist, rosca: [{ date: '2026-12-01', load: 20, reps: [10] }] }, null, 6);
  assert.strictEqual(ex.length, 1, 'precisa de 2 pontos para virar gráfico');
  assert.strictEqual(ex[0].name, 'Supino'); assert.strictEqual(ex[0].delta, 6); assert.strictEqual(ex[0].pct, 5);
});

test('evolução: volume semanal por grupo contra a faixa de 10 a 20 séries e o teto', () => {
  assert.deepStrictEqual(E.EVO_BAND, [10, 20]);
  const log = [{ muscle: 'peito', sets: 12, date: '2026-12-07' }, { muscle: 'peito', sets: 10, date: '2026-12-09' }, { muscle: 'costas', sets: 12, date: '2026-12-08' }, { muscle: 'biceps', sets: 6, date: '2026-12-10' }, { muscle: 'peito', sets: 30, date: '2026-12-01' }];
  const v = E.weeklyVolume(log, '2026-12-10', 0);
  assert.deepStrictEqual(v.map(x => [x.muscle, x.sets, x.status]), [['peito', 22, 'over'], ['costas', 12, 'ok'], ['biceps', 6, 'below']]);
  assert.strictEqual(v[0].label, 'Peito');
  assert.deepStrictEqual(E.weeklyVolume(log, '2026-12-10', 1).map(x => [x.muscle, x.sets]), [['peito', 30]], 'semana anterior');
  assert.strictEqual(E.stallCount([{ load: 100, reps: [9, 9] }, { load: 100, reps: [9, 9] }, { load: 100, reps: [9, 8] }]), 3);
  assert.strictEqual(E.stallCount([{ load: 100, reps: [9, 9] }, { load: 105, reps: [8, 8] }]), 0);
});

test('evolução: resumo da semana em 3 partes (o que funcionou, onde travou, 1 ajuste) e prioridade para dor e sono', () => {
  const good = E.weeklySummary({ activeDays: 4, z2Mins: 45, z2Target: 40, sleepAvg: 7.5, sleepGoal: 7, nightsBelow: 0, lifts: [{ name: 'Supino', delta: 5, stall: 0 }], volume: [{ label: 'Peito', sets: 12, status: 'ok' }, { label: 'Costas', sets: 8, status: 'below' }] });
  assert.ok(good.worked.length >= 1 && good.worked.length <= 3); assert.match(good.worked.join(' '), /4 dias ativos em 7/); assert.match(good.worked.join(' '), /Supino/);
  assert.deepStrictEqual(good.stuck, ['Nada travou nesta semana.']);
  assert.match(good.adjust, /costas/); assert.strictEqual(typeof good.adjust, 'string');
  const pain = E.weeklySummary({ activeDays: 1, painDays: 2, nightsBelow: 3, z2Target: 40, z2Mins: 0, lifts: [{ name: 'Leg Press', delta: 0, stall: 4 }] });
  assert.match(pain.stuck[0], /2 dia\(s\) com dor/); assert.ok(pain.stuck.length <= 3);
  assert.match(pain.adjust, /Segure as cargas/, 'dor vem antes de qualquer outro ajuste');
  assert.match(E.weeklySummary({ activeDays: 3, nightsBelow: 2 }).adjust, /hora de dormir/);
  assert.match(E.weeklySummary({ activeDays: 0 }).adjust, /versão mínima/);
  assert.match(E.weeklySummary({ activeDays: 3, volume: [{ label: 'Peito', sets: 24, status: 'over' }] }).adjust, /Tire 1 série de peito/);
  assert.match(E.weeklySummary({ activeDays: 3, z2Target: 40, z2Mins: 10 }).adjust, /Zona 2 de 30 min/);
  const empty = E.weeklySummary({});
  assert.strictEqual(empty.worked.length, 1); assert.doesNotMatch(JSON.stringify(empty), /falh|fracass|preguiç|vergonha/i);
});

// ───────── Modo Academia ─────────
appTest('Modo Academia: 1 exercício em destaque, última carga, meta do dia, barra de progresso e série em 1 toque', { now: WED, storage: { [KEY]: st({
  progLog: { 'mesa flexora': [{ date: '2026-12-02', ts: new Date('2026-12-02T18:00:00').getTime(), n: 'Mesa Flexora', load: 60, reps: [15, 15, 15], lo: 12, hi: 15, sets: 3 }] },
  loadByName: { 'mesa flexora': { date: '2026-12-02', ts: new Date('2026-12-02T18:00:00').getTime(), series: [{ reps: '15', load: '60' }, { reps: '15', load: '60' }, { reps: '15', load: '60' }] } },
}) } }, async app => {
  assert.strictEqual(app.ev('todaySession().name'), 'FORÇA B');
  app.ev('openGym()'); await app.tick(30);
  const ov = app.document.getElementById('gym-ov');
  assert.ok(ov.classList.contains('show')); assert.strictEqual(ov.getAttribute('role'), 'dialog'); assert.strictEqual(ov.getAttribute('aria-modal'), 'true');
  assert.strictEqual(ov.querySelectorAll('.gym-name').length, 1, 'um exercício por vez');
  assert.strictEqual(ov.querySelector('.gym-name').textContent, 'Mesa Flexora');
  const facts = [...ov.querySelectorAll('.gym-fact')].map(f => f.textContent);
  assert.match(facts[0], /ÚLTIMA VEZ/); assert.match(facts[0], /15 × 60/); assert.match(facts[0], /lb/);
  assert.match(facts[1], /META DE HOJE/); assert.match(facts[1], /65/, 'fechou o topo da faixa: a meta sobe para 65 lb');
  const bar = ov.querySelector('.gym-prog');
  assert.strictEqual(bar.getAttribute('role'), 'progressbar'); assert.strictEqual(bar.getAttribute('aria-valuenow'), '0');
  assert.match(ov.querySelector('.gym-ttl').textContent, /1 de 6/);
  assert.match(ov.querySelector('.gym-stop').textContent, /dor ou aperto no peito/);
  // valores propostos já vêm preenchidos: 1 toque grava a série
  const vals = [...ov.querySelectorAll('.gym-val')].map(i => i.value);
  assert.deepStrictEqual(vals, ['12', '65']);
  app.ev('gymStep("load", -1)'); assert.strictEqual(app.document.querySelectorAll('.gym-val')[1].value, '60');
  app.ev('gymStep("load", 1)'); app.ev('gymStep("reps", 1)');
  assert.deepStrictEqual([...app.document.querySelectorAll('.gym-val')].map(i => i.value), ['13', '65']);
  app.document.querySelector('.gym-big').click(); await app.tick(30);
  const sd = app.stored(KEY).seriesData.wos_Wed_ex_0_s0;
  assert.strictEqual(String(sd.reps), '13'); assert.strictEqual(String(sd.load), '65');
  assert.strictEqual(app.stored(KEY).exChecked.wos_Wed_ex_0_s0, true);
  assert.strictEqual(app.ev('restRunning()'), true, 'concluir a série já inicia o descanso');
  assert.strictEqual(app.ev('_rest.totalMs'), 75000, 'descanso do próprio exercício (75 s)');
  assert.match(app.document.querySelector('.gym-setn').textContent, /SÉRIE 2/);
  assert.ok(Number(app.document.querySelector('.gym-prog').getAttribute('aria-valuenow')) > 0, 'a barra da sessão anda');
  // desfazer volta a série e para o descanso
  app.ev('gymUndoSet()'); await app.tick(20);
  assert.match(app.document.querySelector('.gym-setn').textContent, /SÉRIE 1/); assert.strictEqual(app.ev('restRunning()'), false);
  // fecha as 3 séries: aparece o RIR em 1 toque
  app.ev('gymSetDone(); gymSetDone(); gymSetDone()'); await app.tick(30);
  // "última vez" continua sendo a sessão anterior, não as séries que acabaram de ser marcadas
  assert.match(app.document.querySelector('.gym-fact').textContent, /15 × 60/);
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(lastSessionSeries("Mesa Flexora"))')).map(s => s.load), ['60', '60', '60']);
  const rir = [...app.document.querySelectorAll('.gym-rirb')];
  assert.ok(rir.length >= 4, 'opções de RIR e botão de dor');
  assert.ok(rir.some(b => b.classList.contains('pain')), 'botão de dor presente');
  rir.find(b => !b.classList.contains('pain')).click(); await app.tick(20);
  assert.ok(app.stored(KEY).effortByName['mesa flexora'], 'RIR gravado com 1 toque');
  assert.strictEqual(app.stored(KEY).exChecked.Wed_ex_0, true);
  app.ev('gymGo(1)'); await app.tick(20);
  assert.strictEqual(app.document.querySelector('.gym-name').textContent, 'Remada na Máquina (Sentado)');
  assert.match(app.document.querySelector('.gym-ttl').textContent, /2 de 6/);
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('Modo Academia: encerrar antes do fim salva a sessão parcial sem culpa e fecha a tela', { now: WED, storage: { [KEY]: st() } }, async app => {
  app.ev('openGym()'); await app.tick(20);
  app.ev('gymSetDone(); gymSetDone(); gymSetDone()'); await app.tick(20);
  app.ev('gymGo(6)'); await app.tick(20);
  const end = app.document.querySelector('.gym-end');
  assert.match(end.textContent, /1 de 6 exercícios/); assert.match(end.textContent, /Parar antes do fim não é falha/);
  const p = app.ev('gymFinish()'); await app.tick(30);
  assert.match(app.document.querySelector('.dlg-ov').textContent, /não é falha/);
  pick(app, /tempo|Tempo/);
  await p; await app.tick(30);
  const h = app.stored(KEY).workoutHistory[0];
  assert.strictEqual(h.partial, true); assert.strictEqual(h.done, 1); assert.strictEqual(h.total, 6); assert.strictEqual(h.reason, 'time');
  assert.strictEqual(app.ev('gymOpen()'), false);
  assert.strictEqual(app.ev('activeDays(D, TODAY, 7).count'), 1, 'sessão parcial conta como dia ativo');
});

appTest('Modo Academia na versão mínima: 3 exercícios, 2 séries, e fechar esses é treino completo', { now: WED, storage: { [KEY]: st() } }, async app => {
  app.ev(`setDayState('sleep','min')`); await app.tick(30);
  app.ev('openGym()'); await app.tick(20);
  assert.match(app.document.querySelector('.gym-ttl').textContent, /Versão mínima · 1 de 3/);
  assert.match(app.document.querySelector('.gym-setn').textContent, /de 2/);
  for (let i = 0; i < 3; i++) { app.ev('gymSetDone(); gymSetDone(); gymGo(1)'); await app.tick(10); }
  assert.match(app.document.querySelector('.gym-end').textContent, /SESSÃO COMPLETA/);
  await app.ev('gymFinish()'); await app.tick(30);
  assert.strictEqual(app.document.querySelector('.dlg-ov'), null, 'não pergunta motivo: a versão mínima foi cumprida');
  const h = app.stored(KEY).workoutHistory[0];
  assert.strictEqual(h.minimal, true); assert.strictEqual(h.complete, true); assert.strictEqual(h.done, 3); assert.strictEqual(h.total, 3); assert.ok(!h.partial);
});

test('Modo Academia e timers: alvos de toque de pelo menos 44px no CSS', () => {
  const css = read('css/app.css');
  const rule = sel => { const m = css.match(new RegExp(sel.replace(/[.#]/g, '\\$&') + '\\{[^}]*\\}')); assert.ok(m, 'regra ' + sel); return m[0]; };
  const minH = sel => { const m = rule(sel).match(/(?:min-)?height:\s*(\d+)px/); assert.ok(m, 'altura em ' + sel); return Number(m[1]); };
  ['.gym-big', '.gym-pm', '.gym-x', '.gym-sec', '.gym-rirb', '.rf-btn', '.ds-chip', '.hab-btn', '.nav-tab'].forEach(s => assert.ok(minH(s) >= 44, s + ' tem ' + minH(s) + 'px'));
  assert.match(rule('.gym-val'), /font-size:\s*(?:1[6-9]|[2-9]\d)px/, 'campo com 16px ou mais: o iOS não dá zoom ao focar');
});

// ───────── Home de 5 segundos ─────────
appTest('Home: 4 blocos nesta ordem (estado do dia, ação de hoje, nutrição real, hábitos) e o resto recolhido', { now: THU, storage: { [KEY]: st() } }, async app => {
  const wrap = app.document.querySelector('#pg-home .hb-wrap');
  assert.deepStrictEqual([...wrap.children].map(c => c.id), ['hb-state', 'hb-action', 'h-nutrition', 'hb-habits']);
  assert.match(app.document.querySelector('#hb-state').textContent, /ESTADO DO DIA/);
  const act = app.document.querySelector('#hb-action');
  assert.match(act.textContent, /AÇÃO DE HOJE/); assert.match(act.textContent, /STAMINA · ZONA 2/);
  assert.match(act.querySelector('.act-main').textContent, /Começar stamina/);
  assert.match(act.querySelector('.act-sec').textContent, /Versão mínima \(10 a 20 min\)/);
  assert.match(act.textContent, /Hoje não dá/);
  assert.match(app.document.querySelector('#h-nutrition').textContent, /NUTRIÇÃO DE HOJE/);
  assert.match(app.document.querySelector('#h-nutrition').textContent, /kcal/);
  const more = app.document.getElementById('home-more');
  assert.strictEqual(more.tagName, 'DETAILS'); assert.strictEqual(more.open, false, 'o resto fica recolhido');
  // tudo que não é dos 4 blocos mora dentro de "Mais"
  const home = app.document.getElementById('pg-home');
  const loose = [...home.querySelectorAll('.card')].filter(c => !more.contains(c) && !wrap.contains(c) && c.offsetParent !== undefined && c.style.display !== 'none' && c.id !== 'h-cut');
  assert.strictEqual(loose.length, 0, 'cartões soltos fora dos blocos: ' + loose.map(c => c.id || c.className).join(','));
  assert.strictEqual(app.document.getElementById('h-name').tagName, 'H1');
  assert.match(app.document.getElementById('h-name').textContent, /RUI$/i);
  assert.doesNotMatch(app.document.getElementById('pg-home').innerHTML, /spotify|EWERTON/i);
  // dia de força: a ação é o treino
  app.setNow('2026-12-11T10:00:00'); app.ev('initHome()'); await app.tick(20);
  assert.match(app.document.querySelector('#hb-action').textContent, /FORÇA C/);
  assert.match(app.document.querySelector('#hb-action .act-main').textContent, /Começar treino/);
});

appTest('Home: no máximo 2 hábitos ativos, configuráveis; os demais ficam opcionais', { now: THU, storage: { [KEY]: st({ habits: ['water', 'sleep', 'steps', 'weight', 'xx'] }) } }, async app => {
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(habitsOn())')), ['water', 'sleep']);
  let cards = app.document.querySelectorAll('#hb-habits .hab:not(.hab-add)');
  assert.strictEqual(cards.length, 2);
  assert.strictEqual(app.document.querySelector('#hb-habits .hab-add'), null, 'com 2 hábitos não há botão de adicionar');
  // trocar o segundo por passos
  let p = app.ev('editHabit(1)'); await app.tick(30);
  assert.match(app.document.querySelector('.dlg-ov').textContent, /no máximo 2 hábitos/);
  pick(app, /Passos/); await p; await app.tick(20);
  assert.deepStrictEqual(app.stored(KEY).habits, ['water', 'steps']);
  // tirar um: sobra 1 e aparece "Adicionar hábito"; nenhum é obrigatório
  p = app.ev('editHabit(0)'); await app.tick(30); pick(app, /Tirar da Home/); await p; await app.tick(20);
  assert.deepStrictEqual(app.stored(KEY).habits, ['steps']);
  assert.ok(app.document.querySelector('#hb-habits .hab-add'));
  p = app.ev('editHabit(0)'); await app.tick(30); pick(app, /Tirar da Home/); await p; await app.tick(20);
  assert.deepStrictEqual(app.stored(KEY).habits, []);
  assert.strictEqual(app.document.querySelectorAll('#hb-habits .hab:not(.hab-add)').length, 0);
  // adicionar de volta nunca passa de 2
  for (const re of [/Água/, /Sono/]) { p = app.ev('editHabit(habitsOn().length)'); await app.tick(30); pick(app, re); await p; await app.tick(20); }
  app.ev(`D.habits.push('weight'); renderHomeBlocks()`);
  assert.strictEqual(app.document.querySelectorAll('#hb-habits .hab:not(.hab-add)').length, 2);
  // registrar água pelo hábito atualiza o bloco
  const before = app.ev('D.water||0');
  app.document.querySelector('#hb-habits .hab-btn').click(); await app.tick(20);
  assert.ok(app.ev('D.water') > before);
});

// ───────── Painel de Evolução ─────────
const day = n => { const d = new Date(2026, 11, 10, 12); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
appTest('Evolução: 1RM por exercício, volume com faixa e teto, Zona 2 por semana, peso com média de 7 dias e resumo em 1 tela', { now: THU, storage: { [KEY]: st({
  progLog: {
    'supino reto com halteres': [21, 14, 7, 1].map((n, i) => ({ date: day(n), ts: 1, n: 'Supino Reto com Halteres', load: 50 + i * 5, reps: [10, 10, 9], lo: 8, hi: 12, sets: 3 })),
    'leg press': [15, 8, 2].map(n => ({ date: day(n), ts: 1, n: 'Leg Press', load: 200, reps: [12, 12, 12], lo: 12, hi: 15, sets: 3 })),
  },
  volumeLog: [{ muscle: 'peito', sets: 22, date: day(1), ts: 1 }, { muscle: 'costas', sets: 12, date: day(2), ts: 1 }, { muscle: 'biceps', sets: 4, date: day(0), ts: 1 }],
  cardioLog: [{ date: day(1), mins: 25, kind: 'z2', ts: 1 }, { date: day(9), mins: 20, kind: 'z2', ts: 1 }, { date: day(8), mins: 20, kind: 'z2', ts: 1 }],
  weightLog: Array.from({ length: 10 }, (_, i) => ({ date: day(9 - i), lbs: 205 - i * 0.5, ts: 1 })),
  sleepLog: { [day(1)]: { h: 6 }, [day(0)]: { h: 6 } },
  workoutHistory: [{ date: day(1), ts: 1, done: 6, total: 6, complete: true }],
}) } }, async app => {
  app.ev(`goPage('history')`); await app.tick(40);
  assert.ok(app.document.getElementById('nav-history').getAttribute('aria-current'), 'aba Evolução marcada na navegação');
  const panel = app.document.getElementById('evo-panel');
  const cards = [...panel.querySelectorAll('.evo-card')];
  assert.deepStrictEqual(cards.map(c => c.getAttribute('aria-label')), ['Resumo da semana', 'Força', 'Volume semanal', 'Zona 2', 'Peso']);
  // resumo: 4 números + 3 partes
  const sum = cards[0];
  assert.strictEqual(sum.querySelectorAll('.evo-kpis > div').length, 4);
  assert.deepStrictEqual([...sum.querySelectorAll('.evo-h')].map(h => h.textContent), ['O que funcionou', 'Onde travou', '1 ajuste para a próxima semana']);
  assert.match(sum.textContent, /Força subindo em Supino Reto com Halteres/);
  assert.match(sum.textContent, /2 noites abaixo da meta de sono/);
  assert.strictEqual(sum.querySelectorAll('.evo-adj').length, 1, 'um ajuste só');
  assert.match(sum.querySelector('.evo-adj').textContent, /hora de dormir/);
  // 1RM: chips por exercício e gráfico acessível
  const chips = [...cards[1].querySelectorAll('.chip-btn')].map(c => c.textContent.trim());
  assert.deepStrictEqual(chips, ['Supino Reto com Halteres', 'Leg Press']);
  assert.match(cards[1].querySelector('svg').getAttribute('aria-label'), /1RM estimado de Supino Reto com Halteres: de 66\.7 para 86\.7 lb/);
  assert.match(cards[1].textContent, /Epley/);
  app.ev(`evoPickEx('leg press')`);
  assert.match(app.document.querySelector('#evo-panel [aria-label="Força"] svg').getAttribute('aria-label'), /Leg Press/);
  // volume: faixa útil e teto desenhados, status por grupo
  const vol = app.document.querySelector('#evo-panel [aria-label="Volume semanal"]');
  const rows = [...vol.querySelectorAll('.evo-row')].map(r => r.getAttribute('aria-label'));
  assert.match(rows[0], /Peito: 22 séries, acima do teto/); assert.match(rows[1], /Costas: 12 séries/); assert.match(rows[2], /Bíceps: 4 séries, abaixo da faixa/);
  assert.strictEqual(vol.querySelectorAll('.evo-band').length, 3); assert.strictEqual(vol.querySelectorAll('.evo-cap').length, 3);
  assert.match(vol.textContent, /10 a 20 séries/);
  // Zona 2: 8 semanas, com a meta
  const z2 = app.document.querySelector('#evo-panel [aria-label="Zona 2"]');
  assert.strictEqual(z2.querySelectorAll('.evo-bcol').length, 8);
  assert.match(z2.querySelector('.evo-bars').getAttribute('aria-label'), /últimas 8 semanas/);
  // ordem cronológica: a semana atual é a última barra (à direita), destacada, com os 25 min de ontem
  const cols = [...z2.querySelectorAll('.evo-bcol')];
  assert.ok(cols[7].classList.contains('cur')); assert.strictEqual(cols.filter(c => c.classList.contains('cur')).length, 1);
  assert.strictEqual(cols[7].querySelector('.evo-bv').textContent, '25');
  assert.strictEqual(cols[6].querySelector('.evo-bv').textContent, '40', 'a semana passada vem logo antes');
  assert.match(z2.querySelector('.evo-bars').getAttribute('aria-label'), /: 0, 0, 0, 0, 0, 0, 40, 25$/);
  assert.match(z2.textContent, /meta atual de 50 min/);
  // peso: média móvel de 7 dias
  const w = app.document.querySelector('#evo-panel [aria-label="Peso"]');
  assert.match(w.textContent, /média de 7 dias/); assert.match(w.querySelector('.evo-big').textContent, /202\.0/);
  assert.ok(w.querySelector('svg'));
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('Evolução: sem dados mostra estados vazios claros, sem erro', { now: THU, storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('history')`); await app.tick(40);
  const t = app.document.getElementById('evo-panel').textContent;
  assert.match(t, /depois de 2 sessões registradas/); assert.match(t, /Sem séries registradas nesta semana/); assert.match(t, /pelo menos 2 dias/);
  assert.match(t, /Você registrou a semana|Menos de 2 dias ativos/);
  assert.strictEqual(app.errors.length, 0);
});
