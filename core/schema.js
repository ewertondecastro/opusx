'use strict';
// ══════════════════════════════════
// SCHEMA DO ESTADO — padrões, migrações versionadas e virada de dia.
// Tudo aqui é função pura sobre um objeto de estado: roda igual no app e nos testes.
// ══════════════════════════════════
var _U = (typeof module === 'object' && module.exports) ? require('./util.js') : null;
var _anyDateToISO = _U ? _U.anyDateToISO : anyDateToISO;
var _isoDate = _U ? _U.isoDate : isoDate;
var _addDaysISO = _U ? _U.addDaysISO : addDaysISO;
var _isPlainObject = _U ? _U.isPlainObject : isPlainObject;
var _isISODate = _U ? _U.isISODate : isISODate;

// v1 = formato original (datas em toDateString, marcações sem data)
// v2 = datas ISO, marcações de treino/refeição presas ao dia, campo log removido, meta de data genérica
const SCHEMA_VERSION = 4;
// No Node (testes) as sessões vêm por require; no navegador core/session.js já está carregado.
const _SES_MOD = (typeof module === 'object' && module.exports && typeof require === 'function') ? require('./session.js') : null;
function _normSessions(d) {
  const f = (typeof normalizeStateSessions === 'function') ? normalizeStateSessions : (_SES_MOD && _SES_MOD.normalizeStateSessions);
  try { return f ? f(d) : 0; } catch (e) { return 0; }
}
const DEFAULT_GOAL_DATE = '2027-07-31';

function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    apiKey: '',
    name: '',
    weightLbs: 0, targetLbs: 0,
    heightIn: 0, age: 0,
    gender: '', bodyFat: 0, leanMass: 0,
    goalKcal: 2200, goalProt: 180, goalCarb: 220, goalFat: 65,
    fastH: 16, fastStart: null,
    water: 0,
    day: null,               // dia (ISO) a que pertencem os contadores diários (água etc.)
    exDay: null,             // dia (ISO) a que pertencem as marcações de treino em andamento
    weightLog: [], fastHistory: [],
    workoutHistory: [], nutritionHistory: [],
    exFeedback: {}, sessionFeedback: {},
    shopChecked: {}, mealChecked: {}, exChecked: {}, seriesData: {}, extraFoods: {},
    exCheckTs: {},           // hora da última mudança de cada marcação (o sync usa para não trazer de volta o que foi desmarcado)
    readinessTs: {},         // idem para a prontidão de cada dia
    shopTs: {},              // idem para os itens da lista de compras
    goalTs: {},              // idem para as metas de caloria e proteína digitadas
    customPlan: { active: false, sessions: [] },
    woExLoad: {},
    woExpand: {},
    dietStartDate: null,
    appMode: 'full', dietType: 'balanced', useNutrition: true,
    useFasting: false,       // jejum nasce em modo estudo; a prática só liga por decisão (ver core/limits.js fastGate)
    fastTab: true,           // aba Jejum (biblioteca de estudo) visível
    weightUnit: 'lbs',
    loadUnit: 'lb',          // unidade das cargas de treino: 'lb' ou 'kg' (Perfil troca e converte os registros)
    sleepGoal: 7,            // meta de sono em horas (nunca abaixo de 7)
    habits: ['water', 'sleep'],   // no máximo 2 hábitos em destaque na Home
    nutDay: 0,
    coachChats: { trainer: [], nutritionist: [] },
    cardioLog: [],           // stamina: { date, type, mins, ts, kind: 'z2'|'cond' }
    trainingFocus: '',
  };
}

