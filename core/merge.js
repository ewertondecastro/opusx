'use strict';
// ══════════════════════════════════
// MERGE DO SYNC — junta o estado deste aparelho com o da nuvem sem perder registro.
// Função pura: não toca em D, localStorage nem rede.
//
// Regras:
//   • históricos (peso, jejum, treino, cardio…) → união por registro; nada some porque outro aparelho gravou depois
//   • um registro por dia (peso, cintura, % gordura) → fica o de timestamp mais novo daquele dia
//   • mapas por exercício (progressão, cargas, recordes) → união por data / mais novo / maior carga
//   • mapas por data (sono, prontidão, comida do dia) → união; no mesmo dia vale o lado mais novo
//   • marcações do treino de hoje → no mesmo dia, cada marca vale pela última mudança (marcar ou desmarcar)
//   • exercício desfeito (série desmarcada) → o registro daquele dia sai dos dois lados e volta o anterior
//   • configurações e perfil → vale o lado que salvou por último
//   • exclusões viajam como lápides (D.tomb), senão o registro apagado voltaria do outro aparelho
//   • cargas em unidades diferentes (lb/kg) → o lado mais velho é convertido antes de juntar
//   • segredos (apiKey) nunca entram: ficam sempre com o valor local
// ══════════════════════════════════
var _MU = (typeof module === 'object' && module.exports) ? require('./util.js') : null;
var _mIsObj = _MU ? _MU.isPlainObject : isPlainObject;

const MERGE_LOCAL_ONLY = ['apiKey'];
const WORKOUT_HISTORY_MAX = 3000;      // uns 10 anos de treino; só protege o tamanho do backup
const TOMB_KEEP_MS = 120 * 86400000;

// asc = mais novo no fim (push) · desc = mais novo no começo (unshift)
const MERGE_ARRAYS = {
  weightLog:        { id: 'date', order: 'asc' },
  waistLog:         { id: 'date', order: 'asc' },
  bfLog:            { id: 'date', order: 'asc' },
  nutritionHistory: { id: 'date', order: 'desc', cap: 400 },
  fastHistory:      { id: 'ts',   order: 'desc', cap: 600 },
  workoutHistory:   { id: 'ts',   order: 'desc', cap: WORKOUT_HISTORY_MAX },
  cardioLog:        { id: 'ts',   order: 'asc',  cap: 600 },
  volumeLog:        { id: 'date+ex', order: 'asc', cap: 800 },
  reports:          { id: 'ts',   order: 'desc', cap: 60 },
  painLog:          { id: 'ts',   order: 'asc',  cap: 400 },
};
// { nomeDoExercicio: [ {date,...} ] }
const MERGE_MAP_OF_DATED_ARRAYS = { progLog: 24, loadTrend: 12, loadHistory: 10 };
// { chave: {ts,...} } → mais novo
const MERGE_MAP_NEWER_TS = ['loadByName', 'effortByName', 'exPref'];
// { data: valor }
const MERGE_DATE_MAPS = ['readiness', 'sleepLog', 'eatenLog', 'woSessionStart', 'customStart', 'cardioLoggedKeys', 'mealChecked', 'dayState', 'warmup', 'habitLog'];

function _recId(rec, idSpec) {
  if (!rec || typeof rec !== 'object') return null;
  if (idSpec === 'date') return rec.date != null ? String(rec.date) : null;
  if (idSpec === 'date+ex') return (rec.date && rec.ex) ? rec.date + '|' + rec.ex : (rec.ts != null ? 'ts:' + rec.ts + '|' + (rec.muscle || '') : null);
  return rec.ts != null ? String(rec.ts) : (rec.date != null ? 'd:' + rec.date : null);
}
function _ts(rec) { return (rec && (rec.ts || rec.endTs)) || 0; }

