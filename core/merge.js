'use strict';
// ══════════════════════════════════
// MERGE DO SYNC — junta o estado deste aparelho com o da nuvem sem perder registro.
// Função pura: não toca em D, localStorage nem rede.
//
// Regras:
//   • históricos (peso, jejum, treino, cardio…) → união por registro; nada some porque outro aparelho gravou depois
//   • um registro por dia (peso, cintura, % gordura) → fica o de timestamp mais novo daquele dia
//   • mapas por exercício (progressão, cargas, recordes) → união por data / mais novo / maior carga
//   • mapas por data (sono, hábitos) → união; no mesmo dia vale o lado mais novo
//   • refeição marcada, total comido, estado do dia, prontidão, aquecimento, horas de sono, preferência por exercício e metas de
//     caloria e proteína → vale a última ação, inclusive desfazer
//   • 6-DAY CUT apagado → sai dos dois lados, junto com os treinos que ele instalou
//   • 6-DAY CUT encerrado → fica encerrado nos dois lados, com os registros de ambos e o plano de treino devolvido
//   • lista de compras → em cada item vale a última mudança (marcar ou desmarcar)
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
const MERGE_MAP_NEWER_TS = ['loadByName', 'effortByName'];
// { data: valor }
const MERGE_DATE_MAPS = ['sleepLog', 'woSessionStart', 'customStart', 'cardioLoggedKeys', 'habitLog'];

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

// { id: {ts,…} } sem os desfeitos; no mesmo id vale o mais novo (empatou ou sem hora: o lado que salvou por último)
function _mergeUndoable(coll, older, newer, tomb, prefix) {
  const alive = m => { const o = {}; for (const k of Object.keys(_mIsObj(m) ? m : {})) if (!_tombed(tomb, coll, (prefix || '') + k, _ts(m[k]))) o[k] = m[k]; return o; };
  return _mergeNewerTsMap(alive(newer), alive(older));
}
// refeições: { data: { refeição: {kcal,prot,ts} } }. A lápide mealPlan:<data> é a troca de dieta: solta as marcas do plano anterior
function _mergeMeals(older, newer, tomb) {
  const out = {};
  for (const d of new Set(Object.keys(older || {}).concat(Object.keys(newer || {})))) {
    const day = _mergeUndoable('mealChecked', (older || {})[d], (newer || {})[d], tomb, d + '|');
    for (const k of Object.keys(day)) if (_tombed(tomb, 'mealPlan', d, _ts(day[k]))) delete day[k];
    if (Object.keys(day).length) out[d] = day;
  }
  return out;
}
// Total comido no dia. As marcações duram menos que o histórico (KEEP_DAYS), então o total leva junto de quais refeições veio
// (meals) e a soma é refeita com o que ninguém desmarcou. Total antigo, sem meals, vale como está: nunca some por dedução.
function _mergeEaten(older, newer, marked, tomb) {
  const out = _mergeUndoable('eatenLog', older, newer, tomb);
  const days = m => (_mIsObj(m) ? m : {});
  for (const d of new Set([older, newer, marked].flatMap(m => Object.keys(days(m))))) {
    const marks = days(marked)[d] || {};
    if (!Object.values(marks).every(_mIsObj)) continue;        // marcação de versão antiga, sem valores
    // dia zerado em um aparelho: solta as refeições da dieta anterior, mas não a que o outro marcou e ninguém desmarcou
    const lists = [older, newer].map(m => days(m)[d]).filter(e => e && _mIsObj(e.meals)).map(e => !_tombed(tomb, 'eatenLog', d, _ts(e)) ? e.meals
      : Object.fromEntries(Object.entries(e.meals).filter(([, v]) => !_tombed(tomb, 'mealPlan', d, _ts(v)))));
    if (!lists.length && !Object.keys(marks).length) continue;
    const all = lists.concat(marks).reduce((a, b) => _mergeUndoable('mealChecked', a, b, tomb, d + '|'), {});
    // trocou de dieta: as refeições do plano anterior contam até alguém marcar algo no novo; aí a lápide mealOld as solta de vez
    const fresh = Object.keys(all).some(k => !_tombed(tomb, 'mealPlan', d, _ts(all[k])));
    if (fresh && tomb['mealPlan:' + d]) tomb['mealOld:' + d] = tomb['mealPlan:' + d];
    const keys = Object.keys(all).filter(k => !_tombed(tomb, 'mealOld', d, _ts(all[k]))).sort();
    if (!keys.length) { delete out[d]; continue; }
    const sum = f => keys.reduce((t, k) => t + (all[k][f] || 0), 0);
    out[d] = {
      ts: Math.max(_ts(out[d]), (tomb['eatenLog:' + d] || 0) + 1, ...keys.map(k => _ts(all[k]))),
      kcal: sum('kcal'), prot: sum('prot'), meals: Object.fromEntries(keys.map(k => [k, all[k]])),
    };
  }
  return out;
}
// Vale o lado da última mudança; empatou (ou versão antiga, sem hora), o que existir, com preferência pelo lado mais novo
function _lastChange(o, ot, n, nt) { return ot > nt ? o : nt > ot ? n : (n === undefined ? o : n); }
// prontidão: { data: nível } com a hora de cada mudança em { data: ts }
function _mergeReadiness(older, newer) {
  const readiness = {}, readinessTs = {};
  const val = (s, k, d) => (s[k] || {})[d];
  for (const d of new Set([older, newer].flatMap(s => Object.keys(s.readiness || {}).concat(Object.keys(s.readinessTs || {}))))) {
    const ot = Number(val(older, 'readinessTs', d)) || 0, nt = Number(val(newer, 'readinessTs', d)) || 0;
    const v = _lastChange(val(older, 'readiness', d), ot, val(newer, 'readiness', d), nt);
    if (v !== undefined) readiness[d] = v;
    if (ot || nt) readinessTs[d] = Math.max(ot, nt);
  }
  return { readiness, readinessTs };
}

