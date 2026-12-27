'use strict';
// ══════════════════════════════════
// UTILITÁRIOS PUROS — sem DOM, sem estado. Testáveis em Node.
// ══════════════════════════════════

// ── HTML ─────────────────────────────────────────────────────────
const _ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
// Todo texto que vem do usuário, da IA, de backup ou do Gist passa por aqui antes de entrar em innerHTML.
function escapeHtml(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"'`]/g, c => _ESC_MAP[c]);
}
const esc = escapeHtml;
// Argumento de string dentro de um handler inline: vira literal JS válido e seguro no atributo.
//   onclick="openAlternatives(${jsArg(nome)},'wo')"   → funciona com apóstrofo, aspas e <
function jsArg(v) {
  return escapeHtml(JSON.stringify(v === null || v === undefined ? '' : String(v)));
}
// Objeto ou lista como argumento de um handler inline.
function jsJson(v) {
  return escapeHtml(JSON.stringify(v === undefined ? null : v));
}
// Valor solto (sem aspas) dentro de um handler inline: número e booleano saem como estão; qualquer outra coisa vira string segura.
function jsVal(v) {
  if (typeof v === 'number') return isFinite(v) ? String(v) : '0';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (v === null || v === undefined) return 'null';
  return jsArg(v);
}
// Texto de IA/usuário com quebras de linha e **negrito** simples, sempre escapado antes.
function richText(v) {
  return escapeHtml(v)
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}
// Só deixa passar http(s) em href/src montado com dado externo.
function safeUrl(u) {
  const s = String(u || '').trim();
  return /^https?:\/\//i.test(s) ? s : '';
}

// ── Datas (sempre ISO local YYYY-MM-DD) ──────────────────────────
function _p2(n) { return String(n).padStart(2, '0'); }
function isoDate(d) {
  const x = (d instanceof Date) ? d : new Date(d);
  return x.getFullYear() + '-' + _p2(x.getMonth() + 1) + '-' + _p2(x.getDate());
}
function todayISO() { return isoDate(new Date()); }
function isISODate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
// 'YYYY-MM-DD' → Date à meia-noite LOCAL (new Date('YYYY-MM-DD') seria UTC e erra o dia).
function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  if (!m) return new Date(NaN);
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function addDaysISO(iso, n) {
  const d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d);
}
// dias inteiros de a até b (b - a); negativo se b é antes
function diffDaysISO(a, b) {
  const da = parseISO(a), db = parseISO(b);
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}
const _LEGACY_MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const _LEGACY_DATE_RE = /^(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{2}) (\d{4})$/;
// Formato antigo do app (Date#toDateString, "Mon May 26 2026") → ISO. Devolve null se não for esse formato.
function legacyDateToISO(s) {
  const m = _LEGACY_DATE_RE.exec(String(s || ''));
  if (!m) return null;
  return m[3] + '-' + _p2(_LEGACY_MONTHS[m[1]]) + '-' + m[2];
}
// Aceita ISO ou formato antigo; devolve ISO ou null.
function anyDateToISO(s) {
  if (isISODate(s)) return s;
  return legacyDateToISO(s);
}
// Segunda-feira da semana (ISO 8601) da data dada.
function weekStartISO(d) {
  const x = (d instanceof Date) ? new Date(d.getTime()) : (isISODate(d) ? parseISO(d) : new Date(d || Date.now()));
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7;   // 0 = segunda … 6 = domingo
  x.setDate(x.getDate() - dow);
  return isoDate(x);
}
// Chave de semana ISO real: 'YYYY-Www' (segunda a domingo; semana 1 é a que contém a 1ª quinta do ano).
function isoWeekKey(d) {
  const x = (d instanceof Date) ? new Date(d.getTime()) : (isISODate(d) ? parseISO(d) : new Date(d || Date.now()));
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow + 3);                 // quinta da mesma semana
  const isoYear = x.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const jan4dow = (jan4.getDay() + 6) % 7;
  const week1Thu = new Date(isoYear, 0, 4 - jan4dow + 3);
  const week = 1 + Math.round((x.getTime() - week1Thu.getTime()) / (7 * 86400000));
  return isoYear + '-W' + _p2(week);
}
function fmtDateShort(iso, locale) {
  const d = parseISO(iso);
  if (isNaN(d)) return String(iso || '');
  return d.toLocaleDateString(locale || 'pt-BR', { day: '2-digit', month: '2-digit' });
}
function fmtDateLong(iso, locale) {
  const d = parseISO(iso);
  if (isNaN(d)) return String(iso || '');
  return d.toLocaleDateString(locale || 'pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}

// ── Números e unidades ───────────────────────────────────────────
const LB_PER_KG = 2.2046226218;
function lbToKg(lb) { return lb / LB_PER_KG; }
function kgToLb(kg) { return kg * LB_PER_KG; }
function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }
function num(v) {
  const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(',', '.').replace(/[^0-9.\-]/g, ''));
  return isNaN(n) ? null : n;
}

// ── JSON seguro ──────────────────────────────────────────────────
function safeParse(str, fallback) {
  if (typeof str !== 'string' || !str) return fallback === undefined ? null : fallback;
  try { return JSON.parse(str); } catch (e) { return fallback === undefined ? null : fallback; }
}
// Reps das séries feitas com a carga de trabalho (a maior do dia). `e` é um registro de D.progLog.
// e.loads só existe quando as séries tiveram cargas diferentes; série sem carga anotada vale como a de trabalho.
function workReps(e) {
  if (!Array.isArray(e.loads) || e.loads.length !== e.reps.length) return e.reps;
  const w = e.reps.filter((_, i) => e.loads[i] == null || e.loads[i] >= e.load);
  return w.length ? w : e.reps;
}
function isPlainObject(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

// ── localStorage que nunca lança (modo privado, cota, storage bloqueado) ──
function _lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function _lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
function _lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

// A data de "hoje" é recalculada a cada leitura: virou meia-noite, TODAY já é o dia novo.
if (typeof window !== 'undefined' && !Object.getOwnPropertyDescriptor(window, 'TODAY')) {
  Object.defineProperty(window, 'TODAY', { configurable: true, get: todayISO });
}

if (typeof module === 'object' && module.exports) {
  module.exports = {
    escapeHtml, esc, jsArg, jsJson, jsVal, richText, safeUrl,
    isoDate, todayISO, isISODate, parseISO, addDaysISO, diffDaysISO, legacyDateToISO, anyDateToISO,
    weekStartISO, isoWeekKey, fmtDateShort, fmtDateLong,
    LB_PER_KG, lbToKg, kgToLb, clamp, num, safeParse, isPlainObject, workReps,
  };
}
