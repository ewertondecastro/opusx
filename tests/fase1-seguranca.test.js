'use strict';
// Fase 1, item 6 — sanitização: texto do usuário, de backup, do Gist ou da IA nunca vira marcação nem código.
const assert = require('node:assert');
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const { appTest } = require('./harness');
const U = require('../core/util.js');

const KEY = 'apex_v2_u1';
const ms = iso => new Date(iso).getTime();
const XSS = `"><img src=x onerror="window.__pwned=(window.__pwned||0)+1"><script>window.__pwned=99</script>`;
const APOS = `Remada 45° d'água "pesada" </div>`;

test('escapeHtml: neutraliza os cinco caracteres e aceita qualquer tipo', () => {
  assert.strictEqual(U.escapeHtml(`<a href="x" onclick='y'>&</a>`), '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  assert.strictEqual(U.escapeHtml(null), '');
  assert.strictEqual(U.escapeHtml(undefined), '');
  assert.strictEqual(U.escapeHtml(0), '0');
  assert.strictEqual(U.escapeHtml(12.5), '12.5');
});

test('jsArg / jsVal / jsJson: argumento de handler inline seguro mesmo com aspas e apóstrofo', () => {
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<body></body>', { runScripts: 'dangerously' });
  const w = dom.window; w.got = [];
  w.eval('function take(){ got.push(Array.from(arguments)); }');
  const cases = [APOS, XSS, `a\\'b`, `fim de linha`, `</script>`, ''];
  for (const c of cases) {
    w.document.body.innerHTML = `<button onclick="take(${U.jsArg(c)},${U.jsVal(7)},${U.jsVal(c)},${U.jsJson([c, { n: c }])})">x</button>`;
    w.document.querySelector('button').click();
    const got = w.got.pop();
    assert.ok(got, 'o handler rodou para ' + JSON.stringify(c));
    assert.strictEqual(got[0], c);
    assert.strictEqual(got[1], 7);
    assert.strictEqual(got[2], c);
    assert.strictEqual(got[3][0], c);
    assert.strictEqual(got[3][1].n, c);
    assert.strictEqual(w.document.body.children.length, 1, 'nada vazou do atributo');
  }
  dom.window.close();
});

// Estado montado como viria de um backup ou Gist adulterado: marcação em todo campo de texto.
const hostile = () => ({
  onboarded: true, name: XSS, weightLbs: 180, heightIn: 66, age: 35, gender: 'female', weightUnit: 'lbs',
  goals: [XSS], limitations: [XSS], trainingFocus: XSS, lastSavedAt: ms('2026-12-10T08:00:00'),
  weightLog: [{ date: '2026-12-08', lbs: 181, ts: ms('2026-12-08T08:00:00'), note: XSS }, { date: '2026-12-09', lbs: 180, ts: ms('2026-12-09T08:00:00') }],
  fastHistory: [{ ts: ms('2026-12-08T12:00:00'), start: ms('2026-12-07T20:00:00'), end: ms('2026-12-08T12:00:00'), hours: 16, goal: XSS, complete: true, note: XSS }],
  workoutHistory: [{ ts: ms('2026-12-08T18:00:00'), title: XSS, complete: true, date: '2026-12-08', note: XSS, feedback: XSS }],
  cardioLog: [{ ts: ms('2026-12-08T18:00:00'), date: '2026-12-08', min: 20, type: XSS }],
  reports: [{ ts: ms('2026-12-07T18:00:00'), type: 'week', label: XSS, text: XSS }],
  extraFoods: { '2026-12-10': [{ name: XSS, kcal: 70, prot: 6, time: XSS, ts: 1 }] },
  planMode: 'custom',
  customPlan: { active: true, sessions: [{ id: 111, name: XSS, focus: XSS, exercises: [{ name: APOS, sets: 3, reps: XSS, rest: XSS, load: XSS, notes: XSS }, { name: XSS, sets: 3, reps: '10', rest: '60s' }] }], schedule: { Thu: 111 } },
  quickWorkout: { id: 222, name: XSS, focus: XSS, exercises: [{ name: XSS, sets: 2, reps: '10', rest: '60s', load: XSS }], ts: ms('2026-12-10T08:00:00'), quick: true },
  exNotes: { cu_111_ex_0: XSS }, exSub: { cu_111_ex_0: { name: XSS, detail: XSS } },
  aiHistory: [{ role: 'user', content: XSS }, { role: 'bot', content: '**ok** ' + XSS }],
  coachHistory: [{ role: 'user', content: XSS }, { role: 'bot', content: XSS }],
  nutHistory: [{ role: 'bot', content: XSS }], fastCoachHistory: [{ role: 'bot', content: XSS }],
  prByName: { [XSS]: { load: 100, date: '2026-12-08', ts: 1 } },
  loadByName: { [XSS]: { load: XSS, ts: 1 } },
});

const PAGES = ['home', 'workout', 'fast', 'nutrition', 'history', 'profile', 'cut', 'home'];
function assertClean(app, where) {
  assert.strictEqual(app.ev('window.__pwned'), undefined, 'código injetado rodou em ' + where);
  assert.strictEqual(app.document.querySelectorAll('img[src="x"]').length, 0, 'marcação injetada virou elemento em ' + where);
  assert.strictEqual(app.document.querySelectorAll('body script:not([src])').length, 0, 'script injetado em ' + where);
  // todo handler inline continua sendo JavaScript válido (apóstrofo e aspas não quebram o atributo)
  const bad = app.ev(`Array.from(document.querySelectorAll('[onclick],[oninput],[onchange],[onblur],[onkeydown]')).map(function(e){
    return ['onclick','oninput','onchange','onblur','onkeydown'].map(function(a){ var v=e.getAttribute(a); if(!v) return null; try{ new Function(v); return null; }catch(err){ return v.slice(0,120); } }).filter(Boolean);
  }).reduce(function(a,b){ return a.concat(b); },[]).join(' || ')`);
  assert.strictEqual(bad, '', 'handler inline quebrado em ' + where);
}

appTest('sanitização: estado hostil (backup/Gist) não injeta marcação em nenhuma tela', { now: '2026-12-10T09:00:00', storage: { [KEY]: hostile() } }, async app => {
  for (const pg of PAGES) {
    app.ev(`goPage('${pg}')`);
    await app.tick(15);
    assertClean(app, 'pg-' + pg);
  }
  // sheets e listas que abrem por ação
  const actions = [
    `openAlternatives(${JSON.stringify(APOS)},'cu','cu_111_ex_0')`,
    `openAlternatives(${JSON.stringify(XSS)},'cu','cu_111_ex_1')`,
    `typeof openStreakDetail==='function'&&openStreakDetail()`,
    `typeof renderReportsHistory==='function'&&renderReportsHistory()`,
    `typeof renderCustomPlan==='function'&&renderCustomPlan()`,
    `typeof renderQuickWorkout==='function'&&renderQuickWorkout()`,
    `typeof openFoodSub==='function'&&openFoodSub(${JSON.stringify(XSS)},[{name:${JSON.stringify(XSS)},qty:${JSON.stringify(XSS)}}])`,
    `typeof appendAiMsg==='function'&&document.querySelector('.ai-chat-feed')&&appendAiMsg(document.querySelector('.ai-chat-feed').id,'bot',${JSON.stringify(XSS)})`,
    `typeof celebrate==='function'&&celebrate(${JSON.stringify(XSS)},${JSON.stringify(XSS)})`,
    `toast(${JSON.stringify(XSS)})`,
  ];
  for (const a of actions) {
    app.ev(a);
    await app.tick(15);
    assertClean(app, a.slice(0, 50));
  }
  assert.deepStrictEqual(app.errors.map(String), [], 'sem erro de script');
});

appTest('sanitização: nome com apóstrofo abre as alternativas e mantém o nome inteiro', { now: '2026-12-10T09:00:00', storage: { [KEY]: hostile() } }, async app => {
  app.ev(`goPage('workout')`);
  await app.tick(15);
  const btn = app.ev(`(function(){ var all=Array.from(document.querySelectorAll('[onclick]')); var b=all.find(function(e){ return /openAlternatives\\(/.test(e.getAttribute('onclick')) && /Remada 45/.test(e.getAttribute('onclick')); }); if(!b) return 'sem botão'; window.__alt=null; var orig=openAlternatives; openAlternatives=function(n){ window.__alt=n; }; b.click(); openAlternatives=orig; return window.__alt; })()`);
  assert.strictEqual(btn, APOS);
});

appTest('sanitização: resposta de IA em markdown vira negrito e lista, nunca marcação crua', { now: '2026-12-10T09:00:00', storage: { [KEY]: { onboarded: true, name: 'Ana', weightLbs: 180, heightIn: 66, age: 35, gender: 'female' } } }, async app => {
  const html = app.ev(`mdToHtml(${JSON.stringify('## Plano\n**forte** e *leve*\n- item <b>um</b>\n' + XSS)})`);
  assert.match(html, /<strong>forte<\/strong>/);
  assert.match(html, /<em>leve<\/em>/);
  assert.ok(!/<img|<script|<b>/.test(html), 'marcação da IA foi escapada');
  assert.match(html, /&lt;b&gt;um&lt;\/b&gt;/);
});

test('sanitização (estático): nenhum template com marcação interpola valor sem escape fora da lista revisada', () => {
  // Guarda contra regressão: nomes de campos de texto livre nunca aparecem crus dentro de um template HTML.
  const root = path.join(__dirname, '..');
  const files = ['core', 'ui', 'data'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));
  const risky = /\$\{\s*(?:[\w$.[\]]+\.)?(name|title|notes?|detail|focus|label|text|content|feedback|reps|rest|load|qty|time|desc|msg|why)\s*(?:\|\|[^}]*)?\}/g;
  const hits = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    src.split('\n').forEach((line, i) => {
      if (!/<[a-z][^>]*>/i.test(line)) return;                  // só linhas com marcação
      let m; risky.lastIndex = 0;
      while ((m = risky.exec(line))) hits.push(f + ':' + (i + 1) + ' ' + m[0]);
    });
  }
  assert.deepStrictEqual(hits, []);
});

test('segurança (estático): sem onclick montado com replace de apóstrofo', () => {
  const root = path.join(__dirname, '..');
  const files = ['core', 'ui', 'data'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));
  const hits = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    src.split('\n').forEach((line, i) => { if (/on\w+="[^"]*\$\{[^}]*\.replace\(\/'\/g/.test(line)) hits.push(f + ':' + (i + 1)); });
  }
  assert.deepStrictEqual(hits, []);
});
