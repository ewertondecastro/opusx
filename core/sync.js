'use strict';
// ══════════════════════════════════
// SYNC — backup em Gist privado do GitHub, com merge entre aparelhos.
//   • pull: lê a nuvem, migra para o schema atual e JUNTA com o local (core/merge.js)
//   • push: sempre puxa e junta antes de gravar, para não atropelar o que outro aparelho gravou
//   • roda no boot, ao voltar para o app, a cada 5 min e 3 s depois de cada save()
//   • segredos (chave da IA) nunca entram; o token do GitHub fica só no localStorage deste aparelho
// ══════════════════════════════════
const GIST_FILE = 'opusx-data.json';
const SYNC_PULL_MIN_MS = 60 * 1000;          // não puxa mais de 1x por minuto ao voltar para o app
const SYNC_PERIOD_MS = 5 * 60 * 1000;
let _gistTimer = null;
let _gistSyncing = false;
let _gistQueued = false;
let _lastPullAt = 0;
let _lastPullInfo = null;

function _gistKey(k){ return k + '_' + (currentUser?.uid||''); }
function getGistToken(){ return _lsGet(_gistKey('apex_gist_token')) || ''; }
function setGistToken(t){ if(t) _lsSet(_gistKey('apex_gist_token'), t); else _lsDel(_gistKey('apex_gist_token')); }
function getGistId(){ return _lsGet(_gistKey('apex_gist_id')) || ''; }
function setGistId(id){ if(id) _lsSet(_gistKey('apex_gist_id'), id); else _lsDel(_gistKey('apex_gist_id')); }
// sync só roda com token E com o consentimento de enviar dados de saúde para o GitHub
function syncEnabled(){ return !!getGistToken() && hasConsent('gist'); }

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
  const i = safeParse(_lsGet(_gistKey('apex_last_sync_info')), null);
  if(!isPlainObject(i)) return null;
  i.mine = !!(i.device && i.device.id === deviceInfo().id);
  return i;
}
function _setLastSync(direction, device){
  const at = Date.now();
  _lsSet(_gistKey('apex_last_sync'), String(at));
  _lsSet(_gistKey('apex_last_sync_info'), JSON.stringify({ at, direction, device: device || null }));
}

function setSyncStatus(status, msg){
  const el = document.getElementById('sync-status');
  if(!el) return;
  const colors = {idle:'var(--dim)', syncing:'var(--gold)', synced:'var(--green)', error:'var(--red)'};
  el.style.color = colors[status] || 'var(--dim)';
  const labels = {idle:'desligado', syncing:'sincronizando…', synced:'sincronizado', error:'erro'};
  el.textContent = msg || labels[status] || '';
}

