// Envio para o FORJA Life: só com o "sim" e a chave, sem segredos, sem fotos, e a chave nunca entra em backup.
'use strict';
const assert = require('node:assert');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const CHAVE = 'flk_opusx_' + 'a'.repeat(40);
const NOW = '2026-12-23T15:00:00Z';
const SAVED = Date.parse('2026-12-23T14:00:00Z');
const base = extra => Object.assign({ schemaVersion: 4, onboarded: true, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'f', weightUnit: 'lbs',
  userProfile: { sex: 'f', days: 3, limitations: [] }, weightLog: [{ date: '2026-12-22', lbs: 180, ts: 1 }], workoutHistory: [], fastHistory: [], nutritionHistory: [],
  lastSavedAt: SAVED, profilePhoto: 'data:image/png;base64,AAAA', coachChats: { c1: [{ role: 'user', content: 'segredo' }] } }, extra);
const cfg = (url) => JSON.stringify({ url: url || 'https://life.decastroinc.com', key: CHAVE });
const answer = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const posts = app => app.fetchCalls.filter(c => c.url.includes('/api/integrations/opusx/sync'));
const ON = { consent: { forja: 1 } };
// O que vem de dentro do jsdom tem outro Object.prototype: passa por JSON antes de comparar.
const push = async (app, arg) => JSON.parse(JSON.stringify(await app.ev('pushToForja(' + (arg || '') + ')')));

appTest('forja: sem o "sim" ou sem a chave, nada sai do aparelho', { now: NOW, storage: { [KEY]: base(), apex_v2_key_u1: 'sk-ant-xxx' } }, async app => {
  assert.strictEqual(app.ev('forjaEnabled()'), false);
  assert.deepStrictEqual(await push(app, 'true'), { ok: false, code: 'off' });
  app.ev(`localStorage.setItem('opx_forja_u1', ${JSON.stringify(cfg())})`);
  assert.strictEqual(app.ev('forjaEnabled()'), false, 'chave sem consentimento não liga');
  app.ev(`localStorage.removeItem('opx_forja_u1'); D.consent = { forja: 1 }`);
  assert.strictEqual(app.ev('forjaEnabled()'), false, 'consentimento sem chave não liga');
  app.ev('save()');
  await app.tick(60);
  assert.strictEqual(posts(app).length, 0);
});

appTest('forja: envia o estado no formato do FORJA Life, sem chave da IA, foto nem conversas', {
  now: NOW, storage: { [KEY]: base(ON), apex_v2_key_u1: 'sk-ant-xxx', opx_forja_u1: cfg() },
  fetch: answer(200, { ok: true, received: { peso: 1 }, workouts_listed: 0, left_out: [] }),
}, async app => {
  const r = await push(app, 'true');
  assert.deepStrictEqual(r, { ok: true, received: { peso: 1 } });
  const [call] = posts(app);
  assert.strictEqual(call.url, 'https://life.decastroinc.com/api/integrations/opusx/sync');
  assert.strictEqual(call.init.method, 'POST');
  assert.strictEqual(call.init.headers.Authorization, 'Bearer ' + CHAVE);
  assert.strictEqual(call.init.credentials, 'omit');
  const sent = JSON.parse(call.init.body);
  assert.strictEqual(sent.app, 'opusx');
  assert.strictEqual(sent.schemaVersion, 4);
  assert.strictEqual(typeof sent.exportedAt, 'number');
  assert.strictEqual(sent.data.weightLog[0].lbs, 180);
  for (const k of ['apiKey', 'profilePhoto', 'photos', 'coachChats']) assert.ok(!(k in sent.data), k + ' não pode ir');
  assert.ok(!call.init.body.includes('sk-ant-xxx') && !call.init.body.includes('data:image') && !call.init.body.includes('segredo'));
  assert.ok(!call.init.body.includes(CHAVE), 'a chave do FORJA vai só no cabeçalho');
  assert.match(app.ev('forjaStatusText()'), /^Ligado · enviado /);
});

appTest('forja: o mesmo estado não é enviado duas vezes; depois de um save() vai de novo', {
  now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() }, fetch: answer(200, { ok: true, received: {} }),
}, async app => {
  await push(app, 'true');
  const before = posts(app).length;
  assert.deepStrictEqual(await push(app), { ok: true, skipped: true });
  assert.strictEqual(posts(app).length, before);
  app.advance(60000);
  app.ev('D.weightLbs = 179; save()');
  assert.strictEqual((await push(app)).ok, true);
  assert.strictEqual(posts(app).length, before + 1);
  assert.strictEqual(JSON.parse(posts(app).pop().init.body).data.weightLbs, 179);
});

