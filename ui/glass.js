'use strict';
// ══════════════════════════════════════
// VIDRO LÍQUIDO — só visual
// · cards entram em sequência quando uma página abre (não a cada atualização)
// · no desktop, o brilho do topo do card segue o mouse
// Nada aqui lê ou grava dados.
// ══════════════════════════════════════
(function(){
  const ENTER_MS = 1000;
  const timers = new WeakMap();
  function enter(page){
    clearTimeout(timers.get(page));
    page.classList.remove('g-enter');
    void page.offsetWidth;               // reinicia a animação
    page.classList.add('g-enter');
    timers.set(page, setTimeout(()=>page.classList.remove('g-enter'), ENTER_MS));
  }
  function watchPages(){
    document.querySelectorAll('.page').forEach(page=>{
      let wasOn = page.classList.contains('on');
      if(wasOn) enter(page);
      new MutationObserver(()=>{
        const on = page.classList.contains('on');
        if(on && !wasOn) enter(page);
        wasOn = on;
      }).observe(page, { attributes:true, attributeFilter:['class'] });
    });
  }

  function followMouse(){
    if(!window.matchMedia || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    let last = null, frame = 0, ev = null;
    document.addEventListener('pointermove', e=>{
      ev = e;
      if(frame) return;
      frame = requestAnimationFrame(()=>{
        frame = 0;
        const el = ev.target && ev.target.closest ? ev.target.closest('.card,.stat-row,.g-surface') : null;
        if(last && last !== el){ last.style.removeProperty('--mx'); last.style.removeProperty('--my'); }
        last = el;
        if(!el) return;
        const r = el.getBoundingClientRect();
        if(!r.width || !r.height) return;
        el.style.setProperty('--mx', Math.round((ev.clientX - r.left) / r.width * 100) + '%');
        el.style.setProperty('--my', Math.round((ev.clientY - r.top) / r.height * 100) + '%');
      });
    }, { passive:true });
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ()=>{ watchPages(); followMouse(); });
  else { watchPages(); followMouse(); }
})();