// aquecimento: { data: { treino: {ts} } }
function _mergeWarmup(older, newer, tomb) {
  const out = {};
  for (const d of new Set([older, newer].flatMap(m => Object.keys(m || {})))) out[d] = _mergeUndoable('warmup', (older || {})[d], (newer || {})[d], tomb, d + '|');
  return out;
}
// horas de sono: no mesmo dia vale a última mudança (hTs), inclusive apagar. out: sleepLog já unido por data
function _mergeSleepHours(out, older, newer) {
  for (const d of Object.keys(out)) {
    const o = (older || {})[d], n = (newer || {})[d];
    if (!_mIsObj(o) || !_mIsObj(n)) continue;
    const ot = Number(o.hTs) || 0, nt = Number(n.hTs) || 0, h = _lastChange(o.h, ot, n.h, nt);
    if (h === undefined) delete out[d].h; else out[d].h = h;
    if (ot || nt) out[d].hTs = Math.max(ot, nt);
  }
  return out;
}
// metas digitadas; sem valor, o app calcula. A hora de cada mudança fica em goalTs
const MERGE_GOALS = ['calGoal', 'proteinGoal'];
function _mergeGoals(out, older, newer) {
  const at = (s, k) => Number((s.goalTs || {})[k]) || 0;
  for (const k of MERGE_GOALS) {
    const ot = at(older, k), nt = at(newer, k), v = _lastChange(older[k], ot, newer[k], nt);
    if (v === undefined) delete out[k]; else out[k] = v;
    if (ot || nt) out.goalTs = Object.assign({}, out.goalTs, { [k]: Math.max(ot, nt) });
  }
}
// Este lado ainda tem o cut que o outro apagou: sai o cut e saem os treinos que ele instalou (vale o plano que o outro devolveu)
function _withoutResetCut(s, tomb) {
  if (!_mIsObj(s.cut) || !_tombed(tomb, 'cut', 'all', s.cut.startedAt)) return s;
  const out = Object.assign({}, s);
  delete out.cut;
  if (_hasCutPlan(s)) delete out.customPlan;
  return out;
}