appTest('forja: a chave fica só neste aparelho, fora do estado, do backup e da nuvem', {
  now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() }, fetch: answer(200, { ok: true, received: {} }),
}, async app => {
  app.ev('save()');
  assert.ok(!JSON.stringify(app.stored(KEY)).includes(CHAVE));
  assert.ok(!app.ev('JSON.stringify(sanitizeForSync(D))').includes(CHAVE));
  assert.ok(!app.ev('JSON.stringify(D)').includes(CHAVE));
  if (app.ev('typeof buildBackup') === 'function') {
    const b = await app.ev('Promise.resolve(buildBackup()).then(x => JSON.stringify(x))');
    assert.ok(!b.includes(CHAVE));
  }
});

for (const [status, body, code, texto] of [
  [401, { ok: false }, 'auth', /chave recusada/],
  [422, { ok: false }, 'invalid', /não aceitou/],
  [413, null, 'too_big', /grandes demais/],
  [500, null, 'server', /não consegui enviar/],
  [200, { ok: false }, 'server', /não consegui enviar/],
]) {
  appTest('forja: resposta ' + status + ' vira "' + code + '" e o app segue funcionando', {
    now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() }, fetch: answer(status, body),
  }, async app => {
    assert.deepStrictEqual(await push(app, 'true'), { ok: false, code });
    assert.match(app.ev('forjaStatusText()'), texto);
    assert.strictEqual(app.ev('save()'), true);
  });
}

appTest('forja: 409 (o painel já tem mais novo) não fica tentando de novo', {
  now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() }, fetch: answer(409, { ok: false }),
}, async app => {
  assert.deepStrictEqual(await push(app, 'true'), { ok: false, code: 'older' });
  const n = posts(app).length;
  await push(app);
  assert.strictEqual(posts(app).length, n + 1, 'last.ok é falso, então tenta; mas só quando chamado');
});

appTest('forja: sem rede não quebra nada e marca o erro', { now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() } }, async app => {
  assert.deepStrictEqual(await push(app, 'true'), { ok: false, code: 'network' });
  assert.match(app.ev('forjaStatusText()'), /^Ligado · /);
});

appTest('forja: endereço só https (ou a própria máquina), sem usuário e senha na URL', { now: NOW, storage: { [KEY]: base() } }, async app => {
  const clean = u => app.ev('forjaCleanUrl(' + JSON.stringify(u) + ')');
  assert.strictEqual(clean('https://life.decastroinc.com/qualquer/coisa?x=1'), 'https://life.decastroinc.com');
  assert.strictEqual(clean('http://127.0.0.1:8090'), 'http://127.0.0.1:8090');
  assert.strictEqual(clean('http://localhost:8090/'), 'http://localhost:8090');
  for (const bad of ['http://life.decastroinc.com', 'javascript:alert(1)', 'ftp://x.com', 'https://a:b@x.com', 'life', '']) assert.strictEqual(clean(bad), '', bad);
});

appTest('forja: desligar apaga a chave deste aparelho e para de enviar', {
  now: NOW, storage: { [KEY]: base(ON), opx_forja_u1: cfg() }, fetch: answer(200, { ok: true, received: {} }),
}, async app => {
  await push(app, 'true');
  app.ev('disableForja()');
  assert.strictEqual(app.stored('opx_forja_u1'), null);
  assert.strictEqual(app.stored('opx_forja_last_u1'), null);
  assert.strictEqual(app.ev('hasConsent("forja")'), false);
  const n = posts(app).length;
  app.ev('save()');
  assert.deepStrictEqual(await push(app, 'true'), { ok: false, code: 'off' });
  assert.strictEqual(posts(app).length, n);
  assert.strictEqual(app.ev('forjaStatusText()'), 'Desligado');
});

appTest('forja: aparece em Perfil → Privacidade, desligado por padrão', { now: NOW, storage: { [KEY]: base() } }, async app => {
  app.ev('renderPrivacyCard()');
  const html = app.document.getElementById('privacy-card').innerHTML;
  assert.match(html, /FORJA Life/);
  assert.match(html, /Desligado · seu painel pessoal/);
  assert.match(html, /togglePrivacy\((&quot;|')forja(&quot;|')\)/);
});
