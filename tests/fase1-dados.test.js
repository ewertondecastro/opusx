'use strict';
// Fase 1 — integridade de dados no app rodando (jsdom). Cada teste descreve o comportamento CERTO;
// no código original (commit 3b65b0e) todos falhavam. O resultado vermelho está em docs/REFACTOR-V2.md.
const assert = require('node:assert');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const ms = iso => new Date(iso).getTime();
const base = extra => Object.assign({ onboarded: true, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'female', weightUnit: 'lbs' }, extra || {});

// ── 1. Treinos ──────────────────────────────────────────────────
appTest('treino: marcações da semana passada não reaparecem marcadas', {
    now: '2026-12-10T09:00:00',
    storage: { [KEY]: base({ lastSavedAt: ms('2026-12-03T19:00:00'), exChecked: { seg_ex_0: true, wos_seg_ex_0_s0: true }, seriesData: { wos_seg_ex_0_s0: { reps: '8', load: '100', ts: ms('2026-12-03T19:00:00') } } }) },
  }, async app => {
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(D.exChecked||{})')), {});
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(D.seriesData||{})')), {});
});

appTest('treino: desmarcar e remarcar a última série não duplica histórico, volume nem progressão', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }) } }, async app => {
  app.ev(`
    window._exKeyName = Object.assign(window._exKeyName||{}, { tst_ex_0: 'Supino reto' });
    window._exMeta = Object.assign(window._exMeta||{}, { tst_ex_0: { reps: '8-12', sets: 3 } });
    D.seriesData = D.seriesData || {};
    for (let s = 0; s < 3; s++) {
      const sk = 'wos_tst_ex_0_s' + s;
      const row = document.createElement('div');
      row.innerHTML = '<input id="woreps-' + sk + '" value="8"><input id="woload-' + sk + '" value="100">';
      document.body.appendChild(row);
    }
    woSeriesDone('wos_tst_ex_0_s0', 'tst_ex_0', 0, 3, true);
    woSeriesDone('wos_tst_ex_0_s1', 'tst_ex_0', 1, 3, true);
    woSeriesDone('wos_tst_ex_0_s2', 'tst_ex_0', 2, 3, true);
  `);
  assert.strictEqual(app.ev('D.exChecked.tst_ex_0'), true, 'exercício concluído');
  app.ev(`woSeriesDone('wos_tst_ex_0_s2', 'tst_ex_0', 2, 3, true);`);   // desmarca
  assert.ok(!app.ev('D.exChecked.tst_ex_0'), 'desmarcar uma série desfaz o concluído do exercício');
  app.ev(`woSeriesDone('wos_tst_ex_0_s2', 'tst_ex_0', 2, 3, true);`);   // remarca
  assert.strictEqual(app.ev('D.exChecked.tst_ex_0'), true);
  assert.strictEqual(app.ev('D.loadHistory.load_wo_tst_ex_0.length'), 1, 'loadHistory: 1 registro no dia');
  assert.strictEqual(app.ev('(D.volumeLog||[]).length'), 1, 'volumeLog: 1 registro no dia');
  assert.strictEqual(app.ev('D.progLog[exNameNorm("Supino reto")].length'), 1, 'progLog: 1 registro no dia');
  assert.strictEqual(app.ev('D.loadTrend[exNameNorm("Supino reto")].length'), 1);
});

appTest('treino: desmarcar depois de concluir remove o registro do dia (não fica treino fantasma)', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }) } }, async app => {
  app.ev(`
    window._exKeyName = Object.assign(window._exKeyName||{}, { tst_ex_0: 'Supino reto' });
    for (let s = 0; s < 2; s++) {
      const sk = 'wos_tst_ex_0_s' + s;
      const row = document.createElement('div');
      row.innerHTML = '<input id="woreps-' + sk + '" value="8"><input id="woload-' + sk + '" value="100">';
      document.body.appendChild(row);
      woSeriesDone(sk, 'tst_ex_0', s, 2, true);
    }
    woSeriesDone('wos_tst_ex_0_s1', 'tst_ex_0', 1, 2, true);
  `);
  assert.strictEqual(app.ev('(D.loadHistory.load_wo_tst_ex_0||[]).length'), 0);
  assert.strictEqual(app.ev('(D.volumeLog||[]).length'), 0);
  assert.strictEqual(app.ev('(D.progLog[exNameNorm("Supino reto")]||[]).length'), 0);
});

