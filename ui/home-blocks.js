'use strict';
// ══════════════════════════════════════════════════════════════
// HOME DE 5 SEGUNDOS
// Quatro blocos, nesta ordem: (1) estado do dia, (2) ação de hoje, (3) nutrição real de hoje,
// (4) até 2 hábitos escolhidos pela pessoa. Todo o resto fica recolhido em "Mais".
// ══════════════════════════════════════════════════════════════
const HABIT_MAX = 2;
const HABIT_DEFS = {
  water:   { icon: '💧', label: 'Água' },
  sleep:   { icon: '🌙', label: 'Sono' },
  stamina: { icon: '🫁', label: 'Zona 2 na semana' },
  weight:  { icon: '⚖️', label: 'Pesagem' },
  steps:   { icon: '👟', label: 'Passos' },
};
function habitsOn() { return (Array.isArray(D.habits) ? D.habits : ['water', 'sleep']).filter(h => HABIT_DEFS[h]).slice(0, HABIT_MAX); }
function _habitView(k) {
  if (k === 'water') {
    const drank = Math.round((D.water || 0) * WATER_OZ_EACH), goal = waterGoalOz();
    return { val: drank + ' / ' + goal + ' oz', pct: Math.min(100, Math.round(drank / goal * 100)), ok: drank >= goal, btn: '+8 oz', act: 'addWater(8);renderHomeBlocks()' };
  }
  if (k === 'sleep') {
    const h = ((D.sleepLog || {})[TODAY] || {}).h, goal = sleepGoalOf(D);
    return { val: (h ? String(h).replace('.', ',') : '—') + ' / ' + String(goal).replace('.', ',') + ' h', pct: h ? Math.min(100, Math.round(h / goal * 100)) : 0, ok: h >= goal, btn: h ? 'Editar' : 'Registrar', act: 'askSleepToday()' };
  }
  if (k === 'stamina') {
    const wk = staminaWeekMins(D.cardioLog || [], TODAY) || { z2: 0 }, target = 2 * staminaSessionMins(D.cardioLog || [], TODAY);
    return { val: wk.z2 + ' / ' + target + ' min', pct: Math.min(100, Math.round(wk.z2 / target * 100)), ok: wk.z2 >= target, btn: 'Registrar', act: 'openCardioLog()' };
  }
  if (k === 'weight') {
    const log = D.weightLog || [], last = log[log.length - 1];
    const days = last && isISODate(last.date) ? diffDaysISO(last.date, TODAY) : null;
    return { val: last ? (dispW(last.lbs) + ' ' + (D.weightUnit === 'kg' ? 'kg' : 'lb') + ' · ' + (days === 0 ? 'hoje' : days === 1 ? 'ontem' : 'há ' + days + ' dias')) : 'sem registro', pct: days != null && days <= 7 ? 100 : 0, ok: days != null && days <= 7, btn: 'Pesar', act: 'openQuickWeight()' };
  }
  if (k === 'steps') {
    const n = Number(((D.habitLog || {})[TODAY] || {}).steps) || 0, goal = Number(D.stepsGoal) || 7000;
    return { val: n.toLocaleString('pt-BR') + ' / ' + goal.toLocaleString('pt-BR'), pct: Math.min(100, Math.round(n / goal * 100)), ok: n >= goal, btn: n ? 'Editar' : 'Registrar', act: 'askStepsToday()' };
  }
  return null;
}
async function askSleepToday() {
  const cur = ((D.sleepLog || {})[TODAY] || {}).h;
  const v = await uiPrompt({ title: 'Sono desta noite', label: 'Quantas horas você dormiu?', value: cur || '', inputmode: 'decimal', validate: x => { const n = parseFloat(String(x).replace(',', '.')); return (String(x).trim() === '' || (n > 0 && n <= 16)) ? '' : 'Informe um número entre 0 e 16.'; } });
  if (v === null) return;
  logSleepToday(v);
}
async function askStepsToday() {
  const cur = ((D.habitLog || {})[TODAY] || {}).steps;
  const v = await uiPrompt({ title: 'Passos de hoje', label: 'Total de passos até agora', value: cur || '', inputmode: 'numeric', validate: x => { const n = parseInt(x, 10); return (String(x).trim() === '' || (n >= 0 && n <= 100000)) ? '' : 'Informe um número de 0 a 100.000.'; } });
  if (v === null) return;
  D.habitLog = D.habitLog || {};
  D.habitLog[TODAY] = Object.assign({}, D.habitLog[TODAY], { steps: parseInt(v, 10) || 0 });
  save(); renderHomeBlocks();
}
// Trocar, tirar ou incluir um hábito (no máximo 2 em destaque).
async function editHabit(slot) {
  const on = habitsOn(), cur = on[slot];
  const free = Object.keys(HABIT_DEFS).filter(k => on.indexOf(k) < 0);
  const options = free.map(k => ({ label: HABIT_DEFS[k].icon + ' ' + HABIT_DEFS[k].label, value: k }));
  if (cur) options.push({ label: 'Tirar da Home', value: '__off', kind: 'danger' });
  options.push({ label: 'Cancelar', value: null, kind: 'ghost' });
  const v = await uiChoose({ title: cur ? 'Trocar ' + HABIT_DEFS[cur].label : 'Escolher hábito', text: 'A Home mostra no máximo ' + HABIT_MAX + ' hábitos. Os outros continuam disponíveis nas suas telas, sem cobrança.', options });
  if (!v) return;
  const next = on.slice();
  if (v === '__off') next.splice(slot, 1); else if (cur) next[slot] = v; else next.push(v);
  D.habits = next.slice(0, HABIT_MAX); save(); renderHomeBlocks();
}
function habitsHTML() {
  const on = habitsOn();
  const cards = on.map((k, i) => {
    const d = HABIT_DEFS[k], v = _habitView(k);
    return `<div class="hab${v.ok ? ' ok' : ''}">
      <div class="hab-top"><span class="hab-ic" aria-hidden="true">${d.icon}</span><span class="hab-lbl">${esc(d.label)}</span>
        <button type="button" class="hab-cfg" onclick="editHabit(${jsVal(i)})" aria-label="Trocar o hábito ${esc(d.label)}">⋯</button></div>
      <div class="hab-val">${esc(v.val)}</div>
      <div class="hab-bar" role="progressbar" aria-label="${esc(d.label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(v.pct)}"><div style="width:${esc(v.pct)}%"></div></div>
      <button type="button" class="hab-btn" onclick="${v.act}">${esc(v.btn)}</button>
    </div>`;
  }).join('');
  const add = on.length < HABIT_MAX ? `<button type="button" class="hab hab-add" onclick="editHabit(${jsVal(on.length)})"><span aria-hidden="true">+</span> Adicionar hábito</button>` : '';
  return `<section class="hb-sec" aria-label="Hábitos"><div class="blk-eye">HÁBITOS</div><div class="hab-grid">${cards}${add}</div></section>`;
}
function renderHomeBlocks() {
  const st = document.getElementById('hb-state'); if (st) st.innerHTML = dayStateHTML(true);
  const ac = document.getElementById('hb-action'); if (ac) ac.innerHTML = todayActionHTML('home');
  if (typeof renderNutTarget === 'function') renderNutTarget();
  const hb = document.getElementById('hb-habits'); if (hb) hb.innerHTML = habitsHTML();
}
