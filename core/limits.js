'use strict';
// ══════════════════════════════════════════════════════════════
// LIMITAÇÕES DO PERFIL COMO FILTROS RÍGIDOS + TRAVA DO JEJUM
// Funções puras: recebem o estado, não leem D. Testáveis no Node.
// As limitações vêm do onboarding (userProfile.limitations):
//   knee, back, shoulder, neck, wrist, hip, ankle, heart, pregnancy
// ══════════════════════════════════════════════════════════════

const LIMIT_LABELS = { knee: 'joelho', back: 'lombar', shoulder: 'ombro', neck: 'pescoço', wrist: 'punho', hip: 'quadril', ankle: 'tornozelo', heart: 'condição cardíaca', pregnancy: 'gestação' };
// limitações que pedem liberação de um profissional antes de qualquer coisa intensa
const PRO_CLEARANCE_LIMITS = ['heart', 'pregnancy'];

function limNorm(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
// Texto livre do perfil também conta: quem escreveu "joelho" na observação tem a limitação.
const LIMIT_NOTE_RE = { knee: /joelho/, back: /lombar|coluna|hernia|ciatic/, shoulder: /ombro|manguito/, heart: /cardiac|coracao|infarto|arritmia|marca passo/, pregnancy: /gravida|gestante|gestacao|gravidez/ };
function limitsOf(st) {
  const p = (st && st.userProfile) || {};
  const out = Array.isArray(p.limitations) ? p.limitations.filter(x => typeof x === 'string' && x !== 'none') : [];
  const note = limNorm((p.limitationsNote || '') + ' ' + ((st && st.trainingFocus) || ''));
  if (note) for (const id of Object.keys(LIMIT_NOTE_RE)) { if (LIMIT_NOTE_RE[id].test(note) && out.indexOf(id) < 0) out.push(id); }
  return out;
}
function hasLimit(st, id) { return limitsOf(st).indexOf(id) >= 0; }
function hasClearance(st, id) { return !!(st && st.proClearance && st.proClearance[id]); }
// limitações que ainda esperam a liberação de um profissional
function pendingClearance(st) { return PRO_CLEARANCE_LIMITS.filter(id => hasLimit(st, id) && !hasClearance(st, id)); }

const HIGH_INTENSITY_RE = /\bhiit\b|tabata|sprint|\btiros?\b|burpee|intervalad|pular corda|com salto|mountain climber|polichinelo/;
// Regras por limitação. `unless` libera a versão adaptada; `clearable` cai com liberação profissional.
const LIMIT_RULES = {
  knee: [
    { re: /salto|saltar|jump|pliometr|burpee|pular corda|polichinelo|corrida|sprint|\btiros?\b|mountain climber/, why: 'impacto no joelho', swap: 'Bike ou elíptico em ritmo de conversa' },
    { re: /afundo|passada|lunge|avanco|bulgaro/, why: 'passada e afundo pedem adaptação para o joelho', swap: 'Leg Press (amplitude confortável)' },
  ],
  shoulder: [
    { re: /remada alta|upright row/, why: 'remada alta fecha o espaço do ombro', swap: 'Elevação Lateral até a linha do ombro' },
    { re: /mergulho entre bancos|dips entre bancos|triceps no banco|bench dip/, why: 'mergulho entre bancos força o ombro em extensão', swap: 'Tríceps na Polia com Corda' },
  ],
  back: [
    { re: /good morning|bom dia/, why: 'good morning carrega a lombar em alavanca longa', swap: 'Mesa Flexora' },
    { re: /levantamento terra|deadlift|\bterra\b|\brdl\b/, unless: /hexagonal|trap bar|rack pull|blocos|elevad/, why: 'levantamento terra pede adaptação para a lombar', swap: 'Ponte de Glúteo (Hip Thrust)' },
  ],
  heart: [{ re: HIGH_INTENSITY_RE, why: 'alta intensidade só com liberação médica', swap: 'Cardio Zona 2 (ritmo de conversa)', clearable: true }],
  pregnancy: [{ re: HIGH_INTENSITY_RE, why: 'alta intensidade só com liberação do obstetra', swap: 'Caminhada ou bike leve', clearable: true }],
};

// O exercício está bloqueado para este perfil? Devolve null ou { limit, why, swap }.
function exerciseBlock(name, st) {
  const n = limNorm(name);
  if (!n) return null;
  for (const id of limitsOf(st)) {
    for (const r of (LIMIT_RULES[id] || [])) {
      if (!r.re.test(n)) continue;
      if (r.unless && r.unless.test(n)) continue;
      if (r.clearable && hasClearance(st, id)) continue;
      return { limit: id, label: LIMIT_LABELS[id] || id, why: r.why, swap: r.swap };
    }
  }
  return null;
}
function exerciseAllowed(name, st) { return !exerciseBlock(name, st); }
// Tira de uma lista (de nomes ou de objetos com .name) tudo que o perfil bloqueia.
function filterExercises(list, st) {
  return (Array.isArray(list) ? list : []).filter(e => exerciseAllowed(typeof e === 'string' ? e : (e && e.name), st));
}
// Prefixos que os treinos usam antes do nome ("A1) ", "🏁 Finalizador — ") e que a troca precisa manter.
const EX_PREFIX_RE = /^\s*(?:[A-D]\d\)\s*|🏁\s*Finalizador\s*—\s*)/;
function exBaseName(name) { return String(name == null ? '' : name).replace(EX_PREFIX_RE, '').trim(); }
// Troca cada exercício bloqueado pela opção segura da regra, mantendo séries e reps.
function swapBlocked(list, st) {
  const seen = {};
  const out = [];
  for (const e of (Array.isArray(list) ? list : [])) {
    const name = typeof e === 'string' ? e : (e && e.name);
    const b = exerciseBlock(name, st);
    let item = e;
    if (b) {
      if (!b.swap || exerciseBlock(b.swap, st)) continue;
      const pre = (EX_PREFIX_RE.exec(String(name)) || [''])[0];
      const nn = pre + b.swap;
      item = typeof e === 'string' ? nn : Object.assign({}, e, { name: nn, load: '', notes: 'No lugar de ' + exBaseName(name) + ' (' + b.why + ').', swappedFrom: name });
    }
    const key = limNorm(exBaseName(typeof item === 'string' ? item : item.name));
    if (seen[key]) continue;
    seen[key] = true;
    out.push(item);
  }
  return out;
}
// Agenda semanal segura: no máximo `maxDays` dias de força e pelo menos 1 dia livre.
// Tira primeiro o dia do meio da maior sequência seguida. `sch` é { Mon: id | 'rest', ... }.
const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
function sanitizeSchedule(sch, maxDays, isStrength) {
  const max = Math.max(1, Math.min(6, maxDays || 5));
  const out = {};
  WEEK_DAYS.forEach(d => { const v = sch ? sch[d] : null; out[d] = (v == null || v === '' || v === 'rest') ? 'rest' : v; });
  const strong = d => out[d] !== 'rest' && (!isStrength || isStrength(out[d]));
  const on = () => WEEK_DAYS.filter(strong);
  let guard = 0;
  while (on().length > max && guard++ < 7) {
    let best = null, run = [];
    const flush = () => { if (run.length && (!best || run.length > best.length)) best = run.slice(); run = []; };
    WEEK_DAYS.forEach(d => { if (strong(d)) run.push(d); else flush(); });
    flush();
    out[best[Math.floor(best.length / 2)]] = 'rest';
  }
  return out;
}
function hiitBlocked(st) { return PRO_CLEARANCE_LIMITS.some(id => hasLimit(st, id) && !hasClearance(st, id)); }

