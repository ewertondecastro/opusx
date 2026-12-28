// Desmarcar uma série (ou um exercício) vale para sempre: o sync não pode trazer a marca nem o registro de volta.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp, ROOT } = require('./harness');
const { makeCloud } = require('./nuvem');
const { mergeStates } = require('../core/merge.js');

const KEY = 'apex_v2_u1', DAY = '2026-12-10', NOW = DAY + 'T09:00:00';
const OLD = new Date('2026-12-08T09:00:00').getTime();
const base = extra => Object.assign({ onboarded: true, schemaVersion: 2, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'female', consent: { cloud: 1 }, lastSavedAt: new Date(DAY + 'T08:00:00').getTime() }, extra);
const past = { loadByName: { 'supino reto': { series: [{ reps: '10', load: '90', ts: OLD }], date: '2026-12-08', ts: OLD } }, prByName: { 'supino reto': { load: 90, ts: OLD, name: 'Supino reto', date: '2026-12-08' } } };

// Em máquina lenta o envio automático (3 s depois de salvar) pode estar em curso: aí o app põe o nosso na fila e devolve false
const idle = async app => { for (let i = 0; i < 1000 && app.ev('_cloudSyncing'); i++) await app.tick(10); };
// 60 s: a máquina do GitHub chega a ser 10 vezes mais lenta que a de casa
function cloudTest(name, storage, fn, timeout = 60000, semTela = false) {
  test(name, { timeout }, async () => {
    const c = await makeCloud(); c.skew = new Date(NOW).getTime() - Date.now();
    const apps = [];
    const open = async st => {
      const a = await loadApp({ now: NOW, user: c.user('u1'), fetch: c.fetch, storage: { [KEY]: st } }); apps.push(a);
      a.ev(`window._exKeyName = Object.assign(window._exKeyName || {}, { tst_ex_0: 'Supino reto' });
        ${semTela ? 'refreshDayViews = refreshUI = refreshWorkoutViews = () => {};' : ''}
        window.setTap = s => { woSeriesDone('wos_tst_ex_0_s' + s, 'tst_ex_0', s, 2, true, { reps: 8, load: 100 }); };`);
      return a;
    };
    try { await fn(await open(base(storage)), c, open); } finally { for (const a of apps) { await idle(a); a.close(); } }
  });
}
const sync = async app => {
  await idle(app);
  app.advance(1000); assert.strictEqual(await app.ev('pushToCloud()'), true); app.advance(1000);
};
const J = (app, code) => JSON.parse(app.ev(`JSON.stringify(${code}) || 'null'`));
const marks = app => Object.keys(J(app, 'D.exChecked')).filter(k => J(app, 'D.exChecked')[k]).sort();
const ALL = ['tst_ex_0', 'wos_tst_ex_0_s0', 'wos_tst_ex_0_s1'];
const noRecordToday = app => {
  const today = v => (v || []).filter(e => e.date === DAY);
  assert.deepStrictEqual(today(J(app, 'D.progLog && D.progLog["supino reto"]')), [], 'progressão');
  assert.deepStrictEqual(today(J(app, 'D.loadTrend && D.loadTrend["supino reto"]')), [], 'tendência');
  assert.deepStrictEqual(today(J(app, 'D.loadHistory && D.loadHistory.load_wo_tst_ex_0')), [], 'histórico de carga');
  assert.deepStrictEqual(today(J(app, 'D.volumeLog')), [], 'volume');
  assert.strictEqual(J(app, 'D.prByName["supino reto"].load'), 90, 'recorde volta ao anterior');
  assert.strictEqual(J(app, 'D.loadByName["supino reto"].date'), '2026-12-08', 'última carga volta à anterior');
};

