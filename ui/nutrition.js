'use strict';
// ══════════════════════════════════
// NUTRITION
// ══════════════════════════════════
function renderNutDay() {
  const plan = getNutPlan();
  const day = plan[D.nutDay]||plan[0];
  setEl('nut-day-label', esc(day.day));
  setEl('nut-kcal', day.kcal);
  setEl('nut-prot', day.prot+'g');
  setEl('nut-carb', day.carb+'g');
  setEl('nut-fat', day.fat+'g');
  const badge = document.getElementById('nut-diet-badge');
  if(badge) badge.textContent = dietLabel();
  renderNutTargetNote(day);
  renderCarnivoreCard();

  const container = document.getElementById('nut-meals-container');
  if(!container) return;
  container.innerHTML = (day.meals||[]).map((meal,mi)=>{
    const mKey = `day${D.nutDay}_meal${mi}`;
    const done = !!mealsCheckedOn(TODAY)[mKey];
    return `<div class="meal-block">
      <div class="meal-block-hd">
        <button type="button" aria-label="Marcar refeição como feita" aria-pressed="${done?'true':'false'}" class="meal-check${esc(done?' done':'')}" onclick="toggleMealCheck(${jsArg(mKey)},this)">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        <div class="meal-block-name">${esc(meal.name)}</div>
        <div class="meal-block-kcal">${esc(meal.kcal)} kcal</div>
      </div>
      ${(meal.foods||[]).map(f=>`
        <div class="food-item">
          <div style="flex:1"><div class="food-name">${esc(f.name)}${f.subs&&f.subs.length?`<button onclick="openFoodSub(${jsArg(f.name)},${jsJson(f.subs||[])})" style="background:transparent;border:none;color:var(--gold);font-size:12px;cursor:pointer;padding:0 4px;font-weight:700;vertical-align:middle">↔</button>`:''}</div><div class="food-qty">${esc(f.qty)}</div></div>
          <div class="food-kcal">${esc(f.kcal)}</div>
        </div>`).join('')}
      ${meal.recipe?`
        <button type="button" class="recipe-toggle" onclick="toggleRecipe(${jsArg('rec-'+mKey)},this)">
          <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
          Ver receita · ${esc(meal.recipe.time||'—')}
        </button>
        <div class="recipe-panel" id="rec-${esc(mKey)}">
          <div class="recipe-title">${esc(meal.recipe.title)}</div>
          ${(meal.recipe.steps||[]).map((s,i)=>`<div class="recipe-step"><div class="recipe-step-num">${esc(i+1)}</div><div>${esc(s)}</div></div>`).join('')}
        </div>`:''}
    </div>`;
  }).join('');

  // Render não grava nada: o plano é só o plano. Consumo real entra por toggleMealCheck / registro de comida.
  renderDietStartCard();
  renderExtraFoods();
}

function openAddExtraFood(){
  const n=document.getElementById('ef-name'); if(n) n.value='';
  const k=document.getElementById('ef-kcal'); if(k) k.value='';
  openSheet('extra-food-ov');
}
function saveExtraFood(){
  const name=(document.getElementById('ef-name').value||'').trim();
  const kcal=parseInt(document.getElementById('ef-kcal').value)||0;
  const prot=parseInt((document.getElementById('ef-prot')||{}).value)||0;
  if(!name){toast('Informe o nome da comida');return;}
  if(!D.extraFoods) D.extraFoods={};
  if(!D.extraFoods[TODAY]) D.extraFoods[TODAY]=[];
  const now=new Date();
  D.extraFoods[TODAY].push({name,kcal,prot,ts:Date.now(),time:now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})});
  save(); closeSheet('extra-food-ov');
  toast(name+' registrado ✓');
  renderExtraFoods(); if(typeof renderGoalCard==='function') renderGoalCard(); if(typeof renderNutTarget==='function') renderNutTarget();
}

// Refeições do plano marcadas como feitas num dia: { 'day0_meal1': {kcal, prot} }
function mealsCheckedOn(date){
  const m = (D.mealChecked||{})[date];
  return isPlainObject(m) ? m : {};
}
// Consumo REAL de um dia: comidas registradas (texto, foto, manual) + refeições do plano marcadas como feitas.
function consumedOn(date){
  const foods = (D.extraFoods||{})[date]||[];
  const marks = Object.values(mealsCheckedOn(date)).filter(Boolean);
  let meal;
  if(marks.length && marks.every(v=>isPlainObject(v))){
    meal = { kcal: marks.reduce((s,v)=>s+(v.kcal||0),0), prot: marks.reduce((s,v)=>s+(v.prot||0),0) };
  } else {
    meal = (D.eatenLog||{})[date]||{kcal:0,prot:0};      // dias antigos (antes de as marcações guardarem valores)
  }
  return {
    kcal: Math.round(foods.reduce((s,f)=>s+(f.kcal||0),0) + (meal.kcal||0)),
    prot: Math.round(foods.reduce((s,f)=>s+(f.prot||0),0) + (meal.prot||0)),
    items: foods.length, meals: marks.length,
  };
}
function consumedToday(){ return consumedOn(TODAY); }
// Dias com algum consumo registrado, do mais novo para o mais antigo.
function nutritionDays(limit){
  const set = new Set();
  for(const src of [D.extraFoods, D.eatenLog, D.mealChecked]) for(const k of Object.keys(src||{})) if(isISODate(k)) set.add(k);
  return Array.from(set).sort().reverse().map(d=>Object.assign({date:d}, consumedOn(d))).filter(d=>d.kcal>0||d.prot>0||d.items>0).slice(0, limit||30);
}

