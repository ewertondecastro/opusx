'use strict';
// ══════════════════════════════════
// BOOT — ordem de inicialização do app.
//   1. load()            lê e migra o estado local (nunca lança)
//   2. pullFromCloud()   junta com a nuvem ANTES de qualquer reset diário
//   3. checkDayRollover  só então zera o que é do dia
//   4. renders           cada um isolado: um erro numa tela não derruba as outras
// ══════════════════════════════════
let _bootResolve;
window.__opusxReady = new Promise(r => { _bootResolve = r; });

function _safe(fn, label) {
  try { if (typeof fn === 'function') return fn(); }
  catch (e) { console.warn('[boot] ' + (label || fn.name || 'passo') + ' falhou:', e); }
}

// ?nova → "instalação limpa do app": apaga caches do navegador e a soneca de atualização para forçar
// a versão mais recente, e tira o parâmetro da URL. NÃO apaga dados do usuário (isso é Perfil → Apagar tudo).
function handleUrlFlags() {
  let qs;
  try { qs = new URLSearchParams(location.search); } catch (e) { return; }
  if (!qs.has('nova')) return;
  _lsDel('opx_upd_snooze');
  try { if (window.caches && caches.keys) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {}); } catch (e) {}
  qs.delete('nova');
  const rest = qs.toString();
  try { history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch (e) {}
}

// Redesenha tudo que depende do estado (depois de sync, virada de dia, importação de backup).
function refreshUI() {
  _safe(applyLang); _safe(applyTrainingMode);
  _safe(initHome);
  _safe(() => typeof renderWater === 'function' && renderWater(), 'renderWater');
  _safe(buildWorkoutUI);
  _safe(renderNutDay); _safe(renderShoppingList); _safe(renderFoodGuide);
  _safe(renderFastHistory); _safe(renderFastCoach);
  _safe(renderWeightPage); _safe(renderWeek); _safe(renderWorkoutHistory);
  _safe(renderReportsHistory); _safe(renderProfilePage);
  _safe(() => typeof renderBackupStatus === 'function' && renderBackupStatus(), 'renderBackupStatus');
  _safe(() => typeof refreshAIBadge === 'function' && refreshAIBadge(), 'refreshAIBadge');
}

async function _runAppInit() {
  try {
    handleUrlFlags();
    load();
    // Nuvem primeiro, reset do dia depois: dado antigo da nuvem não desfaz o reset.
    if (typeof syncEnabled === 'function' && syncEnabled()) {
      try { await pullFromCloud(); } catch (e) {}
    }
    checkDayRollover({ silent: true });
    _safe(() => typeof initAnalytics === 'function' && initAnalytics(), 'analytics');
    track('app_opened', { onboarded: !!D.onboarded });
    _safe(applyLang); _safe(applyTrainingMode);
    _safe(initHome); _safe(initWater); _safe(initFastTimer);
    _safe(buildWorkoutUI);
    _safe(snapNutDayToToday); _safe(renderNutDay); _safe(renderShoppingList); _safe(renderFoodGuide);
    _safe(initTrainerChat); _safe(initNutChat);
    _safe(renderFastHistory); _safe(renderFastCoach);
    _safe(renderWeightPage); _safe(renderWeek); _safe(renderWorkoutHistory);
    _safe(renderReportsHistory); _safe(renderProfilePage);
    setTimeout(() => _safe(checkPeriodicReports), 3000);
    if (_loadReport && _loadReport.corrupt) {
      setTimeout(() => _safe(() => toast('Os dados salvos neste aparelho estavam danificados. Uma cópia foi guardada; restaure um backup em Perfil.')), 600);
    }
    if (!D.onboarded) {
      const ob = document.getElementById('ob-overlay'); if (ob) ob.classList.add('show');
      _safe(() => { offerCloudRestore().catch(() => {}); }, 'offerCloudRestore');   // não segura o boot
    }
    _startBackgroundChecks();
  } finally {
    if (_bootResolve) { _bootResolve(true); _bootResolve = null; }
  }
}

let _bgStarted = false;
function _startBackgroundChecks() {
  if (_bgStarted) return; _bgStarted = true;
  const onWake = () => {
    if (document.hidden) return;
    checkDayRollover();
    if (typeof syncOnWake === 'function') syncOnWake();
    if (typeof scheduleForjaSync === 'function') scheduleForjaSync();
  };
  document.addEventListener('visibilitychange', onWake);
  window.addEventListener('focus', onWake);
  window.addEventListener('pageshow', onWake);
  setInterval(() => { if (!document.hidden) checkDayRollover(); }, 60 * 1000);
  if (typeof startPeriodicSync === 'function') startPeriodicSync();
  if (typeof scheduleForjaSync === 'function') scheduleForjaSync();
}

// Service worker: guarda o app para abrir sem rede. Falhar aqui nunca impede o app de abrir.
function registerOfflineShell() {
  try {
    if (!('serviceWorker' in navigator)) return false;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    if (location.protocol !== 'https:' && !local) return false;
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('[offline] service worker não registrou:', e));
    return true;
  } catch (e) { return false; }
}

window.onload = async () => {
  registerOfflineShell();
  // Aguarda o Firebase resolver o estado de autenticação
  const user = await _authInitPromise;
  if (!user) {
    // Não autenticado: o overlay de login já está visível
    if (_bootResolve) { _bootResolve(false); _bootResolve = null; }
    return;
  }
  _appStarted = true;
  hideAuthOverlay();
  await _runAppInit();
};
