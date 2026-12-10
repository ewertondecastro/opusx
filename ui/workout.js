'use strict';
// ══════════════════════════════════
// WORKOUT UI
// ══════════════════════════════════
function getTodayKey() {
  const jsDay = new Date().getDay(); // 0=Sun
  return DAY_ORDER[JS_TO_PLAN[jsDay]];
}

function buildWorkoutUI() {
  if(typeof renderWoGoalStrip==='function') renderWoGoalStrip();
  if(typeof renderDeloadCard==='function') renderDeloadCard();
  const plan = WORKOUT_PLAN[lang] || WORKOUT_PLAN.pt;
  const tabsEl = document.getElementById('day-tabs');
  const sessionsEl = document.getElementById('workout-sessions');
  if(!tabsEl||!sessionsEl) return;

  const todayKey = getTodayKey();
  tabsEl.innerHTML = '';
  sessionsEl.innerHTML = '';

  DAY_ORDER.forEach((key, idx) => {
    const session = plan[key];
    const isToday = key === todayKey;
    const typeClass = session.type==='cardio'?' cardio':session.type==='rest'?' rest':'';
    tabsEl.innerHTML += `<div class="day-tab${esc(typeClass)}${esc(isToday?' on':'')}" onclick="switchWorkoutDay(${jsArg(key)})">${esc(session.label)}</div>`;
    sessionsEl.innerHTML += buildSessionHTML(key, session, idx);
  });

  // Show today's session
  switchWorkoutDay(todayKey);

  // Restore custom plan toggle state
  if(D.customPlan && D.customPlan.active){
    switchPlanMode('custom');
  }
  // Treino montado por grupo (se houver)
  if(typeof renderQuickWorkout==='function') renderQuickWorkout();
  if(typeof renderTodayHero==='function') renderTodayHero();
  if(typeof renderReadiness==='function') renderReadiness();
  if(typeof renderCardioToday==='function') renderCardioToday();
  if(typeof renderRecovery==='function') renderRecovery();
}

function switchWorkoutDay(key) {
  const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
  document.querySelectorAll('.workout-session').forEach(s=>s.classList.remove('on'));
  document.querySelectorAll('.day-tab').forEach((t,i)=>{t.classList.toggle('on',DAY_ORDER[i]===key);});
  const sess = document.getElementById('ws-'+key);
  if(sess) sess.classList.add('on');
}

function parseRestSecs(rest) {
  if(!rest) return 90;
  const m = rest.match(/(\d+)\s*m(?:in)?/i), s = rest.match(/(\d+)\s*s/i);
  return (m?parseInt(m[1])*60:0)+(s?parseInt(s[1]):0) || 90;
}

// Returns true if exercise is timed (prancha, isometric, etc.) — no load, just seconds
function isTimedEx(ex) {
  return /\d+s/.test(ex.reps) || /prancha|isométrica|isometrica/i.test(ex.name);
}

