'use strict';
// Fase 1, item 6 — IA, consentimento, telemetria e cadastro.
const assert = require('node:assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const { appTest } = require('./harness');
const AI = require('../core/ai.js');

const KEY = 'apex_v2_u1', API = 'apex_api_u1';
const ms = iso => new Date(iso).getTime();
const base = extra => Object.assign({ onboarded: true, name: 'Marcela Souza', weightLbs: 180, heightIn: 66, age: 35, gender: 'female', weightUnit: 'lbs', lastSavedAt: ms('2026-12-10T08:00:00'), userProfile: { goals: ['emagrecer'], limitations: ['joelho'] } }, extra || {});
const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });
const okMsg = text => json(200, { model: AI.AI_MODEL, stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }], usage: { input_tokens: 1200, output_tokens: 300 } });
const anth = handler => (url, init) => { if (/api\.anthropic\.com/.test(url)) return handler(url, init); throw new TypeError('offline (teste)'); };
const aiCalls = app => app.fetchCalls.filter(c => /api\.anthropic\.com/.test(c.url));
const ask = (app, extra) => app.ev(`window.__r=null; window.__e=null; askClaude(Object.assign({system:TRAINER_SYSTEM(true),messages:[{role:'user',content:'oi'}]}, ${JSON.stringify(extra || {})})).then(function(r){window.__r=r}).catch(function(e){window.__e={code:e.code,status:e.status,text:aiErrorText(e)}})`);

test('IA: erro HTTP vira código estável e mensagem em português, sem vazar a chave', () => {
  const cases = [[401, 'authentication_error', 'auth'], [402, 'billing_error', 'billing'], [403, 'permission_error', 'permission'], [404, 'not_found_error', 'model'],
    [413, 'request_too_large', 'too_large'], [429, 'rate_limit_error', 'rate_limit'], [529, 'overloaded_error', 'overloaded'], [500, 'api_error', 'server'], [400, 'invalid_request_error', 'bad_request']];
  for (const [status, type, code] of cases) {
    const e = AI.aiErrorFromResponse(status, { type: 'error', error: { type, message: 'x-api-key sk-ant-SEGREDO inválida' } });
    assert.strictEqual(e.code, code, status + ' → ' + code);
    assert.strictEqual(e.status, status);
    const txt = AI.aiErrorText(e);
    assert.ok(txt.length > 20 && !/SEGREDO|sk-ant/.test(txt), 'mensagem ao usuário sem o corpo bruto');
  }
  assert.strictEqual(AI.aiErrorFromResponse(400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } }).code, 'billing');
  assert.strictEqual(AI.aiErrorFromResponse(502, null).code, 'server');
});

test('IA: extrai só os blocos de texto e o JSON pedido, com ou sem cerca de código', () => {
  assert.strictEqual(AI.aiExtractText({ content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'a' }, { type: 'fallback' }, { type: 'text', text: 'b' }] }), 'a\nb');
  assert.strictEqual(AI.aiExtractText({}), '');
  assert.deepStrictEqual(AI.aiParseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepStrictEqual(AI.aiParseJson('Aqui está: {"a":{"b":2}} pronto'), { a: { b: 2 } });
  assert.throws(() => AI.aiParseJson('sem json'), e => e.code === 'bad_json');
  assert.throws(() => AI.aiParseJson('{quebrado'), e => e.code === 'bad_json');
});

test('IA: o texto de custo sai do modelo e do preço configurados', () => {
  const note = AI.aiCostNote();
  assert.ok(note.includes(AI.AI_MODEL_LABEL));
  assert.match(note, /centavos? de dólar/);
  assert.strictEqual(AI.aiCostUSD({ input_tokens: 1e6, output_tokens: 1e6 }), AI.AI_PRICE_USD_PER_MTOK.input + AI.AI_PRICE_USD_PER_MTOK.output);
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(!/\$\s?0[,.]\d+\s*por mensagem/.test(html), 'sem preço escrito à mão no HTML');
  assert.match(html, /data-ai-cost/);
  // um único lugar fala com a API e conhece o modelo
  const files = ['core', 'ui', 'data'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));
  const offenders = files.filter(f => f !== 'core/ai.js' && /api\.anthropic\.com|claude-(opus|sonnet|haiku|fable)-\d/.test(fs.readFileSync(path.join(root, f), 'utf8')));
  assert.deepStrictEqual(offenders, []);
});

