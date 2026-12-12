'use strict';
const assert = require('node:assert');
const { appTest } = require('./harness');

appTest('o app sobe sem erro de script e inicializa', { now: '2027-01-04T10:00:00' }, async app => {
  assert.strictEqual(app.ev('typeof D'), 'object');
  assert.strictEqual(app.ev('_appStarted'), true);
  assert.ok(app.document.getElementById('pg-home'));
  assert.ok(app.document.getElementById('pg-home').textContent.trim().length > 50);
});

appTest('sem usuário logado, fica no overlay de login e não inicializa', { user: null }, async app => {
  assert.strictEqual(app.ev('_appStarted'), false);
});