function buildSessionHTML(key, session, idx) {
  if(session.type==='rest') {
    return `<div class="workout-session" id="ws-${esc(key)}">
      <div class="card" style="margin-top:14px;text-align:center">
        <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;color:var(--green);margin-bottom:8px">${esc(session.title)}</div>
        <div style="font-size:14px;color:var(--mid)">${esc(lang==='pt'?'Caminhada leve, alongamento ou descanso total. O crescimento acontece aqui.':'Light walk, stretching or full rest. Growth happens here.')}</div>
      </div>
    </div>`;
  }

  const NSERIES = 3;
  const exercises = (session.exercises||[]);
  const checked = D.exChecked||{};

  // exercise done = all series checked OR exercise-level checked
  const doneCount = exercises.filter((_,i)=>{
    const ek = key+'_ex_'+i;
    return !!checked[ek] || Array.from({length:NSERIES},(_,s)=>!!checked['wos_'+ek+'_s'+s]).every(Boolean);
  }).length;
  const progPct = exercises.length?Math.round(doneCount/exercises.length*100):0;

  const exHTML = exercises.map((origEx,i)=>{
    const exKey = key+'_ex_'+i;
    // Apply workout tab substitution if any
    const woSub = (D.exSub||{})['wo_'+exKey];
    const ex = woSub ? {
      ...origEx,
      name: woSub.name,
      yt: encodeURIComponent(woSub.name+' execução técnica'),
      notes: woSub.detail || origEx.notes,
      _substituted: true,
      _origName: origEx.name,
    } : origEx;
    window._exKeyName = window._exKeyName || {}; window._exKeyName[exKey] = ex.name;
    window._exMeta = window._exMeta || {};
    window._exMeta[exKey] = { name:ex.name, sets:ex.sets, reps:ex.reps, notes:ex.notes||'', siblings:(exercises||[]).map(e=>e.name+' '+e.sets+'×'+e.reps) };
    const exAllDone = Array.from({length:NSERIES},(_,s)=>!!checked['wos_'+exKey+'_s'+s]).every(Boolean);
    const exDone = !!checked[exKey] || exAllDone;
    const fbKey = key+'_'+i+'_fb';
    const fb = (D.exFeedback||{})[fbKey]||'';
    const isExpanded = !!(D.woExpand||{})[exKey];
    const restSecs = parseRestSecs(ex.rest);
    const isTimed = isTimedEx(ex);
    // 📈 prescrição de hoje (dupla progressão) — plano pronto tem 3 séries fixas
    const rx = (typeof prescribe==='function') ? prescribe(ex.name, ex, {fixedSets:NSERIES}) : null;
    if(rx) window._exMeta[exKey].target = rxShort(rx)+' — '+rx.why;

    // Last session reference: per-series history → woExLoad → carga por NOME (qualquer aba)
    const histKey = 'load_wo_'+exKey;
    const loadHistory = (D.loadHistory||{})[histKey]||[];
    const lastSeries = (loadHistory.length ? loadHistory[loadHistory.length-1]?.series : null) || lastLoadByName(ex.name);
    const legacyLast = ((D.woExLoad||{})[exKey]||[])[0];

    const lastBadge = (()=>{
      if(lastSeries) {
        const parts = lastSeries.filter(Boolean).map((s,si)=>`S${si+1}:${s.reps?s.reps+'×':''}${s.load||'—'}`);
        return parts.length ? '↑ '+parts.join(' · ') : '';
      }
      if(legacyLast) return '↑ '+(legacyLast.reps?legacyLast.reps+'× ':'')+(legacyLast.load||'—');
      return '';
    })();

    // Per-series rows
    const seriesRows = Array.from({length:NSERIES},(_,s)=>{
      const sk = 'wos_'+exKey+'_s'+s;
      const sdone = !!checked[sk];
      const sd = (D.seriesData||{})[sk]||{};
      const refReps = (rx && rx.repsTarget) ? String(rx.repsTarget) : (lastSeries?.[s]?.reps || (s===0&&legacyLast?.reps)||'');
      const refLoad = (rx && rx.load!=null) ? String(rx.load) : (lastSeries?.[s]?.load || (s===0&&legacyLast?.load)||'');
      const ck = 'wo_'+exKey+'_'+s; // timer key
      // Pre-fill with previous session values if no current session data
      const fillReps = sd.reps || refReps || '';
      const fillLoad = sd.load || refLoad || '';
      const repsHasRef = !sd.reps && refReps;
      const loadHasRef = !sd.load && refLoad;

      return `<div id="srow-${esc(sk)}" style="display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--bdr);background:${esc(sdone?'rgba(82,168,120,.06)':'')}">
        <div style="display:flex;flex-direction:column;align-items:center;gap:3px;flex-shrink:0;width:32px">
          <span style="font-size:10px;color:var(--dim);font-weight:700;letter-spacing:.5px">S${esc(s+1)}</span>
          <div id="wochk-${esc(sk)}" onclick="woSeriesDone(${jsArg(sk)},${jsArg(exKey)},${jsVal(s)},${jsVal(NSERIES)})" style="width:26px;height:26px;border-radius:6px;border:1.5px solid ${esc(sdone?'var(--green)':'var(--bdr2)')};background:${esc(sdone?'var(--green)':'transparent')};display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .2s;flex-shrink:0">
            <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:#fff;fill:none;stroke-width:2.5;stroke-linecap:round;display:${esc(sdone?'block':'none')}"><polyline points="20 6 9 17 4 12"/></svg>
          </div>
        </div>
        <div style="flex:1;min-width:0">
          <div style="font-size:9px;color:var(--dim);font-weight:700;letter-spacing:1px;margin-bottom:3px">${esc(isTimed?'TEMPO (seg)':'REPS')}</div>
          <div style="position:relative">
            <input type="number" inputmode="numeric" id="woreps-${esc(sk)}"
              placeholder="${esc(isTimed?'seg':ex.reps.split(/[-–]/)[0].trim()||'10')}" value="${esc(fillReps)}"
              style="width:${esc(isTimed?'80px':'56px')};background:var(--s2);border:1px solid ${esc(repsHasRef?'rgba(201,169,110,.35)':'var(--bdr)')};color:${esc(repsHasRef?'var(--gold)':'var(--text)')};font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center"
              onfocus="this.style.borderColor='var(--gold)';this.style.color='var(--text)'" onblur="this.style.borderColor='var(--bdr)'"
              onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(exKey)})">
          </div>
        </div>
        ${isTimed ? '' : `<div style="flex:1;min-width:0">
          <div style="font-size:9px;color:var(--dim);font-weight:700;letter-spacing:1px;margin-bottom:3px">CARGA</div>
          <div style="position:relative">
            <input type="text" inputmode="decimal" id="woload-${esc(sk)}"
              placeholder="lbs" value="${esc(fillLoad)}"
              style="width:64px;background:var(--s2);border:1px solid ${esc(loadHasRef?'rgba(201,169,110,.35)':'var(--bdr)')};color:var(--gold);font-family:'Bebas Neue',sans-serif;font-size:20px;padding:6px 8px;border-radius:6px;outline:none;text-align:center"
              onfocus="this.style.borderColor='var(--gold)'" onblur="this.style.borderColor='var(--bdr)'"
              onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(exKey)})">
          </div>
        </div>`}
        <button onclick="woSeriesDone(${jsArg(sk)},${jsArg(exKey)},${jsVal(s)},${jsVal(NSERIES)},true);startRestTimer(${jsArg(ck)},${jsVal(restSecs)})"
          style="padding:8px 10px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:10px;font-weight:700;cursor:pointer;flex-shrink:0;white-space:nowrap">
          ✓ ${esc(restSecs>=60?Math.floor(restSecs/60)+'m':restSecs+'s')}
        </button>
      </div>
      <div class="rest-timer-wrap" id="timer-${esc(ck)}">
        <div class="rest-timer-num" id="timer-num-${esc(ck)}">${esc(restSecs)}</div>
        <div class="rest-timer-bar"><div class="rest-timer-fill" id="timer-bar-${esc(ck)}" style="width:100%"></div></div>
        <button class="btn-start-rest" onclick="startRestTimer(${jsArg(ck)},${jsVal(restSecs)})">RESET</button>
        <button class="btn-start-rest" onclick="stopRestTimer(${jsArg(ck)})" style="background:var(--s2);color:var(--mid);border:1px solid var(--bdr)">✕</button>
      </div>`;
    }).join('');

    return `<div class="ex-row${esc(exDone?' done-ex':'')}" id="exrow-${esc(exKey)}">
      <div class="ex-top" style="cursor:pointer" onclick="toggleWoExpand(${jsArg(exKey)})">
        <div class="ex-checkbox${esc(exDone?' done':'')}" onclick="event.stopPropagation();toggleExCheck(${jsArg(exKey)},this,${jsArg('exrow-'+exKey)})">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        ${exThumb(ex.name)}
        <div class="ex-info">
          <div class="ex-name">${esc(ex.name)}${ex._substituted?` <span style="color:var(--gold);font-size:10px;font-weight:700;letter-spacing:.5px">↔ SUB</span>`:''}</div>
          <div class="ex-detail">${esc(ex.sets)}×${esc(ex.reps)} · ${esc(ex.rest)}${(!isTimed&&!rx)?' · <span style="color:var(--gold)">'+esc(ex.load)+'</span>':''}</div>
          ${rx?`<div style="margin-top:3px;font-size:11px;font-weight:800;color:${esc((RX_STYLE[rx.action]||{}).color||'var(--gold)')}">${esc(rxShort(rx))}</div>`:''}
          ${lastBadge?`<div style="margin-top:2px;font-size:11px;color:var(--dim)">${esc(lastBadge)}</div>`:''}
        </div>
        <div class="ex-actions" onclick="event.stopPropagation()">
          <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${esc(ex.yt)}" target="_blank">
            <svg viewBox="0 0 24 24"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>
            YT
          </a>
          <div class="ex-yt-btn" onclick="openAlternatives(${jsArg((ex._substituted?ex._origName:ex.name))},'wo',${jsArg(exKey)})" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer">ALT</div>
          <div class="ex-yt-btn" onclick="askExercise(${jsArg(exKey)})" style="background:rgba(82,137,201,.14);border-color:rgba(82,137,201,.3);color:var(--blue);cursor:pointer" title="Perguntar à IA sobre este exercício">🤖</div>
          <div class="ex-expand-btn" id="woexp-btn-${esc(exKey)}">${esc(isExpanded?'−':'+')}</div>
        </div>
      </div>
      <div id="woexp-${esc(exKey)}" style="display:${esc(isExpanded?'block':'none')}">
        ${rx ? rxBoxHTML(rx, ex, exKey, `openAlternatives(${jsArg(ex._substituted?ex._origName:ex.name)},'wo',${jsArg(exKey)})`) : ''}
        ${warmupHint((rx&&rx.load!=null) ? rx.load : ((!isTimed&&ex.load) ? ex.load : (lastSeries&&lastSeries[0]&&lastSeries[0].load)))}
        <div style="background:var(--s1);border-top:1px solid var(--bdr)">${seriesRows}</div>
        <div style="padding:10px 14px;border-top:1px solid var(--bdr)">
          <div class="ex-notes"><strong>${esc(lang==='pt'?'EXECUÇÃO':'EXECUTION')}</strong>${esc(ex.notes)}</div>
          <textarea class="ex-feedback-input" id="fb-${esc(fbKey)}" placeholder="${esc(tr('feedback_ph'))}">${esc(fb)}</textarea>
          <button class="ex-feedback-save" onclick="saveExFeedback(${jsArg(fbKey)})">${esc(lang==='pt'?'SALVAR':'SAVE')}</button>
          <div style="clear:both;margin-top:8px"></div>
          ${exPrefControl(ex.name)}
          <button onclick="openSkipModal('exercise',${jsArg(ex.name)})" style="width:100%;padding:9px;background:transparent;border:1px dashed var(--bdr2);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer;margin-top:6px">😮‍💨 Não vou fazer esse exercício</button>
        </div>
      </div>
    </div>`;
  }).join('');

  const sfKey = key+'_session_fb';
  const sf = (D.sessionFeedback||{})[sfKey]||'';

  return `<div class="workout-session" id="ws-${esc(key)}">
    <div class="session-header">
      <div>
        <div class="session-title">${esc(session.title)}</div>
        <div class="session-meta">${esc(session.focus)}</div>
      </div>
      <div class="badge badge-gold">${esc(doneCount)}/${esc(exercises.length)}</div>
    </div>
    <div class="session-progress-bar"><div class="spb-fill" id="spb-${esc(key)}" style="width:${esc(progPct)}%"></div></div>
    ${typeof rxSessionSummary==='function' ? rxSessionSummary(exercises,{fixedSets:NSERIES}) : ''}
    <div class="exercise-list">${exHTML}</div>
    ${renderExtraEx('wo_'+key, 'Adicionar ao treino de hoje.')}
    <div class="session-feedback">
      <textarea placeholder="${esc(tr('session_fb_ph'))}" id="sfb-${esc(sfKey)}">${esc(sf)}</textarea>
    </div>
    <button class="btn btn-gold btn-full session-log-btn" onclick="logSession(${jsArg(key)})">${esc(tr('log_session_btn'))}</button>
    ${(()=>{
      const _wst = (D.woSessionStart||{})[TODAY];
      return _wst ? `<div style="margin:8px 0 4px;text-align:center;font-size:12px;color:var(--mid)">🕐 Iniciado às <strong style="color:var(--text)">${esc(fmt12(new Date(_wst)))}</strong></div>` : '';
    })()}

    <!-- Trainer AI Chat -->
    <div class="ai-chat-wrap" style="margin:0 14px 14px">
      <div class="ai-chat-hd">
        <div class="ai-chat-label" id="wo-ai-label-${esc(key)}">${esc(tr('wo_ai_label'))}</div>
        <div class="ai-chat-mode">Online</div>
      </div>
      <div class="quick-chips">
        ${['wo_qr1','wo_qr2','wo_qr3','wo_qr4'].map(k=>`<div class="qchip" onclick="woQuick(this,${jsArg(key)})">${esc(tr(k))}</div>`).join('')}
      </div>
      <div class="ai-chat-feed" id="wo-feed-${esc(key)}" style="max-height:250px"></div>
      <div class="ai-chat-input-row">
        <input class="ai-input" id="wo-input-${esc(key)}" type="text" placeholder="${esc(lang==='pt'?'Pergunte ao seu personal…':'Ask your trainer…')}" onkeydown="if(event.key==='Enter')sendWoMsg(${jsArg(key)})">
        <button class="ai-send-btn" onclick="sendWoMsg(${jsArg(key)})"><svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
  </div>`;
}

