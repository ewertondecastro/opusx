'use strict';
// ══════════════════════════════════
// UTILS
// ══════════════════════════════════
function setEl(id,v){const e=document.getElementById(id);if(e)e.innerHTML=v;}
function pad(n){return String(n).padStart(2,'0');}
function fmt12(d){return d.toLocaleTimeString(lang==='pt'?'pt-BR':'en-US',{hour:'2-digit',minute:'2-digit'});}
let _tt;
function toast(msg){const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.remove('show'),2800);}

function scrollToEl(id){ const e=document.getElementById(id); if(e&&e.scrollIntoView) e.scrollIntoView({behavior:'smooth',block:'start'}); }
