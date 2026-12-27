'use strict';
// ══════════════════════════════════════════════════════════════
// EVOLUÇÃO (contas puras, testadas no Node)
//   · 1RM estimado por exercício (Epley) ao longo do tempo
//   · volume semanal por grupo muscular contra a faixa útil e o teto
//   · resumo da semana: o que funcionou, onde travou e 1 ajuste prático
// ══════════════════════════════════════════════════════════════
var _EU = (typeof module === 'object' && module.exports) ? require('./util.js') : null;
var _evWorkReps = _EU ? _EU.workReps : workReps;
const EVO_BAND = [10, 20];                    // séries por grupo na semana: faixa útil e teto
const EVO_MUSCLE_LABEL = { peito: 'Peito', costas: 'Costas', ombro: 'Ombro', biceps: 'Bíceps', triceps: 'Tríceps', quadriceps: 'Quadríceps', posterior: 'Posterior', gluteo: 'Glúteo', panturrilha: 'Panturrilha', abdomen: 'Abdômen' };

function _evISO(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function _evParse(iso) { const p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); }
function _evIso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function _evAdd(iso, n) { const d = _evParse(iso); d.setDate(d.getDate() + n); return _evIso(d); }
function _evWeekStart(iso) { const d = _evParse(iso); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return _evIso(d); }

