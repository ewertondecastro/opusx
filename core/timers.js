'use strict';
// ══════════════════════════════════════════════════════════════
// TIMERS POR RELÓGIO (descanso e stamina)
// Nenhum timer conta "ticks": todos guardam o instante de início ou de fim e recalculam com
// Date.now(). Assim o tempo continua certo quando o iOS congela a aba em segundo plano ou a
// tela apaga. Ao voltar (visibilitychange) a tela é redesenhada na hora.
//   · descanso: um só por vez; iniciar outro limpa o anterior
//   · stamina: o início fica salvo no estado (D.staminaRun), então sobrevive a recarregar o app;
//     encerrar antes da meta salva os minutos feitos
//   · aviso sonoro opcional pela Web Audio API (navigator.vibrate não existe no iOS)
// ══════════════════════════════════════════════════════════════

// ── parte pura (testada no Node) ──
function timerLeftMs(endAt, now) { return Math.max(0, Number(endAt) - Number(now)); }
function timerElapsedMs(startAt, now) { return Math.max(0, Number(now) - Number(startAt)); }
function timerClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0');
}
function timerClockUp(ms) {   // tempo decorrido: arredonda para baixo
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0');
}
// Minutos a registrar quando a stamina é encerrada: os minutos inteiros feitos (30 s ou mais contam o minuto).
const STAMINA_RUN_MAX_MIN = 180;
function partialMinutes(startAt, now) {
  const m = Math.round(timerElapsedMs(startAt, now) / 60000);
  return Math.max(0, Math.min(STAMINA_RUN_MAX_MIN, m));
}
// Estado de um descanso num instante: { left, pct, done }
function restState(rest, now) {
  if (!rest || !rest.endAt) return null;
  const left = timerLeftMs(rest.endAt, now), total = Math.max(1, rest.totalMs || 1);
  return { left, pct: Math.max(0, Math.min(100, Math.round(left / total * 100))), done: left <= 0 };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { timerLeftMs, timerElapsedMs, timerClock, timerClockUp, partialMinutes, restState, STAMINA_RUN_MAX_MIN };
}

// ── som ──
let _audioCtx = null;
function timerSoundOn() { return !(typeof D !== 'undefined' && D && D.timerSound === false); }
// Chamado dentro de um toque do usuário: destrava o áudio no iOS para o aviso tocar depois.
function timerAudioUnlock() {
  if (!timerSoundOn()) return;
  try {
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    if (!_audioCtx) _audioCtx = new AC();
    if (_audioCtx.state === 'suspended' && _audioCtx.resume) _audioCtx.resume();
  } catch (e) {}
}
function timerBeep(times) {
  try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  if (!timerSoundOn() || !_audioCtx) return;
  try {
    const t0 = _audioCtx.currentTime;
    for (let i = 0; i < (times || 2); i++) {
      const o = _audioCtx.createOscillator(), g = _audioCtx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.28);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.28 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.28 + 0.2);
      o.connect(g); g.connect(_audioCtx.destination);
      o.start(t0 + i * 0.28); o.stop(t0 + i * 0.28 + 0.22);
    }
  } catch (e) {}
}
function toggleTimerSound() {
  D.timerSound = !timerSoundOn(); save();
  if (D.timerSound) { timerAudioUnlock(); timerBeep(1); }
  toast(D.timerSound ? 'Aviso sonoro ligado' : 'Aviso sonoro desligado');
  _paintRest(); if (typeof renderStamina === 'function') renderStamina();
}

