'use strict';
// ══════════════════════════════════
// WATER
// ══════════════════════════════════
// Water — meta calculada pelo peso corporal, incrementos de 8oz
const WATER_OZ_EACH = 8;
function waterGoalOz(){
  const _cp = (typeof cutActivePlan==='function') ? cutActivePlan() : null;
  if(_cp) return _cp.waterOz;                       // meta de água do 6-DAY CUT
  const lbs = D.weightLbs || 175;
  // ~metade do peso (lb) em oz, arredondado p/ múltiplo de 8
  let oz = Math.round(lbs * 0.5 / 8) * 8;
  return Math.max(64, Math.min(176, oz));
}
function addWater(oz){
  const before = (D.water||0)*WATER_OZ_EACH;
  D.water = Math.max(0, (D.water||0) + oz/WATER_OZ_EACH);
  save();
  renderWater();
  updateRings();
  const goal = waterGoalOz();
  const after = D.water*WATER_OZ_EACH;
  if(oz>0 && after>=goal && before<goal){ toast('Meta de água atingida! 💧'); }
}
function initWater() { renderWater(); }
function renderWater() {
  const drank = (D.water||0)*WATER_OZ_EACH;
  const goal = waterGoalOz();
  const pct = Math.min(100, Math.round(drank/goal*100));
  setEl('water-drank', drank);
  setEl('water-goal', goal);
  const bar = document.getElementById('water-bar');
  if(bar) bar.style.width = pct+'%';
  const rem = goal - drank;
  setEl('water-remain', rem>0 ? ('Faltam '+rem+' oz para a meta') : '✓ Meta atingida — siga hidratado!');
}