appTest('IA: sem consentimento nada é enviado; recusar mantém tudo no aparelho', { now: '2026-12-10T09:00:00', storage: { [KEY]: base(), [API]: 'sk-ant-teste' }, fetch: anth(() => okMsg('ok')) }, async app => {
  ask(app);
  await app.tick(30);
  const sheet = app.document.querySelector('.dlg-opts');
  assert.ok(sheet, 'pediu consentimento antes de enviar');
  assert.match(app.document.body.textContent, /Anthropic/);
  assert.strictEqual(aiCalls(app).length, 0, 'nada saiu antes da resposta');
  sheet.querySelector('button[data-i="0"]').click();          // "Agora não"
  await app.tick(30);
  assert.strictEqual(app.ev('window.__e && window.__e.code'), 'no_consent');
  assert.strictEqual(aiCalls(app).length, 0);
  assert.ok(!app.ev('hasConsent("ai")'));
});

appTest('IA: com consentimento envia o modelo atual, sem nome nem e-mail, e devolve o texto', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ consent: { ai: 1 } }), [API]: 'sk-ant-teste' }, fetch: anth(() => okMsg('Resposta **boa**')) }, async app => {
  ask(app);
  await app.tick(40);
  assert.strictEqual(app.ev('window.__r && window.__r.text'), 'Resposta **boa**');
  const calls = aiCalls(app);
  assert.strictEqual(calls.length, 1);
  const body = JSON.parse(calls[0].init.body);
  assert.strictEqual(body.model, AI.AI_MODEL);
  assert.ok(!('thinking' in body) && !('temperature' in body), 'sem parâmetros que o modelo recusa');
  if (AI.AI_MODEL_CAPS.effort) assert.strictEqual(body.output_config.effort, 'low');
  else assert.ok(!('output_config' in body), 'o modelo atual recusa output_config.effort');
  if (!AI.AI_MODEL_CAPS.fallbacks) assert.ok(!('fallbacks' in body) && !calls[0].init.headers['anthropic-beta'], 'sem modelo de reserva');
  assert.ok(body.max_tokens >= 2000 && body.max_tokens <= 64000, 'teto de resposta dentro do limite do modelo');
  const sent = calls[0].init.body;
  assert.ok(!/Marcela|Souza|teste@|@exemplo/.test(sent), 'nome e e-mail não entram no prompt');
  assert.match(sent, /joelho/, 'limitação física (necessária para orientar) entra');
  assert.strictEqual(calls[0].init.headers['x-api-key'], 'sk-ant-teste');
});

appTest('IA: 401, 429 e 529 viram mensagens claras; recusa e resposta cortada também', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ consent: { ai: 1 } }), [API]: 'sk-ant-teste' },
  fetch: anth((url, init) => {
    const q = JSON.parse(init.body).messages[0].content;
    if (q === '401') return json(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } });
    if (q === '429') return json(429, { type: 'error', error: { type: 'rate_limit_error', message: 'rate' } });
    if (q === '529') return json(529, { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    if (q === 'recusa') return json(200, { stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'bio' }, content: [] });
    if (q === 'corte') return json(200, { stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '' }] });
    return okMsg('ok');
  }) }, async app => {
  const expect = { '401': ['auth', /chave/i], '429': ['rate_limit', /limite/i], '529': ['overloaded', /sobrecarregada/i], recusa: ['refusal', /reformular/i], corte: ['truncated', /cortada/i] };
  for (const q of Object.keys(expect)) {
    app.ev(`window.__e=null; askClaude({messages:[{role:'user',content:${JSON.stringify(q)}}]}).catch(function(e){window.__e={code:e.code,text:aiErrorText(e)}})`);
    await app.tick(40);
    assert.strictEqual(app.ev('window.__e && window.__e.code'), expect[q][0], q);
    assert.match(app.ev('window.__e.text'), expect[q][1]);
  }
});

appTest('IA: modelo de reserva só entra quando o modelo configurado aceita; se a API recusar, repete sem ele', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ consent: { ai: 1 } }), [API]: 'sk-ant-teste' },
  fetch: anth((url, init) => JSON.parse(init.body).fallbacks ? json(400, { type: 'error', error: { type: 'invalid_request_error', message: 'fallbacks: unknown beta' } }) : okMsg('sem reserva')) }, async app => {
  ask(app); await app.tick(50);
  assert.strictEqual(app.ev('window.__r && window.__r.text'), 'sem reserva');
  const first = AI.AI_MODEL_CAPS.fallbacks ? 2 : 1;
  assert.strictEqual(aiCalls(app).length, first);
  ask(app); await app.tick(50);
  assert.strictEqual(aiCalls(app).length, first + 1, 'depois disso nem tenta mais a reserva');
});

