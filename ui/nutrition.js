'use strict';
// ══════════════════════════════════
// NUTRITION
// ══════════════════════════════════
function renderNutDay() {
  const plan = getNutPlan();
  const day = plan[D.nutDay]||plan[0];
  setEl('nut-day-label', day.day);
  setEl('nut-kcal', day.kcal);
  setEl('nut-prot', day.prot+'g');
  setEl('nut-carb', day.carb+'g');
  setEl('nut-fat', day.fat+'g');
  // Update diet type badge
  const dietLabels = {balanced:'Balanceada',keto:'Keto',paleo:'Paleo',lowcarb:'Low Carb','6meals':'6 Refeições',veg:'Vegetariana'};
  const badge = document.getElementById('nut-diet-badge');
  if(badge) badge.textContent = dietLabels[D.dietType||'balanced'] || 'Balanceada';

  const container = document.getElementById('nut-meals-container');
  if(!container) return;
  container.innerHTML = (day.meals||[]).map((meal,mi)=>{
    const mKey = `day${D.nutDay}_meal${mi}`;
    const done = (D.mealChecked||{})[mKey];
    return `<div class="meal-block">
      <div class="meal-block-hd">
        <div class="meal-check${done?' done':''}" onclick="toggleMealCheck('${mKey}',this)">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="meal-block-name">${meal.name}</div>
        <div class="meal-block-kcal">${meal.kcal} kcal</div>
      </div>
      ${(meal.foods||[]).map(f=>`
        <div class="food-item">
          <div style="flex:1"><div class="food-name">${f.name}${f.subs&&f.subs.length?`<button onclick="openFoodSub('${f.name.replace(/'/g,'&apos;').replace(/"/g,'&quot;')}',${JSON.stringify(f.subs||[]).replace(/'/g,'&apos;')})" style="background:transparent;border:none;color:var(--gold);font-size:11px;cursor:pointer;padding:0 4px;font-weight:700;vertical-align:middle">↔</button>`:''}</div><div class="food-qty">${f.qty}</div></div>
          <div class="food-kcal">${f.kcal}</div>
        </div>`).join('')}
      ${meal.recipe?`
        <div class="recipe-toggle" onclick="toggleRecipe('rec-${mKey}',this)">
          <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>
          Ver receita · ${meal.recipe.time||'—'}
        </div>
        <div class="recipe-panel" id="rec-${mKey}">
          <div class="recipe-title">${meal.recipe.title}</div>
          ${(meal.recipe.steps||[]).map((s,i)=>`<div class="recipe-step"><div class="recipe-step-num">${i+1}</div><div>${s}</div></div>`).join('')}
        </div>`:''}
    </div>`;
  }).join('');

  // Log to nutrition history
  if(!D.nutritionHistory) D.nutritionHistory=[];
  const existing = D.nutritionHistory.find(n=>n.date===TODAY);
  if(!existing) D.nutritionHistory.unshift({date:TODAY, ts:Date.now(), day:D.nutDay+1, kcal:day.kcal, prot:day.prot});
  save();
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
  renderExtraFoods(); if(typeof renderJulyGoal==='function') renderJulyGoal(); if(typeof renderNutTarget==='function') renderNutTarget();
}

