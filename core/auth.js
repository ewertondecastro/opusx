'use strict';
// ══════════════════════════════════════
// FIREBASE AUTH
// ══════════════════════════════════════
const _fbConfig = {
  apiKey: "AIzaSyBvgNleo9bSVsJAOH4djOIkMVVWpVHWoQE",
  authDomain: "opus-x-fitness.firebaseapp.com",
  projectId: "opus-x-fitness",
  storageBucket: "opus-x-fitness.firebasestorage.app",
  messagingSenderId: "557877390284",
  appId: "1:557877390284:web:d6451b3c2be6358087cb69"
};
// ── Login que não trava o app sem rede ──
// O SDK do Firebase vem de fora (gstatic). Se ele não carregar (academia sem sinal, bloqueador),
// o app abre com a última conta que entrou neste aparelho, em modo offline. Os dados são locais;
// entrar em outra conta, criar conta e recuperar senha continuam exigindo internet.
const AUTH_LAST_USER_KEY = 'opx_last_user';
const AUTH_WAIT_MS = 4000;      // quanto esperar o Firebase responder antes de abrir offline
function authLastUser(){
  try{
    const u = JSON.parse(localStorage.getItem(AUTH_LAST_USER_KEY) || 'null');
    return (u && typeof u.uid === 'string' && u.uid) ? { uid:u.uid, email:String(u.email||''), displayName:String(u.displayName||''), offline:true } : null;
  }catch(e){ return null; }
}
function authRememberUser(u){
  try{
    if(u && u.uid) localStorage.setItem(AUTH_LAST_USER_KEY, JSON.stringify({ uid:u.uid, email:u.email||'', displayName:u.displayName||'' }));
    else localStorage.removeItem(AUTH_LAST_USER_KEY);
  }catch(e){}
}
function _offlineAuth(){
  const fail = () => Promise.reject({ code:'auth/network-request-failed' });
  return {
    offline: true, currentUser: null,
    onAuthStateChanged(cb){ setTimeout(() => cb(authLastUser()), 0); return () => {}; },
    signInWithEmailAndPassword: fail, createUserWithEmailAndPassword: fail, sendPasswordResetEmail: fail,
    signOut(){ authRememberUser(null); try{ window.location.reload(); }catch(e){} return Promise.resolve(); },
  };
}
let fbAuth = null;
try{
  if(typeof firebase !== 'undefined' && firebase && typeof firebase.initializeApp === 'function'){
    firebase.initializeApp(_fbConfig);
    fbAuth = firebase.auth();
  }
}catch(e){ console.warn('[auth] Firebase não iniciou:', e); fbAuth = null; }
const authOffline = !fbAuth;
if(!fbAuth) fbAuth = _offlineAuth();

let currentUser = null;
let _appStarted = false;
let _authInitResolve;
const _authInitPromise = new Promise(r => { _authInitResolve = r; });

// Firebase carregou mas não respondeu (rede travada): abre com a última conta deste aparelho.
let _authWaitTimer = setTimeout(() => {
  _authWaitTimer = null;
  if(!_authInitResolve) return;
  const u = authLastUser();
  if(!u) return;                      // sem conta conhecida: fica na tela de login
  currentUser = u;
  const r = _authInitResolve; _authInitResolve = null; r(u);
}, AUTH_WAIT_MS);

fbAuth.onAuthStateChanged(user => {
  if(_authWaitTimer){ clearTimeout(_authWaitTimer); _authWaitTimer = null; }
  currentUser = user;
  if(user && !user.offline) authRememberUser(user);
  if(_authInitResolve){
    if(!user && !authOffline) authRememberUser(null);     // saiu da conta: não reabre offline
    _authInitResolve(user);
    _authInitResolve = null;
    if(!user && authOffline) authShowOfflineHint();
    return; // first fire handled in window.onload
  }
  // Subsequent fires (sign in / sign out after app is running)
  if(user){
    hideAuthOverlay();
    if(!_appStarted){ _appStarted = true; _runAppInit(); }
  } else {
    // Sign-out: reload the page so the next user starts completely clean
    authRememberUser(null);
    window.location.reload();
  }
});
function authShowOfflineHint(){
  const show = () => { if(typeof authShowError === 'function') authShowError('Sem conexão. Para entrar pela primeira vez neste aparelho é preciso internet.'); };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
}

function showAuthOverlay(){
  const ov = document.getElementById('auth-overlay');
  if(ov) ov.style.display = 'flex';
}
function hideAuthOverlay(){
  const ov = document.getElementById('auth-overlay');
  if(ov) ov.style.display = 'none';
  const emailEl = document.getElementById('auth-user-email');
  if(emailEl && currentUser) emailEl.textContent = currentUser.email || '';
}