// Preenche o que faltar num estado carregado, sem sobrescrever nada que exista.
function fillDefaults(d) {
  const def = defaultState();
  for (const k of Object.keys(def)) {
    if (d[k] === undefined || d[k] === null) {
      if (k === 'fastStart' || k === 'dietStartDate' || k === 'day' || k === 'exDay') { if (d[k] === undefined) d[k] = null; }
      else d[k] = def[k];
    }
  }
  if (!_isPlainObject(d.coachChats)) d.coachChats = { trainer: [], nutritionist: [] };
  if (!_isPlainObject(d.customPlan)) d.customPlan = { active: false, sessions: [] };
  if (!Array.isArray(d.customPlan.sessions)) d.customPlan.sessions = [];
  for (const k of ['weightLog', 'fastHistory', 'workoutHistory', 'nutritionHistory', 'cardioLog']) {
    if (!Array.isArray(d[k])) d[k] = [];
  }
  for (const k of ['exFeedback', 'sessionFeedback', 'shopChecked', 'mealChecked', 'exChecked', 'exCheckTs', 'readinessTs', 'goalTs', 'shopTs', 'seriesData', 'extraFoods', 'woExLoad', 'woExpand']) {
    if (!_isPlainObject(d[k])) d[k] = {};
  }
  if (d.loadUnit !== 'kg' && d.loadUnit !== 'lb') d.loadUnit = 'lb';
  if (!(Number(d.sleepGoal) >= 7 && Number(d.sleepGoal) <= 10)) d.sleepGoal = 7;
  if (!Array.isArray(d.habits)) d.habits = ['water', 'sleep'];
  d.habits = d.habits.filter(h => typeof h === 'string').slice(0, 2);
  _normSessions(d);
  return d;
}

// ── Migração v1 → v2 ─────────────────────────────────────────────
const _LEGACY_DATE_ANY = /(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{2} \d{4}/g;
function _convKey(k) {
  // chaves podem ser a data pura ("Mon May 26 2026") ou compostas ("123_Mon May 26 2026")
  return String(k).replace(_LEGACY_DATE_ANY, m => _anyDateToISO(m) || m);
}
// Percorre o estado inteiro trocando datas no formato antigo por ISO, em valores e em chaves.
function convertLegacyDates(node, stats) {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const v = node[i];
      if (typeof v === 'string') { const iso = _anyDateToISO(v); if (iso && iso !== v) { node[i] = iso; stats.values++; } }
      else if (v && typeof v === 'object') convertLegacyDates(v, stats);
    }
    return node;
  }
  if (!_isPlainObject(node)) return node;
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (typeof v === 'string') {
      // só converte quando a string INTEIRA é uma data antiga (texto livre do usuário não é tocado)
      const iso = _anyDateToISO(v);
      if (iso && iso !== v) { node[k] = iso; stats.values++; }
    } else if (v && typeof v === 'object') convertLegacyDates(v, stats);
    const nk = _convKey(k);
    if (nk !== k) {
      if (node[nk] === undefined) node[nk] = node[k];
      else if (Array.isArray(node[nk]) && Array.isArray(node[k])) node[nk] = node[k].concat(node[nk]);
      delete node[k];
      stats.keys++;
    }
  }
  return node;
}