cloudTest('um aparelho: série desmarcada continua desmarcada depois do sync, e o registro do dia também não volta', past, async (app, c, open) => {
  app.ev('setTap(0); setTap(1)');
  await sync(app);
  assert.deepStrictEqual(marks(app), ALL);
  app.ev('setTap(1)');
  await sync(app); await sync(app);
  assert.deepStrictEqual(marks(app), ['wos_tst_ex_0_s0']);
  noRecordToday(app);
  assert.ok(!c.latest().data.exChecked.wos_tst_ex_0_s1, 'a nuvem também ficou sem a marca');
  const n = c.count(); await sync(app); assert.strictEqual(c.count(), n, 'sem novidade não reenvia');
  const again = await open(app.stored(KEY));
  await sync(again);
  assert.deepStrictEqual(marks(again), ['wos_tst_ex_0_s0'], 'nem depois de reabrir');
});

cloudTest('dois aparelhos: desmarcar em um desmarca no outro, inclusive o registro', past, async (app, c, open) => {
  app.ev('setTap(0); setTap(1)');
  await sync(app);
  const b = await open(base(past));
  b.advance(5000);
  await sync(b);
  assert.deepStrictEqual(marks(b), ALL, 'o outro aparelho recebeu as marcas');
  b.ev('setTap(1)');
  await sync(b);
  app.advance(20000); app.ev('D.water = 8; save()');            // este aparelho salvou por último, com a marca antiga
  await sync(app);
  assert.deepStrictEqual(marks(app), ['wos_tst_ex_0_s0']);
  noRecordToday(app);
});

cloudTest('remarcar depois de desmarcar vale: a marca e o registro ficam', past, async app => {
  app.ev('setTap(0); setTap(1)'); await sync(app);
  app.ev('setTap(1)'); await sync(app);
  app.ev('setTap(1)'); await sync(app); await sync(app);
  assert.deepStrictEqual(marks(app), ALL);
  assert.strictEqual(J(app, 'D.progLog["supino reto"]').filter(e => e.date === DAY).length, 1);
  assert.strictEqual(J(app, 'D.prByName["supino reto"].load'), 100);
});

for (const [quem, adianta] of [['quem marcou', 'b'], ['quem desfez', 'a']]) {
  cloudTest('relógio adiantado em ' + quem + ': desfazer vale nos dois aparelhos, e refazer depois também', past, async (app, c, open) => {
    const b = await open(base(past));
    (adianta === 'b' ? b : app).advance(10 * 60 * 1000);
    b.ev('setTap(0); setTap(1)'); await sync(b);
    await sync(app); assert.deepStrictEqual(marks(app), ALL);
    app.ev('setTap(1)');
    for (const x of [app, b, app]) { await sync(x); assert.deepStrictEqual(marks(x), ['wos_tst_ex_0_s0']); noRecordToday(x); }
    b.ev('setTap(1)');                                          // o outro aparelho refaz
    for (const x of [b, app, b]) {
      await sync(x); assert.deepStrictEqual(marks(x), ALL);
      const hoje = v => (v || []).filter(e => e.date === DAY).length;
      assert.deepStrictEqual([hoje(J(x, 'D.progLog["supino reto"]')), hoje(J(x, 'D.loadTrend["supino reto"]')), hoje(J(x, 'D.loadHistory.load_wo_tst_ex_0')), hoje(J(x, 'D.volumeLog')), J(x, 'D.prByName["supino reto"].load'), J(x, 'D.loadByName["supino reto"].date')], [1, 1, 1, 1, 100, DAY]);
    }
    app.ev('setTap(1)');                                        // e desfaz de novo
    for (const x of [app, b, app]) { await sync(x); assert.deepStrictEqual(marks(x), ['wos_tst_ex_0_s0']); noRecordToday(x); }
  });
}
cloudTest('marca de versão antiga com relógio adiantado também pode ser desmarcada', {}, async (app, c) => {
  const ts = new Date(DAY + 'T09:10:00').getTime();
  await c.put(0, base({ exDay: DAY, exChecked: { wos_tst_ex_0_s0: true }, seriesData: { wos_tst_ex_0_s0: { reps: '8', load: '100', ts } } }));
  await sync(app); assert.deepStrictEqual(marks(app), ['wos_tst_ex_0_s0']);
  app.ev('setTap(0)'); await sync(app);
  assert.deepStrictEqual(marks(app), []);
});

