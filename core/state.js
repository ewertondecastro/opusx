'use strict';
// ══════════════════════════════════
// ESTADO — o objeto D, carregar e salvar.
// Padrões e migrações ficam em core/schema.js; aqui só o que toca no localStorage.
// ══════════════════════════════════
let D = defaultState();
// TODAY é um getter global definido em core/util.js: sempre a data de hoje em ISO (YYYY-MM-DD).

let _saveFailed = false;
let _saveWarned = false;
let _loadReport = null;      // o que aconteceu no último load(): migração, dado corrompido etc.

// Chave de storage do usuário atual (isolamento por conta)
function _storageKey() {
  return currentUser ? 'apex_v2_' + currentUser.uid : 'apex_v2';
}
function _apiKeyStorageKey() { return 'apex_api_' + (currentUser?.uid || ''); }

// Troca o conteúdo de D sem trocar o objeto (outros módulos guardam a referência).
function _replaceState(next) {
  for (const k of Object.keys(D)) delete D[k];
  Object.assign(D, next);
}

function load() {
  const key = _storageKey();
  _loadReport = { corrupt: false, migrated: null };
  let raw = _lsGet(key);
  // Primeira vez que este UID loga: herda os dados da chave compartilhada antiga
  if (!raw && currentUser) {
    const shared = _lsGet('apex_v2');
    if (shared) {
      if (_lsSet(key, shared)) _lsDel('apex_v2');
      raw = shared;
    }
  }
  let parsed = null;
  if (raw) {
    try { parsed = JSON.parse(raw); }
    catch (e) {
      // JSON corrompido: guarda o texto original à parte e segue com estado limpo, sem travar o boot
      _lsSet(key + '_corrupt', raw);
      _loadReport.corrupt = true;
      console.warn('[state] dados locais corrompidos; cópia guardada em ' + key + '_corrupt');
    }
    if (parsed !== null && !isPlainObject(parsed)) { _lsSet(key + '_corrupt', raw); _loadReport.corrupt = true; parsed = null; }
  }
  let state = parsed || {};
  // Herança da versão v1 do app (só se não há nada mais novo)
  if (!parsed) {
    const old = safeParse(_lsGet('apex_v1'), null);
    if (isPlainObject(old)) {
      for (const k of ['fastHistory', 'workoutHistory', 'weightLog', 'coachChats']) if (old[k]) state[k] = old[k];
    }
  }
  const hadData = !!parsed;
  const res = migrateState(state, { today: todayISO() });
  if (hadData && res.from !== res.to) _loadReport.migrated = { from: res.from, to: res.to, notes: res.notes };
  _replaceState(res.state);
  // A chave da Anthropic mora só neste aparelho, em chave própria; nunca dentro do estado salvo/sincronizado
  D.apiKey = _lsGet(_apiKeyStorageKey()) || _lsGet('apex_api') || (parsed && parsed.apiKey) || '';
  // chaves do reset diário antigo: o dia agora mora em D.day
  _lsDel('apex_date2'); _lsDel('apex_prev2');
  if (_loadReport.migrated) _persist();
  return _loadReport;
}

// Grava no localStorage. Nunca lança: cota estourada ou storage bloqueado viram aviso, não crash.
function _persist() {
  try {
    const out = Object.assign({}, D);
    delete out.apiKey;
    localStorage.setItem(_storageKey(), JSON.stringify(out));
    if (D.apiKey) localStorage.setItem(_apiKeyStorageKey(), D.apiKey);
    else localStorage.removeItem(_apiKeyStorageKey());
    _saveFailed = false;
    return true;
  } catch (e) {
    _saveFailed = true;
    console.warn('[state] não consegui salvar', e && e.name);
    if (!_saveWarned) {
      _saveWarned = true;
      try { if (typeof toast === 'function') toast('Sem espaço para salvar neste aparelho. Exporte um backup em Perfil.'); } catch (e2) {}
    }
    return false;
  }
}
// Rede de segurança do schema único: nada vai para o disco com sessão fora do formato versionado.
function _sessionsNeedNorm(d) {
  if (typeof SESSION_SCHEMA === 'undefined' || !d) return false;
  if (d.quickWorkout && d.quickWorkout.v !== SESSION_SCHEMA) return true;
  const ss = d.customPlan && d.customPlan.sessions;
  return Array.isArray(ss) && ss.some(s => !s || s.v !== SESSION_SCHEMA);
}
function save() {
  if (_sessionsNeedNorm(D)) { try { normalizeStateSessions(D); } catch (e) {} }
  D.lastSavedAt = Date.now();
  const ok = _persist();
  try { scheduleCloudSync(); } catch (e) {}
  try { scheduleForjaSync(); } catch (e) {}
  return ok;
}
function saveFailed() { return _saveFailed; }

