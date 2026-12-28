'use strict';
// ══════════════════════════════════════════════════════════════
// O DIA DE HOJE
//   · todaySession(): o treino de hoje, de onde vier, no schema único (core/session.js)
//   · estado do dia: um controle só para dor, doença, sono ruim ou viagem (core/adherence.js)
//   · "hoje não dá": 3 saídas sem culpa e os sinais de parada
// ══════════════════════════════════════════════════════════════

function dayMode() { return dayModeOn(D, TODAY); }
function dayStateToday() { return dayStateOn(D, TODAY); }

// Sessão base de hoje (sem o ajuste do estado do dia).
function baseSessionToday() {
  const qw = D.quickWorkout;
  if (qw && (qw.exercises || []).length) return Object.assign({}, normSession(qw), { src: 'quick' });
  const cust = (typeof getCustomTodaySession === 'function') ? getCustomTodaySession() : undefined;
  if (cust !== undefined) {
    if (cust && cust !== 'rest') return Object.assign({}, normSession(cust), { src: 'custom' });
    return { v: SESSION_SCHEMA, id: null, src: 'custom', type: 'rest', name: 'Descanso', focus: cust === 'rest' ? 'Dia de descanso no seu plano' : 'Sem treino marcado para hoje', exercises: [], unscheduled: cust !== 'rest' };
  }
  return (WORKOUT_PLAN[lang] || WORKOUT_PLAN.pt)[getTodayKey()];
}
// Sessão de hoje já ajustada: descanso escolhido vira descanso, versão mínima encurta.
function todaySession() {
  const base = baseSessionToday();
  const mode = dayMode();
  if (!base) return null;
  if (mode === 'rest' && base.type !== 'rest') return Object.assign({}, base, { type: 'rest', exercises: [], restByChoice: true, plannedName: base.name });
  if (mode === 'min') return minimalSession(base);
  return base;
}

// Tudo que as telas precisam saber do exercício i da sessão. Também registra nome e meta
// (window._exKeyName / _exMeta), que são lidos na hora de gravar a série.
function sessionExView(sess, i) {
  const orig = sess && sess.exercises && sess.exercises[i];
  if (!orig) return null;
  const exKey = sessionExKey(sess, i), kind = sessionKind(sess);
  const sub = (D.exSub || {})[kind + '_' + exKey];
  const ex = sub ? Object.assign({}, orig, { name: sub.name, notes: sub.detail || orig.notes || '', _substituted: true, _origName: orig.name }) : orig;
  const cardio = isMinutesReps(ex.reps);
  const timed = !cardio && isTimedEx(ex);
  const rx = cardio ? null : prescribe(ex.name, ex);
  const nSets = cardio ? 0 : exSetCount(ex, rx);
  const restSecs = parseRestSecs(ex.rest);
  const chk = D.exChecked || {};
  let setsDone = 0;
  for (let s = 0; s < nSets; s++) if (chk['wos_' + exKey + '_s' + s]) setsDone++;
  const done = !!chk[exKey] || (nSets > 0 && setsDone >= nSets);
  window._exKeyName = window._exKeyName || {}; window._exKeyName[exKey] = ex.name;
  window._exMeta = window._exMeta || {};
  window._exMeta[exKey] = Object.assign(window._exMeta[exKey] || {}, { name: ex.name, sets: ex.sets, reps: ex.reps, notes: ex.notes || '', nSets, restSecs,
    siblings: (sess.exercises || []).map(e => e.name + ' ' + e.sets + '×' + e.reps), target: rx ? rxShort(rx) + ' — ' + rx.why : undefined });
  const last = lastSessionSeries(ex.name);
  return { i, exKey, kind, ex, orig, rx, nSets, setsDone, done, cardio, timed, restSecs, last, block: exerciseBlock(ex.name, D) };
}
// "Última vez" é a sessão anterior. Se o registro guardado já é o de hoje (série recém-marcada), vale o que veio antes dele.
function lastSessionSeries(name) {
  const k = (typeof exNameNorm === 'function') ? exNameNorm(name) : '';
  const r = k && (D.loadByName || {})[k];
  if (!r) return null;
  const src = r.date === TODAY ? r.prev : r;
  return (src && src.series && src.series.length) ? src.series : null;
}
function sessionProgress(sess) {
  const n = (sess && sess.exercises || []).length;
  let done = 0, sets = 0, setsDone = 0;
  for (let i = 0; i < n; i++) { const v = sessionExView(sess, i); if (v.done) done++; sets += v.nSets; setsDone += Math.min(v.nSets, v.setsDone); }
  return { total: n, done, sets, setsDone, pct: n ? Math.round((sets ? setsDone / sets : done / n) * 100) : 0 };
}
// Sessão de hoje já registrada no histórico?
function todayLogged() { return (D.workoutHistory || []).some(h => h && h.date === TODAY); }