function scheduleGistSync(){
  if(!syncEnabled()) return;
  clearTimeout(_gistTimer);
  _gistTimer = setTimeout(pushToGist, 3000);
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
function _ghHeaders(token, json){
  const h = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
  if(json) h['Content-Type'] = 'application/json';
  return h;
}

// Lê a cópia da nuvem. → { status: 'ok', state, savedAt, device } | { status: 'missing' | 'empty' | 'invalid' }
async function fetchRemoteBackup(token, gistId){
  const res = await fetch('https://api.github.com/gists/' + gistId, { headers: _ghHeaders(token), cache: 'no-store' });
  if(res.status === 404) return { status: 'missing' };
  if(!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  const f = j.files && j.files[GIST_FILE];
  if(!f || !f.content) return { status: 'empty' };
  const parsed = safeParse(f.content, null);
  const data = isPlainObject(parsed) ? (isPlainObject(parsed.data) ? parsed.data : null) : null;
  if(!data) return { status: 'invalid' };
  const savedAt = Number(parsed.savedAt) || Number(data.lastSavedAt) || 0;
  const mig = migrateState(JSON.parse(JSON.stringify(data)), { today: todayISO() });
  delete mig.state.apiKey;
  return { status: 'ok', state: mig.state, savedAt, device: isPlainObject(parsed.device) ? parsed.device : null, newer: mig.newer };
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
  _replaceState(fillDefaults(next));
  rollDay(D, todayISO(), Date.now());
  _persist();
  const after = _stableStr(sanitizeForSync(D));
  return { changed: before !== after, differsFromRemote: after !== _stableStr(sanitizeForSync(remote.state)) };
}

// Puxa da nuvem e junta. force=true → substitui o local pelo que está na nuvem.
async function pullFromGist(force){
  const token = getGistToken(), gistId = getGistId();
  _lastPullInfo = null;
  if(!token || !gistId || !hasConsent('gist')) return false;
  setSyncStatus('syncing');
  try {
    const remote = await fetchRemoteBackup(token, gistId);
    _lastPullAt = Date.now();
    if(remote.status === 'missing'){ setGistId(''); setSyncStatus('idle'); return false; }
    if(remote.status !== 'ok'){ setSyncStatus('synced'); return false; }
    if(remote.newer){
      // a nuvem foi gravada por uma versão mais nova do app: não mexe em nada até este aparelho atualizar
      setSyncStatus('error', 'atualize o app neste aparelho');
      _lastPullInfo = { newerSchema: true };
      return false;
    }
    const r = applyRemote(remote, force ? 'replace' : 'merge');
    _lastPullInfo = { remoteSavedAt: remote.savedAt, device: remote.device, changed: r.changed };
    _setLastSync('pull', remote.device);
    setSyncStatus('synced');
    if(r.differsFromRemote && !force) scheduleGistSync();     // este aparelho tinha algo que a nuvem não tinha
    return r.changed;
  } catch(e){
    console.warn('[gist] pull failed', e && e.message);
    setSyncStatus('error', navigator.onLine === false ? 'sem internet' : 'falhou, verifique o token');
    return false;
  }
}

async function pushToGist(){
  const token = getGistToken();
  if(!token || !hasConsent('gist')) return false;
  if(_gistSyncing){ _gistQueued = true; return false; }
  _gistSyncing = true;
  setSyncStatus('syncing');
  let ok = false;
  try {
    let gistId = getGistId();
    // junta com o que está na nuvem antes de gravar por cima
    if(gistId){
      const remote = await fetchRemoteBackup(token, gistId);
      _lastPullAt = Date.now();
      if(remote.status === 'missing'){ setGistId(''); gistId = ''; }
      else if(remote.status === 'ok'){
        if(remote.newer) throw new Error('nuvem em versão mais nova do app');
        const r = applyRemote(remote, 'merge');
        if(r.changed && typeof refreshUISoon === 'function') refreshUISoon();
      }
    }
    const content = JSON.stringify({ app: 'opusx', version: 2, schemaVersion: SCHEMA_VERSION, savedAt: D.lastSavedAt || Date.now(), device: deviceInfo(), data: sanitizeForSync(D) });
    const files = { [GIST_FILE]: { content } };
    let res;
    if(gistId){
      res = await fetch('https://api.github.com/gists/' + gistId, { method: 'PATCH', headers: _ghHeaders(token, true), body: JSON.stringify({ files }) });
      if(res.status === 404){ setGistId(''); gistId = ''; }    // Gist apagado por fora: cria outro
    }
    if(!gistId){
      res = await fetch('https://api.github.com/gists', { method: 'POST', headers: _ghHeaders(token, true), body: JSON.stringify({ description: 'Opus X — backup automático', public: false, files }) });
      if(res.ok){ const j = await res.json(); setGistId(j.id); }
    }
    if(!res.ok) throw new Error('HTTP ' + res.status);
    _setLastSync('push', deviceInfo());
    setSyncStatus('synced');
    ok = true;
  } catch(e){
    console.warn('[gist] push failed', e && e.message);
    setSyncStatus('error', navigator.onLine === false ? 'sem internet' : 'falhou, verifique o token');
  } finally {
    _gistSyncing = false;
    if(typeof renderBackupStatus === 'function') { try { renderBackupStatus(); } catch(e){} }
    if(_gistQueued){ _gistQueued = false; scheduleGistSync(); }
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
  if(!syncEnabled() || !getGistId() || _gistSyncing) return;
  if(Date.now() - _lastPullAt < SYNC_PULL_MIN_MS) return;
  if(navigator.onLine === false) return;
  const changed = await pullFromGist();
  if(changed) refreshUISoon();
  if(typeof renderBackupStatus === 'function') { try { renderBackupStatus(); } catch(e){} }
}
let _syncInterval = null;
function startPeriodicSync(){
  if(_syncInterval) return;
  _syncInterval = setInterval(() => { if(!document.hidden) syncOnWake(); }, SYNC_PERIOD_MS);
  window.addEventListener('online', () => { syncOnWake(); scheduleGistSync(); });
}

// Retorna {ok:true, gistId} | {ok:false, status, body}
async function findExistingOpusGist(token){
  try {
    const res = await fetch('https://api.github.com/gists?per_page=100', {
      headers: Object.assign(_ghHeaders(token), { 'X-GitHub-Api-Version': '2022-11-28' }),
      cache:'no-store',
    });
    if(!res.ok) return { ok:false, status:res.status };
    const list = await res.json();
    const found = Array.isArray(list) ? list.find(g => g.files && g.files[GIST_FILE]) : null;
    return { ok:true, gistId: found ? found.id : '' };
  } catch(e){ return { ok:false, status:0 }; }
}

function _fmtWhen(ts){
  if(!ts) return 'data desconhecida';
  const d = new Date(ts);
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour:'2-digit', minute:'2-digit' });
}

async function saveGistToken(){
  const field = document.getElementById('gist-field');
  const trimmed = ((field||{}).value || '').trim();
  if(!trimmed){ clearGistToken(); return; }
  if(trimmed.startsWith('github_pat_')){
    setSyncStatus('error', 'use token classic (ghp_)');
    toast('Token "github_pat_" não funciona com Gist. Gere um classic (ghp_).');
    return;
  }
  if(!(await ensureConsent('gist'))){ setSyncStatus('idle'); return; }
  toast('Testando token…');
  setSyncStatus('syncing');
  const r = await findExistingOpusGist(trimmed);
  if(!r.ok){
    const hint = r.status === 401 ? 'O GitHub recusou o token (401). Confira se copiou o token inteiro e se ele não expirou.'
      : r.status === 403 ? 'O token não tem a permissão "gist" (403). Gere outro marcando o escopo gist.'
      : r.status === 0 ? 'Sem conexão com o GitHub. Verifique a internet e tente de novo.'
      : 'O GitHub respondeu com erro ' + r.status + '. Tente de novo em alguns minutos.';
    setSyncStatus('error', r.status ? 'erro ' + r.status : 'sem rede');
    // Nunca mostrar o token, nem um pedaço dele.
    await uiAlert(hint, { title: 'Não consegui ligar o backup' });
    return;
  }
  setGistToken(trimmed);
  setGistId(r.gistId || '');
  if(r.gistId){
    let remote = null;
    try { remote = await fetchRemoteBackup(trimmed, r.gistId); } catch(e){ remote = null; }
    if(remote && remote.status === 'ok' && !remote.newer){
      let mode = 'merge';
      const hasLocal = !!D.onboarded && ((D.weightLog||[]).length || (D.workoutHistory||[]).length || (D.fastHistory||[]).length);
      if(hasLocal){
        const who = remote.device && remote.device.name ? ' gravado por ' + remote.device.name : '';
        mode = await uiChoose({
          title: 'Backup encontrado',
          text: 'Já existe um backup na nuvem de ' + _fmtWhen(remote.savedAt) + who + '.\n\n' + _backupPreviewText(remote.state),
          dismiss: 'cancel',
          options: [
            { label: 'Juntar com este aparelho', value: 'merge', kind: 'primary', note: 'Recomendado. Nenhum registro se perde; as configurações mais recentes prevalecem.' },
            { label: 'Trazer o backup por cima', value: 'replace', kind: 'ghost', note: 'Este aparelho fica igual ao backup. Use ao trocar de aparelho.' },
            { label: 'Cancelar', value: 'cancel', kind: 'ghost' },
          ],
        });
        if(mode === 'cancel'){ setGistToken(''); setGistId(''); setSyncStatus('idle'); toast('Backup não foi ligado'); return; }
      }
      applyRemote(remote, mode);
      _setLastSync('pull', remote.device);
    }
  }
  await pushToGist();
  if(getGistId()){ toast('Backup ligado ✓'); refreshUI(); }
  else { setSyncStatus('error', 'falhou, verifique o token'); }
}
function _backupPreviewText(st){
  const n = k => (Array.isArray(st[k]) ? st[k].length : 0);
  return 'No backup: ' + n('weightLog') + ' pesagens, ' + n('workoutHistory') + ' treinos, ' + n('fastHistory') + ' jejuns'
    + (st.name ? ', perfil de ' + st.name : '') + '.';
}

function clearGistToken(){
  setGistToken(''); setGistId(''); setSyncStatus('idle');
  clearTimeout(_gistTimer);
  const f = document.getElementById('gist-field'); if(f) f.value='';
  if(typeof renderBackupStatus==='function') renderBackupStatus();
  toast('Backup na nuvem desligado');
}

function renderAll(){ if(typeof refreshUI === 'function') refreshUI(); }