// Epley. Acima de 12 reps a estimativa perde precisão, então as reps entram limitadas a 12.
function epley1RM(load, reps) {
  const l = Number(load), r = Number(reps);
  if (!(l > 0) || !(r > 0)) return null;
  return Math.round(l * (1 + Math.min(r, 12) / 30) * 10) / 10;
}
// Série de 1RM estimado de um exercício: melhor série de cada dia. hist = D.progLog[exercicio].
function e1rmSeries(hist) {
  const out = [];
  (Array.isArray(hist) ? hist : []).forEach(e => {
    if (!e || !_evISO(e.date) || !(e.load > 0) || !Array.isArray(e.reps) || !e.reps.length) return;
    const own = Array.isArray(e.loads) && e.loads.length === e.reps.length;      // cada série com a própria carga
    const v = Math.max.apply(null, e.reps.map((r, i) => epley1RM(own && e.loads[i] != null ? e.loads[i] : e.load, r) || 0));
    if (v) out.push({ date: e.date, e1rm: v, load: e.load, partial: !!e.partial });
  });
  return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
// Exercícios com dados suficientes para um gráfico, do mais recente para o mais antigo.
function evoExercises(progLog, names, limit) {
  const list = [];
  Object.keys(progLog || {}).forEach(k => {
    const s = e1rmSeries(progLog[k]);
    if (s.length < 2) return;
    const first = s[0].e1rm, last = s[s.length - 1].e1rm;
    const withName = (progLog[k] || []).filter(e => e && e.n).pop();
    list.push({ key: k, name: (names && names[k]) || (withName && withName.n) || (k.charAt(0).toUpperCase() + k.slice(1)), points: s, first, last, delta: Math.round((last - first) * 10) / 10, pct: first ? Math.round((last - first) / first * 100) : 0, lastDate: s[s.length - 1].date });
  });
  list.sort((a, b) => a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : b.points.length - a.points.length);
  return list.slice(0, limit || 6);
}
// Séries por grupo muscular numa semana (segunda a domingo). status: below | ok | over
function weeklyVolume(volumeLog, todayISO, weeksAgo) {
  const start = _evAdd(_evWeekStart(todayISO), -7 * (weeksAgo || 0)), end = _evAdd(start, 6);
  const by = {};
  (Array.isArray(volumeLog) ? volumeLog : []).forEach(v => {
    if (!v || !v.muscle) return;
    const d = _evISO(v.date) ? v.date : (v.ts ? _evIso(new Date(v.ts)) : null);
    if (!d || d < start || d > end) return;
    by[v.muscle] = (by[v.muscle] || 0) + (Number(v.sets) || 0);
  });
  return Object.keys(by).map(m => ({ muscle: m, label: EVO_MUSCLE_LABEL[m] || m, sets: by[m], status: by[m] > EVO_BAND[1] ? 'over' : by[m] < EVO_BAND[0] ? 'below' : 'ok' }))
    .sort((a, b) => b.sets - a.sets);
}
// Sessões seguidas sem subir carga nem repetições (as mais recentes). 3 ou mais = travado.
function stallCount(hist) {
  const h = (Array.isArray(hist) ? hist : []).filter(e => e && !e.partial && Array.isArray(e.reps) && e.reps.length);
  let n = 0;
  for (let i = h.length - 1; i > 0; i--) {
    const a = h[i - 1], b = h[i];
    const up = (b.load || 0) > (a.load || 0) || ((b.load || 0) === (a.load || 0) && Math.min.apply(null, _evWorkReps(b)) > Math.min.apply(null, _evWorkReps(a)));
    if (up) break;
    n++;
  }
  return n ? n + 1 : 0;
}
// Resumo da semana corrente (ou dos últimos 7 dias). Tudo chega pronto em `x` para ser testável:
//   x = { activeDays, z2Mins, z2Target, sleepAvg, sleepGoal, nightsBelow, painDays, sickDays,
//         volume:[{label,sets,status}], lifts:[{name,delta,stall}], weightDelta, weightGoalDir, sessions, partials }
// Devolve { worked:[...], stuck:[...], adjust:'...' } com no máximo 3 itens em cada lista.
function weeklySummary(x) {
  x = x || {};
  const worked = [], stuck = [];
  const num = v => String(v).replace('.', ',');
  if (x.activeDays >= 3) worked.push(x.activeDays + ' dias ativos em 7.');
  const upLifts = (x.lifts || []).filter(l => l.delta > 0);
  if (upLifts.length) worked.push('Força subindo em ' + upLifts.slice(0, 2).map(l => l.name).join(' e ') + (upLifts.length > 2 ? ' e mais ' + (upLifts.length - 2) : '') + '.');
  if (x.z2Target && x.z2Mins >= x.z2Target) worked.push(x.z2Mins + ' min de Zona 2 na semana.');
  if (x.sleepAvg != null && x.sleepGoal && x.sleepAvg >= x.sleepGoal) worked.push('Sono médio de ' + num(x.sleepAvg) + ' h, dentro da meta.');
  const okVol = (x.volume || []).filter(v => v.status === 'ok');
  if (okVol.length >= 2) worked.push(okVol.length + ' grupos musculares na faixa útil de volume.');
  if (x.weightDelta != null && x.weightGoalDir && x.weightDelta * x.weightGoalDir > 0) worked.push('Peso andando na direção da meta.');

  const stalled = (x.lifts || []).filter(l => l.stall >= 3);
  if (x.painDays > 0 || x.sickDays > 0) stuck.push((x.painDays ? x.painDays + ' dia(s) com dor' : '') + (x.painDays && x.sickDays ? ' e ' : '') + (x.sickDays ? x.sickDays + ' dia(s) doente' : '') + '.');
  if (x.nightsBelow >= 2) stuck.push(x.nightsBelow + ' noites abaixo da meta de sono.');
  if (stalled.length) stuck.push(stalled.slice(0, 2).map(l => l.name).join(' e ') + ': ' + stalled[0].stall + ' sessões sem subir.');
  if (x.z2Target && !(x.z2Mins > 0)) stuck.push('Nenhum minuto de Zona 2 na semana.');
  const over = (x.volume || []).filter(v => v.status === 'over');
  if (over.length) stuck.push('Volume acima do teto em ' + over.map(v => v.label.toLowerCase()).join(', ') + '.');
  if ((x.activeDays || 0) < 2) stuck.push('Menos de 2 dias ativos em 7.');

  let adjust;
  if (x.painDays > 0 || x.sickDays > 0) adjust = 'Segure as cargas por mais 3 dias e troque o exercício que incomoda. A progressão volta sozinha quando a faixa fechar sem dor.';
  else if (x.nightsBelow >= 2) adjust = 'Adiante a hora de dormir em 30 min nas próximas 3 noites. Enquanto o sono não voltar, o treino segue com 1 série a menos.';
  else if ((x.activeDays || 0) < 2) adjust = 'Escolha 2 dias fixos da semana e comece pela versão mínima de 10 a 20 min. Ela conta como dia ativo.';
  else if (over.length) adjust = 'Tire 1 série de ' + over[0].label.toLowerCase() + ' em cada treino. Acima de ' + EVO_BAND[1] + ' séries na semana o ganho não aumenta, só o cansaço.';
  else if (stalled.length) adjust = 'Troque ' + stalled[0].name + ' por uma variação parecida ou faça uma semana leve antes de tentar subir de novo.';
  else if (x.z2Target && (x.z2Mins || 0) < x.z2Target) adjust = 'Encaixe mais 1 sessão de Zona 2 de ' + Math.max(20, Math.min(40, Math.round((x.z2Target - (x.z2Mins || 0)) / 5) * 5)) + ' min num dia sem força.';
  else { const low = (x.volume || []).filter(v => v.status === 'below'); adjust = low.length ? 'Some 1 série de ' + low[low.length - 1].label.toLowerCase() + ' por treino para entrar na faixa de ' + EVO_BAND[0] + ' a ' + EVO_BAND[1] + ' séries.' : 'Mantenha o plano. Suba a carga só quando fechar o topo da faixa em todas as séries.'; }
  if (!worked.length) worked.push('Você registrou a semana. É com esse dado que o plano se ajusta.');
  if (!stuck.length) stuck.push('Nada travou nesta semana.');
  return { worked: worked.slice(0, 3), stuck: stuck.slice(0, 3), adjust };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EVO_BAND, EVO_MUSCLE_LABEL, epley1RM, e1rmSeries, evoExercises, weeklyVolume, stallCount, weeklySummary };
}