// ── Estado do dia ───────────────────────────────────────────────
function setDayState(state, mode) {
  if (!DAY_STATES[state]) return;
  D.dayState = D.dayState || {};
  D.dayState[TODAY] = { state, mode: DAY_MODES[mode] ? mode : suggestedMode(state), src: 'user', ts: recordTs('dayState', TODAY, (D.dayState[TODAY] || {}).ts) };
  save();
  refreshDayViews();
  const m = D.dayState[TODAY].mode;
  toast(m === 'rest' ? 'Hoje é descanso. Não conta como falha.' : m === 'min' ? 'Versão mínima ativada: 10 a 20 min bastam hoje.' : 'Anotado. O treino segue, sem subir carga.');
}
function clearDayState() {
  undoRecord('dayState', TODAY, ((D.dayState || {})[TODAY] || {}).ts);
  if (D.dayState) delete D.dayState[TODAY];
  save(); refreshDayViews(); toast('Dia normal de novo');
}
function refreshDayViews() {
  if (typeof refreshWorkoutViews === 'function') refreshWorkoutViews();
  else if (typeof buildWorkoutUI === 'function') buildWorkoutUI();
  renderDayStateAll();
  if (typeof renderStamina === 'function') renderStamina();
  if (typeof initHome === 'function') initHome();
  if (typeof gymOpen === 'function' && gymOpen()) renderGym();
}
// Pergunta o que fazer com o dia. Devolve o modo escolhido ou null.
async function openDayState(state) {
  const s = DAY_STATES[state]; if (!s) return null;
  const sug = suggestedMode(state);
  const opt = (mode, note) => ({ label: DAY_MODES[mode], value: mode, kind: mode === sug ? 'primary' : undefined, note });
  const mode = await uiChoose({
    title: s.icon + ' ' + s.label,
    text: s.hint + ' Escolha como fica o dia. Qualquer opção vale e nenhuma conta como falha.\n\n' + STOP_SIGNS_TEXT,
    options: [
      opt('min', 'Os 3 primeiros exercícios, 2 séries, ou 10 min de Zona 2'),
      opt('rest', 'O treino de hoje fica para outro dia'),
      opt('normal', state === 'sick' ? 'Só se for coisa leve e sem febre' : 'Sem subir carga'),
      { label: 'Cancelar', value: null, kind: 'ghost' },
    ],
  });
  if (!mode) return null;
  setDayState(state, mode);
  return mode;
}
function setSleepGoal(delta) {
  D.sleepGoal = clampSleepGoal(sleepGoalOf(D) + delta);
  save(); renderDayStateAll();
  if (typeof refreshWorkoutViews === 'function') refreshWorkoutViews();
}
function logSleepToday(v) {
  const h = parseFloat(String(v).replace(',', '.'));
  D.sleepLog = D.sleepLog || {};
  if (!(h > 0 && h <= 16)) { if (D.sleepLog[TODAY]) delete D.sleepLog[TODAY].h; }
  else D.sleepLog[TODAY] = Object.assign({}, D.sleepLog[TODAY], { h: Math.round(h * 2) / 2 });
  save(); refreshDayViews();
}
// Um cartão só: prontidão, sono (com a meta) e o que está atrapalhando hoje.
function dayStateHTML(compact) {
  const ds = dayStateToday(), rd = (D.readiness || {})[TODAY] || null;
  const goal = sleepGoalOf(D), sl = (D.sleepLog || {})[TODAY] || {};
  const low = lowSleepNights(D, TODAY);
  const rec = (typeof recoveryToday === 'function') ? recoveryToday() : { low: false };
  const rdBtn = (v, ic, lb) => `<button type="button" class="ds-chip${rd === v ? ' on' : ''}" aria-pressed="${rd === v ? 'true' : 'false'}" onclick="setReadiness(${jsArg(v)})">${ic} ${esc(lb)}</button>`;
  const stBtn = k => `<button type="button" class="ds-chip${ds && ds.state === k ? ' on warn' : ''}" aria-pressed="${ds && ds.state === k ? 'true' : 'false'}" onclick="openDayState(${jsArg(k)})">${DAY_STATES[k].icon} ${esc(DAY_STATES[k].label)}</button>`;
  let status;
  if (ds) status = `<div class="ds-status warn"><strong>${esc(DAY_STATES[ds.state].label)} · ${esc(DAY_MODES[ds.mode] || '')}</strong><span>${esc(DAY_STATES[ds.state].hint)}</span><button type="button" class="ds-link" onclick="clearDayState()">Voltar ao normal</button></div>`;
  else if (rec.low) status = `<div class="ds-status"><strong>Hoje mais leve</strong><span>${esc(rec.why)}: 1 série a menos e sem subir carga.</span></div>`;
  else status = '';
  return `<section class="ds-card" aria-label="Estado do dia">
    <div class="blk-eye">ESTADO DO DIA</div>
    <div class="ds-row" role="group" aria-label="Como você está hoje">${rdBtn('low', '😴', 'Fraco')}${rdBtn('ok', '😐', 'Ok')}${rdBtn('high', '💪', 'Forte')}</div>
    <div class="ds-sleep">
      <label for="ds-sleep-${compact ? 'h' : 'w'}">Sono (h)</label>
      <input id="ds-sleep-${compact ? 'h' : 'w'}" type="number" inputmode="decimal" min="0" max="16" step="0.5" value="${esc(sl.h || '')}" placeholder="—" onchange="logSleepToday(this.value)">
      <span class="ds-goal">meta <button type="button" class="ds-step" onclick="setSleepGoal(-0.5)" aria-label="Diminuir a meta de sono"${goal <= SLEEP_GOAL_FLOOR ? ' disabled' : ''}>−</button><strong>${esc(String(goal).replace('.', ','))} h</strong><button type="button" class="ds-step" onclick="setSleepGoal(0.5)" aria-label="Aumentar a meta de sono"${goal >= SLEEP_GOAL_CEIL ? ' disabled' : ''}>+</button></span>
    </div>
    ${low >= 2 ? `<div class="ds-note">${esc(low)} noites abaixo da meta: o treino vem com 1 série a menos até o sono voltar.</div>` : ''}
    <div class="ds-sub">Algo atrapalhando hoje?</div>
    <div class="ds-row ds-row2" role="group" aria-label="Algo atrapalhando hoje">${Object.keys(DAY_STATES).filter(k => !DAY_STATES[k].hidden).map(stBtn).join('')}</div>
    ${status}
  </section>`;
}
function renderDayStateAll() {
  ['day-state-card', 'hb-state'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = dayStateHTML(id === 'hb-state'); });
}