function toggleExCheck(key, el, rowId) {
  if(!D.exChecked) D.exChecked={};
  D.exChecked[key] = !D.exChecked[key];
  el.classList.toggle('done',D.exChecked[key]);
  const row = document.getElementById(rowId);
  if(row) row.classList.toggle('done-ex',D.exChecked[key]);
  save();
  // Update progress bar
  const dayKey = key.split('_ex_')[0];
  updateSessionProgress(dayKey);
}

function updateSessionProgress(dayKey) {
  const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
  const session = plan[dayKey];
  if(!session||!session.exercises) return;
  const total = session.exercises.length;
  const done = session.exercises.filter((_,i)=>(D.exChecked||{})[dayKey+'_ex_'+i]).length;
  const pct = total?Math.round(done/total*100):0;
  const bar = document.getElementById('spb-'+dayKey);
  if(bar) bar.style.width = pct+'%';
  const badge = document.querySelector(`#ws-${dayKey} .badge`);
  if(badge) badge.textContent = `${done}/${total}`;
}

function toggleExPanel(id, btn) {
  const panel = document.getElementById(id);
  if(!panel) return;
  panel.classList.toggle('open');
  btn.textContent = panel.classList.contains('open')?'−':'+';
}

function toggleWoExpand(exKey) {
  if(!D.woExpand) D.woExpand = {};
  D.woExpand[exKey] = !D.woExpand[exKey];
  save();
  const panel = document.getElementById('woexp-'+exKey);
  const btn   = document.getElementById('woexp-btn-'+exKey);
  if(panel) panel.style.display = D.woExpand[exKey] ? 'block' : 'none';
  if(btn)   btn.textContent      = D.woExpand[exKey] ? '−' : '+';
}

