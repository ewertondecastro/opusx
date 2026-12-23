'use strict';
// ══════════════════════════════════
// FORJA LIFE: manda uma cópia dos dados para o painel pessoal do dono do app.
//   • só sai com o "sim" de Perfil → Privacidade (D.consent.forja) E com a chave colada neste aparelho
//   • a chave e o endereço ficam só no localStorage deste aparelho: nunca em D, no backup ou na nuvem
//   • vai o mesmo conteúdo do backup da nuvem, sem a chave da IA, sem fotos e sem conversas com os coaches
//   • só envia: nada volta do FORJA Life para cá
//   • roda 5 s depois de cada save(), ao abrir e ao voltar para o app; repetir o mesmo estado não envia de novo
// ══════════════════════════════════
const FORJA_DEFAULT_URL = 'https://life.decastroinc.com';
const FORJA_PATH = '/api/integrations/opusx/sync';
const FORJA_TIMEOUT_MS = 20000;
const FORJA_MAX_BYTES = 2800000;               // o servidor aceita 3 MB
const FORJA_LEFT_OUT = ['apiKey', 'profilePhoto', 'photos', 'coachChats'];
let _forjaTimer = null;
let _forjaSending = false;
let _forjaQueued = false;

function _forjaKey(k){ return k + '_' + ((typeof currentUser !== 'undefined' && currentUser && currentUser.uid) || ''); }
function forjaConfig(){
  const c = safeParse(_lsGet(_forjaKey('opx_forja')), null);
  return isPlainObject(c) && typeof c.key === 'string' && c.key ? { url: forjaCleanUrl(c.url) || FORJA_DEFAULT_URL, key: c.key } : null;
}
function forjaLast(){ const l = safeParse(_lsGet(_forjaKey('opx_forja_last')), null); return isPlainObject(l) ? l : null; }
function _forjaSetLast(o){ _lsSet(_forjaKey('opx_forja_last'), JSON.stringify(o)); }
// Só https, ou http na própria máquina (teste local). Devolve a origem, sem caminho. '' se não serve.
function forjaCleanUrl(raw){
  let u; try { u = new URL(String(raw || '').trim()); } catch (e) { return ''; }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return '';
  if (u.username || u.password) return '';
  return u.origin;
}
function forjaEnabled(){ return hasConsent('forja') && !!forjaConfig(); }

