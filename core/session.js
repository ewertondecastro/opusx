'use strict';
// ══════════════════════════════════════════════════════════════
// SESSÃO DE TREINO: UM SCHEMA SÓ, VERSIONADO
// O plano padrão (WORKOUT_PLAN), o plano próprio (D.customPlan.sessions) e o treino
// montado na hora (D.quickWorkout) usam o mesmo formato:
//   { v, id, name, focus, type: 'lift'|'cardio'|'rest', preset?, exercises: [exercício] }
//   exercício = { name, sets (1 a 8), reps (texto), rest (texto), load (texto livre), notes, yt? }
// Funções puras: recebem dados, não leem D. Testáveis no Node.
// ══════════════════════════════════════════════════════════════
const SESSION_SCHEMA = 1;
const SESSION_TYPES = ['lift', 'cardio', 'rest'];

function _sesStr(v, max) { return (v == null ? '' : String(v)).slice(0, max || 400); }
function isMinutesReps(reps) { return /\bmin\b/i.test(String(reps || '')); }

function normExercise(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  const name = _sesStr(e.name, 120).trim();
  if (!name) return null;
  const n = parseInt(e.sets, 10);
  const out = Object.assign({}, e, {
    name,
    sets: Math.max(1, Math.min(8, isNaN(n) ? 3 : n)),
    reps: _sesStr(e.reps, 40).trim() || '10-12',
    rest: _sesStr(e.rest, 20).trim() || '60s',
    load: _sesStr(e.load, 60).trim(),
    notes: _sesStr(e.notes, 600).trim(),
  });
  if (out.yt != null) out.yt = _sesStr(out.yt, 200);
  return out;
}

// Qualquer formato antigo → sessão v1. Não lança; devolve null se não houver o que aproveitar.
function normSession(raw, extra) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const exercises = (Array.isArray(raw.exercises) ? raw.exercises : []).map(normExercise).filter(Boolean);
  let type = SESSION_TYPES.indexOf(raw.type) >= 0 ? raw.type : null;
  if (!type) type = (exercises.length && exercises.every(x => isMinutesReps(x.reps))) ? 'cardio' : 'lift';
  const name = _sesStr(raw.name != null ? raw.name : raw.title, 80).trim() || (type === 'rest' ? 'Descanso' : 'Treino');
  const out = Object.assign({}, raw, {
    v: SESSION_SCHEMA,
    id: raw.id != null ? raw.id : null,
    name,
    focus: _sesStr(raw.focus, 160).trim(),
    type,
    exercises: type === 'rest' ? [] : exercises,
  }, extra || {});
  return out;
}

// Chave de marcação do exercício i da sessão (a mesma usada em D.exChecked e D.seriesData).
function sessionExKey(sess, i) {
  if (!sess) return '';
  return (sess.src === 'plan' ? String(sess.day) : 'cu_' + sess.id) + '_ex_' + i;
}
// Prefixo das substituições e do aquecimento ('wo' no plano padrão, 'cu' no resto).
function sessionKind(sess) { return (sess && sess.src === 'plan') ? 'wo' : 'cu'; }

// Normaliza as sessões guardadas no estado (migração e carga de backup).
function normalizeStateSessions(d) {
  let n = 0;
  if (d && d.customPlan && Array.isArray(d.customPlan.sessions)) {
    d.customPlan.sessions = d.customPlan.sessions.map(s => {
      const o = normSession(s);
      if (o && (!s || s.v !== SESSION_SCHEMA)) n++;
      return o;
    }).filter(Boolean);
  }
  if (d && d.quickWorkout) {
    const q = normSession(d.quickWorkout);
    if (q && d.quickWorkout.v !== SESSION_SCHEMA) n++;
    d.quickWorkout = (q && q.exercises.length) ? q : null;
  }
  return n;
}

// Versão mínima do dia (10 a 20 min): os primeiros exercícios, 2 séries cada, mesmas chaves.
const MINIMAL_EXERCISES = 3, MINIMAL_SETS = 2;
function minimalSession(sess) {
  if (!sess || sess.type === 'rest') return sess;
  const ex = (sess.exercises || []).slice(0, MINIMAL_EXERCISES).map(e => isMinutesReps(e.reps) ? Object.assign({}, e) : Object.assign({}, e, { sets: Math.min(e.sets || MINIMAL_SETS, MINIMAL_SETS) }));
  return Object.assign({}, sess, { exercises: ex, minimal: true, fullCount: (sess.exercises || []).length });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SESSION_SCHEMA, SESSION_TYPES, normExercise, normSession, sessionExKey, sessionKind, normalizeStateSessions, minimalSession, isMinutesReps, MINIMAL_EXERCISES, MINIMAL_SETS };
}