let _authMode = 'in';
function authSetMode(m){
  _authMode = m;
  // cadastro: o gerenciador de senhas deve oferecer senha nova, não preencher uma antiga
  const passEl = document.getElementById('auth-pass');
  if(passEl) passEl.setAttribute('autocomplete', m === 'in' ? 'current-password' : 'new-password');
  const tabIn = document.getElementById('auth-tab-in');
  const tabUp = document.getElementById('auth-tab-up');
  const btn = document.getElementById('auth-submit-btn');
  const nameWrap = document.getElementById('auth-name-wrap');
  const forgotWrap = document.getElementById('auth-forgot-wrap');
  if(m === 'in'){
    tabIn.style.background='#C9A96E'; tabIn.style.color='#080A0C';
    tabUp.style.background='transparent'; tabUp.style.color='rgba(255,255,255,.45)';
    if(btn) btn.textContent = 'ENTRAR';
    if(nameWrap) nameWrap.style.display = 'none';
    if(forgotWrap) forgotWrap.style.display = 'block';
  } else {
    tabUp.style.background='#C9A96E'; tabUp.style.color='#080A0C';
    tabIn.style.background='transparent'; tabIn.style.color='rgba(255,255,255,.45)';
    if(btn) btn.textContent = 'CRIAR CONTA';
    if(nameWrap) nameWrap.style.display = 'block';
    if(forgotWrap) forgotWrap.style.display = 'none';
  }
  const errEl = document.getElementById('auth-error');
  if(errEl) errEl.style.display = 'none';
}

function authShowError(msg){
  const el = document.getElementById('auth-error');
  if(el){ el.textContent = msg; el.style.display = 'block'; }
}

function authSubmit(){
  const email = (document.getElementById('auth-email').value||'').trim();
  const pass = document.getElementById('auth-pass').value||'';
  const btn = document.getElementById('auth-submit-btn');
  if(!email){ authShowError('Digite seu e-mail.'); return; }
  if(!pass || pass.length < 6){ authShowError('Senha precisa ter pelo menos 6 caracteres.'); return; }
  if(btn){ btn.disabled = true; btn.style.opacity = '.5'; }
  const errEl = document.getElementById('auth-error');
  if(errEl) errEl.style.display = 'none';
  if(_authMode === 'in'){
    fbAuth.signInWithEmailAndPassword(email, pass)
      .then(() => { if(btn){ btn.disabled=false; btn.style.opacity='1'; } })
      .catch(e => { if(btn){ btn.disabled=false; btn.style.opacity='1'; } authShowError(_authErrMsg(e.code)); });
  } else {
    const name = (document.getElementById('auth-name')?.value||'').trim();
    fbAuth.createUserWithEmailAndPassword(email, pass)
      .then(cred => {
        if(btn){ btn.disabled=false; btn.style.opacity='1'; }
        if(name){ cred.user.updateProfile({displayName: name}); }
        if(name && !D.name){ D.name = name; save(); }
      })
      .catch(e => { if(btn){ btn.disabled=false; btn.style.opacity='1'; } authShowError(_authErrMsg(e.code)); });
  }
}

function authForgot(){
  const email = (document.getElementById('auth-email').value||'').trim();
  if(!email){ authShowError('Digite seu e-mail primeiro.'); return; }
  fbAuth.sendPasswordResetEmail(email)
    .then(() => { toast('E-mail de recuperação enviado! Verifique sua caixa.'); })
    .catch(e => authShowError(_authErrMsg(e.code)));
}

async function authSignOut(){
  if(typeof uiConfirm==='function' && !(await uiConfirm('Sair da sua conta? Seus dados continuam salvos neste aparelho.', {title:'Sair', ok:'Sair', cancel:'Ficar'}))) return;
  authRememberUser(null);
  fbAuth.signOut();
}

function _authErrMsg(code){
  return ({
    'auth/user-not-found':'E-mail não cadastrado.',
    'auth/wrong-password':'Senha incorreta.',
    'auth/invalid-email':'E-mail inválido.',
    'auth/email-already-in-use':'Este e-mail já está em uso.',
    'auth/weak-password':'Senha muito fraca (mínimo 6 caracteres).',
    'auth/too-many-requests':'Muitas tentativas. Tente novamente mais tarde.',
    'auth/invalid-credential':'E-mail ou senha incorretos.',
    'auth/network-request-failed':'Sem conexão com a internet.',
    'auth/operation-not-allowed':'Método de login não habilitado no Firebase.',
    'auth/unauthorized-domain':'Domínio não autorizado. Contate o suporte.',
    'auth/configuration-not-found':'Configuração do Firebase não encontrada.',
  }[code]) || `Erro (${code}). Tente novamente.`;
}