const SITES = {
  'plano pronto': `toggleExCheck('Thu_ex_0', document.createElement('button'), 'x')`,
  'Início': `toggleExCheckHome('Thu_ex_1', document.createElement('button'))`,
  'plano próprio': `cuToggleEx('cu_7_ex_0', document.createElement('button'), 'x', 7)`,
  'exercício extra': `toggleExtraDone('Thu', 0)`,
};
for (const [nome, tap] of Object.entries(SITES)) {
  cloudTest('caixa do exercício (' + nome + '): desmarcada em um aparelho, não volta quando o outro salvou depois', { extraEx: { Thu: [{ name: 'Rosca', sets: 3, reps: '10' }] } }, async (app, c, open) => {
    app.ev(tap); await sync(app);
    assert.strictEqual(marks(app).length, 1);
    const b = await open(base()); b.advance(5000); await sync(b);
    b.ev(tap); assert.strictEqual(marks(b).length, 0); await sync(b);
    app.advance(20000); app.ev('D.water = 8; save()'); await sync(app);
    assert.deepStrictEqual(marks(app), []);
  });
}
cloudTest('remover exercício extra: a marca dele não volta para o próximo da lista', { extraEx: { Thu: [{ name: 'Rosca', sets: 3, reps: '10' }, { name: 'Prancha', sets: 3, reps: '10' }] } }, async app => {
  app.ev(`toggleExtraDone('Thu', 0)`); await sync(app);
  app.ev(`removeExtraEx('Thu', 0)`); await sync(app);
  assert.deepStrictEqual(marks(app), []);
});

