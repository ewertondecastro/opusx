'use strict';
// ══════════════════════════════════
// WEIGHT
// ══════════════════════════════════
function setUnit(u) {
  D.weightUnit=u; save();
  document.getElementById('ut-lbs').classList.toggle('on',u==='lbs');
  document.getElementById('ut-kg').classList.toggle('on',u==='kg');
  document.getElementById('w-unit').textContent=' '+( u==='kg'?'kg':'lbs');
  document.getElementById('w-input').placeholder=u==='kg'?'75':'165';
  renderWeightPage();
}

function dispW(lbs){return D.weightUnit==='kg'?(lbs*0.453592).toFixed(1):lbs?lbs.toFixed(1):'—';}
function inpToLbs(v){return D.weightUnit==='kg'?v/0.453592:v;}

function logWeight(){
  const v=parseFloat(document.getElementById('w-input').value);
  if(!v||v<5||v>700){toast(tr('t_weight_inv'));return;}
  const lbs=inpToLbs(v);
  track('weight_logged', {lbs:Math.round(lbs)});
  if(!D.weightLog)D.weightLog=[];
  D.weightLog=D.weightLog.filter(w=>w.date!==TODAY);
  D.weightLog.push({date:TODAY,lbs,ts:Date.now()});
  D.weightLog=D.weightLog.slice(-90);
  D.weightLbs=lbs; save();
  document.getElementById('w-input').value='';
  renderWeightPage();
  setEl('h-weight',D.weightLbs?(dispW(D.weightLbs)+' '+(D.weightUnit==='kg'?'kg':'lbs')):'—');
  toast(tr('t_weight_ok'));
}

function renderWeightPage(){
  const cur=D.weightLog&&D.weightLog.length?D.weightLog[D.weightLog.length-1].lbs:null;
  const goal=goalTargetLbs(), hin=D.heightIn;
  setEl('w-cur',cur?dispW(cur):'—');
  const goalDisp=goal?(D.weightUnit==='kg'?(goal*0.453592).toFixed(1)+' kg':goal.toFixed(1)+' lbs'):'—';
  setEl('w-goal',goalDisp);
  if(cur&&goal){
    const diffLbs=cur-goal;const dDisp=D.weightUnit==='kg'?(Math.abs(diffLbs)*0.453592).toFixed(1)+'kg':Math.abs(diffLbs).toFixed(1)+'lbs';
    setEl('w-diff',diffLbs>0?dDisp+' '+(lang==='pt'?'para a meta':'to goal'):diffLbs<0?dDisp+' '+(lang==='pt'?'abaixo':'below'):(lang==='pt'?'Meta atingida!':'Goal reached!'));
  }
  if(cur&&hin){
    const bmi=bmiOf(cur,hin);
    // cursor proporcional na régua de 15 a 40
    const pct=Math.max(2,Math.min(98,Math.round((bmi-15)/(40-15)*100)));
    const bc=document.getElementById('bmi-cursor');if(bc)bc.style.left=pct+'%';
    setEl('bmi-status','IMC <strong>'+esc(bmi.toFixed(1).replace('.',','))+'</strong> · '+esc(bmiLabel(bmi))+'. O IMC não separa músculo de gordura; use junto com cintura e % de gordura.');
  }
  drawWeightChart(); renderWeightHistList(); renderGoalCard(); renderBodyComposition(); renderWaistCard(); renderPhotoCard();
}