// ── QUICK ADD: descreve em texto → IA estima kcal + proteína ──
let _quickAddResults = [];
function openQuickAdd(){
  _quickAddResults = [];
  const t=document.getElementById('qa-text'); if(t) t.value='';
  document.getElementById('qa-result').innerHTML='';
  document.getElementById('qa-btns').style.display='none';
  document.getElementById('qa-estimate-btn').style.display='';
  openSheet('quickadd-ov');
}
async function runQuickAddAI(){
  const txt=(document.getElementById('qa-text').value||'').trim();
  if(!txt){ toast('Escreva o que você comeu'); return; }
  const resEl=document.getElementById('qa-result');
  if(!D.apiKey){
    // fallback manual sem IA
    resEl.innerHTML=`<div style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:10px;padding:12px;font-size:13px;color:var(--mid)">
      Sem IA configurada. Informe os totais manualmente:
      <div style="display:flex;gap:10px;margin-top:10px">
        <input id="qa-mk" type="number" inputmode="decimal" placeholder="kcal" style="flex:1;background:var(--s1);border:1px solid var(--bdr);border-radius:8px;color:var(--text);padding:8px;font-size:15px">
        <input id="qa-mp" type="number" inputmode="decimal" placeholder="proteína g" style="flex:1;background:var(--s1);border:1px solid var(--bdr);border-radius:8px;color:var(--text);padding:8px;font-size:15px">
      </div></div>`;
    _quickAddResults=[{manual:true, name:txt}];
    document.getElementById('qa-btns').style.display='';
    return;
  }
  document.getElementById('qa-estimate-btn').style.display='none';
  resEl.innerHTML='<div style="text-align:center;padding:18px 0;color:var(--dim);font-size:14px">🔍 Estimando com IA…</div>';
  try{
    const parsed=await askClaudeJson({messages:[{role:'user',content:
        'O usuário descreve em português o que comeu. Estime porções razoáveis quando não especificadas. Retorne SOMENTE um JSON válido (sem markdown): {"items":[{"name":"nome em português","kcal":number,"prot":number}],"total_kcal":number,"total_prot":number}. Descrição: '+txt}]});
    _quickAddResults=parsed.items||[];
    const tk=parsed.total_kcal||_quickAddResults.reduce((s,f)=>s+(f.kcal||0),0);
    const tp=parsed.total_prot||_quickAddResults.reduce((s,f)=>s+(f.prot||0),0);
    resEl.innerHTML=`<div>${_quickAddResults.map(f=>`
      <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bdr)">
        <div style="font-size:14px;color:var(--text);font-weight:600;flex:1;min-width:0">${esc(f.name)}</div>
        <div style="font-size:13px;color:var(--mid);margin-left:10px;white-space:nowrap"><span style="color:var(--gold);font-weight:700">${esc(f.kcal)} kcal</span> · ${esc(f.prot)}g P</div>
      </div>`).join('')}
      <div style="display:flex;justify-content:space-between;padding:10px 0;font-weight:700;font-size:15px">
        <span style="color:var(--text)">TOTAL</span>
        <span><span style="color:var(--gold)">${esc(tk)} kcal</span> · <span style="color:var(--text)">${esc(tp)}g proteína</span></span>
      </div></div>`;
    document.getElementById('qa-btns').style.display='';
  }catch(e){
    console.warn('[quickadd]',e);
    resEl.innerHTML='<div style="color:var(--red);text-align:center;padding:14px">'+esc(isAiError(e)&&e.code!=='bad_json'?aiErrorText(e):'Não consegui estimar. Tente descrever de outro jeito ou use o botão +.')+'</div>';
    document.getElementById('qa-estimate-btn').style.display='';
  }
}
function saveQuickAdd(){
  if(!_quickAddResults.length){ closeSheet('quickadd-ov'); return; }
  if(!D.extraFoods) D.extraFoods={};
  if(!D.extraFoods[TODAY]) D.extraFoods[TODAY]=[];
  const now=new Date();
  const time=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  if(_quickAddResults[0] && _quickAddResults[0].manual){
    const kcal=parseInt((document.getElementById('qa-mk')||{}).value)||0;
    const prot=parseInt((document.getElementById('qa-mp')||{}).value)||0;
    D.extraFoods[TODAY].push({name:_quickAddResults[0].name,kcal,prot,ts:Date.now(),time,quick:true});
  } else {
    _quickAddResults.forEach(f=>{
      D.extraFoods[TODAY].push({name:f.name,kcal:f.kcal||0,prot:f.prot||0,ts:Date.now(),time,quick:true});
    });
  }
  save();
  closeSheet('quickadd-ov');
  toast('Registrado no seu dia ✓');
  renderExtraFoods(); if(typeof renderGoalCard==='function') renderGoalCard(); if(typeof renderNutTarget==='function') renderNutTarget();
}
function removeExtraFood(idx){
  if(!D.extraFoods||!D.extraFoods[TODAY]) return;
  const gone=D.extraFoods[TODAY].splice(idx,1)[0];
  if(gone && gone.ts) tombstone('extraFoods', gone.ts);     // senão o sync traria o item de volta
  if(!D.extraFoods[TODAY].length) delete D.extraFoods[TODAY];
  save(); renderExtraFoods();
}
function renderExtraFoods(){
  const list=document.getElementById('extra-foods-list'); if(!list) return;
  const foods=(D.extraFoods||{})[TODAY]||[];
  if(!foods.length){
    list.innerHTML='<div style="font-size:13px;color:var(--dim);padding:12px 14px;text-align:center">Nenhuma comida extra hoje 👍</div>';
    return;
  }
  const totalKcal=foods.reduce((s,f)=>s+(f.kcal||0),0);
  const totalProt=foods.reduce((s,f)=>s+(f.prot||0),0);
  list.innerHTML=foods.map((f,i)=>`
    <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--bdr)">
      <div>
        <div style="font-size:14px;color:var(--text);font-weight:600">${esc(f.name)}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:2px">${esc(f.time)}${f.kcal?' · <span style="color:var(--gold)">'+ esc(f.kcal)+' kcal</span>':''}${esc(f.prot?' · '+f.prot+'g P':'')}</div>
      </div>
      <button onclick="removeExtraFood(${jsVal(i)})" style="background:transparent;border:none;color:var(--dim);font-size:18px;cursor:pointer;padding:4px 8px;line-height:1">×</button>
    </div>`).join('')
    +((totalKcal||totalProt)?`<div style="padding:8px 14px;font-size:12px;color:var(--mid);font-weight:700;text-align:right">Total do dia: <span style="color:var(--gold)">${esc(totalKcal)} kcal</span> · ${esc(totalProt)}g proteína</div>`:'');
}

