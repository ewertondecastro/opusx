'use strict';
// Fase 4 — OFFLINE REAL (service worker e boot sem Firebase), RESPONSIVIDADE e ACESSIBILIDADE.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { appTest } = require('./harness');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const KEY = 'apex_v2_u1';
const NOW = '2026-12-10T10:00:00';
const st = extra => Object.assign({ onboarded: true, name: 'Rui', weightLbs: 200, heightIn: 70, age: 40, gender: 'm', weightUnit: 'lbs', userProfile: { sex: 'm', days: 3, limitations: [] }, consent: {} }, extra || {});
const jsFiles = dirs => dirs.flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f));

// ───────── service worker: roda o sw.js de verdade num ambiente falso ─────────
const SCOPE = 'https://opusx.test/app/';
const INDEX = '<html><head><link rel="stylesheet" href="css/app.css"><link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet">' +
  '<script src="https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js"></script><script src="core/boot.js"></script><script src="https://evil.example/x.js"></script></head></html>';
function swEnv() {
  const stores = new Map(), handlers = {}, calls = [];
  const kOf = k => (typeof k === 'string' ? k : k.url);
  const caches = {
    async open(n) { if (!stores.has(n)) stores.set(n, new Map()); const m = stores.get(n);
      return { async put(k, res) { m.set(kOf(k), res); }, async match(k) { const r = m.get(kOf(k)); return r ? r.clone() : undefined; } }; },
    async keys() { return [...stores.keys()]; }, async delete(n) { return stores.delete(n); },
  };
  const env = { online: true, now: 1000, stores, handlers, calls, hang: false, modes: [] };
  const net = {
    [SCOPE]: () => new Response(INDEX, { status: 200, headers: { 'content-type': 'text/html' } }),
    [SCOPE + 'css/app.css']: () => new Response('body{}', { status: 200 }),
    [SCOPE + 'core/boot.js']: () => new Response('/*boot v' + env.ver + '*/', { status: 200 }),
    'https://fonts.googleapis.com/css2?family=Inter': () => new Response("@font-face{src:url(https://fonts.gstatic.com/s/inter/a.woff2)}", { status: 200 }),
    'https://fonts.gstatic.com/s/inter/a.woff2': () => new Response('woff', { status: 200 }),
    'https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js': () => new Response('sdk', { status: 200 }),
  };
  env.ver = 1;
  const fetch = async (req, init) => {
    const url = (typeof req === 'string' ? req : req.url).split('#')[0];
    calls.push(url);
    env.modes.push({ url, cache: (init && init.cache) || (typeof req === 'object' && req.cache) || 'default' });
    if (env.hang) return new Promise(() => {});
    if (!env.online) throw new TypeError('offline');
    const base = url.replace(/\?(v|_opxv)=[^&]*$/, '');
    const f = net[url] || net[base];
    return f ? f() : new Response('nada', { status: 404 });
  };
  const self = { registration: { scope: SCOPE }, location: { href: SCOPE + 'sw.js' }, addEventListener: (t, fn) => { handlers[t] = fn; }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
  const timers = [];
  vm.runInNewContext(read('sw.js'), { self, caches, fetch, Request, Response, URL, Promise, console, Date: { now: () => env.now },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].fn = null; } });
  env.fireTimers = () => timers.splice(0).forEach(t => t.fn && t.fn());
  env.event = async (type, extra) => { let p = Promise.resolve(); const e = Object.assign({ waitUntil(x) { p = x; } }, extra); handlers[type](e); await p; };
  env.get = (url, mode, method) => { let resp; const e = { request: { method: method || 'GET', url, mode: mode || 'no-cors' }, respondWith(p) { resp = Promise.resolve(p); } }; handlers.fetch(e); return resp; };
  return env;
}

