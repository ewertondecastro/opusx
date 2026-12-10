'use strict';
// ═══════════ MOTOR DE DUPLA PROGRESSÃO ═══════════
// Regra: topo da faixa em todas as séries → sobe carga e recomeça no mínimo da faixa.
// Dentro da faixa → mesma carga, +1 rep. Abaixo → mantém (ou alivia se foi difícil).
// 3 sessões sem subir carga nem reps → trocar exercício. Peso corporal → reps, depois +1 série.
function progRange(repsStr){
  const s=String(repsStr||'');
  if(/min/i.test(s)) return null;
  const m=s.match(/(\d+)\s*[-–a]\s*(\d+)/);
  if(m){ const lo=+m[1], hi=+m[2]; if(hi>=lo && hi<=50 && lo>0) return {lo,hi}; }
  const one=s.match(/^\s*(\d+)\s*$/);
  if(one){ const n=+one[1]; if(n>0&&n<=50) return {lo:Math.max(1,n-2), hi:n}; }
  return null;
}
function _pnum(v){ const n=parseFloat(String(v==null?'':v).replace(',','.').replace(/[^0-9.]/g,'')); return isNaN(n)?null:n; }
function progRound(x){ return Math.round(x/2.5)*2.5; }
function progStep(load){ return load<50 ? 2.5 : 5; }
function isDeloadActive(){ return !!(D.deloadUntil && Date.now()<D.deloadUntil); }

function recordProgression(name, series, repsStr, sets, fixedRange){
  const k=exNameNorm(name); if(!k) return;
  const done=(series||[]).filter(Boolean);
  const reps=done.map(s=>_pnum(s.reps)).filter(n=>n!=null&&n>0);
  if(!reps.length) return;
  const loads=done.map(s=>_pnum(s.load)).filter(n=>n!=null&&n>0);
  const rg=fixedRange ? progRange(repsStr) : repRangeFor({name, reps:repsStr});
  D.progLog=D.progLog||{};
  const arr=D.progLog[k]=D.progLog[k]||[];
  const entry={date:TODAY, ts:Date.now(), load:loads.length?Math.max(...loads):null, reps, lo:rg?rg.lo:null, hi:rg?rg.hi:null, sets:sets||reps.length, deload:isDeloadActive()};
  const i=arr.findIndex(e=>e.date===TODAY);
  if(i>=0) arr[i]=entry; else arr.push(entry);
  arr.sort((a,b)=>a.ts-b.ts);
  if(arr.length>24) D.progLog[k]=arr.slice(-24);
  if(!D.progStartAt) D.progStartAt=Date.now();
}

// Aproveita o histórico antigo (D.loadHistory) — idempotente, 1x por carregamento
function ensureProgBackfill(){
  if(window._progBF) return; window._progBF=true;
  const lh=D.loadHistory||{}; D.progLog=D.progLog||{};
  const plan=(typeof WORKOUT_PLAN!=='undefined')?(WORKOUT_PLAN[lang]||WORKOUT_PLAN.pt):{};
  const sessions=((D.customPlan||{}).sessions||[]).concat(D.quickWorkout?[D.quickWorkout]:[]);
  let added=0, earliest=null;
  Object.keys(lh).forEach(hk=>{
    let ex=null, fixed=false;
    let m=hk.match(/^load_wo_cu_(\d+)_ex_(\d+)$/);
    if(m){ const s=sessions.find(x=>String(x.id)===m[1]); ex=s&&(s.exercises||[])[+m[2]]; }
    else if((m=hk.match(/^load_wo_([A-Za-z]+)_ex_(\d+)$/))){ const ss=plan[m[1]]; ex=ss&&(ss.exercises||[])[+m[2]]; }
    if(!ex||!ex.name) return;
    const k=exNameNorm(ex.name); if(!k) return;
    const rg=fixed?progRange(ex.reps):repRangeFor(ex);
    (lh[hk]||[]).forEach(h=>{
      const done=(h.series||[]).filter(Boolean);
      const reps=done.map(s=>_pnum(s.reps)).filter(n=>n!=null&&n>0);
      if(!reps.length) return;
      const loads=done.map(s=>_pnum(s.load)).filter(n=>n!=null&&n>0);
      const ts=h.ts||(anyDateToISO(h.date)?parseISO(anyDateToISO(h.date)).getTime():0)||0; if(!ts) return;
      const dateStr=anyDateToISO(h.date)||isoDate(new Date(ts));
      const arr=D.progLog[k]=D.progLog[k]||[];
      if(arr.some(e=>e.date===dateStr)) return;
      arr.push({date:dateStr, ts, load:loads.length?Math.max(...loads):null, reps, lo:rg?rg.lo:null, hi:rg?rg.hi:null, sets:reps.length, deload:false});
      added++; if(!earliest||ts<earliest) earliest=ts;
    });
  });
  if(added){
    Object.keys(D.progLog).forEach(k=>{ D.progLog[k].sort((a,b)=>a.ts-b.ts); if(D.progLog[k].length>24) D.progLog[k]=D.progLog[k].slice(-24); });
    if(!D.progStartAt || (earliest && earliest<D.progStartAt)) D.progStartAt=earliest;
    save();
  }
}