// ── CINTURA — sinal de gordura melhor que a balança ──
function waistUnit(){ return D.weightUnit==='kg' ? 'cm' : 'in'; }
function renderWaistCard(){
  const card=document.getElementById('waist-card'); if(!card) return;
  const log=D.waistLog||[];
  const last=log.length?log[log.length-1]:null;
  const prev=log.length>1?log[log.length-2]:null;
  const first=log.length?log[0]:null;
  const u=waistUnit();
  let trend='';
  if(last&&prev){
    const d=last.val-prev.val;
    trend=d===0?'sem mudança':`${d<0?'▼':'▲'} ${Math.abs(d).toFixed(1)} ${u} vs. anterior`;
  }
  let sinceStart='';
  if(last&&first&&log.length>1){
    const d=last.val-first.val;
    if(d<0) sinceStart=`▼ ${Math.abs(d).toFixed(1)} ${u} desde o início 🔥`;
  }
  card.innerHTML=`
  <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800">📏 Cintura</div>
      ${last?`<div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text);line-height:1">${last.val.toFixed(1)} <span style="font-size:13px;color:var(--mid)">${esc(u)}</span></div>`:'<div style="font-size:12px;color:var(--dim)">sem registro</div>'}
    </div>
    ${trend?`<div style="font-size:12px;color:${esc(/▼/.test(trend)?'var(--green)':'var(--mid)')};margin-bottom:4px">${esc(trend)}</div>`:''}
    ${sinceStart?`<div style="font-size:12px;color:var(--green);font-weight:700;margin-bottom:8px">${esc(sinceStart)}</div>`:''}
    <div style="display:flex;gap:10px;margin-top:6px">
      <input id="waist-input" type="number" inputmode="decimal" step=".1" placeholder="cintura em ${esc(u)}" style="flex:1;background:var(--s2);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-family:'Bebas Neue',sans-serif;font-size:22px;padding:10px 12px;outline:none">
      <button onclick="logWaist()" style="background:var(--gold);color:var(--gold-ink);border:none;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:1px;padding:10px 16px;cursor:pointer">REGISTRAR</button>
    </div>
    <div style="font-size:10px;color:var(--dim);margin-top:8px">Meça na altura do umbigo, relaxado, pela manhã. A cintura caindo = gordura indo embora, mesmo se a balança travar.</div>
  </div>`;
}
function logWaist(){
  const el=document.getElementById('waist-input'); if(!el) return;
  const v=parseFloat(String(el.value).replace(',','.'));
  if(isNaN(v)||v<=0){ toast('Informe a medida'); return; }
  if(!D.waistLog) D.waistLog=[];
  D.waistLog=D.waistLog.filter(w=>w.date!==TODAY);
  D.waistLog.push({date:TODAY, val:v, unit:waistUnit(), ts:Date.now()});
  D.waistLog=D.waistLog.slice(-120);
  save(); renderWaistCard();
  toast('Cintura registrada ✓');
}

// ── COMPOSIÇÃO CORPORAL (estilo Fitbod: % gordura + massa magra vs gorda) ──
function renderBodyComposition(){
  const el=document.getElementById('body-comp-card'); if(!el) return;
  const cur=(D.weightLog&&D.weightLog.length)?D.weightLog[D.weightLog.length-1].lbs:(D.weightLbs||null);
  const bf=D.bodyFat||0;
  const u=D.weightUnit==='kg'?'kg':'lbs';
  const dw=v=>D.weightUnit==='kg'?(v*0.453592):v;
  const fmt=v=>dw(v).toFixed(1);
  // tendência do % de gordura (histórico próprio)
  const bfLog=D.bfLog||[];
  let bfTrend='';
  if(bfLog.length>1){
    const d=bfLog[bfLog.length-1].val-bfLog[0].val;
    if(Math.abs(d)>=0.1) bfTrend=`${d<0?'▼':'▲'} ${Math.abs(d).toFixed(1)}% desde o início`;
  }
  let body;
  if(cur && bf>0){
    const fatLbs=cur*bf/100, leanLbs=cur-fatLbs;
    const leanPct=Math.max(0,Math.min(100,100-bf));
    body=`
    <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:14px">
      <div>
        <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:2px">% Gordura</div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:44px;color:var(--gold);line-height:1;font-style:italic">${bf.toFixed(1)}<span style="font-size:18px;color:var(--mid);font-style:normal">%</span></div>
        ${bfTrend?`<div style="font-size:12px;color:${esc(/▼/.test(bfTrend)?'var(--green)':'var(--mid)')};margin-top:4px">${esc(bfTrend)}</div>`:''}
      </div>
      <button onclick="focusBfInput()" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;padding:6px 12px;cursor:pointer;letter-spacing:1px">ATUALIZAR</button>
    </div>
    <div style="height:12px;border-radius:6px;overflow:hidden;display:flex;margin-bottom:8px;border:1px solid var(--bdr)">
      <div style="width:${esc(leanPct)}%;background:linear-gradient(90deg,var(--gold),var(--gold2))"></div>
      <div style="flex:1;background:var(--s3)"></div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px">
      <div><span style="color:var(--gold);font-weight:700">Massa magra</span> <span style="color:var(--text);font-weight:700">${esc(fmt(leanLbs))} ${esc(u)}</span></div>
      <div><span style="color:var(--mid);font-weight:700">Gordura</span> <span style="color:var(--text);font-weight:700">${esc(fmt(fatLbs))} ${esc(u)}</span></div>
    </div>`;
  } else {
    body=`<div style="font-size:13px;color:var(--mid);line-height:1.5;margin-bottom:12px">Adicione seu <strong style="color:var(--text)">% de gordura</strong> para ver massa magra vs. gordura e acompanhar a evolução.</div>`;
  }
  el.innerHTML=`
  <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px">
    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:14px">🧬 Composição corporal</div>
    ${body}
    <div style="display:flex;gap:10px;margin-top:14px">
      <input id="bf-input" type="number" inputmode="decimal" step=".1" placeholder="% de gordura" style="flex:1;background:var(--s2);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-family:'Bebas Neue',sans-serif;font-size:22px;padding:10px 12px;outline:none">
      <button onclick="logBodyFat()" style="background:var(--gold);color:var(--gold-ink);border:none;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:1px;padding:10px 16px;cursor:pointer">REGISTRAR</button>
    </div>
    <div style="font-size:10px;color:var(--dim);margin-top:8px">Use uma balança de bioimpedância, adipômetro ou a estimativa de um profissional. Mesmo aproximado, a tendência é o que importa.</div>
  </div>`;
}
function focusBfInput(){ const el=document.getElementById('bf-input'); if(el){ el.focus(); el.scrollIntoView({behavior:'smooth',block:'center'}); } }
function logBodyFat(){
  const el=document.getElementById('bf-input'); if(!el) return;
  const v=parseFloat(String(el.value).replace(',','.'));
  if(isNaN(v)||v<=0||v>75){ toast('Informe um % de gordura válido'); return; }
  D.bodyFat=v;
  if(!D.bfLog) D.bfLog=[];
  D.bfLog=D.bfLog.filter(w=>w.date!==TODAY);
  D.bfLog.push({date:TODAY, val:v, ts:Date.now()});
  D.bfLog=D.bfLog.slice(-120);
  // massa magra derivada, se houver peso
  const cur=(D.weightLog&&D.weightLog.length)?D.weightLog[D.weightLog.length-1].lbs:(D.weightLbs||null);
  if(cur) D.leanMass=Math.round(cur*(1-v/100));
  save();
  renderBodyComposition();
  if(typeof renderProfile==='function') renderProfile();
  toast('Composição atualizada ✓');
}

// ── FOTO DE PROGRESSO (IndexedDB p/ não estourar o localStorage) ──
let _photoDB=null, _photoDBPromise=null;
// Uma conexão só, mesmo com chamadas simultâneas (conexão vazada bloqueia apagar o banco no reset).
function photoDB(){
  if(_photoDB) return Promise.resolve(_photoDB);
  if(_photoDBPromise) return _photoDBPromise;
  _photoDBPromise = new Promise((resolve,reject)=>{
    let req;
    try { req=indexedDB.open('opusx-photos',1); } catch(e){ _photoDBPromise=null; return reject(e); }
    req.onupgradeneeded=e=>{ const db=e.target.result; if(!db.objectStoreNames.contains('photos')) db.createObjectStore('photos',{keyPath:'id'}); };
    req.onsuccess=e=>{
      _photoDB=e.target.result; _photoDBPromise=null;
      _photoDB.onversionchange=()=>{ try{ _photoDB.close(); }catch(e2){} _photoDB=null; };   // outra aba pediu para apagar/atualizar
      resolve(_photoDB);
    };
    req.onerror=e=>{ _photoDBPromise=null; reject(e); };
  });
  return _photoDBPromise;
}
function photoDBClose(){ try{ if(_photoDB) _photoDB.close(); }catch(e){} _photoDB=null; _photoDBPromise=null; }
async function photoPut(rec){ const db=await photoDB(); return new Promise((res,rej)=>{ const tx=db.transaction('photos','readwrite'); tx.objectStore('photos').put(rec); tx.oncomplete=res; tx.onerror=rej; }); }
async function photoAll(){ const db=await photoDB(); return new Promise((res,rej)=>{ const tx=db.transaction('photos','readonly'); const r=tx.objectStore('photos').getAll(); r.onsuccess=()=>res(r.result||[]); r.onerror=rej; }); }
async function photoDel(id){ const db=await photoDB(); return new Promise((res,rej)=>{ const tx=db.transaction('photos','readwrite'); tx.objectStore('photos').delete(id); tx.oncomplete=res; tx.onerror=rej; }); }

function openProgressPhoto(){ document.getElementById('progress-photo-input').click(); }
function handleProgressPhoto(input){
  const file=input.files[0]; if(!file) return; input.value='';
  const reader=new FileReader();
  reader.onload=ev=>{
    const img=new Image();
    img.onload=async ()=>{
      // redimensiona p/ no máx 700px de largura, JPEG comprimido
      const maxW=700, scale=Math.min(1, maxW/img.width);
      const w=Math.round(img.width*scale), h=Math.round(img.height*scale);
      const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
      cv.getContext('2d').drawImage(img,0,0,w,h);
      const dataUrl=cv.toDataURL('image/jpeg',0.7);
      try{
        await photoPut({id:'p_'+Date.now(), date:TODAY, ts:Date.now(), img:dataUrl});
        toast('Foto salva ✓');
        renderPhotoCard();
      }catch(e){ console.warn('[photo]',e); toast('Não consegui salvar a foto'); }
    };
    img.src=ev.target.result;
  };
  reader.readAsDataURL(file);
}
async function renderPhotoCard(){
  const card=document.getElementById('photo-card'); if(!card) return;
  let photos=[];
  try{ photos=await photoAll(); }catch(e){ photos=[]; }
  photos.sort((a,b)=>b.ts-a.ts);
  const grid=photos.length?`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:12px">${photos.slice(0,12).map(p=>`
    <div style="position:relative;aspect-ratio:1;border-radius:8px;overflow:hidden;border:1px solid var(--bdr)">
      <img src="${esc(p.img)}" style="width:100%;height:100%;object-fit:cover" onclick="window.open(${jsArg(p.img)},'_blank')">
      <div style="position:absolute;bottom:0;left:0;right:0;background:rgba(0,0,0,.55);color:#fff;font-size:9px;padding:2px 4px;text-align:center">${esc(new Date(p.ts).toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{month:'short',day:'numeric'}))}</div>
      <button onclick="delProgressPhoto(${jsArg(p.id)})" style="position:absolute;top:3px;right:3px;background:rgba(0,0,0,.6);border:none;color:#fff;border-radius:50%;width:20px;height:20px;font-size:12px;cursor:pointer;line-height:1">×</button>
    </div>`).join('')}</div>`
    :'<div style="font-size:12px;color:var(--dim);text-align:center;padding:14px 0">Nenhuma foto ainda. Tire a 1ª hoje — será sua referência.</div>';
  card.innerHTML=`
  <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px">
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800">📸 Fotos de progresso</div>
      <button onclick="openProgressPhoto()" style="background:var(--gold);color:var(--gold-ink);border:none;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:.5px;padding:9px 12px;cursor:pointer">+ Foto</button>
    </div>
    ${grid}
    <div style="font-size:10px;color:var(--dim);margin-top:10px">Fica só no seu aparelho (não sai daqui). Tire sempre na mesma luz e ângulo, 1x por semana.</div>
  </div>`;
}
async function delProgressPhoto(id){
  if(!confirm('Apagar esta foto?')) return;
  try{ await photoDel(id); renderPhotoCard(); toast('Foto apagada'); }catch(e){ toast('Erro ao apagar'); }
}