test('service worker: instala guardando o shell (index, CSS, scripts), o SDK de login e as fontes', async () => {
  const env = swEnv();
  await env.event('install');
  const shell = [...env.stores.get('opusx-shell-v1').keys()], fonts = [...env.stores.get('opusx-fonts-v1').keys()];
  assert.deepStrictEqual(shell.sort(), [SCOPE, SCOPE + 'core/boot.js', SCOPE + 'css/app.css', 'https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js'].sort());
  assert.deepStrictEqual(fonts.sort(), ['https://fonts.googleapis.com/css2?family=Inter', 'https://fonts.gstatic.com/s/inter/a.woff2']);
  assert.ok(!env.calls.some(u => u.includes('evil.example')), 'script de terceiro desconhecido não é buscado nem guardado');
  // instalar sem rede não quebra: o SW entra e enche o cache no uso
  const off = swEnv(); off.online = false;
  await off.event('install');
  assert.ok(off.handlers.fetch, 'continua de pé');
});

test('service worker: online usa a rede primeiro; sem rede abre pela cópia guardada, com HTML e scripts da mesma versão', async () => {
  const env = swEnv();
  await env.event('install'); await env.event('activate');
  // online: publicou, abriu, está novo
  env.ver = 2;
  assert.strictEqual(await (await env.get(SCOPE + 'core/boot.js?v=9')).text(), '/*boot v2*/');
  // sem rede: navegação e arquivos saem do cache
  env.online = false;
  const nav = await env.get(SCOPE, 'navigate');
  assert.strictEqual(nav.status, 200); assert.strictEqual(await nav.text(), INDEX);
  assert.strictEqual(await (await env.get(SCOPE + 'core/boot.js')).text(), '/*boot v2*/');
  assert.strictEqual(await (await env.get(SCOPE + 'css/app.css?v=3')).text(), 'body{}', 'a query de versão não cria outra entrada');
  assert.strictEqual(await (await env.get('https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js')).text(), 'sdk');
  assert.strictEqual(await (await env.get('https://fonts.gstatic.com/s/inter/a.woff2')).text(), 'woff');
  // a rede volta no meio do carregamento: pelos 30 s seguintes os scripts continuam vindo do cache (mesma versão do HTML)
  env.online = true; env.ver = 3; env.now += 5000;
  assert.strictEqual(await (await env.get(SCOPE + 'core/boot.js')).text(), '/*boot v2*/');
  env.now += 31000;
  assert.strictEqual(await (await env.get(SCOPE + 'core/boot.js')).text(), '/*boot v3*/', 'passada a janela, volta a rede primeiro');
});

test('service worker: arquivos do app sempre conferem com o servidor, sem confiar na cópia do navegador', async () => {
  const env = swEnv();
  await env.event('install'); await env.event('activate');
  env.modes.length = 0;
  await env.get(SCOPE, 'navigate');
  await env.get(SCOPE + 'css/app.css');
  await env.get(SCOPE + 'core/boot.js?v=9');
  assert.deepStrictEqual(env.modes.map(m => m.cache), ['no-cache', 'no-cache', 'no-cache'], 'página, CSS e script pedem revalidação');
  // fontes e SDK de login têm versão fixa no endereço: saem do cache do SW, sem ir à rede
  env.modes.length = 0;
  await env.get('https://fonts.gstatic.com/s/inter/a.woff2');
  await env.get('https://www.gstatic.com/firebasejs/10.0.0/firebase-app-compat.js');
  assert.strictEqual(env.modes.length, 0);
  // sem rede continua abrindo pela cópia guardada
  env.online = false;
  assert.strictEqual(await (await env.get(SCOPE + 'css/app.css')).text(), 'body{}');
});

test('service worker: rede travada na navegação cai para o cache em 4 s; sem cópia mostra a página "sem conexão"', async () => {
  const env = swEnv();
  await env.event('install');
  env.hang = true;
  const p = env.get(SCOPE, 'navigate');
  await new Promise(r => setImmediate(r)); env.fireTimers();
  assert.strictEqual(await (await p).text(), INDEX);
  const empty = swEnv(); empty.online = false;
  const r = await empty.get(SCOPE, 'navigate');
  assert.strictEqual(r.status, 503); assert.match(await r.text(), /Sem conexão/);
});

