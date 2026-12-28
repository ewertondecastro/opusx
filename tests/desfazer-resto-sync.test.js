// Aquecimento, preferência por exercício, metas de caloria e proteína, horas de sono, lista de compras e 6-DAY CUT: desfazer vale em todos os aparelhos.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');
const { makeCloud } = require('./nuvem');
const { mergeStates } = require('../core/merge.js');

const KEY = 'apex_v2_u1', DAY = '2026-12-10', NOW = DAY + 'T09:00:00', MIN = 60000;
const base = extra => Object.assign({ onboarded: true, schemaVersion: 2, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'female', consent: { cloud: 1 }, lastSavedAt: new Date(DAY + 'T08:00:00').getTime() }, extra);
const idle = async app => { for (let i = 0; i < 1000 && app.ev('_cloudSyncing'); i++) await app.tick(10); };
const sync = async app => { await idle(app); app.advance(1000); assert.strictEqual(await app.ev('pushToCloud()'), true); app.advance(1000); };
// cada aparelho começa a contar o tempo quando termina de carregar: em máquina lenta isso dá segundos de diferença
const mesmaHora = apps => { const t = apps.map(x => x.ev('Date.now()')), m = Math.max(...t); apps.forEach((x, i) => x.advance(m - t[i])); };
const J = (app, code) => JSON.parse(app.ev(`JSON.stringify(${code}) || 'null'`));
// dois aparelhos com os mesmos dados; `adiantado` minutos a mais no relógio do segundo
function dois(name, storage, fn) {
  for (const adiantado of [0, 10]) test(name + (adiantado ? ' (relógio do outro adiantado)' : ''), { timeout: 60000 }, async () => {
    const c = await makeCloud(); c.skew = new Date(NOW).getTime() - Date.now();
    const apps = [];
    const open = async st => { const a = await loadApp({ now: NOW, user: c.user('u1'), fetch: c.fetch, storage: { [KEY]: st } }); apps.push(a); a.ev('uiConfirm = async () => true; refreshDayViews = refreshUI = refreshWorkoutViews = () => {};'); return a; };
    try {
      const a = await open(base(storage)), b = await open(base(storage));
      b.advance(adiantado * MIN);
      await fn(a, b, open);
    } finally { for (const x of apps) { await idle(x); x.close(); } }
  });
}
const ask = (app, fn, v) => app.ev(`(async () => { uiPrompt = async () => ${JSON.stringify(v)}; await ${fn}(); })()`);
// marca em B, os dois recebem; A desfaz; B, atrasado, ainda salva outra coisa por último
async function desfaz(a, b, poe, tira, ver, com, sem) {
  await poe(b); await sync(b); await sync(a);
  assert.deepStrictEqual(J(a, ver), com, 'o outro aparelho recebeu');
  await tira(a); assert.deepStrictEqual(J(a, ver), sem);
  await sync(a); assert.deepStrictEqual(J(a, ver), sem, 'não volta no próprio aparelho');
  b.advance(2 * MIN); b.ev('D.water = 8; save()');
  for (const x of [b, a]) { await sync(x); assert.deepStrictEqual(J(x, ver), sem, 'desfeito nos dois'); }
  await poe(b);
  for (const x of [b, a]) { await sync(x); assert.deepStrictEqual(J(x, ver), com, 'dá para fazer de novo'); }
}
const toque = code => app => app.ev(code);