// ── "Hoje não dá": 3 saídas, nenhuma culpa ──────────────────────
// kind: 'exercise' (troca só o exercício) ou 'session'. Para exercício, type e exKey abrem as alternativas.
async function openSkipModal(kind, label, type, exKey) {
  const isEx = kind === 'exercise' && type && exKey;
  const what = label ? '"' + label + '"' : (kind === 'exercise' ? 'esse exercício' : 'o treino de hoje');
  if (typeof track === 'function') track('skip_modal_open', { kind });
  const v = await uiChoose({
    title: 'Hoje não dá?',
    text: 'Tudo bem ajustar ' + what + '. Escolha o que cabe hoje. Nenhuma das opções conta como falha, e a carga não sobe na próxima vez.\n\n' + STOP_SIGNS_TEXT,
    options: [
      { label: 'Versão mínima (10 a 20 min)', value: 'min', kind: 'primary', note: 'Os 3 primeiros exercícios, 2 séries cada' },
      { label: 'Trocar por um exercício sem dor', value: 'swap', note: isEx ? 'Abre as alternativas, das mais leves às mais difíceis' : 'Toque em ALT no exercício que incomoda' },
      { label: 'Descanso hoje', value: 'rest', note: 'O treino fica para outro dia' },
      { label: 'Voltar ao treino', value: null, kind: 'ghost' },
    ],
  });
  if (!v) return null;
  if (v === 'swap') {
    if (isEx && typeof openAlternatives === 'function') openAlternatives(label, type, exKey);
    else toast('Abra o exercício que incomoda e toque em ALT para ver as alternativas.');
    return v;
  }
  const cur = dayStateToday();
  setDayState(cur ? cur.state : 'adjust', v);
  return v;
}

// ── Unidade de carga (kg / lb): seletor visível, ligado ao motor de progressão ──
function loadUnitHTML() {
  const u = loadUnit();
  return '<div class="lu-seg" role="group" aria-label="Unidade de carga">'
    + '<span class="lu-lbl">Carga em</span>'
    + ['kg', 'lb'].map(x => '<button type="button" class="lu-btn' + (u === x ? ' on' : '') + '" aria-pressed="' + (u === x ? 'true' : 'false') + '" onclick="setLoadUnit(' + jsArg(x) + ')">' + x + '</button>').join('')
    + '</div>';
}
function renderLoadUnit() { document.querySelectorAll('[data-load-unit]').forEach(el => { el.innerHTML = loadUnitHTML(); }); }
async function setLoadUnit(unit) {
  unit = unit === 'kg' ? 'kg' : 'lb';
  if (loadUnit() === unit) return false;
  const hasData = Object.keys(D.progLog || {}).length || Object.keys(D.seriesData || {}).length || Object.keys(D.loadByName || {}).length;
  if (hasData) {
    const ok = await uiConfirm('As cargas já registradas serão convertidas para ' + unit + ' e arredondadas para o passo do aparelho (' + (unit === 'kg' ? '0,5 kg' : '2,5 lb') + '). O histórico e a progressão continuam valendo.',
      { title: 'Usar ' + unit + ' nas cargas?', ok: 'Converter para ' + unit, cancel: 'Manter ' + loadUnit() });
    if (!ok) return false;
  }
  const n = convertLoads(D, unit);
  save();
  renderLoadUnit();
  refreshDayViews();
  if (typeof renderEvoPanel === 'function') renderEvoPanel();
  toast(n ? 'Cargas em ' + unit + ': ' + n + (n === 1 ? ' registro convertido.' : ' registros convertidos.') : 'Cargas em ' + unit + '.');
  return true;
}