function mergeTombs(a, b, nowMs) {
  const out = {};
  const now = nowMs || Date.now();
  for (const src of [a, b]) {
    if (!_mIsObj(src)) continue;
    for (const k of Object.keys(src)) {
      const t = Number(src[k]) || 0;
      if (now - t > TOMB_KEEP_MS) continue;
      if (!out[k] || t > out[k]) out[k] = t;
    }
  }
  return out;
}
function _tombed(tomb, coll, id, recTs) {
  const t = tomb[coll + ':' + id];
  return !!t && t >= (recTs || 0);
}

// Exercício desfeito naquele dia: o registro feito até a hora de desfazer não vale mais. key: nome ou chave de loadHistory
function _undone(tomb, key, rec) { return !!rec && _tombed(tomb, 'exUndo', key + '|' + rec.date, _ts(rec)); }
// { nome: {ts,date,…,prev} } sem os desfeitos: volta o registro anterior, guardado em prev
function _withoutUndone(map, tomb) {
  if (!_mIsObj(map)) return map;
  const out = {};
  for (const k of Object.keys(map)) {
    const r = map[k];
    if (!_undone(tomb, k, r)) out[k] = r;
    else if (r.prev) out[k] = Object.assign({}, r.prev, { prev: null });
  }
  return out;
}

function mergeRecordArray(coll, a, b, spec, tomb) {
  const map = new Map();
  let loose = [];
  for (const src of [a, b]) {
    if (!Array.isArray(src)) continue;
    for (const rec of src) {
      const id = _recId(rec, spec.id);
      if (id === null) { loose.push(rec); continue; }
      if (_tombed(tomb, coll, id, _ts(rec))) continue;
      const cur = map.get(id);
      if (!cur || _ts(rec) >= _ts(cur)) map.set(id, rec);
    }
  }
  // registros sem identidade: mantém sem duplicar por conteúdo
  const seen = new Set();
  loose = loose.filter(r => { const k = JSON.stringify(r); if (seen.has(k)) return false; seen.add(k); return true; });
  let out = Array.from(map.values()).concat(loose);
  const key = r => (spec.id === 'date' ? String(r && r.date || '') : '');
  out.sort((x, y) => {
    if (spec.id === 'date') { const kx = key(x), ky = key(y); if (kx !== ky) return kx < ky ? -1 : 1; }
    return _ts(x) - _ts(y);
  });
  if (spec.cap && out.length > spec.cap) out = out.slice(-spec.cap);   // guarda os mais novos
  if (spec.order === 'desc') out.reverse();
  return out;
}

function _mergeDatedArrayMap(a, b, cap, tomb) {
  const out = {};
  const keys = new Set(Object.keys(a || {}).concat(Object.keys(b || {})));
  for (const k of keys) {
    const byDate = new Map();
    for (const src of [a && a[k], b && b[k]]) {
      if (!Array.isArray(src)) continue;
      for (const rec of src) {
        if (!rec || _undone(tomb, k, rec)) continue;
        const id = rec.date != null ? String(rec.date) : 'ts:' + _ts(rec);
        const cur = byDate.get(id);
        if (!cur || _ts(rec) >= _ts(cur)) byDate.set(id, rec);
      }
    }
    let arr = Array.from(byDate.values());
    arr.sort((x, y) => (_ts(x) - _ts(y)) || (String(x.date || '') < String(y.date || '') ? -1 : 1));
    if (cap && arr.length > cap) arr = arr.slice(-cap);
    if (arr.length) out[k] = arr;
  }
  return out;
}

function _mergeNewerTsMap(a, b) {
  const out = Object.assign({}, a || {});
  for (const k of Object.keys(b || {})) {
    if (out[k] === undefined || _ts(b[k]) > _ts(out[k])) out[k] = b[k];
  }
  return out;
}
// recorde pessoal: vale a maior carga (empate → mais antigo, que foi quando bateu)
function _mergePR(a, b) {
  const out = Object.assign({}, a || {});
  for (const k of Object.keys(b || {})) {
    const x = out[k], y = b[k];
    if (!x) { out[k] = y; continue; }
    if ((y && y.load || 0) > (x.load || 0)) out[k] = y;
  }
  return out;
}