function saveWoSeriesData(sk, exKey) {
  const r = document.getElementById('woreps-'+sk);
  const l = document.getElementById('woload-'+sk);
  if(!D.seriesData) D.seriesData = {};
  if(D.exDay !== TODAY && !Object.keys(D.exChecked||{}).length && !Object.keys(D.seriesData).length) D.exDay = TODAY;
  D.seriesData[sk] = { reps: r?.value||'', load: l?.value||'', ts: Date.now() };
  save();
}

// Tudo que "concluir um exercício" grava. Idempotente: uma entrada por (dia, exercício),
// então desmarcar e remarcar nunca duplica histórico, volume ou progressão.
function recordExerciseDone(exKey, total) {
  const histKey = 'load_wo_'+exKey;
  if(!D.loadHistory) D.loadHistory = {};
  const series = Array.from({length:total},(_,s)=> (D.seriesData||{})['wos_'+exKey+'_s'+s] || null);
  const arr = (D.loadHistory[histKey]||[]).filter(e=>e && e.date!==TODAY);
  arr.push({ date: TODAY, ts: Date.now(), series });
  D.loadHistory[histKey] = arr.slice(-10);
  const nm = (window._exKeyName||{})[exKey];
  if(nm){
    recordLoadByName(nm, series);                                   // por NOME → visível em todas as abas
    if(typeof registerSetStats==='function') registerSetStats(nm, series, total);   // recorde + volume por músculo
    if(typeof recordProgression==='function') recordProgression(nm, series, ((window._exMeta||{})[exKey]||{}).reps, total);
  }
  D.exChecked[exKey] = true;
}
// Desfaz o registro de hoje quando uma série é desmarcada depois de o exercício ter sido concluído.
function undoExerciseDone(exKey) {
  const histKey = 'load_wo_'+exKey;
  if(D.loadHistory && D.loadHistory[histKey]){
    D.loadHistory[histKey] = D.loadHistory[histKey].filter(e=>e && e.date!==TODAY);
    if(!D.loadHistory[histKey].length) delete D.loadHistory[histKey];
  }
  const nm = (window._exKeyName||{})[exKey];
  if(nm){
    if(typeof unrecordLoadByName==='function') unrecordLoadByName(nm);
    if(typeof unregisterSetStats==='function') unregisterSetStats(nm);
    if(typeof unrecordProgression==='function') unrecordProgression(nm);
  }
  delete D.exChecked[exKey];
}
function _paintExDone(exKey, done) {
  const rowEl = document.getElementById('exrow-'+exKey);
  if(rowEl){
    rowEl.classList.toggle('done-ex', !!done);
    const cb = rowEl.querySelector('.ex-checkbox');
    if(cb) cb.classList.toggle('done', !!done);
  }
  if(exKey.indexOf('cu_')===0){
    const sid = Number(exKey.split('_')[1]);
    if(typeof refreshCustomProgress==='function') refreshCustomProgress(sid);
  } else {
    const dk = exKey.split('_ex_')[0];
    if(typeof updateSessionProgress==='function') updateSessionProgress(dk);
  }
}

