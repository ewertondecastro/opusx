// ══════════════════════════════════
// BACKUP NA NUVEM — API em /opusx/api/backup, dados no D1.
//   GET            → { rev, savedAt, createdAt, device, backup }  |  { rev: 0 } quando a conta não tem backup
//   GET ?list=1    → { versions: [{ rev, savedAt, createdAt, device, size }] }, da mais nova para a mais antiga
//   GET ?rev=N     → uma versão específica
//   PUT { baseRev, backup } → grava a versão baseRev+1; 409 se outro aparelho gravou no meio
//   DELETE         → apaga todas as versões da conta
//
// Quem é a conta vem SÓ do token de login do Firebase, com a assinatura conferida aqui.
// O conteúdo do backup nunca vai para log.
// ══════════════════════════════════
export const PROJECT_ID = 'opus-x-fitness';
export const MAX_BYTES = 1_900_000;        // o D1 aceita até 2 MB por linha
export const KEEP_RECENT = 10;             // as últimas 10 gravações
export const KEEP_DAYS = 30;               // e a última gravação de cada um dos últimos 30 dias com uso
export const MAX_ACCOUNTS = 30;            // o cadastro do app é aberto; isto protege o plano grátis
const JWK_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const CORS_ORIGINS = ['https://ewertondecastro.github.io'];   // endereço antigo, para ele conseguir subir os dados
const SKEW_S = 60;

