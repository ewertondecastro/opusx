'use strict';
// ══════════════════════════════════
// SYNC — backup na nuvem (Cloudflare D1), ligado ao login do app, com merge entre aparelhos.
//   • servidor: cloudflare/backup.mjs. Cada gravação vira uma versão; as antigas ficam para voltar atrás
//   • pull: lê a nuvem, migra para o schema atual e JUNTA com o local (core/merge.js)
//   • push: sempre lê e junta antes de gravar; se outro aparelho gravou no meio (409), junta de novo
//   • roda no boot, ao voltar para o app, a cada 5 min e 3 s depois de cada save()
//   • segredos (chave da IA) nunca entram
//   • o backup antigo, em Gist do GitHub, é só LIDO uma vez para trazer o histórico. Nada é gravado nem apagado lá
// ══════════════════════════════════
const CLOUD_OFFICIAL = 'https://ewertondecastro.com/opusx/api/backup';
const CLOUD_TIMEOUT_MS = 15000;
const SYNC_PULL_MIN_MS = 60 * 1000;          // não puxa mais de 1x por minuto ao voltar para o app
const SYNC_PERIOD_MS = 5 * 60 * 1000;
let _cloudTimer = null;
let _cloudSyncing = false;
let _cloudQueued = false;
let _cloudSetup = false;                     // ligando o backup: nada sobe antes de a pessoa escolher
let _lastPullAt = 0;

function _cloudKey(k){ return k + '_' + (currentUser?.uid||''); }
// sync só roda com conta E com o consentimento de enviar dados de saúde para este destino
function syncEnabled(){ return !!(currentUser && currentUser.uid) && hasConsent('cloud') && !_cloudSetup; }
// "Substituir tudo" vale também para a nuvem: a próxima gravação não junta com o que estava lá.
// Fica no localStorage porque o app recarrega logo depois de substituir.
function cloudReplacePending(){ return _lsGet(_cloudKey('opx_cloud_replace')) === '1'; }
function setCloudReplace(on){ if(on) _lsSet(_cloudKey('opx_cloud_replace'), '1'); else _lsDel(_cloudKey('opx_cloud_replace')); }

// Identidade deste aparelho (para mostrar "quem sincronizou por último")
function deviceInfo(){
  let d = safeParse(_lsGet('opx_device'), null);
  if(!isPlainObject(d) || !d.id){
    const ua = (typeof navigator!=='undefined' && navigator.userAgent) || '';
    const kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android'
      : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Navegador';
    d = { id: 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4), name: kind };
    _lsSet('opx_device', JSON.stringify(d));
  }
  return { id: d.id, name: d.name };
}
function setDeviceName(name){
  const d = deviceInfo(); d.name = String(name||'').trim().slice(0, 30) || d.name;
  _lsSet('opx_device', JSON.stringify(d));
}
// { at, direction: 'push'|'pull', device: {id,name} de quem gravou a cópia da nuvem, mine: bool }
function lastSyncInfo(){
  const i = safeParse(_lsGet(_cloudKey('opx_cloud_last_info')), null);
  if(!isPlainObject(i)) return null;
  i.mine = !!(i.device && i.device.id === deviceInfo().id);
  return i;
}
function _setLastSync(direction, device){
  const at = Date.now();
  _lsSet(_cloudKey('opx_cloud_last'), String(at));
  _lsSet(_cloudKey('opx_cloud_last_info'), JSON.stringify({ at, direction, device: device || null }));
}

function setSyncStatus(status, msg){
  const el = document.getElementById('sync-status');
  if(!el) return;
  const colors = {idle:'var(--dim)', syncing:'var(--gold)', synced:'var(--green)', error:'var(--red)'};
  el.style.color = colors[status] || 'var(--dim)';
  const labels = {idle:'desligado', syncing:'sincronizando…', synced:'sincronizado', error:'erro'};
  el.textContent = msg || labels[status] || '';
}

function scheduleCloudSync(){
  if(!syncEnabled()) return;
  clearTimeout(_cloudTimer);
  _cloudTimer = setTimeout(pushToCloud, 3000);
}