// soma do que foi registrado hoje (quick add, foto, manual)
function consumedToday(){
  const foods = (D.extraFoods||{})[TODAY]||[];
  const e = (D.eatenLog||{})[TODAY]||{kcal:0,prot:0};
  return {
    kcal: foods.reduce((s,f)=>s+(f.kcal||0),0) + (e.kcal||0),
    prot: foods.reduce((s,f)=>s+(f.prot||0),0) + (e.prot||0)
  };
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
    const res=await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
      body:JSON.stringify({model:'claude-opus-4-5',max_tokens:500,messages:[{role:'user',content:
        'O usuário descreve em português o que comeu. Estime porções razoáveis quando não especificadas. Retorne SOMENTE um JSON válido (sem markdown): {"items":[{"name":"nome em português","kcal":number,"prot":number}],"total_kcal":number,"total_prot":number}. Descrição: '+txt}]})
    });
    if(!res.ok) throw new Error('HTTP '+res.status);
    const j=await res.json();
    const raw=j.content[0].text.trim().replace(/^```[a-z]*\n?/,'').replace(/\n?```$/,'');
    const parsed=JSON.parse(raw);
    _quickAddResults=parsed.items||[];
    const tk=parsed.total_kcal||_quickAddResults.reduce((s,f)=>s+(f.kcal||0),0);
    const tp=parsed.total_prot||_quickAddResults.reduce((s,f)=>s+(f.prot||0),0);
    resEl.innerHTML=`<div>${_quickAddResults.map(f=>`
      <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bdr)">
        <div style="font-size:14px;color:var(--text);font-weight:600;flex:1;min-width:0">${f.name}</div>
        <div style="font-size:13px;color:var(--mid);margin-left:10px;white-space:nowrap"><span style="color:var(--gold);font-weight:700">${f.kcal} kcal</span> · ${f.prot}g P</div>
      </div>`).join('')}
      <div style="display:flex;justify-content:space-between;padding:10px 0;font-weight:700;font-size:15px">
        <span style="color:var(--text)">TOTAL</span>
        <span><span style="color:var(--gold)">${tk} kcal</span> · <span style="color:var(--text)">${tp}g proteína</span></span>
      </div></div>`;
    document.getElementById('qa-btns').style.display='';
  }catch(e){
    console.warn('[quickadd]',e);
    resEl.innerHTML='<div style="color:var(--red);text-align:center;padding:14px">Não consegui estimar. Tente descrever de outro jeito ou use o botão +.</div>';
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
  renderExtraFoods(); if(typeof renderJulyGoal==='function') renderJulyGoal(); if(typeof renderNutTarget==='function') renderNutTarget();
}
function removeExtraFood(idx){
  if(!D.extraFoods||!D.extraFoods[TODAY]) return;
  D.extraFoods[TODAY].splice(idx,1);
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
        <div style="font-size:14px;color:var(--text);font-weight:600">${f.name}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:2px">${f.time}${f.kcal?' · <span style="color:var(--gold)">'+ f.kcal+' kcal</span>':''}${f.prot?' · '+f.prot+'g P':''}</div>
      </div>
      <button onclick="removeExtraFood(${i})" style="background:transparent;border:none;color:var(--dim);font-size:18px;cursor:pointer;padding:4px 8px;line-height:1">×</button>
    </div>`).join('')
    +((totalKcal||totalProt)?`<div style="padding:8px 14px;font-size:12px;color:var(--mid);font-weight:700;text-align:right">Total do dia: <span style="color:var(--gold)">${totalKcal} kcal</span> · ${totalProt}g proteína</div>`:'');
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
      `<img src="${dataUrl}" style="max-width:100%;max-height:180px;border-radius:10px;object-fit:cover">`;
    document.getElementById('food-photo-result').innerHTML =
      '<div style="text-align:center;padding:24px 0;color:var(--dim);font-size:14px">🔍 Analisando com IA…</div>';
    document.getElementById('food-photo-btns').style.display = 'none';
    _foodPhotoResults = [];

    try {
      const res = await fetch('https://api.anthropic.com/v1/messages',{
        method:'POST',
        headers:{
          'Content-Type':'application/json',
          'x-api-key':D.apiKey,
          'anthropic-version':'2023-06-01',
          'anthropic-dangerous-direct-browser-access':'true'
        },
        body:JSON.stringify({
          model:'claude-opus-4-5',
          max_tokens:500,
          messages:[{
            role:'user',
            content:[
              {type:'image',source:{type:'base64',media_type:mediaType,data:base64}},
              {type:'text',text:'Analyze this food image. Return ONLY a valid JSON object (no markdown, no code block) with this exact structure: {"foods":[{"name":"food name in Portuguese","qty":"estimated portion","kcal":number,"prot":number,"carb":number,"fat":number}],"total_kcal":number,"tip":"one brief health tip about this meal in Portuguese (max 15 words)"}. Estimate accurately based on visible portions.'}
            ]
          }]
        })
      });
      if(!res.ok) throw new Error('HTTP '+res.status);
      const j = await res.json();
      const raw = j.content[0].text.trim();
      // strip possible markdown fences
      const jsonStr = raw.replace(/^```[a-z]*\n?/,'').replace(/\n?```$/,'');
      const parsed = JSON.parse(jsonStr);
      _foodPhotoResults = parsed.foods || [];
      const total = parsed.total_kcal || _foodPhotoResults.reduce((s,f)=>s+(f.kcal||0),0);
      document.getElementById('food-photo-result').innerHTML = `
        <div style="margin-bottom:4px">
          ${_foodPhotoResults.map((f,i)=>`
            <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bdr)">
              <div style="flex:1;min-width:0">
                <div style="font-size:14px;color:var(--text);font-weight:600">${f.name}</div>
                <div style="font-size:12px;color:var(--dim);margin-top:1px">${f.qty} · P:${f.prot}g C:${f.carb}g G:${f.fat}g</div>
              </div>
              <div style="font-size:15px;color:var(--gold);font-weight:700;margin-left:10px">${f.kcal} kcal</div>
            </div>`).join('')}
          <div style="display:flex;justify-content:space-between;padding:10px 0;font-weight:700;font-size:15px">
            <span style="color:var(--text)">TOTAL</span>
            <span style="color:var(--red)">${total} kcal</span>
          </div>
          ${parsed.tip?`<div style="font-size:12px;color:var(--mid);font-style:italic;padding:6px 0">💡 ${parsed.tip}</div>`:''}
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

function switchDietType(type) {
  D.dietType = type;
  D.nutDay = 0; // reset to day 1 when switching plan
  D.mealChecked = {}; // clear meal checks for new plan
  save();
  closeSheet('diet-switch-ov');
  renderNutDay();
  const dietLabels = {balanced:'Balanceada',keto:'Keto',paleo:'Paleo',lowcarb:'Low Carb','6meals':'6 Refeições',veg:'Vegetariana'};
  toast('Plano ' + (dietLabels[type]||type) + ' ativado ✓');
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
        <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--dim);font-weight:700">Início da Dieta</div>
        <div style="font-size:13px;color:var(--mid);margin-top:2px">Nenhum início definido</div>
      </div>
      <button onclick="openSetDietStart()" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;padding:7px 13px;cursor:pointer;letter-spacing:1px">📅 INICIAR</button>
    </div>`;
    return;
  }

  const startDate = new Date(D.dietStartDate + 'T12:00:00');
  const startStr = `${startDate.getDate()} ${months[startDate.getMonth()]} ${startDate.getFullYear()}`;
  const absoluteDay = info ? info.absoluteDay : '?';
  const isOnToday = info && D.nutDay === info.planIndex;

  const hojeBtn = (!isOnToday && info)
    ? `<button onclick="snapNutDayToToday();renderNutDay()" style="background:var(--green-bg);border:1px solid rgba(82,168,120,.3);border-radius:6px;color:var(--green);font-size:10px;font-weight:700;padding:5px 11px;cursor:pointer;white-space:nowrap">↩ HOJE</button>`
    : '';

  card.innerHTML = `<div style="padding:12px 14px;background:rgba(82,168,120,.07);border:1px solid rgba(82,168,120,.22);border-radius:var(--r)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div>
        <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--green);font-weight:700;margin-bottom:2px">📅 Dieta em Progresso</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text);line-height:1.1">DIA ${absoluteDay}</div>
        <div style="font-size:11px;color:var(--dim);margin-top:1px">Iniciada em ${startStr} · Plano dia ${(info?info.planIndex:D.nutDay)+1}/7</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
        ${hojeBtn}
        <button onclick="openSetDietStart()" style="background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:10px;font-weight:700;padding:5px 11px;cursor:pointer">✎ Alterar</button>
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
  if(!D.mealChecked) D.mealChecked={};
  const now = !D.mealChecked[key];
  D.mealChecked[key] = now;
  el.classList.toggle('done',now);
  // registra macros da refeição no log do dia (alimenta o alvo diário da Home)
  try{
    const m = key.match(/^day(\d+)_meal(\d+)$/);
    if(m){
      const plan=getNutPlan(); const day=plan[+m[1]]||plan[0]; const meal=(day.meals||[])[+m[2]];
      if(meal && day.kcal){
        const kc=meal.kcal||0, pr=Math.round((day.prot||0)*(kc/day.kcal));
        if(!D.eatenLog) D.eatenLog={};
        const e=D.eatenLog[TODAY]=D.eatenLog[TODAY]||{kcal:0,prot:0};
        e.kcal=Math.max(0, e.kcal+(now?kc:-kc));
        e.prot=Math.max(0, e.prot+(now?pr:-pr));
      }
    }
  }catch(e){}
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
        <div class="shop-check${done?' done':''}" onclick="toggleShop('${key}',this)">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="shop-name" style="${done?'text-decoration:line-through;opacity:.5':''}">${item.name}</div>
        <div class="shop-qty">${item.qty}</div>
      </div>`;
    }).join('');
    return `<div class="shop-section"><div class="shop-cat">${cat.cat}</div>${items}</div>`;
  }).join('');
}

function toggleShop(key, el) {
  if(!D.shopChecked) D.shopChecked={};
  D.shopChecked[key] = !D.shopChecked[key];
  el.classList.toggle('done',D.shopChecked[key]);
  const name = el.nextElementSibling;
  if(name) name.style.cssText = D.shopChecked[key]?'text-decoration:line-through;opacity:.5':'';
  save();
}