test('service worker: nunca intercepta nem guarda IA, sincronização, login, telemetria ou a checagem de versão', async () => {
  const env = swEnv();
  await env.event('install');
  const untouched = (url, mode, method) => assert.strictEqual(env.get(url, mode, method), undefined, url);
  untouched('https://api.anthropic.com/v1/messages', 'cors', 'POST');
  untouched('https://api.anthropic.com/v1/messages');
  untouched('https://api.github.com/gists/abc');
  untouched(SCOPE + 'api/backup');                              // backup: nem sem o ?t=
  untouched(SCOPE + 'api/backup?t=1', 'cors', 'PUT');
  untouched('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword', 'cors', 'POST');
  untouched('https://us.i.posthog.com/e/');
  untouched('https://www.gstatic.com/outra-coisa/x.js');
  untouched(SCOPE + '?t=123');
  untouched(SCOPE + 'docs/outra-pagina.html', 'navigate');      // outro documento no mesmo escopo não vira o "shell" do app
  assert.ok(env.get(SCOPE + 'index.html?_opxv=9', 'navigate'), 'index.html com query continua sendo o app');
  untouched(SCOPE + 'core/boot.js', 'cors', 'POST');
  const keys = [...env.stores.values()].flatMap(m => [...m.keys()]).join(' ');
  assert.doesNotMatch(keys, /anthropic|github|identitytoolkit|posthog/);
  const src = read('sw.js');
  assert.doesNotMatch(src, /apiKey|x-api-key|authorization/i, 'o SW não toca em credencial');
  // versões antigas do cache são limpas ao ativar
  env.stores.set('opusx-shell-v0', new Map()); env.stores.set('outro-app', new Map());
  await env.event('activate');
  assert.ok(!env.stores.has('opusx-shell-v0')); assert.ok(env.stores.has('outro-app'), 'só mexe no que é do app');
});

test('service worker: registrado no boot, só em https ou localhost, e sem travar o app se falhar', () => {
  const boot = read('core/boot.js');
  assert.match(boot, /navigator\.serviceWorker\.register\('sw\.js'\)/);
  assert.match(boot, /location\.protocol !== 'https:' && !local/);
  assert.match(boot, /registerOfflineShell\(\);\s*\n\s*\/\/ Aguarda o Firebase/);
  assert.ok(fs.existsSync(path.join(ROOT, 'sw.js')), 'sw.js na raiz: o escopo cobre o app inteiro');
});

// ───────── manifest ─────────
test('manifest: ícones "any" e "maskable" separados, com os arquivos no lugar', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.strictEqual(m.lang, 'pt-BR'); assert.strictEqual(m.display, 'standalone');
  const purposes = m.icons.map(i => i.purpose);
  assert.ok(purposes.every(p => p === 'any' || p === 'maskable'), 'nenhum ícone com "any maskable" junto');
  const any = m.icons.filter(i => i.purpose === 'any'), mask = m.icons.filter(i => i.purpose === 'maskable');
  assert.ok(any.some(i => i.sizes === '192x192') && any.some(i => i.sizes === '512x512'));
  assert.deepStrictEqual(mask.map(i => i.sizes).sort(), ['192x192', '512x512']);
  m.icons.forEach(i => assert.ok(fs.existsSync(path.join(ROOT, i.src.split('?')[0])), 'existe ' + i.src));
  mask.forEach(i => assert.notStrictEqual(i.src.split('?')[0], any.find(a => a.sizes === i.sizes).src.split('?')[0], 'maskable usa arquivo próprio, com margem de segurança'));
  // PNG de verdade, do tamanho declarado
  mask.forEach(i => { const b = fs.readFileSync(path.join(ROOT, i.src.split('?')[0])); assert.strictEqual(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes); });
});