function _migrate_1_to_2(d, ctx) {
  const notes = [];
  const stats = { values: 0, keys: 0 };
  // chats e textos livres ficam fora da varredura de datas
  const skip = {};
  for (const k of ['coachChats', 'reports', 'trainingFocus', 'exFeedback', 'sessionFeedback', 'profilePhoto']) {
    if (d[k] !== undefined) { skip[k] = d[k]; delete d[k]; }
  }
  convertLegacyDates(d, stats);
  Object.assign(d, skip);
  if (stats.values || stats.keys) notes.push('datas convertidas para ISO: ' + stats.values + ' valores, ' + stats.keys + ' chaves');

  // A que dia pertencem as marcações soltas? Ao último dia em que o app salvou.
  const lastDay = d.lastSavedAt ? _isoDate(new Date(d.lastSavedAt)) : (ctx && ctx.today) || null;

  // Refeições: de {chave:true} sem data para {ISO:{chave:true}}
  const mc = d.mealChecked;
  if (_isPlainObject(mc)) {
    const flat = Object.keys(mc).filter(k => !_isISODate(k));
    if (flat.length) {
      const bucket = {};
      for (const k of flat) { if (mc[k]) bucket[k] = true; delete mc[k]; }
      if (lastDay && Object.keys(bucket).length) mc[lastDay] = Object.assign({}, mc[lastDay] || {}, bucket);
      notes.push('refeições marcadas passaram a valer só para ' + (lastDay || 'o dia em que foram marcadas'));
    }
  }
  // Treino: marcações e séries digitadas passam a ter dono (o dia)
  if (d.exDay === undefined || d.exDay === null) d.exDay = lastDay;
  if (d.day === undefined || d.day === null) d.day = lastDay;

  // Código morto
  if (d.log !== undefined) { delete d.log; notes.push('campo log removido (não era usado)'); }

  // Meta com data: "julyGoal" vira meta genérica, sem título nem números fixos
  if (d.julyGoal !== undefined) {
    const jg = _isPlainObject(d.julyGoal) ? d.julyGoal : {};
    if (!_isPlainObject(d.goal)) {
      const today = (ctx && ctx.today) || lastDay;
      const by = _isISODate(jg.byDate) && (!today || jg.byDate >= today) ? jg.byDate : DEFAULT_GOAL_DATE;
      d.goal = { startLbs: Number(jg.start) || null, targetLbs: Number(jg.target) || null, byDate: by };
    }
    delete d.julyGoal;
    notes.push('meta de julho virou meta com data configurável');
  }
  d.schemaVersion = 2;
  return notes;
}

// v3 (Fase 2): jejum em modo estudo, protocolos extremos fora, restos de biohacking e de sequências punitivas fora.
function _migrate_2_to_3(d, ctx) {
  const notes = [];
  // A aba continua onde estava; a prática desliga até a pessoa ativar de novo, por decisão.
  if (d.fastTab === undefined) d.fastTab = d.useFasting !== false;
  if (d.useFasting !== false && !d.fastManualAt) { d.useFasting = false; notes.push('jejum passou para o modo estudo (o histórico continua)'); }
  if (Number(d.fastH) > 16) { d.fastH = 16; notes.push('protocolo de jejum acima de 16 h voltou para 16 h'); }
  if (d.biohack !== undefined) { delete d.biohack; notes.push('checklist diário de biohacking removido'); }
  d.schemaVersion = 3;
  return notes;
}

// v4 (Fases 2 a 5): sessão de treino em schema único, unidade de carga, dias ativos no lugar de sequência,
// stamina no lugar da meta diária de cardio, teto de jejum em 16 h.
function _migrate_3_to_4(d, ctx) {
  const notes = [];
  if (d.loadUnit !== 'kg' && d.loadUnit !== 'lb') d.loadUnit = 'lb';     // os registros antigos estão em lb
  const n = _normSessions(d);
  if (n) notes.push(n + ' sessão(ões) de treino convertida(s) para o formato único');
  if (d.streak !== undefined) { delete d.streak; notes.push('sequência de dias saiu; a Home mostra dias ativos nos últimos 7'); }
  if (d.cardioGoal !== undefined) delete d.cardioGoal;
  if (Array.isArray(d.cardioLog)) d.cardioLog.forEach(c => { if (c && typeof c === 'object' && !c.kind) c.kind = 'z2'; });
  if (Number(d.fastH) > 16) { d.fastH = 16; notes.push('protocolo de jejum acima de 16 h voltou para 16 h'); }
  if (!(Number(d.sleepGoal) >= 7 && Number(d.sleepGoal) <= 10)) d.sleepGoal = 7;
  if (_isPlainObject(d.reminders)) { for (const k of Object.keys(d.reminders)) { const r = d.reminders[k]; if (r && typeof r === 'object' && r.on === undefined) r.on = false; } }
  d.schemaVersion = 4;
  return notes;
}
const MIGRATIONS = { 1: _migrate_1_to_2, 2: _migrate_2_to_3, 3: _migrate_3_to_4 };