// ── Meta com data: peso-alvo até um dia escolhido + metas de caloria/proteína ──
// D.goal = { startLbs, targetLbs, byDate:'YYYY-MM-DD' }. Nada fixo: sem peso registrado, não inventa números.
function currentWeightLbs(){
  if(D.weightLbs) return D.weightLbs;
  const l=D.weightLog; return (l&&l.length) ? l[l.length-1].lbs : null;
}
function goalTargetLbs(){ return (D.goal&&D.goal.targetLbs) || D.targetLbs || null; }
function goalByDate(){ return (D.goal&&isISODate(D.goal.byDate)) ? D.goal.byDate : DEFAULT_GOAL_DATE; }
function goalDaysLeft(){ return Math.max(0, diffDaysISO(TODAY, goalByDate())); }
function ensureGoal(){
  if(!isPlainObject(D.goal)) D.goal={ startLbs:null, targetLbs:null, byDate:DEFAULT_GOAL_DATE };
  if(!isISODate(D.goal.byDate)) D.goal.byDate=DEFAULT_GOAL_DATE;
  if(!D.goal.targetLbs && D.targetLbs) D.goal.targetLbs=D.targetLbs;
  if(!D.goal.startLbs){ const w=currentWeightLbs(); if(w) D.goal.startLbs=w; }
  return D.goal;
}
// Perfil para as contas de nutrição: sexo real, dias de treino, peso e meta. Mesma fonte para Home, Nutrição e 6-DAY CUT.
function nutritionProfile(){
  const up=D.userProfile||{};
  return {
    wLbs: currentWeightLbs() || 0, heightIn: D.heightIn || 0, age: D.age || 0,
    sex: normSex(up.sex || D.gender), days: parseInt(up.days,10) || 0,
    goalLbs: goalTargetLbs() || 0, calGoal: D.calGoal || 0, proteinGoal: D.proteinGoal || 0,
    diet: D.dietType || 'balanced', phase: (D.carnivore||{}).phase || 'corte',
  };
}
// A meta do dia. Um número só, usado em toda tela.
function estTargets(){
  // durante o 6-DAY CUT o app fala um número só: o do cut
  const _cp = (typeof cutActivePlan==='function') ? cutActivePlan() : null;
  if(_cp){ const g=goalTargetLbs()||currentWeightLbs()||0; return { maint:_cp.tdee, cal:_cp.kcal, protein:_cp.prot, goalW:g, cut:true, calFloor:_cp.kcal, protFloor:_cp.prot, calClamped:false, protClamped:false, unknown:[] }; }
  return calcTargets(nutritionProfile());
}

