'use strict';
// Fases 2 e 3 — STAMINA (Zona 2 e condicionamento de baixo impacto) e TIMERS POR RELÓGIO.
const test = require('node:test');
const assert = require('node:assert');
const S = require('../core/stamina.js');
const T = require('../core/timers.js');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const MWF = { Mon: true, Wed: true, Fri: true };

// ───────── stamina: contas puras ─────────
test('stamina: encaixa a Zona 2 só em dia sem força e sempre deixa 1 dia de descanso total', () => {
  const p = S.staminaWeekPlan(MWF);
  assert.deepStrictEqual(p, { Mon: 'lift', Tue: 'z2', Wed: 'lift', Thu: 'z2', Fri: 'lift', Sat: 'z2', Sun: 'rest' });
  // nenhuma combinação de dias de força perde um dia de força nem fica sem descanso
  for (let mask = 0; mask < 128; mask++) {
    const str = {}; S.STAMINA_DAYS.forEach((d, i) => { if (mask & (1 << i)) str[d] = true; });
    [false, true].forEach(conditioning => {
      const plan = S.staminaWeekPlan(str, { conditioning });
      const vals = S.STAMINA_DAYS.map(d => plan[d]);
      S.STAMINA_DAYS.forEach(d => { if (str[d]) assert.strictEqual(plan[d], 'lift', 'força nunca é trocada'); else assert.notStrictEqual(plan[d], 'lift'); });
      const nLift = vals.filter(v => v === 'lift').length;
      if (nLift < 7) assert.ok(vals.includes('rest'), 'sempre sobra 1 descanso total (máscara ' + mask + ')');
      assert.ok(vals.filter(v => v === 'z2' || v === 'cond').length <= 3, 'no máximo 3 dias de stamina');
      assert.ok(vals.filter(v => v === 'cond').length <= (conditioning ? 1 : 0), 'condicionamento só se permitido, 1 por semana');
      S.STAMINA_DAYS.forEach((d, i) => { if (plan[d] === 'cond') assert.notStrictEqual(plan[S.STAMINA_DAYS[(i + 1) % 7]], 'lift', 'condicionamento nunca na véspera de força'); });
    });
  }
  // 6 dias de força: o único dia livre é descanso, sem stamina
  assert.strictEqual(S.staminaWeekPlan({ Mon: 1, Tue: 1, Wed: 1, Thu: 1, Fri: 1, Sat: 1 }).Sun, 'rest');
});

test('stamina: sessão de 20 a 40 min, sobe 5 min por semana cumprida e desce depois de 2 semanas parado', () => {
  assert.strictEqual(S.STAMINA_MIN, 20); assert.strictEqual(S.STAMINA_MAX, 40);
  assert.strictEqual(S.staminaSessionMins([], '2026-12-10'), 20);
  const wk = (mondayISO, mins) => [{ date: mondayISO, mins, kind: 'z2' }, { date: mondayISO.slice(0, 8) + String(Number(mondayISO.slice(8)) + 2).padStart(2, '0'), mins, kind: 'z2' }];
  // 1 semana com 2 sessões de 20 → 25
  assert.strictEqual(S.staminaSessionMins(wk('2026-11-30', 20), '2026-12-10'), 25);
  // 2 semanas cumpridas → 30
  assert.strictEqual(S.staminaSessionMins(wk('2026-11-23', 20).concat(wk('2026-11-30', 25)), '2026-12-10'), 30);
  // a semana corrente ainda não conta
  assert.strictEqual(S.staminaSessionMins(wk('2026-12-07', 20), '2026-12-10'), 20);
  // nunca passa de 40
  let log = [];
  for (let i = 0; i < 12; i++) { const d = new Date(2026, 5, 1 + 7 * i, 12); const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); log.push({ date: iso, mins: 90, kind: 'z2' }); }
  assert.strictEqual(S.staminaSessionMins(log, '2026-08-25'), 40);
  // subiu para 25 e ficou 2 semanas sem nada → volta para 20
  assert.strictEqual(S.staminaSessionMins(wk('2026-11-09', 20), '2026-12-10'), 20);
  for (const iso of ['2026-12-10', '2027-03-01']) { const m = S.staminaSessionMins(log, iso); assert.ok(m >= 20 && m <= 40); }
});

