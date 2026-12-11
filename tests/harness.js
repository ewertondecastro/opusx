// Harness de testes: sobe o app inteiro (index.html + scripts locais) dentro do jsdom,
// com Firebase, rede, relógio e IndexedDB falsos. Nada sai da máquina.
//
//   const { loadApp } = require('./harness');
//   const app = await loadApp({ now: '2027-01-04T10:00:00', storage: { chave: 'valor' } });
//   app.ev('prescribe("Supino", {...})')   // roda código no escopo global do app
//   app.setNow('2027-01-05T08:00:00')      // avança o relógio
//   app.close()
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://opusx.test';

class LocalLoader extends ResourceLoader {
  fetch(url) {
    if (url.startsWith(ORIGIN + '/')) {
      const rel = decodeURIComponent(url.slice(ORIGIN.length + 1).split('?')[0]);
      const file = path.join(ROOT, rel);
      if (file.startsWith(ROOT) && fs.existsSync(file)) return Promise.resolve(fs.readFileSync(file));
      return Promise.reject(new Error('404 ' + rel));
    }
    // Qualquer coisa de fora (Firebase, PostHog, fontes): responde vazio, como se estivesse offline.
    return Promise.resolve(Buffer.from(''));
  }
}

function installFakeClock(window, startMs) {
  const RealDate = window.Date;
  let offset = startMs - RealDate.now();
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = FakeDate;
  return {
    set(ms) { offset = ms - RealDate.now(); },
    advance(ms) { offset += ms; },
  };
}

async function loadApp(opts = {}) {
  const errors = [];
  const logs = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push(e.detail || e));
  vc.on('error', (...a) => errors.push(a.join(' ')));
  vc.on('warn', (...a) => logs.push(['warn', a.join(' ')]));
  vc.on('log', (...a) => logs.push(['log', a.join(' ')]));

  const user = opts.user === undefined ? { uid: 'u1', email: 'teste@example.com', displayName: 'Teste' } : opts.user;
  const fetchCalls = [];
  let clock;
  const state = { signedOut: 0, alerts: [], confirms: [], prompts: [] };

  const html = fs.readFileSync(path.join(ROOT, opts.file || 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: ORIGIN + '/' + (opts.search || ''),
    runScripts: 'dangerously',
    resources: new LocalLoader(),
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      const startMs = opts.now ? new Date(opts.now).getTime() : Date.now();
      clock = installFakeClock(window, startMs);

      // IndexedDB falso (jsdom não tem)
      if (opts.indexedDB !== false) {
        const fidb = require('fake-indexeddb');
        window.indexedDB = opts.idbFactory || new fidb.IDBFactory();
        window.IDBKeyRange = fidb.IDBKeyRange;
      }

      // Firebase falso
      if (opts.firebase !== false) {
        let authCb = null;
        const auth = {
          currentUser: user,
          onAuthStateChanged(cb) { authCb = cb; setTimeout(() => cb(user), 0); return () => {}; },
          signInWithEmailAndPassword: async () => ({ user }),
          createUserWithEmailAndPassword: async () => ({ user: Object.assign({ updateProfile() {} }, user) }),
          sendPasswordResetEmail: async () => {},
          signOut: async () => { state.signedOut++; },
          _fire(u) { if (authCb) authCb(u); },
        };
        window.firebase = { initializeApp() {}, auth: () => auth };
      }

      // Rede falsa
      window.fetch = async (url, init) => {
        fetchCalls.push({ url: String(url), init });
        if (opts.fetch) return opts.fetch(String(url), init, window);
        throw new TypeError('offline (teste)');
      };

      // Diálogos nativos
      window.alert = m => { state.alerts.push(String(m)); };
      window.confirm = m => { state.confirms.push(String(m)); return opts.confirm === undefined ? true : !!opts.confirm; };
      window.prompt = (m, d) => { state.prompts.push(String(m)); return opts.prompt === undefined ? (d || '') : opts.prompt; };

      // APIs que o jsdom não traz
      window.scrollTo = () => {};
      window.Element.prototype.scrollIntoView = function () {};
      window.Element.prototype.scrollTo = function () {};
      window.matchMedia = window.matchMedia || (q => ({ matches: false, media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
      window.HTMLCanvasElement.prototype.getContext = () => null;
      try {
        Object.defineProperty(window.navigator, 'storage', { configurable: true, value: { persist: async () => true, estimate: async () => ({ usage: 0, quota: 1e9 }) } });
        Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => opts.online !== false });
        Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
      } catch (e) {}
      window.URL.createObjectURL = () => 'blob:teste';
      window.URL.revokeObjectURL = () => {};

      // Estado inicial do localStorage
      for (const [k, v] of Object.entries(opts.storage || {})) {
        window.localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
      if (opts.beforeParse) opts.beforeParse(window);
    },
  });

  const window = dom.window;
  await new Promise(resolve => {
    if (window.document.readyState === 'complete') resolve();
    else window.addEventListener('load', () => resolve());
  });
  // Espera o boot: o app expõe window.__opusxReady quando existe; senão, um respiro.
  const ready = window.__opusxReady;
  if (ready && typeof ready.then === 'function') {
    let to;
    await Promise.race([ready, new Promise(r => { to = setTimeout(r, 4000); })]);
    clearTimeout(to);    // sem isto cada teste segura o processo por 4 s
  } else {
    await new Promise(r => setTimeout(r, opts.settle || 150));
  }

  const app = {
    window,
    document: window.document,
    errors,
    logs,
    fetchCalls,
    state,
    ev: code => window.eval(code),
    setNow: iso => clock.set(new Date(iso).getTime()),
    advance: ms => clock.advance(ms),
    tick: (ms = 20) => new Promise(r => setTimeout(r, ms)),
    stored: key => { const v = window.localStorage.getItem(key); try { return JSON.parse(v); } catch (e) { return v; } },
    close: () => window.close(),
  };
  return app;
}

// Registra um teste que sobe o app e SEMPRE fecha a janela no fim (senão um teste que falha deixa
// timers do jsdom vivos e o node --test nunca termina).
//   appTest('nome', { now, storage, ... }, async app => { ... })
function appTest(name, opts, fn) {
  const test = require('node:test');
  // 20 s: cada teste sobe um jsdom com o app inteiro; com os arquivos rodando em paralelo numa máquina ocupada, 8 s estourava sem haver defeito
  test(name, { timeout: 20000 }, async () => {
    const app = await loadApp(opts);
    try {
      if (!opts || opts.allowBootErrors !== true) {
        const errs = app.errors.map(String);
        if (errs.length) throw new Error('erro de script no boot: ' + errs.join(' | ').slice(0, 600));
      }
      await fn(app);
    } finally {
      try { app.close(); } catch (e) {}
    }
  });
}

module.exports = { loadApp, appTest, ROOT, ORIGIN };
