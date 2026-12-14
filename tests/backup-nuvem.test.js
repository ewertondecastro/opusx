// Backup na nuvem: servidor (cloudflare/backup.mjs) e app conversando de verdade, sem rede.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');
const { makeCloud, token } = require('./nuvem');

const NOW = Date.parse('2026-12-14T12:00:00Z');
const DAY = 86400000;
const KEY = 'apex_v2_u1';
const ms = s => new Date(s).getTime();
const base = extra => Object.assign({ schemaVersion: 4, onboarded: true, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'f', weightUnit: 'lbs', userProfile: { sex: 'f', days: 3, limitations: [] }, weightLog: [], workoutHistory: [], fastHistory: [], nutritionHistory: [] }, extra);
const w = (date, lbs) => ({ date, lbs, ts: ms(date + 'T07:00:00') });
const json = async r => ({ status: r.status, body: await r.json() });

// ───────── servidor ─────────
test('nuvem/servidor: sem login válido ninguém lê nem grava', async () => {
  const c = await makeCloud();
  await c.put(0, { a: 1 });
  const s = NOW / 1000;
  const bad = {
    'sem token': null,
    'lixo': 'abc',
    'assinatura de outra chave': token('u1', NOW, { forged: true }),
    'vencido': token('u1', NOW, { claims: { exp: s - 3600, iat: s - 7200 } }),
    'de outro projeto': token('u1', NOW, { claims: { aud: 'outro-app' } }),
    'de outro emissor': token('u1', NOW, { claims: { iss: 'https://securetoken.google.com/outro' } }),
    'sem conta': token('', NOW),
    'alg none': token('u1', NOW, { head: { alg: 'none' } }),
    'chave desconhecida': token('u1', NOW, { head: { kid: 'zzz' } }),
  };
  for (const [nome, t] of Object.entries(bad)) for (const m of ['GET', 'PUT', 'DELETE']) {
    const r = await json(await c.call(m, { token: t, body: m === 'PUT' ? { baseRev: 1, backup: { app: 'opusx', data: {} } } : undefined }));
    assert.strictEqual(r.status, 401, nome + ' ' + m);
    assert.deepStrictEqual(r.body, { error: 'auth' });
  }
  assert.strictEqual(c.count(), 1, 'nada mudou');
});

test('nuvem/servidor: cada conta só enxerga o próprio backup', async () => {
  const c = await makeCloud();
  await c.put(0, { dono: 'u1' });
  assert.deepStrictEqual((await json(await c.call('GET', { uid: 'u2' }))).body, { rev: 0 });
  assert.deepStrictEqual((await json(await c.call('GET', { uid: 'u2', query: '?list=1' }))).body, { versions: [] });
  assert.strictEqual((await c.call('GET', { uid: 'u2', query: '?rev=1' })).status, 404);
  assert.strictEqual((await json(await c.call('DELETE', { uid: 'u2' }))).body.deleted, 0);
  await c.put(0, { dono: 'u2' }, { uid: 'u2' });
  assert.strictEqual((await json(await c.call('GET'))).body.backup.data.dono, 'u1');
});

test('nuvem/servidor: gravação com versão velha é recusada, sem sobrescrever', async () => {
  const c = await makeCloud();
  assert.strictEqual((await json(await c.put(0, { n: 1 }))).body.rev, 1);
  assert.strictEqual((await json(await c.put(1, { n: 2 }))).body.rev, 2);
  for (const b of [0, 1, 3]) assert.strictEqual((await c.put(b, { n: 99 })).status, 409, 'baseRev ' + b);
  const r = (await json(await c.call('GET'))).body;
  assert.strictEqual(r.rev, 2); assert.strictEqual(r.backup.data.n, 2);
  assert.strictEqual((await json(await c.call('GET', { query: '?rev=1' }))).body.backup.data.n, 1);
});

test('nuvem/servidor: guarda as 10 últimas e a última de cada dia por 30 dias', async () => {
  const c = await makeCloud();
  let rev = 0;
  for (let d = 0; d < 40; d++) for (let i = 0; i < 3; i++) assert.strictEqual((await c.put(rev++, { d, i }, { now: NOW + d * DAY + i * 1000 })).status, 200);
  const v = (await json(await c.call('GET', { query: '?list=1', now: NOW + 40 * DAY }))).body.versions;
  assert.strictEqual(v[0].rev, 120);
  assert.deepStrictEqual(v.slice(0, 10).map(x => x.rev), [120, 119, 118, 117, 116, 115, 114, 113, 112, 111]);
  assert.strictEqual(new Set(v.map(x => new Date(x.createdAt).toISOString().slice(0, 10))).size, 30);
  assert.ok(v.slice(10).every(x => x.rev % 3 === 0), 'dos dias antigos fica a última do dia');
  assert.ok(v.every(x => x.backup === undefined), 'a lista não carrega os dados');
});