// ───────── viewport, safe area, responsivo ─────────
test('viewport: zoom liberado, viewport-fit=cover e safe-area nas bordas', () => {
  const html = read('index.html'), css = read('css/app.css');
  const vp = html.match(/<meta name="viewport" content="([^"]+)"/)[1];
  assert.doesNotMatch(vp, /user-scalable/); assert.doesNotMatch(vp, /maximum-scale/);
  assert.match(vp, /viewport-fit=cover/); assert.match(vp, /width=device-width/);
  ['top', 'bottom', 'left', 'right'].forEach(s => assert.ok(css.includes('env(safe-area-inset-' + s + ')'), 'safe-area ' + s));
  assert.match(css.match(/\.nav\{[^}]*\}/)[0], /safe-area-inset-bottom/);
  assert.match(css, /100dvh/);
  assert.match(html, /<html lang="pt-BR">/);
});

test('responsivo: regras para iPad e desktop, movimento reduzido e foco visível', () => {
  const css = read('css/app.css');
  assert.match(css, /@media \(min-width:700px\)/); assert.match(css, /@media \(min-width:1100px\)/);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[^@]*animation[^@]*transition/s);
  assert.match(css, /:focus-visible\{[^}]*outline/);
  const desk = css.slice(css.indexOf('@media (min-width:1100px)'));
  assert.match(desk, /\.nav\{[^}]*width:220px/, 'no desktop a navegação vira coluna lateral');
});