function woSeriesDone(sk, exKey, si, total, withTimer) {
  if(!D.exChecked) D.exChecked = {};
  if(D.exDay !== TODAY && !Object.keys(D.exChecked).length) D.exDay = TODAY;
  const nowDone = !D.exChecked[sk];
  if(nowDone) D.exChecked[sk] = true; else delete D.exChecked[sk];
  saveWoSeriesData(sk, exKey);

  // linha e caixa da série
  const row = document.getElementById('srow-'+sk);
  const chk = document.getElementById('wochk-'+sk);
  if(row) row.style.background = nowDone ? 'rgba(82,168,120,.06)' : '';
  if(chk) {
    chk.style.borderColor = nowDone ? 'var(--green)' : 'var(--bdr2)';
    chk.style.background  = nowDone ? 'var(--green)' : 'transparent';
    chk.setAttribute('aria-pressed', nowDone ? 'true' : 'false');
    const svg = chk.querySelector('svg');
    if(svg) svg.style.display = nowDone ? 'block' : 'none';
  }

  // ⏱️ Timer de descanso AUTOMÁTICO ao marcar a série (menos toques)
  if(nowDone && !withTimer && si < total-1){
    const ck = (exKey.indexOf('cu_')===0?'cu_':'wo_')+exKey+'_'+si;
    const tn = document.getElementById('timer-num-'+ck);
    const secs = tn ? (parseInt(tn.textContent)||90) : 90;
    if(document.getElementById('timer-'+ck) && typeof startRestTimer==='function'){
      startRestTimer(ck, secs);
      try{ if(navigator.vibrate) navigator.vibrate(30); }catch(e){}
    }
  }

  const allSeriesDone = Array.from({length:total},(_,s2)=> !!D.exChecked['wos_'+exKey+'_s'+s2]).every(Boolean);
  const wasDone = !!D.exChecked[exKey];
  if(allSeriesDone) {
    recordExerciseDone(exKey, total);
    _paintExDone(exKey, true);
    save();
    if(!wasDone) setTimeout(()=>{
      if(!D.exChecked[exKey]) return;           // desmarcou nesse meio tempo
      if(!D.woExpand) D.woExpand = {};
      D.woExpand[exKey] = false;
      const panel = document.getElementById('woexp-'+exKey);
      const btn   = document.getElementById('woexp-btn-'+exKey);
      if(panel) panel.style.display = 'none';
      if(btn)   btn.textContent = '+';
    }, 400);
  } else if(wasDone) {
    // desmarcou uma série de um exercício que estava concluído → desfaz o concluído e o registro do dia
    undoExerciseDone(exKey);
    _paintExDone(exKey, false);
    save();
  }
}