dois('aquecimento desmarcado não volta', {}, (a, b) => desfaz(a, b, toque(`toggleWarmup('t1')`), toque(`toggleWarmup('t1')`), `warmupDone('t1')`, true, false));
dois('preferência por exercício removida não volta', {}, (a, b) => desfaz(a, b, toque(`setExPref('Supino%20reto','more')`), toque(`setExPref('Supino%20reto','more')`), `Object.values(D.exPref || {}).map(x => x.p)`, ['more'], []));
dois('meta de calorias apagada não volta', {}, (a, b) => desfaz(a, b, x => ask(x, 'editCalGoal', '2000'), x => ask(x, 'editCalGoal', ''), 'D.calGoal || null', 2000, null));
dois('meta de proteína apagada não volta', {}, (a, b) => desfaz(a, b, x => ask(x, 'editProteinGoal', '150'), x => ask(x, 'editProteinGoal', ''), 'D.proteinGoal || null', 150, null));
dois('entrar na Carnívora apaga as metas digitadas nos dois aparelhos', { calGoal: 2000, proteinGoal: 150 }, async (a, b) => {
  await sync(b); await sync(a);
  await a.ev(`switchDietType('carnivore')`);
  await sync(a); b.advance(2 * MIN); b.ev('D.water = 8; save()');
  for (const x of [b, a]) { await sync(x); assert.deepStrictEqual(J(x, '[D.calGoal || null, D.proteinGoal || null]'), [null, null]); }
});
dois('horas de sono apagadas não voltam, e a qualidade do sono fica', { sleepLog: { [DAY]: { q: 3 }, '2026-12-09': { h: 6, q: 2 } } }, async (a, b) => {
  await desfaz(a, b, toque(`logSleepToday('7,5')`), toque(`logSleepToday('')`), `D.sleepLog[TODAY].h || null`, 7.5, null);
  b.ev(`logSleepH('8')`); await sync(b); await sync(a); assert.strictEqual(J(a, 'D.sleepLog[TODAY].h'), 8);
  a.ev(`logSleepH('')`); await sync(a); await sync(b);
  for (const x of [a, b]) { assert.strictEqual(J(x, 'D.sleepLog[TODAY].h || null'), null); assert.strictEqual(J(x, 'D.sleepLog[TODAY].q'), 3); assert.deepStrictEqual(J(x, `D.sleepLog['2026-12-09']`), { h: 6, q: 2 }); }
});

const MEU = { active: true, sessions: [{ id: 1, name: 'Meu treino', focus: '', exercises: [{ name: 'Remada', sets: 3, reps: '10' }] }], schedule: { Thu: 1 } };
const inicia = app => app.ev(`renderCutPage(); document.getElementById('cut-w0').value = '180'; cutStart()`);
const treinos = 'D.customPlan.sessions.map(s => s.name)';
dois('"Apagar tudo do 6-DAY CUT" não volta e devolve o plano de treino nos dois aparelhos', { customPlan: MEU }, async (a, b) => {
  inicia(a); assert.ok(J(a, 'D.cut.planInstalled'));
  await sync(a); const doCut = J(a, treinos); assert.ok(!doCut.includes('Meu treino'));
  // o outro aparelho recebe o cut inteiro
  const st = a.stored(KEY); b.ev(`_replaceState(fillDefaults(${JSON.stringify(st)}))`); await sync(b);
  assert.deepStrictEqual(J(b, treinos), doCut);
  await a.ev('cutReset()'); assert.strictEqual(J(a, 'D.cut || null'), null);
  await sync(a);
  b.advance(2 * MIN); b.ev('D.water = 8; save()');
  for (const x of [b, a, b]) { await sync(x); assert.strictEqual(J(x, 'D.cut || null'), null); assert.deepStrictEqual(J(x, treinos), ['Meu treino'], 'plano de antes'); }
  inicia(a); const id = J(a, 'D.cut.startedAt');
  await sync(a); assert.strictEqual(J(a, 'D.cut && D.cut.startedAt'), id, 'dá para começar outro cut');
  await sync(b); assert.strictEqual(J(b, 'D.cut && D.cut.startedAt'), id);
});