test('junção: desmarcar em um lado e marcar outra série no outro lado, as duas ações valem', () => {
  const a = { lastSavedAt: 50, exDay: DAY, exChecked: {}, exCheckTs: { s0: 40 }, seriesData: { s0: { reps: '8', ts: 40 } } };
  const b = { lastSavedAt: 60, exDay: DAY, exChecked: { s0: true, s1: true }, exCheckTs: { s0: 10, s1: 55 }, seriesData: { s0: { reps: '8', ts: 10 } } };
  for (const m of [mergeStates(a, b), mergeStates(b, a)]) assert.deepStrictEqual(m.exChecked, { s1: true });
});
test('junção: marca feita por versão antiga do app (sem hora) não se perde', () => {
  const a = { lastSavedAt: 50, exDay: DAY, exChecked: { s0: true, x: true }, seriesData: { s0: { reps: '8', ts: 40 } } };
  const b = { lastSavedAt: 60, exDay: DAY, exChecked: {}, exCheckTs: { s0: 20 }, seriesData: {} };
  for (const m of [mergeStates(a, b), mergeStates(b, a)]) assert.deepStrictEqual(m.exChecked, { s0: true, x: true });
});
// ── Refeição, "Hoje não dá" e prontidão do dia: o mesmo desfazer ──
const DIA = {
  'refeição': { on: `toggleMealCheck('day0_meal0', null)`, off: `toggleMealCheck('day0_meal0', null)`, has: a => !!J(a, `mealsCheckedOn(TODAY).day0_meal0 || null`), extra: (a, on) => { assert.strictEqual(!!J(a, '(D.eatenLog||{})[TODAY] || null'), on, 'total do dia'); assert.strictEqual(J(a, 'consumedToday().kcal') > 0, on, 'calorias'); } },
  'Hoje não dá': { on: `setDayState('pain', 'rest')`, off: `clearDayState()`, has: a => !!J(a, 'dayStateToday()') },
  'prontidão': { on: `setReadiness('low')`, off: `clearReadiness()`, has: a => !!J(a, 'readinessToday()') },
};
for (const [nome, d] of Object.entries(DIA)) {
  const is = (a, on, msg = 'marcado?') => { assert.strictEqual(d.has(a), on, msg); if (d.extra) d.extra(a, on); };
  cloudTest(nome + ': desfeito continua desfeito com um aparelho só, e refazer vale', {}, async (app, c, open) => {
    app.ev(d.on); await sync(app); is(app, true);
    app.ev(d.off); await sync(app); await sync(app); is(app, false, 'não volta');
    const n = c.count(); await sync(app); assert.strictEqual(c.count(), n, 'sem novidade não reenvia');
    const again = await open(app.stored(KEY)); await sync(again); is(again, false, 'nem depois de reabrir');
    app.ev(d.on); await sync(app); await sync(app); is(app, true, 'refazer vale');
  }, 60000, true);   // só os dados: a tela destes botões é testada em fase2-aderencia
  for (const quem of ['quem marcou', 'quem desfez']) {
    cloudTest(nome + ': vale nos dois aparelhos com o relógio adiantado em ' + quem, {}, async (app, c, open) => {
      const b = await open(base()); (quem === 'quem marcou' ? b : app).advance(10 * 60 * 1000);
      b.ev(d.on); await sync(b); await sync(app); is(app, true);
      app.ev(d.off); await sync(app); app.advance(1000);
      b.advance(5000); b.ev('D.water = 8; save()');             // o outro salva por último, ainda com a marca antiga
      for (const x of [b, app]) { await sync(x); is(x, false); }
      b.ev(d.on); for (const x of [b, app, b]) { await sync(x); is(x, true); }
      app.ev(d.off); for (const x of [app, b, app]) { await sync(x); is(x, false); }
    }, 60000, true);
  }
}
cloudTest('refeições marcadas em aparelhos diferentes se somam, também no total do dia', {}, async (app, c, open) => {
  const b = await open(base());
  app.ev(`toggleMealCheck('day0_meal0', null)`); b.ev(`toggleMealCheck('day0_meal1', null)`);
  await sync(app); await sync(b); await sync(app);
  for (const x of [app, b]) {
    assert.deepStrictEqual(Object.keys(J(x, 'mealsCheckedOn(TODAY)')).sort(), ['day0_meal0', 'day0_meal1']);
    assert.strictEqual(J(x, 'D.eatenLog[TODAY].kcal'), J(x, 'consumedToday().kcal'));
  }
});
for (const adianta of ['nenhum', 'primeiro', 'segundo']) {
  cloudTest('cada aparelho desmarca uma refeição: não sobra caloria (relógio adiantado: ' + adianta + ')', {}, async (app, c, open) => {
    const b = await open(base());
    if (adianta !== 'nenhum') (adianta === 'primeiro' ? app : b).advance(10 * 60 * 1000);
    app.ev(`toggleMealCheck('day0_meal0', null); toggleMealCheck('day0_meal1', null)`);
    await sync(app); await sync(b); assert.strictEqual(Object.keys(J(b, 'mealsCheckedOn(TODAY)')).length, 2);
    app.ev(`toggleMealCheck('day0_meal0', null)`); b.ev(`toggleMealCheck('day0_meal1', null)`);
    for (const x of [app, b, app]) await sync(x);
    for (const x of [app, b]) { assert.deepStrictEqual(J(x, 'mealsCheckedOn(TODAY)'), {}); assert.strictEqual(J(x, 'consumedToday().kcal'), 0); assert.strictEqual(J(x, 'D.eatenLog[TODAY] || null'), null); }
    b.ev(`toggleMealCheck('day0_meal1', null)`); for (const x of [b, app]) await sync(x);
    assert.ok(J(app, 'consumedToday().kcal') > 0, 'marcar de novo volta a contar');
    assert.strictEqual(J(app, 'consumedToday().kcal'), J(b, 'consumedToday().kcal'));
  });
}
cloudTest('trocar de dieta em um aparelho enquanto o outro desmarca uma refeição: só a desmarcada sai da conta', {}, async (app, c, open) => {
  const b = await open(base());
  app.ev(`toggleMealCheck('day0_meal0', null); toggleMealCheck('day0_meal1', null)`); await sync(app); await sync(b);
  const kcal = J(app, 'mealsCheckedOn(TODAY).day0_meal0.kcal');
  await app.ev(`switchDietType('keto')`); b.advance(5000); b.ev(`toggleMealCheck('day0_meal1', null)`);
  for (const x of [app, b, app]) await sync(x);
  for (const x of [app, b]) assert.strictEqual(J(x, 'consumedToday().kcal'), kcal);
});
cloudTest('trocar de dieta: as marcações do plano anterior não voltam, o que foi comido continua contado', {}, async app => {
  app.ev(`toggleMealCheck('day0_meal0', null)`); await sync(app);
  const kcal = J(app, 'consumedToday().kcal');
  const outra = J(app, `Object.keys(NUT_PLANS || {}).find(k => k !== D.dietType && k !== 'carnivore') || null`) || 'keto';
  await app.ev(`switchDietType('${outra}')`); await sync(app); await sync(app);
  assert.deepStrictEqual(J(app, 'mealsCheckedOn(TODAY)'), {});
  assert.strictEqual(J(app, 'consumedToday().kcal'), kcal);
  app.ev(`toggleMealCheck('day0_meal0', null)`); await sync(app);
  assert.deepStrictEqual(Object.keys(J(app, 'mealsCheckedOn(TODAY)')), ['day0_meal0'], 'marcar no plano novo vale');
});
// As marcações duram 14 dias e o total do dia, 120: quando elas saem, o histórico tem de ficar igual
const DIAS = 86400000;
const later = async (c, apps, n) => { c.skew += n * DIAS; for (const x of apps) { x.advance(n * DIAS); x.ev('checkDayRollover({ silent: true })'); assert.deepStrictEqual(J(x, `mealsCheckedOn('${DAY}')`), {}, 'marcações antigas saíram'); } };
const kcalOf = (x, d = DAY) => J(x, `consumedOn('${d}').kcal`);
cloudTest('histórico de comida: dia com refeição desmarcada continua com o total depois de 15 dias, nos dois aparelhos', {}, async (app, c, open) => {
  const b = await open(base());
  app.ev(`toggleMealCheck('day0_meal0', null); toggleMealCheck('day0_meal1', null)`); await sync(app); await sync(b);
  app.ev(`toggleMealCheck('day0_meal0', null)`); b.ev(`toggleMealCheck('day0_meal2', null)`);
  for (const x of [app, b, app]) await sync(x);
  const kcal = kcalOf(app); assert.ok(kcal > 0); assert.strictEqual(kcalOf(b), kcal);
  await later(c, [app, b], 15);
  for (const x of [app, b, app]) { await sync(x); assert.strictEqual(kcalOf(x), kcal); }
});
cloudTest('histórico de comida: trocar de dieta e desmarcar no plano novo também preserva o dia depois de 15 dias', {}, async (app, c) => {
  app.ev(`toggleMealCheck('day0_meal0', null)`); await sync(app);
  await app.ev(`switchDietType('keto')`); await sync(app);
  app.ev(`toggleMealCheck('day0_meal1', null); toggleMealCheck('day0_meal2', null); toggleMealCheck('day0_meal1', null)`); await sync(app);
  const kcal = kcalOf(app); assert.ok(kcal > 0);
  await later(c, [app], 15); await sync(app); await sync(app);
  assert.strictEqual(kcalOf(app), kcal);
});
cloudTest('histórico de comida: aparelho que ficou 15 dias sem sincronizar não perde nem apaga o que foi comido', {}, async (app, c, open) => {
  const b = await open(base());
  app.ev(`toggleMealCheck('day0_meal0', null); toggleMealCheck('day0_meal2', null); toggleMealCheck('day0_meal2', null)`);
  b.ev(`toggleMealCheck('day0_meal1', null)`); const kcal = kcalOf(app) + kcalOf(b);
  await later(c, [app, b], 15);
  for (const x of [app, b, app]) await sync(x);
  for (const x of [app, b]) assert.strictEqual(kcalOf(x), kcal);
});
cloudTest('histórico de comida: zerar o dia em um aparelho não apaga a refeição que o outro marcou sem sincronizar', {}, async (app, c, open) => {
  const b = await open(base());
  b.ev(`toggleMealCheck('day0_meal1', null)`); const kcal = kcalOf(b);
  app.advance(60000); app.ev(`toggleMealCheck('day0_meal0', null); toggleMealCheck('day0_meal0', null)`); assert.strictEqual(kcalOf(app), 0);
  await later(c, [app, b], 15);
  for (const x of [app, b, app]) await sync(x);
  for (const x of [app, b]) assert.strictEqual(kcalOf(x), kcal);
});
cloudTest('trocar de dieta: refeição antiga já substituída não volta por um terceiro aparelho atrasado', {}, async (app, c, open) => {
  app.ev(`toggleMealCheck('day0_meal0', null)`); await sync(app);
  await app.ev(`switchDietType('keto')`); await sync(app);
  const b = await open(app.stored(KEY)), velho = await open(app.stored(KEY));
  assert.ok(kcalOf(velho) > 0, 'enquanto nada novo é marcado, o que foi comido conta');
  app.ev(`toggleMealCheck('day0_meal1', null); toggleMealCheck('day0_meal2', null)`); await sync(app); await sync(b);
  app.ev(`toggleMealCheck('day0_meal1', null)`); b.ev(`toggleMealCheck('day0_meal2', null)`);
  for (const x of [app, b, app]) await sync(x);
  assert.strictEqual(kcalOf(app), 0);
  velho.advance(60000); velho.ev('D.water = 8; save()');
  for (const x of [velho, app, b]) { await sync(x); assert.strictEqual(kcalOf(x), 0); }
});
test('junção: total de um dia antigo sem as refeições (versão antiga) nunca é apagado por algo desfeito naquele dia', () => {
  const a = { lastSavedAt: 5, eatenLog: { [DAY]: { kcal: 900, prot: 80 } } }, b = { lastSavedAt: 9, tomb: { ['mealChecked:' + DAY + '|m0']: Date.now() } };
  for (const m of [mergeStates(a, b), mergeStates(b, a)]) assert.deepStrictEqual(m.eatenLog, a.eatenLog);
});
test('junção: dado de versão antiga (sem hora) de refeição, estado do dia e prontidão não se perde', () => {
  const a = { lastSavedAt: 5, mealChecked: { [DAY]: { m0: true } }, eatenLog: { [DAY]: { kcal: 300, prot: 20 } }, dayState: { [DAY]: { state: 'pain', mode: 'min', ts: 3 } }, readiness: { [DAY]: 'low' } };
  const b = { lastSavedAt: 9 };
  for (const m of [mergeStates(a, b), mergeStates(b, a)]) for (const k of ['mealChecked', 'eatenLog', 'dayState', 'readiness']) assert.deepStrictEqual(m[k], a[k], k);
});

