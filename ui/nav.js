'use strict';
// ══════════════════════════════════
// NAVIGATION
// ══════════════════════════════════
function goPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('on'));
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('on'));
  document.getElementById('pg-'+id).classList.add('on');
  const navEl = document.getElementById('nav-'+id);
  if(navEl) navEl.classList.add('on');
  if (id==='history') { renderWeightPage(); renderWorkoutHistory(); renderFastHistory2(); renderNutHistory(); }
  if (id==='seca') { renderSecaHoje(); buildSecaTreino(); renderSecaDiet(); }
  if (id==='profile') { renderProfilePage(); }
  if (id==='fast') { renderFastCoach(); renderBiohack(); renderFastLibrary(); renderFastChips(); renderEvolution(); }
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
    why = 'Você está no começo do jejum. O 14:10 adapta seu corpo sem sofrimento — domine-o por 1-2 semanas antes de subir.';
  } else if(goals.includes('hyper')){
    h = 14;
    why = 'Seu foco é ganho de massa. Uma janela de alimentação maior (14:10) facilita comer proteína e calorias suficientes pra crescer.';
  } else if(goals.includes('fat')){
    h = exp > 15 ? 18 : 16;
    why = exp > 15
      ? 'Pra perda de gordura, o 18:6 estende a queima — e você já tem rodagem suficiente pra encarar.'
      : 'Pra perda de gordura, o 16:8 é o ponto ideal entre resultado e algo que dá pra manter todo dia.';
  } else if(goals.includes('recomp')){
    h = 16;
    why = 'Recomposição pede equilíbrio: o 16:8 favorece a queima de gordura sem comprometer a recuperação muscular.';
  } else {
    h = 16;
    why = 'O 16:8 é o protocolo mais estudado e equilibrado — ótima escolha pra saúde, energia e constância.';
  }
  return { h, why };
}
