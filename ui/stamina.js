'use strict';
// ══════════════════════════════════════════════════════════════
// STAMINA & ENERGIA
// Base aeróbica em Zona 2 (20 a 40 min) e, para quem liga, 1 condicionamento de baixo impacto
// por semana. A regra de encaixe vive em core/stamina.js: a stamina só entra em dia sem força,
// sempre sobra 1 dia de descanso total e o condicionamento nunca cai na véspera de força.
// ══════════════════════════════════════════════════════════════
const CARDIO_TYPES = ['🚴 Bike', '🌀 Elíptico', '🚣 Remo', '🚶 Caminhada inclinada', '🏊 Natação', '🏃 Outro'];
let _cardioType = CARDIO_TYPES[0], _cardioKind = 'z2';
const _ST_LBL = { lift: 'Força', z2: 'Z2', cond: 'Cond.', rest: 'Folga' };
const _ST_FULL = { lift: 'força', z2: 'Zona 2', cond: 'condicionamento', rest: 'descanso' };
const _ST_DAY_FULL = { Mon: 'segunda', Tue: 'terça', Wed: 'quarta', Thu: 'quinta', Fri: 'sexta', Sat: 'sábado', Sun: 'domingo' };
const _ST_DAY = { Mon: 'SEG', Tue: 'TER', Wed: 'QUA', Thu: 'QUI', Fri: 'SEX', Sat: 'SÁB', Sun: 'DOM' };

// Quais dias da semana têm força, de onde o plano vier.
function staminaStrengthDays() {
  const out = {};
  if (D.customPlan && D.customPlan.active && D.customPlan.schedule) {
    const sch = D.customPlan.schedule, ses = D.customPlan.sessions || [];
    DAY_ORDER.forEach(d => { const s = ses.find(x => x.id === sch[d]); if (s && normSession(s).type === 'lift') out[d] = true; });
    return out;
  }
  const plan = WORKOUT_PLAN[lang] || WORKOUT_PLAN.pt;
  DAY_ORDER.forEach(d => { if (plan[d] && plan[d].type === 'lift') out[d] = true; });
  return out;
}
// Condicionamento só para quem ligou e não tem liberação pendente (cardíaco, gestação).
function staminaCondAllowed() { return D.staminaCond === true && !hiitBlocked(D); }
function staminaPlanNow() { return staminaWeekPlan(staminaStrengthDays(), { conditioning: staminaCondAllowed() }); }
function staminaInfo() {
  const rec = (typeof recoveryToday === 'function') ? recoveryToday() : { low: false };
  return staminaToday({ plan: staminaPlanNow(), todayISO: TODAY, log: D.cardioLog || [], mode: dayModeOn(D, TODAY), lowRecovery: rec.low, condAllowed: staminaCondAllowed() });
}
function cardioTodayMins() { return (D.cardioLog || []).filter(c => c.date === TODAY).reduce((a, c) => a + (c.mins || 0), 0); }
// Nome antigo, usado pelos geradores de treino: minutos de stamina que cabem hoje.
function cardioGoal() { const i = staminaInfo(); return i.mins || STAMINA_MINIMAL; }