function renderGoalCard(){
  const card = document.getElementById('goal-date-card');
  if(!card) return;
  const g = ensureGoal();                 // só em memória: quem salva é a ação do usuário, não o render
  const w = currentWeightLbs();
  const u = (v)=> D.weightUnit==='kg' ? (v*0.453592).toFixed(1)+' kg' : v.toFixed(1)+' lb';
  const hasGoal = !!(w && g.targetLbs && g.startLbs);
  const losing = hasGoal ? g.targetLbs <= g.startLbs : true;
  const moved = hasGoal ? Math.max(0, losing ? g.startLbs - w : w - g.startLbs) : 0;
  const total = hasGoal ? Math.max(0.1, Math.abs(g.startLbs - g.targetLbs)) : 1;
  const pct = hasGoal ? Math.max(0, Math.min(100, Math.round(moved/total*100))) : 0;
  const toGo = hasGoal ? Math.max(0, losing ? w - g.targetLbs : g.targetLbs - w) : 0;
  const daysLeft = goalDaysLeft();
  const dateLabel = parseISO(goalByDate()).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'});

  const t = estTargets();
  const _cons = (typeof consumedToday==='function') ? consumedToday() : {kcal:0,prot:0};
  const kcalToday = _cons.kcal;
  const protToday = _cons.prot;
  const calPct = Math.min(100, Math.round(kcalToday/Math.max(1,t.cal)*100));
  const protPct = Math.min(100, Math.round(protToday/Math.max(1,t.protein)*100));
  const rt = D.reminderTime || '18:00';

  card.innerHTML = `
  <div style="background:linear-gradient(135deg,var(--gold-bg),var(--s1));border:1px solid rgba(201,169,110,.35);border-radius:var(--r);padding:16px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800">🎯 Meta até ${escapeHtml(dateLabel)}</div>
      <button type="button" onclick="editGoal()" style="background:transparent;border:none;color:var(--mid);font-size:13px;font-weight:700;cursor:pointer;min-height:44px;padding:0 6px">✎ Editar</button>
    </div>
    ${hasGoal?`
    <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:8px">
      <div><div style="font-size:11px;color:var(--dim);letter-spacing:1px;text-transform:uppercase">Atual</div><div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text);line-height:1">${esc(u(w))}</div></div>
      <div style="text-align:center;font-size:12px;color:var(--mid)">${moved>0?`${esc(losing?'▼':'▲')} ${esc(u(moved))}`:'ponto de partida'}<br>${esc(daysLeft)} dias restantes</div>
      <div style="text-align:right"><div style="font-size:11px;color:var(--dim);letter-spacing:1px;text-transform:uppercase">Meta</div><div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--green);line-height:1">${esc(u(g.targetLbs))}</div></div>
    </div>
    <div style="height:8px;background:var(--s2);border-radius:6px;overflow:hidden;margin-bottom:4px" role="progressbar" aria-valuenow="${esc(pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da meta de peso"><div style="height:100%;width:${esc(pct)}%;background:var(--gold);transition:width .4s"></div></div>
    <div style="text-align:right;font-size:12px;color:var(--mid)">${esc(pct)}% · ${toGo>0?`faltam ${esc(u(toGo))}`:'meta atingida'}</div>
    `:`
    <div style="font-size:14px;color:var(--mid);line-height:1.5;margin-bottom:6px">${esc(w?'Defina um peso-alvo para acompanhar aqui.':'Registre seu peso para acompanhar a meta aqui.')} Faltam ${esc(daysLeft)} dias até a data escolhida.</div>
    <button type="button" class="btn btn-outline btn-full" onclick="${w?'editGoal()':"document.getElementById('w-input')&&document.getElementById('w-input').focus()"}" style="min-height:44px">${esc(w?'Definir meta':'Registrar peso')}</button>
    `}

    <div style="display:flex;gap:10px;margin-top:16px">
      <div style="flex:1;background:var(--s1);border:1px solid var(--bdr);border-radius:10px;padding:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700">Calorias/dia</span><span onclick="editCalGoal()" style="font-size:10px;color:var(--gold);cursor:pointer;font-weight:700">✎</span></div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:24px;color:var(--text);line-height:1">${esc(kcalToday)}<span style="font-size:13px;color:var(--mid)"> / ${esc(t.cal)}</span></div>
        <div style="height:5px;background:var(--s2);border-radius:4px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${esc(calPct)}%;background:${esc(kcalToday>t.cal?'var(--red)':'var(--green)')}"></div></div>
      </div>
      <div style="flex:1;background:var(--s1);border:1px solid var(--bdr);border-radius:10px;padding:12px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span style="font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700">Proteína/dia</span><span onclick="editProteinGoal()" style="font-size:10px;color:var(--gold);cursor:pointer;font-weight:700">✎</span></div>
        <div style="font-family:'Bebas Neue',sans-serif;font-size:24px;color:var(--text);line-height:1">${Math.round(protToday)}<span style="font-size:13px;color:var(--mid)"> / ${esc(t.protein)}g</span></div>
        <div style="height:5px;background:var(--s2);border-radius:4px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${esc(protPct)}%;background:var(--gold)"></div></div>
      </div>
    </div>
    <button onclick="openQuickAdd()" style="width:100%;margin-top:10px;padding:10px;background:var(--gold-bg);border:1px dashed rgba(201,169,110,.45);border-radius:8px;color:var(--gold);font-size:12px;font-weight:700;cursor:pointer">⚡ Registrar comida (texto → IA)</button>
    <div style="font-size:10px;color:var(--dim);margin-top:8px;line-height:1.5">Conta o que você registra (⚡ rápido, 📷 foto ou +). Déficit ~500 kcal sobre a manutenção estimada (${esc(t.maint)}). Toque no ✎ pra ajustar as metas.</div>

    <div style="display:flex;align-items:center;gap:10px;margin-top:14px;padding-top:14px;border-top:1px solid var(--bdr)">
      <div style="flex:1">
        <div style="font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:2px">⏰ Lembrete diário</div>
        <div style="font-size:13px;color:var(--text)">Treino + jejum às <strong style="color:var(--gold)">${esc(rt)}</strong> <span onclick="setReminderTime()" style="color:var(--gold);cursor:pointer;font-weight:700;font-size:11px">✎</span></div>
      </div>
      <button onclick="downloadReminderICS()" style="background:var(--gold);color:var(--gold-ink);border:none;border-radius:8px;font-size:11px;font-weight:800;letter-spacing:.5px;padding:10px 12px;cursor:pointer;white-space:nowrap">📅 Adicionar</button>
    </div>
  </div>`;
}