function _mergeDateMap(name, older, newer, tomb) {
  const out = {};
  const keys = new Set(Object.keys(older || {}).concat(Object.keys(newer || {})));
  for (const k of keys) {
    const o = older ? older[k] : undefined, n = newer ? newer[k] : undefined;
    if (n === undefined) out[k] = o;
    else if (o === undefined) out[k] = n;
    else if (_mIsObj(o) && _mIsObj(n)) out[k] = Object.assign({}, o, n);   // mesmo dia: campos do lado mais novo por cima
    else out[k] = n;
  }
  return out;
}
// comida extra do dia: { data: [ {ts,...} ] } → união por ts
function _mergeExtraFoods(a, b, tomb) {
  const out = {};
  const keys = new Set(Object.keys(a || {}).concat(Object.keys(b || {})));
  for (const k of keys) {
    const m = new Map(); const loose = [];
    for (const src of [a && a[k], b && b[k]]) {
      if (!Array.isArray(src)) continue;
      for (const rec of src) {
        if (!rec) continue;
        if (rec.ts == null) { if (!loose.some(x => JSON.stringify(x) === JSON.stringify(rec))) loose.push(rec); continue; }
        if (_tombed(tomb, 'extraFoods', rec.ts, rec.ts)) continue;
        m.set(String(rec.ts), rec);
      }
    }
    const arr = Array.from(m.values()).sort((x, y) => x.ts - y.ts).concat(loose);
    if (arr.length) out[k] = arr;
  }
  return out;
}

// Marcações do mesmo dia: em cada uma vale a última mudança. Sem hora (versão antiga do app), usa a da série digitada;
// empatou, fica como antes: a soma dos dois lados.
function _mergeChecks(older, newer) {
  const at = (s, k) => Number((s.exCheckTs || {})[k]) || ((s.exChecked || {})[k] && _ts((s.seriesData || {})[k])) || 0;
  const exChecked = {}, exCheckTs = {};
  const keys = new Set([older, newer].flatMap(s => Object.keys(s.exChecked || {}).concat(Object.keys(s.exCheckTs || {}))));
  for (const k of keys) {
    const o = (older.exChecked || {})[k], n = (newer.exChecked || {})[k], ot = at(older, k), nt = at(newer, k);
    if (ot > nt ? o : nt > ot ? n : (n === undefined ? o : n)) exChecked[k] = true;
    const t = Math.max(Number((older.exCheckTs || {})[k]) || 0, Number((newer.exCheckTs || {})[k]) || 0);
    if (t) exCheckTs[k] = t;
  }
  return { exChecked, exCheckTs };
}

// cópia do estado com as cargas na unidade pedida (progression.js carrega depois deste arquivo: busca na hora do uso)
function _inUnit(state, unit) {
  const conv = _MU ? require('./progression.js').convertLoads : convertLoads;
  const copy = JSON.parse(JSON.stringify(state));
  conv(copy, unit);
  return copy;
}

