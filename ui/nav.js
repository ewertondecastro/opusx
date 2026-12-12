'use strict';
// ══════════════════════════════════
// NAVIGATION
// ══════════════════════════════════
function goPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.nav-tab').forEach(t => { t.classList.remove('on'); t.removeAttribute('aria-current'); });
  document.getElementById('pg-'+id).classList.add('on');
  const navEl = document.getElementById('nav-'+id);
  if(navEl){ navEl.classList.add('on'); navEl.setAttribute('aria-current','page'); }
  // cada tela abre do topo (antes ficava na rolagem da tela anterior)
  try{ window.scrollTo(0,0); }catch(e){}
  if (id==='history') { if(typeof renderEvoPanel==='function') renderEvoPanel(); renderWeightPage(); renderWorkoutHistory(); renderFastHistory2(); renderNutHistory(); }
  if (id==='profile') { renderProfilePage(); }
  if (id==='fast') { renderFastGate(); if(fastingOn()) renderFastCoach(); renderFastLibrary(); renderFastChips(); renderEvolution(); }
  if (id==='nutrition') { renderNutDay(); renderFoodGuide(); }
  if (id==='home' && typeof initHome==='function') { initHome(); }
  if (id==='cut' && typeof renderCutPage==='function') { renderCutPage(); }
  if (id==='workout') {
    if(typeof renderWoGoalStrip==='function') renderWoGoalStrip();
    if(typeof renderDeloadCard==='function') renderDeloadCard();
    // Auto-gravar horário de início ao abrir o treino
    if(!D.woSessionStart) D.woSessionStart = {};
    const _wdKey = TODAY;
    if(!D.woSessionStart[_wdKey]){ D.woSessionStart[_wdKey] = Date.now(); save(); }
  }
}

function suggestFastProtocol(){
  const p = D.userProfile || {};
  const goals = Array.isArray(p.goals) ? p.goals : [];
  const exp = (D.fastHistory||[]).length;
  let h, why;
  if(exp < 3){
    h = 14;
    why = 'Para quem está começando, o 14:10 costuma ser o mais fácil de manter. Vale ficar nele uma ou duas semanas antes de pensar em mudar.';
  } else if(goals.includes('hyper')){
    h = 14;
    why = 'Com foco em ganho de massa, uma janela maior para comer (14:10) facilita bater proteína e calorias.';
  } else {
    h = 16;
    why = 'O 16:8 é o formato mais estudado. O resultado depende do total que você come no dia, não só do horário.';
  }
  return { h, why };
}