// Risco relativo (0 baixo, 1 médio, 2 alto, 3 bloqueado). Serve para ordenar alternativas.
const RISK_LOW_RE = /maquina|polia|\bcabo\b|cross|leg press|mesa flexora|cadeira|elastico|\bband\b|peck|pulldown|puxada|na parede|ponte|hip thrust|panturrilha|prancha|isometr|bike|eliptico|caminhada|apoiad|facepull|face pull/;
const RISK_HIGH_RE = /agachamento livre|levantamento terra|\bterra\b|stiff com barra|good morning|barra fixa|paralelas|salto|burpee|pular|bulgaro|afundo|passada|remada curvada|desenvolvimento com barra|pistol/;
const RISK_BUMP = {
  knee: /agachamento|step up|cadeira extensora|hack/,
  back: /stiff|remada curvada|agachamento livre|desenvolvimento em pe|hiperextens/,
  shoulder: /desenvolvimento|paralelas|elevacao frontal|supino inclinado|atras da nuca/,
};
function exerciseRisk(name, st) {
  if (exerciseBlock(name, st)) return 3;
  const n = limNorm(name);
  let r = RISK_HIGH_RE.test(n) ? 2 : RISK_LOW_RE.test(n) ? 0 : 1;
  for (const id of limitsOf(st)) { if (RISK_BUMP[id] && RISK_BUMP[id].test(n)) r = Math.min(2, r + 1); }
  return r;
}
// Ordena alternativas do menor para o maior risco e diz se cada uma é regressão, equivalente ou progressão
// em relação ao exercício atual. Bloqueadas saem da lista.
function rankAlternatives(currentName, alts, st) {
  const base = Math.min(2, exerciseRisk(currentName, st));
  return (Array.isArray(alts) ? alts : [])
    .map((a, idx) => ({ alt: a, idx, risk: exerciseRisk(typeof a === 'string' ? a : (a && a.name), st) }))
    .filter(x => x.risk < 3)
    .sort((a, b) => a.risk - b.risk || a.idx - b.idx)
    .map(x => Object.assign({}, x, { kind: x.risk < base ? 'regressao' : x.risk > base ? 'progressao' : 'equivalente' }));
}