function saveWoExLoad(exKey) {
  const repsEl = document.getElementById('wo-reps-'+exKey);
  const loadEl = document.getElementById('wo-load-'+exKey);
  if(!repsEl || !loadEl) return;
  const reps = repsEl.value.trim();
  const load = loadEl.value.trim();
  if(!reps && !load) { toast('Informe reps ou carga'); return; }
  if(!D.woExLoad) D.woExLoad = {};
  if(!D.woExLoad[exKey]) D.woExLoad[exKey] = [];
  D.woExLoad[exKey].unshift({ date: TODAY, reps, load, ts: Date.now() });
  // Keep last 10 entries per exercise
  if(D.woExLoad[exKey].length > 10) D.woExLoad[exKey] = D.woExLoad[exKey].slice(0,10);
  save();
  toast('✓ Carga registrada');
  renderWoExLoadHist(exKey);
  // Atualiza o hint sutil no header do exercício
  const hint = document.getElementById('wo-hint-'+exKey);
  if(hint) {
    const e = D.woExLoad[exKey][0];
    hint.textContent = '↑ '+(e.reps?e.reps+'× ':'')+( e.load||'—');
  }
}

function _parseLoad(str) {
  if(!str) return null;
  const n = parseFloat(String(str).replace(/[^0-9.]/g,''));
  return isNaN(n) ? null : n;
}