test('nuvem/servidor: recusa o que não é backup, o grande demais e contas além do limite', async () => {
  const c = await makeCloud();
  assert.strictEqual((await c.call('PUT', { raw: '{quebrado' })).status, 400);
  assert.strictEqual((await c.call('PUT', { body: { baseRev: 0, backup: { app: 'outro', data: {} } } })).status, 400);
  assert.strictEqual((await c.call('PUT', { body: { baseRev: -1, backup: { app: 'opusx', data: {} } } })).status, 400);
  assert.strictEqual((await c.call('GET', { query: '?rev=x' })).status, 400);
  assert.strictEqual((await c.call('POST', { body: {} })).status, 405);
  assert.strictEqual((await c.put(0, { x: 'é'.repeat(1_000_000) })).status, 413, 'conta bytes, não letras');
  assert.strictEqual(c.count(), 0);
  for (let i = 0; i < c.api.MAX_ACCOUNTS; i++) assert.strictEqual((await c.put(0, {}, { uid: 'x' + i })).status, 200);
  assert.deepStrictEqual(await json(await c.put(0, {}, { uid: 'sobra' })), { status: 403, body: { error: 'full' } });
  assert.strictEqual((await c.put(1, {}, { uid: 'x0' })).status, 200, 'quem já tem continua gravando');
});

test('nuvem/servidor: chave da IA não é guardada, nada vai para cache e só o endereço antigo tem CORS', async () => {
  const c = await makeCloud();
  await c.put(0, { apiKey: 'sk-ant-SEGREDO', n: 1 });
  assert.ok(!/SEGREDO/.test(JSON.stringify(c.latest())));
  const r = await c.call('GET', { headers: { origin: 'https://ewertondecastro.github.io' } });
  assert.strictEqual(r.headers.get('cache-control'), 'no-store');
  assert.strictEqual(r.headers.get('access-control-allow-origin'), 'https://ewertondecastro.github.io');
  assert.strictEqual((await c.call('GET', { headers: { origin: 'https://evil.example' } })).headers.get('access-control-allow-origin'), null);
  assert.strictEqual((await c.call('OPTIONS', { token: null, headers: { origin: 'https://ewertondecastro.github.io' } })).status, 204);
});

test('nuvem/servidor: o Worker manda só /api/backup para a API', async () => {
  const worker = (await import('../cloudflare/worker.js')).default;
  const r = await worker.fetch(new Request('https://ewertondecastro.com/opusx/api/backup'), {});
  assert.strictEqual(r.status, 401);
  const real = globalThis.fetch; const seen = [];
  globalThis.fetch = async u => { seen.push(String(u)); return new Response('ok', { headers: { 'content-type': 'text/html' } }); };
  try { await worker.fetch(new Request('https://ewertondecastro.com/opusx/core/boot.js?v=1'), {}); } finally { globalThis.fetch = real; }
  assert.deepStrictEqual(seen, ['https://ewertondecastro.github.io/opusx/core/boot.js?v=1']);
});

// ───────── app ↔ servidor ─────────
function cloudTest(name, opts, fn) {
  test(name, { timeout: 20000 }, async () => {
    const c = await makeCloud();
    if (opts.seed) await opts.seed(c);
    const now = opts.now || '2026-12-14T09:00:00';
    c.skew = ms(now) - Date.now();
    const open = (o = {}) => loadApp(Object.assign({ now, user: c.user('u1'), fetch: c.fetch, storage: opts.storage }, o));
    const app = await open();
    try { assert.deepStrictEqual(app.errors.map(String), []); await fn(app, c, open); } finally { app.close(); }
  });
}
// Responde ao diálogo aberto tocando no botão com aquele texto
async function tap(app, label) {
  for (let i = 0; i < 100; i++) {
    const b = [...app.document.querySelectorAll('.dlg-ov button')].find(x => x.textContent.includes(label));
    if (b) { b.click(); await app.tick(5); return; }
    await app.tick(10);
  }
  throw new Error('não achei o botão "' + label + '"; na tela: ' + [...app.document.querySelectorAll('.dlg-ov')].map(x => x.textContent).join(' | '));
}
const ON = { cloud: 1 };