// ── 2. Nutrição ─────────────────────────────────────────────────
appTest('nutrição: refeição marcada ontem não aparece marcada hoje', {
    now: '2026-12-10T09:00:00',
    storage: { [KEY]: base({ lastSavedAt: ms('2026-12-09T20:00:00'), nutDay: 0, mealChecked: { day0_meal0: true, day0_meal1: true } }) },
  }, async app => {
  app.ev('D.nutDay = 0; renderNutDay()');
  assert.strictEqual(app.document.querySelectorAll('#nut-meals-container .meal-check.done').length, 0);
});

appTest('nutrição: abrir a tela não grava plano como consumido nem salva no render', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }) } }, async app => {
  const before = app.ev('D.lastSavedAt');
  app.advance(5000);
  app.ev('renderNutDay(); renderNutDay();');
  assert.strictEqual(app.ev('D.lastSavedAt'), before, 'render não chama save()');
  assert.strictEqual(app.ev('(D.nutritionHistory||[]).length'), 0, 'nenhum dia "consumido" só por abrir a tela');
});

appTest('nutrição: histórico mostra os dias com consumo real registrado', {
    now: '2026-12-10T09:00:00',
    storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00'), extraFoods: { '2026-12-09': [{ name: 'Frango', kcal: 300, prot: 50, ts: ms('2026-12-09T12:00:00') }] }, eatenLog: { '2026-12-08': { kcal: 1500, prot: 120 } } }) },
  }, async app => {
  app.ev('renderNutHistory()');
  const txt = app.document.getElementById('nutrition-history-list').textContent;
  assert.ok(/300/.test(txt) && /1500/.test(txt), 'mostra kcal reais dos dias: ' + txt.slice(0, 200));
});

// ── 3. Sync ─────────────────────────────────────────────────────
// servidor de mentira com uma cópia pronta; a API de verdade é exercitada em tests/backup-nuvem.test.js
function cloudFetchFake(remote, calls) {
  return async (url, init) => {
    const method = (init && init.method) || 'GET';
    if (calls) calls.push({ url, method, body: init && init.body });
    if (!/^api\/backup\?/.test(url)) throw new TypeError('offline');
    const body = method === 'GET' ? { rev: 1, savedAt: remote.savedAt, backup: remote } : { rev: 2 };
    return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(body)) };
  };
}
const CLOUD_USER = { uid: 'u1', email: 'teste@example.com', displayName: 'Teste', getIdToken: async () => 'tok' };
const synced = extra => base(Object.assign({ consent: { cloud: 1 } }, extra));

const R1 = { data: base({ name: 'Ana Nuvem', weightLog: [{ date: '2026-12-09', lbs: 179, ts: ms('2026-12-09T07:00:00') }], lastSavedAt: ms('2026-12-09T21:00:00') }), savedAt: ms('2026-12-09T21:00:00'), version: 1 };
appTest('sync: o que vem da nuvem é gravado na chave do usuário, não na chave compartilhada',
  { now: '2026-12-10T09:00:00', user: CLOUD_USER, storage: { [KEY]: synced({ lastSavedAt: ms('2026-12-08T10:00:00') }) }, fetch: cloudFetchFake(R1) }, async app => {
  assert.strictEqual(app.stored('apex_v2'), null, 'nada na chave compartilhada');
  assert.strictEqual(app.stored(KEY).weightLog.length, 1, 'dado da nuvem persistido na chave do usuário');
});

