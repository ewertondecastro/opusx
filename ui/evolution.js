'use strict';
// ══════════════════════════════════════════════════════════════
// PAINEL DE EVOLUÇÃO
// Resumo da semana em 1 tela, 1RM estimado por exercício, volume semanal por grupo com a faixa
// útil e o teto, minutos de Zona 2 por semana e peso com média móvel de 7 dias.
// As contas ficam em core/evolution.js e core/stamina.js. Aqui é só desenho (SVG, sem biblioteca).
// ══════════════════════════════════════════════════════════════
let _evoEx = null;
function _evoLine(points, o) {
  o = o || {};
  const W = 320, H = 120, px = 8, py = 14;
  const vals = [].concat.apply([], points.map(p => [p.y].concat(p.y2 != null ? [p.y2] : [])));
  let mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
  if (mx - mn < 1) { mx += 1; mn -= 1; }
  const X = i => points.length === 1 ? W / 2 : px + (i / (points.length - 1)) * (W - 2 * px);
  const Y = v => H - py - ((v - mn) / (mx - mn)) * (H - 2 * py);
  const path = k => points.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join(' ');
  const dots = points.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${o.avg ? 2 : 3.2}" fill="${o.avg ? 'var(--dim)' : 'var(--gold)'}"/>`).join('');
  return `<svg class="evo-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || 'Gráfico')}" preserveAspectRatio="none">
    <line x1="0" y1="${H - py}" x2="${W}" y2="${H - py}" stroke="var(--bdr)" stroke-width="1"/>
    ${o.avg ? `<path d="${path('y2')}" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>` : `<path d="${path('y')}" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`}
    ${dots}
  </svg>`;
}
function _evoDate(iso) { const p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; }
function evoPickEx(k) { _evoEx = k; renderEvoPanel(); }

