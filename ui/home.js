'use strict';
// ══════════════════════════════════
// HOME
// ══════════════════════════════════
// ── HOME PREMIUM (Fase 1 do revamp) ──────────────────────────────
// ── RITUAL DE BIOHACKING (checklist diário, Academia do Jejum) ──
function renderBiohack(){
  const el=document.getElementById('biohack-card'); if(!el) return;
  if(!D.biohack || D.biohack.date!==TODAY) D.biohack={date:TODAY, manha:{}, noite:{}};
  const b=D.biohack;
  const doneM=Object.values(b.manha).filter(Boolean).length, doneN=Object.values(b.noite).filter(Boolean).length;
  const rows=(period,items)=>items.map((it,i)=>{
    const on=!!b[period][i];
    return `<div onclick="toggleBiohack('${period}',${i})" style="display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--bdr);cursor:pointer">
      <div style="width:24px;height:24px;border-radius:7px;border:2px solid ${on?'var(--gold)':'var(--bdr2)'};background:${on?'var(--gold)':'transparent'};display:flex;align-items:center;justify-content:center;flex-shrink:0">${on?'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="var(--gold-ink)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>':''}</div>
      <div style="flex:1;font-size:14px;color:${on?'var(--dim)':'var(--text)'};line-height:1.4${on?';text-decoration:line-through':''}">${it}</div>
    </div>`;
  }).join('');
  el.innerHTML=`
  <div class="card">
    <div class="card-hd"><div class="card-title">☀️ RITUAL DE BIOHACKING</div><div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--gold);font-style:italic">${doneM+doneN}<span style="font-size:13px;color:var(--dim);font-style:normal">/${AJ_BIOHACK.manha.length+AJ_BIOHACK.noite.length}</span></div></div>
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:2px">🌅 Manhã</div>
    ${rows('manha',AJ_BIOHACK.manha)}
    <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin:16px 0 2px">🌙 Noite</div>
    ${rows('noite',AJ_BIOHACK.noite)}
  </div>`;
}
function toggleBiohack(period,i){
  if(!D.biohack || D.biohack.date!==TODAY) D.biohack={date:TODAY,manha:{},noite:{}};
  D.biohack[period][i]=!D.biohack[period][i]; save(); renderBiohack();
}

// ── TABELA EVOLUTIVA (Academia do Jejum) ──
const SLEEP_Q = ['','😴 Ruim','😐 Ok','🙂 Bom','😃 Ótimo'];
function logSleepH(v){
  const h=parseFloat(String(v).replace(',','.'));
  D.sleepLog=D.sleepLog||{};
  D.sleepLog[TODAY]=D.sleepLog[TODAY]||{};
  D.sleepLog[TODAY].h=(isNaN(h)||h<=0)?undefined:h;
  save();
}
function setSleepQ(q){
  D.sleepLog=D.sleepLog||{};
  D.sleepLog[TODAY]=D.sleepLog[TODAY]||{};
  D.sleepLog[TODAY].q=q; save(); renderEvolution();
}
function renderEvolution(){
  const el=document.getElementById('evolution-card'); if(!el) return;
  const sleep=D.sleepLog||{};
  const todayS=sleep[TODAY]||{};
  // consolida por data
  const map={};
  (D.fastHistory||[]).forEach(f=>{ const d=f.date; if(!d)return; if(!map[d])map[d]={date:d,ts:f.ts||new Date(d).getTime()}; if(!(map[d].fast>=0)||(f.elapsed||0)>map[d].fast){ map[d].fast=f.elapsed||0; map[d].lastMeal=f.ts; } });
  (D.weightLog||[]).forEach(w=>{ if(!map[w.date])map[w.date]={date:w.date,ts:w.ts||new Date(w.date).getTime()}; map[w.date].weight=w.lbs; });
  Object.keys(sleep).forEach(d=>{ if(!map[d])map[d]={date:d,ts:new Date(d).getTime()}; map[d].sleepH=sleep[d].h; map[d].sleepQ=sleep[d].q; });
  const rows=Object.values(map).sort((a,b)=>(b.ts||0)-(a.ts||0)).slice(0,14);
  const fmtDate=d=>{ const dt=new Date(d); return isNaN(dt)?'—':dt.toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{day:'2-digit',month:'2-digit'}); };
  const cell=v=>`<td style="padding:9px 10px;font-size:13px;color:var(--text);white-space:nowrap;border-bottom:1px solid var(--bdr)">${v}</td>`;
  const body = rows.length ? rows.map(r=>{
    const meal=r.lastMeal?fmt12(new Date(r.lastMeal)):'—';
    const jej=(r.fast>=0)?Math.round(r.fast/60)+'h':'—';
    const sono=r.sleepH?(r.sleepH+'h'+(r.sleepQ?' '+SLEEP_Q[r.sleepQ].split(' ')[0]:'')):'—';
    const peso=r.weight?dispW(r.weight)+(D.weightUnit==='kg'?'':''):'—';
    return `<tr>${cell(fmtDate(r.date))}${cell(meal)}${cell('<span style="color:var(--gold);font-weight:700;font-style:italic;font-family:\'Bebas Neue\',sans-serif;font-size:16px">'+jej+'</span>')}${cell(sono)}${cell(peso)}</tr>`;
  }).join('') : `<tr><td colspan="5" style="padding:20px;text-align:center;color:var(--dim);font-size:13px">Ainda sem registros. Complete um jejum, pese-se e registre seu sono.</td></tr>`;
  const q=todayS.q||0;
  const qchips=[1,2,3,4].map(n=>`<button onclick="setSleepQ(${n})" style="flex:1;padding:8px 4px;border-radius:7px;border:1px solid ${q===n?'var(--gold)':'var(--bdr)'};background:${q===n?'var(--gold)':'var(--s2)'};color:${q===n?'var(--gold-ink)':'var(--mid)'};font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap">${SLEEP_Q[n]}</button>`).join('');
  el.innerHTML=`
  <div class="card">
    <div class="card-hd"><div class="card-title">📈 TABELA EVOLUTIVA</div></div>
    <div style="background:var(--s2);border:1px solid var(--bdr);border-radius:10px;padding:12px;margin-bottom:12px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:8px">🌙 Sono de hoje</div>
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:8px">
        <input type="number" inputmode="decimal" step=".5" value="${todayS.h||''}" placeholder="horas" oninput="logSleepH(this.value)" style="width:90px;background:var(--s1);border:1px solid var(--bdr);border-radius:8px;color:var(--text);font-family:'Bebas Neue',sans-serif;font-size:22px;padding:8px 12px;outline:none;text-align:center">
        <span style="font-size:12px;color:var(--dim)">horas dormidas</span>
      </div>
      <div style="display:flex;gap:6px">${qchips}</div>
    </div>
    <div style="overflow-x:auto;-webkit-overflow-scrolling:touch">
      <table style="width:100%;border-collapse:collapse;min-width:420px">
        <thead><tr style="text-align:left">
          <th style="padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;border-bottom:1px solid var(--bdr2)">Data</th>
          <th style="padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;border-bottom:1px solid var(--bdr2)">Últ. refeição</th>
          <th style="padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;border-bottom:1px solid var(--bdr2)">Jejum</th>
          <th style="padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;border-bottom:1px solid var(--bdr2)">Sono</th>
          <th style="padding:8px 10px;font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700;border-bottom:1px solid var(--bdr2)">Peso</th>
        </tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
    <div style="font-size:10px;color:var(--dim);margin-top:10px;line-height:1.5">Consolida automaticamente seus jejuns, pesos e o sono que você registrar. Água e biohacking do dia ficam nos cards acima.</div>
  </div>`;
}