// sessões seguidas (até a última) sem subir carga nem reps totais
function progStallSessions(arr){
  const a=arr.filter(e=>!e.deload);
  let n=0;
  for(let i=a.length-1;i>0;i--){
    const cur=a[i], prev=a[i-1];
    const lc=cur.load||0, lp=prev.load||0;
    const tc=cur.reps.reduce((x,y)=>x+y,0), tp=prev.reps.reduce((x,y)=>x+y,0);
    if(lc>lp || (lc===lp && tc>tp)) break;
    n++;
  }
  return n>0 ? n+1 : 0;
}

// Prescrição de hoje para um exercício
// ── Faixa de repetições pelo objetivo ──
const REP_SCHEMES={
  auto:     {label:'Automática', desc:'Segue o seu objetivo'},
  hyper:    {label:'Hipertrofia', comp:[6,10], iso:[10,15], desc:'Compostos 6–10 · isolados 10–15'},
  strength: {label:'Força', comp:[4,6], iso:[8,12], desc:'Compostos 4–6 · isolados 8–12'},
  classic:  {label:'Clássica', comp:[8,12], iso:[8,12], desc:'Tudo 8–12'},
  endurance:{label:'Resistência', comp:[12,15], iso:[15,20], desc:'Compostos 12–15 · isolados 15–20'},
  plan:     {label:'A do treino', desc:'Usa a faixa escrita em cada exercício'},
};
function isCompoundEx(name){
  const n=String(name||'');
  if(/rosca|curl|tr[ií]ceps|b[ií]ceps|eleva[cç][aã]o|lateral raise|extensora|flexora|crucifixo|\bfly\b|voador|panturrilha|calf|abdu|adu[cç]|face pull|pull.?apart|encolhimento|shrug|prancha|abdominal|crunch|pullover/i.test(n)) return false;
  return /supino|bench|press|desenvolvimento|remada|\brow\b|puxada|pulldown|barra fixa|pull.?up|chin|agachamento|squat|terra|deadlift|stiff|rdl|hip thrust|afundo|lunge|passada|b[uú]lgaro|paralela|\bdips?\b|mergulho|rack pull|good morning|hack/i.test(n);
}
function hasKneeLimit(){
  const p=D.userProfile||{};
  return (Array.isArray(p.limitations)&&p.limitations.includes('knee')) || /joelho/i.test((p.limitationsNote||'')+' '+(D.trainingFocus||''));
}
function activeRepScheme(){
  const s=D.repScheme||'auto';
  if(s!=='auto') return s;
  const g=((D.userProfile||{}).goals)||[];
  if(g.includes('strength')) return 'strength';
  if(g.includes('hyper')) return 'hyper';
  return 'plan';
}
function repRangeFor(ex){
  const base=progRange(ex&&ex.reps); if(!base) return null;
  const sc=REP_SCHEMES[activeRepScheme()];
  let rg=base;
  if(sc && sc.comp){ const r=isCompoundEx(ex.name)?sc.comp:sc.iso; rg={lo:r[0],hi:r[1]}; }
  // joelho: exercícios de quadríceps nunca abaixo de 10 reps
  if(hasKneeLimit() && typeof muscleOf==='function' && muscleOf(ex.name)==='quadriceps' && rg.lo<10) rg={lo:10,hi:Math.max(15,rg.hi)};
  return rg;
}

// ── Exercícios de tempo (prancha, isometria): progride segundos ──
function prescribeTimed(name, ex, opts){
  const s=String(ex.reps||'');
  if(/min/i.test(s)) return null;                       // cardio em minutos fica na meta de cardio
  const m=s.match(/(\d+)\s*[-–a]\s*(\d+)/), one=s.match(/(\d+)/);
  const rg=m?{lo:+m[1],hi:+m[2]}:(one?{lo:+one[1],hi:+one[1]}:null);
  if(!rg) return null;
  ensureProgBackfill();
  const hist=((D.progLog||{})[exNameNorm(name)]||[]).filter(e=>e.date!==TODAY);
  const sets=opts.fixedSets||Math.max(1,parseInt(ex.sets)||3);
  if(!hist.length) return {action:'calibrate', load:null, repsTarget:rg.hi, sets, range:rg, unit:'s', why:`Primeira vez: segure ${rg.hi}s com boa postura. O app aumenta o tempo a partir daqui.`};
  const last=hist[hist.length-1], minR=Math.min(...last.reps);
  const rd=(typeof readinessToday==='function')?readinessToday():null;
  if(minR>=rg.hi && rd!=='low') return {action:'reps', load:null, repsTarget:minR+5, sets, range:rg, unit:'s', why:`Você segurou ${last.reps.join('/')}s. Hoje: ${minR+5}s em cada série.`};
  return {action:'hold', load:null, repsTarget:Math.max(rg.hi,minR), sets, range:rg, unit:'s', why:`Última: ${last.reps.join('/')}s. Meta: ${Math.max(rg.hi,minR)}s em todas.`};
}