let _foodPhotoResults = [];

function openFoodCamera(){
  document.getElementById('food-cam-input').click();
}

async function handleFoodPhoto(input){
  const file = input.files[0];
  if(!file) return;
  input.value = '';

  if(!D.apiKey){
    // Open a simplified capture sheet anyway, but explain
    toast('Configure sua API Key para análise por IA');
    openSheet('api-ov');
    return;
  }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const dataUrl = ev.target.result;
    const base64 = dataUrl.split(',')[1];
    const mediaType = (file.type && file.type.startsWith('image/')) ? file.type : 'image/jpeg';

    openSheet('food-photo-ov');
    document.getElementById('food-photo-preview').innerHTML =
      `<img src="${esc(dataUrl)}" style="max-width:100%;max-height:180px;border-radius:10px;object-fit:cover">`;
    document.getElementById('food-photo-result').innerHTML =
      '<div style="text-align:center;padding:24px 0;color:var(--dim);font-size:14px">🔍 Analisando com IA…</div>';
    document.getElementById('food-photo-btns').style.display = 'none';
    _foodPhotoResults = [];

    try {
      const parsed = await askClaudeJson({messages:[{role:'user',content:[
              {type:'image',source:{type:'base64',media_type:mediaType,data:base64}},
              {type:'text',text:'Analyze this food image. Return ONLY a valid JSON object (no markdown, no code block) with this exact structure: {"foods":[{"name":"food name in Portuguese","qty":"estimated portion","kcal":number,"prot":number,"carb":number,"fat":number}],"total_kcal":number,"tip":"one brief health tip about this meal in Portuguese (max 15 words)"}. Estimate accurately based on visible portions.'}
            ]}]});
      _foodPhotoResults = parsed.foods || [];
      const total = parsed.total_kcal || _foodPhotoResults.reduce((s,f)=>s+(f.kcal||0),0);
      document.getElementById('food-photo-result').innerHTML = `
        <div style="margin-bottom:4px">
          ${_foodPhotoResults.map((f,i)=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bdr)">
              <div style="flex:1;min-width:0">
                <div style="font-size:14px;color:var(--text);font-weight:600">${esc(f.name)}</div>
                <div style="font-size:12px;color:var(--dim);margin-top:1px">${esc(f.qty)} · P:${esc(f.prot)}g C:${esc(f.carb)}g G:${esc(f.fat)}g</div>
              </div>
              <div style="font-size:15px;color:var(--gold);font-weight:700;margin-left:10px">${esc(f.kcal)} kcal</div>
            </div>`).join('')}
          <div style="display:flex;justify-content:space-between;padding:10px 0;font-weight:700;font-size:15px">
            <span style="color:var(--text)">TOTAL</span>
            <span style="color:var(--red)">${esc(total)} kcal</span>
          </div>
          ${parsed.tip?`<div style="font-size:12px;color:var(--mid);font-style:italic;padding:6px 0">💡 ${esc(parsed.tip)}</div>`:''}
        </div>`;
      document.getElementById('food-photo-btns').style.display = '';
    } catch(e){
      console.warn('[food-photo]',e);
      document.getElementById('food-photo-result').innerHTML =
        `<div style="color:var(--red);text-align:center;padding:16px">Não consegui identificar. Tente uma foto mais iluminada e próxima.</div>`;
    }
  };
  reader.readAsDataURL(file);
}

function saveFoodPhotoResult(){
  if(!_foodPhotoResults.length) return;
  if(!D.extraFoods) D.extraFoods={};
  if(!D.extraFoods[TODAY]) D.extraFoods[TODAY]=[];
  const now = new Date();
  const time = now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  _foodPhotoResults.forEach(f=>{
    D.extraFoods[TODAY].push({name:f.name,kcal:f.kcal,prot:f.prot,ts:Date.now(),time,fromPhoto:true});
  });
  save();
  closeSheet('food-photo-ov');
  toast('Alimentos registrados ✓');
  renderExtraFoods();
}

function changeNutDay(dir) {
  const plan = getNutPlan();
  D.nutDay = Math.max(0, Math.min(plan.length-1, D.nutDay+dir));
  save(); renderNutDay();
}

// A meta é a mesma da Home (estTargets). O cardápio é uma sugestão: aqui fica claro quanto ele soma e quanto falta ou sobra.
function renderNutTargetNote(day){
  const el=document.getElementById('nut-target-note'); if(!el) return;
  const t=estTargets();
  const dk=day.kcal-t.cal, dp=day.prot-t.protein;
  const near=Math.abs(dk)<=t.cal*0.05;
  let tip='';
  if(!near && dk<0) tip=` Faltam cerca de ${Math.abs(dk)} kcal para a meta: aumente as porções ou registre um lanche.`;
  else if(!near && dk>0) tip=` Passa cerca de ${dk} kcal da meta: reduza as porções de gordura e carboidrato.`;
  if(dp<-10) tip+=` Proteína do cardápio fica ${Math.abs(dp)} g abaixo da meta.`;
  el.innerHTML=`<strong style="color:var(--text)">Sua meta de hoje: ${esc(t.cal)} kcal e ${esc(t.protein)} g de proteína.</strong> Este cardápio soma ${esc(day.kcal)} kcal e ${esc(day.prot)} g.${esc(tip)}`
    + ((t.calClamped||t.protClamped)?`<div style="margin-top:6px;color:var(--gold)">Sua meta foi ajustada para o mínimo seguro (${esc(t.calFloor)} kcal, ${esc(t.protFloor)} g). ${esc(PRO_GUIDANCE)}</div>`:'');
}

// ── Carnívora: fase, prazo, guia de adaptação e aviso ──
function carnivoreState(){ if(!isPlainObject(D.carnivore)) D.carnivore={phase:'corte',weeks:CARNIVORE_MAX_WEEKS_ALONE,startISO:null}; return D.carnivore; }
function renderCarnivoreCard(){
  const el=document.getElementById('carnivore-card'); if(!el) return;
  if(D.dietType!=='carnivore'){ el.innerHTML=''; return; }
  const st=carnivoreStatus(carnivoreState(), TODAY);
  const water=carnivoreWaterMl(currentWeightLbs());
  const phaseBtn=(k)=>`<button type="button" onclick="setCarnivorePhase(${jsArg(k)})" aria-pressed="${st.phase===k?'true':'false'}" style="flex:1;min-height:44px;border-radius:8px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid ${st.phase===k?'var(--gold)':'var(--bdr)'};background:${st.phase===k?'var(--gold-bg)':'var(--s2)'};color:${st.phase===k?'var(--gold)':'var(--mid)'}">${esc(CARNIVORE_PHASES[k].label)}</button>`;
  const prazo = st.started
    ? (st.done ? `Prazo planejado de ${st.weeks} semanas concluído. Hora de decidir o próximo passo com calma.` : `Dia ${st.day} de ${st.plannedDays} (${st.weeks} semanas planejadas).`)
    : `Duração planejada: ${st.weeks} semanas. A contagem começa quando você marcar o início.`;
  el.innerHTML=`
  <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px">
    <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:10px">Dieta Carnívora</div>
    <div style="display:flex;gap:8px;margin-bottom:8px">${phaseBtn('corte')}${phaseBtn('manutencao')}</div>
    <div style="font-size:13px;color:var(--mid);line-height:1.5;margin-bottom:10px">${esc(CARNIVORE_PHASES[st.phase].desc)} As porções abaixo são calculadas pelo seu peso e pela sua meta.</div>
    <div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--bdr)">
      <div style="flex:1;font-size:14px;color:var(--text);line-height:1.4">${esc(prazo)}</div>
      <button type="button" onclick="editCarnivoreDuration()" style="min-height:44px;padding:0 12px;border-radius:8px;border:1px solid var(--bdr);background:var(--s2);color:var(--gold);font-size:13px;font-weight:700;cursor:pointer">${esc(st.started?'Ajustar':'Definir prazo')}</button>
    </div>
    ${st.needsFollowUp?`<div role="alert" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.4);border-radius:8px;padding:12px;font-size:14px;color:var(--text);line-height:1.5;margin-bottom:10px"><strong>Mais de ${esc(CARNIVORE_MAX_WEEKS_ALONE)} semanas pede acompanhamento.</strong> Para manter a dieta por esse tempo, faça acompanhamento médico ou nutricional e exames periódicos: colesterol e frações, glicemia, função dos rins e do fígado, ácido úrico e eletrólitos.</div>`:''}
    <details style="border-top:1px solid var(--bdr);padding-top:10px">
      <summary style="min-height:44px;display:flex;align-items:center;font-size:14px;font-weight:700;color:var(--gold);cursor:pointer">Guia de adaptação</summary>
      <div style="font-size:14px;color:var(--mid);line-height:1.6">
        <p style="margin:6px 0"><strong style="color:var(--text)">O que entra:</strong> carnes bovinas, aves, peixes, ovos, caldo de ossos, manteiga e sal. Sem vegetais, frutas, grãos ou açúcar.</p>
        <p style="margin:6px 0"><strong style="color:var(--text)">Água:</strong> moderada, de 30 a 40 ml por kg${water?` (para você, cerca de ${esc((water.min/1000).toFixed(1).replace('.',','))} a ${esc((water.max/1000).toFixed(1).replace('.',','))} litros por dia)`:''}. Beber muito mais que isso dilui o sódio.</p>
        <p style="margin:6px 0"><strong style="color:var(--text)">Sal e eletrólitos:</strong> nas primeiras semanas o corpo elimina mais sódio. Salgue a comida a gosto e use o caldo de ossos salgado todo dia.</p>
        <p style="margin:6px 0"><strong style="color:var(--text)">Primeiros dias:</strong> é comum sentir menos energia e ter mudança no intestino. Costuma passar em uma a duas semanas.</p>
        <p style="margin:6px 0"><strong style="color:var(--text)">Pare e procure um profissional se tiver:</strong> tontura que não passa, fadiga excessiva, palpitação, cãibras fortes, dor no peito, desmaio ou mal-estar que piora.</p>
      </div>
    </details>
    <div style="font-size:13px;color:var(--dim);line-height:1.5;margin-top:10px">Dieta restritiva. O app ajuda a organizar as porções, não substitui médico nem nutricionista. Não é indicada na gestação, na amamentação, nem para quem tem doença renal, cardíaca ou gota sem liberação profissional.</div>
  </div>`;
}
function setCarnivorePhase(k){
  if(!CARNIVORE_PHASES[k]) return;
  carnivoreState().phase=k; setGoalValue('calGoal', null); setGoalValue('proteinGoal', null); save(); renderNutDay();
  if(typeof renderNutTarget==='function') renderNutTarget();
  if(typeof renderGoalCard==='function') renderGoalCard();
}
async function editCarnivoreDuration(){
  const c=carnivoreState();
  const w=await uiChoose({ title:'Duração planejada da fase', text:'Escolha por quanto tempo pretende seguir. Acima de 4 semanas o app pede acompanhamento médico ou nutricional e exames.',
    options:[{label:'2 semanas',value:2},{label:'4 semanas',value:4},{label:'8 semanas, com acompanhamento',value:8},{label:'12 semanas, com acompanhamento',value:12}] });
  if(!w) return;
  c.weeks=w;
  if(!c.startISO) c.startISO=TODAY;
  save(); renderCarnivoreCard(); toast('Prazo da fase salvo');
}

async function switchDietType(type) {
  if(type==='carnivore' && D.dietType!=='carnivore'){
    const lim=((D.userProfile||{}).limitations)||[];
    const risk=lim.includes('heart')||lim.includes('pregnancy');
    const ok=await uiConfirm((risk?'Você marcou condição cardíaca ou gestação no seu perfil. Esta dieta só deve ser feita com liberação do seu médico. ':'')
        +'É uma dieta restritiva: só alimentos de origem animal, sem vegetais nem carboidratos. Use como fase com prazo. As metas de caloria e proteína passam a ser calculadas pelo seu peso, pela sua meta e pela fase. Para manter por mais de 4 semanas, faça acompanhamento médico ou nutricional e exames.', { title:'Dieta Carnívora', ok:'Entendi, ativar', cancel:'Agora não' });
    if(!ok) return;
    const c=carnivoreState(); c.startISO=TODAY; if(!c.weeks) c.weeks=CARNIVORE_MAX_WEEKS_ALONE;
    setGoalValue('calGoal', null); setGoalValue('proteinGoal', null);      // na Carnívora as metas vêm do peso, da meta e da fase
  }
  D.dietType = type;
  D.nutDay = 0; // reset to day 1 when switching plan
  const marks=mealsCheckedOn(TODAY), vals=Object.values(marks), eaten=(D.eatenLog||{})[TODAY];
  if(vals.length){
    undoRecord('mealPlan', TODAY, Math.max(0, ...vals.map(v=>(v && v.ts)||0)));
    // o total continua contado e diz de quais refeições veio
    if(eaten && vals.every(v=>isPlainObject(v))) D.eatenLog[TODAY]=Object.assign({}, eaten, {ts:recordTs('eatenLog', TODAY, eaten.ts), meals:marks});
  }
  if(D.mealChecked) delete D.mealChecked[TODAY]; // as marcações de hoje eram do plano anterior (o que já foi comido continua contado)
  save();
  closeSheet('diet-switch-ov');
  renderNutDay();
  if(typeof renderNutTarget==='function') renderNutTarget();
  toast('Plano ' + dietLabel(type) + ' ativado');
}

// ── Diet start date tracking ──────────────────────────────────
function getDietDayInfo() {
  if(!D.dietStartDate) return null;
  const start = new Date(D.dietStartDate);
  start.setHours(0,0,0,0);
  const now = new Date();
  now.setHours(0,0,0,0);
  const diffDays = Math.round((now - start) / 86400000);
  if(diffDays < 0) return null; // start is in the future
  const absoluteDay = diffDays + 1; // Day 1 = the start date itself
  const plan = getNutPlan();
  const planIndex = diffDays % plan.length;
  return { absoluteDay, planIndex };
}

function snapNutDayToToday() {
  const info = getDietDayInfo();
  if(info) D.nutDay = info.planIndex;
}

function renderDietStartCard() {
  const card = document.getElementById('diet-start-card');
  if(!card) return;
  const info = getDietDayInfo();
  const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];

  if(!D.dietStartDate) {
    card.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:var(--s1);border:1px dashed var(--bdr2);border-radius:var(--r)">
      <div>
        <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--dim);font-weight:700">Início da Dieta</div>
        <div style="font-size:13px;color:var(--mid);margin-top:2px">Nenhum início definido</div>
      </div>
      <button onclick="openSetDietStart()" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:12px;font-weight:700;padding:7px 13px;cursor:pointer;letter-spacing:1px">📅 INICIAR</button>
    </div>`;
    return;
  }

  const startDate = new Date(D.dietStartDate + 'T12:00:00');
  const startStr = `${startDate.getDate()} ${months[startDate.getMonth()]} ${startDate.getFullYear()}`;
  const absoluteDay = info ? info.absoluteDay : '?';
  const isOnToday = info && D.nutDay === info.planIndex;

  const hojeBtn = (!isOnToday && info)
    ? `<button onclick="snapNutDayToToday();renderNutDay()" style="background:var(--green-bg);border:1px solid rgba(82,168,120,.3);border-radius:6px;color:var(--green);font-size:12px;font-weight:700;padding:5px 11px;cursor:pointer;white-space:nowrap">↩ HOJE</button>`
    : '';

  card.innerHTML = `<div style="padding:12px 14px;background:rgba(82,168,120,.07);border:1px solid rgba(82,168,120,.22);border-radius:var(--r)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div>
        <div style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--green);font-weight:700;margin-bottom:2px">📅 Dieta em Progresso</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text);line-height:1.1">DIA ${esc(absoluteDay)}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:1px">Iniciada em ${esc(startStr)} · Plano dia ${esc((info?info.planIndex:D.nutDay)+1)}/7</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
        ${hojeBtn}
        <button onclick="openSetDietStart()" style="background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:12px;font-weight:700;padding:5px 11px;cursor:pointer">✎ Alterar</button>
      </div>
    </div>
  </div>`;
}

