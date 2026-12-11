'use strict';
// ══════════════════════════════════════════════════════════════
// ACESSIBILIDADE DE BASE
//   · contêineres clicáveis que não podem virar <button> (têm outros controles dentro)
//     ganham role="button" + tabindex e respondem a Enter e Espaço
//   · Esc fecha a folha (bottom sheet) que estiver por cima
//   · folhas abertas recebem role="dialog" e o foco vai para dentro delas
// ══════════════════════════════════════════════════════════════
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (document.querySelector('.dlg-ov')) return;                         // os diálogos tratam o próprio Esc
    const open = Array.prototype.slice.call(document.querySelectorAll('.overlay.show')).filter(o => o.id);
    if (open.length) { e.preventDefault(); const top = open[open.length - 1]; if (typeof closeSheet === 'function') closeSheet(top.id); else top.classList.remove('show'); return; }
    if (typeof gymOpen === 'function' && gymOpen()) { e.preventDefault(); closeGym(); }
    return;
  }
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target;
  if (el && el.getAttribute && el.getAttribute('role') === 'button' && el.tagName !== 'BUTTON') { e.preventDefault(); el.click(); }
}, false);

// Marca as folhas como diálogo assim que abrem (uma vez só por folha).
(function () {
  if (typeof MutationObserver === 'undefined') return;
  const seen = new WeakSet();
  const tag = ov => {
    if (!ov.classList || !ov.classList.contains('overlay') || !ov.classList.contains('show')) return;
    const sheet = ov.querySelector('.sheet'); if (!sheet) return;
    if (!seen.has(sheet)) {
      seen.add(sheet);
      if (!sheet.getAttribute('role')) { sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); }
      const ttl = sheet.querySelector('.sheet-title');
      if (ttl && !sheet.getAttribute('aria-labelledby') && !sheet.getAttribute('aria-label')) { if (!ttl.id) ttl.id = (ov.id || 'sheet') + '-ttl'; sheet.setAttribute('aria-labelledby', ttl.id); }
      if (!sheet.hasAttribute('tabindex')) sheet.setAttribute('tabindex', '-1');
    }
    if (!sheet.contains(document.activeElement)) { try { sheet.focus({ preventScroll: true }); } catch (e) {} }
  };
  const start = () => new MutationObserver(list => list.forEach(m => { if (m.type === 'attributes' && m.target) tag(m.target); }))
    .observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

// Contêineres clicáveis gerados por script (<div onclick>, <span onclick>) que ainda não são <button>:
// ganham papel de botão e entram na ordem do Tab. Quem tem outro controle dentro fica de fora
// (um botão dentro de outro confunde o leitor de tela); esses já têm seus próprios botões.
(function () {
  const SEL = 'div[onclick]:not([role]):not(.overlay),span[onclick]:not([role])';
  const INNER = 'button,a[href],input,select,textarea,[onclick],[role="button"]';
  function mark(root) {
    if (!root || !root.querySelectorAll) return;
    const list = root.matches && root.matches(SEL) ? [root] : [];
    Array.prototype.push.apply(list, root.querySelectorAll(SEL));
    list.forEach(el => {
      if (el.querySelector(INNER)) { el.setAttribute('role', 'group'); return; }
      el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    });
  }
  function start() {
    mark(document.body);
    if (typeof MutationObserver === 'undefined') return;
    new MutationObserver(list => list.forEach(m => m.addedNodes && m.addedNodes.forEach(n => { if (n.nodeType === 1) mark(n); })))
      .observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