test('camadas: o botão do Coach fica abaixo das folhas, do Modo Academia e dos diálogos', () => {
  const html = read('index.html'), css = read('css/app.css');
  const z = sel => { const m = (css + html).match(new RegExp(sel.replace(/[.#]/g, '\\$&') + '\\{[^}]*z-index:\\s*(\\d+)')); assert.ok(m, 'z-index de ' + sel); return Number(m[1]); };
  const fab = Number(html.match(/id="coach-fab"[^>]*z-index:\s*(\d+)/)[1]);
  assert.ok(fab > z('.nav'), 'acima da navegação');
  assert.ok(fab < z('#gym-ov') && fab < z('.overlay') && fab < z('#rest-float'), 'abaixo de tudo que abre por cima');
  assert.match(html.match(/id="coach-fab"[^>]*>/)[0], /aria-label="/);
  assert.match(html.match(/id="coach-fab"[^>]*>/)[0], /safe-area-inset-bottom/);
});

// ───────── legibilidade e diálogos ─────────
test('legibilidade: nenhum texto com fonte de 11px ou menos', () => {
  const files = ['index.html', 'css/app.css'].concat(jsFiles(['ui', 'core', 'data']));
  const bad = [];
  files.forEach(f => {
    const t = read(f);
    (t.match(/font-size:\s?(?:\d|10|11)(?:\.\d+)?px/g) || []).forEach(m => bad.push(f + ': ' + m));
    (t.match(/font-size="(?:\d|10|11)"/g) || []).forEach(m => bad.push(f + ': ' + m));
    (t.match(/fontSize\s*=\s*['"](?:\d|10|11)px/g) || []).forEach(m => bad.push(f + ': ' + m));
  });
  assert.deepStrictEqual(bad, []);
});

test('diálogos: nenhum prompt, confirm ou alert nativo no app', () => {
  const bad = [];
  jsFiles(['ui', 'core', 'data']).concat(['index.html']).forEach(f => {
    read(f).split('\n').forEach((line, i) => {
      if (/^\s*(\/\/|\*)/.test(line)) return;
      if (/(^|[^.\w])(?:window\.)?(?:prompt|confirm|alert)\s*\(/.test(line.replace(/ui(?:Prompt|Confirm|Alert)\s*\(/g, ''))) bad.push(f + ':' + (i + 1));
    });
  });
  assert.deepStrictEqual(bad, []);
});

// ───────── no app ─────────
appTest('navegação: botões de verdade com aria-current, rótulos em pt-BR e rolagem ao topo ao trocar de página', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const tabs = [...app.document.querySelectorAll('nav.nav .nav-tab')];
  assert.strictEqual(tabs.length, 6);
  assert.ok(tabs.every(t => t.tagName === 'BUTTON' && t.getAttribute('type') === 'button'));
  assert.deepStrictEqual(tabs.map(t => t.textContent.trim()), ['Início', 'Treino', 'Jejum', 'Nutrição', 'Evolução', 'Perfil']);
  assert.ok(app.document.querySelector('nav.nav').getAttribute('aria-label'));
  assert.strictEqual(app.document.querySelectorAll('nav.nav [aria-current="page"]').length, 1);
  const scrolls = []; app.window.scrollTo = (x, y) => scrolls.push([x, y]);
  for (const pg of ['workout', 'nutrition', 'history', 'profile', 'home']) {
    app.ev(`goPage('${pg}')`); await app.tick(15);
    assert.deepStrictEqual(scrolls.pop(), [0, 0], 'rola ao topo em ' + pg);
    const cur = app.document.querySelectorAll('nav.nav [aria-current="page"]');
    assert.strictEqual(cur.length, 1); assert.strictEqual(cur[0].id, 'nav-' + pg);
  }
  assert.strictEqual(app.document.documentElement.lang, 'pt-BR');
  assert.strictEqual(app.document.getElementById('lang-btn').hidden, true, 'sem interface misturada: o botão EN fica escondido');
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('acessibilidade: tudo que é clicável é botão, link ou campo, ou tem papel de botão e entra no Tab', { now: NOW, storage: { [KEY]: st({
  quickWorkout: { name: 'Treino teste', exercises: [{ name: 'Supino Reto com Halteres', sets: 3, reps: '8-12', rest: '60s' }] } }) } }, async app => {
  const NATIVE = ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY'];
  const bad = [];
  for (const pg of ['home', 'workout', 'fast', 'nutrition', 'history', 'profile']) {
    app.ev(`goPage('${pg}')`); await app.tick(40);
    app.document.querySelectorAll('[onclick]').forEach(el => {
      if (NATIVE.includes(el.tagName)) return;
      if (el.classList.contains('overlay')) return;                       // fundo da folha: fecha ao tocar fora; o Esc faz o mesmo
      const role = el.getAttribute('role');
      if (role === 'button' && el.getAttribute('tabindex') === '0') return;
      if (role === 'group' && el.querySelector('button,a[href],input,select,textarea,[role="button"]')) return;   // contêiner com controles próprios dentro
      bad.push(pg + ': <' + el.tagName.toLowerCase() + ' class="' + el.className + '" id="' + el.id + '">');
    });
  }
  assert.deepStrictEqual([...new Set(bad)], []);
  // botões só com ícone têm nome acessível
  const unnamed = [...app.document.querySelectorAll('button')].filter(b => !b.textContent.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title') && !b.getAttribute('aria-labelledby'));
  assert.deepStrictEqual(unnamed.map(b => b.id || b.className), []);
  // campos de formulário têm rótulo
  const noLabel = [...app.document.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea,select')].filter(i =>
    !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby') && !(i.id && app.document.querySelector('label[for="' + i.id + '"]')) && !i.closest('label') && !i.getAttribute('placeholder') && !i.getAttribute('title'));
  assert.deepStrictEqual(noLabel.map(i => i.id || i.className), []);
});

appTest('acessibilidade: Enter aciona o que tem papel de botão, Esc fecha a folha de cima e a folha aberta vira diálogo', { now: NOW, storage: { [KEY]: st() } }, async app => {
  const d = app.document.createElement('div'); let n = 0;
  d.setAttribute('onclick', 'window.__clicks = (window.__clicks||0) + 1'); d.textContent = 'x';
  app.document.body.appendChild(d); await app.tick(20);
  assert.strictEqual(d.getAttribute('role'), 'button'); assert.strictEqual(d.getAttribute('tabindex'), '0');
  d.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  d.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
  assert.strictEqual(app.ev('window.__clicks'), 2);
  app.ev(`openSheet('cardio-ov')`); await app.tick(30);
  const sheet = app.document.querySelector('#cardio-ov .sheet');
  assert.strictEqual(sheet.getAttribute('role'), 'dialog'); assert.strictEqual(sheet.getAttribute('aria-modal'), 'true');
  app.document.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await app.tick(20);
  assert.ok(!app.document.getElementById('cardio-ov').classList.contains('show'), 'Esc fecha a folha');
  // diálogo do app por cima de tudo, fecha com Esc e devolve "cancelado"
  const p = app.ev(`uiConfirm('Apagar?', {danger:true})`); await app.tick(20);
  assert.ok(app.document.querySelector('.dlg-ov'));
  app.document.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.strictEqual(await p, false);
  assert.strictEqual(app.state.confirms.length + app.state.alerts.length + app.state.prompts.length, 0, 'nenhum diálogo nativo foi chamado');
});

// ───────── boot sem Firebase e sem PostHog ─────────
appTest('offline: sem o SDK do Firebase, o app abre com a última conta deste aparelho e os dados locais', { now: NOW, firebase: false, online: false,
  storage: { opx_last_user: { uid: 'u1', email: 'rui@example.com', displayName: 'Rui' }, [KEY]: st({ weightLog: [{ date: '2026-12-09', lbs: 199, ts: 1 }] }) } }, async app => {
  assert.strictEqual(app.ev('typeof firebase'), 'undefined');
  assert.strictEqual(app.ev('authOffline'), true);
  assert.strictEqual(app.ev('currentUser.uid'), 'u1'); assert.strictEqual(app.ev('currentUser.offline'), true);
  assert.strictEqual(app.document.getElementById('auth-overlay').style.display, 'none', 'não fica preso na tela de login');
  assert.strictEqual(app.ev('D.name'), 'Rui'); assert.strictEqual(app.ev('D.weightLog.length'), 1);
  assert.match(app.document.querySelector('#hb-action').textContent, /AÇÃO DE HOJE/);
  // dá para treinar e salvar sem rede
  app.ev(`logCardio('Zona 2', 20, 'z2')`);
  assert.strictEqual(app.stored(KEY).cardioLog[0].mins, 20);
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('offline: sem conta conhecida fica no login com aviso claro, e entrar em outra conta exige internet', { now: NOW, firebase: false, online: false, storage: {} }, async app => {
  assert.strictEqual(app.ev('currentUser'), null);
  assert.notStrictEqual(app.document.getElementById('auth-overlay').style.display, 'none');
  assert.match(app.document.getElementById('auth-overlay').textContent, /Sem conexão/);
  let code = null;
  await app.ev(`fbAuth.signInWithEmailAndPassword('a@b.c','x')`).catch(e => { code = e.code; });
  assert.strictEqual(code, 'auth/network-request-failed');
  assert.strictEqual(app.errors.length, 0, app.errors.join(' | '));
});

appTest('offline: Firebase carregado mas sem resposta não trava o boot; sair da conta apaga a lembrança', { now: NOW,
  storage: { opx_last_user: { uid: 'u1', email: 'rui@example.com' }, [KEY]: st() },
  beforeParse(w) { w.firebase = { initializeApp() {}, auth: () => ({ currentUser: null, onAuthStateChanged() { return () => {}; }, signOut: async () => {} }) }; } }, async app => {
  // o harness espera até 4 s pelo boot: o app abriu pela espera de AUTH_WAIT_MS, sem resposta do Firebase
  assert.strictEqual(app.ev('AUTH_WAIT_MS'), 4000);
  await app.tick(300);
  assert.strictEqual(app.ev('currentUser && currentUser.uid'), 'u1');
  assert.strictEqual(app.document.getElementById('auth-overlay').style.display, 'none');
  app.ev('authRememberUser(null)');
  assert.strictEqual(app.window.localStorage.getItem('opx_last_user'), null);
});

appTest('PostHog: não carrega sem consentimento e, bloqueado, não derruba nada', { now: NOW, storage: { [KEY]: st() } }, async app => {
  assert.ok(!app.fetchCalls.some(c => /posthog/i.test(c.url)));
  assert.strictEqual(app.document.querySelectorAll('script[src*="posthog"]').length, 0, 'sem consentimento não há script de telemetria');
  app.ev(`track('qualquer_coisa', {a:1})`);
  assert.strictEqual(app.errors.length, 0);
});