function openSetDietStart() {
  const inp = document.getElementById('diet-start-input');
  if(inp) {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth()+1).padStart(2,'0');
    const dd = String(today.getDate()).padStart(2,'0');
    inp.value = D.dietStartDate || `${yyyy}-${mm}-${dd}`;
  }
  openSheet('diet-start-ov');
}

function confirmSetDietStart() {
  const inp = document.getElementById('diet-start-input');
  if(!inp || !inp.value) { toast('Selecione uma data'); return; }
  D.dietStartDate = inp.value; // stored as YYYY-MM-DD
  snapNutDayToToday();
  save();
  closeSheet('diet-start-ov');
  renderNutDay();
  toast('✓ Início da dieta registrado');
}

function toggleMealCheck(key, el) {
  if(!isPlainObject(D.mealChecked)) D.mealChecked={};
  const day = D.mealChecked[TODAY] = isPlainObject(D.mealChecked[TODAY]) ? D.mealChecked[TODAY] : {};
  const now = !day[key];
  if(now){
    // guarda os valores da refeição junto com a marcação: o total do dia é sempre a soma do que está marcado
    let kc=0, pr=0;
    const m = key.match(/^day(\d+)_meal(\d+)$/);
    if(m){
      const plan=getNutPlan(); const pd=plan[+m[1]]||plan[0]; const meal=((pd&&pd.meals)||[])[+m[2]];
      if(meal){ kc=meal.kcal||0; pr=meal.prot||0; }
    }
    const troca=(D.tomb||{})['mealPlan:'+TODAY];               // trocou de dieta hoje: esta substitui as do plano anterior
    day[key]={kcal:kc, prot:pr, ts:recordTs('mealChecked', TODAY+'|'+key, troca)};
    if(troca) addTomb(D, 'mealOld', TODAY, troca);
  } else {
    undoRecord('mealChecked', TODAY+'|'+key, day[key].ts);     // senão o sync traria a marca de volta
    delete day[key];
  }
  if(el) { el.classList.toggle('done',now); el.setAttribute('aria-pressed', now?'true':'false'); }
  // espelho por dia (fica guardado mais tempo que as marcações) para o histórico
  const marks=Object.values(day).filter(v=>isPlainObject(v));
  if(!D.eatenLog) D.eatenLog={};
  const eatenTs=(D.eatenLog[TODAY]||{}).ts;
  if(marks.length) D.eatenLog[TODAY]={ts:recordTs('eatenLog', TODAY, eatenTs), kcal:marks.reduce((s,v)=>s+(v.kcal||0),0), prot:marks.reduce((s,v)=>s+(v.prot||0),0), meals:Object.fromEntries(Object.entries(day).filter(([,v])=>isPlainObject(v)))};
  else { undoRecord('eatenLog', TODAY, eatenTs); delete D.eatenLog[TODAY]; }
  save();
  if(typeof renderNutTarget==='function') renderNutTarget();
}