cloudTest('nuvem/app: sem o "sim", nada é enviado; com o "sim", sobe e confere', { storage: { [KEY]: base({ weightLog: [w('2026-12-13', 180)], lastSavedAt: ms('2026-12-13T08:00:00') }), apex_api_u1: 'sk-ant-SEGREDO' } }, async (app, c) => {
  assert.strictEqual(c.log.length, 0, 'boot sem consentimento não fala com a nuvem');
  assert.match(app.document.getElementById('h-backup-bar').textContent, /Backup desligado/);
  let p = app.ev('enableCloudBackup()');
  await tap(app, 'Agora não'); assert.strictEqual(await p, false);
  assert.strictEqual(c.log.length, 0);
  p = app.ev('enableCloudBackup()');
  await tap(app, 'Ligar backup'); assert.strictEqual(await p, true);
  assert.strictEqual(c.count(), 1);
  assert.deepStrictEqual(c.latest().data.weightLog.map(x => x.lbs), [180]);
  assert.ok(!/SEGREDO/.test(JSON.stringify(c.latest())) && !c.log.some(l => /SEGREDO/.test(l.body || '')));
  assert.match(app.document.querySelector('.toast').textContent, /conferido/);
  assert.match(app.document.getElementById('h-backup-bar').textContent, /Backup na nuvem/);
});

cloudTest('nuvem/app: aparelho novo só com login oferece e traz o histórico', { storage: {}, seed: c => c.put(0, base({ consent: ON, weightLog: [w('2026-12-01', 200)], lastSavedAt: ms('2026-12-01T08:00:00') }), { savedAt: ms('2026-12-01T08:00:00') }) }, async (app, c) => {
  assert.ok(app.document.getElementById('ob-overlay').classList.contains('show'));
  await tap(app, 'Trazer meu histórico');
  await tap(app, 'Ligar backup');
  for (let i = 0; i < 50 && app.document.getElementById('ob-overlay').classList.contains('show'); i++) await app.tick(10);
  assert.strictEqual(app.ev('D.name'), 'Ana');
  assert.deepStrictEqual(app.stored(KEY).weightLog.map(x => x.lbs), [200]);
  assert.ok(!app.document.getElementById('ob-overlay').classList.contains('show'), 'sai do cadastro');
  assert.strictEqual(app.ev('syncEnabled()'), true);
  assert.deepStrictEqual(c.latest().data.weightLog.map(x => x.lbs), [200]);
});

cloudTest('nuvem/app: cancelar ao encontrar um backup não mexe em nada', { storage: { [KEY]: base({ weightLog: [w('2026-12-13', 180)] }) }, seed: c => c.put(0, base({ weightLog: [w('2026-12-01', 200)] })) }, async (app, c) => {
  const p = app.ev('enableCloudBackup()');
  await tap(app, 'Ligar backup'); await tap(app, 'Cancelar');
  assert.strictEqual(await p, false);
  assert.strictEqual(app.ev('hasConsent("cloud")'), false);
  assert.strictEqual(app.ev('D.weightLog.length'), 1); assert.strictEqual(c.count(), 1);
});

cloudTest('nuvem/app: outro aparelho grava no meio e os dois registros ficam', { storage: { [KEY]: base({ consent: ON, weightLog: [w('2026-12-13', 180)], lastSavedAt: ms('2026-12-13T08:00:00') }) } }, async (app, c) => {
  let once = true;
  c.before = async m => { if (m === 'PUT' && once) { once = false; await c.put(0, base({ consent: ON, weightLog: [w('2026-12-12', 181)] })); } };
  assert.strictEqual(await app.ev('pushToCloud()'), true);
  assert.deepStrictEqual(c.latest().data.weightLog.map(x => x.lbs), [181, 180]);
  assert.strictEqual(c.count(), 2);
  assert.strictEqual(await app.ev('pushToCloud()'), true);
  assert.strictEqual(c.count(), 2, 'sem novidade não cria versão repetida');
});

cloudTest('nuvem/app: servidor fora do ar ou resposta estranha nunca vira "nuvem vazia"', { storage: { [KEY]: base({ consent: ON, weightLog: [w('2026-12-13', 180)] }) }, seed: c => c.put(0, base({ consent: ON, weightLog: [w('2026-12-01', 200)] })) }, async (app, c) => {
  const n = c.count();
  c.down = true;
  assert.strictEqual(await app.ev('pushToCloud()'), false);
  c.down = false;
  for (const json of [async () => { throw new Error('html'); }, async () => ({}), async () => ({ rev: null }), async () => ({ error: 'x' })]) {
    const puts = [];
    app.window.fetch = async (u, i) => { if (i.method === 'PUT') puts.push(u); return { ok: true, status: 200, json }; };
    assert.strictEqual(await app.ev('pushToCloud()'), false);
    assert.strictEqual(puts.length, 0, 'nem tenta gravar por cima');
  }
  assert.strictEqual(c.count(), n); assert.ok(app.ev('D.weightLog.length') >= 1);
});

