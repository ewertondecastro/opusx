'use strict';
// ══════════════════════════════════════════════════════════════
// SEGURANÇA DO TREINO NA TELA
// Liga core/limits.js aos geradores e à execução: troca o que o perfil
// bloqueia, avisa sobre o que já estava salvo e mostra o aquecimento.
// ══════════════════════════════════════════════════════════════

// Todo gerador passa a lista por aqui antes de gravar. Nada bloqueado entra num treino gerado.
function guardExercises(list) { return swapBlocked(list, D); }
function guardSessions(sessions) {
  return (sessions || []).map(s => makeSession(Object.assign({}, s, { exercises: guardExercises(s.exercises || []) }))).filter(Boolean);
}
// Toda sessão que vai para o estado (plano próprio, treino rápido, planos prontos, IA) passa por aqui:
// sai no schema único de sessão (core/session.js), com a versão carimbada.
function makeSession(raw) { return normSession(raw); }

// Exercício que já estava salvo (treino próprio, plano antigo) e que o perfil bloqueia: aviso com troca em 1 toque.
function limitBannerHTML(name, type, exKey) {
  const b = exerciseBlock(exBaseName(name), D);
  if (!b) return '';
  const clearable = PRO_CLEARANCE_LIMITS.indexOf(b.limit) >= 0;
  return `<div class="limit-banner" role="alert">
    <div><strong>Não indicado para ${esc(b.label)}.</strong> ${esc(b.why.charAt(0).toUpperCase() + b.why.slice(1))}.</div>
    <div class="limit-actions">
      <button type="button" class="limit-btn main" onclick="applySafeSwap(${jsArg(type)},${jsArg(exKey)},${jsArg(b.swap)})">Trocar por ${esc(b.swap)}</button>
      ${clearable ? `<button type="button" class="limit-btn" onclick="declareClearance(${jsArg(b.limit)})">Tenho liberação profissional</button>` : ''}
    </div>
  </div>`;
}
function applySafeSwap(type, exKey, name) {
  if (!D.exSub) D.exSub = {};
  D.exSub[type + '_' + exKey] = { name, detail: 'Opção segura para a sua limitação. Amplitude sem dor.' };
  save();
  toast('Trocado por: ' + name);
  if (type === 'wo') buildWorkoutUI(); else if (typeof refreshWorkoutViews === 'function') refreshWorkoutViews();
}
// Liberação declarada pela própria pessoa. Vale para treino intenso; o jejum na gestação continua bloqueado.
async function declareClearance(id) {
  const who = id === 'pregnancy' ? 'seu obstetra' : 'um médico';
  const ok = await uiConfirm(`Você confirma que ${who} liberou exercício de alta intensidade para você? O app só registra a sua declaração: ele não avalia a sua saúde.`, { title: 'Liberação profissional', ok: 'Sim, fui liberado', cancel: 'Ainda não' });
  if (!ok) return;
  D.proClearance = D.proClearance || {};
  D.proClearance[id] = TODAY;
  save();
  toast('Liberação registrada ✓');
  if (typeof refreshWorkoutViews === 'function') refreshWorkoutViews();
  if (typeof buildWorkoutUI === 'function') buildWorkoutUI();
  renderClearanceBanner();
  if (typeof renderFastGate === 'function') renderFastGate();
}
// Aviso fixo no topo do treino enquanto a liberação está pendente.
function renderClearanceBanner() {
  const el = document.getElementById('clearance-banner'); if (!el) return;
  const pend = pendingClearance(D);
  if (!pend.length) { el.innerHTML = ''; return; }
  const lbl = pend.map(id => LIMIT_LABELS[id]).join(' e ');
  el.innerHTML = `<div class="limit-banner" style="margin:0 14px 12px" role="note">
    <div><strong>${esc(lbl.charAt(0).toUpperCase() + lbl.slice(1))} no seu perfil.</strong> Treino intenso (HIIT, tiros, saltos) e jejum ficam bloqueados até a liberação de um profissional. O app mantém tudo em intensidade leve a moderada.</div>
    <div class="limit-actions">${pend.map(id => `<button type="button" class="limit-btn" onclick="declareClearance(${jsArg(id)})">Tenho liberação (${esc(LIMIT_LABELS[id])})</button>`).join('')}</div>
  </div>`;
}

// ── Aquecimento e mobilidade: bloco padrão de 5 a 8 min antes de toda sessão de força ──
function warmupSteps() {
  const lim = limitsOf(D);
  const steps = [
    { t: '2 a 3 min', d: 'Cardio leve: bike, elíptico ou caminhada. Só para aquecer, dá para conversar.' },
    { t: '2 min', d: 'Mobilidade: 8 círculos de quadril de cada lado, 10 rotações de ombro, 8 gato e camelo devagar.' },
    { t: '1 a 2 min', d: 'Ativação: 10 pontes de glúteo no chão e 12 aberturas com elástico (ou deslizamento na parede).' },
    { t: '1 min', d: 'Uma série leve do primeiro exercício, com metade da carga do dia.' },
  ];
  if (lim.indexOf('knee') >= 0) steps[1].d = 'Mobilidade: tornozelo na parede (8 de cada lado), 8 círculos de quadril, 10 rotações de ombro. Sem agachar fundo.';
  if (lim.indexOf('back') >= 0) steps[1].d += ' Na coluna, só até onde não dói.';
  if (lim.indexOf('shoulder') >= 0) steps[2].d = 'Ativação: 10 pontes de glúteo e 12 rotações externas com elástico, cotovelo colado ao corpo.';
  return steps;
}
function warmupDone(key) { return !!(((D.warmup || {})[TODAY] || {})[key]); }
function warmupBlockHTML(key) {
  const done = warmupDone(key);
  return `<details class="warmup${done ? ' done' : ''}" id="warmup-${esc(key)}"${done ? '' : ' open'}>
    <summary><span class="warmup-t">AQUECIMENTO E MOBILIDADE</span><span class="warmup-m">${done ? 'feito ✓' : '5 a 8 min'}</span></summary>
    <ol class="warmup-list">${warmupSteps().map(s => `<li><strong>${esc(s.t)}</strong> ${esc(s.d)}</li>`).join('')}</ol>
    <button type="button" class="warmup-btn" aria-pressed="${done ? 'true' : 'false'}" onclick="toggleWarmup(${jsArg(key)})">${done ? 'Desmarcar' : 'Aquecimento feito ✓'}</button>
  </details>`;
}
function toggleWarmup(key) {
  D.warmup = D.warmup || {};
  const day = D.warmup[TODAY] = D.warmup[TODAY] || {};
  const id = TODAY + '|' + key;
  if (day[key]) { undoRecord('warmup', id, day[key].ts); delete day[key]; } else day[key] = { ts: recordTs('warmup', id) };
  save();
  const el = document.getElementById('warmup-' + key);
  if (el) el.outerHTML = warmupBlockHTML(key);
}