test('toda marcação passa por setExCheck: escrever direto em D.exChecked perde a hora da mudança', () => {
  const bad = [];
  for (const dir of ['core', 'ui']) for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (f === 'state.js') continue;
    fs.readFileSync(path.join(ROOT, dir, f), 'utf8').split('\n').forEach((l, i) => { if (/D\.exChecked\[[^\]]+\]\s*=(?!=)|delete D\.exChecked\[/.test(l)) bad.push(f + ':' + (i + 1)); });
  }
  assert.deepStrictEqual(bad, []);
});

// Referência: dois aparelhos que sincronizam a cada ação têm de mostrar o mesmo que um aparelho só, sem nuvem.
// Um terceiro, atrasado, entra de vez em quando com dados velhos e não pode mudar nada. Relógios diferentes.
const VIEW = `(() => { const t = v => (v || []).filter(e => e.date === TODAY), k = 'supino reto'; return {
  marcas: Object.keys(D.exChecked).filter(x => D.exChecked[x]).sort(),
  cargas: t((D.loadHistory || {}).load_wo_tst_ex_0).map(e => e.series.map(s => s.load + 'x' + s.reps)), prog: t((D.progLog || {})[k]).map(e => [e.load, e.reps]), tend: t((D.loadTrend || {})[k]).map(e => e.load), vol: t(D.volumeLog).map(e => e.sets),
  recorde: ((D.prByName || {})[k] || {}).load, ultima: (((D.loadByName || {})[k] || {}).series || []).map(s => s.load),
  refeicoes: Object.keys(mealsCheckedOn(TODAY)).sort(), kcal: consumedToday().kcal, dia: (dayStateToday() || {}).state || null, pronto: readinessToday() }; })()`;