cloudTest('nuvem/app: voltar a uma versão antiga com "Substituir" não é desfeito pelo sync, nem depois de reabrir', { storage: { [KEY]: base({ consent: ON, weightLog: [w('2026-12-13', 999)], lastSavedAt: ms('2026-12-13T08:00:00') }) }, seed: async c => {
  await c.put(0, base({ consent: ON, weightLog: [w('2026-12-10', 190)] }), { now: ms('2026-12-10T09:00:00') });
  await c.put(1, base({ consent: ON, weightLog: [w('2026-12-13', 999)] }), { now: ms('2026-12-13T09:00:00') });
} }, async (app, c, open) => {
  app.window.__noReload = true;
  await app.ev('pushToCloud()');
  const p = app.ev('restoreFromCloud()');
  await app.tick(30);
  const opts = [...app.document.querySelectorAll('.dlg-ov button')]; assert.ok(opts.length >= 3);
  opts[opts.length - 2].click();                       // a mais antiga; a última é Cancelar
  await tap(app, 'Substituir tudo'); await tap(app, 'Substituir');
  await p;
  assert.deepStrictEqual(Array.from(app.ev('D.weightLog.map(x=>x.lbs)')), [190]);
  const again = await open({ storage: { [KEY]: app.window.localStorage.getItem(KEY), opx_cloud_replace_u1: app.window.localStorage.getItem('opx_cloud_replace_u1') } });
  try {
    assert.deepStrictEqual(Array.from(again.ev('D.weightLog.map(x=>x.lbs)')), [190], 'reabriu e continua substituído');
    assert.strictEqual(again.ev('cloudReplacePending()'), false);
    assert.deepStrictEqual(c.latest().data.weightLog.map(x => x.lbs), [190]);
    assert.ok(c.count() >= 3, 'as versões anteriores continuam guardadas');
  } finally { again.close(); }
});

cloudTest('nuvem/app: traz o histórico do Gist uma vez, só lendo, e o token fica', { storage: { [KEY]: base({ consent: { gist: 1 }, weightLog: [w('2026-12-13', 180)] }), apex_gist_token_u1: 'tok-de-teste', apex_gist_id_u1: 'g1' } }, async (app, c) => {
  const gist = [];
  c.other = async (url, init) => {
    if (!/^https:\/\/api\.github\.com\//.test(url)) throw new TypeError('offline');      // ex.: a checagem de versão do app
    gist.push([(init && init.method) || 'GET', url]); return { ok: true, status: 200, json: async () => ({ files: { 'opusx-data.json': { content: JSON.stringify({ savedAt: 5, data: base({ weightLog: [w('2026-10-03', 210)] }) }) } } }) };
  };
  const p = app.ev('enableCloudBackup()'); await tap(app, 'Ligar backup'); assert.strictEqual(await p, true);
  assert.deepStrictEqual(c.latest().data.weightLog.map(x => x.lbs), [210, 180]);
  await app.ev('pullFromCloud()');
  assert.deepStrictEqual(gist, [['GET', 'https://api.github.com/gists/g1']]);
  assert.strictEqual(app.window.localStorage.getItem('apex_gist_token_u1'), 'tok-de-teste');
  assert.ok(!JSON.stringify(c.latest()).includes('tok-de-teste'));
});

cloudTest('nuvem/app: desligar para de enviar; apagar limpa a nuvem e mantém o aparelho', { storage: { [KEY]: base({ consent: ON, weightLog: [w('2026-12-13', 180)] }) } }, async (app, c) => {
  await app.ev('pushToCloud()'); assert.strictEqual(c.count(), 1);
  app.ev('disableCloudBackup()'); const n = c.log.length;
  app.ev('D.water = 8; save()'); assert.strictEqual(await app.ev('pushToCloud()'), false);
  assert.strictEqual(c.log.length, n); assert.strictEqual(c.count(), 1);
  const p = app.ev('deleteCloudBackup()'); await tap(app, 'Apagar'); await p;
  assert.strictEqual(c.count(), 0); assert.strictEqual(app.ev('D.weightLog.length'), 1);
});
