'use strict';
// ══════════════════════════════════════════════════════════════
// LEMBRETES OPCIONAIS (.ics)
// Nenhum lembrete vem ligado. Quem quiser, liga e baixa o arquivo.
//   · horário com fuso explícito (TZID), para não mudar em viagem nem no horário de verão
//   · UID estável por lembrete: importar de novo atualiza o evento em vez de duplicar
// ══════════════════════════════════════════════════════════════
const REMINDER_DEFS = [
  { k: 'treino', icon: '🏋️', label: 'Treino do dia',   sum: 'Opus X: treino de hoje',  desc: 'Abra o Opus X. A versão mínima de 10 a 20 min também conta.', def: '18:00' },
  { k: 'agua',   icon: '💧', label: 'Beber água',       sum: 'Opus X: água',            desc: 'Um copo agora ajuda a fechar a meta do dia.',                 def: '15:00' },
  { k: 'sono',   icon: '🌙', label: 'Hora de dormir',   sum: 'Opus X: hora de dormir',  desc: 'Menos tela agora. O sono é o que faz o treino render.',        def: '22:00' },
];
const REMINDER_TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;
function reminderTimeOk(v) { return REMINDER_TIME_RE.test(String(v == null ? '' : v).trim()); }
function _icsEsc(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); }
function _icsStampUTC(ms) { const d = new Date(ms); const p = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + 'T' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z'; }
function reminderUID(k) { return 'opusx-lembrete-' + String(k).replace(/[^a-z0-9-]/gi, '') + '@opusx.app'; }
// items: [{ k, time:'HH:MM', sum, desc }]  ·  o: { tz:'America/New_York', startISO:'2026-06-01', nowMs }
function buildRemindersICS(items, o) {
  o = o || {};
  const tz = (typeof o.tz === 'string' && /^[A-Za-z_]+(\/[A-Za-z0-9_+\-]+)*$/.test(o.tz)) ? o.tz : 'UTC';
  const day = (/^\d{4}-\d{2}-\d{2}$/.test(o.startISO || '') ? o.startISO : '2026-01-01').replace(/-/g, '');
  const stamp = _icsStampUTC(o.nowMs || 0);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Opus X//Lembretes//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-TIMEZONE:' + tz];
  (items || []).forEach(r => {
    if (!r || !reminderTimeOk(r.time)) return;
    const hm = String(r.time).trim().split(':');
    const local = day + 'T' + hm[0].padStart(2, '0') + hm[1] + '00';
    lines.push('BEGIN:VEVENT', 'UID:' + reminderUID(r.k), 'DTSTAMP:' + stamp, 'LAST-MODIFIED:' + stamp,
      (tz === 'UTC' ? 'DTSTART:' + local + 'Z' : 'DTSTART;TZID=' + tz + ':' + local), 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
      'SUMMARY:' + _icsEsc(r.sum), 'DESCRIPTION:' + _icsEsc(r.desc), 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:' + _icsEsc(r.sum), 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { REMINDER_DEFS, reminderTimeOk, reminderUID, buildRemindersICS };
}