const R2 = { data: base({ day: '2026-12-09', exDay: '2026-12-09', water: 96, exChecked: { seg_ex_0: true }, lastSavedAt: ms('2026-12-09T22:00:00') }), savedAt: ms('2026-12-09T22:00:00'), version: 1 };
appTest('sync: dados de ontem na nuvem não desfazem o reset do dia',
  { now: '2026-12-10T09:00:00', user: CLOUD_USER, storage: { [KEY]: synced({ lastSavedAt: ms('2026-12-08T10:00:00'), water: 40 }) }, fetch: cloudFetchFake(R2) }, async app => {
  assert.strictEqual(app.ev('D.water'), 0, 'água de ontem não volta');
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(D.exChecked||{})')), {}, 'treino de ontem não volta marcado');
});

const R3 = { data: base({ weightLog: [{ date: '2026-12-08', lbs: 181, ts: ms('2026-12-08T07:00:00') }], lastSavedAt: ms('2026-12-10T08:30:00') }), savedAt: ms('2026-12-10T08:30:00'), version: 1 };
appTest('sync: registros dos dois aparelhos se juntam em vez de um apagar o outro',
  { now: '2026-12-10T09:00:00', user: CLOUD_USER, storage: { [KEY]: synced({ lastSavedAt: ms('2026-12-09T22:00:00'), weightLog: [{ date: '2026-12-09', lbs: 180, ts: ms('2026-12-09T07:00:00') }] }) }, fetch: cloudFetchFake(R3) }, async app => {
  assert.deepStrictEqual(Array.from(app.ev('D.weightLog.map(w=>w.date)')), ['2026-12-08', '2026-12-09']);
});

const calls4 = [];
const R4 = { data: base({ lastSavedAt: ms('2026-12-10T08:30:00') }), savedAt: ms('2026-12-10T08:30:00'), version: 2, device: { id: 'd-mac', name: 'Mac' } };
appTest('sync: volta ao app (visibilitychange) puxa de novo e mostra qual aparelho sincronizou por último',
  { now: '2026-12-10T09:00:00', user: CLOUD_USER, storage: { [KEY]: synced({ lastSavedAt: ms('2026-12-09T22:00:00') }) }, fetch: cloudFetchFake(R4, calls4) }, async app => {
  const gets = () => calls4.filter(c => c.method === 'GET' && /api\/backup/.test(c.url)).length;
  const n = gets();
  assert.ok(n >= 1, 'puxou no boot');
  app.advance(10 * 60 * 1000);
  app.document.dispatchEvent(new app.window.Event('visibilitychange'));
  await app.tick(60);
  assert.ok(gets() > n, 'puxou de novo ao voltar ao app');
  assert.match(String(app.ev('typeof lastSyncInfo==="function" ? JSON.stringify(lastSyncInfo()) : ""')), /Mac/);
});

// ── 4. Persistência, backup, reset ──────────────────────────────
appTest('persistência: JSON corrompido no storage não trava o boot', { now: '2026-12-10T09:00:00', storage: { [KEY]: '{"name":"Ana","weightLog":[{"da' } }, async app => {
  assert.strictEqual(app.ev('_appStarted'), true);
  assert.ok(app.document.getElementById('pg-home').textContent.trim().length > 20, 'Home renderizou');
  assert.ok(app.window.localStorage.getItem(KEY + '_corrupt'), 'o dado corrompido é guardado à parte, não destruído');
});

appTest('persistência: cota do localStorage estourada não lança em save()', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }) } }, async app => {
  app.ev(`
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function(){ const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; };
  `);
  assert.doesNotThrow(() => app.ev('D.water = 8; save()'));
  assert.strictEqual(app.ev('typeof saveFailed==="function" && saveFailed()'), true, 'o app sabe que não salvou');
  app.ev('Storage.prototype.setItem = window.__realSet');
});