test('stamina de hoje: dia de força só oferece 10 min opcionais; versão mínima, recuperação baixa e descanso são respeitados', () => {
  const plan = S.staminaWeekPlan(MWF, { conditioning: true });
  const base = { plan, log: [], condAllowed: true };
  const thu = S.staminaToday(Object.assign({ todayISO: '2026-12-10' }, base));            // quinta
  assert.strictEqual(thu.kind, 'z2'); assert.strictEqual(thu.mins, 20); assert.match(thu.why, /conversar/);
  const wed = S.staminaToday(Object.assign({ todayISO: '2026-12-09' }, base));            // quarta: força
  assert.strictEqual(wed.kind, 'lift'); assert.strictEqual(wed.optional, true); assert.strictEqual(wed.mins, 10);
  const sun = S.staminaToday(Object.assign({ todayISO: '2026-12-13' }, base));
  assert.strictEqual(sun.kind, 'rest'); assert.strictEqual(sun.mins, 0);
  assert.strictEqual(S.staminaToday(Object.assign({ todayISO: '2026-12-10', mode: 'min' }, base)).mins, 10);
  assert.strictEqual(S.staminaToday(Object.assign({ todayISO: '2026-12-10', mode: 'rest' }, base)).kind, 'rest');
  // condicionamento cai no sábado (véspera de descanso); sem permissão ou com recuperação baixa vira Zona 2
  assert.strictEqual(plan.Sat, 'cond');
  const sat = S.staminaToday(Object.assign({ todayISO: '2026-12-12' }, base));
  assert.strictEqual(sat.kind, 'cond'); assert.match(sat.why, /Bike, elíptico ou remo/); assert.ok(sat.mins >= 15 && sat.mins <= 30);
  assert.strictEqual(S.staminaToday(Object.assign({ todayISO: '2026-12-12' }, base, { condAllowed: false })).kind, 'z2');
  assert.strictEqual(S.staminaToday(Object.assign({ todayISO: '2026-12-12', lowRecovery: true }, base)).kind, 'z2');
});

test('stamina: faixa de Zona 2 pela idade e minutos por semana separados por tipo', () => {
  assert.deepStrictEqual(S.zone2Range(40), { lo: 108, hi: 126, max: 180 });
  assert.strictEqual(S.zone2Range(5), null); assert.strictEqual(S.zone2Range(undefined), null);
  const log = [{ date: '2026-12-07', mins: 20, kind: 'z2' }, { date: '2026-12-09', mins: 18, kind: 'cond' }, { date: '2026-12-01', mins: 30, kind: 'z2' }, { date: 'x', mins: 9 }];
  const w = S.staminaWeeks(log, '2026-12-10', 2);
  assert.strictEqual(w.length, 2);
  assert.deepStrictEqual([w[0].start, w[0].z2, w[0].cond], ['2026-11-30', 30, 0]);
  assert.deepStrictEqual([w[1].start, w[1].z2, w[1].cond, w[1].total, w[1].sessions], ['2026-12-07', 20, 18, 38, 2]);
  assert.strictEqual(S.staminaWeekStart('2026-12-13'), '2026-12-07', 'domingo pertence à semana que começou na segunda');
});

