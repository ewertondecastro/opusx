'use strict';
// ══════════════════════════════════
// BACKUP EM ARQUIVO, RESTAURAÇÃO E RESET
// Formato (versionado):
//   { app:'opusx', kind:'backup', schemaVersion, exportedAt, device, prefs:{lang,theme,mode}, data:{…estado…}, photos:[…] }
// A chave da Anthropic e o token do GitHub NUNCA entram no arquivo.
// Arquivos antigos (o estado puro, sem envelope) continuam aceitos: são migrados na importação.
// ══════════════════════════════════
const BACKUP_MAX_BYTES = 60 * 1024 * 1024;

async function buildBackup() {
  let photos = [], photosError = false;
  try { photos = await photoAll(); } catch (e) { photosError = true; console.warn('[backup] fotos', e && e.name); }
  return Object.assign({
    app: 'opusx', kind: 'backup',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    device: deviceInfo(),
    prefs: { lang: _lsGet('apex_lang') || 'pt', theme: _lsGet('apex_theme') || 'gold', mode: _lsGet('apex_mode') || 'dark' },
    data: sanitizeForSync(D),
    photos: photos.map(p => ({ id: p.id, date: p.date, ts: p.ts, img: p.img })),
  }, photosError ? { photosError: true } : null);
}

async function exportBackup() {
  const b = await buildBackup();
  if (b.photosError) {
    const go = await uiConfirm('Não consegui ler suas fotos agora. Nada foi apagado, mas elas não entram neste arquivo. Feche o app, abra de novo e tente outra vez, ou exporte só os dados.', { title: 'Backup sem as fotos', ok: 'Exportar sem fotos', cancel: 'Cancelar' });
    if (!go) return;
  }
  const blob = new Blob([JSON.stringify(b)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'opusx-backup-' + todayISO() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('Backup exportado' + (b.photosError ? ' sem as fotos' : b.photos.length ? ' com ' + b.photos.length + ' fotos' : '') + ' ✓');
}

// Só lê e valida. Não muda nada. → { ok:false, error } | { ok:true, state, photos, prefs, preview, meta }
function inspectBackup(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, error: 'Arquivo vazio.' };
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: 'O arquivo não é um backup válido (JSON ilegível).' }; }
  if (!isPlainObject(parsed)) return { ok: false, error: 'O arquivo não é um backup do Opus X.' };
  let data, photos = [], prefs = null, meta = {};
  if (parsed.app === 'opusx' && isPlainObject(parsed.data)) {
    data = parsed.data;
    photos = Array.isArray(parsed.photos) ? parsed.photos : [];
    prefs = isPlainObject(parsed.prefs) ? parsed.prefs : null;
    meta = { exportedAt: Number(parsed.exportedAt) || 0, device: isPlainObject(parsed.device) ? parsed.device : null, schemaVersion: parsed.schemaVersion };
  } else if (isPlainObject(parsed.data) && (parsed.savedAt || parsed.version)) {
    data = parsed.data;                       // formato do Gist
    meta = { exportedAt: Number(parsed.savedAt) || 0, device: isPlainObject(parsed.device) ? parsed.device : null };
  } else {
    data = parsed;                            // arquivo antigo: o estado puro
  }
  // precisa parecer um estado do app: pelo menos uma das estruturas conhecidas
  const known = ['weightLog', 'fastHistory', 'workoutHistory', 'customPlan', 'userProfile', 'onboarded', 'schemaVersion', 'nutritionHistory', 'progLog'];
  if (!known.some(k => data[k] !== undefined)) return { ok: false, error: 'O arquivo não parece um backup do Opus X.' };
  const mig = migrateState(JSON.parse(JSON.stringify(data)), { today: todayISO() });
  if (mig.newer) return { ok: false, error: 'Este backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.' };
  const st = mig.state;
  delete st.apiKey;                           // segredo nunca entra por backup
  const photosInFile = photos.length;
  photos = photos.filter(p => isPlainObject(p) && typeof p.id === 'string' && typeof p.img === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(p.img))
    .map(p => ({ id: p.id, date: anyDateToISO(p.date) || isoDate(new Date(p.ts || Date.now())), ts: Number(p.ts) || 0, img: p.img }));
  const n = k => (Array.isArray(st[k]) ? st[k].length : 0);
  const dates = [].concat((st.weightLog || []).map(w => w.date), (st.workoutHistory || []).map(w => w.date), (st.fastHistory || []).map(f => f.date)).filter(isISODate).sort();
  return {
    ok: true, state: st, photos, prefs, meta,
    photosBad: photosInFile - photos.length,   // fotos do arquivo que não dá para ler
    preview: {
      name: st.name || '', weights: n('weightLog'), workouts: n('workoutHistory'), fasts: n('fastHistory'),
      cardio: n('cardioLog'), photos: photos.length, from: dates[0] || null, to: dates[dates.length - 1] || null,
      exportedAt: meta.exportedAt || st.lastSavedAt || 0, device: meta.device && meta.device.name || '', migratedFrom: mig.from !== mig.to ? mig.from : null,
    },
  };
}