appTest('backup: exportação não contém a chave da Anthropic e é versionada', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }), apex_api_u1: 'sk-ant-SEGREDO-123', apex_gist_token_u1: 'ghp_SEGREDO' } }, async app => {
  const json = await app.ev('buildBackup().then(b => JSON.stringify(b))');
  assert.ok(!/SEGREDO/.test(json), 'nenhum segredo no backup');
  const b = JSON.parse(json);
  assert.strictEqual(b.app, 'opusx');
  assert.strictEqual(b.schemaVersion, app.ev('SCHEMA_VERSION'));
  assert.ok(Array.isArray(b.photos));
  assert.ok(b.prefs && 'lang' in b.prefs && 'theme' in b.prefs);
  assert.strictEqual(b.data.apiKey, undefined);
});

appTest('backup: importar valida, mostra prévia e só aplica depois de confirmar (mesclar ou substituir)', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00'), weightLog: [{ date: '2026-12-09', lbs: 180, ts: 5 }] }) } }, async app => {
  // arquivo inválido
  const bad = app.ev(`inspectBackup('{"qualquer":"coisa"}')`);
  assert.strictEqual(bad.ok, false);
  const bad2 = app.ev(`inspectBackup('não é json')`);
  assert.strictEqual(bad2.ok, false);
  // backup antigo (v1, sem envelope) é aceito e migrado
  const legacy = JSON.stringify({ name: 'Bia', apiKey: 'sk-vazou', weightLog: [{ date: 'Mon Dec 07 2026', lbs: 150, ts: 1 }], fastHistory: [] });
  const insp = app.ev(`inspectBackup(${JSON.stringify(legacy)})`);
  assert.strictEqual(insp.ok, true);
  assert.strictEqual(insp.preview.weights, 1);
  assert.strictEqual(app.ev('D.name'), 'Ana', 'inspecionar não muda nada');
  // mesclar
  await app.ev(`applyBackup(inspectBackup(${JSON.stringify(legacy)}), 'merge')`);
  assert.deepStrictEqual(Array.from(app.ev('D.weightLog.map(w=>w.date)')), ['2026-12-07', '2026-12-09']);
  assert.notStrictEqual(app.ev('D.apiKey'), 'sk-vazou', 'chave vinda de backup nunca é importada');
  // substituir
  await app.ev(`applyBackup(inspectBackup(${JSON.stringify(legacy)}), 'replace')`);
  assert.deepStrictEqual(Array.from(app.ev('D.weightLog.map(w=>w.date)')), ['2026-12-07']);
  assert.strictEqual(app.ev('D.name'), 'Bia');
});

appTest('reset: apaga fotos do IndexedDB, chaves auxiliares e encerra a sessão', {
    now: '2026-12-10T09:00:00',
    storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }), apex_last_sync_u1: '123', opx_upd_snooze: '{}', apex_gist_token_u1: 'x', apex_api_u1: 'y', apex_lang: 'pt' },
  }, async app => {
  await app.ev(`photoPut({ id: 'p_1', date: TODAY, ts: 1, img: 'data:image/jpeg;base64,AAAA' })`);
  assert.strictEqual((await app.ev('photoAll()')).length, 1);
  app.ev('window.__noReload = true');
  await app.ev('wipeAllData()');
  const left = app.ev(`Object.keys(localStorage).filter(k => /^(apex_|opx_|opusx_)/.test(k))`);
  assert.deepStrictEqual(Array.from(left), [], 'nenhuma chave do app sobrou');
  assert.strictEqual(app.state.signedOut, 1, 'signOut chamado');
  const dbs = await app.window.indexedDB.databases();
  assert.ok(!dbs.some(d => d.name === 'opusx-photos'), 'banco de fotos apagado');
});