// Virou o dia? Zera o que é diário, solta as marcações de treino antigas e poda o que é velho.
// Meta de sono em horas. Configurável, padrão 7, nunca abaixo de 7.
const SLEEP_GOAL_MIN = 7, SLEEP_GOAL_MAX = 10;
function sleepGoalH() { const v = Number(D && D.sleepGoal); return (v >= SLEEP_GOAL_MIN && v <= SLEEP_GOAL_MAX) ? v : SLEEP_GOAL_MIN; }

function checkDayRollover(opts) {
  const r = rollDay(D, todayISO(), Date.now());
  let cutDone = false;
  try { cutDone = typeof cutAutoFinish === 'function' && cutAutoFinish(); } catch (e) {}
  if (r.dayChanged || r.exCleared || r.pruned || cutDone) {
    save();
    if (!(opts && opts.silent) && typeof refreshUI === 'function') { try { refreshUI(); } catch (e) {} }
  }
  return r;
}

// Marca ou desmarca uma série/exercício e guarda a hora: no sync vale a última mudança, então desmarcar não volta.
// Sempre depois da última mudança conhecida, mesmo que o relógio do outro aparelho esteja adiantado. → true se ficou marcado
function setExCheck(key, on) {
  if (!D.exChecked) D.exChecked = {};
  if (!D.exCheckTs) D.exCheckTs = {};
  if (on) D.exChecked[key] = true; else delete D.exChecked[key];
  const typed = ((D.seriesData || {})[key] || {}).ts || 0;       // marca de versão antiga: só tem a hora da série digitada
  D.exCheckTs[key] = Math.max(Date.now(), (D.exCheckTs[key] || 0) + 1, typed + 1);
  return !!on;
}

// Desfazer que o sync respeita. A ordem das ações vale mais que o relógio de cada aparelho:
// a hora de um registro fica sempre depois do último desfazer (e do registro que ele troca, prevTs),
// e a de desfazer nunca fica antes do registro desfeito (recTs).
function recordTs(coll, id, prevTs) { return Math.max(Date.now(), ((D.tomb || {})[coll + ':' + id] || 0) + 1, (prevTs || 0) + 1); }
function undoRecord(coll, id, recTs) { addTomb(D, coll, id, Math.max(recordTs(coll, id), recTs || 0)); }

// Meta digitada de caloria ou proteína (k: calGoal | proteinGoal). Sem v, volta a ser calculada pelo app.
function setGoalValue(k, v) {
  if (v) D[k] = v; else delete D[k];
  D.goalTs = D.goalTs || {};
  D.goalTs[k] = Math.max(Date.now(), (D.goalTs[k] || 0) + 1);
}
// Horas de sono de hoje. Sem h, apaga.
function setSleepHours(h) {
  D.sleepLog = D.sleepLog || {};
  const day = Object.assign({}, D.sleepLog[TODAY]);
  if (h) day.h = h; else delete day.h;
  day.hTs = Math.max(Date.now(), (day.hTs || 0) + 1);
  D.sleepLog[TODAY] = day;
}

// Registro do dia de um exercício (key: nome normalizado ou chave de loadHistory).
function exRecordTs(key) { return recordTs('exUndo', key + '|' + TODAY); }
function undoExRecord(key, recs) {
  const last = (recs || []).reduce((t, r) => (r && r.date === TODAY && r.ts > t ? r.ts : t), 0);
  undoRecord('exUndo', key + '|' + TODAY, last);
}

// Registra uma exclusão para o sync não trazer o registro de volta de outro aparelho.
function tombstone(coll, id) { addTomb(D, coll, id, Date.now()); }