function toggleRecipe(id, btn) {
  const panel = document.getElementById(id); if(!panel) return;
  panel.classList.toggle('open');
  const svg = btn.querySelector('svg');
  if(svg) svg.style.transform = panel.classList.contains('open')?'rotate(180deg)':'';
}

function renderShoppingList() {
  const list = document.getElementById('shop-list'); if(!list) return;
  const shop = SHOPPING[lang]||SHOPPING.pt;
  list.innerHTML = shop.map(cat => {
    const items = cat.items.map((item,i)=>{
      const key = cat.cat+'_'+i;
      const done = (D.shopChecked||{})[key];
      return `<div class="shop-item">
        <button type="button" aria-label="Marcar item como comprado" aria-pressed="${done?'true':'false'}" class="shop-check${esc(done?' done':'')}" onclick="toggleShop(${jsArg(key)},this)">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </button>
        <div class="shop-name" style="${esc(done?'text-decoration:line-through;opacity:.5':'')}">${esc(item.name)}</div>
        <div class="shop-qty">${esc(item.qty)}</div>
      </div>`;
    }).join('');
    return `<div class="shop-section"><div class="shop-cat">${esc(cat.cat)}</div>${items}</div>`;
  }).join('');
}

function toggleShop(key, el) {
  if(!D.shopChecked) D.shopChecked={};
  D.shopChecked[key] = !D.shopChecked[key];
  D.shopTs = D.shopTs || {}; D.shopTs[key] = Math.max(Date.now(), (D.shopTs[key]||0)+1);
  el.classList.toggle('done',D.shopChecked[key]); el.setAttribute('aria-pressed', D.shopChecked[key]?'true':'false');
  const name = el.nextElementSibling;
  if(name) name.style.cssText = D.shopChecked[key]?'text-decoration:line-through;opacity:.5':'';
  save();
}