async function editGoal(){
  const g=ensureGoal();
  const isKg = D.weightUnit==='kg';
  const cur = g.targetLbs || currentWeightLbs();
  const v = await uiPrompt({ title:'Meta de peso', label:'Peso-alvo ('+(isKg?'kg':'lb')+')', value: cur ? (isKg ? (cur*0.453592).toFixed(1) : cur.toFixed(1)) : '', inputmode:'decimal',
    validate: x => { const n=num(x); if(n===null||n<=0) return 'Digite um número.';
      const c=checkWeightGoal({ currentLbs: currentWeightLbs(), targetLbs: isKg ? n/0.453592 : n, heightIn: D.heightIn });
      return c.level==='block' ? c.msg : ''; } });
  if(v===null) return;
  let lbs = num(v); if(isKg) lbs = lbs/0.453592;
  const d = await uiPrompt({ title:'Até quando?', label:'Data da meta', type:'date', value: goalByDate(),
    validate: x => !isISODate(x) ? 'Escolha uma data.' : (x<=TODAY ? 'Escolha uma data no futuro.' : '') });
  if(d===null) return;
  const chk=checkWeightGoal({ currentLbs: currentWeightLbs(), targetLbs: lbs, heightIn: D.heightIn, days: diffDaysISO(TODAY, d) });
  if(chk.level==='warn'){
    const go=await uiConfirm(chk.msg, { title:'Prazo apertado', ok:'Manter mesmo assim', cancel:'Escolher outra data' });
    if(!go) return editGoal();
  }
  g.targetLbs = Math.round(lbs*10)/10;
  g.byDate = d;
  g.startLbs = currentWeightLbs() || g.startLbs || null;
  D.targetLbs = g.targetLbs;
  save(); renderWeightPage();
  toast('Meta atualizada ✓');
}
async function editCalGoal(){
  const v = await uiPrompt({ title:'Calorias por dia', label:'Meta diária (kcal). Deixe vazio para o app calcular.', value:String(estTargets().cal||''), inputmode:'numeric',
    validate: x => String(x||'').trim()==='' ? '' : checkCalGoal(x, nutritionProfile()).msg });
  if(v===null) return;
  if(String(v).trim()==='') delete D.calGoal; else D.calGoal = parseInt(v); save(); renderGoalCard(); if(typeof renderNutTarget==='function') renderNutTarget(); if(typeof renderNutDay==='function') renderNutDay(); toast('Meta de calorias salva');
}
async function editProteinGoal(){
  const v = await uiPrompt({ title:'Proteína por dia', label:'Meta diária (g). Deixe vazio para o app calcular.', value:String(estTargets().protein||''), inputmode:'numeric',
    validate: x => String(x||'').trim()==='' ? '' : checkProteinGoal(x, nutritionProfile()).msg });
  if(v===null) return;
  if(String(v).trim()==='') delete D.proteinGoal; else D.proteinGoal = parseInt(v); save(); renderGoalCard(); if(typeof renderNutTarget==='function') renderNutTarget(); if(typeof renderNutDay==='function') renderNutDay(); toast('Meta de proteína salva');
}
function setReminderTime(){
  const v = prompt('Horário do lembrete (HH:MM, 24h):', D.reminderTime||'18:00');
  if(v==null) return;
  if(!/^([01]?\d|2[0-3]):[0-5]\d$/.test(v.trim())){ toast('Use o formato HH:MM'); return; }
  D.reminderTime = v.trim(); save(); renderGoalCard();
  if(typeof initReminder==='function') initReminder();
  toast('Horário salvo ✓');
}
// ── CENTRO DE LEMBRETES (.ics recorrente, funciona com app fechado) ──
const REMINDER_DEFS = [
  {k:'treino', icon:'🏋️', label:'Treino do dia',    sum:'🏋️ Opus X — Hora do treino',       desc:'Bora treinar. Abra o Opus X.',                    def:'05:00'},
  {k:'jejum',  icon:'⏳', label:'Quebrar o jejum',   sum:'⏳ Opus X — Quebrar o jejum',        desc:'Quebre com proteína e verduras primeiro.',        def:'12:00'},
  {k:'agua',   icon:'💧', label:'Beber água',        sum:'💧 Opus X — Hidratação',            desc:'Meta de água do dia. Capriche.',                  def:'15:00'},
  {k:'sono',   icon:'🌙', label:'Hora de dormir',    sum:'🌙 Opus X — Hora de dormir',        desc:'Reduza telas. 7-8h de sono constroem resultado.', def:'22:00'},
];
function _remState(){
  D.reminders = D.reminders || {};
  REMINDER_DEFS.forEach(r=>{ if(!D.reminders[r.k]) D.reminders[r.k]={on:(r.k==='treino'||r.k==='jejum'), time:r.def}; });
  return D.reminders;
}
function openReminders(){ renderReminders(); openSheet('reminders-ov'); }
function renderReminders(){
  const el=document.getElementById('reminders-list'); if(!el) return;
  const st=_remState();
  el.innerHTML=REMINDER_DEFS.map(r=>{
    const s=st[r.k]; const on=!!s.on;
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:12px;border:1px solid ${esc(on?'var(--gold)':'var(--bdr)')};background:${esc(on?'var(--gold-bg)':'var(--s2)')}">
      <div style="font-size:20px;flex-shrink:0">${esc(r.icon)}</div>
      <div style="flex:1;min-width:0"><div style="font-size:15px;color:var(--text);font-weight:700">${esc(r.label)}</div></div>
      <input type="time" value="${esc(s.time||r.def)}" onchange="setReminderK(${jsArg(r.k)},this.value)" style="background:var(--s1);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-size:15px;padding:6px 8px;outline:none;${esc(on?'':'opacity:.4')}">
      <div onclick="toggleReminderK(${jsArg(r.k)})" style="width:44px;height:26px;border-radius:14px;background:${esc(on?'var(--gold)':'var(--s3)')};position:relative;cursor:pointer;flex-shrink:0;transition:background .2s">
        <div style="position:absolute;top:3px;left:${esc(on?'21px':'3px')};width:20px;height:20px;border-radius:50%;background:#fff;transition:left .2s"></div>
      </div>
    </div>`;
  }).join('');
}
function toggleReminderK(k){ const st=_remState(); st[k].on=!st[k].on; save(); renderReminders(); if(typeof renderProfilePage==='function') renderProfilePage(); }
function setReminderK(k,v){ if(!/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) return; const st=_remState(); st[k].time=v; save(); if(typeof renderProfilePage==='function') renderProfilePage(); }
function remindersSummaryLine(){
  const st=_remState();
  const on=REMINDER_DEFS.filter(r=>st[r.k].on);
  if(!on.length) return 'Nenhum lembrete ativo. Toque para configurar.';
  return on.map(r=>r.icon+' '+(st[r.k].time||r.def)).join('   ');
}
function downloadRemindersICS(){
  const st=_remState();
  const on=REMINDER_DEFS.filter(r=>st[r.k].on);
  if(!on.length){ toast('Ative pelo menos um lembrete'); return; }
  const stamp='20260601T000000';
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OpusX//Lembretes//PT','CALSCALE:GREGORIAN'];
  on.forEach(r=>{
    const [hh,mm]=(st[r.k].time||r.def).split(':');
    const dt='20260601T'+hh.padStart(2,'0')+mm.padStart(2,'0')+'00';
    lines.push('BEGIN:VEVENT','UID:opusx-'+r.k+'@opusx','DTSTAMP:'+stamp,'DTSTART:'+dt,'RRULE:FREQ=DAILY',
      'SUMMARY:'+r.sum,'DESCRIPTION:'+r.desc,
      'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Opus X','END:VALARM','END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  const blob=new Blob([lines.join('\r\n')],{type:'text/calendar'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='opusx-lembretes.ics'; a.click();
  URL.revokeObjectURL(url);
  toast(on.length+' lembrete(s) gerado(s) — abra o arquivo pra adicionar ao calendário 📅');
}

function downloadReminderICS(){
  const t = D.reminderTime || '18:00';
  const [hh,mm] = t.split(':');
  const dt = '20260601T'+hh.padStart(2,'0')+mm.padStart(2,'0')+'00';
  const ics = [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OpusX//Lembrete//PT','CALSCALE:GREGORIAN',
    'BEGIN:VEVENT','UID:opusx-treino-'+TODAY+'@opusx','DTSTAMP:'+dt,'DTSTART:'+dt,
    'RRULE:FREQ=DAILY','SUMMARY:🔥 Opus X — Treino + Jejum',
    'DESCRIPTION:Hora de treinar e seguir o protocolo. Abra o Opus X.',
    'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Opus X','END:VALARM',
    'END:VEVENT','END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics],{type:'text/calendar'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href=url; a.download='opusx-lembrete-diario.ics'; a.click();
  URL.revokeObjectURL(url);
  toast('Lembrete diário gerado — abra o arquivo pra adicionar ao calendário 📅');
}

function drawWeightChart(){
  const wrap=document.getElementById('w-chart');if(!wrap)return;
  const data=weightMovingAvg(D.weightLog||[],7).slice(-30);
  if(data.length<2){wrap.innerHTML='<div class="empty" style="padding:12px 0;font-size:14px">Registre pelo menos 2 dias para ver a curva.</div>';return;}
  const all=data.map(d=>d.lbs).concat(data.map(d=>d.avg)),mn=Math.min(...all)-.5,mx=Math.max(...all)+.5;
  const W=300,H=96;
  const X=i=>(i/(data.length-1))*(W-20)+10, Y=v=>H-((v-mn)/(mx-mn))*(H-18)-9;
  const avgPath='M'+data.map((d,i)=>X(i).toFixed(1)+','+Y(d.avg).toFixed(1)).join(' L');
  const dots=data.map((d,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(d.lbs).toFixed(1)}" r="2.2" fill="var(--dim)"/>`).join('');
  const tr_=weightTrend(D.weightLog||[]);
  const u=D.weightUnit==='kg'?'kg':'lb', k=D.weightUnit==='kg'?0.453592:1;
  let line='Média de 7 dias: '+(tr_.avg*k).toFixed(1).replace('.',',')+' '+u+'.';
  if(tr_.perWeek!==null){
    const pw=tr_.perWeek*k, pct=Math.abs(tr_.pctPerWeek*100);
    line+= Math.abs(pw)<0.05 ? ' Estável na última semana.' : ' '+(pw<0?'Caiu ':'Subiu ')+Math.abs(pw).toFixed(1).replace('.',',')+' '+u+' por semana ('+pct.toFixed(1).replace('.',',')+'%).';
    if(pw<0 && pct>1.2) line+=' Está mais rápido que 1% por semana: se durar, coma um pouco mais para proteger músculo e energia.';
  } else line+=' Com mais uma semana de registros aparece a tendência.';
  wrap.innerHTML=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Curva de peso: pontos são as pesagens, a linha é a média de 7 dias" style="overflow:visible">${dots}<path d="${avgPath}" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <div style="font-size:13px;color:var(--mid);line-height:1.5;margin-top:6px">${esc(line)}</div>
  <div style="font-size:12px;color:var(--dim);margin-top:2px">Pontos: cada pesagem. Linha: média de 7 dias. O peso do dia sobe e desce por água e sal; olhe a linha.</div>`;
}

function renderWeightHistList(){
  const el=document.getElementById('w-history');if(!el)return;
  const rows=weightMovingAvg(D.weightLog||[],7).reverse().slice(0,7);if(!rows.length){el.innerHTML='';return;}
  const u=D.weightUnit==='kg'?'kg':'lb';
  el.innerHTML=rows.map(d=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--bdr)"><div style="font-size:13px;color:var(--dim)">${esc(parseISO(d.date).toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'short'}))}</div><div style="text-align:right"><div style="font-family:'Bebas Neue',sans-serif;font-size:20px;color:var(--text);line-height:1">${esc(dispW(d.lbs))} <span style="font-size:12px;color:var(--mid)">${esc(u)}</span></div><div style="font-size:12px;color:var(--mid)">média 7 dias ${esc(dispW(d.avg))}</div></div></div>`).join('');
}
