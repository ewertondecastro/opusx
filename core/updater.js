/* AUTO-UPDATE — checa o GitHub e recarrega quando uma versão nova é publicada */
(function(){
  var META_VER = document.querySelector('meta[name="app-version"]');
  var META_URL = document.querySelector('meta[name="app-update-url"]');
  if(!META_VER || !META_URL) return;
  var CURRENT = META_VER.content;
  // Checa a MESMA fonte que o reload carrega (o próprio site), pra evitar loop
  // quando o raw do GitHub está à frente do CDN do GitHub Pages.
  var REMOTE_URL = location.origin + location.pathname;
  var CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 min
  var SNOOZE_MS = 10 * 60 * 1000;         // não insistir com a mesma versão por 10 min
  var checking = false;
  var _pendingHtml = null;
  var _lastRemote = null;

  // Limpa o param de cache-bust da URL após um hard reload
  if(location.search.includes('_opxv=')) {
    history.replaceState(null, '', location.pathname + location.hash);
  }

  function snoozedFor(remote){
    try{
      var s = JSON.parse(localStorage.getItem('opx_upd_snooze')||'null');
      return s && s.v===remote && (Date.now()-s.t) < SNOOZE_MS;
    }catch(e){ return false; }
  }
  function snooze(remote){
    try{ localStorage.setItem('opx_upd_snooze', JSON.stringify({v:remote, t:Date.now()})); }catch(e){}
  }

  async function check(manual){
    if(checking) return;
    if(!navigator.onLine && !manual) return;
    checking = true;
    try {
      var res = await fetch(REMOTE_URL + '?t=' + Date.now(), {cache:'no-store'});
      if(!res.ok) throw new Error('fetch fail');
      var txt = await res.text();
      var m = txt.match(/<meta name="app-version" content="([^"]+)"/);
      if(!m) throw new Error('no version');
      var remote = m[1];
      if(remote && remote !== CURRENT){
        _lastRemote = remote;
        // No modo automático, respeita a soneca (evita o banner "toda hora"
        // enquanto o CDN do Pages ainda não propagou a versão que já tentamos).
        if(!manual && snoozedFor(remote)) return 'snoozed';
        // Treino em andamento: nunca interrompe. O aviso aparece na próxima checagem, com o treino parado.
        if(!manual && typeof workoutActive === 'function' && workoutActive()) return 'busy';
        _pendingHtml = txt;
        showUpdateBanner(remote);
        return 'update';
      }
      // já está atualizado — limpa qualquer soneca pendente
      try{ localStorage.removeItem('opx_upd_snooze'); }catch(e){}
      return 'latest';
    } catch(e){ return 'error'; } finally { checking = false; }
  }

  function hardReload(){
    // Marca a versão-alvo: se o CDN ainda não propagou, não fica insistindo
    if(_lastRemote) snooze(_lastRemote);
    var doNav = function(){
      // Força busca da rede com query param — bypassa HTTP cache do browser e iOS PWA
      var base = location.origin + location.pathname;
      location.replace(base + '?_opxv=' + Date.now());
    };
    if('caches' in window){
      caches.keys().then(function(ks){ return Promise.all(ks.map(function(k){ return caches.delete(k); })); })
        .then(doNav).catch(doNav);
    } else { doNav(); }
  }

  function showUpdateBanner(remote){
    var existing = document.getElementById('opusx-update-banner');
    if(existing) existing.remove();
    var b = document.createElement('div');
    b.id = 'opusx-update-banner';
    // Posicionado ACIMA da nav (bottom: 60px) e com fundo gold para não passar despercebido
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:60px;z-index:99999;background:#C9A96E;color:#080A0C;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;font-family:Inter,system-ui,sans-serif;font-size:14px;font-weight:600;box-shadow:0 -4px 20px rgba(201,169,110,.35);animation:slideUp .25s ease';
    b.innerHTML = '<span style="flex:1">🆕 Atualização disponível</span>'
      +'<button id="opusx-update-now" style="background:#080A0C;color:#C9A96E;border:0;padding:9px 16px;border-radius:6px;font-weight:700;font-size:13px;cursor:pointer;letter-spacing:.5px">ATUALIZAR</button>'
      +'<button id="opusx-update-later" style="background:transparent;color:rgba(8,10,12,.55);border:0;padding:8px;cursor:pointer;font-size:20px;line-height:1">×</button>';
    document.body.appendChild(b);
    document.getElementById('opusx-update-now').onclick = hardReload;
    document.getElementById('opusx-update-later').onclick = function(){ snooze(remote); b.remove(); };
  }

  // Expõe globalmente para o botão manual do perfil
  window._opxCheckUpdate = async function(btnEl){
    if(btnEl){ btnEl.textContent = '⏳ Verificando...'; btnEl.disabled = true; }
    var result = await check(true);
    if(btnEl){ btnEl.disabled = false; btnEl.textContent = '🔄 VERIFICAR ATUALIZAÇÃO'; }
    if(result === 'latest'){
      if(window.toast) toast('✓ App já está na versão mais recente');
      else if(typeof toast==='function') toast('O app já está na versão mais recente.');
    } else if(result === 'error'){
      if(window.toast) toast('Sem conexão ou erro ao verificar');
    }
    // se result === 'update', o banner já apareceu
  };

  window._opxHardReload = hardReload;

  // checa no load, ao voltar pro app, e periodicamente
  window.addEventListener('load', function(){ setTimeout(check, 2000); });
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) check(); });
  setInterval(check, CHECK_INTERVAL_MS);
})();