// ── 5. Datas e código quebrado ──────────────────────────────────
appTest('datas: TODAY é ISO e muda sozinho quando passa da meia-noite', { now: '2026-12-10T23:59:30', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T20:00:00'), water: 64 }) } }, async app => {
  assert.strictEqual(app.ev('TODAY'), '2026-12-10');
  app.ev('D.water = 64; D.exChecked = { a: true }; D.exDay = TODAY; D.day = TODAY; save()');
  app.setNow('2026-12-11T07:00:00');
  assert.strictEqual(app.ev('TODAY'), '2026-12-11');
  app.ev('checkDayRollover()');
  assert.strictEqual(app.ev('D.water'), 0);
  assert.deepStrictEqual(JSON.parse(app.ev('JSON.stringify(D.exChecked||{})')), {});
});

appTest('datas: dias restantes da meta é um número (era NaN) e a meta não tem título nem valores fixos', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00'), targetLbs: 165 }) } }, async app => {
  app.ev('renderWeightPage()');
  const card = app.document.getElementById('july-goal-card') || app.document.getElementById('goal-date-card');
  const txt = card.textContent;
  assert.ok(!/NaN/.test(txt), 'sem NaN: ' + txt.slice(0, 160));
  assert.ok(!/Meta de Julho/i.test(txt), 'sem título fixo');
  assert.strictEqual(app.ev('goalDaysLeft()'), 233);
  assert.strictEqual(app.ev('D.goal.byDate'), '2027-07-31');
});

appTest('código quebrado: todo handler inline (HTML e templates JS) aponta para uma função que existe', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }) } }, async app => {
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..');
  const files = ['index.html'].concat(['core', 'ui', 'data'].flatMap(d => fs.readdirSync(path.join(root, d)).map(f => d + '/' + f)));
  const names = new Set();
  const skip = new Set(['if', 'for', 'while', 'function', 'return', 'typeof', 'catch', 'switch', 'event', 'this', 'window', 'document', 'navigator', 'location', 'history', 'Math', 'JSON', 'Number', 'String', 'parseInt', 'parseFloat', 'setTimeout', 'encodeURIComponent', 'decodeURIComponent', 'confirm', 'alert']);
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    const re = /\bon(?:click|change|input|keydown|keyup|blur|focus|submit)\s*=\s*\\?["']([^"'\n]*)/g; let m;
    while ((m = re.exec(src))) {
      const code = m[1].replace(/\$\{[^}]*\}/g, '0');
      const fnRe = /(?:^|[;{(\s!&|?:=,])([A-Za-z_$][\w$]*)\s*\(/g; let k;
      while ((k = fnRe.exec(code))) if (!skip.has(k[1])) names.add(k[1]);
    }
  }
  assert.ok(names.size > 100, 'achou os handlers (' + names.size + ')');
  const missing = Array.from(names).filter(n => { try { return app.ev('typeof ' + n) !== 'function'; } catch (e) { return true; } });
  assert.deepStrictEqual(missing, []);
});

appTest('código morto: D.log não existe mais e a navegação não procura elementos inexistentes', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-09T08:00:00'), log: [1, 2] }) } }, async app => {
  assert.strictEqual(app.ev('D.log'), undefined);
  const fs = require('fs'), path = require('path');
  const all = ['core', 'ui', 'data'].flatMap(d => fs.readdirSync(path.join(__dirname, '..', d)).map(f => fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8'))).join('\n');
  assert.ok(!/nav-hi-l|nav-history/.test(all), 'referências a nav-hi-l / nav-history removidas');
  assert.ok(!/\bD\.log\b/.test(all), 'D.log removido do código');
});

appTest('?nova: limpa o cache do app e sai da URL (função documentada)', { now: '2026-12-10T09:00:00', search: '?nova', storage: { [KEY]: base({ lastSavedAt: ms('2026-12-10T08:00:00') }), opx_upd_snooze: '{"v":"x","t":1}' } }, async app => {
  assert.strictEqual(app.window.location.search, '', 'parâmetro some da URL');
  assert.strictEqual(app.window.localStorage.getItem('opx_upd_snooze'), null, 'soneca de atualização zerada');
  assert.ok(app.stored(KEY), 'os dados do usuário ficam intactos');
});