const compra = i => app => app.ev(`renderShoppingList(); document.querySelectorAll('#shop-list .shop-check')[${i}].click()`);
dois('item desmarcado na lista de compras não volta marcado', {}, (a, b) => desfaz(a, b, compra(0), compra(0), `Object.values(D.shopChecked).filter(Boolean).length`, 1, 0));
dois('lista de compras: itens marcados em aparelhos diferentes ficam os dois', {}, async (a, b) => {
  compra(0)(a); compra(1)(b);
  for (const x of [a, b, a]) await sync(x);
  for (const x of [a, b]) assert.strictEqual(J(x, `Object.values(D.shopChecked).filter(Boolean).length`), 2);
});
dois('"Encerrar" o 6-DAY CUT vale nos dois aparelhos, devolve o plano de treino e guarda os registros', { customPlan: MEU }, async (a, b) => {
  inicia(a); await sync(a);
  b.ev(`_replaceState(fillDefaults(${JSON.stringify(a.stored(KEY))}))`); await sync(b);
  a.ev(`cutSetNum(TODAY, 'steps', '9000')`); await a.ev('cutStop()'); const em = J(a, 'D.cut.stoppedAt'); await sync(a);
  b.advance(2 * MIN); b.ev(`cutSetNum(TODAY, 'waterOz', '80')`);          // atrasado: ainda no cut, registra algo e salva por último
  for (const x of [b, a, b]) {
    await sync(x);
    assert.deepStrictEqual(J(x, '[D.cut.stopped, D.cut.stoppedAt, D.cut.planInstalled]'), [true, em, false]);
    assert.deepStrictEqual(J(x, treinos), ['Meu treino']);
    assert.deepStrictEqual(J(x, '[D.cut.log[TODAY].steps, D.cut.log[TODAY].waterOz]'), [9000, 80], 'registros dos dois');
  }
  await b.ev('cutReset()'); inicia(b); await sync(b); await sync(a);
  for (const x of [a, b]) assert.strictEqual(J(x, 'D.cut.stopped'), false, 'dá para começar outro');
});

// Registros do cut feitos nos dois aparelhos sem sincronizar; um (ou os dois) encerra. No fim, tudo igual a um aparelho só que fez
// as mesmas coisas na mesma ordem: nada some e, no mesmo campo, vale o mais recente.
const CUT = `(() => { const l = Object.assign({}, D.cut.log[TODAY]), on = m => Object.keys(m || {}).filter(k => m[k]).sort(); delete l.mealVals;
  return Object.assign(Object.fromEntries(Object.keys(l).sort().map(k => [k, l[k]])), { meals: on(l.meals), sym: on(l.sym), parado: D.cut.stopped, base: [D.cut.baseline.weightLbs, D.cut.baseline.waist], fim: [D.cut.finalWeightLbs || 0, D.cut.finalWaist || 0] }); })()`;