// ── GUIA DE ALIMENTOS (Academia do Jejum) ──
function renderFoodGuide(){
  const el=document.getElementById('food-guide'); if(!el) return;
  const open=!!D.foodGuideOpen;
  const sec=(title,items,color)=>`<div style="margin-top:14px"><div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${color};font-weight:800;margin-bottom:8px">${title}</div>${items.map(it=>`<div style="display:flex;gap:8px;font-size:14px;color:var(--mid);line-height:1.5;margin-bottom:6px"><span style="color:${color}">•</span><span>${it}</span></div>`).join('')}</div>`;
  el.innerHTML=`<div class="card">
    <div class="card-hd" style="cursor:pointer;margin-bottom:${open?'8px':'0'}" onclick="D.foodGuideOpen=!D.foodGuideOpen;save();renderFoodGuide()">
      <div class="card-title">🥗 GUIA DE ALIMENTOS</div>
      <div style="color:var(--dim);font-size:13px">${open?'▾':'▸'}</div>
    </div>
    ${open?`<div style="font-size:12px;color:var(--mid)">O que priorizar e evitar na janela alimentar, no método da Academia do Jejum.</div>
      ${sec('✅ Priorize',AJ_FOODS.favor,'var(--green)')}
      ${sec('🚫 Evite',AJ_FOODS.evitar,'var(--red)')}
      ${sec('🍽️ Como dividir o prato',AJ_FOODS.prato,'var(--gold)')}`:''}
  </div>`;
}

// ── BIBLIOTECA DE PROTOCOLOS (Academia do Jejum) ──
let _fastLibCat = 'objetivo';
const AJ_CATS = [
  {k:'objetivo', label:'Objetivo'},
  {k:'saude',    label:'Saúde'},
  {k:'mulher',   label:'Mulher'},
];
function renderFastLibrary(){
  const el = document.getElementById('fast-library'); if(!el) return;
  const chips = AJ_CATS.map(c=>`<button onclick="_fastLibCat='${c.k}';renderFastLibrary()" style="flex:1;padding:9px;border-radius:8px;border:1px solid ${_fastLibCat===c.k?'var(--gold)':'var(--bdr)'};background:${_fastLibCat===c.k?'var(--gold)':'var(--s2)'};color:${_fastLibCat===c.k?'var(--gold-ink)':'var(--mid)'};font-size:12px;font-weight:700;letter-spacing:.5px;cursor:pointer">${c.label}</button>`).join('');
  const list = AJ_PROTOCOLS.filter(p=>p.cat===_fastLibCat).map(p=>`
    <div onclick="openProtocol('${p.key}')" style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--bdr);cursor:pointer">
      <div style="width:40px;height:40px;border-radius:10px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.25);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">${p.icon}</div>
      <div style="flex:1;min-width:0"><div style="font-size:15px;color:var(--text);font-weight:700">${p.title}</div><div style="font-size:12px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.summary}</div></div>
      <div style="color:var(--gold);font-size:20px;font-weight:700;flex-shrink:0">›</div>
    </div>`).join('');
  el.innerHTML = `
  <div class="card">
    <div class="card-hd"><div class="card-title">📚 BIBLIOTECA DE PROTOCOLOS</div></div>
    <div style="font-size:12px;color:var(--mid);margin:-6px 0 12px">Protocolos de jejum por objetivo e condição, no método da Academia do Jejum.</div>
    <div style="display:flex;gap:6px;margin-bottom:4px">${chips}</div>
    ${list}
  </div>`;
}
function openProtocol(key){
  const p = AJ_PROTOCOLS.find(x=>x.key===key); if(!p) return;
  const sec = (title, items, color) => (items&&items.length) ? `
    <div style="margin-top:16px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${color||'var(--gold)'};font-weight:800;margin-bottom:8px">${title}</div>
      ${items.map(it=>`<div style="display:flex;gap:8px;font-size:14px;color:var(--mid);line-height:1.5;margin-bottom:6px"><span style="color:${color||'var(--gold)'}">•</span><span>${it}</span></div>`).join('')}
    </div>` : '';
  const body = document.getElementById('protocol-body');
  body.innerHTML = `
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:6px">
      <div style="width:48px;height:48px;border-radius:12px;background:var(--gold-bg);border:1px solid rgba(201,169,110,.25);display:flex;align-items:center;justify-content:center;font-size:26px;flex-shrink:0">${p.icon}</div>
      <div class="sheet-title" style="margin:0">${p.title}</div>
    </div>
    <div style="font-size:14px;color:var(--mid);line-height:1.6;margin-bottom:14px">${p.summary}</div>
    <div style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.25);border-radius:var(--rs);padding:14px">
      <div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:5px">⏱️ Esquema de jejum</div>
      <div style="font-size:14px;color:var(--text);line-height:1.6">${p.schedule}</div>
    </div>
    ${sec('Como aplicar', p.tips, 'var(--gold)')}
    ${sec('Priorize', p.favor, 'var(--green)')}
    ${sec('Evite', p.avoid, 'var(--red)')}
    <div style="margin-top:16px">
      <button onclick="closeSheet('protocol-ov');fastAskAbout('${p.title.replace(/'/g,'')}')" class="btn btn-gold btn-full" style="padding:13px">🧭 Perguntar ao Coach sobre este protocolo</button>
    </div>
    <div style="font-size:11px;color:var(--dim);margin-top:12px;line-height:1.5">Conteúdo educativo baseado no método Academia do Jejum. Não substitui orientação médica.</div>`;
  openSheet('protocol-ov');
}

