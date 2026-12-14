// Nuvem de mentira para os testes: a API de verdade (cloudflare/backup.mjs) sobre um SQLite em memória,
// com tokens assinados por uma chave criada aqui. Nada sai da máquina.
'use strict';
const fs = require('fs');
const path = require('path');
const { generateKeyPairSync, createSign } = require('crypto');
const { DatabaseSync } = require('node:sqlite');
const SQL = fs.readFileSync(path.join(__dirname, '../cloudflare/migrations/0001_backups.sql'), 'utf8');

const pair = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const KEY = pair(), OTHER = pair();
const jwk = Object.assign(KEY.publicKey.export({ format: 'jwk' }), { kid: 'k1', alg: 'RS256', use: 'sig' });
const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

function token(uid, nowMs, o = {}) {
  const s = Math.floor(nowMs / 1000);
  const claims = Object.assign({ iss: 'https://securetoken.google.com/opus-x-fitness', aud: 'opus-x-fitness', sub: uid, iat: s - 10, exp: s + 3600 }, o.claims);
  const body = b64(Object.assign({ alg: 'RS256', kid: 'k1', typ: 'JWT' }, o.head)) + '.' + b64(claims);
  return body + '.' + createSign('RSA-SHA256').update(body).sign((o.forged ? OTHER : KEY).privateKey).toString('base64url');
}
// O pedaço do D1 que a API usa
function fakeD1() {
  const db = new DatabaseSync(':memory:'); db.exec(SQL);
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    async first(col) { const r = db.prepare(sql).get(...args); return r ? (col ? r[col] : r) : null; },
    async all() { return { results: db.prepare(sql).all(...args) }; },
    async run() { return { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }; },
  });
  return { prepare: sql => stmt(sql), raw: db };
}
const keysFetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'public, max-age=3600' } });

async function makeCloud() {
  const api = await import('../cloudflare/backup.mjs');
  api.resetKeyCache();
  const DB = fakeD1();
  const cloud = {
    api, DB, log: [], down: false,
    call: (method, o = {}) => {
      const now = o.now || Date.parse('2026-12-14T12:00:00Z');
      const headers = Object.assign({}, o.token === null ? {} : { authorization: 'Bearer ' + (o.token || token(o.uid || 'u1', now)) }, o.headers);
      return api.handleBackup(new Request('https://ewertondecastro.com/opusx/api/backup' + (o.query || ''), { method, headers, body: o.raw || (o.body ? JSON.stringify(o.body) : undefined) }), { DB }, { now, fetch: keysFetch });
    },
    put: (baseRev, data, o = {}) => cloud.call('PUT', Object.assign({ body: { baseRev, backup: { app: 'opusx', version: 3, savedAt: o.savedAt || 1, device: o.device || { id: 'd', name: 'Mac' }, data } } }, o)),
    count: uid => DB.raw.prepare('SELECT COUNT(*) n FROM backups WHERE uid=?').get(uid || 'u1').n,
    latest: uid => { const r = DB.raw.prepare('SELECT body FROM backups WHERE uid=? ORDER BY rev DESC LIMIT 1').get(uid || 'u1'); return r ? JSON.parse(r.body) : null; },
    // fetch para o harness: o app fala com a API como se estivesse no ar
    fetch: async (url, init, window) => {
      const u = new URL(url, 'https://ewertondecastro.com/opusx/');
      if (!/\/api\/backup$/.test(u.pathname)) { if (cloud.other) return cloud.other(url, init); throw new TypeError('offline'); }
      const method = (init && init.method) || 'GET';
      cloud.log.push({ method, url: String(url), body: init && init.body });
      if (cloud.down) throw new TypeError('offline');
      if (cloud.before) await cloud.before(method);
      const now = window.Date.now();
      return api.handleBackup(new Request(u, { method, headers: init.headers, body: init.body }), { DB }, { now, fetch: keysFetch });
    },
    user: (uid = 'u1') => ({ uid, email: 'teste@example.com', displayName: 'Teste', getIdToken: async () => token(uid, Date.now() + (cloud.skew || 0)) }),
  };
  return cloud;
}
module.exports = { makeCloud, token };