class HttpError extends Error {
  constructor(status, code, extra) { super(code); this.status = status; this.code = code; this.extra = extra; }
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

// ── Token de login ────────────────────────────────────────────────
let jwkCache = { keys: null, until: 0, at: 0 };
export function resetKeyCache() { jwkCache = { keys: null, until: 0, at: 0 }; }

async function loadKeys(now, fetchFn) {
  const res = await fetchFn(JWK_URL);
  if (!res.ok) throw new HttpError(503, 'auth_unavailable');
  const age = /max-age=(\d+)/.exec(res.headers.get('cache-control') || '');
  const j = await res.json();
  jwkCache = { keys: j.keys || [], at: now, until: now + (age ? Number(age[1]) : 3600) * 1000 };
}
async function findKey(kid, now, fetchFn) {
  if (!jwkCache.keys || now >= jwkCache.until) await loadKeys(now, fetchFn);
  let k = jwkCache.keys.find(x => x.kid === kid);
  // chave desconhecida: o Google pode ter trocado. Recarrega, no máximo uma vez por minuto.
  if (!k && now - jwkCache.at > 60000) { await loadKeys(now, fetchFn); k = jwkCache.keys.find(x => x.kid === kid); }
  return k || null;
}
function b64urlBytes(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
const b64urlJson = s => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

// Confere o ID token do Firebase e devolve o uid. Qualquer dúvida vira 401.
export async function verifyToken(token, now, fetchFn) {
  const bad = () => new HttpError(401, 'auth');
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw bad();
  let head, claims, sig;
  try { head = b64urlJson(parts[0]); claims = b64urlJson(parts[1]); sig = b64urlBytes(parts[2]); } catch (e) { throw bad(); }
  if (!isObj(head) || !isObj(claims) || head.alg !== 'RS256' || typeof head.kid !== 'string') throw bad();
  const s = Math.floor(now / 1000);
  if (claims.aud !== PROJECT_ID || claims.iss !== 'https://securetoken.google.com/' + PROJECT_ID) throw bad();
  if (!(Number(claims.exp) > s - SKEW_S) || !(Number(claims.iat) <= s + SKEW_S)) throw bad();
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128) throw bad();
  const jwk = await findKey(head.kid, now, fetchFn);
  if (!jwk) throw bad();
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw bad();
  return claims.sub;
}

// ── Banco ─────────────────────────────────────────────────────────
const meta = r => ({ rev: r.rev, savedAt: r.saved_at, createdAt: r.created_at, device: JSON.parse(r.device || 'null') });

async function readOne(db, uid, rev) {
  const row = rev
    ? await db.prepare('SELECT * FROM backups WHERE uid = ?1 AND rev = ?2').bind(uid, rev).first()
    : await db.prepare('SELECT * FROM backups WHERE uid = ?1 ORDER BY rev DESC LIMIT 1').bind(uid).first();
  if (!row) { if (rev) throw new HttpError(404, 'no_version'); return { rev: 0 }; }
  return Object.assign(meta(row), { backup: JSON.parse(row.body) });
}
async function listVersions(db, uid) {
  const { results } = await db.prepare('SELECT rev, saved_at, created_at, device, size FROM backups WHERE uid = ?1 ORDER BY rev DESC').bind(uid).all();
  return { versions: results.map(r => Object.assign(meta(r), { size: r.size })) };
}
async function readBody(req) {
  if (Number(req.headers.get('content-length') || 0) > MAX_BYTES + 10000) throw new HttpError(413, 'too_big');
  const text = await req.text();
  if (text.length > MAX_BYTES + 10000) throw new HttpError(413, 'too_big');
  let j; try { j = JSON.parse(text); } catch (e) { throw new HttpError(400, 'bad_json'); }
  if (!isObj(j) || !Number.isInteger(j.baseRev) || j.baseRev < 0) throw new HttpError(400, 'bad_request');
  const b = j.backup;
  if (!isObj(b) || b.app !== 'opusx' || !isObj(b.data)) throw new HttpError(400, 'bad_request');
  return j;
}
async function writeOne(db, uid, req, now) {
  const { baseRev, backup } = await readBody(req);
  delete backup.data.apiKey;                                   // o app já tira; segunda tranca
  const body = JSON.stringify(backup);
  const size = new TextEncoder().encode(body).length;
  if (size > MAX_BYTES) throw new HttpError(413, 'too_big');
  const d = isObj(backup.device) ? { id: String(backup.device.id || '').slice(0, 40), name: String(backup.device.name || '').slice(0, 40) } : null;

  if (baseRev === 0) {
    const n = await db.prepare('SELECT COUNT(DISTINCT uid) AS n FROM backups WHERE uid <> ?1').bind(uid).first('n');
    if (n >= MAX_ACCOUNTS) throw new HttpError(403, 'full');
  }
  // Grava só se a última versão ainda for a que o aparelho leu: conferir e gravar no mesmo comando.
  const r = await db.prepare(
    'INSERT INTO backups (uid, rev, created_at, saved_at, device, size, body) '
    + 'SELECT ?1, ?2 + 1, ?3, ?4, ?5, ?6, ?7 WHERE COALESCE((SELECT MAX(rev) FROM backups WHERE uid = ?1), 0) = ?2'
  ).bind(uid, baseRev, now, Number(backup.savedAt) || now, JSON.stringify(d), size, body).run();
  if (!r.meta.changes) throw new HttpError(409, 'conflict');

  // Poda. Se falhar, o backup já está salvo e a próxima gravação poda de novo.
  try {
    await db.prepare(
      'DELETE FROM backups WHERE uid = ?1'
      + ' AND rev NOT IN (SELECT rev FROM backups WHERE uid = ?1 ORDER BY rev DESC LIMIT ?2)'
      + " AND rev NOT IN (SELECT MAX(rev) FROM backups WHERE uid = ?1 GROUP BY date(created_at / 1000, 'unixepoch') ORDER BY 1 DESC LIMIT ?3)"
    ).bind(uid, KEEP_RECENT, KEEP_DAYS).run();
  } catch (e) { console.warn('[backup] poda falhou'); }
  return { rev: baseRev + 1, createdAt: now, size };
}

// ── Porta de entrada ──────────────────────────────────────────────
export async function handleBackup(req, env, deps = {}) {
  const now = deps.now || Date.now();
  const fetchFn = deps.fetch || fetch;
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', vary: 'Origin' };
  const origin = req.headers.get('origin');
  if (CORS_ORIGINS.includes(origin)) headers['access-control-allow-origin'] = origin;
  const reply = (status, body) => new Response(body === null ? null : JSON.stringify(body), { status, headers });

  if (req.method === 'OPTIONS') {
    headers['access-control-allow-methods'] = 'GET, PUT, DELETE';
    headers['access-control-allow-headers'] = 'authorization, content-type';
    headers['access-control-max-age'] = '86400';
    return reply(204, null);
  }
  try {
    if (!['GET', 'PUT', 'DELETE'].includes(req.method)) throw new HttpError(405, 'method');
    const m = /^Bearer (.+)$/.exec(req.headers.get('authorization') || '');
    const uid = await verifyToken(m && m[1], now, fetchFn);
    if (!env.DB) throw new HttpError(503, 'no_db');
    if (req.method === 'PUT') return reply(200, await writeOne(env.DB, uid, req, now));
    if (req.method === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM backups WHERE uid = ?1').bind(uid).run();
      return reply(200, { deleted: r.meta.changes });
    }
    const q = new URL(req.url).searchParams;
    if (q.has('list')) return reply(200, await listVersions(env.DB, uid));
    const rev = q.has('rev') ? Number(q.get('rev')) : 0;
    if (q.has('rev') && !(Number.isInteger(rev) && rev > 0)) throw new HttpError(400, 'bad_request');
    return reply(200, await readOne(env.DB, uid, rev));
  } catch (e) {
    if (e instanceof HttpError) return reply(e.status, { error: e.code });
    console.error('[backup] erro:', e && e.name);              // nunca o conteúdo
    return reply(500, { error: 'server' });
  }
}