// ── COACH DE JEJUM IA ──
function ajProtocolIndex(){ return AJ_PROTOCOLS.map(p=>p.title+' ('+p.schedule+')').join(' | '); }
const FAST_COACH_SYSTEM = (ispt) => `Você é o Coach de Jejum do Opus X: especialista em jejum intermitente, emagrecimento, ganho de músculo e estilo de vida saudável, no método da Academia do Jejum.
PERFIL DO USUÁRIO: ${userProfileText()}
PROTOCOLOS QUE VOCÊ CONHECE (adapte ao perfil, nunca copie literalmente): ${ajProtocolIndex()}
PRINCÍPIOS: quebrar o jejum por verduras e proteína, carbo por último; variar as horas de jejum para não estagnar; hidratação ~35 ml/kg; sono de 7 a 8h; comida de verdade; quem quer músculo não deve exagerar no jejum (nada de 20-22h).
BIOHACKING MATINAL: ${AJ_BIOHACK.manha.slice(0,5).join('; ')}.
Regras: respostas curtas, diretas e práticas, sem elogios vazios. Baseie-se no perfil e nos protocolos. NÃO dê diagnóstico médico; em condições de saúde sérias, oriente procurar um profissional. Responda em ${ispt?'português brasileiro':'English'}.`;
const FAST_CHIPS = ['Qual protocolo é melhor pra mim?','O que comer ao quebrar o jejum?','Travei no peso, e agora?','Posso treinar em jejum?'];
function renderFastChips(){
  const el=document.getElementById('fast-qchips'); if(!el) return;
  el.innerHTML = FAST_CHIPS.map(c=>`<div class="qchip" onclick="fastAskAbout('${c.replace(/'/g,'')}')">${c}</div>`).join('');
}
function fastAskAbout(q){
  const inp=document.getElementById('fast-input'); if(inp){ inp.value=q; }
  sendFastMsg();
}
async function sendFastMsg(){
  const inp=document.getElementById('fast-input'); if(!inp) return;
  const msg=inp.value.trim(); if(!msg) return;
  const feed='fast-chat-feed';
  if(!D.apiKey){
    inp.value='';
    const f=document.getElementById(feed);
    if(f){ f.innerHTML += `<div class="ai-msg user">${msg}</div><div class="ai-msg ai">💡 Ative o Coach IA com sua API Key (Perfil → engrenagem) para respostas personalizadas com base no seu perfil e nos protocolos.</div>`; f.scrollTop=9999; }
    return;
  }
  inp.value=''; const btn=document.getElementById('fast-send-btn'); if(btn) btn.disabled=true;
  appendAiMsg(feed,'user',msg);
  showTypingInFeed(feed,'fast-typing');
  if(!D.coachChats) D.coachChats={};
  if(!D.coachChats.faster) D.coachChats.faster=[];
  D.coachChats.faster.push({role:'user',content:msg});
  const ispt=lang==='pt';
  const msgs=[...D.coachChats.faster.slice(-10).map(m=>({role:m.role==='bot'?'assistant':'user',content:m.content}))];
  try{
    const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'Content-Type':'application/json','x-api-key':D.apiKey,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify({model:'claude-opus-4-5',max_tokens:600,system:FAST_COACH_SYSTEM(ispt),messages:msgs})});
    const data=await res.json();
    const d=document.getElementById('fast-typing');if(d)d.remove();
    const reply=data.content?.[0]?.text||'Erro.';
    appendAiMsg(feed,'bot',reply);
    D.coachChats.faster.push({role:'bot',content:reply});
    if(D.coachChats.faster.length>40)D.coachChats.faster=D.coachChats.faster.slice(-40);
    save();
  }catch(e){
    const d=document.getElementById('fast-typing');if(d)d.remove();
    appendAiMsg(feed,'bot',ispt?'Erro de conexão.':'Connection error.');
  }finally{ if(btn) btn.disabled=false; }
}

const MG_GROUPS = {
  push: { label:'Empurrar', color:'#C9A96E', muscles:['peito','ombro','triceps'], target:20 },
  pull: { label:'Puxar',    color:'#B5786A', muscles:['costas','biceps'],          target:16 },
  legs: { label:'Pernas',   color:'#6E9E9E', muscles:['quadriceps','posterior','gluteo','panturrilha'], target:18 },
};

// ── BATER A PROTEÍNA — ideias rápidas + registro em 1 toque ──
const PROTEIN_FOODS = [
  {name:'Whey (1 scoop)', prot:24, kcal:120, icon:'🥤'},
  {name:'2 ovos', prot:12, kcal:140, icon:'🥚'},
  {name:'Peito de frango (150g)', prot:45, kcal:240, icon:'🍗'},
  {name:'Atum em água (1 lata)', prot:26, kcal:120, icon:'🐟'},
  {name:'Iogurte grego (200g)', prot:20, kcal:130, icon:'🥛'},
  {name:'Queijo cottage (150g)', prot:17, kcal:145, icon:'🧀'},
  {name:'Carne magra (150g)', prot:39, kcal:250, icon:'🥩'},
  {name:'Peixe branco (150g)', prot:32, kcal:160, icon:'🐟'},
  {name:'3 claras de ovo', prot:11, kcal:51, icon:'🥚'},
];
function logFoodDirect(name, kcal, prot){
  if(!D.extraFoods) D.extraFoods={};
  if(!D.extraFoods[TODAY]) D.extraFoods[TODAY]=[];
  const now=new Date();
  D.extraFoods[TODAY].push({name, kcal:kcal||0, prot:prot||0, ts:Date.now(), time:now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})});
  save();
  if(typeof renderExtraFoods==='function') renderExtraFoods();
  if(typeof renderNutTarget==='function') renderNutTarget();
  if(typeof renderProteinIdeas==='function') renderProteinIdeas();
  toast(name+' registrado ✓');
}
function openProteinIdeas(){ renderProteinIdeas(); openSheet('protein-ideas-ov'); }
function renderProteinIdeas(){
  const el=document.getElementById('protein-ideas-body'); if(!el) return;
  const t=(typeof estTargets==='function')?estTargets():{cal:2000,protein:180};
  const c=(typeof consumedToday==='function')?consumedToday():{kcal:0,prot:0};
  const protLeft=Math.max(0, t.protein-c.prot);
  const kcalLeft=Math.max(0, t.cal-c.kcal);
  const head = protLeft>0
    ? `<div style="font-size:14px;color:var(--mid);line-height:1.6;margin-bottom:14px">Faltam <strong style="color:var(--green)">${protLeft}g de proteína</strong> hoje${kcalLeft>0?` · ~${kcalLeft} kcal livres`:''}. Toque pra registrar:</div>`
    : `<div style="font-size:14px;color:var(--green);font-weight:700;line-height:1.6;margin-bottom:14px">✓ Meta de proteína batida! Se quiser, ainda dá pra registrar algo:</div>`;
  const rows = PROTEIN_FOODS.map(f=>{
    const n = protLeft>0 ? Math.max(1, Math.round(protLeft/f.prot)) : 1;
    const hint = protLeft>0 ? `${n}× fecha a meta (${n*f.prot}g · ${n*f.kcal} kcal)` : `${f.prot}g · ${f.kcal} kcal`;
    return `<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--bdr)">
      <div style="font-size:22px;flex-shrink:0">${f.icon}</div>
      <div style="flex:1;min-width:0"><div style="font-size:15px;color:var(--text);font-weight:700">${f.name}</div><div style="font-size:12px;color:var(--dim)">${hint}</div></div>
      <button onclick="logFoodDirect('${f.name.replace(/'/g,'')}',${f.kcal},${f.prot})" style="flex-shrink:0;background:var(--gold-bg);border:1px solid rgba(201,169,110,.35);border-radius:8px;color:var(--gold);font-size:13px;font-weight:800;padding:8px 12px;cursor:pointer">+1</button>
    </div>`;
  }).join('');
  el.innerHTML = head + rows + `<div style="font-size:10px;color:var(--dim);margin-top:12px;line-height:1.5">Valores aproximados por porção. Cada +1 registra uma porção no seu dia.</div>`;
}