function logCardio(type, mins, kind, date) {
  mins = parseInt(mins, 10) || 0; if (mins <= 0) return;
  if (!D.cardioLog) D.cardioLog = [];
  D.cardioLog.push({ date: isISODate(date) ? date : TODAY, type: type || 'Zona 2', mins: Math.min(mins, 300), kind: kind === 'cond' ? 'cond' : 'z2', ts: Date.now() });
  if (D.cardioLog.length > 400) D.cardioLog = D.cardioLog.slice(-400);
  save();
  renderStamina();
  if (typeof renderHomeBlocks === 'function') renderHomeBlocks();
}
function toggleStaminaCond() {
  if (hiitBlocked(D)) { toast('Condicionamento fica bloqueado até a liberação de um profissional.'); return; }
  D.staminaCond = !D.staminaCond; save(); renderStamina();
  toast(D.staminaCond ? 'Condicionamento ligado: 1 vez por semana, longe dos dias de força.' : 'Condicionamento desligado. Fica só a Zona 2.');
}
function staminaZoneText() {
  if (hasLimit(D, 'heart')) return 'Use a faixa de frequência que o seu médico passou. Sem ela, fique no ritmo em que dá para conversar.';
  const z = zone2Range(D.age);
  return (z ? 'Frequência alvo: ' + z.lo + ' a ' + z.hi + ' bpm (estimativa pela idade). ' : '') + 'Teste da fala: dá para conversar em frases inteiras. Se faltar ar, diminua.';
}
function staminaCardHTML() {
  const info = staminaInfo(), plan = staminaPlanNow();
  const wk = staminaWeekMins(D.cardioLog || [], TODAY) || { z2: 0, cond: 0, total: 0, sessions: 0 };
  const today = cardioTodayMins(), run = D.staminaRun;
  const target = 2 * info.level;                                // minutos de Zona 2 na semana que fazem o nível subir
  const byDate = {}; (D.cardioLog || []).forEach(c => { byDate[c.date] = (byDate[c.date] || 0) + (c.mins || 0); });
  const ws = weekStartISO(TODAY);
  const strip = DAY_ORDER.map((d, i) => {
    const iso = addDaysISO(ws, i), k = plan[d], isT = iso === TODAY, did = byDate[iso] > 0;
    return `<div class="st-day st-${esc(k)}${isT ? ' today' : ''}" role="listitem" aria-label="${esc(_ST_DAY_FULL[d] + ': ' + _ST_FULL[k] + (did ? ', ' + byDate[iso] + ' min feitos' : ''))}"${isT ? ' aria-current="date"' : ''}><span class="st-d">${esc(_ST_DAY[d])}</span><span class="st-k">${esc(_ST_LBL[k])}</span><span class="st-m">${did ? esc(byDate[iso]) + ' min' : '&nbsp;'}</span></div>`;
  }).join('');
  let head, sub;
  if (info.kind === 'rest') { head = 'Descanso'; sub = info.why; }
  else if (info.kind === 'lift') { head = 'Dia de força'; sub = info.why; }
  else if (info.kind === 'cond') { head = 'Condicionamento · ' + info.mins + ' min'; sub = info.why; }
  else { head = 'Zona 2 · ' + info.mins + ' min'; sub = info.why; }
  const goal = info.mins || STAMINA_MINIMAL;
  const done = info.mins > 0 && !info.optional && today >= info.mins;
  let action;
  if (run) {
    action = `<div class="st-run" role="timer" aria-label="Cronômetro de stamina">
        <div class="st-clock" data-stamina-clock>${esc(timerClockUp(Date.now() - run.startAt))}</div>
        <div class="st-of">meta ${esc(run.goal)} min · ${esc(run.kind === 'cond' ? 'condicionamento' : 'Zona 2')}</div>
        <div class="st-bar"><div data-stamina-bar style="width:${esc(Math.min(100, Math.round((Date.now() - run.startAt) / (run.goal * 600))))}%"></div></div>
      </div>
      <div class="st-btns">
        <button type="button" class="btn btn-gold" style="flex:2" onclick="stopStaminaTimer()">Encerrar e salvar</button>
        <button type="button" class="btn btn-outline" style="flex:1" onclick="discardStaminaTimer()">Descartar</button>
      </div>
      <div class="st-hint">Pode bloquear a tela ou trocar de app: o tempo é contado pelo relógio. Parar antes da meta salva os minutos feitos.</div>`;
  } else {
    action = `<div class="st-btns">
        ${info.kind === 'rest' && !info.mins ? '' : `<button type="button" class="btn btn-gold" style="flex:2" onclick="startStaminaTimer(${jsVal(goal)},${jsArg(info.kind === 'cond' ? 'cond' : 'z2')},${jsArg(info.kind === 'cond' ? 'Condicionamento' : 'Zona 2')})">▶ Começar ${esc(goal)} min</button>`}
        <button type="button" class="btn btn-outline" style="flex:1" onclick="openCardioLog()">Registrar</button>
      </div>`;
  }
  const blocked = hiitBlocked(D);
  return `<section class="st-card${done ? ' ok' : ''}" aria-label="Stamina e energia">
    <div class="st-top"><div class="blk-eye">STAMINA &amp; ENERGIA</div><div class="st-week">${esc(wk.z2)} / ${esc(target)} min de Zona 2 na semana</div></div>
    <div class="st-head">${esc(head)}${done ? ' <span class="st-done">feito ✓</span>' : ''}</div>
    <div class="st-sub">${esc(sub)}</div>
    ${info.kind === 'z2' || info.kind === 'lift' ? `<div class="st-zone">${esc(staminaZoneText())}</div>` : ''}
    ${today > 0 ? `<div class="st-today">Hoje: ${esc(today)} min registrados.</div>` : ''}
    ${action}
    <div class="st-strip" role="list" aria-label="Semana: força, stamina e descanso">${strip}</div>
    <div class="st-foot">
      <span>Z2 é Zona 2 e Folga é descanso total. A stamina só entra em dia sem força e sempre sobra 1 dia de folga. O tempo sobe 5 min quando você fecha 2 sessões na semana, até 40.</span>
      <button type="button" class="st-toggle" role="switch" aria-checked="${staminaCondAllowed() ? 'true' : 'false'}" onclick="toggleStaminaCond()"${blocked ? ' aria-disabled="true"' : ''}>${blocked ? 'Condicionamento bloqueado até a liberação profissional' : (D.staminaCond ? '✓ Condicionamento 1 vez por semana' : '+ Ligar condicionamento (1 vez por semana)')}</button>
    </div>
  </section>`;
}
function renderStamina() {
  const el = document.getElementById('stamina-card'); if (el) el.innerHTML = staminaCardHTML();
  if (typeof _paintStamina === 'function') _paintStamina();
}
// nome antigo, ainda chamado por algumas telas
function renderCardioToday() { renderStamina(); }
async function discardStaminaTimer() {
  if (!(await uiConfirm('Descartar o cronômetro? Os minutos desta sessão não serão registrados.', { ok: 'Descartar', cancel: 'Voltar', danger: true }))) return;
  stopStaminaTimer(true); toast('Cronômetro descartado');
}