// ───────── timers: contas puras ─────────
test('timers: tempo calculado pelo relógio, nunca por contagem de ticks', () => {
  assert.strictEqual(T.timerLeftMs(10000, 4000), 6000); assert.strictEqual(T.timerLeftMs(10000, 99999), 0);
  assert.strictEqual(T.timerClock(90000), '1:30'); assert.strictEqual(T.timerClock(500), '0:01'); assert.strictEqual(T.timerClock(0), '0:00');
  assert.strictEqual(T.timerClock(3725000), '1:02:05'); assert.strictEqual(T.timerClockUp(59999), '0:59');
  const rest = { endAt: 100000, totalMs: 90000 };
  assert.deepStrictEqual(T.restState(rest, 10000), { left: 90000, pct: 100, done: false });
  assert.deepStrictEqual(T.restState(rest, 55000), { left: 45000, pct: 50, done: false });
  // o aparelho dormiu 10 minutos: ao voltar, o descanso já acabou (não "continua de onde parou")
  assert.deepStrictEqual(T.restState(rest, 700000), { left: 0, pct: 0, done: true });
  assert.strictEqual(T.restState(null, 1), null);
});

test('timers: minutos parciais da stamina (30 s ou mais contam o minuto; teto de 180)', () => {
  assert.strictEqual(T.partialMinutes(0, 12 * 60000), 12);
  assert.strictEqual(T.partialMinutes(0, 12 * 60000 + 29000), 12); assert.strictEqual(T.partialMinutes(0, 12 * 60000 + 31000), 13);
  assert.strictEqual(T.partialMinutes(0, 20000), 0); assert.strictEqual(T.partialMinutes(5000, 1000), 0);
  assert.strictEqual(T.partialMinutes(0, 9 * 3600000), 180);
});

// ───────── no app ─────────
const NOW = '2026-12-10T10:00:00';      // quinta-feira: Zona 2 no plano padrão