// ── ALVO DIÁRIO DE NUTRIÇÃO (Home) ──
function renderNutTarget(){
  const el=document.getElementById('h-nutrition'); if(!el) return;
  if(D.useNutrition===false){ el.innerHTML=''; return; }
  const t=(typeof estTargets==='function')?estTargets():{cal:2000,protein:180};
  const c=(typeof consumedToday==='function')?consumedToday():{kcal:0,prot:0};
  const kcalLeft=Math.max(0, t.cal-c.kcal);
  const protLeft=Math.max(0, t.protein-c.prot);
  const kcalPct=Math.min(100, Math.round(c.kcal/Math.max(1,t.cal)*100));
  const protPct=Math.min(100, Math.round(c.prot/Math.max(1,t.protein)*100));
  const kcalOver=c.kcal>t.cal;
  const bar=(pct,color)=>`<div style="height:8px;background:var(--s3);border-radius:5px;overflow:hidden;margin-top:6px"><div style="height:100%;width:${pct}%;background:${color};border-radius:5px;transition:width .4s"></div></div>`;
  el.innerHTML=`
  <div style="background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:16px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
      <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800">🍽️ Alvo de hoje</div>
      <button onclick="openQuickAdd()" style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.35);border-radius:6px;color:var(--gold);font-size:11px;font-weight:700;padding:6px 12px;cursor:pointer;letter-spacing:.5px">⚡ REGISTRAR</button>
    </div>
    <div style="display:flex;gap:14px">
      <div style="flex:1">
        <div style="display:flex;align-items:baseline;justify-content:space-between">
          <span style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700">Proteína</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--green);font-style:italic;line-height:1">${Math.round(c.prot)}<span style="font-size:12px;color:var(--dim);font-style:normal">/${t.protein}g</span></span>
        </div>
        ${bar(protPct,'var(--green)')}
        ${protLeft>0
          ? `<div onclick="openProteinIdeas()" style="font-size:11px;color:var(--gold);font-weight:700;margin-top:5px;cursor:pointer">💡 faltam ${protLeft}g — como bater ›</div>`
          : `<div style="font-size:11px;color:var(--green);margin-top:5px">meta batida ✓</div>`}
      </div>
      <div style="flex:1">
        <div style="display:flex;align-items:baseline;justify-content:space-between">
          <span style="font-size:11px;letter-spacing:1px;text-transform:uppercase;color:var(--dim);font-weight:700">Calorias</span>
          <span style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:${kcalOver?'var(--red)':'var(--gold)'};font-style:italic;line-height:1">${Math.round(c.kcal)}<span style="font-size:12px;color:var(--dim);font-style:normal">/${t.cal}</span></span>
        </div>
        ${bar(kcalPct, kcalOver?'var(--red)':'var(--gold)')}
        <div style="font-size:11px;color:${kcalOver?'var(--red)':'var(--mid)'};margin-top:5px">${kcalOver?'passou '+(c.kcal-t.cal)+' kcal':'restam '+kcalLeft+' kcal'}</div>
      </div>
    </div>
  </div>`;
}

