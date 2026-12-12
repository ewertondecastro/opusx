'use strict';
// ══════════════════════════════════════════════════════════════
// STAMINA & ENERGIA
// Base aeróbica em Zona 2 (20 a 40 min, ritmo de conversa) e condicionamento controlado
// de baixo impacto. Entra nos dias sem força pesada e sempre deixa pelo menos 1 dia de
// descanso total. Funções puras: recebem dados, não leem D. Testáveis no Node.
// Registro: D.cardioLog = [{ date: ISO, type, mins, ts, kind: 'z2' | 'cond' }]
// ══════════════════════════════════════════════════════════════
const STAMINA_MIN = 20, STAMINA_MAX = 40, STAMINA_STEP = 5;
const STAMINA_MINIMAL = 10;                 // versão mínima do dia
const STAMINA_MAX_Z2_DAYS = 3;
const STAMINA_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function _stISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function _stParse(iso) { const p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); }
function _stIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _stAdd(iso, n) { const d = _stParse(iso); d.setDate(d.getDate() + n); return _stIso(d); }
function staminaWeekStart(iso) { const d = _stParse(iso); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return _stIso(d); }
function staminaDayKey(iso) { return STAMINA_DAYS[(_stParse(iso).getDay() + 6) % 7]; }

// Frequência cardíaca estimada pela idade (Tanaka: 208 − 0,7 × idade). É só referência:
// o teste da fala (conseguir conversar em frases inteiras) vale mais que o número.
function hrMaxEstimate(age) { const a = Number(age); return (a >= 14 && a <= 95) ? Math.round(208 - 0.7 * a) : null; }
function zone2Range(age) { const m = hrMaxEstimate(age); return m ? { lo: Math.round(m * 0.60), hi: Math.round(m * 0.70), max: m } : null; }

// Minutos por semana (segunda a domingo). Devolve as últimas n semanas, da mais antiga para a atual.
function staminaWeeks(log, todayISO, n) {
  const cur = staminaWeekStart(todayISO);
  const weeks = [];
  for (let i = (n || 8) - 1; i >= 0; i--) weeks.push({ start: _stAdd(cur, -7 * i), z2: 0, cond: 0, total: 0, sessions: 0 });
  const idx = {}; weeks.forEach((w, i) => { idx[w.start] = i; });
  (Array.isArray(log) ? log : []).forEach(c => {
    if (!c || !_stISO(c.date) || !(c.mins > 0)) return;
    const i = idx[staminaWeekStart(c.date)];
    if (i == null) return;
    const w = weeks[i];
    if (c.kind === 'cond') w.cond += c.mins; else w.z2 += c.mins;
    w.total += c.mins; w.sessions++;
  });
  return weeks;
}
function staminaWeekMins(log, todayISO) { const w = staminaWeeks(log, todayISO, 1)[0]; return w; }

// Duração da sessão de Zona 2: começa em 20 min e sobe 5 min depois de cada semana em que
// a pessoa fez pelo menos 2 sessões do tamanho atual. Duas semanas paradas descem 5 min. Teto de 40.
function staminaSessionMins(log, todayISO) {
  const list = (Array.isArray(log) ? log : []).filter(c => c && _stISO(c.date) && c.mins > 0);
  if (!list.length) return STAMINA_MIN;
  const first = list.reduce((a, c) => c.date < a ? c.date : a, list[0].date);
  const cur = staminaWeekStart(todayISO);
  const by = {};
  list.forEach(c => { const k = staminaWeekStart(c.date); by[k] = (by[k] || 0) + c.mins; });
  let L = STAMINA_MIN, idle = 0, guard = 0;
  for (let w = staminaWeekStart(first); w < cur && guard < 520; w = _stAdd(w, 7), guard++) {
    const m = by[w] || 0;
    if (m >= 2 * L) { L = Math.min(STAMINA_MAX, L + STAMINA_STEP); idle = 0; }
    else if (m === 0) { idle++; if (idle >= 2) { L = Math.max(STAMINA_MIN, L - STAMINA_STEP); idle = 0; } }
    else idle = 0;
  }
  return L;
}