appTest('stamina no app: cartão no Treino com a semana (força, Zona 2, descanso) e sem competir com os dias de força', { now: NOW, storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('workout')`); await app.tick(40);
  const card = app.document.querySelector('#stamina-card .st-card');
  assert.ok(card, 'cartão Stamina & Energia existe');
  assert.match(card.textContent, /STAMINA & ENERGIA/); assert.match(card.textContent, /Zona 2 · 20 min/);
  assert.match(card.textContent, /108 a 126 bpm/); assert.match(card.textContent, /conversar em frases inteiras/);
  const plan = JSON.parse(app.ev('JSON.stringify(staminaPlanNow())'));
  assert.deepStrictEqual(plan, { Mon: 'lift', Tue: 'z2', Wed: 'lift', Thu: 'z2', Fri: 'lift', Sat: 'z2', Sun: 'rest' });
  assert.strictEqual(card.querySelectorAll('.st-day').length, 7);
  assert.strictEqual(card.querySelectorAll('.st-day.st-lift').length, 3);
  // condicionamento é opt-in e fica bloqueado com condição cardíaca sem liberação
  assert.strictEqual(app.ev('staminaCondAllowed()'), false);
  app.ev('toggleStaminaCond()'); assert.strictEqual(app.ev('staminaCondAllowed()'), true);
  assert.strictEqual(app.ev('staminaPlanNow().Sat'), 'cond');
  app.ev(`D.userProfile.limitations = ['heart']; 1`);
  assert.strictEqual(app.ev('staminaCondAllowed()'), false);
  app.ev('renderStamina()');
  assert.match(app.document.querySelector('#stamina-card').textContent, /faixa de frequência que o seu médico passou/);
  // versão mínima do dia: 10 min
  app.ev(`D.userProfile.limitations = []; setDayState('travel','min')`); await app.tick(30);
  assert.strictEqual(app.ev('staminaInfo().mins'), 10);
});

appTest('timer de stamina: conta pelo relógio em segundo plano e encerrar antes da meta salva os minutos feitos', { now: NOW, storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('workout')`); await app.tick(30);
  app.ev(`startStaminaTimer(20,'z2','Zona 2')`); await app.tick(20);
  assert.strictEqual(app.ev('staminaRunning()'), true);
  assert.ok(app.stored(KEY).staminaRun.startAt > 0, 'o início fica salvo: recarregar o app não perde o cronômetro');
  assert.strictEqual(app.ev('workoutActive()'), true);
  // 12 min e 40 s com a aba congelada (nenhum tick roda): ao voltar, o relógio está certo
  app.advance(12 * 60000 + 40000);
  app.document.dispatchEvent(new app.window.Event('visibilitychange'));
  assert.strictEqual(app.document.querySelector('[data-stamina-clock]').textContent, '12:40');
  // iniciar de novo não cria um segundo cronômetro
  const startAt = app.ev('D.staminaRun.startAt'); app.ev(`startStaminaTimer(30,'z2','Zona 2')`);
  assert.strictEqual(app.ev('D.staminaRun.startAt'), startAt);
  const mins = app.ev('stopStaminaTimer()'); await app.tick(20);
  assert.strictEqual(mins, 13);
  const log = app.stored(KEY).cardioLog;
  assert.strictEqual(log.length, 1); assert.strictEqual(log[0].mins, 13); assert.strictEqual(log[0].kind, 'z2'); assert.strictEqual(log[0].date, '2026-12-10');
  assert.strictEqual(app.stored(KEY).staminaRun, null);
  assert.strictEqual(app.ev('activeDays(D, TODAY, 7).count'), 1, 'sessão parcial conta como dia ativo');
  // menos de 1 minuto não registra nada; descartar também não
  app.ev(`startStaminaTimer(20,'z2','Zona 2')`); app.advance(20000);
  assert.strictEqual(app.ev('stopStaminaTimer()'), 0);
  app.ev(`startStaminaTimer(20,'z2','Zona 2')`); app.advance(15 * 60000);
  assert.strictEqual(app.ev('stopStaminaTimer(true)'), 0);
  assert.strictEqual(app.stored(KEY).cardioLog.length, 1);
  // meia-noite no meio da sessão: os minutos vão para o dia em que ela começou
  app.setNow('2026-12-10T23:50:00'); app.ev(`startStaminaTimer(20,'z2','Zona 2')`); app.setNow('2026-12-11T00:15:00');
  app.ev('stopStaminaTimer()');
  const last = app.stored(KEY).cardioLog.pop();
  assert.strictEqual(last.mins, 25); assert.strictEqual(last.date, '2026-12-10');
});

appTest('timer de descanso: um só por vez, o novo limpa o anterior, e o tempo segue certo depois de segundo plano', { now: NOW, storage: { [KEY]: st() } }, async app => {
  app.ev(`startRestTimer('wo_Mon_ex_0_0', 90)`); await app.tick(20);
  const bar = app.document.getElementById('rest-float');
  assert.ok(bar && bar.classList.contains('show'), 'barra de descanso visível');
  assert.strictEqual(bar.getAttribute('role'), 'timer');
  assert.strictEqual(app.document.getElementById('rest-float-num').textContent, '1:30');
  assert.strictEqual(app.ev('restRunning()'), true); assert.strictEqual(app.ev('workoutActive()'), true);
  // 40 s em segundo plano, sem nenhum tick
  app.advance(40000); app.ev('timersResume()');
  assert.strictEqual(app.document.getElementById('rest-float-num').textContent, '0:50');
  app.ev('addRestTime(15)');
  assert.strictEqual(app.document.getElementById('rest-float-num').textContent, '1:05');
  // novo descanso: substitui o anterior (não ficam dois contando)
  app.ev(`startRestTimer('wo_Mon_ex_1_0', 60)`);
  assert.strictEqual(app.document.querySelectorAll('#rest-float').length, 1);
  assert.strictEqual(app.ev('_rest.ck'), 'wo_Mon_ex_1_0');
  assert.strictEqual(app.document.getElementById('rest-float-num').textContent, '1:00');
  // a tela apagou por 5 minutos: ao voltar o descanso já terminou
  app.advance(5 * 60000);
  app.document.dispatchEvent(new app.window.Event('visibilitychange'));
  assert.strictEqual(app.document.getElementById('rest-float-num').textContent, 'Vai!');
  assert.strictEqual(app.ev('restRunning()'), false);
  app.ev('stopRestTimer()');
  assert.ok(!app.document.getElementById('rest-float').classList.contains('show'));
  assert.strictEqual(app.ev('_rest'), null);
  // limites: nunca menos de 5 s nem mais de 15 min
  app.ev(`startRestTimer('x', 99999)`); assert.strictEqual(app.ev('_rest.totalMs'), 900000);
  app.ev(`startRestTimer('x', 1)`); assert.strictEqual(app.ev('_rest.totalMs'), 5000);
  app.ev('stopRestTimer()');
});