// ── MEU DIA — briefing proativo com ajuste inteligente ──
function renderMyDay(){
  const el=document.getElementById('h-mydia'); if(!el) return;
  const r=(typeof readinessToday==='function')?readinessToday():null;
  const sl=(D.sleepLog||{})[TODAY]||{};
  const badSleep=(sl.h&&sl.h<6)||(sl.q&&sl.q<=1);
  let focus;
  if(badSleep) focus='Você dormiu pouco. Hoje: treino mais leve, foco na técnica e capriche na hidratação.';
  else if(r==='low') focus='Prontidão baixa hoje. Mantenha as cargas, não force recordes — consistência vale mais.';
  else if(r==='high') focus='Você está forte hoje. Ótimo dia pra tentar progredir a carga com segurança.';
  else if(!r) focus='Marque sua prontidão na aba Treino pra eu ajustar a intensidade do dia.';
  else focus='Dia equilibrado. Siga o plano e quebre o jejum com proteína e verduras.';

  const cust=(typeof getCustomTodaySession==='function')?getCustomTodaySession():undefined;
  let trainState='montar', trainOk=false;
  if(cust==='rest'){ trainState='descanso'; trainOk=true; }
  else if(cust&&cust.exercises){ const tot=cust.exercises.length; const dn=cust.exercises.filter((_,i)=>(D.exChecked||{})['cu_'+cust.id+'_ex_'+i]).length; trainState=dn+'/'+tot; trainOk=tot>0&&dn>=tot; }

  const fastOn=!!D.fastStart;
  const fastState=fastOn?(Math.floor((Date.now()-D.fastStart)/3600000)+'h/'+(D.fastH||16)+'h'):'iniciar';
  const oz=(typeof WATER_OZ_EACH!=='undefined')?WATER_OZ_EACH:8;
  const drank=Math.round((D.water||0)*oz), wg=(typeof waterGoalOz==='function')?waterGoalOz():100;

  const chip=(icon,label,val,ok,go)=>`<div onclick="${go}" style="flex:1;min-width:0;background:var(--s2);border:1px solid ${ok?'rgba(82,168,120,.35)':'var(--bdr)'};border-radius:12px;padding:11px 6px;text-align:center;cursor:pointer">
    <div style="font-size:17px;margin-bottom:2px">${icon}</div>
    <div style="font-size:9px;letter-spacing:.5px;text-transform:uppercase;color:var(--dim);font-weight:700">${label}</div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:17px;color:${ok?'var(--green)':'var(--text)'};font-style:italic;line-height:1.1;margin-top:2px">${val}</div>
  </div>`;
  el.innerHTML=`<div style="background:linear-gradient(150deg,var(--gold-bg),var(--s1));border:1px solid rgba(201,169,110,.3);border-radius:18px;padding:16px 16px 14px">
    <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:6px">☀️ Meu dia</div>
    <div style="font-size:14px;color:var(--text);line-height:1.5;margin-bottom:14px">${focus}</div>
    <div style="display:flex;gap:8px">
      ${chip('🏋️','Treino',trainState,trainOk,"goPage('workout')")}
      ${chip('⏳','Jejum',fastState,fastOn,"goPage('fast')")}
      ${chip('💧','Água',drank+'/'+wg,drank>=wg,"goPage('fast')")}
    </div>
  </div>`;
}
function renderWeeklyNudge(){
  const el=document.getElementById('h-weekly'); if(!el) return;
  el.innerHTML='';
  if(!D.apiKey) return; // resumo usa IA
  const last=D.lastWeeklyReportAt||0;
  const due = (Date.now()-last) > 7*86400000;
  const hasData = (D.fastHistory||[]).length>0 || (D.workoutHistory||[]).length>0 || (D.weightLog||[]).length>0;
  if(!due || !hasData) return;
  el.innerHTML=`<div onclick="openWeeklySummary()" style="background:var(--s1);border:1px solid rgba(201,169,110,.35);border-radius:14px;padding:13px 15px;display:flex;align-items:center;gap:12px;cursor:pointer">
    <div style="font-size:20px">📊</div>
    <div style="flex:1"><div style="font-size:13px;color:var(--gold);font-weight:800">Seu resumo semanal está pronto</div><div style="font-size:11px;color:var(--dim)">Toque para ver o balanço dos últimos 7 dias.</div></div>
    <div style="color:var(--gold);font-size:18px;font-weight:700">›</div>
  </div>`;
}
function openWeeklySummary(){
  D.lastWeeklyReportAt=Date.now(); save();
  renderWeeklyNudge();
  if(typeof generateReport==='function') generateReport('week');
}

function renderHomeToday(){
  const el=document.getElementById('h-today-workout'); if(!el) return;
  // Ocultado pelo usuário para hoje → mostra só uma barra fina para reexibir
  if(D.homeTodayHidden===TODAY){
    el.innerHTML=`<div onclick="showHomeToday()" style="display:flex;align-items:center;justify-content:space-between;padding:11px 16px;background:var(--s1);border:1px solid var(--bdr);border-radius:12px;cursor:pointer">
      <span style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--dim);font-weight:700">Treino de hoje · oculto</span>
      <span style="font-size:12px;color:var(--gold);font-weight:700">Mostrar ›</span>
    </div>`;
    return;
  }
  const cust=(typeof getCustomTodaySession==='function')?getCustomTodaySession():undefined;
  let inner;
  if(cust && cust!=='rest'){
    const total=(cust.exercises||[]).length;
    const done=(cust.exercises||[]).filter((_,i)=>(D.exChecked||{})['cu_'+cust.id+'_ex_'+i]).length;
    inner=`<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:6px">Treino de hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:32px;color:var(--text);letter-spacing:.5px;line-height:1.02">${cust.name}</div>
      <div style="font-size:13px;color:var(--mid);margin-top:6px">${cust.focus||''}</div>
      <div style="display:flex;align-items:center;gap:14px;margin-top:16px">
        <div style="text-align:center;flex-shrink:0"><div style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:var(--text);line-height:1;font-style:italic">${done}<span style="font-size:15px;color:var(--dim);font-style:normal">/${total}</span></div><div style="font-size:9px;color:var(--dim);text-transform:uppercase;letter-spacing:1px;margin-top:2px">feitos</div></div>
        <button onclick="openTodayWorkout()" class="btn btn-gold" style="flex:1;padding:15px;font-size:14px;margin:0">COMEÇAR →</button>
      </div>`;
  } else if(cust==='rest'){
    inner=`<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:6px">Hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:30px;color:var(--text)">😴 DESCANSO</div>
      <div style="font-size:13px;color:var(--mid);margin-top:6px">Recuperação ativa: caminhada leve, hidratação e sono.</div>`;
  } else {
    inner=`<div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:6px">Treino de hoje</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:28px;color:var(--text)">CRIAR TREINO</div>
      <div style="font-size:13px;color:var(--mid);margin-top:6px">Monte um treino com a IA ou abra seu plano.</div>
      <button onclick="goPage('workout')" class="btn btn-gold btn-full" style="padding:14px;margin-top:14px">IR PARA O TREINO →</button>`;
  }
  el.innerHTML=`<div style="position:relative;background:linear-gradient(150deg,var(--gold-bg),var(--s1));border:1px solid rgba(201,169,110,.32);border-radius:18px;padding:20px">
    <button onclick="hideHomeToday(event)" aria-label="Ocultar treino de hoje" style="position:absolute;top:10px;right:10px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.05);border:1px solid var(--bdr);border-radius:8px;color:var(--dim);font-size:13px;line-height:1;cursor:pointer;z-index:2">✕</button>
    ${inner}</div>`;
}
function hideHomeToday(e){ if(e&&e.stopPropagation)e.stopPropagation(); D.homeTodayHidden=TODAY; save(); renderHomeToday(); }
function showHomeToday(){ D.homeTodayHidden=null; save(); renderHomeToday(); }