function evoSummaryData() {
  const ad = activeDays(D, TODAY, 7), w = wellnessSummary(D, TODAY, 7);
  const wk = staminaWeekMins(D.cardioLog || [], TODAY) || { z2: 0 };
  const target = 2 * staminaSessionMins(D.cardioLog || [], TODAY);
  const from = addDaysISO(TODAY, -6);
  const lifts = Object.keys(D.progLog || {}).map(k => {
    const s = e1rmSeries(D.progLog[k]); if (!s.length || s[s.length - 1].date < from) return null;
    const prev = s.filter(p => p.date < from).pop(), last = s[s.length - 1];
    const nm = ((D.progLog[k] || []).filter(e => e && e.n).pop() || {}).n || (k.charAt(0).toUpperCase() + k.slice(1));
    return { name: nm, delta: prev ? Math.round((last.e1rm - prev.e1rm) * 10) / 10 : 0, stall: stallCount(D.progLog[k]) };
  }).filter(Boolean);
  const ma = weightMovingAvg(D.weightLog || [], 7);
  let weightDelta = null;
  if (ma.length >= 2) { const last = ma[ma.length - 1], prev = ma.filter(p => p.date <= addDaysISO(last.date, -7)).pop(); if (prev) weightDelta = Math.round((last.avg - prev.avg) * 10) / 10; }
  const goal = Number(D.goalWeightLbs || D.weightGoal) || 0, cur = Number(D.weightLbs) || 0;
  const hist = (D.workoutHistory || []).filter(h => h && h.date >= from && h.date <= TODAY);
  return { activeDays: ad.count, z2Mins: wk.z2, z2Target: target, sleepAvg: w.sleepAvg, sleepGoal: w.sleepGoal, nightsBelow: w.nightsBelow, painDays: w.painDays, sickDays: w.sickDays,
    volume: weeklyVolume(D.volumeLog || [], TODAY, 0), lifts, weightDelta, weightGoalDir: goal && cur ? (goal < cur ? -1 : goal > cur ? 1 : 0) : 0, sessions: hist.length, partials: hist.filter(h => h.partial).length };
}
function renderEvoPanel() {
  const el = document.getElementById('evo-panel'); if (!el) return;
  const unit = loadUnit();
  // 1) resumo da semana
  const x = evoSummaryData(), sum = weeklySummary(x);
  const li = a => a.map(s => `<li>${esc(s)}</li>`).join('');
  const resumo = `<section class="evo-card evo-sum" aria-label="Resumo da semana">
      <div class="blk-eye">RESUMO DOS ÚLTIMOS 7 DIAS</div>
      <div class="evo-kpis">
        <div><strong>${esc(x.activeDays)}</strong><span>dias ativos</span></div>
        <div><strong>${esc(x.sessions)}</strong><span>treinos</span></div>
        <div><strong>${esc(x.z2Mins)}</strong><span>min de Zona 2</span></div>
        <div><strong>${esc(x.sleepAvg != null ? String(x.sleepAvg).replace('.', ',') : '—')}</strong><span>h de sono (média)</span></div>
      </div>
      <h3 class="evo-h ok">O que funcionou</h3><ul class="evo-ul">${li(sum.worked)}</ul>
      <h3 class="evo-h warn">Onde travou</h3><ul class="evo-ul">${li(sum.stuck)}</ul>
      <h3 class="evo-h gold">1 ajuste para a próxima semana</h3><p class="evo-adj">${esc(sum.adjust)}</p>
    </section>`;
  // 2) 1RM estimado
  const exs = evoExercises(D.progLog || {}, null, 8);
  let rm;
  if (!exs.length) rm = `<p class="evo-empty">O gráfico aparece depois de 2 sessões registradas do mesmo exercício com carga.</p>`;
  else {
    const cur = exs.find(e => e.key === _evoEx) || exs[0];
    const pts = cur.points.slice(-12).map(p => ({ y: p.e1rm, date: p.date }));
    rm = `<div class="evo-chips" role="group" aria-label="Escolher exercício">${exs.map(e => `<button type="button" class="chip-btn${e.key === cur.key ? ' on' : ''}" aria-pressed="${e.key === cur.key ? 'true' : 'false'}" onclick="evoPickEx(${jsArg(e.key)})">${esc(e.name)}</button>`).join('')}</div>
      <div class="evo-big">${esc(cur.last)} <small>${esc(unit)}</small> <span class="${cur.delta >= 0 ? 'up' : 'down'}">${cur.delta >= 0 ? '+' : ''}${esc(cur.delta)} ${esc(unit)} (${cur.pct >= 0 ? '+' : ''}${esc(cur.pct)}%)</span></div>
      ${_evoLine(pts, { label: '1RM estimado de ' + cur.name + ': de ' + cur.first + ' para ' + cur.last + ' ' + unit })}
      <div class="evo-axis"><span>${esc(_evoDate(pts[0].date))}</span><span>${esc(_evoDate(pts[pts.length - 1].date))}</span></div>
      <p class="evo-note">Estimativa pela fórmula de Epley com a melhor série de cada dia. Serve para ver a tendência, não para testar carga máxima.</p>`;
  }
  // 3) volume por grupo
  const vol = weeklyVolume(D.volumeLog || [], TODAY, 0);
  const lo = EVO_BAND[0], cap = EVO_BAND[1], maxV = Math.max(cap + 4, ...vol.map(v => v.sets));
  const volHTML = vol.length ? vol.map(v => `<div class="evo-row" role="img" aria-label="${esc(v.label)}: ${esc(v.sets)} séries, ${v.status === 'over' ? 'acima do teto' : v.status === 'below' ? 'abaixo da faixa' : 'na faixa'}">
        <span class="evo-rl">${esc(v.label)}</span>
        <span class="evo-track"><i class="evo-band" style="left:${(lo / maxV * 100).toFixed(1)}%;width:${((cap - lo) / maxV * 100).toFixed(1)}%"></i><i class="evo-cap" style="left:${(cap / maxV * 100).toFixed(1)}%"></i><i class="evo-fill ${esc(v.status)}" style="width:${(v.sets / maxV * 100).toFixed(1)}%"></i></span>
        <span class="evo-rv">${esc(v.sets)}</span></div>`).join('') + `<p class="evo-note">Área verde: faixa útil de ${lo} a ${cap} séries por grupo na semana. A linha é o teto: acima dele o app segura o volume.</p>`
    : `<p class="evo-empty">Sem séries registradas nesta semana.</p>`;
  // 4) Zona 2 por semana
  const weeks = staminaWeeks(D.cardioLog || [], TODAY, 8);   // já vem da mais antiga para a atual
  const z2Max = Math.max(60, ...weeks.map(w => w.total));
  const z2Target = 2 * staminaSessionMins(D.cardioLog || [], TODAY);
  const z2HTML = `<div class="evo-bars" role="img" aria-label="Minutos de Zona 2 nas últimas ${weeks.length} semanas: ${weeks.map(w => w.z2).join(', ')}">
      <i class="evo-tline" style="bottom:${(z2Target / z2Max * 100).toFixed(1)}%"></i>
      ${weeks.map((w, i) => `<div class="evo-bcol${i === weeks.length - 1 ? ' cur' : ''}"><span class="evo-bv">${w.total ? esc(w.total) : ''}</span><span class="evo-b"><i class="z2" style="height:${(w.z2 / z2Max * 100).toFixed(1)}%"></i><i class="cond" style="height:${(w.cond / z2Max * 100).toFixed(1)}%"></i></span><span class="evo-bl">${esc(_evoDate(w.start))}</span></div>`).join('')}
    </div><p class="evo-note">Barras por semana (segunda a domingo). A linha pontilhada é a meta atual de ${esc(z2Target)} min de Zona 2.</p>`;
  // 5) peso com média móvel
  const ma = weightMovingAvg(D.weightLog || [], 7).slice(-30);
  const wu = D.weightUnit === 'kg' ? 'kg' : 'lb', conv = v => Number(dispW(v));
  const wHTML = ma.length >= 2 ? `<div class="evo-big">${esc(conv(ma[ma.length - 1].avg).toFixed(1))} <small>${wu} (média de 7 dias)</small></div>
      ${_evoLine(ma.map(p => ({ y: conv(p.lbs), y2: conv(p.avg), date: p.date })), { avg: true, label: 'Peso com média móvel de 7 dias' })}
      <div class="evo-axis"><span>${esc(_evoDate(ma[0].date))}</span><span>${esc(_evoDate(ma[ma.length - 1].date))}</span></div>
      <p class="evo-note">Pontos: pesagens do dia. Linha: média de 7 dias, que tira o ruído de água e sal.</p>`
    : `<p class="evo-empty">Registre o peso em pelo menos 2 dias para ver a média móvel.</p>`;
  el.innerHTML = resumo
    + `<section class="evo-card" aria-label="Força"><div class="blk-eye">FORÇA · 1RM ESTIMADO</div>${rm}</section>`
    + `<section class="evo-card" aria-label="Volume semanal"><div class="blk-eye">VOLUME DA SEMANA POR GRUPO</div>${volHTML}</section>`
    + `<section class="evo-card" aria-label="Zona 2"><div class="blk-eye">ZONA 2 POR SEMANA</div>${z2HTML}</section>`
    + `<section class="evo-card" aria-label="Peso"><div class="blk-eye">PESO</div>${wHTML}<button type="button" class="btn btn-outline btn-full" style="margin-top:10px" onclick="openQuickWeight()">Registrar peso</button></section>`;
}