// mode: 'merge' (junta sem perder nada) | 'replace' (este aparelho fica igual ao backup)
// Ordem: primeiro os dados, e só com eles gravados as fotos. Se os dados não couberem, tudo volta ao que era.
// "Substituir" só tira as fotos daqui quando o backup traz fotos: a cópia da nuvem nunca traz.
// → { ok, photosOk }: ok=false, nada mudou; photosOk=false, os dados entraram mas as fotos do backup não.
async function applyBackup(insp, mode) {
  if (!insp || !insp.ok) return { ok: false, photosOk: false };
  const before = JSON.parse(JSON.stringify(D));
  const apiKey = D.apiKey;
  const cloudOk = D.consent && D.consent.cloud;                 // restaurar não liga nem desliga o backup deste aparelho
  let ok = false;
  try {
    let next;
    if (mode === 'replace') {
      next = JSON.parse(JSON.stringify(insp.state));
    } else {
      next = mergeStates(D, insp.state, { localSavedAt: D.lastSavedAt || 0, remoteSavedAt: insp.preview.exportedAt || 0, now: Date.now() });
    }
    next.apiKey = apiKey;
    next.consent = Object.assign({}, next.consent);
    if (cloudOk) next.consent.cloud = cloudOk; else delete next.consent.cloud;
    _replaceState(fillDefaults(next));
    rollDay(D, todayISO(), Date.now());
    ok = save();
  } catch (e) { console.warn('[restore]', e && e.message); }
  if (!ok) { _replaceState(before); _persist(); return { ok: false, photosOk: false }; }
  if (mode === 'replace') {
    if (cloudOk) setCloudReplace(true);                         // senão o próximo sync traria de volta o que foi substituído
    if (insp.prefs) {
      if (insp.prefs.lang) _lsSet('apex_lang', String(insp.prefs.lang));
      if (insp.prefs.theme) _lsSet('apex_theme', String(insp.prefs.theme));
      if (insp.prefs.mode) _lsSet('apex_mode', String(insp.prefs.mode));
    }
  }
  const photos = insp.photos || [];
  let photosOk = !insp.photosBad;
  if (photos.length) {
    try { await photoRestore(photos, mode === 'replace' && !insp.photosBad); }
    catch (e) { photosOk = false; console.warn('[restore] fotos', e && e.name); }
  }
  return { ok: true, photosOk };
}
// Conta o resultado para o usuário. → true se os dados entraram.
async function _tellRestore(r, done) {
  if (!r.ok) { await uiAlert('Não consegui gravar o backup neste aparelho. Nada foi alterado: seus dados e fotos continuam como estavam. Libere espaço e tente de novo.', { title: 'Não restaurado' }); return false; }
  if (!r.photosOk) await uiAlert('Os dados foram restaurados, mas nem todas as fotos do backup entraram. As fotos que já estavam neste aparelho continuam aqui.', { title: 'Fotos não restauradas' });
  else toast(done);
  return true;
}

function _backupPreviewHtml(pv) {
  const when = pv.exportedAt ? new Date(pv.exportedAt).toLocaleDateString('pt-BR') : 'data desconhecida';
  const rows = [
    ['Feito em', when + (pv.device ? ' · ' + pv.device : '')],
    pv.name ? ['Perfil', pv.name] : null,
    ['Período', pv.from && pv.to ? fmtDateShort(pv.from) + ' a ' + fmtDateShort(pv.to) : 'sem registros datados'],
    ['Pesagens', pv.weights], ['Treinos', pv.workouts], ['Jejuns', pv.fasts], ['Cardio', pv.cardio], ['Fotos', pv.photos],
  ].filter(Boolean);
  return '<div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:12px 14px">'
    + rows.map(r => '<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;font-size:14px"><span style="color:var(--mid)">' + escapeHtml(r[0]) + '</span><strong style="color:var(--text)">' + escapeHtml(r[1]) + '</strong></div>').join('')
    + '</div>' + (pv.migratedFrom ? '<div style="font-size:12px;color:var(--dim);margin-top:8px">Backup em formato antigo: será convertido.</div>' : '');
}
// Pergunta o que fazer com um backup já validado. → 'merge' | 'replace' | null
async function askRestoreMode(insp, title) {
  const keep = insp.photos.length ? '' : ' Este backup não tem fotos: as deste aparelho ficam.';
  const mode = await uiChoose({
    title: title || 'Restaurar backup',
    html: _backupPreviewHtml(insp.preview),
    dismiss: null,
    options: [
      { label: 'Mesclar com o que tenho', value: 'merge', kind: 'primary', note: 'Junta os registros. Nada do que está neste aparelho se perde.' },
      { label: 'Substituir tudo', value: 'replace', kind: 'danger', note: 'Apaga o que está neste aparelho e deixa igual ao backup.' + keep },
      { label: 'Cancelar', value: null, kind: 'ghost' },
    ],
  });
  if (mode === 'replace') {
    const sure = await uiConfirm('Tudo que está neste aparelho será trocado pelo backup. Isso não pode ser desfeito.' + keep, { title: 'Substituir tudo?', ok: 'Substituir', danger: true });
    if (!sure) return null;
  }
  return mode;
}