// ── registro manual ──
function openCardioLog() {
  _cardioType = CARDIO_TYPES[0]; _cardioKind = 'z2';
  const wrap = document.getElementById('cardio-type-chips');
  if (wrap) wrap.innerHTML = CARDIO_TYPES.map((t, i) => `<button type="button" class="chip-btn${i === 0 ? ' on' : ''}" aria-pressed="${i === 0 ? 'true' : 'false'}" onclick="selCardioType(${jsVal(i)},this)">${esc(t)}</button>`).join('');
  const kw = document.getElementById('cardio-kind-chips');
  if (kw) kw.innerHTML = [['z2', 'Zona 2 (ritmo de conversa)'], ['cond', 'Condicionamento (intervalado)']].map((k, i) => `<button type="button" class="chip-btn${i === 0 ? ' on' : ''}" aria-pressed="${i === 0 ? 'true' : 'false'}" onclick="selCardioKind(${jsArg(k[0])},this)">${esc(k[1])}</button>`).join('');
  const mi = document.getElementById('cardio-mins'); if (mi) mi.value = Math.max(1, cardioGoal());
  openSheet('cardio-ov');
}
function _chipPick(wrapId, el) { document.querySelectorAll('#' + wrapId + ' .chip-btn').forEach(c => { const on = c === el; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
function selCardioType(i, el) { _cardioType = CARDIO_TYPES[i]; _chipPick('cardio-type-chips', el); }
function selCardioKind(k, el) { _cardioKind = k === 'cond' ? 'cond' : 'z2'; _chipPick('cardio-kind-chips', el); }
function saveCardioLog() {
  const mins = parseInt((document.getElementById('cardio-mins') || {}).value, 10) || 0;
  if (mins <= 0) { toast('Informe os minutos'); return; }
  logCardio(_cardioType.replace(/^\S+\s/, ''), mins, _cardioKind);
  closeSheet('cardio-ov');
  toast(mins + ' min registrados ✓');
}