// Encaixa a stamina na semana. Entrada: quais dias têm força ({Mon:true,...}).
// Saída: {Mon:'lift'|'z2'|'cond'|'rest', ...}. Regras:
//   · força nunca é trocada; stamina só entra em dia sem força
//   · sempre sobra pelo menos 1 dia de descanso total (de preferência domingo)
//   · no máximo 3 dias de Zona 2; o condicionamento (1 por semana) só existe se permitido
//     e nunca cai na véspera de um dia de força
function staminaWeekPlan(strength, opts) {
  opts = opts || {};
  const plan = {};
  STAMINA_DAYS.forEach(d => { plan[d] = (strength && strength[d]) ? 'lift' : 'rest'; });
  const free = STAMINA_DAYS.filter(d => plan[d] === 'rest');
  if (free.length <= 1) return plan;                       // o único dia livre é o descanso total
  const restDay = free.indexOf('Sun') >= 0 ? 'Sun' : free[free.length - 1];
  const cand = free.filter(d => d !== restDay).slice(0, STAMINA_MAX_Z2_DAYS);
  cand.forEach(d => { plan[d] = 'z2'; });
  if (opts.conditioning && cand.length >= 2) {
    const nextOf = d => STAMINA_DAYS[(STAMINA_DAYS.indexOf(d) + 1) % 7];
    const ok = cand.filter(d => plan[nextOf(d)] !== 'lift');
    if (ok.length) plan[ok[ok.length - 1]] = 'cond';
  }
  return plan;
}

// O condicionamento é intervalado em ritmo forte mas sustentável, sempre em aparelho sem impacto.
function conditioningBlock(mins) {
  const total = Math.max(15, Math.min(25, mins || 20));
  const rounds = Math.max(4, Math.min(8, Math.round((total - 8) / 3)));
  return { mins: 5 + rounds * 3 + 3, rounds, text: '5 min leve para aquecer, depois ' + rounds + ' voltas de 1 min forte (dá para falar frases curtas) e 2 min leve, e 3 min leve para fechar. Bike, elíptico ou remo.' };
}

// O que cabe hoje. kind: 'lift' (força; stamina opcional e curta), 'z2', 'cond' ou 'rest'.
//   o = { plan (staminaWeekPlan), todayISO, log, mode: 'min'|'rest'|'normal', lowRecovery, condAllowed }
function staminaToday(o) {
  o = o || {};
  const key = staminaDayKey(o.todayISO);
  let kind = (o.plan && o.plan[key]) || 'rest';
  const L = staminaSessionMins(o.log, o.todayISO);
  if (o.mode === 'rest') return { kind: 'rest', mins: 0, level: L, key, why: 'Descanso escolhido hoje.' };
  if (kind === 'cond' && (!o.condAllowed || o.lowRecovery || o.mode === 'min')) kind = 'z2';
  if (kind === 'rest') return { kind, mins: 0, level: L, key, why: 'Descanso total: caminhar à vontade, sem meta.' };
  if (kind === 'lift') return { kind, mins: STAMINA_MINIMAL, level: L, key, optional: true, why: 'Dia de força. Se quiser, ' + STAMINA_MINIMAL + ' min leves depois do treino.' };
  if (o.mode === 'min') return { kind: 'z2', mins: STAMINA_MINIMAL, level: L, key, why: 'Versão mínima: ' + STAMINA_MINIMAL + ' min em ritmo de conversa.' };
  if (kind === 'cond') { const b = conditioningBlock(L); return { kind, mins: b.mins, level: L, key, rounds: b.rounds, why: b.text }; }
  const mins = o.lowRecovery ? Math.max(STAMINA_MIN, L - STAMINA_STEP) : L;
  return { kind: 'z2', mins, level: L, key, why: 'Zona 2: ritmo em que dá para conversar em frases inteiras.' + (o.lowRecovery ? ' Recuperação baixa hoje: bem leve.' : '') };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STAMINA_MIN, STAMINA_MAX, STAMINA_STEP, STAMINA_MINIMAL, STAMINA_DAYS, staminaWeekStart, staminaDayKey, hrMaxEstimate, zone2Range, staminaWeeks, staminaWeekMins, staminaSessionMins, staminaWeekPlan, conditioningBlock, staminaToday };
}