appTest('IA no coach: erro aparece no chat como mensagem e a resposta em markdown é renderizada com escape', { now: '2026-12-10T09:00:00', storage: { [KEY]: base({ consent: { ai: 1 } }), [API]: 'sk-ant-teste' },
  fetch: anth((url, init) => /quebra/.test(init.body) ? json(401, { error: { type: 'authentication_error', message: 'x' } }) : okMsg('**Faça** 3x10 <img src=x onerror=alert(1)>')) }, async app => {
  app.ev(`openCoach(); document.getElementById('coach-input').value='como treinar?'; sendCoachMsg();`);
  await app.tick(60);
  const feed = app.document.getElementById('coach-feed');
  assert.match(feed.innerHTML, /<strong>Faça<\/strong>/);
  assert.strictEqual(feed.querySelectorAll('img').length, 0);
  app.ev(`document.getElementById('coach-input').value='quebra'; sendCoachMsg();`);
  await app.tick(60);
  assert.match(feed.textContent, /chave da Anthropic foi recusada/);
  assert.ok(!app.document.getElementById('coach-typing'), 'indicador de digitação removido');
});

appTest('telemetria: desligada por padrão, nada carrega; ligada só manda propriedades sem dado de saúde', { now: '2026-12-10T09:00:00', storage: { [KEY]: base() } }, async app => {
  assert.strictEqual(app.ev('typeof window.posthog'), 'undefined', 'o script do PostHog não é carregado sem consentimento');
  assert.strictEqual(app.document.querySelectorAll('script[src*="posthog"]').length, 0);
  app.ev(`track('weight_logged', {lbs: 180})`);
  assert.strictEqual(app.ev('typeof window.posthog'), 'undefined');
  assert.deepStrictEqual(JSON.parse(app.ev(`JSON.stringify(telemetryProps({lbs:180, to:'Supino', food:'Arroz', goal_h:16, kind:'cardio', complete:true, onboarded:true}))`)), { kind: 'cardio', complete: true, onboarded: true });
  assert.ok(!/identify/.test(fs.readFileSync(path.join(__dirname, '..', 'core', 'analytics.js'), 'utf8').replace(/\/\/.*$/gm, '').split('!function')[0] + ''), 'sem identify com e-mail');
});

appTest('privacidade: o Perfil mostra os quatro destinos desligados e permite ligar e desligar', { now: '2026-12-10T09:00:00', storage: { [KEY]: base() } }, async app => {
  app.ev(`goPage('profile')`);
  await app.tick(20);
  const sw = () => Array.from(app.document.querySelectorAll('#privacy-card [role="switch"]'));
  assert.strictEqual(sw().length, 4);   // IA, backup na nuvem, FORJA Life, estatísticas
  assert.deepStrictEqual(sw().map(b => b.getAttribute('aria-checked')), ['false', 'false', 'false', 'false']);
  sw()[0].click();
  await app.tick(30);
  app.document.querySelector('.dlg-opts button[data-i="1"]').click();   // "Permitir IA"
  await app.tick(30);
  assert.strictEqual(sw()[0].getAttribute('aria-checked'), 'true');
  assert.ok(app.ev('hasConsent("ai")'));
  sw()[0].click();
  await app.tick(30);
  assert.strictEqual(sw()[0].getAttribute('aria-checked'), 'false');
  assert.ok(!app.ev('hasConsent("ai")'));
  assert.match(app.document.querySelector('[data-ai-cost]').textContent, new RegExp(AI.AI_MODEL_LABEL.replace('.', '\\.')));
});

appTest('cadastro: o campo de senha pede senha nova ao criar conta e senha atual ao entrar', { now: '2026-12-10T09:00:00', storage: { [KEY]: base() } }, async app => {
  const pass = app.document.getElementById('auth-pass');
  app.ev(`authSetMode('up')`);
  assert.strictEqual(pass.getAttribute('autocomplete'), 'new-password');
  app.ev(`authSetMode('in')`);
  assert.strictEqual(pass.getAttribute('autocomplete'), 'current-password');
});
