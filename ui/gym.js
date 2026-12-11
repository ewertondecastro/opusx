'use strict';
// ══════════════════════════════════════════════════════════════
// MODO ACADEMIA
// Tela cheia para usar com uma mão: 1 exercício por vez, a última carga, a meta do dia,
// 1 toque para concluir a série (já inicia o descanso), RIR em 1 toque e a barra da sessão.
// Não tem estado próprio de treino: lê a sessão de hoje (ui/today.js) e grava pelas mesmas
// funções da lista (woSeriesDone, logSession, logCustomSession).
// ══════════════════════════════════════════════════════════════
let _gym = null;      // { i, draft: { [sk]: {reps, load} } }
function gymOpen() { return !!_gym; }
function _gymSess() { const s = todaySession(); return (s && s.type !== 'rest' && (s.exercises || []).length) ? s : null; }

function openGym(startIdx) {
  const sess = _gymSess();
  if (!sess) { toast('Hoje não tem treino marcado. Monte um treino ou escolha um dia no plano.'); return; }
  let i = Number.isInteger(startIdx) ? startIdx : -1;
  if (i < 0 || i >= sess.exercises.length) {
    i = sess.exercises.findIndex((_, k) => !sessionExView(sess, k).done);
    if (i < 0) i = 0;
  }
  _gym = { i, draft: {} };
  if (typeof timerAudioUnlock === 'function') timerAudioUnlock();
  // carimbo de início da sessão (mesmos campos que a lista usa)
  if (sess.src === 'plan') { D.woSessionStart = D.woSessionStart || {}; if (!D.woSessionStart[TODAY]) { D.woSessionStart[TODAY] = Date.now(); save(); } }
  else if (sess.id != null) { D.customStart = D.customStart || {}; const k = sess.id + '_' + TODAY; if (!D.customStart[k]) { D.customStart[k] = Date.now(); save(); } }
  let ov = document.getElementById('gym-ov');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'gym-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Modo Academia');
    document.body.appendChild(ov);
  }
  ov.classList.add('show');
  document.body.classList.add('gym-on');
  renderGym();
  if (typeof track === 'function') track('gym_mode_open');
}
function closeGym() {
  _gym = null;
  const ov = document.getElementById('gym-ov'); if (ov) { ov.classList.remove('show'); ov.innerHTML = ''; }
  document.body.classList.remove('gym-on');
  if (typeof refreshWorkoutViews === 'function') refreshWorkoutViews();
  if (typeof renderHomeBlocks === 'function') renderHomeBlocks();
}
function gymGo(delta) {
  const sess = _gymSess(); if (!sess || !_gym) return;
  _gym.i = Math.max(0, Math.min(sess.exercises.length, _gym.i + delta));     // i === length → tela de conclusão
  renderGym();
  const ov = document.getElementById('gym-ov'); if (ov) ov.scrollTop = 0;
}
function _gymFmtLast(series, timed, unit) {
  const s = (series || []).filter(x => x && (x.reps || x.load));
  if (!s.length) return '';
  return s.map(x => (x.reps || '—') + (timed ? 's' : '') + (!timed && x.load ? ' × ' + x.load : '')).join(' · ') + (timed ? '' : ' ' + unit);
}
function _gymNum(v) { const m = String(v == null ? '' : v).replace(',', '.').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; }
// Valores propostos para a série: o que já foi digitado, senão a meta, senão a última vez.
function _gymSetValues(v, si) {
  const sk = 'wos_' + v.exKey + '_s' + si;
  const d = (_gym.draft[sk]) || {}, sd = (D.seriesData || {})[sk] || {};
  const lastS = (v.last || [])[si] || (v.last || [])[0] || {};
  const reps = d.reps != null ? d.reps : (_gymNum(sd.reps) != null ? _gymNum(sd.reps) : (v.rx ? v.rx.repsTarget : (_gymNum(lastS.reps) != null ? _gymNum(lastS.reps) : (_gymNum(v.ex.reps) || 10))));
  const load = d.load != null ? d.load : (_gymNum(sd.load) != null ? _gymNum(sd.load) : (v.rx && v.rx.load != null ? v.rx.load : _gymNum(lastS.load)));
  return { sk, reps, load };
}
function gymStep(field, dir) {
  const sess = _gymSess(); if (!sess || !_gym) return;
  const v = sessionExView(sess, _gym.i); if (!v) return;
  const si = Math.min(v.setsDone, v.nSets - 1);
  const cur = _gymSetValues(v, si);
  const d = _gym.draft[cur.sk] = _gym.draft[cur.sk] || {};
  if (field === 'reps') d.reps = Math.max(0, (cur.reps || 0) + dir * (v.timed ? 5 : 1));
  else { const base = cur.load == null ? 0 : cur.load; d.load = Math.max(0, Math.round((base + dir * progStep(base, loadUnit())) * 100) / 100); }
  renderGym();
}
function gymEdit(field, val) {
  const sess = _gymSess(); if (!sess || !_gym) return;
  const v = sessionExView(sess, _gym.i); if (!v) return;
  const si = Math.min(v.setsDone, v.nSets - 1);
  const sk = 'wos_' + v.exKey + '_s' + si;
  const n = _gymNum(val);
  (_gym.draft[sk] = _gym.draft[sk] || {})[field] = n == null ? (field === 'reps' ? 0 : null) : Math.max(0, n);
}
// 1 toque: grava a série, inicia o descanso e passa para a próxima.
function gymSetDone() {
  const sess = _gymSess(); if (!sess || !_gym) return;
  const v = sessionExView(sess, _gym.i); if (!v || v.cardio || v.setsDone >= v.nSets) return;
  const si = v.setsDone;
  const cur = _gymSetValues(v, si);
  const lastSetOfAll = si === v.nSets - 1 && _gym.i === sess.exercises.length - 1;
  woSeriesDone(cur.sk, v.exKey, si, v.nSets, true, { reps: cur.reps, load: v.timed ? '' : (cur.load == null ? '' : cur.load) });
  delete _gym.draft[cur.sk];
  if (!lastSetOfAll) startRestTimer((v.kind === 'cu' ? 'cu_' : 'wo_') + v.exKey + '_' + si, v.restSecs || 90);
  renderGym();
}
function gymUndoSet() {
  const sess = _gymSess(); if (!sess || !_gym) return;
  const v = sessionExView(sess, _gym.i); if (!v || v.setsDone < 1) return;
  const si = v.setsDone - 1, sk = 'wos_' + v.exKey + '_s' + si;
  const sd = (D.seriesData || {})[sk] || {};
  woSeriesDone(sk, v.exKey, si, v.nSets, true, { reps: sd.reps || '', load: sd.load || '' });   // alterna para "não feita"
  stopRestTimer();
  renderGym();
}
// Bloco de minutos (Zona 2 dentro do treino): marca feito e registra na stamina uma vez só.
function gymToggleCardio() {
  const sess = _gymSess(); if (!sess || !_gym) return;
  const v = sessionExView(sess, _gym.i); if (!v || !v.cardio) return;
  D.exChecked = D.exChecked || {};
  if (D.exDay !== TODAY && !Object.keys(D.exChecked).length) D.exDay = TODAY;
  if (D.exChecked[v.exKey]) delete D.exChecked[v.exKey];
  else {
    D.exChecked[v.exKey] = true;
    const gk = 'cardio_' + v.exKey + '_' + TODAY;
    D.cardioLoggedKeys = D.cardioLoggedKeys || {};
    if (!D.cardioLoggedKeys[gk] && cardioTodayMins() === 0) {
      D.cardioLoggedKeys[gk] = true;
      const mm = parseInt((String(v.ex.reps).match(/(\d+)\s*min/i) || [])[1], 10) || STAMINA_MIN;
      logCardio('Zona 2 (no treino)', sess.minimal ? STAMINA_MINIMAL : Math.min(mm, cardioGoal()), 'z2');
    }
  }
  save(); renderGym();
}
function gymRir(nameEnc, val, btn) { rateRir(nameEnc, val, btn); }
async function gymFinish() {
  const sess = _gymSess(); if (!sess) { closeGym(); return; }
  const before = (D.workoutHistory || []).length;
  if (sess.src === 'plan') await logSession(sess.day);
  else await logCustomSession(sess.id);
  if ((D.workoutHistory || []).length > before) { stopRestTimer(); closeGym(); }
  else if (_gym) renderGym();       // escolheu continuar treinando
}