// local/remote: objetos de estado JÁ migrados para o mesmo schema.
// meta: { localSavedAt, remoteSavedAt, now }
function mergeStates(local, remote, meta) {
  meta = meta || {};
  let L = _mIsObj(local) ? local : {};
  let R = _mIsObj(remote) ? remote : {};
  const lAt = meta.localSavedAt != null ? meta.localSavedAt : (L.lastSavedAt || 0);
  const rAt = meta.remoteSavedAt != null ? meta.remoteSavedAt : (R.lastSavedAt || 0);
  const remoteNewer = rAt > lAt;
  if (L.loadUnit && R.loadUnit && L.loadUnit !== R.loadUnit) {
    if (remoteNewer) L = _inUnit(L, R.loadUnit); else R = _inUnit(R, L.loadUnit);
  }
  const newer = remoteNewer ? R : L, older = remoteNewer ? L : R;
  const tomb = mergeTombs(L.tomb, R.tomb, meta.now);

  // base: configurações e tudo que não tem regra própria → lado mais novo por cima do mais velho
  const out = Object.assign({}, JSON.parse(JSON.stringify(older)), JSON.parse(JSON.stringify(newer)));

  for (const k of Object.keys(MERGE_ARRAYS)) {
    if (L[k] === undefined && R[k] === undefined) continue;
    out[k] = mergeRecordArray(k, L[k], R[k], MERGE_ARRAYS[k], tomb);
  }
  for (const k of Object.keys(MERGE_MAP_OF_DATED_ARRAYS)) {
    if (L[k] === undefined && R[k] === undefined) continue;
    out[k] = _mergeDatedArrayMap(L[k], R[k], MERGE_MAP_OF_DATED_ARRAYS[k], tomb);
  }
  for (const k of MERGE_MAP_NEWER_TS) {
    if (L[k] === undefined && R[k] === undefined) continue;
    out[k] = k === 'loadByName' ? _mergeNewerTsMap(_withoutUndone(L[k], tomb), _withoutUndone(R[k], tomb)) : _mergeNewerTsMap(L[k], R[k]);
  }
  if (L.prByName !== undefined || R.prByName !== undefined) out.prByName = _mergePR(_withoutUndone(L.prByName, tomb), _withoutUndone(R.prByName, tomb));
  if (Array.isArray(out.volumeLog)) out.volumeLog = out.volumeLog.filter(v => !_undone(tomb, v && v.ex, v));
  for (const k of MERGE_DATE_MAPS) {
    if (L[k] === undefined && R[k] === undefined) continue;
    out[k] = _mergeDateMap(k, older[k], newer[k], tomb);
  }
  if (L.extraFoods !== undefined || R.extraFoods !== undefined) out.extraFoods = _mergeExtraFoods(L.extraFoods, R.extraFoods, tomb);

  // Treino em andamento e contadores do dia
  const lDay = L.exDay || null, rDay = R.exDay || null;
  if (lDay && rDay && lDay === rDay) {
    Object.assign(out, _mergeChecks(older, newer));
    out.seriesData = _mergeNewerTsMap(L.seriesData, R.seriesData);
    out.exDay = lDay;
  } else {
    const src = (!rDay || (lDay && lDay > rDay)) ? L : R;     // fica o lado cujo treino é do dia mais recente
    out.exChecked = JSON.parse(JSON.stringify(src.exChecked || {}));
    out.exCheckTs = JSON.parse(JSON.stringify(src.exCheckTs || {}));
    out.seriesData = JSON.parse(JSON.stringify(src.seriesData || {}));
    out.exDay = src.exDay || null;
  }
  const lD = L.day || null, rD = R.day || null;
  if (lD && rD && lD !== rD) {
    const src = lD > rD ? L : R;
    out.day = src.day; out.water = src.water || 0;
  }

  // jejum em andamento: se um lado encerrou (registro no histórico com esse início), não ressuscita o timer
  if (out.fastStart && Array.isArray(out.fastHistory) && out.fastHistory.some(h => h && h.ts === out.fastStart)) out.fastStart = null;

  out.tomb = tomb;
  for (const k of MERGE_LOCAL_ONLY) { if (L[k] !== undefined) out[k] = L[k]; else delete out[k]; }
  out.lastSavedAt = Math.max(lAt, rAt);
  return out;
}

// Marca uma exclusão para que o merge não traga o registro de volta de outro aparelho.
function addTomb(state, coll, id, nowMs) {
  if (!_mIsObj(state.tomb)) state.tomb = {};
  state.tomb[coll + ':' + id] = nowMs || Date.now();
}

if (typeof module === 'object' && module.exports) {
  module.exports = { mergeStates, mergeRecordArray, mergeTombs, addTomb, MERGE_ARRAYS, MERGE_LOCAL_ONLY, WORKOUT_HISTORY_MAX };
}