// ── Substituições de alimentos ──
// Tabela de substituição de alimentos (ebook Renato Cariani)
const SUB_GROUPS = {
  carbcombo: { title:'Carboidrato + Leguminosa', desc:'Combinações equivalentes (~250 kcal · ~50g carbo · ~10g proteína)', items:[
    { name:'Arroz branco + feijão carioca', info:'165g + 140g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Arroz integral + feijão preto', info:'160g + 140g · 47g carbo · 10g prot · 246 kcal' },
    { name:'Cuscuz de milho + lentilha', info:'130g + 120g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Batata-doce + grão-de-bico', info:'150g + 120g · 48g carbo · 9g prot · 237 kcal' },
    { name:'Inhame + feijão-fradinho', info:'160g + 130g · 50g carbo · 10g prot · 249 kcal' },
    { name:'Quinoa + lentilha', info:'130g + 130g · 49g carbo · 11g prot · 258 kcal' },
    { name:'Macarrão integral + ervilha', info:'140g + 130g · 48g carbo · 10g prot · 250 kcal' },
  ]},
  carb: { title:'Carboidratos complexos', desc:'Porções equivalentes (~50g carbo · ~170 kcal)', items:[
    { name:'Mandioca cozida', info:'210g · 50g carbo · 2,6g fibra · 170 kcal' },
    { name:'Arroz branco cozido', info:'185g · 50g carbo · 4g prot · 170 kcal' },
    { name:'Batata-doce cozida', info:'265g · 50g carbo · 4g fibra · 170 kcal' },
    { name:'Inhame cozido', info:'250g · 50g carbo · 3g fibra · 170 kcal' },
    { name:'Cuscuz de milho cozido', info:'220g · 50g carbo · 1,5g fibra · 170 kcal' },
    { name:'Aveia em flocos', info:'65g · 50g carbo · 7g prot · 273 kcal' },
    { name:'Milho verde cozido (grãos)', info:'200g · 50g carbo · 5g prot · 238 kcal' },
  ]},
  protein: { title:'Fontes de proteína', desc:'Porções equivalentes (~32g de proteína)', items:[
    { name:'Frango grelhado (sassami)', info:'140g · 32g prot · 3g gord · 165 kcal' },
    { name:'Carne bovina magra (patinho)', info:'145g · 32g prot · 6g gord · 190 kcal' },
    { name:'Tilápia grelhada', info:'160g · 32g prot · 3g gord · 160 kcal' },
    { name:'Ovos inteiros cozidos', info:'4 unidades (200g) · 28g prot · 280 kcal' },
    { name:'Whey protein concentrado', info:'1 scoop (30g) · 25g prot · 120 kcal' },
    { name:'Sardinha em lata (na água)', info:'2 latas (170g) · 30g prot · 210 kcal' },
    { name:'Tofu firme grelhado', info:'250g · 32g prot · 10g gord · 240 kcal' },
    { name:'Queijo cottage (baixa gordura)', info:'220g · 30g prot · 4g gord · 180 kcal' },
    { name:'Grão-de-bico cozido', info:'240g · 15g prot · 35g carbo · 250 kcal' },
  ]},
  whey: { title:'Substitutos do whey protein', desc:'Equivalentes a 1 scoop de whey (~24g proteína)', items:[
    { name:'Whey protein concentrado', info:'30g (1 scoop) · 24g prot · 120 kcal' },
    { name:'Frango grelhado (sassami)', info:'120g · 26g prot · 130 kcal' },
    { name:'Carne magra (patinho) grelhada', info:'120g · 25g prot · 160 kcal' },
    { name:'Tilápia grelhada', info:'140g · 26g prot · 130 kcal' },
    { name:'Clara de ovo cozida', info:'10 unidades (330g) · 28g prot · 145 kcal' },
    { name:'Tofu firme grelhado', info:'200g · 24g prot · 190 kcal' },
    { name:'Queijo cottage', info:'200g · 24g prot · 160 kcal' },
    { name:'Pasta de amendoim + ½ scoop whey', info:'15g + 15g · 23g prot · 150 kcal' },
    { name:'Proteína vegetal em pó (ervilha/arroz)', info:'30g · 22g prot · 125 kcal' },
  ]},
  cereal: { title:'Cereais e fibras', desc:'Opções equivalentes para o lanche', items:[
    { name:'Aveia em flocos', info:'15g · 9g carbo · 1,5g fibra · 57 kcal' },
    { name:'Farelo de aveia', info:'15g · 8g carbo · 2g fibra · 54 kcal' },
    { name:'Farelo de trigo', info:'10g · 4g carbo · 3,5g fibra · 35 kcal' },
    { name:'Granola sem açúcar', info:'15g · 10g carbo · 1,5g fibra · 60 kcal' },
    { name:'Farinha de linhaça dourada', info:'10g · 3g carbo · 3g fibra · 55 kcal' },
    { name:'Chia (sementes)', info:'10g · 4g carbo · 4g fibra · 58 kcal' },
  ]},
  fruit: { title:'Frutas e opções', desc:'Frutas equivalentes (~20g carbo · ~80 kcal)', items:[
    { name:'Melão', info:'300g · 21g carbo · 80 kcal' },
    { name:'Maçã com casca', info:'160g (1 grande) · 21g carbo · 82 kcal' },
    { name:'Laranja com bagaço', info:'180g (1 unid.) · 20g carbo · 78 kcal' },
    { name:'Melancia', info:'300g · 22g carbo · 85 kcal' },
    { name:'Mamão formosa', info:'220g (1 fatia) · 22g carbo · 90 kcal' },
    { name:'Banana-prata', info:'100g (1 média) · 22g carbo · 89 kcal' },
    { name:'Pêra', info:'150g (1 média) · 20g carbo · 85 kcal' },
    { name:'Água de coco natural', info:'300ml · 18g carbo · 70 kcal' },
  ]},
};

