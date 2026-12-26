/* Opus X · service worker
   Objetivo: o app abre na academia sem sinal. Guarda o "shell" (index.html, CSS, scripts, ícones),
   as fontes e o SDK de login. Nunca guarda chamada de API (IA, sincronização, login, telemetria).

   Regras:
   · online: rede primeiro, sempre. Publicou, abriu, está novo. Cada resposta boa atualiza o cache.
     Os arquivos do app são pedidos com cache 'no-cache': o navegador confere com o servidor antes de usar
     a cópia dele (a Cloudflare manda guardar por 4 h; sem isso uma publicação levava até 4 h para aparecer).
     Arquivo que não mudou volta como 304, sem baixar de novo.
   · sem rede (ou rede travada por mais de 4 s na navegação): responde com a última cópia completa,
     e pelos 30 s seguintes os arquivos do app saem do cache, para HTML e scripts serem da mesma versão.
   · a checagem de versão do app (?t=...) passa direto, sem cache. */
'use strict';
const SW_VERSION = 'v1';
const SHELL = 'opusx-shell-' + SW_VERSION;
const FONTS = 'opusx-fonts-' + SW_VERSION;
const NAV_TIMEOUT_MS = 4000;
const OFFLINE_WINDOW_MS = 30000;
const FONT_CSS_HOST = 'fonts.googleapis.com';
const FONT_FILE_HOST = 'fonts.gstatic.com';
const SDK_HOST = 'www.gstatic.com';
const SCOPE = self.registration ? self.registration.scope : self.location.href.replace(/sw\.js.*$/, '');
// Confere com o servidor antes de usar a cópia guardada pelo navegador (não confundir com o cache do SW).
const REVALIDATE = { cache: 'no-cache' };
let offlineUntil = 0;

// Chave do cache: caminho sem query (?v=2, ?_opxv=...) e com index.html igual à raiz.
function shellKey(url) {
  const u = new URL(url, SCOPE);
  u.search = ''; u.hash = '';
  if (u.href === SCOPE + 'index.html') return SCOPE;
  return u.href;
}
function sameApp(url) { return url.href.indexOf(SCOPE) === 0; }
function isSdk(url) { return url.hostname === SDK_HOST && url.pathname.indexOf('/firebasejs/') === 0; }
function isFont(url) { return url.hostname === FONT_CSS_HOST || url.hostname === FONT_FILE_HOST; }
function okToStore(res) { return !!res && (res.ok || res.type === 'opaque'); }

// Lê o index.html e devolve os arquivos que ele carrega (assim a lista nunca fica velha).
function shellAssets(html) {
  const out = { local: [], sdk: [], fontCss: [] };
  const re = /<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    let u;
    try { u = new URL(m[1], SCOPE); } catch (e) { continue; }
    if (sameApp(u)) out.local.push(u.href);
    else if (isSdk(u)) out.sdk.push(u.href);
    else if (u.hostname === FONT_CSS_HOST) out.fontCss.push(u.href);
  }
  return out;
}
async function putQuiet(cacheName, key, req) {
  try {
    const res = await fetch(req);
    if (!okToStore(res)) return null;
    const c = await caches.open(cacheName);
    await c.put(key, res.clone());
    return res;
  } catch (e) { return null; }
}
async function precache() {
  const res = await fetch(SCOPE, { cache: 'no-store' });
  if (!res.ok) throw new Error('index ' + res.status);
  const html = await res.clone().text();
  const shell = await caches.open(SHELL);
  await shell.put(SCOPE, res);
  const a = shellAssets(html);
  await Promise.all(a.local.map(u => putQuiet(SHELL, shellKey(u), new Request(u, { cache: 'no-store' }))));
  await Promise.all(a.sdk.map(u => putQuiet(SHELL, u, new Request(u, { mode: 'no-cors' }))));
  // fontes: a folha de estilo e os arquivos que ela aponta
  await Promise.all(a.fontCss.map(async u => {
    const css = await putQuiet(FONTS, u, new Request(u));
    if (!css) return;
    const txt = await css.text();
    const files = (txt.match(/https:\/\/fonts\.gstatic\.com\/[^)'"\s]+/g) || []).slice(0, 40);
    await Promise.all(files.map(f => putQuiet(FONTS, f, new Request(f))));
  }));
}

self.addEventListener('install', e => {
  // Se o precache falhar (primeira visita com rede ruim), o SW instala assim mesmo e enche o cache no uso.
  e.waitUntil(precache().catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.indexOf('opusx-') === 0 && k !== SHELL && k !== FONTS).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => {
  if (e.data === 'opusx:precache') e.waitUntil(precache().catch(() => {}));
});

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}
async function networkFirst(req, key, timeoutMs) {
  const cache = await caches.open(SHELL);
  try {
    const p = fetch(req, REVALIDATE);
    const res = await (timeoutMs ? withTimeout(p, timeoutMs) : p);
    if (res && res.ok) cache.put(key, res.clone()).catch(() => {});
    else if (res && res.status >= 500) { const hit = await cache.match(key); if (hit) return hit; }
    return res;
  } catch (err) {
    const hit = await cache.match(key);
    if (hit) { if (req.mode === 'navigate') offlineUntil = Date.now() + OFFLINE_WINDOW_MS; return hit; }
    throw err;
  }
}
async function cacheFirst(req, cacheName, key) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await fetch(req);
  if (okToStore(res)) cache.put(key, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // API de IA, login e sincronização nunca passam por aqui
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

  if (sameApp(url)) {
    if (url.searchParams.has('t')) return;                 // checagem de versão: sempre direto na rede
    if (url.href.indexOf(SCOPE + 'api/') === 0) return;    // backup na nuvem: dado de saúde nunca vai para o cache
    const key = shellKey(req.url);
    if (req.mode === 'navigate') {
      if (key !== SCOPE) return;                           // outro documento dentro do escopo: não é o app, o navegador cuida
      e.respondWith(networkFirst(req, SCOPE, NAV_TIMEOUT_MS).catch(() => new Response(
        '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Opus X</title><body style="font-family:system-ui;background:#080A0C;color:#eee;padding:32px;line-height:1.5"><h1 style="font-size:22px">Sem conexão</h1><p>O Opus X precisa abrir uma vez com internet para funcionar offline neste aparelho. Seus dados continuam guardados.</p><p><a href="./" style="color:#C9A96E">Tentar de novo</a></p>',
        { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })));
      return;
    }
    if (Date.now() < offlineUntil) { e.respondWith(cacheFirst(req, SHELL, key)); return; }
    e.respondWith(networkFirst(req, key, 0));
    return;
  }
  if (isSdk(url)) { e.respondWith(cacheFirst(req, SHELL, req.url)); return; }   // SDK de login: versão fixa na URL
  if (isFont(url)) { e.respondWith(cacheFirst(req, FONTS, req.url)); return; }
  // qualquer outro destino (IA, sincronização, login, telemetria, vídeos): o navegador cuida, sem cache
});
