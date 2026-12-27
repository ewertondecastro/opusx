// Falha ao gravar ou ler fotos sempre vira aviso: nunca silêncio, nunca um backup incompleto com cara de completo.
'use strict';
const assert = require('node:assert');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const opts = () => ({ now: '2026-12-10T09:00:00', storage: { [KEY]: { onboarded: true, schemaVersion: 2, name: 'Ana', weightLog: [{ date: '2026-12-09', lbs: 180, ts: 5 }] } } });
const PHOTO = `{ id: 'p_1', date: '2026-12-08', ts: 1, img: 'data:image/jpeg;base64,AAAA' }`;
const limit = p => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('ficou sem resposta')), 1500))]);
const arr = x => Array.from(x);
// Sem espaço, o navegador só avisa por "abort", na hora de confirmar: o pedido em si já tinha dado certo.
const abortOn = (app, method) => app.ev(`photoDB().then(db => { const real = db.transaction.bind(db);
  db.transaction = (...a) => { const tx = real(...a), os = tx.objectStore.bind(tx);
    tx.objectStore = n => { const s = os(n), m = s['${method}'].bind(s); s['${method}'] = (...x) => { const r = m(...x); r.addEventListener('success', () => tx.abort()); return r; }; return s; };
    return tx; }; window.__undo = () => { db.transaction = real; }; })`);
const spy = app => app.ev(`window.__t = []; window.__files = []; toast = m => { window.__t.push(m); };
  URL.createObjectURL = b => { window.__files.push(b); return 'blob:x'; }; HTMLAnchorElement.prototype.click = function () {};`);

for (const [fn, method, call] of [['photoPut', 'put', `photoPut(${PHOTO})`], ['photoDel', 'delete', `photoDel('p_1')`]]) {
  appTest(fn + ': gravação cancelada pelo navegador vira erro em vez de ficar sem resposta', opts(), async app => {
    await abortOn(app, method);
    await assert.rejects(limit(app.ev(call)), e => !/sem resposta/.test(String(e && e.message)));
  });
}

appTest('foto nova com o aparelho cheio: aparece o aviso', opts(), async app => {
  spy(app);
  app.ev(`HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} }); HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,AAAA';
    window.Image = class { set src(v) { this.width = 10; this.height = 10; setTimeout(() => this.onload(), 0); } };`);
  await abortOn(app, 'put');
  app.ev(`handleProgressPhoto({ files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })], value: '' })`);
  await app.tick(250);
  const t = arr(app.ev('window.__t'));
  assert.ok(t.some(m => /Não consegui salvar a foto/.test(m)), 'avisos: ' + t.join(' | '));
  assert.ok(!t.some(m => /Foto salva/.test(m)));
});

appTest('foto recusada por falta de espaço: o motivo chega a quem chamou', opts(), async app => {
  // o banco falso guarda o erro do pedido; aqui o pedido falha de verdade (id repetido com add) e o motivo tem de vir inteiro
  await app.ev(`photoPut(${PHOTO})`);
  await app.ev(`photoDB().then(db => { const P = Object.getPrototypeOf(db.transaction('photos').objectStore('photos')); window.__p = P.put; P.put = P.add; window.__un = () => { P.put = window.__p; }; })`);
  await assert.rejects(limit(app.ev(`photoPut(${PHOTO})`)), e => e.name === 'ConstraintError');
  app.ev('window.__un()');
});

const exportWithBrokenPhotos = async (app, button) => {
  spy(app);
  app.ev(`photoAll = async () => { throw new Error('banco ilegível'); }`);
  const p = app.ev('exportBackup()');
  await app.tick(80);
  assert.strictEqual(app.ev('window.__files.length'), 0, 'nada é baixado antes da resposta');
  assert.match(app.document.body.textContent, /Não consegui ler suas fotos/);
  [...app.document.querySelectorAll('.dlg-ov button')].find(b => b.textContent.trim() === button).click();
  await limit(p);
};
appTest('exportar sem conseguir ler as fotos: avisa, e cancelar não baixa nada', opts(), async app => {
  await exportWithBrokenPhotos(app, 'Cancelar');
  assert.strictEqual(app.ev('window.__files.length'), 0);
  assert.ok(!arr(app.ev('window.__t')).some(m => /exportado/.test(m)));
});
appTest('exportar sem conseguir ler as fotos: quem aceita baixa só os dados, e a mensagem diz isso', opts(), async app => {
  await exportWithBrokenPhotos(app, 'Exportar sem fotos');
  assert.strictEqual(app.ev('window.__files.length'), 1);
  assert.ok(arr(app.ev('window.__t')).some(m => /exportado sem as fotos/.test(m)));
});
appTest('exportar normal, com e sem fotos, continua direto e sem pergunta', opts(), async app => {
  spy(app);
  await limit(app.ev('exportBackup()'));
  await app.ev(`photoPut(${PHOTO})`);
  await limit(app.ev('exportBackup()'));
  assert.deepStrictEqual(arr(app.ev('window.__t')), ['Backup exportado ✓', 'Backup exportado com 1 fotos ✓']);
  assert.strictEqual(app.ev('window.__files.length'), 2);
});