async function importBackup(event) {
  const input = event && event.target;
  const file = input && input.files && input.files[0];
  if (input) { try { input.value = ''; } catch (e) {} }     // permite escolher o mesmo arquivo de novo
  if (!file) return;
  if (file.size > BACKUP_MAX_BYTES) { await uiAlert('Arquivo grande demais para ser um backup do Opus X.', { title: 'Não importado' }); return; }
  let text;
  try { text = await file.text(); } catch (e) { await uiAlert('Não consegui ler o arquivo.', { title: 'Não importado' }); return; }
  const insp = inspectBackup(text);
  if (!insp.ok) { await uiAlert(insp.error, { title: 'Não importado' }); return; }
  const mode = await askRestoreMode(insp, 'Importar backup');
  if (!mode) return;
  if (!(await _tellRestore(await applyBackup(insp, mode), mode === 'merge' ? 'Backup mesclado ✓' : 'Backup restaurado ✓'))) return;
  if (mode === 'replace' && !window.__noReload) setTimeout(() => location.reload(), 700);
  else refreshUI();
}

// Uma opção por dia (a última gravação do dia), para a lista caber na tela.
function _versionsByDay(list, max) {
  const seen = new Set(), out = [];
  for (const v of list) { const d = isoDate(new Date(v.createdAt)); if (!seen.has(d)) { seen.add(d); out.push(v); } if (out.length >= max) break; }
  return out;
}
async function restoreFromCloud() {
  if (!syncEnabled()) { await enableCloudBackup(); return; }
  toast('Buscando o backup…');
  try {
    const all = await listCloudVersions();
    if (!all.length) { toast('Nenhum backup encontrado'); return; }
    const days = _versionsByDay(all, 7);
    let rev = days[0].rev;
    if (days.length > 1) {
      rev = await uiChoose({
        title: 'Restaurar da nuvem', text: 'Qual versão você quer?', dismiss: null,
        options: days.map((v, i) => ({ label: _fmtWhen(v.createdAt) + (i === 0 ? ' (mais recente)' : ''), value: v.rev, kind: i === 0 ? 'primary' : 'ghost' }))
          .concat([{ label: 'Cancelar', value: null, kind: 'ghost' }]),
      });
      if (!rev) return;
    }
    const remote = await fetchCloudBackup(rev);
    if (remote.status !== 'ok') { toast('Este backup não pode ser lido'); return; }
    if (remote.newer) { await uiAlert('O backup da nuvem foi feito por uma versão mais nova do app. Atualize o app neste aparelho.', { title: 'Não restaurado' }); return; }
    const insp = inspectBackup(JSON.stringify({ data: remote.state, savedAt: remote.savedAt, version: 3, device: remote.device }));
    if (!insp.ok) { await uiAlert(insp.error, { title: 'Não restaurado' }); return; }
    const mode = await askRestoreMode(insp, 'Restaurar da nuvem');
    if (!mode) return;
    if (!(await _tellRestore(await applyBackup(insp, mode), 'Dados restaurados ✓'))) return;
    refreshUI();
  } catch (e) { console.warn('[restore]', e && e.message); toast('Não consegui restaurar: ' + cloudErrText(e)); }
}

// Apaga TUDO deste aparelho: estado, chaves auxiliares, fotos (IndexedDB), caches, e encerra a sessão.
async function wipeAllData() {
  clearTimeout(_cloudTimer);
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(apex_|opx_|opusx_)/.test(k)) keys.push(k); }
    keys.forEach(_lsDel);
  } catch (e) {}
  try { if (_photoDBPromise) await _photoDBPromise.catch(() => {}); } catch (e) {}
  photoDBClose();
  await new Promise(res => {
    let done = false; const fin = () => { if (!done) { done = true; res(); } };
    try {
      const req = indexedDB.deleteDatabase('opusx-photos');
      req.onsuccess = fin; req.onerror = fin;
      req.onblocked = () => {};            // outra aba ainda aberta: o navegador apaga assim que ela soltar
      setTimeout(fin, 1500);
    } catch (e) { fin(); }
  });
  try { if (window.caches && caches.keys) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) {}
  _replaceState(defaultState());
  try { await fbAuth.signOut(); } catch (e) {}
  if (!window.__noReload) { try { location.reload(); } catch (e) {} }
}

async function resetApp() {
  const ok = await uiConfirm('Apaga TODOS os dados do app neste aparelho: perfil, treinos, jejuns, peso, fotos e configurações. Você também sai da conta.\n\nSe o backup na nuvem estiver ligado, a cópia da nuvem continua lá. Se quiser guardar, exporte um backup antes.', { title: 'Apagar tudo?', ok: 'Continuar', danger: true });
  if (!ok) return;
  const sure = await uiConfirm('Isto não pode ser desfeito.', { title: 'Tem certeza?', ok: 'Apagar tudo', danger: true });
  if (!sure) return;
  await wipeAllData();
}