function prescribe(name, ex, opts){
  if(!ex) return null;
  opts=opts||{};
  if(typeof isTimedEx==='function' && isTimedEx(ex)) return prescribeTimed(name, ex, opts);
  const rg = opts.fixedRange ? progRange(ex.reps) : repRangeFor(ex);
  if(!rg) return null;
  ensureProgBackfill();
  const k=exNameNorm(name);
  const hist=((D.progLog||{})[k]||[]).filter(e=>e.date!==TODAY);   // estável durante o dia
  const baseSets=opts.fixedSets || Math.max(1, parseInt(ex.sets)||3);
  const rd=(typeof readinessToday==='function')?readinessToday():null;
  const deload=isDeloadActive();
  const R=`${rg.lo}–${rg.hi}`;

  if(!hist.length){
    const ls=(typeof lastLoadByName==='function')?lastLoadByName(name):null;
    const L=ls?Math.max(0,...ls.filter(Boolean).map(s=>_pnum(s.load)||0)):0;
    return {action:'calibrate', load:L||null, repsTarget:rg.lo, sets:baseSets, range:rg,
      why: L ? `Começando o acompanhamento com ${L} lb. Faça ${R} reps; o app ajusta a partir daqui.`
             : `Primeira vez: escolha uma carga que você faça ${R} reps sobrando 2. O app ajusta a partir daqui.`};
  }
  const last=hist[hist.length-1];
  const reps=last.reps, minR=Math.min(...reps);
  const lastSets=last.sets||reps.length;
  const eff=(D.effortByName||{})[k];
  const nearLast = eff && Math.abs((eff.ts||0)-(last.ts||0)) < 36*3600000;
  const hardLast = nearLast && eff.r==='hard';
  const allTop = reps.length>=Math.min(baseSets,lastSets) && minR>=rg.hi;
  const inRange = minR>=rg.lo;
  const repsTxt = reps.join('/');
  let r;

  const maxR = Math.max(...reps);
  if(last.load!=null && (minR >= rg.hi+2 || maxR <= rg.lo-2)){
    // reps muito fora da faixa (faixa mudou ou carga inadequada): recalibra pela força estimada (Epley)
    const e1rm = last.load*(1+reps.reduce((a,b)=>a+b,0)/reps.length/30);
    const tooLight = minR >= rg.hi+2;
    const tr = tooLight ? rg.hi : rg.lo;                   // conservador: carga pro topo da faixa
    const nl = Math.max(progStep(last.load), progRound(e1rm/(1+tr/30)));
    r={action: nl>last.load?'load':'reduce', load:nl, from:last.load, repsTarget:tr, sets:baseSets, range:rg,
       why:`Você fez ${repsTxt} com ${last.load} lb, fora da faixa ${rg.lo}–${rg.hi}. Pela sua força estimada, comece com ${nl} lb × ${tr}. O app progride a partir daqui.`};
  } else if(last.load==null){                              // peso corporal / sem carga
    if(allTop){
      if(opts.fixedSets) r={action:'load', load:null, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Você fez ${repsTxt} com o peso do corpo, topo da faixa. Segure um halter ou anilha leve e recomece em ${rg.lo} reps.`};
      else if(lastSets<5) r={action:'volume', load:null, repsTarget:rg.lo, sets:lastSets+1, range:rg, why:`Você fez ${repsTxt} (topo da faixa). Adiciona 1 série: ${lastSets+1}×${rg.lo}.`};
      else r={action:'swap', load:null, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Já está em ${lastSets} séries no topo da faixa. Troque por uma variação mais difícil (toque em ALT).`};
    } else {
      const t=Math.min(rg.hi, minR+1);
      r={action:'reps', load:null, repsTarget:t, sets:Math.max(baseSets,lastSets), range:rg, why:`Última: ${repsTxt}. Meta de hoje: ${t} reps em todas as séries.`};
    }
  } else if(allTop && !hardLast){
    const nl=progRound(last.load+progStep(last.load));
    r={action:'load', load:nl, from:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Você fez ${repsTxt} com ${last.load} lb, topo da faixa. Sobe para ${nl} lb e recomeça em ${rg.lo} reps.`};
  } else if(inRange){
    const t=Math.min(rg.hi, minR+1);
    r={action:'reps', load:last.load, repsTarget:t, sets:baseSets, range:rg, why:`Mesma carga (${last.load} lb). Última: ${repsTxt}. Meta: ${t} reps em todas; ao chegar em ${rg.hi} em todas, a carga sobe.`};
  } else if(hardLast){
    const nl=progRound(last.load*0.9);
    r={action:'reduce', load:nl, from:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Última ficou abaixo de ${rg.lo} reps (${repsTxt}) e foi difícil. Alivia para ${nl} lb e firma a técnica.`};
  } else {
    r={action:'hold', load:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Última ficou abaixo de ${rg.lo} reps (${repsTxt}). Mantém ${last.load} lb e busca ${rg.lo} em todas.`};
  }

  // estagnação: 3+ sessões sem progresso → trocar exercício
  const stall=progStallSessions(hist);
  if(stall>=3 && r.action!=='load' && r.action!=='volume'){
    r={...r, action:'swap', stall, why:`Travado há ${stall} sessões sem subir carga nem reps. Troque por uma variação (toque em ALT) ou faça a semana leve.`};
  }
  // prontidão baixa: nunca sobe carga nem volume
  if(rd==='low' && (r.action==='load' || r.action==='volume')){
    r={...r, action:'hold', load:r.from!=null?r.from:last.load, sets:Math.min(r.sets,lastSets||baseSets), repsTarget:Math.min(rg.hi,minR), why:`Você marcou FRACO hoje: sem aumento. Mantém ${r.from!=null?r.from:(last.load!=null?last.load+' lb':'o mesmo')} e foca na técnica.`};
  }
  // semana leve
  if(deload){
    const dl=r.load!=null?progRound(r.load*0.85):null;
    const ds=opts.fixedSets ? baseSets : Math.max(2,baseSets-1);
    r={...r, action:'deload', load:dl, sets:ds, repsTarget:rg.lo, why:`Semana leve: ${dl!=null?dl+' lb, ':''}${ds} séries de ${rg.lo}, sem ir à falha. Recuperação = progresso.`};
  }
  r.range=rg;
  return r;
}

const RX_STYLE = {
  load:     {icon:'⬆️', color:'var(--green)', label:'SUBIR CARGA'},
  reps:     {icon:'➕', color:'var(--gold)',  label:'MAIS REPS'},
  volume:   {icon:'📈', color:'var(--green)', label:'MAIS 1 SÉRIE'},
  hold:     {icon:'⏸️', color:'var(--mid)',   label:'MANTER'},
  reduce:   {icon:'⬇️', color:'var(--red)',   label:'ALIVIAR'},
  swap:     {icon:'🔁', color:'var(--red)',   label:'TROCAR EXERCÍCIO'},
  deload:   {icon:'🌙', color:'var(--blue)',  label:'SEMANA LEVE'},
  calibrate:{icon:'🎯', color:'var(--gold)',  label:'CALIBRAR'},
};
function rxShort(rx){
  const st=RX_STYLE[rx.action]||RX_STYLE.hold;
  return `${st.icon} Hoje: ${rx.sets}×${rx.repsTarget}${rx.unit||''}${rx.load!=null?' · '+rx.load+' lb':''}`;
}
function rxBoxHTML(rx, ex, exKey, altCall){
  const st=RX_STYLE[rx.action]||RX_STYLE.hold;
  const enc=encodeURIComponent(ex.name);
  const altName=(ex._substituted?ex._origName:ex.name).replace(/^[A-D]\d\)\s*/,'').trim();
  const swapCall = altCall || `openAlternatives(${jsArg(altName)},'cu',${jsArg(exKey)})`;
  const rg=rx.range;
  const schemeLbl = (!rx.unit && rg) ? `faixa ${rg.lo}–${rg.hi}${activeRepScheme()!=='plan'?' · '+REP_SCHEMES[activeRepScheme()].label.toLowerCase():''}` : '';
  return `<div style="padding:12px 14px;border-top:1px solid var(--bdr);background:rgba(201,169,110,.06)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
      <span style="font-size:10px;letter-spacing:1.5px;font-weight:800;color:${esc(st.color)}">${esc(st.icon)} ${esc(st.label)}</span>
      <span style="font-family:'Bebas Neue',sans-serif;font-size:22px;color:var(--text);font-style:italic;line-height:1">${esc(rx.sets)}×${esc(rx.repsTarget)}${esc(rx.unit||'')}${rx.load!=null?`<span style="font-size:14px;color:var(--gold);font-style:normal"> · ${esc(rx.load)} lb</span>`:''}</span>
    </div>
    ${schemeLbl?`<div style="font-size:10px;color:var(--dim);letter-spacing:.5px;margin-bottom:6px;text-transform:uppercase;font-weight:700">${esc(schemeLbl)}</div>`:''}
    <div style="font-size:13px;color:var(--mid);line-height:1.5">${esc(rx.why)}</div>
    <div style="font-size:12px;color:var(--text);line-height:1.5;margin-top:8px;padding:8px 10px;background:var(--s2);border-radius:8px">✍️ As séries abaixo já vêm com o alvo. <strong>Fez exatamente isso? Só marque ✓.</strong> Fez menos ou mais? <strong>Troque o número antes de marcar.</strong></div>
    ${rx.action==='swap'?`<button onclick="${swapCall}" style="width:100%;margin-top:10px;padding:9px;background:var(--red-bg);border:1px solid rgba(224,82,82,.35);border-radius:8px;color:var(--red);font-size:12px;font-weight:700;cursor:pointer">🔁 Ver substitutos</button>`:''}
    <div style="font-size:10px;color:var(--dim);margin-top:10px;margin-bottom:4px">Como foi a carga hoje? (ajusta a próxima)</div>
    <div style="display:flex;gap:6px">
      <button onclick="rateEffort(${jsArg(enc)},'easy')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">😅 Fácil</button>
      <button onclick="rateEffort(${jsArg(enc)},'ok')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">👍 Na medida</button>
      <button onclick="rateEffort(${jsArg(enc)},'hard')" style="flex:1;padding:7px;background:var(--s2);border:1px solid var(--bdr);border-radius:6px;color:var(--mid);font-size:11px;font-weight:700;cursor:pointer">🥵 Difícil</button>
    </div>
  </div>`;
}

// resumo da sessão: quantos sobem, mantêm, trocam
function rxSessionSummary(exercises, opts){
  const c={load:0,reps:0,volume:0,hold:0,reduce:0,swap:0,deload:0,calibrate:0};
  (exercises||[]).forEach(e=>{ const rx=prescribe(e.name,e,opts); if(rx) c[rx.action]=(c[rx.action]||0)+1; });
  const parts=[];
  if(c.load) parts.push(`<span style="color:var(--green)">⬆️ carga em ${esc(c.load)}</span>`);
  if(c.volume) parts.push(`<span style="color:var(--green)">📈 +1 série em ${esc(c.volume)}</span>`);
  if(c.reps) parts.push(`<span style="color:var(--gold)">➕ reps em ${esc(c.reps)}</span>`);
  if(c.hold+c.reduce) parts.push(`<span style="color:var(--mid)">⏸️ manter ${esc(c.hold+c.reduce)}</span>`);
  if(c.swap) parts.push(`<span style="color:var(--red)">🔁 trocar ${esc(c.swap)}</span>`);
  if(c.deload) parts.push(`<span style="color:var(--blue)">🌙 semana leve</span>`);
  if(c.calibrate) parts.push(`<span style="color:var(--dim)">🎯 calibrar ${esc(c.calibrate)}</span>`);
  if(!parts.length) return '';
  return `<div style="padding:10px 16px;border-bottom:1px solid var(--bdr);background:var(--s1);font-size:12px;font-weight:700;line-height:1.7">
    <span style="font-size:10px;letter-spacing:1.5px;color:var(--dim);font-weight:800;margin-right:6px">📈 PROGRESSÃO DE HOJE</span>${parts.join(' <span style="color:var(--dim)">·</span> ')}
  </div>`;
}

// textos de contexto para a IA
function progHistoryText(name){
  const arr=((D.progLog||{})[exNameNorm(name)]||[]).slice(-5);
  if(!arr.length) return '';
  return 'HISTÓRICO RECENTE DESTE EXERCÍCIO: '+arr.map(e=>`${new Date(e.ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})} ${e.load!=null?e.load+' lb':'corporal'} × ${e.reps.join('/')}`).join('; ')+'.';
}
function progSummaryText(){
  const log=D.progLog||{}; const keys=Object.keys(log);
  if(!keys.length) return '';
  const rows=keys.map(k=>{ const a=log[k]; const l=a[a.length-1]; return {k,l,stall:progStallSessions(a),n:a.length}; })
    .sort((a,b)=>b.l.ts-a.l.ts).slice(0,10);
  const txt=rows.map(r=>`${r.k}: ${r.l.load!=null?r.l.load+' lb':'corporal'} × ${r.l.reps.join('/')}${r.l.lo?` (faixa ${r.l.lo}-${r.l.hi})`:''}${r.stall>=3?' [TRAVADO '+r.stall+' sessões]':''}`).join('; ');
  return 'PROGRESSÃO DOS LIFTS (última sessão de cada; o app usa dupla progressão: topo da faixa em todas as séries → sobe carga; travado 3 sessões → trocar exercício): '+txt+(isDeloadActive()?' | SEMANA LEVE ATIVA.':'');
}

// semana leve: sugerida após ~6 semanas e 12+ dias de treino
function progTrainingDaysSince(since){
  const days=new Set();
  Object.values(D.progLog||{}).forEach(arr=>arr.forEach(e=>{ if(e.ts>=since) days.add(e.date); }));
  return days.size;
}
function deloadDue(){
  if(isDeloadActive()) return false;
  if(D.deloadSnoozeUntil && Date.now()<D.deloadSnoozeUntil) return false;
  const since=D.lastDeloadAt||D.progStartAt; if(!since) return false;
  return (Date.now()-since)>=42*86400000 && progTrainingDaysSince(since)>=12;
}
function startDeload(){ D.deloadUntil=Date.now()+7*86400000; D.lastDeloadAt=Date.now(); save(); toast('Semana leve ativada por 7 dias ✓'); if(typeof refreshWorkoutViews==='function') refreshWorkoutViews(); renderDeloadCard(); }
function endDeload(){ D.deloadUntil=0; save(); toast('Semana leve encerrada'); if(typeof refreshWorkoutViews==='function') refreshWorkoutViews(); renderDeloadCard(); }
function snoozeDeload(){ D.deloadSnoozeUntil=Date.now()+7*86400000; save(); renderDeloadCard(); }
function renderDeloadCard(){
  const el=document.getElementById('deload-card'); if(!el) return;
  ensureProgBackfill();
  if(isDeloadActive()){
    const until=new Date(D.deloadUntil).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
    el.innerHTML=`<div style="margin:0 14px 12px;padding:14px 16px;background:var(--blue-bg);border:1px solid rgba(82,137,201,.35);border-radius:var(--r);display:flex;align-items:center;gap:12px">
      <div style="font-size:22px">🌙</div>
      <div style="flex:1"><div style="font-size:13px;color:var(--blue);font-weight:800">Semana leve ativa até ${esc(until)}</div><div style="font-size:11px;color:var(--mid)">Cargas −15% e 1 série a menos. Volte mais forte.</div></div>
      <button onclick="endDeload()" style="background:transparent;border:1px solid var(--bdr2);border-radius:6px;color:var(--dim);font-size:11px;font-weight:700;padding:6px 10px;cursor:pointer">Encerrar</button>
    </div>`;
  } else if(deloadDue()){
    el.innerHTML=`<div style="margin:0 14px 12px;padding:14px 16px;background:var(--s1);border:1px solid rgba(82,137,201,.45);border-radius:var(--r)">
      <div style="font-size:13px;color:var(--blue);font-weight:800;margin-bottom:4px">🌙 Hora da semana leve</div>
      <div style="font-size:12px;color:var(--mid);line-height:1.5;margin-bottom:10px">Você treina há mais de 6 semanas sem descanso programado. Uma semana com menos carga recupera articulações e destrava a progressão.</div>
      <div style="display:flex;gap:8px">
        <button onclick="startDeload()" class="btn btn-gold" style="flex:2;margin:0;padding:10px;font-size:12px">Iniciar semana leve</button>
        <button onclick="snoozeDeload()" class="btn btn-outline" style="flex:1;padding:10px;font-size:12px">Agora não</button>
      </div>
    </div>`;
  } else el.innerHTML='';
}

// 🏆 recorde (PR) + 📊 volume por músculo, ao fechar um exercício
function registerSetStats(name, series, sets){
  const loads = (series||[]).filter(Boolean).map(s=>parseFloat(String(s.load).replace(',','.').replace(/[^0-9.]/g,''))).filter(n=>!isNaN(n)&&n>0);
  const k=exNameNorm(name);
  if(loads.length){
    const max=Math.max(...loads);
    if(!D.prByName) D.prByName={};
    const cur=D.prByName[k];
    // recorde batido hoje guarda o anterior, para poder ser desfeito se a série for desmarcada
    const base=(cur && cur.date===TODAY) ? (cur.prev||null) : (cur||null);
    if(!base || max>base.load){
      const isNew = !cur || max>cur.load;
      D.prByName[k]={load:max, ts:Date.now(), name:name, date:TODAY, prev: base ? {load:base.load, ts:base.ts, name:base.name, date:base.date||null} : null};
      if(base && isNew && typeof toast==='function') toast('🏆 Novo recorde: '+name.replace(/^[A-D]\d\)\s*/,'')+' '+max+' '+(typeof loadUnitLabel==='function'?loadUnitLabel():'lb')+'!');
    } else if(cur && cur.date===TODAY){
      // a carga de hoje foi corrigida para baixo: volta ao recorde anterior
      D.prByName[k]=Object.assign({}, base, {prev:null});
    }
    // tendência de carga por nome (1 entrada/dia) → detecção de platô
    if(!D.loadTrend) D.loadTrend={};
    const arr=(D.loadTrend[k]||[]).filter(e=>e.date!==TODAY);
    arr.push({load:max, ts:Date.now(), date:TODAY});
    D.loadTrend[k]=arr.slice(-12);
  }
  const m = (typeof muscleOf==='function') ? muscleOf(name) : null;
  if(m){
    // volume: uma entrada por (dia, exercício); remarcar substitui em vez de somar
    D.volumeLog=(D.volumeLog||[]).filter(v=>!(v.date===TODAY && v.ex===k));
    D.volumeLog.push({muscle:m, sets:sets||3, ts:Date.now(), date:TODAY, ex:k});
    if(D.volumeLog.length>800) D.volumeLog=D.volumeLog.slice(-800);
  }
}
function unregisterSetStats(name){
  const k=exNameNorm(name);
  if(D.volumeLog) D.volumeLog=D.volumeLog.filter(v=>!(v.date===TODAY && v.ex===k));
  if(D.loadTrend && D.loadTrend[k]){
    D.loadTrend[k]=D.loadTrend[k].filter(e=>e.date!==TODAY);
    if(!D.loadTrend[k].length) delete D.loadTrend[k];
  }
  const pr=(D.prByName||{})[k];
  if(pr && pr.date===TODAY){
    if(pr.prev) D.prByName[k]=Object.assign({}, pr.prev, {prev:null});
    else delete D.prByName[k];
  }
}
function unrecordProgression(name){
  const k=exNameNorm(name);
  if(!D.progLog || !D.progLog[k]) return;
  D.progLog[k]=D.progLog[k].filter(e=>e.date!==TODAY);
  if(!D.progLog[k].length) delete D.progLog[k];
}

// 🎚️ como foi a carga → guia a sugestão da próxima vez
function rateEffort(nameEnc, r){
  const name = decodeURIComponent(nameEnc);
  const k = exNameNorm(name);
  if(!D.effortByName) D.effortByName={};
  D.effortByName[k] = { r:r, ts:Date.now() };
  save();
  toast(r==='easy'?'Anotado: fácil — subo um pouco na próxima':r==='hard'?'Anotado: difícil — alivio na próxima':'Anotado 👍');
}

// 🧍 rotina de postura (anti-corcunda) — casa/academia
function startPostureRoutine(){
  // Curta de verdade: 5 exercícios × 2 séries, pausa mínima ≈ 8 min
  const ex=[
    {name:'Band Pull-Apart (elástico)',sets:2,reps:'20',rest:'20s',load:'',notes:'Braços à frente, abra o elástico apertando as escápulas. Ativa o meio das costas.',muscle:'costas'},
    {name:'Face Pull na Polia',sets:2,reps:'15',rest:'20s',load:'',notes:'Puxe na altura do rosto, cotovelos altos, abra pros lados. O melhor pra postura.',muscle:'ombro'},
    {name:'Deslizamento na Parede (Wall Slide)',sets:2,reps:'12',rest:'20s',load:'',notes:'Costas e braços na parede, deslize pra cima sem descolar. Mobilidade de ombro.',muscle:'ombro'},
    {name:'Superman no chão',sets:2,reps:'12',rest:'20s',load:'',notes:'De barriga pra baixo, levante braços e pernas 1s. Fortalece a cadeia posterior.',muscle:'costas'},
    {name:'Alongamento de Peito na Porta',sets:2,reps:'30s',rest:'0s',load:'',notes:'Antebraço na batente, gire o corpo. Abre o peito encurtado pela postura.',muscle:'peito'},
  ];
  D.quickWorkout={ id:Date.now(), name:'🧍 Postura (rápida)', focus:'Anti-corcunda · costas e ombro · ~8 min', exercises:ex, ts:Date.now(), quick:true, posture:true };
  save();
  renderQuickWorkout(); goPage('workout');
  setTimeout(()=>{ const c=document.getElementById('quick-workout-section'); if(c) c.scrollIntoView({behavior:'smooth',block:'start'}); },80);
  toast('Rotina de postura pronta 🧍');
}

// 📊 volume por músculo nos últimos 7 dias
const _VOL_ORDER=['costas','ombro','biceps','triceps','peito','quadriceps','posterior','gluteo','panturrilha','abdomen'];
const _VOL_LABEL={costas:'Costas',ombro:'Ombro',biceps:'Bíceps',triceps:'Tríceps',peito:'Peito',quadriceps:'Quadríceps',posterior:'Posterior',gluteo:'Glúteo',panturrilha:'Panturrilha',abdomen:'Abdômen'};
const _VOL_FOCO=['costas','ombro','biceps','triceps']; // grupos-foco dele
function renderVolumeWeek(){
  const el=document.getElementById('volume-week-body'); if(!el) return;
  const since=Date.now()-7*86400000;
  const by={};
  (D.volumeLog||[]).filter(v=>v.ts>=since).forEach(v=>{ by[v.muscle]=(by[v.muscle]||0)+(v.sets||0); });
  const entries=_VOL_ORDER.filter(m=>by[m]).map(m=>({m,sets:by[m]}));
  if(!entries.length){ el.innerHTML='<div style="font-size:12px;color:var(--dim);text-align:center;padding:8px 0">Sem séries registradas nos últimos 7 dias. Marque as séries dos treinos pra ver aqui.</div>'; return; }
  const max=Math.max(12,...entries.map(e=>e.sets));
  el.innerHTML = entries.map(e=>{
    const foco=_VOL_FOCO.includes(e.m);
    const low=foco && e.sets<10;
    const col = low?'var(--red)':(e.sets>=10?'var(--green)':'var(--gold)');
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:7px">
      <div style="width:80px;font-size:12px;color:${esc(foco?'var(--gold)':'var(--mid)')};font-weight:${esc(foco?'700':'500')}">${esc(_VOL_LABEL[e.m])}</div>
      <div style="flex:1;height:10px;background:var(--s2);border-radius:5px;overflow:hidden"><div style="height:100%;width:${Math.round(e.sets/max*100)}%;background:${esc(col)}"></div></div>
      <div style="width:56px;text-align:right;font-size:12px;color:var(--text);font-weight:700">${esc(e.sets)} séries</div>
    </div>`;
  }).join('') + `<div style="font-size:10px;color:var(--dim);margin-top:6px;line-height:1.5">Alvo p/ crescer: ~10–16 séries por grupo/semana. Em <span style="color:var(--gold)">dourado</span> seus grupos-foco (costas, ombro, braço). <span style="color:var(--red)">Vermelho</span> = está baixo.</div>`;
}
function toggleVolumeWeek(){
  const b=document.getElementById('volume-week-body'); const c=document.getElementById('volume-week-chev');
  if(!b) return; const open=b.style.display==='none';
  b.style.display=open?'':'none'; if(c) c.textContent=open?'▾':'▸';
  if(open) renderVolumeWeek();
}