// NUNCA inclui segredos no payload sincronizado — eles ficam só no localStorage local
const SYNC_BLOCKLIST = ['apiKey'];
function sanitizeForSync(d){
  const clean = JSON.parse(JSON.stringify(d));
  for(const k of SYNC_BLOCKLIST) delete clean[k];
  return clean;
}
function _stableStr(v){
  if(Array.isArray(v)) return '[' + v.map(_stableStr).join(',') + ']';
  if(v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + _stableStr(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
// ── Conversa com o servidor ──────────────────────────────────────
function CloudError(code, status){ const e = new Error(code); e.code = code; e.status = status || 0; return e; }
// No endereço antigo (GitHub Pages) a API fica em outro domínio; nos demais, ao lado do app.
function _cloudUrl(query){
  const base = location.hostname === 'ewertondecastro.github.io' ? CLOUD_OFFICIAL : 'api/backup';
  return base + '?t=' + Date.now() + (query ? '&' + query : '');      // ?t= também faz o service worker não tocar
}
async function _cloudToken(force){
  const u = fbAuth && fbAuth.currentUser;
  // aberto sem rede, com a última conta: não há login válido para mandar
  if(!u || typeof u.getIdToken !== 'function' || !currentUser || u.uid !== currentUser.uid) throw CloudError('auth');
  return u.getIdToken(!!force);
}
async function cloudFetch(method, query, body){
  let timer;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const limit = new Promise((_, rej) => { timer = setTimeout(() => { if(ctl) ctl.abort(); rej(CloudError('timeout')); }, CLOUD_TIMEOUT_MS); });
  const run = async () => {
    for(let tries = 0; ; tries++){
      const headers = { Authorization: 'Bearer ' + await _cloudToken(tries > 0) };
      if(body) headers['Content-Type'] = 'application/json';
      const res = await fetch(_cloudUrl(query), { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', signal: ctl ? ctl.signal : undefined });
      if(res.status === 401 && tries === 0) continue;                  // token vencido: pede outro, uma vez
      let j = null; try { j = await res.json(); } catch(e){}
      if(res.ok && isPlainObject(j)) return j;
      throw CloudError((isPlainObject(j) && j.error) || 'server', res.status);
    }
  };
  try { return await Promise.race([run(), limit]); }
  finally { clearTimeout(timer); }
}
function cloudErrText(e){
  if(navigator.onLine === false) return 'sem internet';
  return ({ auth: 'entre de novo na conta', newer: 'atualize o app neste aparelho', too_big: 'dados grandes demais',
    full: 'limite de contas atingido', timeout: 'demorou demais, tente de novo' })[e && e.code] || 'falhou, tente de novo';
}

// { app, data, savedAt, device } → estado migrado. null se não for um backup.
function _openBackup(b){
  const data = isPlainObject(b) && isPlainObject(b.data) ? b.data : null;
  if(!data) return null;
  const mig = migrateState(JSON.parse(JSON.stringify(data)), { today: todayISO() });
  delete mig.state.apiKey;
  return { state: mig.state, savedAt: Number(b.savedAt) || Number(data.lastSavedAt) || 0, device: isPlainObject(b.device) ? b.device : null, newer: mig.newer };
}
// Lê a nuvem. → { status:'ok', rev, state, savedAt, device, newer } | { status:'empty', rev:0 } | { status:'invalid', rev }
// Só "rev: 0" dito pelo servidor conta como vazio. Erro de rede ou página errada lança, nunca vira "vazio".
async function fetchCloudBackup(rev){
  const j = await cloudFetch('GET', rev ? 'rev=' + encodeURIComponent(rev) : '');
  if(j.rev === 0) return { status: 'empty', rev: 0 };
  if(!Number.isInteger(j.rev)) throw CloudError('server');
  const o = _openBackup(j.backup);
  return o ? Object.assign({ status: 'ok', rev: j.rev }, o) : { status: 'invalid', rev: j.rev };
}
async function listCloudVersions(){
  const j = await cloudFetch('GET', 'list=1');
  if(!Array.isArray(j.versions)) throw CloudError('server');
  return j.versions;
}

// Aplica a cópia da nuvem no estado local. mode: 'merge' (padrão) | 'replace'. → true se o local mudou.
function applyRemote(remote, mode){
  const before = _stableStr(sanitizeForSync(D));
  const apiKey = D.apiKey;
  let next;
  if(mode === 'replace'){
    next = JSON.parse(JSON.stringify(remote.state));
    next.lastSavedAt = remote.savedAt || Date.now();
  } else {
    // aparelho recém-instalado (sem onboarding) não pode vencer o perfil que já está na nuvem
    const localAt = D.onboarded ? (D.lastSavedAt || 0) : 0;
    next = mergeStates(D, remote.state, { localSavedAt: localAt, remoteSavedAt: remote.savedAt, now: Date.now() });
  }
  next.apiKey = apiKey;
  // o "sim" para este backup foi dado neste aparelho: a cópia da nuvem não pode desligá-lo
  const okAt = D.consent && D.consent.cloud;
  if(okAt) next.consent = Object.assign({}, next.consent, { cloud: okAt });
  _replaceState(fillDefaults(next));
  rollDay(D, todayISO(), Date.now());
  _persist();
  const after = _stableStr(sanitizeForSync(D));
  return { changed: before !== after, differsFromRemote: after !== _stableStr(sanitizeForSync(remote.state)) };
}

// Puxa da nuvem e junta com este aparelho. → true se algo mudou aqui.
async function pullFromCloud(){
  if(!syncEnabled()) return false;
  if(cloudReplacePending()){ await pushToCloud(); return false; }
  setSyncStatus('syncing');
  try {
    const old = await migrateFromGist();
    const remote = await fetchCloudBackup();
    _lastPullAt = Date.now();
    if(remote.status !== 'ok'){ scheduleCloudSync(); return old; }
    if(remote.newer) throw CloudError('newer');     // gravado por versão mais nova do app: não mexe em nada
    const r = applyRemote(remote, 'merge');
    _setLastSync('pull', remote.device);
    setSyncStatus('synced');
    if(r.differsFromRemote) scheduleCloudSync();     // este aparelho tinha algo que a nuvem não tinha
    return r.changed || old;
  } catch(e){
    console.warn('[nuvem] leitura falhou:', e && e.message);
    setSyncStatus('error', cloudErrText(e));
    return false;
  }
}

async function pushToCloud(){
  if(!syncEnabled()) return false;
  if(_cloudSyncing){ _cloudQueued = true; return false; }
  _cloudSyncing = true;
  setSyncStatus('syncing');
  let ok = false;
  try {
    for(let tries = 0; ; tries++){
      const replace = cloudReplacePending();
      const remote = await fetchCloudBackup();
      _lastPullAt = Date.now();
      if(remote.status === 'ok'){
        if(remote.newer) throw CloudError('newer');
        if(!replace){
          const r = applyRemote(remote, 'merge');
          if(r.changed) refreshUISoon();
          if(!r.differsFromRemote) break;            // a nuvem já tem tudo: não cria versão repetida
        }
      }
      const backup = { app: 'opusx', version: 3, schemaVersion: SCHEMA_VERSION, savedAt: D.lastSavedAt || Date.now(), device: deviceInfo(), data: sanitizeForSync(D) };
      try { await cloudFetch('PUT', '', { baseRev: remote.rev, backup }); }
      catch(e){ if(e.code === 'conflict' && tries < 3) continue; throw e; }     // outro aparelho gravou no meio
      if(replace) setCloudReplace(false);
      break;
    }
    _setLastSync('push', deviceInfo());
    setSyncStatus('synced');
    ok = true;
  } catch(e){
    console.warn('[nuvem] gravação falhou:', e && e.message);
    setSyncStatus('error', cloudErrText(e));
  } finally {
    _cloudSyncing = false;
    if(typeof renderBackupStatus === 'function') { try { renderBackupStatus(); } catch(e){} }
    if(_cloudQueued){ _cloudQueued = false; scheduleCloudSync(); }
  }
  return ok;
}

// Redesenha depois de um sync que mudou dados, sem atrapalhar quem está digitando ou treinando.
let _refreshSoonTimer = null;
function refreshUISoon(){
  clearTimeout(_refreshSoonTimer);
  _refreshSoonTimer = setTimeout(() => {
    const ae = document.activeElement;
    if(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) { refreshUISoon(); return; }
    if(typeof refreshUI === 'function') refreshUI();
  }, 400);
}
// Voltou para o app: puxa de novo (no máximo 1x por minuto).
async function syncOnWake(){
  if(!syncEnabled() || _cloudSyncing) return;
  if(Date.now() - _lastPullAt < SYNC_PULL_MIN_MS) return;
  if(navigator.onLine === false) return;
  const changed = await pullFromCloud();
  if(changed) refreshUISoon();
  if(typeof renderBackupStatus === 'function') { try { renderBackupStatus(); } catch(e){} }
}
let _syncInterval = null;
function startPeriodicSync(){
  if(_syncInterval) return;
  _syncInterval = setInterval(() => { if(!document.hidden) syncOnWake(); }, SYNC_PERIOD_MS);
  window.addEventListener('online', () => { syncOnWake(); scheduleCloudSync(); });
}

// ── Backup antigo (Gist do GitHub) ───────────────────────────────
// Em aparelho que já tinha o token, junta o conteúdo do Gist uma vez. O Gist e o token ficam como estão.
async function migrateFromGist(){
  const done = _cloudKey('opx_gist_imported');
  const token = _lsGet(_cloudKey('apex_gist_token')), id = _lsGet(_cloudKey('apex_gist_id'));
  if(!token || !id || _lsGet(done)) return false;
  try {
    const res = await fetch('https://api.github.com/gists/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if(res.status === 404){ _lsSet(done, '1'); return false; }
    if(!res.ok) return false;                          // token vencido ou GitHub fora: tenta na próxima
    const j = await res.json();
    const f = j.files && j.files['opusx-data.json'];
    const old = _openBackup(safeParse(f && f.content, null));
    if(old && old.newer) return false;
    if(old) applyRemote(old, 'merge');
    _lsSet(done, '1');
    return !!old;
  } catch(e){ console.warn('[nuvem] não li o backup antigo:', e && e.message); return false; }
}

// ── Ligar, desligar, apagar ──────────────────────────────────────
function _fmtWhen(ts){
  if(!ts) return 'data desconhecida';
  const d = new Date(ts);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}

function _backupPreviewText(st){
  const n = k => (Array.isArray(st[k]) ? st[k].length : 0);
  return 'No backup: ' + n('weightLog') + ' pesagens, ' + n('workoutHistory') + ' treinos, ' + n('fastHistory') + ' jejuns'
    + (st.name ? ', perfil de ' + st.name : '') + '.';
}

// Lê de volta o que está na nuvem e compara com este aparelho, campo a campo.
async function verifyCloudCopy(){
  const j = await cloudFetch('GET', '');
  return !!(j.rev && isPlainObject(j.backup) && _stableStr(j.backup.data) === _stableStr(sanitizeForSync(D)));
}
async function enableCloudBackup(){
  if(_cloudSetup) return false;
  _cloudSetup = true;
  let on = false;
  try {
    if(!(await ensureConsent('cloud'))) return false;
    toast('Ligando o backup…');
    setSyncStatus('syncing');
    const remote = await fetchCloudBackup();
    if(remote.status === 'ok'){
      if(remote.newer) throw CloudError('newer');
      let mode = 'merge';
      if(D.onboarded){
        const who = remote.device && remote.device.name ? ' gravado por ' + remote.device.name : '';
        mode = await uiChoose({
          title: 'Backup encontrado',
          text: 'Sua conta já tem um backup de ' + _fmtWhen(remote.savedAt) + who + '.\n\n' + _backupPreviewText(remote.state),
          dismiss: 'cancel',
          options: [
            { label: 'Juntar com este aparelho', value: 'merge', kind: 'primary', note: 'Recomendado. Nenhum registro se perde; as configurações mais recentes prevalecem.' },
            { label: 'Trazer o backup por cima', value: 'replace', kind: 'ghost', note: 'Este aparelho fica igual ao backup. Use ao trocar de aparelho.' },
            { label: 'Cancelar', value: 'cancel', kind: 'ghost' },
          ],
        });
        if(mode === 'cancel'){ setConsent('cloud', false); setSyncStatus('idle'); toast('Backup não foi ligado'); return false; }
      }
      applyRemote(remote, mode);
    }
    await migrateFromGist();
    on = true;
  } catch(e){
    console.warn('[nuvem] não ligou:', e && e.message);
    setConsent('cloud', false);
    setSyncStatus('error', cloudErrText(e));
    await uiAlert('O backup não foi ligado: ' + cloudErrText(e) + '. Seus dados continuam neste aparelho.', { title: 'Não consegui ligar o backup' });
    return false;
  } finally {
    _cloudSetup = false;
    if(!on) _refreshCloudUI();
  }
  let same = false;
  if(await pushToCloud()){ try { same = await verifyCloudCopy(); } catch(e){} }
  toast(same ? 'Backup ligado e conferido ✓' : 'Backup ligado. A primeira cópia ainda não foi conferida.');
  refreshUI();
  _refreshCloudUI();
  return true;
}
function _refreshCloudUI(){
  for(const fn of ['renderBackupStatus', 'renderPrivacyCard', 'renderProfilePage']){ try { if(typeof window[fn] === 'function') window[fn](); } catch(e){} }
}
// Aparelho sem perfil, conta com backup: oferece trazer tudo antes de a pessoa refazer o cadastro.
async function offerCloudRestore(){
  if(D.onboarded || hasConsent('cloud') || navigator.onLine === false) return false;
  let v;
  try { v = await listCloudVersions(); } catch(e){ return false; }
  if(!v.length || D.onboarded) return false;
  const who = v[0].device && v[0].device.name ? ', gravado por ' + v[0].device.name : '';
  const yes = await uiChoose({
    title: 'Trazer seu histórico?',
    text: 'Sua conta tem um backup de ' + _fmtWhen(v[0].savedAt) + who + '.',
    dismiss: false,
    options: [
      { label: 'Trazer meu histórico', value: true, kind: 'primary', note: 'Restaura seus dados e mantém o backup ligado neste aparelho.' },
      { label: 'Começar do zero', value: false, kind: 'ghost', note: 'O backup continua na nuvem.' },
    ],
  });
  if(!yes || !(await enableCloudBackup())) return false;
  const ob = document.getElementById('ob-overlay');
  if(ob && D.onboarded) ob.classList.remove('show');
  return true;
}
function disableCloudBackup(){
  clearTimeout(_cloudTimer);
  setConsent('cloud', false);
  setSyncStatus('idle');
  _refreshCloudUI();
  toast('Backup desligado. A cópia da nuvem continua lá.');
}
async function deleteCloudBackup(){
  if(!(await uiConfirm('Apaga todas as versões do seu backup na nuvem e desliga o backup. Os dados deste aparelho continuam aqui.\n\nIsto não pode ser desfeito.', { title: 'Apagar backup da nuvem?', ok: 'Apagar', danger: true }))) return;
  clearTimeout(_cloudTimer);
  _cloudSetup = true;                                  // nada sobe enquanto apaga
  try {
    await cloudFetch('DELETE', '');
    setConsent('cloud', false);
    _lsDel(_cloudKey('opx_cloud_last')); _lsDel(_cloudKey('opx_cloud_last_info'));
    setSyncStatus('idle');
    toast('Backup da nuvem apagado');
  } catch(e){
    await uiAlert('O backup não foi apagado: ' + cloudErrText(e) + '.', { title: 'Não consegui apagar' });
  } finally { _cloudSetup = false; _refreshCloudUI(); }
}

function renderAll(){ if(typeof refreshUI === 'function') refreshUI(); }
