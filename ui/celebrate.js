'use strict';
// ══════════════════════════════════
// CELEBRAÇÃO
// ══════════════════════════════════
function celebrate(title, sub){
  const layer = document.getElementById('confetti-layer');
  const banner = document.getElementById('celebrate-banner');
  if(!layer || !banner) return;
  const colors = ['#C9A96E','#E8CC99','#52A878','#5289C9','#E05252','#fff'];
  layer.innerHTML = '';
  for(let i=0;i<70;i++){
    const bit = document.createElement('div');
    bit.className = 'confetti-bit';
    bit.style.left = Math.random()*100+'vw';
    bit.style.background = colors[i%colors.length];
    bit.style.borderRadius = Math.random()>.5?'50%':'2px';
    const dur = 2.2 + Math.random()*1.8;
    const delay = Math.random()*0.5;
    bit.style.animation = `confettiFall ${dur}s ${delay}s cubic-bezier(.3,.1,.5,1) forwards`;
    layer.appendChild(bit);
  }
  setEl('celeb-title', esc(title || 'FEITO!'));
  setEl('celeb-sub', esc(sub || ''));
  banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
  if(navigator.vibrate) navigator.vibrate([40,60,40,60,120]);
  setTimeout(()=>{ banner.classList.remove('show'); }, 3200);
  setTimeout(()=>{ layer.innerHTML=''; }, 4800);
}
