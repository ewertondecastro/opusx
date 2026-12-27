// Restaurar um backup não pode custar as fotos nem os dados que já estavam no aparelho.
'use strict';
const assert = require('node:assert');
const { appTest } = require('./harness');

const KEY = 'apex_v2_u1';
const img = s => 'data:image/jpeg;base64,' + s;
const base = extra => Object.assign({ onboarded: true, schemaVersion: 2, name: 'Ana', weightLog: [{ date: '2026-12-09', lbs: 180, ts: 5 }], consent: { cloud: 1 } }, extra);
const opts = extra => Object.assign({ now: '2026-12-10T09:00:00', storage: { [KEY]: base(), apex_theme: 'gold' } }, extra);
const data = { onboarded: true, name: 'Bia', weightLog: [{ date: '2026-12-01', lbs: 150, ts: 1 }] };
const file = photos => JSON.stringify({ app: 'opusx', kind: 'backup', schemaVersion: 2, exportedAt: 1, prefs: { theme: 'blue' }, data, photos });
const cloud = JSON.stringify({ data, savedAt: 1, version: 3 });
const NEW = [{ id: 'p_new', date: '2026-12-01', ts: 2, img: img('BBBB') }, { id: 'p_new2', date: '2026-12-02', ts: 3, img: img('CCCC') }];

const seed = app => app.ev(`photoPut({ id: 'p_old', date: '2026-12-08', ts: 1, img: '${img('AAAA')}' })`);
const ids = async app => Array.from(await app.ev('photoAll()')).map(p => p.id).sort();
const apply = (app, text, mode) => app.ev(`applyBackup(inspectBackup(${JSON.stringify(text)}), '${mode}')`);
const fullDisk = app => app.ev(`window.__set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { if (k === '${KEY}' && /Bia|2026-12-01/.test(v)) { const e = new Error('cheio'); e.name = 'QuotaExceededError'; throw e; } return window.__set.call(this, k, v); };`);
// disco cheio no meio das fotos: a transação aborta (é assim que o navegador avisa) na segunda foto do backup
const photosFail = app => app.ev(`(() => { const P = indexedDB.open('sonda'); return new Promise(r => { P.onupgradeneeded = e => { const s = e.target.result.createObjectStore('x', { keyPath: 'id' }); const proto = Object.getPrototypeOf(s), put = proto.put;
  proto.put = function (rec) { if (rec && rec.id === 'p_new2') { this.transaction.abort(); throw new Error('cheio'); } return put.apply(this, arguments); }; window.__unput = () => { proto.put = put; }; }; P.onsuccess = () => { P.result.close(); r(); }; }); })()`);
const limit = p => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('restauração travou')), 3000))]);
const dialogText = app => app.document.body.textContent;

appTest('restaurar da nuvem com "substituir" mantém as fotos do aparelho (a nuvem não guarda fotos)', opts(), async app => {
  await seed(app);
  await apply(app, cloud, 'replace');
  assert.strictEqual(app.ev('D.name'), 'Bia', 'os dados foram trocados');
  assert.deepStrictEqual(await ids(app), ['p_old']);
});

appTest('arquivo sem fotos com "substituir" mantém as fotos do aparelho', opts(), async app => {
  await seed(app);
  await apply(app, file([]), 'replace');
  assert.deepStrictEqual(await ids(app), ['p_old']);
});

appTest('arquivo com fotos com "substituir" troca as fotos', opts(), async app => {
  await seed(app);
  const r = await apply(app, file(NEW), 'replace');
  assert.deepStrictEqual(await ids(app), ['p_new', 'p_new2']);
  assert.ok(r.ok && r.photosOk);
});

appTest('mesclar junta as fotos dos dois lados', opts(), async app => {
  await seed(app);
  await apply(app, file(NEW), 'merge');
  assert.deepStrictEqual(await ids(app), ['p_new', 'p_new2', 'p_old']);
});

appTest('foto ilegível no arquivo: as fotos do aparelho não são apagadas', opts(), async app => {
  await seed(app);
  await apply(app, file([NEW[0], { id: 'p_ruim', img: 'xxx' }]), 'replace');
  assert.ok((await ids(app)).includes('p_old'));
});

for (const mode of ['replace', 'merge']) {
  appTest('sem espaço para gravar os dados (' + mode + '): nada muda, nem dados, nem fotos, nem preferências, nem a nuvem', opts(), async app => {
    await seed(app);
    fullDisk(app);
    const r = await apply(app, file(NEW), mode);
    app.ev('Storage.prototype.setItem = window.__set');
    assert.strictEqual(r.ok, false);
    assert.strictEqual(app.ev('D.name'), 'Ana', 'memória voltou ao que era');
    assert.deepStrictEqual(Array.from(app.ev('D.weightLog.map(w=>w.date)')), ['2026-12-09']);
    assert.strictEqual(app.stored(KEY).name, 'Ana', 'disco intacto');
    assert.deepStrictEqual(await ids(app), ['p_old']);
    assert.strictEqual(app.window.localStorage.getItem('apex_theme'), 'gold');
    assert.strictEqual(app.ev('cloudReplacePending()'), false, 'não manda trocar a cópia da nuvem');
  });
}

appTest('fotos não couberam: as antigas ficam inteiras, nenhuma nova pela metade, e a restauração não trava', opts(), async app => {
  await seed(app);
  await photosFail(app);
  const r = await limit(apply(app, file(NEW), 'replace'));
  app.ev('window.__unput()');
  assert.deepStrictEqual(await ids(app), ['p_old']);
  assert.strictEqual(r.ok, true, 'os dados entraram');
  assert.strictEqual(r.photosOk, false);
});

appTest('importar: falha ao gravar mostra aviso em vez de "restaurado"', opts(), async app => {
  app.ev('window.__noReload = true');
  fullDisk(app);
  app.ev(`askRestoreMode = async () => 'replace'; window.__t = []; toast = m => window.__t.push(m)`);
  const p = app.ev(`importBackup({ target: { files: [{ size: 10, text: async () => ${JSON.stringify(file([]))} }], value: '' } })`);
  await app.tick(120);
  assert.match(dialogText(app), /Nada foi alterado/);
  assert.ok(!Array.from(app.ev('window.__t')).some(m => /restaurado/.test(m)));
  void p;
});

appTest('a pergunta avisa que as fotos do aparelho ficam quando o backup não tem fotos', opts(), async app => {
  void app.ev(`askRestoreMode(inspectBackup(${JSON.stringify(cloud)}))`);
  await app.tick(60);
  assert.match(dialogText(app), /não tem fotos/);
});
