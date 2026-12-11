'use strict';
// Fase 2 — jejum em modo estudo, trava de ativação, biblioteca atribuída e sem conteúdo clínico.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { appTest } = require('./harness');
const L = require('../core/limits.js');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const KEY = 'apex_v2_u1';
const st = extra => Object.assign({ schemaVersion: 3, onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', userProfile: { sex: 'm', days: 4, limitations: [] }, lastSavedAt: Date.parse('2026-12-10T08:00:00') }, extra || {});

test('trava do jejum: estudo por padrão, prática só por decisão, data padrão 2027-02-01', () => {
  assert.strictEqual(L.FAST_UNLOCK_DEFAULT, '2027-02-01');
  const g0 = L.fastGate({}, '2026-12-10');
  assert.strictEqual(g0.mode, 'study'); assert.strictEqual(g0.dateOk, false); assert.strictEqual(g0.needsConscious, true);
  // useFasting ligado sem decisão registrada e antes da data não vira prática
  assert.strictEqual(L.fastGate({ useFasting: true }, '2026-12-10').mode, 'study');
  // ativação manual consciente
  assert.strictEqual(L.fastGate({ useFasting: true, fastManualAt: 1 }, '2026-12-10').mode, 'practice');
  // a data só libera: sem useFasting continua estudo
  assert.strictEqual(L.fastGate({}, '2027-02-01').mode, 'study');
  assert.strictEqual(L.fastGate({}, '2027-02-01').dateOk, true);
  assert.strictEqual(L.fastGate({ useFasting: true }, '2027-02-01').mode, 'practice');
  // data configurável
  assert.strictEqual(L.fastGate({ useFasting: true, fastUnlockISO: '2027-06-01' }, '2027-03-01').mode, 'study');
});

test('trava do jejum: gestação bloqueia sempre; condição cardíaca só libera com liberação médica', () => {
  const preg = { useFasting: true, fastManualAt: 1, userProfile: { limitations: ['pregnancy'] }, proClearance: { pregnancy: '2026-12-01' } };
  assert.strictEqual(L.fastGate(preg, '2027-03-01').mode, 'study'); assert.strictEqual(L.fastGate(preg, '2027-03-01').blocked, 'pregnancy');
  const heart = { useFasting: true, fastManualAt: 1, userProfile: { limitations: ['heart'] } };
  assert.strictEqual(L.fastGate(heart, '2027-03-01').blocked, 'heart');
  assert.strictEqual(L.fastGate(Object.assign({}, heart, { proClearance: { heart: '2026-12-01' } }), '2027-03-01').mode, 'practice');
  // a limitação escrita só na observação também vale
  assert.strictEqual(L.fastGate({ useFasting: true, fastManualAt: 1, userProfile: { limitations: [], limitationsNote: 'Estou grávida de 5 meses' } }, '2027-03-01').blocked, 'pregnancy');
});

test('horas de jejum: personalizado até 16 h, presets só 14 e 16', () => {
  assert.strictEqual(L.clampFastHours(20, L.FAST_MAX_CUSTOM_H), 16);
  assert.strictEqual(L.clampFastHours(47, L.FAST_MAX_CUSTOM_H), 16);
  assert.strictEqual(L.clampFastHours(13, L.FAST_MAX_CUSTOM_H), 13);
  assert.strictEqual(L.clampFastHours(0, 16), null);
  assert.deepStrictEqual(L.FAST_PRESET_HOURS, [14, 16]);
  assert.strictEqual(L.FAST_MAX_H, 16);
  const html = read('index.html');
  assert.ok(!/setProto\((20|24|36)/.test(html), 'presets extremos fora do HTML');
  assert.ok(!/OMAD|36H|20:4|18:6/.test(html + read('ui/fasting.js') + read('core/i18n.js')));
});

test('Academia do Jejum: atribuída a Adriana Sant\'Anna, sem protocolos clínicos, sem doses e sem pseudociência', () => {
  const src = read('data/academia-jejum.js');
  assert.match(src, /Adriana Sant'Anna/);
  for (const banned of ['diabetes', 'remissão', 'depress', 'autismo', 'autoimun', 'tireoide', 'SOP', 'endometriose', 'enxaqueca', 'ansiedade', 'infecç', 'bariátrica', 'lactante', 'tentante', 'idosos', 'menopausa', 'lipedema', 'triglicer',
    'D-manose', 'cranberry', 'orégano', 'ferro', 'CoQ10', 'D3', 'K2', 'creatina', 'Creatina', 'toxinas', 'Aterramento', 'aterramento', 'Shot', 'Raspe a língua', '24h', '36']) {
    assert.ok(!src.includes(banned), 'não deveria conter: ' + banned);
  }
  const all = read('ui/coaches.js') + read('ui/home.js') + read('ui/fasting.js') + read('core/i18n.js');
  assert.ok(!/3[–-]5 ?g|3 a 5 g/.test(all), 'sem dose de creatina');
  assert.ok(!/Opus 15|Seca Barriga/.test(all), 'modo legado fora dos prompts');
  assert.ok(!/Cetose|Autofagia Profunda|Limpeza celular|queima de gordura visceral/i.test(read('core/i18n.js')), 'zonas sem promessa');
  assert.ok(!/renderBiohack|AJ_BIOHACK|biohack-card/.test(all + read('index.html') + read('ui/nav.js')), 'checklist de biohacking removido');
});

appTest('jejum: app novo abre em modo estudo, sem cronômetro, com a biblioteca atribuída', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('fast')`); await app.tick(20);
  const doc = app.document;
  assert.strictEqual(app.ev('D.useFasting'), false);
  assert.strictEqual(app.ev('fastingOn()'), false);
  assert.ok([...doc.querySelectorAll('.fast-practice-only')].every(e => e.style.display === 'none'), 'cronômetro e protocolos escondidos');
  assert.strictEqual(doc.getElementById('nav-fast').style.display, '', 'aba continua visível');
  assert.strictEqual(doc.getElementById('h-fast-bar-wrap').style.display, 'none', 'sem atalho de jejum na Home');
  const gate = doc.getElementById('fast-gate').textContent;
  assert.match(gate, /MODO ESTUDO/); assert.match(gate, /Adriana Sant'Anna/); assert.match(gate, /01\/02\/2027/);
  const lib = doc.getElementById('fast-library').textContent;
  assert.match(lib, /ACADEMIA DO JEJUM/); assert.match(lib, /Adriana Sant'Anna/); assert.match(lib, /Não é prescrição/);
  assert.strictEqual(doc.querySelectorAll('#fast-library button').length, 6, 'só os roteiros por objetivo');
  // iniciar jejum em modo estudo não faz nada
  app.ev('toggleFast()');
  assert.strictEqual(app.ev('D.fastStart'), null);
  app.ev('setCustom(12)'); assert.notStrictEqual(app.ev('D.fastH'), 12);
  assert.deepStrictEqual(app.errors, []);
});

appTest('jejum: ativação manual pede confirmação consciente; personalizado para em 16 h; dá para voltar ao estudo', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  app.ev(`goPage('fast')`); await app.tick(20);
  const doc = app.document;
  app.ev('fastActivate()'); await app.tick(20);
  const dlg = doc.querySelector('.dlg-opts');
  assert.match(doc.body.textContent, /Ativar antes da data\?/);
  assert.match(doc.body.textContent, /gestantes/);
  dlg.querySelector('button[data-i="0"]').click(); await app.tick(20);          // "Continuar estudando"
  assert.strictEqual(app.ev('fastingOn()'), false);
  app.ev('fastActivate()'); await app.tick(20);
  doc.querySelector('.dlg-opts button[data-i="1"]').click(); await app.tick(20);
  assert.strictEqual(app.ev('fastingOn()'), true);
  assert.ok(app.ev('D.fastManualAt') > 0);
  assert.ok([...doc.querySelectorAll('.fast-practice-only')].every(e => e.style.display === ''));
  assert.strictEqual(doc.querySelectorAll('#proto-grid .proto-card').length, 2, 'só 14:10 e 16:8');
  app.ev('setCustom(30)');
  assert.strictEqual(app.ev('D.fastH'), 16);
  app.ev('toggleFast()');
  assert.ok(app.ev('D.fastStart') > 0);
  app.ev('toggleFast()'); await app.tick(20);
  app.ev('fastDeactivate()'); await app.tick(20);
  doc.querySelector('.dlg-opts button[data-i="1"]').click(); await app.tick(20);
  assert.strictEqual(app.ev('fastingOn()'), false);
  assert.strictEqual(app.stored(KEY).useFasting, false);
  assert.deepStrictEqual(app.errors, []);
});

appTest('jejum: onboarding e reconstrução de objetivo não ligam a prática; coração sem liberação fica bloqueado', { now: '2026-12-10T09:00:00',
  storage: { [KEY]: st({ userProfile: { sex: 'm', days: 4, goals: ['fat'], limitations: ['heart'] } }) } }, async app => {
  app.ev(`try{ rebuildFromGoal(); }catch(e){}`); await app.tick(30);
  app.ev(`try{ autoSetupFromProfile(); }catch(e){}`); await app.tick(30);
  assert.strictEqual(app.ev('D.useFasting'), false);
  app.ev(`goPage('fast')`); await app.tick(20);
  assert.match(app.document.getElementById('fast-gate').textContent, /liberação do seu médico/);
  app.ev('fastActivate()'); await app.tick(20);
  assert.strictEqual(app.ev('fastingOn()'), false);
  assert.strictEqual(app.document.querySelector('.dlg-opts'), null, 'nem abre a confirmação');
  // os prompts levam as regras de segurança e não prescrevem
  const sys = app.ev('TRAINER_SYSTEM(true) + NUT_SYSTEM(true) + COACH_SYSTEM(true) + FAST_COACH_SYSTEM(true)');
  assert.match(sys, /Condição cardíaca: sem HIIT/);
  assert.match(sys, /não diagnostica/i);
  assert.match(sys, /Não diagnostique, não prescreva jejum/);
  assert.ok(!/Opus 15|Seca Barriga|especialista em jejum intermitente/.test(sys));
});

appTest('coach sem chave: dor e tontura vêm antes das dicas, com palavra inteira', { now: '2026-12-10T09:00:00', storage: { [KEY]: st() } }, async app => {
  const fb = (m, t) => app.ev(`_coachFallback(${JSON.stringify(m)}, ${JSON.stringify(t)})`);
  assert.match(fb('senti dor no joelho na série de agachamento', 'trainer'), /parar o exercício que dói/);
  assert.match(fb('quantas séries? deu uma tontura', 'trainer'), /Pare, sente/);
  assert.match(fb('dor no peito no cardio', 'trainer'), /procure atendimento médico/);
  assert.ok(!/dói/.test(fb('como dormir melhor para recuperar', 'trainer')), '"dormir" não é "dor"');
  assert.match(fb('como dormir melhor para recuperar', 'trainer'), /7 horas/);
  assert.ok(!/dói/.test(fb('meu treinador falou de séries', 'trainer')));
  assert.match(fb('quanto de creatina tomar?', 'nut'), /não indica produto nem dose/);
  assert.match(fb('como treinar cardio para ter mais energia', 'trainer'), /Zona 2/);
});