appTest('aviso sonoro: opcional, pela Web Audio API, e desligável', { now: NOW, storage: { [KEY]: st() }, beforeParse(w) {
  w.__osc = 0;
  w.AudioContext = function () {
    this.state = 'running'; this.currentTime = 0; this.destination = {};
    this.createOscillator = () => { w.__osc++; return { frequency: {}, connect() {}, start() {}, stop() {} }; };
    this.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} });
  };
} }, async app => {
  assert.strictEqual(app.ev('timerSoundOn()'), true);
  app.ev(`startRestTimer('wo_a', 5)`);            // o toque do usuário destrava o áudio
  app.advance(6000); app.ev('timersResume()');
  assert.strictEqual(app.ev('window.__osc'), 2, 'dois bipes no fim do descanso');
  app.ev('stopRestTimer()');
  app.ev('D.timerSound = true; toggleTimerSound()');
  assert.strictEqual(app.stored(KEY).timerSound, false);
  const before = app.ev('window.__osc');
  app.ev(`startRestTimer('wo_b', 5)`); app.advance(6000); app.ev('timersResume()');
  assert.strictEqual(app.ev('window.__osc'), before, 'com o aviso desligado não toca');
  app.ev('stopRestTimer()');
});

const NEWER = '<html><head><meta name="app-version" content="2099-01-01T00:00:00Z"></head></html>';
appTest('atualização: nunca mostra o banner durante treino ativo; mostra depois que o treino para', { now: NOW, storage: { [KEY]: st() },
  fetch: async url => (url.includes('?t=') ? { ok: true, text: async () => NEWER } : Promise.reject(new TypeError('offline'))) }, async app => {
  const visible = () => app.document.dispatchEvent(new app.window.Event('visibilitychange'));
  app.ev(`startRestTimer('wo_Mon_ex_0_0', 90)`);
  visible(); await app.tick(60);
  assert.strictEqual(app.document.getElementById('opusx-update-banner'), null, 'descansando entre séries: sem banner');
  app.ev('stopRestTimer()');
  app.ev(`startStaminaTimer(20,'z2','Zona 2')`);
  visible(); await app.tick(60);
  assert.strictEqual(app.document.getElementById('opusx-update-banner'), null, 'cronômetro de stamina rodando: sem banner');
  app.ev('stopStaminaTimer(true)');
  // série marcada há 5 minutos: o treino ainda está em andamento
  app.ev(`D.exDay = TODAY; D.seriesData = {wos_Mon_ex_0_s0:{reps:'10',load:'50',ts:Date.now()-5*60000}}; 1`);
  assert.strictEqual(app.ev('workoutActive()'), true);
  visible(); await app.tick(60);
  assert.strictEqual(app.document.getElementById('opusx-update-banner'), null);
  // 31 minutos sem marcar nada: treino parado, o aviso pode aparecer
  app.advance(31 * 60000);
  assert.strictEqual(app.ev('workoutActive()'), false);
  visible(); await app.tick(60);
  assert.ok(app.document.getElementById('opusx-update-banner'), 'com o treino parado o aviso aparece');
});