// ── Jejum: modo estudo por padrão, prática só por decisão ──
const FAST_UNLOCK_DEFAULT = '2027-02-01';
const FAST_MAX_CUSTOM_H = 16;         // teto do campo "personalizado"
const FAST_MAX_H = 16;                // maior protocolo que o app oferece (igual ao teto do personalizado)
const FAST_PRESET_HOURS = [14, 16];
function _limISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function fastGate(st, today) {
  st = st || {};
  const unlockISO = _limISO(st.fastUnlockISO) ? st.fastUnlockISO : FAST_UNLOCK_DEFAULT;
  let blocked = null;
  if (hasLimit(st, 'pregnancy')) blocked = 'pregnancy';
  else if (hasLimit(st, 'heart') && !hasClearance(st, 'heart')) blocked = 'heart';
  const dateOk = _limISO(today) && today >= unlockISO;
  const manual = !!st.fastManualAt;
  const practice = st.useFasting === true && !blocked && (dateOk || manual);
  return { mode: practice ? 'practice' : 'study', blocked, unlockISO, dateOk, manual, canActivate: !blocked, needsConscious: !dateOk };
}
function clampFastHours(h, max) {
  const n = Math.round(Number(h));
  if (!(n >= 1)) return null;
  return Math.min(n, max || FAST_MAX_H);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LIMIT_LABELS, LIMIT_RULES, PRO_CLEARANCE_LIMITS, limNorm, limitsOf, hasLimit, hasClearance, pendingClearance, exerciseBlock, exerciseAllowed, filterExercises, swapBlocked, exBaseName, sanitizeSchedule, WEEK_DAYS, hiitBlocked, exerciseRisk, rankAlternatives, FAST_UNLOCK_DEFAULT, FAST_MAX_CUSTOM_H, FAST_MAX_H, FAST_PRESET_HOURS, fastGate, clampFastHours };
}
