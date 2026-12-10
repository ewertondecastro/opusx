'use strict';
// ══════════════════════════════════
// GIST SYNC — persistência em Gist privado do GitHub
// ══════════════════════════════════
const GIST_FILE = 'opusx-data.json';
let _gistTimer = null;
let _gistSyncing = false;

function _gistKey(k){ return k + '_' + (currentUser?.uid||''); }
function getGistToken(){ return localStorage.getItem(_gistKey('apex_gist_token')) || ''; }
function setGistToken(t){ localStorage.setItem(_gistKey('apex_gist_token'), t); }
function getGistId(){ return localStorage.getItem(_gistKey('apex_gist_id')) || ''; }
function setGistId(id){ localStorage.setItem(_gistKey('apex_gist_id'), id); }

function setSyncStatus(status, msg){
  const el = document.getElementById('sync-status');
  if(!el) return;
  const colors = {idle:'var(--dim)', syncing:'var(--gold)', synced:'var(--green)', error:'var(--red)'};
  el.style.color = colors[status] || 'var(--dim)';
  const labels = {idle:'desligado', syncing:'sincronizando…', synced:'sincronizado', error:'erro'};
  el.textContent = msg || labels[status] || '';
}

function scheduleGistSync(){
  if(!getGistToken()) return;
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

async function pushToGist(){
  const token = getGistToken();
  if(!token || _gistSyncing) return;
  _gistSyncing = true;
  setSyncStatus('syncing');
  try {
    const payload = { files: { [GIST_FILE]: { content: JSON.stringify({ data: sanitizeForSync(D), savedAt: Date.now(), version: 1 }, null, 2) } } };
    let gistId = getGistId();
    let res;
    if(gistId){
      res = await fetch(`https://api.github.com/gists/${gistId}`, {
        method:'PATCH', headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json', Accept:'application/vnd.github+json' },
        body: JSON.stringify(payload),
      });
      // Gist was deleted externally — clear stale id and fall through to create
      if(res.status === 404){ setGistId(''); gistId = ''; }
    }
    if(!gistId){
      res = await fetch('https://api.github.com/gists', {
        method:'POST', headers:{ Authorization:`Bearer ${token}`, 'Content-Type':'application/json', Accept:'application/vnd.github+json' },
        body: JSON.stringify({ description:'Opus X — backup automático', public:false, files: payload.files }),
      });
      if(res.ok){ const j = await res.json(); setGistId(j.id); }
    }
    if(!res.ok) throw new Error('HTTP '+res.status);
    try{ localStorage.setItem(_gistKey('apex_last_sync'), String(Date.now())); }catch(e){}
    setSyncStatus('synced');
    if(typeof renderBackupStatus==='function') renderBackupStatus();
  } catch(e){
    console.warn('[gist] push failed', e);
    setSyncStatus('error', 'falhou — verifique token');
    if(typeof renderBackupStatus==='function') renderBackupStatus();
  } finally { _gistSyncing = false; }
}

let _lastPullInfo = null;
async function pullFromGist(force){
  const token = getGistToken(), gistId = getGistId();
  _lastPullInfo = null;
  if(!token || !gistId) return false;
  setSyncStatus('syncing');
  try {
    const res = await fetch(`https://api.github.com/gists/${gistId}`, {
      headers:{ Authorization:`Bearer ${token}`, Accept:'application/vnd.github+json' },
      cache:'no-store',
    });
    if(res.status === 404){ setGistId(''); setSyncStatus('idle'); return false; }
    if(!res.ok) throw new Error('HTTP '+res.status);
    const j = await res.json();
    const f = j.files && j.files[GIST_FILE];
    if(!f || !f.content){ setSyncStatus('synced'); return false; }
    const parsed = JSON.parse(f.content);
    const remoteSavedAt = parsed.savedAt || 0;
    const localSavedAt = D.lastSavedAt || 0;
    if((force || remoteSavedAt > localSavedAt) && parsed.data){
      // remote is newer — replace local
      Object.assign(D, parsed.data);
      localStorage.setItem('apex_v2', JSON.stringify(D));
      setSyncStatus('synced', 'restaurado do Gist');
      return true;
    }
    // Backup existe, mas este aparelho tem gravação mais recente (ou é uma
    // instalação nova que já salvou algo). Guarda a informação para que quem
    // chamou possa perguntar se é para restaurar por cima.
    _lastPullInfo = { skipped:true, remoteSavedAt, localSavedAt };
    setSyncStatus('synced');
    return false;
  } catch(e){
    console.warn('[gist] pull failed', e);
    setSyncStatus('error', 'falhou — verifique token');
    return false;
  }
}

// Retorna {ok:true, gistId} | {ok:false, status, body}
async function findExistingOpusGist(token){
  try {
    const res = await fetch('https://api.github.com/gists?per_page=100', {
      headers:{ Authorization:`Bearer ${token}`, Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28' },
      cache:'no-store',
    });
    if(!res.ok){
      let body = '';
      try { body = await res.text(); } catch(e){}
      return { ok:false, status:res.status, body:body.slice(0,200) };
    }
    const list = await res.json();
    const found = list.find(g => g.files && g.files[GIST_FILE]);
    return { ok:true, gistId: found ? found.id : '' };
  } catch(e){ return { ok:false, status:0, body:String(e).slice(0,200) }; }
}

async function saveGistToken(){
  const tok = (document.getElementById('gist-field')||{}).value || '';
  const trimmed = tok.trim();
  if(!trimmed){ setGistToken(''); setGistId(''); setSyncStatus('idle'); toast('Sync desligado'); return; }
  if(trimmed.startsWith('github_pat_')){
    setSyncStatus('error', 'use token classic (ghp_)');
    toast('Token "github_pat_" não funciona com Gist — gere classic (ghp_)');
    return;
  }
  setGistToken(trimmed);
  setGistId(''); // always start fresh
  toast('Testando token…');
  setSyncStatus('syncing');
  const r = await findExistingOpusGist(trimmed);
  if(!r.ok){
    let hint = '';
    if(r.status === 401) hint = 'token inválido (401)';
    else if(r.status === 403) hint = 'sem scope gist (403)';
    else if(r.status === 404) hint = 'endpoint não encontrado (404)';
    else if(r.status === 0)   hint = 'sem rede / CORS';
    else                       hint = 'HTTP '+r.status;
    setSyncStatus('error', hint);
    console.warn('[gist] auth check failed:', r);
    alert('GitHub respondeu: '+hint+'\n\nDetalhe:\n'+(r.body||'(sem corpo)')+'\n\nPrimeiros 8 chars do token colado: '+trimmed.slice(0,8)+'… (length '+trimmed.length+')');
    return;
  }
  if(r.gistId){
    setGistId(r.gistId);
    const restored = await pullFromGist();
    if(!restored && _lastPullInfo && _lastPullInfo.skipped){
      const d = new Date(_lastPullInfo.remoteSavedAt);
      const quando = _lastPullInfo.remoteSavedAt
        ? d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
        : 'data desconhecida';
      const ok = confirm('Encontrei um backup na nuvem de ' + quando + '.\n\n' +
        'Restaurar esse backup neste aparelho?\n' +
        'Isso substitui o que está aqui agora (use isto ao trocar de aparelho ou de endereço).\n\n' +
        'Cancelar mantém o que está neste aparelho e sobrescreve o backup.');
      if(ok){ await pullFromGist(true); }
    }
  }
  await pushToGist();
  if(getGistId()){ toast('Sync ligado ✓'); renderAll(); }
  else { setSyncStatus('error', 'falhou — verifique token'); }
}

function clearGistToken(){
  setGistToken(''); setGistId(''); setSyncStatus('idle');
  const f = document.getElementById('gist-field'); if(f) f.value='';
  if(typeof renderBackupStatus==='function') renderBackupStatus();
  toast('Sync desligado');
}

function renderAll(){
  try { renderProfilePage(); renderTodayWorkout(); renderWater(); renderWeek(); renderFastHistory(); renderWeightPage(); renderWorkoutHistory(); buildWorkoutUI(); refreshAIBadge(); if(typeof renderBackupStatus==='function') renderBackupStatus(); } catch(e){}
}