// ── descanso ──
let _rest = null;          // { ck, endAt, totalMs, fired }
let _timerTick = null;     // um único intervalo para todos os timers
function _ensureTick() {
  if (_timerTick) return;
  _timerTick = setInterval(_timersPaint, 250);
}
function _maybeStopTick() {
  if (_timerTick && !_rest && !staminaRunning()) { clearInterval(_timerTick); _timerTick = null; }
}
function restRunning() { return !!(_rest && !_rest.fired); }
function startRestTimer(ck, seconds) {
  const secs = Math.max(5, Math.min(900, parseInt(seconds, 10) || 90));
  _clearRestDom();
  timerAudioUnlock();
  _rest = { ck: String(ck || ''), endAt: Date.now() + secs * 1000, totalMs: secs * 1000, fired: false };
  _ensureTick(); _paintRest();
}
function stopRestTimer() { _clearRestDom(); _rest = null; _paintRest(); _maybeStopTick(); }
function addRestTime(secs) { if (!_rest || _rest.fired) return; _rest.endAt += secs * 1000; _rest.totalMs += secs * 1000; _paintRest(); }
function _clearRestDom() {
  if (!_rest) return;
  const w = document.getElementById('timer-' + _rest.ck); if (w) w.classList.remove('show');
}
function _paintRest() {
  if (typeof document === 'undefined') return;
  let bar = document.getElementById('rest-float');
  if (!_rest) { if (bar) bar.classList.remove('show'); return; }
  const st = restState(_rest, Date.now());
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'rest-float'; bar.setAttribute('role', 'timer'); bar.setAttribute('aria-live', 'off');
    bar.innerHTML = '<div class="rf-fill" id="rest-float-fill"></div><div class="rf-row">' +
      '<div class="rf-lbl">DESCANSO</div><div class="rf-num" id="rest-float-num">0:00</div>' +
      '<button type="button" class="rf-btn" onclick="addRestTime(15)" aria-label="Mais 15 segundos de descanso">+15s</button>' +
      '<button type="button" class="rf-btn" id="rest-float-snd" onclick="toggleTimerSound()" aria-label="Ligar ou desligar o aviso sonoro">🔔</button>' +
      '<button type="button" class="rf-btn rf-x" onclick="stopRestTimer()" aria-label="Encerrar o descanso">Pular</button></div>';
    document.body.appendChild(bar);
  }
  bar.classList.add('show');
  bar.classList.toggle('done', st.done);
  const num = document.getElementById('rest-float-num'); if (num) num.textContent = st.done ? 'Vai!' : timerClock(st.left);
  const fill = document.getElementById('rest-float-fill'); if (fill) fill.style.width = st.pct + '%';
  const snd = document.getElementById('rest-float-snd'); if (snd) { snd.textContent = timerSoundOn() ? '🔔' : '🔕'; snd.setAttribute('aria-pressed', timerSoundOn() ? 'true' : 'false'); }
  // contador dentro da lista (procurado pelo id a cada pintura: nunca fica preso a um elemento antigo)
  const w = document.getElementById('timer-' + _rest.ck);
  if (w) {
    w.classList.add('show');
    const n = document.getElementById('timer-num-' + _rest.ck); if (n) n.textContent = st.done ? '✓' : timerClock(st.left);
    const b = document.getElementById('timer-bar-' + _rest.ck); if (b) { b.style.transition = 'none'; b.style.width = st.pct + '%'; }
  }
  if (st.done && !_rest.fired) {
    _rest.fired = true;
    timerBeep(2);
    toast((typeof lang !== 'undefined' && lang !== 'pt') ? 'Rest done. Next set.' : 'Descanso acabou. Próxima série.');
    const mine = _rest;
    setTimeout(() => { if (_rest === mine) stopRestTimer(); }, 4000);
  }
}

// ── stamina (cronômetro crescente com meta) ──
function staminaRunning() { return !!(typeof D !== 'undefined' && D && D.staminaRun && D.staminaRun.startAt); }
function startStaminaTimer(goalMin, kind, type) {
  if (staminaRunning()) return;
  timerAudioUnlock();
  D.staminaRun = { startAt: Date.now(), goal: Math.max(1, parseInt(goalMin, 10) || 20), kind: kind === 'cond' ? 'cond' : 'z2', type: type || 'Zona 2', date: TODAY, beeped: false };
  save(); _ensureTick(); _paintStamina();
  if (typeof renderStamina === 'function') renderStamina();
}
// Encerra e registra os minutos feitos, mesmo antes da meta. Menos de 1 minuto não registra nada.
function stopStaminaTimer(discard) {
  const run = D.staminaRun; if (!run) return 0;
  const mins = discard ? 0 : partialMinutes(run.startAt, Date.now());
  D.staminaRun = null;
  if (mins >= 1 && typeof logCardio === 'function') logCardio(run.type, mins, run.kind, run.date);
  else save();
  _maybeStopTick();
  if (typeof renderStamina === 'function') renderStamina();
  if (!discard) toast(mins >= 1 ? (mins + ' min registrados' + (mins < run.goal ? '. Parcial também conta.' : ' ✓')) : 'Menos de 1 minuto: nada foi registrado');
  return mins;
}
function _paintStamina() {
  if (typeof document === 'undefined' || !staminaRunning()) return;
  const run = D.staminaRun, now = Date.now();
  const el = timerElapsedMs(run.startAt, now), goalMs = run.goal * 60000;
  document.querySelectorAll('[data-stamina-clock]').forEach(n => { n.textContent = timerClockUp(el); });
  document.querySelectorAll('[data-stamina-bar]').forEach(n => { n.style.width = Math.min(100, Math.round(el / goalMs * 100)) + '%'; });
  if (el >= goalMs && !run.beeped) {
    run.beeped = true; save();
    timerBeep(3);
    toast('Meta de ' + run.goal + ' min batida. Encerre quando parar.');
    if (typeof renderStamina === 'function') renderStamina();
  }
  if (el >= STAMINA_RUN_MAX_MIN * 60000) stopStaminaTimer();     // esquecido ligado: fecha no teto
}

function _timersPaint() { if (_rest) _paintRest(); if (staminaRunning()) _paintStamina(); _maybeStopTick(); }
// Voltou do segundo plano: recalcula tudo pelo relógio na hora.
function timersResume() { if (_rest || staminaRunning()) { _ensureTick(); _timersPaint(); } }
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) timersResume(); });
  if (typeof window !== 'undefined') window.addEventListener('pageshow', timersResume);
}

// Há treino em andamento? Usado para não interromper com o aviso de atualização.
function workoutActive() {
  if (typeof D === 'undefined' || !D) return false;
  if (restRunning() || staminaRunning()) return true;
  if (typeof gymOpen === 'function' && gymOpen()) return true;
  if (D.exDay === TODAY) {
    let t = 0; const sd = D.seriesData || {};
    for (const k of Object.keys(sd)) { const ts = sd[k] && sd[k].ts; if (ts > t) t = ts; }
    if (t && Date.now() - t < 30 * 60000) return true;
  }
  return false;
}