// 🔋 Recuperação / músculos frescos (Fitbod-style)
const RECOV_MUSCLES=[{k:'peito',l:'Peito'},{k:'costas',l:'Costas'},{k:'ombro',l:'Ombro'},{k:'biceps',l:'Bíceps'},{k:'triceps',l:'Tríceps'},{k:'quadriceps',l:'Quadríceps'},{k:'posterior',l:'Posterior'},{k:'gluteo',l:'Glúteo'},{k:'abdomen',l:'Abdômen'}];
function renderRecovery(){
  const el=document.getElementById('recovery-card'); if(!el) return;
  const lastTs={};
  (D.volumeLog||[]).forEach(v=>{ if(!lastTs[v.muscle] || v.ts>lastTs[v.muscle]) lastTs[v.muscle]=v.ts; });
  const now=Date.now();
  const rows=RECOV_MUSCLES.map(m=>{
    const t=lastTs[m.k]; const hrs=t?(now-t)/3600000:999;
    let col; if(hrs>=48) col='var(--green)'; else if(hrs>=24) col='var(--gold)'; else col='#B5786A';
    return {...m,col,fresh:hrs>=48};
  });
  const fresh=rows.filter(r=>r.fresh).length;
  const pills=rows.map(r=>`<div style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;background:var(--s2);border:1px solid var(--bdr);border-radius:16px;margin:0 6px 6px 0">
    <span style="width:8px;height:8px;border-radius:50%;background:${esc(r.col)};display:inline-block"></span>
    <span style="font-size:12px;color:var(--text)">${esc(r.l)}</span></div>`).join('');
  el.innerHTML=`<div style="margin:0 14px 12px;background:var(--s1);border:1px solid var(--bdr);border-radius:16px;padding:16px">
    <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:10px">
      <div style="font-family:'Bebas Neue',sans-serif;font-size:34px;color:var(--green);line-height:1;font-style:italic">${esc(fresh)}</div>
      <div><div style="font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);font-weight:800">Músculos frescos</div><div style="font-size:11px;color:var(--dim)">prontos pra treinar hoje</div></div>
    </div>
    <div style="display:flex;flex-wrap:wrap">${pills}</div>
    <div style="font-size:10px;color:var(--dim);margin-top:4px">Verde = fresco (48h+) · dourado = recuperando · terracota = treinado recente</div>
  </div>`;
}