function _progressionTip(entries) {
  if(!entries || entries.length < 2) return null;
  const recent = entries.slice(0, 3);
  const loads = recent.map(e => _parseLoad(e.load));
  if(!loads[0] || !loads[1]) return null;
  const diff = Math.round((loads[0] - loads[1]) * 100) / 100;
  if(diff > 0) {
    return { color:'var(--green)', text:`🔥 +${diff} desde a sessão anterior — progressão happening!` };
  } else if(diff < 0) {
    return { color:'var(--red)', text:`📉 Carga caiu ${Math.abs(diff)}. Foque na técnica e volte ao patamar anterior.` };
  } else {
    const sameCount = loads.filter(l => l === loads[0]).length;
    if(sameCount >= 2) {
      const next = parseFloat((loads[0] + 2.5).toFixed(1));
      return { color:'var(--gold)', text:`🎯 Mesma carga ${sameCount}x seguidas — hora de tentar ${next} lbs!` };
    }
    return { color:'var(--mid)', text:`= Carga mantida. Conquiste mais reps antes de subir.` };
  }
}

function renderWoExLoadHist(exKey) {
  const histEl = document.getElementById('wo-load-hist-'+exKey);
  if(!histEl) return;
  const entries = (D.woExLoad||{})[exKey]||[];

  if(!entries.length) {
    histEl.innerHTML = '<div style="font-size:12px;color:var(--dim);padding:8px 0;text-align:center">Nenhum registro — log sua carga abaixo ↓</div>';
    return;
  }

  const rows = entries.slice(0,5).map((e,i)=>{
    const prev = entries[i+1];
    const curLoad  = _parseLoad(e.load);
    const prevLoad = prev ? _parseLoad(prev.load) : null;
    let arrow = '', arrowColor = 'transparent';
    if(curLoad !== null && prevLoad !== null) {
      if(curLoad > prevLoad)      { arrow='↑'; arrowColor='var(--green)'; }
      else if(curLoad < prevLoad) { arrow='↓'; arrowColor='var(--red)'; }
      else                        { arrow='='; arrowColor='var(--dim)'; }
    }
    const dateLabel = e.date === TODAY ? 'Hoje' : fmtDateShort(e.date);
    const loadTxt = (e.reps ? e.reps+' × ' : '') + (e.load||'—');
    const isLatest = i===0;
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px;border-radius:6px;margin-bottom:3px;${esc(isLatest?'background:rgba(201,169,110,.09);border:1px solid rgba(201,169,110,.18)':'border-bottom:1px solid var(--bdr)')}">
      <span style="font-size:11px;min-width:52px;color:${esc(isLatest?'var(--gold)':'var(--dim)')};${esc(isLatest?'font-weight:700':'')}">${esc(dateLabel)}</span>
      <span style="font-family:'Bebas Neue',sans-serif;font-size:${esc(isLatest?21:16)}px;color:${esc(isLatest?'var(--text)':'var(--mid)')};flex:1;text-align:center;letter-spacing:.5px">${esc(loadTxt)}</span>
      <span style="font-size:14px;color:${esc(arrowColor)};font-weight:700;min-width:20px;text-align:right">${esc(arrow)}</span>
    </div>`;
  }).join('');

  const tip = _progressionTip(entries);
  const tipHtml = tip
    ? `<div style="margin-top:8px;padding:8px 10px;background:rgba(255,255,255,.03);border-radius:6px;border-left:3px solid ${esc(tip.color)};font-size:12px;color:${esc(tip.color)};font-weight:600;line-height:1.4">${esc(tip.text)}</div>`
    : '';

  histEl.innerHTML = rows + tipHtml;
}

function saveExFeedback(key) {
  const inp = document.getElementById('fb-'+key);
  if(!inp) return;
  if(!D.exFeedback) D.exFeedback={};
  D.exFeedback[key] = inp.value;
  save(); toast(tr('t_ex_saved'));
}

function logSession(dayKey) {
  const sfKey = dayKey+'_session_fb';
  const sfEl = document.getElementById('sfb-'+sfKey);
  if(sfEl){
    if(!D.sessionFeedback) D.sessionFeedback={};
    D.sessionFeedback[sfKey] = sfEl.value;
  }
  const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
  const session = plan[dayKey];
  const total = (session.exercises||[]).length;
  const done = (session.exercises||[]).filter((_,i)=>(D.exChecked||{})[dayKey+'_ex_'+i]).length;
  track('workout_logged', {day:dayKey, done, total, complete:done===total});
  const _woStartTs = (D.woSessionStart||{})[TODAY] || null;
  const _woEndTs = Date.now();
  if(!D.workoutHistory) D.workoutHistory=[];
  D.workoutHistory.unshift({
    date:TODAY, ts:Date.now(), day:dayKey,
    title:session.title, done, total, complete:done===total,
    feedback:(D.sessionFeedback||{})[sfKey]||'',
    startTs: _woStartTs, endTs: _woEndTs
  });
  D.workoutHistory = D.workoutHistory.slice(0,60);
  save(); toast(tr('t_wo_logged')); renderWorkoutHistory();
}
