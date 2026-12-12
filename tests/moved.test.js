// Mudança de endereço: o GitHub Pages leva para ewertondecastro.com/opusx sem deixar dados presos.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const M = require('../core/moved.js');
const { appTest, ROOT } = require('./harness');

const OLD = 'ewertondecastro.github.io';

test('endereço: fora do GitHub Pages nada acontece', () => {
  assert.strictEqual(M.decide({ hostname: 'ewertondecastro.com', search: '', keys: ['apex_v2_u1'] }), 'stay');
  assert.strictEqual(M.decide({ hostname: 'localhost', search: '', keys: [] }), 'stay');
  assert.strictEqual(M.decide({ hostname: 'opusx.test', search: '', keys: [] }), 'stay');
  assert.strictEqual(M.decide({ hostname: 'ewertondecastro.github.io.evil.com', search: '', keys: [] }), 'stay');
  assert.strictEqual(M.decide(null), 'stay');
});

test('endereço: no GitHub Pages sem dados, redireciona', () => {
  assert.strictEqual(M.decide({ hostname: OLD, search: '', keys: [] }), 'redirect');
  // preferências e chaves auxiliares não contam como dados do usuário
  assert.strictEqual(M.decide({ hostname: OLD, search: '?x=1', keys: ['apex_lang', 'apex_theme', 'opx_upd_snooze'] }), 'redirect');
});

test('endereço: no GitHub Pages com dados, avisa em vez de redirecionar', () => {
  for (const k of ['apex_v2', 'apex_v2_abc123', 'apex_v1', 'apex_v2_abc123_corrupt']) {
    assert.strictEqual(M.decide({ hostname: OLD, search: '', keys: ['apex_lang', k] }), 'notice', k);
  }
});

test('endereço: ?ficar=1 mantém no endereço antigo', () => {
  assert.strictEqual(M.decide({ hostname: OLD, search: '?ficar=1', keys: [] }), 'stay');
  assert.strictEqual(M.decide({ hostname: OLD, search: '?a=b&ficar=1', keys: ['apex_v2'] }), 'stay');
  assert.strictEqual(M.decide({ hostname: OLD, search: '?naoficar=1', keys: [] }), 'redirect');
  assert.strictEqual(M.decide({ hostname: OLD, search: '?ficar=10', keys: [] }), 'redirect');
});

test('endereço: o destino mantém caminho, query e hash', () => {
  assert.strictEqual(M.target({ pathname: '/opusx/', search: '', hash: '' }), 'https://ewertondecastro.com/opusx/');
  assert.strictEqual(M.target({ pathname: '/opusx/', search: '?a=1', hash: '#treino' }), 'https://ewertondecastro.com/opusx/?a=1#treino');
  assert.strictEqual(M.target({ pathname: '/opusx/index.html', search: '', hash: '' }), 'https://ewertondecastro.com/opusx/index.html');
});

test('endereço: run() redireciona, avisa ou fica conforme o aparelho', () => {
  const fake = (hostname, search, store, session) => {
    const keys = Object.keys(store);
    const calls = [];
    const listeners = [];
    return {
      calls, listeners,
      location: { hostname, search, pathname: '/opusx/', hash: '', replace: u => calls.push(u) },
      localStorage: { get length() { return keys.length; }, key: i => keys[i] },
      sessionStorage: { getItem: k => (session || {})[k] || null, setItem() {} },
      document: { body: null, addEventListener: (ev, fn) => listeners.push(ev) },
    };
  };
  let w = fake(OLD, '', {});
  assert.strictEqual(M.run(w), 'redirect');
  assert.deepStrictEqual(w.calls, ['https://ewertondecastro.com/opusx/']);

  w = fake(OLD, '', { apex_v2_u1: '{}' });
  assert.strictEqual(M.run(w), 'notice');
  assert.deepStrictEqual(w.calls, [], 'com dados não redireciona');
  assert.deepStrictEqual(w.listeners, ['DOMContentLoaded'], 'aviso espera o body existir');

  w = fake(OLD, '', { apex_v2_u1: '{}' }, { opx_moved_seen: '1' });
  assert.strictEqual(M.run(w), 'stay', 'quem já viu o aviso nesta sessão segue no app');
  assert.deepStrictEqual(w.listeners, []);

  w = fake('ewertondecastro.com', '', { apex_v2_u1: '{}' });
  assert.strictEqual(M.run(w), 'stay');
  assert.deepStrictEqual(w.calls, []);
});

test('endereço: moved.js é o primeiro script do index.html', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const first = /<script\b[^>]*\bsrc="([^"]+)"/.exec(html);
  assert.strictEqual(first && first[1], 'core/moved.js');
  assert.ok(html.indexOf('core/moved.js') < html.indexOf('</head>'), 'carrega no head, antes da tela aparecer');
});

appTest('endereço: no endereço oficial o app sobe sem aviso', { now: '2026-12-12T15:00:00' }, async app => {
  assert.strictEqual(app.ev('typeof OpusMoved'), 'object');
  assert.strictEqual(app.ev('!!document.getElementById("moved-ov")'), false);
});

appTest('endereço: o aviso mostra o endereço novo, leva até ele e some ao continuar', { now: '2026-12-12T15:00:00' }, async app => {
  app.ev('OpusMoved.notice(document, "https://ewertondecastro.com/opusx/?a=1")');
  assert.strictEqual(app.ev('document.getElementById("moved-url").textContent'), 'ewertondecastro.com/opusx');
  assert.strictEqual(app.ev('document.getElementById("moved-go").getAttribute("href")'), 'https://ewertondecastro.com/opusx/?a=1');
  assert.strictEqual(app.ev('document.getElementById("moved-ov").getAttribute("role")'), 'dialog');
  // segunda chamada não empilha outro aviso
  app.ev('OpusMoved.notice(document, "https://ewertondecastro.com/opusx/")');
  assert.strictEqual(app.ev('document.querySelectorAll("#moved-ov").length'), 1);
  // texto que o usuário lê: 14px ou mais
  const small = app.ev('[...document.querySelectorAll("#moved-ov [style]")].map(e => parseInt(e.style.fontSize, 10)).filter(n => n && n < 14).length');
  assert.strictEqual(small, 0);
  app.ev('document.getElementById("moved-stay").click()');
  assert.strictEqual(app.ev('!!document.getElementById("moved-ov")'), false);
  assert.strictEqual(app.ev('sessionStorage.getItem("opx_moved_seen")'), '1');
});