function renderGym() {
  const ov = document.getElementById('gym-ov'); if (!ov || !_gym) return;
  const sess = _gymSess();
  if (!sess) { closeGym(); return; }
  const n = sess.exercises.length;
  if (_gym.i > n) _gym.i = n;
  const pr = sessionProgress(sess);
  const unit = loadUnit();
  const top = `<header class="gym-top">
      <button type="button" class="gym-x" onclick="closeGym()" aria-label="Sair do Modo Academia">✕</button>
      <div class="gym-ttl"><strong>${esc(sess.name || 'Treino')}</strong><span>${sess.minimal ? 'Versão mínima · ' : ''}${esc(Math.min(_gym.i + 1, n))} de ${esc(n)}</span></div>
      <div class="gym-pct" aria-hidden="true">${esc(pr.pct)}%</div>
    </header>
    <div class="gym-prog" role="progressbar" aria-label="Progresso da sessão" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${esc(pr.pct)}"><div style="width:${esc(pr.pct)}%"></div></div>`;

  if (_gym.i >= n) {                                    // conclusão
    const all = pr.done >= n;
    ov.innerHTML = top + `<main class="gym-main gym-end">
        <div class="gym-eye">${all ? 'SESSÃO COMPLETA' : 'ENCERRAR POR AQUI?'}</div>
        <h2 class="gym-name">${esc(pr.done)} de ${esc(n)} exercícios</h2>
        <p class="gym-why">${all ? 'Tudo feito. Registre a sessão para a progressão contar.' : 'Parar antes do fim não é falha. O que você fez fica salvo e a próxima sessão repete a meta.'}</p>
        <button type="button" class="gym-big" onclick="gymFinish()">${all ? 'CONCLUIR TREINO' : 'ENCERRAR E SALVAR'}</button>
        <button type="button" class="gym-sec" onclick="gymGo(-1)">‹ Voltar ao treino</button>
      </main>`;
    return;
  }

  const v = sessionExView(sess, _gym.i);
  const enc = encodeURIComponent(v.ex.name);
  const lastTxt = _gymFmtLast(v.last, v.timed, unit);
  const metaTxt = v.cardio ? v.ex.reps : (v.rx ? rxTargetText(v.rx) : (v.nSets + '×' + v.ex.reps));
  const why = v.cardio ? (v.ex.notes || '') : (v.rx ? v.rx.why : '');
  let body;
  if (v.cardio) {
    body = `<div class="gym-set"><div class="gym-setn">${esc(v.ex.reps)}</div>
        <p class="gym-cue">${esc(v.ex.notes || 'Ritmo em que dá para conversar.')}</p></div>
      ${typeof staminaRunning === 'function' && !staminaRunning() && !v.done ? `<button type="button" class="gym-sec" onclick="startStaminaTimer(${jsVal(sess.minimal ? STAMINA_MINIMAL : cardioGoal())},'z2','Zona 2');renderGym()">▶ Cronômetro de ${esc(sess.minimal ? STAMINA_MINIMAL : cardioGoal())} min</button>` : ''}
      ${typeof staminaRunning === 'function' && staminaRunning() ? `<div class="gym-run" role="timer"><span data-stamina-clock>0:00</span><button type="button" class="gym-sec" onclick="stopStaminaTimer();gymAfterStamina()">Encerrar e salvar</button></div>` : ''}
      <button type="button" class="gym-big${v.done ? ' done' : ''}" aria-pressed="${v.done ? 'true' : 'false'}" onclick="gymToggleCardio()">${v.done ? '✓ FEITO (toque para desfazer)' : '✓ MARCAR COMO FEITO'}</button>`;
  } else if (v.done) {
    const cur = (D.effortByName || {})[exNameNorm(v.ex.name)];
    const fresh = cur && (Date.now() - (cur.ts || 0)) < 12 * 3600000;
    const curV = fresh ? (cur.pain ? 'pain' : (cur.rir != null ? String(Math.min(3, cur.rir)) : '')) : '';
    body = `<div class="gym-set done"><div class="gym-setn">✓ ${esc(v.nSets)} de ${esc(v.nSets)} séries</div></div>
      <div class="gym-rir" role="group" aria-label="Quantas repetições sobraram na última série">
        <div class="gym-rir-q">Quantas reps sobraram na última série?</div>
        <div class="gym-rir-row">${RIR_OPTS.map(o => `<button type="button" class="rir-btn gym-rirb${curV === o.v ? ' on' : ''}${o.v === 'pain' ? ' pain' : ''}" aria-pressed="${curV === o.v ? 'true' : 'false'}" onclick="gymRir(${jsArg(enc)},${jsArg(o.v)},this)"><strong>${esc(o.l)}</strong><small>${esc(o.s)}</small></button>`).join('')}</div>
      </div>
      <button type="button" class="gym-big" onclick="gymGo(1)">${_gym.i === n - 1 ? 'FECHAR A SESSÃO ›' : 'PRÓXIMO EXERCÍCIO ›'}</button>
      <button type="button" class="gym-sec" onclick="gymUndoSet()">Desfazer a última série</button>`;
  } else {
    const si = v.setsDone, cur = _gymSetValues(v, si);
    const stepper = (field, label, val, unitTxt) => `<div class="gym-stp">
        <div class="gym-stp-l" id="gym-l-${field}">${esc(label)}</div>
        <div class="gym-stp-r">
          <button type="button" class="gym-pm" onclick="gymStep(${jsArg(field)},-1)" aria-label="Diminuir ${esc(label)}">−</button>
          <input class="gym-val" type="text" inputmode="decimal" aria-labelledby="gym-l-${field}" value="${esc(val == null ? '' : val)}" placeholder="—" onchange="gymEdit(${jsArg(field)},this.value)">
          <button type="button" class="gym-pm" onclick="gymStep(${jsArg(field)},1)" aria-label="Aumentar ${esc(label)}">+</button>
        </div>${unitTxt ? `<div class="gym-stp-u">${esc(unitTxt)}</div>` : ''}
      </div>`;
    body = `<div class="gym-set"><div class="gym-setn">SÉRIE ${esc(si + 1)} <span>de ${esc(v.nSets)}</span></div>
        <div class="gym-dots" aria-hidden="true">${Array.from({ length: v.nSets }, (_, k) => `<i class="${k < si ? 'on' : k === si ? 'cur' : ''}"></i>`).join('')}</div></div>
      ${stepper('reps', v.timed ? 'Segundos' : 'Repetições', cur.reps, '')}
      ${v.timed ? '' : stepper('load', 'Carga', cur.load, unit)}
      <button type="button" class="gym-big" onclick="gymSetDone()">✓ SÉRIE FEITA${si < v.nSets - 1 || _gym.i < n - 1 ? ' · descanso ' + esc(v.restSecs >= 60 ? Math.floor(v.restSecs / 60) + ' min' + (v.restSecs % 60 ? ' ' + (v.restSecs % 60) + ' s' : '') : v.restSecs + ' s') : ''}</button>
      ${si > 0 ? '<button type="button" class="gym-sec" onclick="gymUndoSet()">Desfazer a última série</button>' : ''}`;
  }
  ov.innerHTML = top + `<main class="gym-main">
      ${v.block ? limitBannerHTML(v.ex.name, v.kind, v.exKey) : ''}
      <div class="gym-eye">${v.ex._substituted ? 'SUBSTITUTO DE ' + esc(v.ex._origName) : 'EXERCÍCIO ' + esc(_gym.i + 1)}</div>
      <h2 class="gym-name">${esc(v.ex.name)}</h2>
      <div class="gym-facts">
        <div class="gym-fact"><small>ÚLTIMA VEZ</small><span>${esc(lastTxt || 'primeira vez')}</span></div>
        <div class="gym-fact hi"><small>META DE HOJE</small><span>${esc(metaTxt)}</span></div>
      </div>
      ${why ? `<p class="gym-why">${esc(why)}</p>` : ''}
      ${body}
      ${!v.cardio && v.ex.notes ? `<details class="gym-det"><summary>Como fazer</summary><p>${esc(v.ex.notes)}</p></details>` : ''}
      <p class="gym-stop">${esc(STOP_SIGNS_TEXT)}</p>
    </main>
    <footer class="gym-nav">
      <button type="button" onclick="gymGo(-1)"${_gym.i === 0 ? ' disabled' : ''} aria-label="Exercício anterior">‹ Anterior</button>
      <button type="button" onclick="openAlternatives(${jsArg(v.orig.name)},${jsArg(v.kind)},${jsArg(v.exKey)})">Trocar</button>
      <button type="button" onclick="openSkipModal('exercise',${jsArg(v.ex.name)},${jsArg(v.kind)},${jsArg(v.exKey)})">Hoje não dá</button>
      <button type="button" onclick="gymGo(1)" aria-label="Próximo exercício">Próximo ›</button>
    </footer>`;
  if (typeof _paintStamina === 'function') _paintStamina();
}
function gymAfterStamina() { const sess = _gymSess(); if (!sess || !_gym) return; const v = sessionExView(sess, _gym.i); if (v && v.cardio && !v.done) { D.exChecked = D.exChecked || {}; D.exChecked[v.exKey] = true; D.cardioLoggedKeys = D.cardioLoggedKeys || {}; D.cardioLoggedKeys['cardio_' + v.exKey + '_' + TODAY] = true; save(); } renderGym(); }