for (const semente of (process.env.SEMENTES || '8,144').split(',').map(Number)) {
  cloudTest('referência: vários aparelhos dão o mesmo resultado que um só (sorteio ' + semente + ')', past, async (a, c, open) => {
    let s = semente; const r = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
    const b = await open(base(past)), velho = await open(base(past));
    const so = await loadApp({ now: NOW, user: c.user('u9'), storage: { apex_v2_u9: base(Object.assign({}, past, { consent: {} })) } });
    try {
      so.ev(`window._exKeyName = Object.assign(window._exKeyName || {}, { tst_ex_0: 'Supino reto' });`);
      for (const x of [a, b, velho]) x.advance(r(3) * 10 * 60 * 1000);
      // cardápio fixo: qual dieta está ativa é configuração (vale quem salvou por último pelo relógio), não é o que se testa aqui
      // sem redesenhar a tela: aqui só importam os dados, e o jsdom gasta quase todo o tempo nisso
      for (const x of [a, b, velho, so]) x.ev('getNutPlan = () => NUT_PLANS.balanced; refreshDayViews = refreshUI = renderNutDay = () => {};');
      const feito = [];
      for (let i = 0; i < 14; i++) {
        const load = 80 + 10 * r(5), acao = [
          `woSeriesDone('wos_tst_ex_0_s${r(2)}', 'tst_ex_0', ${r(2)}, 2, true, { reps: 8, load: ${load} })`,
          `woSeriesDone('wos_tst_ex_0_s0', 'tst_ex_0', 0, 2, true, { reps: 8, load: ${load} })`, `woSeriesDone('wos_tst_ex_0_s1', 'tst_ex_0', 1, 2, true, { reps: 8, load: ${load} })`,
          `toggleMealCheck('day0_meal${r(3)}', null)`, `toggleMealCheck('day0_meal${r(3)}', null)`, `switchDietType('${['keto', 'paleo', 'balanced'][r(3)]}')`,
          `setDayState('${['pain', 'sick'][r(2)]}', 'min')`, `clearDayState()`, `setReadiness('${['low', 'high'][r(2)]}')`, `clearReadiness()`][r(10)];
        const x = [a, b][r(2)]; feito.push((x === a ? 'A ' : 'B ') + acao);
        await sync(x); await x.ev(acao); await so.ev(acao); await sync(x);
        assert.deepStrictEqual(J(x, VIEW), J(so, VIEW), feito.join('\n'));
        if (r(4) === 0) { feito.push('atrasado sincroniza'); velho.ev('D.water = ' + i + '; save()'); await sync(velho); assert.deepStrictEqual(J(velho, VIEW), J(so, VIEW), feito.join('\n')); }
      }
    } finally { so.close(); }
  }, 60000);
}
