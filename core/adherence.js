'use strict';
// ══════════════════════════════════════════════════════════════
// ADERÊNCIA SEM CULPA
// Estado do dia (dor, doença, sono ruim, viagem), dias ativos nos últimos 7 dias e sono.
// Nada aqui zera, pune ou cobra. Funções puras: recebem dados, não leem D.
//   D.dayState[ISO] = { state: 'pain'|'sick'|'sleep'|'travel', mode: 'min'|'rest'|'normal', ts }
// ══════════════════════════════════════════════════════════════
const DAY_STATES = {
  pain:   { label: 'Dor',        icon: '🩹', hint: 'Sem exercício que doa. A carga não sobe nos próximos dias.' },
  sick:   { label: 'Doente',     icon: '🤒', hint: 'Com febre ou sintomas no peito, o melhor treino é descansar.' },
  sleep:  { label: 'Dormi mal',  icon: '😴', hint: 'Uma série a menos e sem subir carga hoje.' },
  travel: { label: 'Em viagem',  icon: '✈️', hint: 'Vale o que der para fazer onde você está.' },
  // dia ajustado sem motivo declarado (saiu pelo "hoje não dá"); não aparece como botão
  adjust: { label: 'Dia ajustado', icon: '🌿', hint: 'Você ajustou o treino de hoje. A progressão segue de onde parou.', hidden: true },
};
const DAY_MODES = { min: 'Versão mínima (10 a 20 min)', rest: 'Descanso total hoje', normal: 'Treino normal' };
// Sinais para parar na hora e procurar atendimento. Aparecem em todo lugar que fala de dor.
const STOP_SIGNS = ['dor aguda ou em pontada', 'dor ou aperto no peito', 'tontura ou sensação de desmaio', 'formigamento ou perda de força', 'falta de ar fora do normal'];
const STOP_SIGNS_TEXT = 'Pare na hora e procure atendimento se sentir ' + STOP_SIGNS.slice(0, -1).join(', ') + ' ou ' + STOP_SIGNS[STOP_SIGNS.length - 1] + '.';

function _adISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function _adAdd(iso, n) { const p = iso.split('-').map(Number); const d = new Date(p[0], p[1] - 1, p[2], 12); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

function dayStateOn(st, iso) { const m = st && st.dayState; const v = m && m[iso]; return (v && DAY_STATES[v.state]) ? v : null; }
function dayModeOn(st, iso) { const v = dayStateOn(st, iso); return (v && DAY_MODES[v.mode]) ? v.mode : 'normal'; }
// Sugestão de modo para cada estado (a pessoa sempre pode escolher outro).
function suggestedMode(state) { return state === 'sick' ? 'rest' : 'min'; }

// Dias com alguma atividade nos últimos 7 dias (hoje incluso). Treino, stamina ou versão mínima contam igual.
function activeDays(st, todayISO, days) {
  const n = days || 7, set = {};
  const from = _adAdd(todayISO, -(n - 1));
  const inRange = d => _adISO(d) && d >= from && d <= todayISO;
  ((st && st.workoutHistory) || []).forEach(h => { if (h && inRange(h.date) && (h.done > 0 || h.complete)) set[h.date] = 1; });
  ((st && st.cardioLog) || []).forEach(c => { if (c && inRange(c.date) && c.mins > 0) set[c.date] = 1; });
  const list = [];
  for (let i = n - 1; i >= 0; i--) { const d = _adAdd(todayISO, -i); list.push({ date: d, active: !!set[d] }); }
  return { count: list.filter(x => x.active).length, of: n, days: list };
}

// Sono: meta única (padrão 7 h, nunca abaixo). Conta as noites seguidas abaixo da meta, até ontem ou hoje.
const SLEEP_GOAL_FLOOR = 7, SLEEP_GOAL_CEIL = 10;
function sleepGoalOf(st) { const v = Number(st && st.sleepGoal); return (v >= SLEEP_GOAL_FLOOR && v <= SLEEP_GOAL_CEIL) ? v : SLEEP_GOAL_FLOOR; }
function clampSleepGoal(v) { const n = Math.round(Number(v) * 2) / 2; if (!(n > 0)) return SLEEP_GOAL_FLOOR; return Math.max(SLEEP_GOAL_FLOOR, Math.min(SLEEP_GOAL_CEIL, n)); }
function lowSleepNights(st, todayISO) {
  const log = (st && st.sleepLog) || {}, goal = sleepGoalOf(st);
  let d = (log[todayISO] && log[todayISO].h) ? todayISO : _adAdd(todayISO, -1), n = 0;
  for (let i = 0; i < 14; i++) { const e = log[d]; if (!e || !(e.h > 0) || e.h >= goal) break; n++; d = _adAdd(d, -1); }
  return n;
}
// Resumo de sono e de dor/doença num período (para os relatórios).
function wellnessSummary(st, todayISO, days) {
  const n = days || 7, from = _adAdd(todayISO, -(n - 1)), goal = sleepGoalOf(st);
  const log = (st && st.sleepLog) || {}, ds = (st && st.dayState) || {};
  let nights = 0, sum = 0, below = 0; const flags = { pain: 0, sick: 0, sleep: 0, travel: 0 }; let minDays = 0, restDays = 0;
  for (let i = 0; i < n; i++) {
    const d = _adAdd(from, i);
    const e = log[d]; if (e && e.h > 0) { nights++; sum += e.h; if (e.h < goal) below++; }
    const s = ds[d]; if (s && flags[s.state] != null) { flags[s.state]++; if (s.mode === 'min') minDays++; if (s.mode === 'rest') restDays++; }
  }
  return { days: n, sleepGoal: goal, nightsLogged: nights, sleepAvg: nights ? Math.round(sum / nights * 10) / 10 : null, nightsBelow: below, painDays: flags.pain, sickDays: flags.sick, badSleepDays: flags.sleep, travelDays: flags.travel, minimalDays: minDays, restDays };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DAY_STATES, DAY_MODES, STOP_SIGNS, STOP_SIGNS_TEXT, dayStateOn, dayModeOn, suggestedMode, activeDays, sleepGoalOf, clampSleepGoal, lowSleepNights, wellnessSummary, SLEEP_GOAL_FLOOR, SLEEP_GOAL_CEIL };
}
