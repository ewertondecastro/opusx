'use strict';
const test = require('node:test');
const assert = require('node:assert');
const U = require('../core/util.js');

test('escapeHtml neutraliza marcação e aspas', () => {
  assert.strictEqual(U.escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.strictEqual(U.escapeHtml("D'Angelo & cia"), 'D&#39;Angelo &amp; cia');
  assert.strictEqual(U.escapeHtml(null), '');
  assert.strictEqual(U.escapeHtml(undefined), '');
  assert.strictEqual(U.escapeHtml(0), '0');
  assert.strictEqual(U.escapeHtml('`${x}`'), '&#96;${x}&#96;');
});

test('jsArg gera literal JS seguro para onclick, inclusive com apóstrofo', () => {
  const nome = "Farmer's Walk \"pesado\" </script>";
  const attr = U.jsArg(nome);
  assert.ok(!/[<>"']/.test(attr), 'sem caracteres que quebram atributo: ' + attr);
  // o navegador desfaz as entidades do atributo antes de rodar o JS
  const unescaped = attr.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  assert.strictEqual(eval(unescaped), nome);
});

test('richText escapa antes de formatar', () => {
  assert.strictEqual(U.richText('**oi** <b>x</b>\nfim'), '<strong>oi</strong> &lt;b&gt;x&lt;/b&gt;<br>fim');
});

test('safeUrl só aceita http(s)', () => {
  assert.strictEqual(U.safeUrl('javascript:alert(1)'), '');
  assert.strictEqual(U.safeUrl('https://x.com/a'), 'https://x.com/a');
});

test('datas ISO locais: ida e volta sem escorregar de dia', () => {
  assert.strictEqual(U.isoDate(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
  const d = U.parseISO('2027-07-31');
  assert.strictEqual(d.getFullYear(), 2027); assert.strictEqual(d.getMonth(), 6); assert.strictEqual(d.getDate(), 31);
  assert.strictEqual(d.getHours(), 0);
  assert.strictEqual(U.addDaysISO('2027-02-28', 1), '2027-03-01');
  assert.strictEqual(U.addDaysISO('2028-02-28', 1), '2028-02-29');
  assert.strictEqual(U.diffDaysISO('2026-12-10', '2027-07-31'), 233);
  assert.strictEqual(U.diffDaysISO('2027-07-31', '2027-07-30'), -1);
});

test('daysLeft: o bug antigo (toDateString + T00:00:00) dava NaN; em ISO dá número', () => {
  const legado = new Date(new Date(2026, 11, 10).toDateString() + 'T00:00:00');
  assert.ok(isNaN(legado.getTime()), 'reproduz o NaN do código antigo');
  assert.strictEqual(U.diffDaysISO('2026-12-10', '2027-07-31'), 233);
});

test('formato antigo (toDateString) converte para ISO', () => {
  assert.strictEqual(U.legacyDateToISO('Mon May 26 2026'), '2026-05-26');
  assert.strictEqual(U.legacyDateToISO('Sun Sep 27 2026'), '2026-09-27');
  assert.strictEqual(U.legacyDateToISO('2026-05-26'), null);
  assert.strictEqual(U.legacyDateToISO('qualquer coisa'), null);
  assert.strictEqual(U.anyDateToISO('2026-05-26'), '2026-05-26');
  assert.strictEqual(U.anyDateToISO(new Date(2026, 4, 26).toDateString()), '2026-05-26');
});

test('semana ISO real: segunda a domingo, virada de ano', () => {
  assert.strictEqual(U.weekStartISO('2027-01-03'), '2026-12-28');   // domingo pertence à semana que começou na segunda anterior
  assert.strictEqual(U.weekStartISO('2027-01-04'), '2027-01-04');   // segunda
  assert.strictEqual(U.isoWeekKey('2027-01-03'), '2026-W53');
  assert.strictEqual(U.isoWeekKey('2027-01-04'), '2027-W01');
  assert.strictEqual(U.isoWeekKey('2026-12-10'), '2026-W50');
  assert.strictEqual(U.isoWeekKey('2024-12-30'), '2025-W01');
  assert.strictEqual(U.isoWeekKey('2021-01-03'), '2020-W53');
  // domingo e a segunda seguinte NUNCA caem na mesma semana
  assert.notStrictEqual(U.isoWeekKey('2026-12-13'), U.isoWeekKey('2026-12-14'));
  // segunda e o domingo seguinte SEMPRE caem na mesma
  assert.strictEqual(U.isoWeekKey('2026-12-14'), U.isoWeekKey('2026-12-20'));
});

test('unidades e parsing numérico', () => {
  assert.ok(Math.abs(U.kgToLb(100) - 220.46) < 0.01);
  assert.ok(Math.abs(U.lbToKg(220.46) - 100) < 0.01);
  assert.strictEqual(U.num('82,5 kg'), 82.5);
  assert.strictEqual(U.num(''), null);
  assert.strictEqual(U.clamp(5, 7, 9), 7);
});

test('safeParse nunca lança', () => {
  assert.deepStrictEqual(U.safeParse('{"a":1}'), { a: 1 });
  assert.strictEqual(U.safeParse('{corrompido', null), null);
  assert.deepStrictEqual(U.safeParse('', {}), {});
});