function foodSubGroup(f){
  const n = (f||'').toLowerCase();
  if(/folhas|legumes/.test(n)) return null;
  if(n.includes('+') && /feij[aã]o|lentilha|ervilha|gr[aã]o|milho|quinoa/.test(n)) return 'carbcombo';
  if(/whey/.test(n)) return 'whey';
  if(/frango|bife|carne|til[aá]pia|salm[aã]o|atum|sardinha|\bovo|omelete|tofu|cottage/.test(n)) return 'protein';
  if(/aveia|granola|farelo|linha[cç]a|\bchia/.test(n)) return 'cereal';
  if(/mel[aã]o|melancia|banana|mam[aã]o|morango|\buva|abacaxi|p[eê]ra|ma[cç][aã]|laranja/.test(n)) return 'fruit';
  if(/mandioca|arroz|batata|inhame|macarr[aã]o|cuscuz|mandioquinha|baroa|tapioca/.test(n)) return 'carb';
  return null;
}

function openFoodSub(groupKeyOrName, foodLabelOrSubs){
  // If second arg is an array, it's inline subs from NUT_PLANS
  if(Array.isArray(foodLabelOrSubs)){
    const foodName = groupKeyOrName;
    const subs = foodLabelOrSubs;
    setEl('foodsub-title', 'SUBSTITUIÇÕES');
    setEl('foodsub-desc', `Alternativas para <strong style="color:var(--gold)">${esc(foodName)}</strong>`);
    const list = document.getElementById('foodsub-list');
    list.innerHTML = subs.map(it=>`
      <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:13px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:3px">${esc(it.name)}</div>
          <div style="font-size:12px;color:var(--mid)">${esc(it.qty)}${esc(it.kcal?' · '+it.kcal+' kcal':'')}</div>
        </div>
        <div style="font-size:13px;color:var(--gold);font-weight:700">${esc(it.kcal||'—')} kcal</div>
      </div>`).join('');
    track('food_sub_open', {food:foodName});
    openSheet('foodsub-ov');
    return;
  }
  // Legacy: groupKey + foodLabel from SUB_GROUPS
  const g = SUB_GROUPS[groupKeyOrName];
  if(!g) return;
  setEl('foodsub-title', esc(g.title));
  setEl('foodsub-desc', `Substituições para <strong style="color:var(--gold)">${esc(foodLabelOrSubs)}</strong> — ${esc(g.desc)}`);
  const list = document.getElementById('foodsub-list');
  list.innerHTML = g.items.map(it=>`
    <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:13px">
      <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:3px">${esc(it.name)}</div>
      <div style="font-size:12px;color:var(--mid)">${esc(it.info)}</div>
    </div>`).join('');
  track('food_sub_open', {group:groupKeyOrName});
  openSheet('foodsub-ov');
}