const _hasCutPlan = s => ((s.customPlan || {}).sessions || []).some(x => x && x.preset === 'cut');
// quanto vale cada refeição do cut: { 0: [kcal, prot, carb, gordura] }, pelo plano dele (ui/cut.js carrega depois: busca na hora do uso)
function cutMealVals(c) {
  if (typeof cutBuildMeals !== 'function' || !_mIsObj(c.plan)) return {};
  return Object.fromEntries(cutBuildMeals(c.plan, c).map((m, i) => [i, [m.kcal, m.p, m.c, m.f]]));
}
// Registros de um mesmo cut feitos em dois aparelhos: em cada um (passos, refeição, sintoma, medição final…) vale o mais recente.
// A hora de cada um fica em cut.at: 'dia|campo', 'dia|meals|0', 'baseline|waist', 'finalWaist'. Sem hora (versão antiga), vale o que
// existir, com preferência pelo lado que salvou por último.
function _mergeCutRecords(o, n) {
  const at = mergeTombs(o.at, n.at, 1);                     // só junta pela maior hora, sem expirar
  const t = (c, id) => Number((c.at || {})[id]) || 0;
  const join = (a, b, pre, skip) => {
    const out = {};
    for (const k of new Set(Object.keys(a || {}).concat(Object.keys(b || {})))) {
      if (skip && skip.indexOf(k) >= 0) continue;
      const v = _lastChange((a || {})[k], t(o, pre + k), (b || {})[k], t(n, pre + k));
      if (v !== undefined) out[k] = v;
    }
    return out;
  };
  const log = {};
  for (const d of new Set(Object.keys(o.log || {}).concat(Object.keys(n.log || {})))) {
    const a = (o.log || {})[d] || {}, b = (n.log || {})[d] || {}, day = log[d] = join(a, b, d + '|', ['meals', 'sym']);
    for (const f of ['meals', 'sym']) if (a[f] || b[f]) day[f] = join(a[f], b[f], d + '|' + f + '|');
    // o total vem de um lado só: acerta com as refeições que mudaram no outro (a não ser que a pessoa tenha digitado o total)
    ['kcal', 'prot', 'carb', 'fat'].forEach((f, i) => {
      const id = d + '|' + f, fromO = a[f] !== undefined && (b[f] === undefined || t(o, id) > t(n, id));
      const c = fromO ? o : n, had = (fromO ? a : b).meals || {};
      if (day[f] === undefined || !day.meals || t(c, id) !== t(c, d + '|mealVals')) return;
      const vals = day.mealVals || cutMealVals(c);           // dia marcado em versão antiga não tem os valores guardados
      for (const m of Object.keys(vals)) day[f] += (((day.meals || {})[m] ? 1 : 0) - (had[m] ? 1 : 0)) * vals[m][i];
      day[f] = Math.round(day[f]);
    });
  }
  const top = c => ({ finalWeightLbs: c.finalWeightLbs, finalWeightAt: c.finalWeightAt, finalWaist: c.finalWaist });
  return Object.assign({ log, at, baseline: join(o.baseline, n.baseline, 'baseline|') }, join(top(o), top(n), ''));
}
// Um cut encerrado não reabre: se um lado encerrou, vale para os dois, com os registros de ambos e o plano de treino de quem encerrou
function _mergeCutStop(out, older, newer) {
  const o = older.cut, n = newer.cut;
  if (!_mIsObj(o) || !_mIsObj(n) || !o.startedAt || o.startedAt !== n.startedAt || !(o.stopped || n.stopped)) return;
  const by = n.stopped ? newer : older;
  out.cut = JSON.parse(JSON.stringify(Object.assign({}, by.cut, _mergeCutRecords(o, n))));
  if (_hasCutPlan(out) && by.customPlan) out.customPlan = JSON.parse(JSON.stringify(by.customPlan));
}
// lista de compras: { item: marcado } com a hora de cada mudança em shopTs
function _mergeShop(older, newer) {
  const shopChecked = {}, shopTs = {};
  for (const k of new Set([older, newer].flatMap(s => Object.keys(s.shopChecked || {})))) {
    const ot = Number((older.shopTs || {})[k]) || 0, nt = Number((newer.shopTs || {})[k]) || 0;
    shopChecked[k] = _lastChange((older.shopChecked || {})[k], ot, (newer.shopChecked || {})[k], nt);
    if (ot || nt) shopTs[k] = Math.max(ot, nt);
  }
  return { shopChecked, shopTs };
}

// Marcações do mesmo dia: em cada uma vale a última mudança. Sem hora (versão antiga do app), usa a da série digitada;
// empatou, fica como antes: a soma dos dois lados.
function _mergeChecks(older, newer) {
  const at = (s, k) => Number((s.exCheckTs || {})[k]) || ((s.exChecked || {})[k] && _ts((s.seriesData || {})[k])) || 0;
  const exChecked = {}, exCheckTs = {};
  const keys = new Set([older, newer].flatMap(s => Object.keys(s.exChecked || {}).concat(Object.keys(s.exCheckTs || {}))));
  for (const k of keys) {
    const o = (older.exChecked || {})[k], n = (newer.exChecked || {})[k], ot = at(older, k), nt = at(newer, k);
    if (_lastChange(o, ot, n, nt)) exChecked[k] = true;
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
  const tomb = mergeTombs(L.tomb, R.tomb, meta.now);
  L = _withoutResetCut(L, tomb); R = _withoutResetCut(R, tomb);
  const newer = remoteNewer ? R : L, older = remoteNewer ? L : R;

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
  const has = k => L[k] !== undefined || R[k] !== undefined;
  if (has('mealChecked')) out.mealChecked = _mergeMeals(older.mealChecked, newer.mealChecked, tomb);
  if (has('eatenLog') || has('mealChecked')) out.eatenLog = _mergeEaten(older.eatenLog, newer.eatenLog, out.mealChecked, tomb);
  if (has('sleepLog')) _mergeSleepHours(out.sleepLog, older.sleepLog, newer.sleepLog);
  if (has('warmup')) out.warmup = _mergeWarmup(older.warmup, newer.warmup, tomb);
  if (has('exPref')) out.exPref = _mergeUndoable('exPref', older.exPref, newer.exPref, tomb);
  _mergeGoals(out, older, newer);
  _mergeCutStop(out, older, newer);
  if (has('shopChecked')) Object.assign(out, _mergeShop(older, newer));
  if (has('dayState')) out.dayState = _mergeUndoable('dayState', older.dayState, newer.dayState, tomb);
  if (has('readiness') || has('readinessTs')) Object.assign(out, _mergeReadiness(older, newer));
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