// ☀️ Check-in de prontidão — ajusta a intensidade sugerida do dia
function readinessToday(){ return (D.readiness||{})[TODAY]||null; }
function renderReadiness(){
  const el=document.getElementById('readiness-card'); if(!el) return;
  const r=readinessToday();
  if(!r){
    const btn='flex:1;padding:12px 6px;background:var(--s2);border:1px solid var(--bdr);border-radius:10px;color:var(--text);font-size:12px;font-weight:700;cursor:pointer;line-height:1.5';
    el.innerHTML=`<div style="margin:0 14px 12px;padding:14px;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r)">
      <div style="font-size:12px;color:var(--mid);margin-bottom:10px">☀️ Como você está hoje? Ajusto a carga/intensidade do dia.</div>
      <div style="display:flex;gap:8px">
        <button onclick="setReadiness('low')" style="${esc(btn)}">😴<br>Fraco</button>
        <button onclick="setReadiness('ok')" style="${esc(btn)}">😐<br>Ok</button>
        <button onclick="setReadiness('high')" style="${esc(btn)}">💪<br>Forte</button>
      </div>
    </div>`;
  } else {
    const lbl={low:'😴 Fraco — hoje mais leve',ok:'😐 Ok',high:'💪 Forte'}[r]||r;
    el.innerHTML=`<div style="margin:0 14px 12px;padding:10px 14px;background:var(--s1);border:1px solid var(--bdr);border-radius:var(--r);display:flex;align-items:center;justify-content:space-between">
      <div style="font-size:12px;color:var(--mid)">Prontidão hoje: <strong style="color:var(--text)">${esc(lbl)}</strong></div>
      <button onclick="clearReadiness()" style="background:transparent;border:none;color:var(--gold);font-size:11px;font-weight:700;cursor:pointer">✎ mudar</button>
    </div>`;
  }
}
function setReadiness(level){
  if(!D.readiness) D.readiness={};
  D.readiness[TODAY]=level; save();
  renderReadiness();
  if(typeof renderQuickWorkout==='function') renderQuickWorkout();
  if(typeof renderCustomPlan==='function' && D.customPlan && D.customPlan.active) renderCustomPlan();
  toast(level==='low'?'Anotado. Hoje a gente vai com calma. 🧘':level==='high'?'Boa! Bora com tudo. 🔥':'Anotado 👍');
}
function clearReadiness(){ if(D.readiness) delete D.readiness[TODAY]; save(); renderReadiness(); }