// O que sai: o estado sem segredos, sem imagens e sem as conversas com os coaches.
function forjaPayload(){
  const data = sanitizeForSync(D);
  for (const k of FORJA_LEFT_OUT) delete data[k];
  return { app: 'opusx', kind: 'backup', schemaVersion: SCHEMA_VERSION, exportedAt: D.lastSavedAt || Date.now(), device: deviceInfo(), data };
}
function scheduleForjaSync(){
  if (!forjaEnabled()) return;
  clearTimeout(_forjaTimer);
  _forjaTimer = setTimeout(pushToForja, 5000);
}
function forjaErrText(code){
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'sem internet';
  return ({ auth: 'chave recusada: gere outra no FORJA Life', too_big: 'dados grandes demais', timeout: 'demorou demais',
    invalid: 'o FORJA Life não aceitou os dados', older: 'o FORJA Life já tem dados mais novos' })[code] || 'não consegui enviar';
}
// → { ok: true, received } | { ok: false, code }. force: envia mesmo se nada mudou desde o último envio.
async function pushToForja(force){
  if (!forjaEnabled()) return { ok: false, code: 'off' };
  if (_forjaSending) { _forjaQueued = true; return { ok: false, code: 'busy' }; }
  const cfg = forjaConfig();
  const payload = forjaPayload();
  const last = forjaLast();
  if (force !== true && last && last.ok && last.savedAt === payload.exportedAt) return { ok: true, skipped: true };
  _forjaSending = true;
  let out;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = setTimeout(() => { if (ctl) ctl.abort(); }, FORJA_TIMEOUT_MS);
  try {
    const body = JSON.stringify(payload);
    if (body.length > FORJA_MAX_BYTES) throw Object.assign(new Error('too_big'), { code: 'too_big' });
    const res = await fetch(cfg.url + FORJA_PATH, {
      method: 'POST', cache: 'no-store', credentials: 'omit', signal: ctl ? ctl.signal : undefined,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cfg.key }, body,
    });
    let j = null; try { j = await res.json(); } catch (e) {}
    if (res.status === 409) out = { ok: false, code: 'older' };
    else if (res.status === 401 || res.status === 403) out = { ok: false, code: 'auth' };
    else if (res.status === 413) out = { ok: false, code: 'too_big' };
    else if (res.status === 400 || res.status === 422) out = { ok: false, code: 'invalid' };
    else if (res.ok && isPlainObject(j) && j.ok) out = { ok: true, received: isPlainObject(j.received) ? j.received : {} };
    else out = { ok: false, code: 'server' };
  } catch (e) {
    out = { ok: false, code: e && e.code === 'too_big' ? 'too_big' : (e && e.name === 'AbortError') ? 'timeout' : 'network' };
  } finally {
    clearTimeout(timer);
    _forjaSending = false;
  }
  // "já tem mais novo" não é erro para quem usa: o painel está em dia com outro aparelho
  _forjaSetLast({ at: Date.now(), ok: out.ok, code: out.ok ? '' : out.code, savedAt: out.ok || out.code === 'older' ? payload.exportedAt : 0 });
  if (!out.ok) console.warn('[forja] envio falhou:', out.code);
  if (typeof renderPrivacyCard === 'function') { try { renderPrivacyCard(); } catch (e) {} }
  if (_forjaQueued) { _forjaQueued = false; scheduleForjaSync(); }
  return out;
}
// Linha de estado para Perfil → Privacidade.
function forjaStatusText(){
  if (!hasConsent('forja')) return 'Desligado';
  if (!forjaConfig()) return 'Falta a chave';
  const l = forjaLast();
  if (!l) return 'Ligado · ainda não enviou';
  if (l.ok) return 'Ligado · enviado ' + new Date(l.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return 'Ligado · ' + forjaErrText(l.code);
}

// Liga: pede o "sim", depois a chave gerada no FORJA Life (Ajustes → Chaves → OpusX), e envia na hora.
async function enableForja(){
  if (!(await ensureConsent('forja'))) return false;
  const cur = forjaConfig();
  const key = await uiPrompt({ title: 'Chave do FORJA Life', label: 'Cole a chave gerada no FORJA Life, em Ajustes, na linha OpusX. Ela fica só neste aparelho.',
    value: '', placeholder: 'flk_opusx_...', ok: 'Ligar',
    validate: s => (/^flk_opusx_\S{16,}$/.test(String(s || '').trim()) ? '' : 'A chave começa com flk_opusx_') });
  if (key === null || key === undefined) { if (!cur) setConsent('forja', false); return false; }
  const url = await uiPrompt({ title: 'Endereço do FORJA Life', label: 'Deixe como está, a não ser que o painel tenha outro endereço.',
    value: (cur && cur.url) || FORJA_DEFAULT_URL, ok: 'Salvar', validate: s => (forjaCleanUrl(s) ? '' : 'Use um endereço https://') });
  if (url === null || url === undefined) { if (!cur) setConsent('forja', false); return false; }
  _lsSet(_forjaKey('opx_forja'), JSON.stringify({ url: forjaCleanUrl(url), key: String(key).trim() }));
  _lsDel(_forjaKey('opx_forja_last'));
  const r = await pushToForja(true);
  toast(r.ok ? 'FORJA Life ligado. Dados enviados.' : 'Ligado, mas ' + forjaErrText(r.code) + '.');
  return true;
}
// Desliga e apaga a chave deste aparelho. O que já foi enviado continua no FORJA Life.
function disableForja(){
  clearTimeout(_forjaTimer);
  _lsDel(_forjaKey('opx_forja'));
  _lsDel(_forjaKey('opx_forja_last'));
  setConsent('forja', false);
  toast('FORJA Life desligado. A chave saiu deste aparelho.');
}
