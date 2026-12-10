'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { loadApp } = require('./harness');

test('o app sobe sem erro de script e inicializa', async () => {
  const app = await loadApp({ now: '2027-01-04T10:00:00' });
  assert.deepStrictEqual(app.errors.map(String), []);
  assert.strictEqual(app.ev('typeof D'), 'object');
  assert.strictEqual(app.ev('_appStarted'), true);
  assert.ok(app.document.getElementById('pg-home'));
  assert.ok(app.document.getElementById('pg-home').textContent.trim().length > 50);
  app.close();
});

test('sem usuário logado, fica no overlay de login e não inicializa', async () => {
  const app = await loadApp({ user: null });
  assert.deepStrictEqual(app.errors.map(String), []);
  assert.strictEqual(app.ev('_appStarted'), false);
  app.close();
});