function renderMuscleTargets(){
  const el=document.getElementById('h-muscle-targets'); if(!el) return;
  const since=Date.now()-7*86400000, byM={};
  (D.volumeLog||[]).filter(v=>v.ts>=since).forEach(v=>{ byM[v.muscle]=(byM[v.muscle]||0)+(v.sets||0); });
  const setsOf=k=>MG_GROUPS[k].muscles.reduce((a,m)=>a+(byM[m]||0),0);
  const groups=['push','pull','legs'].map(k=>({k,sets:setsOf(k),target:MG_GROUPS[k].target,color:MG_GROUPS[k].color,label:MG_GROUPS[k].label}));
  const totDone=groups.reduce((a,g)=>a+Math.min(g.sets,g.target),0);
  const totTgt=groups.reduce((a,g)=>a+g.target,0);
  const overall=totTgt?Math.round(totDone/totTgt*100):0;
  const cx=100,cy=92,R=74,angs=[-90,-30,30,90,150,210];
  const pts=angs.map(a=>{const r=a*Math.PI/180;return [cx+R*Math.cos(r),cy+R*Math.sin(r)];});
  const pairs={push:[0,1],legs:[2,3],pull:[4,5]};
  const prog={}; groups.forEach(g=>prog[g.k]=Math.min(1,g.target?g.sets/g.target:0));
  let svg='';
  for(let i=0;i<6;i++){const a=pts[i],b=pts[(i+1)%6];svg+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="rgba(255,255,255,.06)" stroke-width="3" stroke-linecap="round"/>`;}
  Object.keys(pairs).forEach(k=>{const col=MG_GROUPS[k].color,op=(0.22+0.78*prog[k]).toFixed(2);pairs[k].forEach(i=>{const a=pts[i],b=pts[(i+1)%6];svg+=`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${col}" stroke-width="4.5" stroke-linecap="round" opacity="${op}"/>`;});});
  const cards=groups.map(g=>`
    <div style="display:flex;align-items:center;gap:12px;padding:11px 0;border-top:1px solid var(--bdr)">
      <svg width="22" height="24" viewBox="0 0 24 26"><path d="M12 1l9.5 5.5v13L12 25 2.5 19.5v-13z" fill="none" stroke="${g.color}" stroke-width="2.5"/></svg>
      <div style="flex:1"><div style="font-size:15px;color:var(--text);font-weight:700">${g.label}</div><div style="font-size:12px;color:var(--dim)">${g.sets} / ${g.target} séries</div></div>
      <div style="text-align:right"><div style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:${g.color};line-height:1">${Math.max(0,g.target-g.sets)}</div><div style="font-size:9px;color:var(--dim);text-transform:uppercase;letter-spacing:.5px">a fazer</div></div>
    </div>`).join('');
  el.innerHTML=`<div style="background:var(--s1);border:1px solid var(--bdr);border-radius:18px;padding:18px 18px 4px">
    <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);font-weight:800;margin-bottom:2px">Metas da semana</div>
    <div style="position:relative;width:200px;height:184px;margin:2px auto 2px">
      <svg viewBox="0 0 200 184" width="200" height="184">${svg}</svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-top:2px">
        <div style="font-family:'Bebas Neue',sans-serif;font-size:46px;color:var(--text);line-height:1;font-style:italic">${overall}%</div>
        <div style="font-size:10px;color:var(--dim);text-transform:uppercase;letter-spacing:1px">da meta</div>
      </div>
    </div>
    ${cards}
    <div style="padding:10px 0 6px;text-align:center"><span onclick="goPage('workout')" style="font-size:11px;color:var(--gold);font-weight:700;cursor:pointer">Empurrar/Puxar/Pernas · séries por semana ›</span></div>
  </div>`;
}

function renderStatCards(){
  const el=document.getElementById('h-stat-cards'); if(!el) return;
  const w=D.weightLbs || (D.weightLog&&D.weightLog.length?D.weightLog[D.weightLog.length-1].lbs:null);
  const woWeek=(D.workoutHistory||[]).filter(h=>h.ts>=Date.now()-7*86400000).length;
  const streak=D.streak||0;
  const waist=(D.waistLog&&D.waistLog.length)?D.waistLog[D.waistLog.length-1].val:null;
  const wUnit=(D.weightUnit==='kg'?'kg':'lb');
  const card=(label,val,unit,onclick)=>`<div onclick="${onclick||''}" style="${onclick?'cursor:pointer;':''}background:var(--s1);border:1px solid var(--bdr);border-radius:16px;padding:16px">
    <div style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:6px">${label}</div>
    <div style="font-family:'Bebas Neue',sans-serif;font-size:38px;color:var(--text);line-height:.92;font-style:italic">${val}<span style="font-size:14px;color:var(--dim);font-style:normal"> ${unit}</span></div>
  </div>`;
  el.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
    ${card('Peso', (w!=null?(typeof dispW==='function'?dispW(w):w):'—'), wUnit, 'openQuickWeight()')}
    ${card('Cintura', (waist!=null?waist.toFixed(1):'—'), (D.weightUnit==='kg'?'cm':'in'), "goPage('history')")}
    ${card('Treinos (7d)', woWeek, 'sessões', "goPage('history')")}
    ${card('Streak', streak, 'dias', 'openStreakDetail()')}
  </div>`;
}

// pede ao navegador pra NÃO apagar os dados (evição do iOS/Safari)
async function ensurePersistentStorage(){
  try{
    if(navigator.storage && navigator.storage.persist){
      let ok=false;
      if(navigator.storage.persisted) ok = await navigator.storage.persisted();
      if(!ok) await navigator.storage.persist();
    }
  }catch(e){}
}

// tempo relativo curto em pt
function timeAgoPt(ts){
  if(!ts) return '';
  const s=Math.floor((Date.now()-ts)/1000);
  if(s<60) return 'agora mesmo';
  const m=Math.floor(s/60); if(m<60) return 'há '+m+' min';
  const h=Math.floor(m/60); if(h<24) return 'há '+h+'h';
  const d=Math.floor(h/24); return 'há '+d+(d===1?' dia':' dias');
}
function lastSyncTs(){ try{ const v=localStorage.getItem(_gistKey('apex_last_sync')); return v?parseInt(v):0; }catch(e){ return 0; } }

// status de backup na Home: mostra quando foi o último e avisa se desligou/desatualizou
function renderBackupStatus(){
  const el=document.getElementById('h-backup-bar'); if(!el) return;
  const on = (typeof getGistToken==='function') ? !!getGistToken() : false;
  if(!on){
    el.innerHTML = `<div onclick="openBackupHelp()" style="margin:10px 14px 0;background:rgba(224,82,82,.09);border:1px solid rgba(224,82,82,.4);border-radius:var(--r);padding:12px 14px;display:flex;align-items:center;gap:12px;cursor:pointer">
      <div style="font-size:18px">⚠️</div>
      <div style="flex:1"><div style="font-size:12px;color:var(--red,#E05252);font-weight:800">Backup desligado</div><div style="font-size:11px;color:var(--mid)">Seus dados estão só neste aparelho. Toque para proteger.</div></div>
      <div style="color:var(--gold);font-weight:700;font-size:18px">›</div>
    </div>`;
    return;
  }
  const ts=lastSyncTs();
  const stale = !ts || (Date.now()-ts > 24*3600000);
  if(stale){
    el.innerHTML = `<div onclick="syncNow()" style="margin:10px 14px 0;background:rgba(201,169,110,.10);border:1px solid rgba(201,169,110,.45);border-radius:var(--r);padding:12px 14px;display:flex;align-items:center;gap:12px;cursor:pointer">
      <div style="font-size:18px">⚠️</div>
      <div style="flex:1"><div style="font-size:12px;color:var(--gold);font-weight:800">Backup pode estar desatualizado</div><div style="font-size:11px;color:var(--mid)">${ts?'Último: '+timeAgoPt(ts)+'. ':''}Toque para sincronizar agora.</div></div>
      <div style="color:var(--gold);font-weight:700;font-size:18px">↻</div>
    </div>`;
  } else {
    el.innerHTML = `<div onclick="syncNow()" style="margin:10px 14px 0;background:var(--s1);border:1px solid rgba(82,168,120,.3);border-radius:var(--r);padding:11px 14px;display:flex;align-items:center;gap:12px;cursor:pointer">
      <div style="font-size:18px">🔒</div>
      <div style="flex:1"><div style="font-size:12px;color:var(--green);font-weight:800">Backup na nuvem · ${timeAgoPt(ts)}</div><div style="font-size:11px;color:var(--dim)">Sincroniza sozinho. Toque para forçar agora.</div></div>
    </div>`;
  }
}
function openBackupHelp(){
  openSheet('api-ov');
  setTimeout(()=>{ const g=document.getElementById('gist-field'); if(g) g.scrollIntoView({behavior:'smooth',block:'center'}); }, 220);
}
async function syncNow(){
  if(typeof getGistToken==='function' && !getGistToken()){ openBackupHelp(); return; }
  toast('Sincronizando…');
  try{ await pushToGist(); }catch(e){}
  if(typeof renderBackupStatus==='function') renderBackupStatus();
  if(typeof renderProfilePage==='function') renderProfilePage();
}
async function restoreFromCloud(){
  if(typeof getGistToken==='function' && !getGistToken()){ toast('Ligue o backup primeiro'); openBackupHelp(); return; }
  if(!confirm('Restaurar da nuvem? Isso substitui os dados deste aparelho pelo backup mais recente.')) return;
  toast('Restaurando…');
  try{
    const token=getGistToken(); let gistId=getGistId();
    if(!gistId){ const r=await findExistingOpusGist(token); if(r.ok&&r.gistId){ setGistId(r.gistId); gistId=r.gistId; } }
    if(!gistId){ toast('Nenhum backup encontrado'); return; }
    const res=await fetch('https://api.github.com/gists/'+gistId,{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'},cache:'no-store'});
    if(!res.ok) throw new Error('HTTP '+res.status);
    const j=await res.json(); const f=j.files&&j.files[GIST_FILE];
    if(!f||!f.content){ toast('Backup vazio'); return; }
    const parsed=JSON.parse(f.content);
    if(!parsed.data){ toast('Backup inválido'); return; }
    Object.assign(D, parsed.data);
    save();
    toast('Dados restaurados ✓');
    setTimeout(()=>location.reload(), 800);
  }catch(e){ console.warn('[restore]',e); toast('Falha ao restaurar'); }
}

function renderHomeCardio(){
  const el=document.getElementById('h-cardio-bar'); if(!el) return;
  const goal=(typeof cardioGoal==='function')?cardioGoal():(D.cardioGoal||15);
  const mins=(typeof cardioTodayMins==='function')?cardioTodayMins():0;
  const streak=(typeof cardioStreak==='function')?cardioStreak():0;
  const met=mins>=goal, pct=Math.min(100,Math.round(mins/goal*100));
  const off=132-(132*Math.min(1,mins/Math.max(1,goal)));
  el.innerHTML=`<div style="margin:10px 14px 0;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);padding:14px 16px;display:flex;align-items:center;gap:14px;cursor:pointer" onclick="goPage('workout')">
    <div class="fmr" style="width:52px;height:52px;flex-shrink:0">
      <svg viewBox="0 0 52 52" width="52" height="52" style="transform:rotate(-90deg)">
        <circle cx="26" cy="26" r="21" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="4"/>
        <circle cx="26" cy="26" r="21" fill="none" stroke="${met?'var(--green)':'var(--gold)'}" stroke-width="4" stroke-dasharray="132" stroke-dashoffset="${off.toFixed(1)}" stroke-linecap="round"/>
      </svg>
      <div class="fmr-c" style="font-size:11px">${pct}%</div>
    </div>
    <div style="flex:1">
      <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--dim);font-weight:700;margin-bottom:3px">CARDIO${streak>0?' · 🔥 '+streak:''}</div>
      <div style="font-family:'Bebas Neue',sans-serif;font-size:26px;color:var(--text);letter-spacing:.5px;line-height:1">${mins} <span style="font-size:14px;color:var(--mid)">/ ${goal} min</span></div>
      <div style="font-size:13px;color:${met?'var(--green)':'var(--mid)'};margin-top:2px">${met?'Meta batida hoje ✓':'Toque para registrar'}</div>
    </div>
    <div style="color:var(--gold);font-size:22px;font-weight:700">›</div>
  </div>`;
}

function initHome() {
  const fab=document.getElementById('coach-fab'); if(fab) fab.style.display='flex';
  // ao tocar num campo de número (série, peso, minutos…), seleciona tudo pra digitar direto
  if(!window._selectAllHook){
    window._selectAllHook = true;
    document.addEventListener('focusin', function(e){
      const el = e.target;
      if(el && el.tagName==='INPUT' && (el.type==='number' || /decimal|numeric/.test(el.getAttribute('inputmode')||''))){
        setTimeout(function(){ try{ el.select(); }catch(_){} }, 0);
      }
    });
  }
  if(typeof renderCutHome==='function') renderCutHome();
  if(typeof renderMyDay==='function') renderMyDay();
  if(typeof renderNutTarget==='function') renderNutTarget();
  if(typeof renderWeeklyNudge==='function') renderWeeklyNudge();
  if(typeof renderHomeToday==='function') renderHomeToday();
  if(typeof renderMuscleTargets==='function') renderMuscleTargets();
  if(typeof renderStatCards==='function') renderStatCards();
  if(typeof renderHomeCardio==='function') renderHomeCardio();
  if(typeof renderBackupStatus==='function') renderBackupStatus();
  if(!window._persistAsked){ window._persistAsked=true; if(typeof ensurePersistentStorage==='function') ensurePersistentStorage(); }
  const h = new Date().getHours();
  const g = h<12?tr('greet_morning'):h<17?tr('greet_after'):tr('greet_evening');
  setEl('h-name', g+', <span style="color:var(--gold)">'+D.name.toUpperCase()+'</span>');
  setEl('h-sub', getDailyFrase ? getDailyFrase() : 'Consistência bate perfeição.');
  setEl('h-date', new Date().toLocaleDateString(lang==='pt'?'pt-BR':'en-US',{weekday:'long',month:'long',day:'numeric'}));

  // Streak
  const woStreak = (D.workoutHistory||[]).length;
  const fastStreak = D.streak||0;
  const secaDays = Object.values(D.secaLog||{}).filter(v=>v&&v.done).length;
  setEl('h-streak', fastStreak);
  setEl('h-fasts', (D.fastHistory||[]).length);

  // Today workout label — usa o plano custom (com cronograma) se ativo
  const cust = (typeof getCustomTodaySession==='function') ? getCustomTodaySession() : undefined;
  if(cust !== undefined){
    if(cust === 'rest' || cust == null){
      setEl('h-workout-label', lang==='pt'?'Descanso hoje':'Rest day');
    } else {
      const tot = (cust.exercises||[]).length;
      const dn = (cust.exercises||[]).filter((_,i)=>(D.exChecked||{})['cu_'+cust.id+'_ex_'+i]).length;
      setEl('h-workout-label', cust.name + (tot?` · ${dn}/${tot}`:''));
    }
  } else {
    const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
    const todayKey = getTodayKey();
    const session = plan[todayKey];
    if(session && session.type !== 'rest') {
      setEl('h-workout-label', session.title);
    } else {
      setEl('h-workout-label', lang==='pt'?'Descanso hoje':'Rest day');
    }
  }

  // Weight — show last logged or prompt
  const lastW = D.weightLog&&D.weightLog.length?D.weightLog[D.weightLog.length-1]:null;
  setEl('h-weight', lastW ? dispW(lastW.lbs) : '—');

  updateHomeStats();
}

function updateRings() {
  const k = D.log.reduce((a,e)=>a+(e.kcal||0),0);
  const p = D.log.reduce((a,e)=>a+(e.protein||0),0);
  const totalOz = (D.water||0) * WATER_OZ_EACH;
  setEl('h-water-stat', totalOz);
  setEl('h-water-c', totalOz+'/'+waterGoalOz()+'oz');
  // Update weight display
  if(D.weightLbs) setEl('h-weight', dispW(D.weightLbs));
}

function updateHomeStats() {
  updateRings();
  setEl('h-streak', D.streak||0);
  setEl('h-fasts', (D.fastHistory||[]).length);
  if(D.weightLbs) setEl('h-weight', dispW(D.weightLbs));
}
function arcSetR(id,c,p){const e=document.getElementById(id);if(e)e.style.strokeDashoffset=c-(c*p);}

// Abre o treino: se o plano custom tem sessão hoje, vai direto nela
function openTodayWorkout(){
  const cust = (typeof getCustomTodaySession==='function') ? getCustomTodaySession() : undefined;
  goPage('workout');
  if(cust && cust!=='rest' && D.customPlan && D.customPlan.active){
    if(typeof switchPlanMode==='function') switchPlanMode('custom');
    setTimeout(()=>{
      const c = document.getElementById('cs-card-'+cust.id);
      if(c) c.scrollIntoView({behavior:'smooth',block:'start'});
    }, 80);
  }
}

function renderTodayWorkout() {
  const el = document.getElementById('h-today-exercises');
  if(!el) return;

  // Plano custom com cronograma tem prioridade
  const cust = (typeof getCustomTodaySession==='function') ? getCustomTodaySession() : undefined;
  if(cust !== undefined){
    if(cust === 'rest' || cust == null){
      el.innerHTML = '<div class="empty" style="padding:14px 0">'+( lang==='pt'?'Dia de descanso. Recuperação ativa.':'Rest day. Active recovery.' )+'</div>';
      return;
    }
    el.innerHTML = (cust.exercises||[]).slice(0,5).map((ex,i) => {
      const key = 'cust_'+cust.id+'_ex_'+i;
      const done = (D.exChecked||{})[key];
      const sub = `${ex.sets}×${ex.reps}${ex.load?' · '+ex.load:''}`;
      return `<div class="tw-exercise">
        <div class="tw-check${done?' done':''}" onclick="toggleExCheckHome('${key}',this)">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <div class="tw-info"><div class="tw-name">${ex.name}</div><div class="tw-sets">${sub}</div></div>
        <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name+' exercício')}" target="_blank">
          <svg viewBox="0 0 24 24" width="10" height="10"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>
          YT
        </a>
      </div>`;
    }).join('');
    return;
  }

  const todayKey = getTodayKey();
  const plan = WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt;
  const session = plan[todayKey];
  if (!session || session.type === 'rest') {
    el.innerHTML = '<div class="empty" style="padding:14px 0">'+( lang==='pt'?'Dia de descanso. Recuperação ativa.':'Rest day. Active recovery.' )+'</div>';
    return;
  }
  el.innerHTML = (session.exercises||[]).slice(0,4).map((ex,i) => {
    const key = todayKey+'_ex_'+i;
    const done = (D.exChecked||{})[key];
    return `<div class="tw-exercise">
      <div class="tw-check${done?' done':''}" onclick="toggleExCheckHome('${key}',this)">
        <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div class="tw-info"><div class="tw-name">${ex.name}</div><div class="tw-sets">${ex.sets}×${ex.reps} · ${ex.load}</div></div>
      <a class="ex-yt-btn" href="https://www.youtube.com/results?search_query=${ex.yt}" target="_blank">
        <svg viewBox="0 0 24 24" width="10" height="10"><path d="M23 7s-.3-2-1.2-2.8c-1.1-1.2-2.4-1.2-3-1.3C16.2 2.8 12 2.8 12 2.8s-4.2 0-6.8.2c-.6.1-1.9.1-3 1.3C1.3 5 1 7 1 7S.7 9.1.7 11.2v2c0 2 .3 4.2.3 4.2s.3 2 1.2 2.8c1.1 1.2 2.6 1.1 3.3 1.2C7.2 21.5 12 21.5 12 21.5s4.2 0 6.8-.3c.6-.1 1.9-.1 3-1.3.9-.8 1.2-2.8 1.2-2.8s.3-2.1.3-4.2v-2C23.3 9.1 23 7 23 7zM9.7 15.5V8.3l6.6 3.6-6.6 3.6z"/></svg>
        YT
      </a>
    </div>`;
  }).join('');
}

function toggleExCheckHome(key, el) {
  if (!D.exChecked) D.exChecked = {};
  D.exChecked[key] = !D.exChecked[key];
  el.classList.toggle('done', D.exChecked[key]);
  const svg = el.querySelector('svg');
  if (svg) svg.style.display = D.exChecked[key] ? 'block' : 'none';
  save();
}