// Leva um estado de qualquer versão até SCHEMA_VERSION. Não lança: devolve o relatório.
//   { state, from, to, notes, newer }
function migrateState(d, ctx) {
  if (!_isPlainObject(d)) d = {};
  let v = Number(d.schemaVersion) || 1;
  const from = v;
  const notes = [];
  if (v > SCHEMA_VERSION) {
    // Dado gravado por uma versão mais nova do app: não mexe, só avisa.
    return { state: fillDefaults(d), from, to: v, notes: ['estado veio de uma versão mais nova do app (' + v + ')'], newer: true };
  }
  while (v < SCHEMA_VERSION) {
    const fn = MIGRATIONS[v];
    if (!fn) break;
    const n = fn(d, ctx || {});
    if (n && n.length) notes.push.apply(notes, n);
    v = Number(d.schemaVersion) || (v + 1);
  }
  d.schemaVersion = SCHEMA_VERSION;
  return { state: fillDefaults(d), from, to: SCHEMA_VERSION, notes, newer: false };
}

// ── Virada de dia ────────────────────────────────────────────────
const KEEP_DAYS = { mealChecked: 14, readiness: 90, readinessTs: 90, sleepLog: 180, extraFoods: 120, eatenLog: 120, woSessionStart: 14, dayState: 180, warmup: 7, habitLog: 60 };
const EX_GRACE_MS = 3 * 3600 * 1000;   // treino que atravessa a meia-noite não perde as marcações

function _pruneDateKeys(map, today, keep) {
  if (!_isPlainObject(map)) return 0;
  const limit = _addDaysISO(today, -keep);
  let n = 0;
  for (const k of Object.keys(map)) {
    const m = /(\d{4}-\d{2}-\d{2})/.exec(k);
    if (m && m[1] < limit) { delete map[k]; n++; }
  }
  return n;
}
function _lastSeriesTs(d) {
  let t = 0;
  const sd = d.seriesData || {};
  for (const k of Object.keys(sd)) { const ts = sd[k] && sd[k].ts; if (ts && ts > t) t = ts; }
  return t;
}
// Ajusta o estado para o dia `today` (ISO). Devolve o que mudou.
//   - água e contadores diários zeram quando o dia muda
//   - marcações de treino e séries digitadas zeram quando deixam de ser de hoje
//   - mapas por data perdem o que é velho demais (nada cresce sem limite)
function rollDay(d, today, nowMs) {
  const out = { dayChanged: false, exCleared: false, pruned: 0 };
  if (!_isISODate(today)) return out;
  const now = nowMs || Date.now();
  if (d.day !== today) {
    out.dayChanged = true;
    const prevDay = d.day;
    d.water = 0;
    d.day = today;
    for (const k of Object.keys(KEEP_DAYS)) out.pruned += _pruneDateKeys(d[k], today, KEEP_DAYS[k]);
    out.pruned += _pruneDateKeys(d.customStart, today, 14);
    if (_isPlainObject(d.cardioLoggedKeys)) out.pruned += _pruneDateKeys(d.cardioLoggedKeys, today, 14);
  }
  if (d.exDay !== today) {
    const active = (now - _lastSeriesTs(d)) < EX_GRACE_MS;
    if (!active) {
      const had = Object.keys(d.exChecked || {}).length + Object.keys(d.seriesData || {}).length;
      d.exChecked = {};
      d.exCheckTs = {};
      d.seriesData = {};
      d.woExpand = {};
      d.exDay = today;
      out.exCleared = had > 0;
    }
  }
  return out;
}

if (typeof module === 'object' && module.exports) {
  module.exports = { SCHEMA_VERSION, DEFAULT_GOAL_DATE, defaultState, fillDefaults, migrateState, convertLegacyDates, rollDay, KEEP_DAYS, EX_GRACE_MS };
}