for (const semente of (process.env.SEMENTES || '3,9').split(',').map(Number)) {
  test('encerrar o cut não perde registro de nenhum aparelho (sorteio ' + semente + ')', { timeout: 60000 }, async () => {
    let s = semente; const r = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
    const c = await makeCloud(); c.skew = new Date(NOW).getTime() - Date.now();
    const apps = [], abre = async (u, st) => { const x = await loadApp({ now: NOW, user: c.user(u), fetch: c.fetch, storage: { ['apex_v2_' + u]: st } }); apps.push(x); x.ev('uiConfirm = async () => true; refreshDayViews = refreshUI = refreshWorkoutViews = () => {};'); return x; };
    try {
      const a = await abre('u1', base({ customPlan: MEU })); inicia(a);
      const st = a.stored(KEY), b = await abre('u1', st), so = await abre('u9', Object.assign({}, st, { consent: {} }));
      for (const x of apps) x.ev('window._render = renderCutPage; renderCutPage = () => {}; scheduleCloudSync = () => {};');
      const campo = (id, v) => `(() => { let e = document.getElementById('${id}'); if (!e) { e = document.createElement('input'); e.id = '${id}'; document.body.appendChild(e); } e.value = '${v}'; })()`;
      const feito = [], parou = { A: false, B: false };
      for (let i = 0; i < 30; i++) {
        const n = 1 + r(9), q = r(2) ? 'A' : 'B';
        const acao = [`cutSetNum(TODAY, '${['steps', 'waterOz', 'kcal', 'prot'][r(4)]}', '${r(5) ? n * 100 : ''}')`, `cutSetScale(TODAY, 'hunger', ${1 + r(3)})`, `cutToggleMeal(TODAY, ${r(3)})`, `cutToggleMeal(TODAY, ${r(3)})`,
          `cutToggleLift(TODAY)`, `cutToggleSymptom(TODAY, '${['peito', 'tontura'][r(2)]}')`, campo('cut-w-' + DAY, 170 + n) + `; cutLogWeight(TODAY)`, campo('cut-waist-' + DAY, 30 + n) + `; cutLogWaist(TODAY)`,
          campo('cut-final-w', 160 + n) + `; cutSaveFinalWeight()`, campo('cut-final-waist', 28 + n) + `; cutSaveFinalWaist()`, 'cutStop()'][r(11)];
        if (acao === 'cutStop()') parou[q] = true;
        feito.push(q + ' ' + acao);
        mesmaHora(apps); for (const x of apps) x.advance(1000);
        const x = q === 'A' ? a : b;
        for (const y of [x, so]) await y.ev(acao);
        // botões que alternam: vale o que ficou na tela de quem tocou, mesmo que este aparelho partisse de outro estado
        const botoes = '(l => [l.hunger || 0, l.lift || 0, [0, 1, 2].map(k => !!(l.meals || {})[k]), !!(l.sym || {}).peito, !!(l.sym || {}).tontura])(D.cut.log[TODAY] || {})';
        const alvo = /Toggle(Meal|Symptom)\(TODAY, '?(\w+)|ToggleLift|SetScale/.exec(acao);
        const val = y => { const v = J(y, botoes); return !alvo ? 0 : alvo[1] === 'Meal' ? v[2][alvo[2]] : alvo[1] ? v[alvo[2] === 'peito' ? 3 : 4] : /Lift/.test(alvo[0]) ? v[1] : v[0]; };
        if (val(so) !== val(x)) await so.ev(acao);
      }
      if (!parou.A && !parou.B) { for (const x of apps) x.advance(1000); await a.ev('cutStop()'); await so.ev('cutStop()'); feito.push('A cutStop()'); }
      for (const x of [a, b, a, b]) await sync(x);
      for (const x of [a, b]) { assert.deepStrictEqual(J(x, CUT), J(so, CUT), feito.join('\n')); assert.deepStrictEqual(J(x, treinos), ['Meu treino']); }
    } finally { for (const x of apps) { await idle(x); x.close(); } }
  });
}

// Cut começado em versão antiga: as refeições já marcadas não têm hora nem valor guardado. O total do dia tem de somar as dos dois.
for (const [caso, velhos] of [['os dois na versão antiga', 'ab'], ['só quem encerrou', 'a'], ['só o outro', 'b']]) for (const ultimo of ['quem encerrou', 'o outro']) {
  test('encerrar um cut já existente soma as refeições dos dois aparelhos: ' + caso + ' marcou antes, ' + ultimo + ' salvou por último', { timeout: 60000 }, async () => {
    const app = await loadApp({ now: NOW, storage: { [KEY]: base({ consent: {} }) } });
    try {
      inicia(app); app.ev(`cutSetNum('2026-12-09', 'steps', '100')`);
      const comum = J(app, 'D'), antigo = st => { delete st.cut.at; for (const d of Object.values(st.cut.log)) delete d.mealVals; return st; };
      const marca = (i, velho) => {
        app.ev(`_replaceState(fillDefaults(${JSON.stringify(comum)})); cutToggleMeal('2026-12-09', ${i}); cutToggleMeal(TODAY, ${i})`); app.advance(1000);
        return velho ? antigo(J(app, 'D')) : J(app, 'D');
      };
      const a = marca(0, velhos.includes('a')), b = marca(1, velhos.includes('b'));
      a.cut.stopped = true; a.cut.stoppedAt = 1; a.lastSavedAt = 1000 + (ultimo === 'quem encerrou'); b.lastSavedAt = 1000 + (ultimo === 'o outro');
      app.ev(`_replaceState(fillDefaults(${JSON.stringify(comum)})); for (const d of ['2026-12-09', TODAY]) { cutToggleMeal(d, 0); cutToggleMeal(d, 1); }`);
      const totais = l => ['kcal', 'prot', 'carb', 'fat'].map(f => l[f]), certo = J(app, 'D.cut.log');
      for (const [x, y] of [[a, b], [b, a]]) {
        app.ev(`_replaceState(${JSON.stringify(x)}); applyRemote({ state: ${JSON.stringify(y)}, savedAt: ${y.lastSavedAt} }, 'merge')`);
        for (const d of ['2026-12-09', DAY]) assert.deepStrictEqual(totais(J(app, 'D.cut.log')[d]), totais(certo[d]), d);
        app.ev(`applyRemote({ state: ${JSON.stringify(y)}, savedAt: ${y.lastSavedAt} }, 'merge')`);
        assert.deepStrictEqual(totais(J(app, 'D.cut.log')[DAY]), totais(certo[DAY]), 'juntar de novo não soma duas vezes');
      }
    } finally { app.close(); }
  });
}

// Referência (como em desmarcar-sync): dois aparelhos que sincronizam a cada ação = um aparelho só; um terceiro, atrasado, não muda nada.
const VIEW = `({ aq: ['t1', 't2'].filter(k => warmupDone(k)), pref: Object.keys(D.exPref || {}).sort().map(k => k + D.exPref[k].p), metas: [D.calGoal || null, D.proteinGoal || null], sono: ((D.sleepLog || {})[TODAY] || {}).h || null })`;
for (const semente of (process.env.SEMENTES || '5,7').split(',').map(Number)) {
  test('referência: vários aparelhos dão o mesmo resultado que um só (sorteio ' + semente + ')', { timeout: 60000 }, async () => {
    let s = semente; const r = n => { s = (s * 1103515245 + 12345) & 0x7fffffff; return (s >> 8) % n; };
    const c = await makeCloud(); c.skew = new Date(NOW).getTime() - Date.now();
    const apps = [], abre = async () => { const x = await loadApp({ now: NOW, user: c.user('u1'), fetch: c.fetch, storage: { [KEY]: base() } }); apps.push(x); return x; };
    try {
      const a = await abre(), b = await abre(), velho = await abre();
      const so = await loadApp({ now: NOW, user: c.user('u9'), storage: { apex_v2_u9: base({ consent: {} }) } }); apps.push(so);
      for (const x of [a, b, velho]) x.advance(r(3) * 10 * MIN);
      for (const x of apps) x.ev('refreshDayViews = refreshUI = renderNutDay = renderGoalCard = refreshWorkoutViews = () => {};');
      const feito = [];
      for (let i = 0; i < 20; i++) {
        const meta = r(2) ? ['editCalGoal', ['', '2000', '2200'][r(3)]] : ['editProteinGoal', ['', '150', '160'][r(3)]];
        const acao = [`toggleWarmup('t${1 + r(2)}')`, `setExPref('Supino${r(2)}','${['more', 'less'][r(2)]}')`, `logSleepToday('${['', '7', '8'][r(3)]}')`, meta, meta, `setCarnivorePhase('${Object.keys(J(a, 'CARNIVORE_PHASES'))[0]}')`][r(6)];
        const faz = x => (Array.isArray(acao) ? ask(x, ...acao) : x.ev(acao));
        const x = [a, b][r(2)]; feito.push((x === a ? 'A ' : 'B ') + acao);
        await sync(x); await faz(x); await faz(so); await sync(x);
        assert.deepStrictEqual(J(x, VIEW), J(so, VIEW), feito.join('\n'));
        if (r(4) === 0) { feito.push('atrasado sincroniza'); velho.ev('D.water = ' + i + '; save()'); await sync(velho); assert.deepStrictEqual(J(velho, VIEW), J(so, VIEW), feito.join('\n')); }
      }
    } finally { for (const x of apps) { await idle(x); x.close(); } }
  });
}

// ── junção pura ──
const M = (l, r) => mergeStates(Object.assign({ lastSavedAt: 9 }, l), Object.assign({ lastSavedAt: 5 }, r), { now: 1000 });
test('dados de versões antigas, sem hora: continuam como antes, e perdem para uma mudança com hora', () => {
  const antigo = { warmup: { [DAY]: { t: true } }, exPref: { x: { p: 'more', n: 'X' } }, calGoal: 2000, proteinGoal: 150, sleepLog: { [DAY]: { h: 7, q: 2 } }, cut: { startISO: DAY, log: {} } };
  for (const m of [M(antigo, {}), M({}, antigo), M(antigo, antigo)]) for (const k of Object.keys(antigo)) assert.deepStrictEqual(m[k], antigo[k], k);
  const desfeito = { warmup: { [DAY]: {} }, exPref: {}, goalTs: { calGoal: 6, proteinGoal: 6 }, sleepLog: { [DAY]: { q: 2, hTs: 6 } }, tomb: { ['warmup:' + DAY + '|t']: 6, 'exPref:x': 6, 'cut:all': 6 } };
  for (const m of [M(antigo, desfeito), M(desfeito, antigo)]) {
    assert.deepStrictEqual([m.warmup[DAY], m.exPref, m.calGoal, m.proteinGoal, m.sleepLog[DAY], m.cut], [{}, {}, undefined, undefined, { q: 2, hTs: 6 }, undefined]);
  }
});
test('cut encerrado: plano montado depois fica, e um cut novo não é encerrado pelo antigo', () => {
  const doCut = { active: true, sessions: [{ id: 9, name: 'Peito', preset: 'cut' }] }, novo = { active: true, sessions: [{ id: 2, name: 'Novo' }] };
  const parou = { cut: { startedAt: 3, stopped: true, stoppedAt: 4, log: {} }, customPlan: novo };
  for (const m of [M({ cut: { startedAt: 3, stopped: false, planInstalled: true, log: {} }, customPlan: doCut }, parou), M(parou, { cut: { startedAt: 3, stopped: false, planInstalled: true, log: {} }, customPlan: doCut })]) {
    assert.strictEqual(m.cut.stopped, true); assert.deepStrictEqual(m.customPlan, novo);
  }
  const m = M({ cut: { startedAt: 7, stopped: false, log: {} }, customPlan: doCut }, parou);
  assert.strictEqual(m.cut.stopped, false); assert.deepStrictEqual(m.customPlan, doCut);
});
test('cut encerrado, registros de versão antiga (sem hora): nenhum some', () => {
  const cut = (l, x) => ({ cut: Object.assign({ startedAt: 1, log: { [DAY]: l }, baseline: { weightLbs: 200 } }, x) });
  const parou = cut({ steps: 5000, rhr: 60, meals: { 0: true }, sym: { peito: true } }, { stopped: true }), outro = cut({ steps: 9000, waterOz: 80, meals: { 1: true }, sym: { tontura: true } }, { stopped: false, finalWaist: 38 });
  const m = M(outro, parou).cut;           // o outro salvou por último
  assert.deepStrictEqual(m.log[DAY], { steps: 9000, rhr: 60, waterOz: 80, meals: { 0: true, 1: true }, sym: { peito: true, tontura: true } });
  assert.deepStrictEqual([m.stopped, m.finalWaist, m.baseline.weightLbs], [true, 38, 200]);
});
test('lista de compras de versão antiga, sem hora: vale o lado que salvou por último, sem perder item que só o outro tem', () => {
  assert.deepStrictEqual(M({ shopChecked: { a: false, b: true } }, { shopChecked: { a: true, c: true } }).shopChecked, { a: false, b: true, c: true });
});
test('cut apagado: plano que a pessoa montou depois não é trocado pelo do aparelho atrasado', () => {
  const novo = { active: true, sessions: [{ id: 2, name: 'Novo' }] };
  const atrasado = { cut: { startedAt: 3, planInstalled: true }, customPlan: { active: true, sessions: [{ id: 9, name: 'Peito', preset: 'cut' }] } };
  assert.deepStrictEqual(M(atrasado, { customPlan: novo, tomb: { 'cut:all': 4 } }).customPlan, novo);
  const outroCut = { cut: { startedAt: 5 }, customPlan: { active: true, sessions: [{ id: 10, name: 'Costas', preset: 'cut' }] }, tomb: { 'cut:all': 4 } };
  const m = M(atrasado, outroCut);
  assert.deepStrictEqual([m.cut, m.customPlan], [outroCut.cut, outroCut.customPlan], 'o cut novo fica com os treinos dele');
  const proprio = { cut: { startedAt: 3, planInstalled: false }, customPlan: novo };
  assert.deepStrictEqual(M(proprio, { customPlan: { sessions: [] }, tomb: { 'cut:all': 4 } }).customPlan, novo, 'plano que não é do cut fica');
});
