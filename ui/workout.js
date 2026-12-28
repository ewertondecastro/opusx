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
    tabsEl.innerHTML += `<button type="button" class="day-tab${esc(typeClass)}${esc(isToday?' on':'')}" onclick="switchWorkoutDay(${jsArg(key)})">${esc(session.label)}</button>`;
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
  if(typeof renderDayStateAll==='function') renderDayStateAll();
  if(typeof renderLoadUnit==='function') renderLoadUnit();
  if(typeof renderStamina==='function') renderStamina();
  if(typeof renderClearanceBanner==='function') renderClearanceBanner();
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
        <div style="font-size:14px;color:var(--mid)">${esc(session.focus||'')}${session.focus?'. ':''}${esc(lang==='pt'?'Descanso também é treino: é quando o corpo se adapta.':'Rest is training too: this is when the body adapts.')}</div>
      </div>
    </div>`;
  }

  const exercises = (session.exercises||[]);
  const checked = D.exChecked||{};

  // concluído = marcado no exercício (as séries marcam isso sozinhas ao fechar a última)
  const doneCount = exercises.filter((_,i)=>!!checked[key+'_ex_'+i]).length;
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
    const isCardio = /min/i.test(ex.reps||'');
    // 📈 prescrição de hoje (dupla progressão) com as séries reais do exercício
    const rx = (!isCardio && typeof prescribe==='function') ? prescribe(ex.name, ex) : null;
    const nSeries = isCardio ? 0 : exSetCount(ex, rx);
    window._exMeta[exKey].nSets = nSeries;
    const exAllDone = nSeries>0 && Array.from({length:nSeries},(_,s)=>!!checked['wos_'+exKey+'_s'+s]).every(Boolean);
    const exDone = !!checked[exKey] || exAllDone;
    const block = (typeof limitBannerHTML==='function') ? limitBannerHTML(ex.name, 'wo', exKey) : '';
    const fbKey = key+'_'+i+'_fb';
    const fb = (D.exFeedback||{})[fbKey]||'';
    const isExpanded = !!(D.woExpand||{})[exKey];
    const restSecs = parseRestSecs(ex.rest);
    window._exMeta[exKey].restSecs = restSecs;
    const isTimed = isTimedEx(ex);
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

    const seriesRows = Array.from({length:nSeries},(_,s)=>seriesRowHTML({
      exKey, idx:s, total:nSeries, timed:isTimed, restSecs, ck:'wo_'+exKey+'_'+s,
      tReps:(rx && rx.repsTarget) ? String(rx.repsTarget) : (lastSeries?.[s]?.reps || (s===0&&legacyLast?.reps)||''),
      tLoad:(rx && rx.load!=null) ? String(rx.load) : (lastSeries?.[s]?.load || (s===0&&legacyLast?.load)||''),
      repsPh:(ex.reps||'').split(/[-–]/)[0].trim()||'10',
    })).join('');

    return `<div class="ex-row${esc(exDone?' done-ex':'')}" id="exrow-${esc(exKey)}">
      <div class="ex-top" style="cursor:pointer" onclick="toggleWoExpand(${jsArg(exKey)})">
        <button type="button" aria-label="Marcar exercício como feito" aria-pressed="${exDone?'true':'false'}" class="ex-checkbox${esc(exDone?' done':'')}" onclick="event.stopPropagation();toggleExCheck(${jsArg(exKey)},this,${jsArg('exrow-'+exKey)})">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        ${exThumb(ex.name)}
        <div class="ex-info">
          <div class="ex-name">${esc(ex.name)}${ex._substituted?` <span style="color:var(--gold);font-size:12px;font-weight:700;letter-spacing:.5px">↔ SUB</span>`:''}</div>
          <div class="ex-detail">${esc(ex.sets)}×${esc(ex.reps)} · ${esc(ex.rest)}${(!isTimed&&!rx&&ex.load)?' · <span style="color:var(--gold)">'+esc(ex.load)+'</span>':''}</div>
          ${rx?`<div style="margin-top:3px;font-size:12px;font-weight:800;color:${esc((RX_STYLE[rx.action]||{}).color||'var(--gold)')}">${esc(rxShort(rx))}</div>`:''}
          ${lastBadge?`<div style="margin-top:2px;font-size:12px;color:var(--dim)">${esc(lastBadge)}</div>`:''}
        </div>
        <div class="ex-actions" onclick="event.stopPropagation()">
          <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${esc(ex.yt)}" target="_blank">
            <svg viewBox="0 0 24 24"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>
            YT
          </a>
          <button type="button" class="ex-yt-btn" onclick="openAlternatives(${jsArg((ex._substituted?ex._origName:ex.name))},'wo',${jsArg(exKey)})" style="background:var(--gold-bg);border-color:rgba(201,169,110,.25);color:var(--gold);cursor:pointer">ALT</button>
          <button type="button" class="ex-yt-btn" onclick="askExercise(${jsArg(exKey)})" style="background:rgba(82,137,201,.14);border-color:rgba(82,137,201,.3);color:var(--blue);cursor:pointer" title="Perguntar à IA sobre este exercício">🤖</button>
          <div class="ex-expand-btn" id="woexp-btn-${esc(exKey)}">${esc(isExpanded?'−':'+')}</div>
        </div>
      </div>
      <div id="woexp-${esc(exKey)}" style="display:${esc(isExpanded?'block':'none')}">
        ${block}
        ${rx ? rxBoxHTML(rx, ex, exKey, `openAlternatives(${jsArg(ex._substituted?ex._origName:ex.name)},'wo',${jsArg(exKey)})`) : ''}
        ${isCardio ? `<div style="padding:12px 14px;border-top:1px solid var(--bdr);font-size:13px;color:var(--mid);line-height:1.6">⏱️ <strong style="color:var(--text)">${esc(ex.reps)}</strong>${ex.load?` · <span style="color:var(--gold)">${esc(ex.load)}</span>`:''}<div style="font-size:12px;color:var(--dim);margin-top:6px">Marque no ✓ ao lado quando terminar: os minutos entram na sua semana de stamina.</div></div>` : warmupHint((rx&&rx.load!=null) ? rx.load : ((!isTimed&&ex.load) ? ex.load : (lastSeries&&lastSeries[0]&&lastSeries[0].load)))}
        ${nSeries ? `<div style="background:var(--s1);border-top:1px solid var(--bdr)">${seriesRows}</div>` : ''}
        ${(!rx && nSeries) ? `<div style="padding:0 14px 10px;background:var(--s1)">${rirButtonsHTML(ex.name)}</div>` : ''}
        <div style="padding:10px 14px;border-top:1px solid var(--bdr)">
          <div class="ex-notes"><strong>${esc(lang==='pt'?'EXECUÇÃO':'EXECUTION')}</strong>${esc(ex.notes)}</div>
          <textarea class="ex-feedback-input" id="fb-${esc(fbKey)}" placeholder="${esc(tr('feedback_ph'))}">${esc(fb)}</textarea>
          <button class="ex-feedback-save" onclick="saveExFeedback(${jsArg(fbKey)})">${esc(lang==='pt'?'SALVAR':'SAVE')}</button>
          <div style="clear:both;margin-top:8px"></div>
          ${exPrefControl(ex.name)}
          <button type="button" class="skip-btn" onclick="openSkipModal('exercise',${jsArg(ex.name)},'wo',${jsArg(exKey)})">Hoje não dá</button>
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
    ${typeof warmupBlockHTML==='function' && session.type==='lift' ? warmupBlockHTML('wo_'+key) : ''}
    ${typeof rxSessionSummary==='function' ? rxSessionSummary(exercises.filter(e=>!/min/i.test(e.reps||''))) : ''}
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
        ${['wo_qr1','wo_qr2','wo_qr3','wo_qr4'].map(k=>`<button type="button" class="qchip" onclick="woQuick(this,${jsArg(key)})">${esc(tr(k))}</button>`).join('')}
      </div>
      <div class="ai-chat-feed" id="wo-feed-${esc(key)}" style="max-height:250px"></div>
      <div class="ai-chat-input-row">
        <input class="ai-input" id="wo-input-${esc(key)}" type="text" placeholder="${esc(lang==='pt'?'Pergunte ao seu personal…':'Ask your trainer…')}" onkeydown="if(event.key==='Enter')sendWoMsg(${jsArg(key)})">
        <button aria-label="Enviar pergunta" class="ai-send-btn" onclick="sendWoMsg(${jsArg(key)})"><svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
  </div>`;
}

function toggleExCheck(key, el, rowId) {
  const on = setExCheck(key, !(D.exChecked||{})[key]);
  el.classList.toggle('done',on); el.setAttribute('aria-pressed', on?'true':'false');
  const row = document.getElementById(rowId);
  if(row) row.classList.toggle('done-ex',on);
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

// Linha de uma série. À esquerda fica a META sugerida (só leitura); nos campos entra o que foi FEITO.
// Campo vazio + ✓ = fez exatamente a meta. Usada pelo plano padrão e pelos treinos próprios.
function seriesRowHTML(o) {
  const sk = 'wos_'+o.exKey+'_s'+o.idx;
  const sdone = !!(D.exChecked||{})[sk];
  const sd = (D.seriesData||{})[sk]||{};
  const unit = (typeof loadUnit==='function') ? loadUnit() : 'lb';
  const meta = o.tReps ? (o.tReps+(o.timed?'s':'')+((!o.timed&&o.tLoad)?' × '+o.tLoad:'')) : '—';
  const restLbl = o.restSecs>=60 ? Math.floor(o.restSecs/60)+'m' : o.restSecs+'s';
  return `<div id="srow-${esc(sk)}" class="srow${sdone?' done':''}">
    <button type="button" id="wochk-${esc(sk)}" class="s-chk" aria-pressed="${sdone?'true':'false'}" aria-label="Série ${esc(o.idx+1)} feita" onclick="woSeriesDone(${jsArg(sk)},${jsArg(o.exKey)},${jsVal(o.idx)},${jsVal(o.total)})">
      <span>S${esc(o.idx+1)}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
    </button>
    <div class="s-meta"><small>META</small><span>${esc(meta)}</span></div>
    <label class="s-f"><small>${esc(o.timed?'FEITO (seg)':'FEITO · REPS')}</small>
      <input type="number" inputmode="numeric" id="woreps-${esc(sk)}" placeholder="${esc(o.tReps||o.repsPh||'')}" data-target="${esc(o.tReps||'')}" value="${esc(sd.reps||'')}" onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(o.exKey)})">
    </label>
    ${o.timed ? '' : `<label class="s-f"><small>CARGA (${esc(unit)})</small>
      <input type="text" inputmode="decimal" id="woload-${esc(sk)}" placeholder="${esc(o.tLoad||unit)}" data-target="${esc(o.tLoad||'')}" value="${esc(sd.load||'')}" onchange="saveWoSeriesData(${jsArg(sk)},${jsArg(o.exKey)})">
    </label>`}
    <button type="button" class="s-rest" aria-label="Série feita e iniciar descanso de ${esc(restLbl)}" onclick="woSeriesDone(${jsArg(sk)},${jsArg(o.exKey)},${jsVal(o.idx)},${jsVal(o.total)},true);startRestTimer(${jsArg(o.ck)},${jsVal(o.restSecs)})">✓ ${esc(restLbl)}</button>
  </div>
  <div class="rest-timer-wrap" id="timer-${esc(o.ck)}">
    <div class="rest-timer-num" id="timer-num-${esc(o.ck)}">${esc(o.restSecs)}</div>
    <div class="rest-timer-bar"><div class="rest-timer-fill" id="timer-bar-${esc(o.ck)}" style="width:100%"></div></div>
    <button type="button" class="btn-start-rest" onclick="startRestTimer(${jsArg(o.ck)},${jsVal(o.restSecs)})" aria-label="Reiniciar o descanso">Reiniciar</button>
    <button type="button" class="btn-start-rest" onclick="stopRestTimer()" aria-label="Encerrar o descanso" style="background:var(--s2);color:var(--mid);border:1px solid var(--bdr)">✕</button>
  </div>`;
}

// Grava o que foi feito na série. Com useTarget (ao marcar ✓), campo vazio assume a meta sugerida.
function saveWoSeriesData(sk, exKey, useTarget, vals) {
  const r = document.getElementById('woreps-'+sk);
  const l = document.getElementById('woload-'+sk);
  if(!D.seriesData) D.seriesData = {};
  if(D.exDay !== TODAY && !Object.keys(D.exChecked||{}).length && !Object.keys(D.seriesData).length) D.exDay = TODAY;
  const ts = Math.max(Date.now(), ((D.seriesData[sk]||{}).ts||0)+1);     // a última carga digitada vale, mesmo com o relógio do outro aparelho adiantado
  if(vals){                                   // valores vindos do Modo Academia (sem campos na tela)
    const s = x => (x==null ? '' : String(x));
    D.seriesData[sk] = { reps: s(vals.reps), load: s(vals.load), ts };
    if(r) r.value = D.seriesData[sk].reps; if(l) l.value = D.seriesData[sk].load;
    save(); return;
  }
  const val = el => { if(!el) return ''; if(!el.value && useTarget && el.dataset.target) el.value = el.dataset.target; return el.value||''; };
  D.seriesData[sk] = { reps: val(r), load: val(l), ts };
  save();
}

// Tudo que "concluir um exercício" grava. Idempotente: uma entrada por (dia, exercício),
// então desmarcar e remarcar nunca duplica histórico, volume ou progressão.
function recordExerciseDone(exKey, total) {
  const histKey = 'load_wo_'+exKey;
  if(!D.loadHistory) D.loadHistory = {};
  const series = Array.from({length:total},(_,s)=> (D.seriesData||{})['wos_'+exKey+'_s'+s] || null);
  const arr = (D.loadHistory[histKey]||[]).filter(e=>e && e.date!==TODAY);
  arr.push({ date: TODAY, ts: exRecordTs(histKey), series });
  D.loadHistory[histKey] = arr.slice(-10);
  const nm = (window._exKeyName||{})[exKey];
  if(nm){
    recordLoadByName(nm, series);                                   // por NOME → visível em todas as abas
    if(typeof registerSetStats==='function') registerSetStats(nm, series, total);   // recorde + volume por músculo
    if(typeof recordProgression==='function') recordProgression(nm, series, ((window._exMeta||{})[exKey]||{}).reps, total);
  }
  setExCheck(exKey, true);
}
// Desfaz o registro de hoje quando uma série é desmarcada depois de o exercício ter sido concluído.
function undoExerciseDone(exKey) {
  const histKey = 'load_wo_'+exKey;
  // o sync junta com a nuvem, que ainda tem o registro de hoje: sem isto ele voltaria
  undoExRecord(histKey, (D.loadHistory||{})[histKey]);
  if(D.loadHistory && D.loadHistory[histKey]){
    D.loadHistory[histKey] = D.loadHistory[histKey].filter(e=>e && e.date!==TODAY);
    if(!D.loadHistory[histKey].length) delete D.loadHistory[histKey];
  }
  const nm = (window._exKeyName||{})[exKey];
  if(nm){
    const k = exNameNorm(nm), of = m => (D[m]||{})[k];
    undoExRecord(k, [of('loadByName'), of('prByName')].concat(of('progLog')||[], of('loadTrend')||[], (D.volumeLog||[]).filter(v=>v && v.ex===k)));
    if(typeof unrecordLoadByName==='function') unrecordLoadByName(nm);
    if(typeof unregisterSetStats==='function') unregisterSetStats(nm);
    if(typeof unrecordProgression==='function') unrecordProgression(nm);
  }
  setExCheck(exKey, false);
}
function _paintExDone(exKey, done) {
  const rowEl = document.getElementById('exrow-'+exKey);
  if(rowEl){
    rowEl.classList.toggle('done-ex', !!done);
    const cb = rowEl.querySelector('.ex-checkbox');
    if(cb){ cb.classList.toggle('done', !!done); cb.setAttribute('aria-pressed', done?'true':'false'); }
  }
  if(exKey.indexOf('cu_')===0){
    const sid = Number(exKey.split('_')[1]);
    if(typeof refreshCustomProgress==='function') refreshCustomProgress(sid);
  } else {
    const dk = exKey.split('_ex_')[0];
    if(typeof updateSessionProgress==='function') updateSessionProgress(dk);
  }
}

function woSeriesDone(sk, exKey, si, total, withTimer, vals) {
  if(!D.exChecked) D.exChecked = {};
  if(D.exDay !== TODAY && !Object.keys(D.exChecked).length) D.exDay = TODAY;
  const nowDone = !D.exChecked[sk];
  setExCheck(sk, nowDone);
  saveWoSeriesData(sk, exKey, nowDone, vals);

  // linha e caixa da série
  const row = document.getElementById('srow-'+sk);
  const chk = document.getElementById('wochk-'+sk);
  if(row) row.classList.toggle('done', nowDone);
  if(chk) chk.setAttribute('aria-pressed', nowDone ? 'true' : 'false');

  // ⏱️ Timer de descanso AUTOMÁTICO ao marcar a série (menos toques)
  if(nowDone && !withTimer && si < total-1){
    const ck = (exKey.indexOf('cu_')===0?'cu_':'wo_')+exKey+'_'+si;
    const secs = ((window._exMeta||{})[exKey]||{}).restSecs || 90;
    if(typeof startRestTimer==='function') startRestTimer(ck, secs);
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

function saveExFeedback(key) {
  const inp = document.getElementById('fb-'+key);
  if(!inp) return;
  if(!D.exFeedback) D.exFeedback={};
  D.exFeedback[key] = inp.value;
  save(); toast(tr('t_ex_saved'));
}

// Encerrar antes do fim: pergunta o motivo em 1 toque. Não é falha e não mexe na carga para cima.
const PARTIAL_REASONS = { pain:'Dor ou desconforto', time:'Faltou tempo', tired:'Cansaço' };
async function askPartialReason(done, total) {
  return uiChoose({
    title: 'Encerrar por aqui?',
    text: `Você fez ${done} de ${total}. Parar antes do fim não é falha: a sessão fica salva e a próxima repete a meta, sem subir carga. Qual foi o motivo?`,
    options: [
      { label: PARTIAL_REASONS.time, value: 'time' },
      { label: PARTIAL_REASONS.tired, value: 'tired' },
      { label: PARTIAL_REASONS.pain, value: 'pain', note: 'A próxima vem mais leve' },
      { label: 'Continuar treinando', value: 'keep', kind: 'ghost' },
    ],
  });
}
// Registra o que foi feito nos exercícios que ficaram pela metade (séries marcadas, mas não todas).
function recordPartialExercises(exKeys, reason) {
  let n = 0;
  (exKeys||[]).forEach(exKey=>{
    if((D.exChecked||{})[exKey]) return;                      // concluído: já registrado
    const meta = (window._exMeta||{})[exKey]; if(!meta || !meta.nSets) return;
    const series = [];
    for(let s=0; s<meta.nSets; s++){ const sk='wos_'+exKey+'_s'+s; if((D.exChecked||{})[sk]) series.push((D.seriesData||{})[sk]||null); }
    const done = series.filter(x=>x && x.reps);
    if(!done.length) return;
    if(typeof registerSetStats==='function') registerSetStats(meta.name, done, done.length);
    if(typeof recordProgression==='function') recordProgression(meta.name, done, meta.reps, done.length, false, { partial:true, reason });
    n++;
  });
  if(reason==='pain'){
    D.dayState = D.dayState||{};
    if(!D.dayState[TODAY]) D.dayState[TODAY] = { state:'pain', mode:'normal', src:'session', ts:recordTs('dayState', TODAY) };
  }
  return n;
}
function partialToast(reason) {
  toast(reason==='pain' ? 'Sessão parcial salva. A próxima vem mais leve. Dor aguda ou que não passa pede avaliação.' : 'Sessão parcial salva. Sem cobrança: a próxima repete a meta.');
}

// Guarda a sessão no histórico (mais nova primeiro). Usada pelo plano padrão e pelo personalizado.
function addWorkoutHistory(rec) {
  D.workoutHistory = [rec].concat(D.workoutHistory || []).slice(0, WORKOUT_HISTORY_MAX);
}
// Devolve true quando a sessão foi registrada (false/undefined: a pessoa escolheu continuar treinando).
async function logSession(dayKey) {
  const sfKey = dayKey+'_session_fb';
  const sfEl = document.getElementById('sfb-'+sfKey);
  if(sfEl){
    if(!D.sessionFeedback) D.sessionFeedback={};
    D.sessionFeedback[sfKey] = sfEl.value;
  }
  const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
  const session = plan[dayKey];
  // na versão mínima do dia valem só os primeiros exercícios: fechar esses é treino completo
  const minimal = (typeof dayMode==='function' && dayMode()==='min' && dayKey===getTodayKey());
  const exs = minimal ? (session.exercises||[]).slice(0, MINIMAL_EXERCISES) : (session.exercises||[]);
  const total = exs.length;
  const done = exs.filter((_,i)=>(D.exChecked||{})[dayKey+'_ex_'+i]).length;
  let reason = null;
  if(done<total){
    reason = await askPartialReason(done, total);
    if(!reason || reason==='keep') return;
    recordPartialExercises(exs.map((_,i)=>dayKey+'_ex_'+i), reason);
  }
  track('workout_logged', {day:dayKey, done, total, complete:done===total});
  const _woStartTs = (D.woSessionStart||{})[TODAY] || null;
  const _woEndTs = Date.now();
  addWorkoutHistory({
    date:TODAY, ts:Date.now(), day:dayKey,
    title:session.title, done, total, complete:done===total,
    partial: done<total, reason: reason||undefined, minimal: minimal||undefined,
    feedback:(D.sessionFeedback||{})[sfKey]||'',
    startTs: _woStartTs, endTs: _woEndTs
  });
  save(); if(reason) partialToast(reason); else toast(minimal ? 'Versão mínima registrada. Conta como dia ativo.' : tr('t_wo_logged')); renderWorkoutHistory();
  if(typeof renderHomeBlocks==='function') renderHomeBlocks();
  if(reason && typeof refreshWorkoutViews==='function') refreshWorkoutViews();
  return true;
}
