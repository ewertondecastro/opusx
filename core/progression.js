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
// ── Unidade de carga: lb (padrão) ou kg. Os números guardados estão sempre na unidade atual. ──
function loadUnit(){ return (typeof D!=='undefined' && D && D.loadUnit==='kg') ? 'kg' : 'lb'; }
function loadUnitLabel(){ return loadUnit(); }
function progRound(x, unit){ const q=(unit||loadUnit())==='kg' ? 0.5 : 2.5; return Math.round(x/q)*q; }
function progStep(load, unit){ return (unit||loadUnit())==='kg' ? (load<20 ? 1 : 2.5) : (load<50 ? 2.5 : 5); }
function isDeloadActive(){ return !!(D.deloadUntil && Date.now()<D.deloadUntil); }
function _rxDays(a,b){
  if(typeof diffDaysISO==='function') return diffDaysISO(a,b);
  return Math.round((new Date(b+'T00:00:00').getTime()-new Date(a+'T00:00:00').getTime())/86400000);
}
// Converte os registros de carga ao trocar de unidade (lb ↔ kg). Devolve quantos números mudaram.
const LOAD_LB_PER_KG = 2.20462;
function convertLoadNumber(n, toUnit){
  const v = toUnit==='kg' ? n/LOAD_LB_PER_KG : n*LOAD_LB_PER_KG;
  return progRound(v, toUnit);
}
function _convLoadStr(s, toUnit){
  const n=_pnum(s); if(n==null || n<=0) return s;
  return String(convertLoadNumber(n, toUnit));
}
function convertLoads(st, toUnit){
  let n=0;
  const num=o=>{ if(o && typeof o.load==='number' && o.load>0){ o.load=convertLoadNumber(o.load,toUnit); n++; } };
  const ser=arr=>(arr||[]).forEach(s=>{ if(s && s.load!=null && s.load!==''){ const v=_convLoadStr(s.load,toUnit); if(v!==s.load){ s.load=v; n++; } } });
  Object.values(st.progLog||{}).forEach(a=>(a||[]).forEach(num));
  Object.values(st.prByName||{}).forEach(pr=>{ num(pr); if(pr && pr.prev) num(pr.prev); });
  Object.values(st.loadTrend||{}).forEach(a=>(a||[]).forEach(num));
  Object.values(st.loadHistory||{}).forEach(a=>(a||[]).forEach(h=>ser(h && h.series)));
  Object.values(st.loadByName||{}).forEach(v=>ser(Array.isArray(v)?v:(v && v.series)));
  ser(Object.values(st.seriesData||{}));
  st.loadUnit = toUnit==='kg' ? 'kg' : 'lb';
  return n;
}

// extra: { partial:true, reason:'pain'|'time'|'tired' } quando a sessão foi encerrada antes do fim
function recordProgression(name, series, repsStr, sets, fixedRange, extra){
  const k=exNameNorm(name); if(!k) return;
  const done=(series||[]).filter(Boolean);
  const reps=done.map(s=>_pnum(s.reps)).filter(n=>n!=null&&n>0);
  if(!reps.length) return;
  const loads=done.map(s=>_pnum(s.load)).filter(n=>n!=null&&n>0);
  const rg=fixedRange ? progRange(repsStr) : repRangeFor({name, reps:repsStr});
  D.progLog=D.progLog||{};
  const arr=D.progLog[k]=D.progLog[k]||[];
  const entry={date:TODAY, ts:Date.now(), load:loads.length?Math.max(...loads):null, reps, lo:rg?rg.lo:null, hi:rg?rg.hi:null, sets:sets||reps.length, deload:isDeloadActive()};
  if(extra && extra.partial){ entry.partial=true; if(extra.reason) entry.reason=extra.reason; }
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
  const a=arr.filter(e=>!e.deload && !e.partial);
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

// ── Sinais do dia que travam aumento: prontidão, sono, dor ou doença ──
const VOLUME_CAP_SETS = 20;          // teto semanal de séries por grupo muscular
const VOLUME_BAND = [10, 20];        // faixa útil de séries por grupo na semana
const RETURN_GAP = [14, 28, 56];     // dias sem o exercício: -10%, -20%, -30%
function lowSleepStreak(n){
  const log=D.sleepLog||{}, goal=(typeof sleepGoalH==='function')?sleepGoalH():7;
  let d=TODAY;
  if(!(log[d] && log[d].h>0)) d=addDaysISO(d,-1);
  for(let i=0;i<(n||2);i++){ const e=log[d]; if(!(e && e.h>0 && e.h<goal)) return false; d=addDaysISO(d,-1); }
  return true;
}
function dayStateOf(iso){ return (D.dayState||{})[iso||TODAY]||null; }
// dor ou doença marcada hoje ou nos 3 dias anteriores
function healthFlagRecent(){
  for(let i=0;i<=3;i++){ const e=dayStateOf(addDaysISO(TODAY,-i)); if(e && (e.state==='sick'||e.state==='pain')) return e.state; }
  return null;
}
function recoveryToday(){
  const rd=(typeof readinessToday==='function')?readinessToday():null;
  if(rd==='low') return {low:true, why:'Você marcou FRACO hoje'};
  const ds=dayStateOf(TODAY);
  if(ds && ds.state==='sleep') return {low:true, why:'Você marcou sono ruim hoje'};
  if(lowSleepStreak(2)) return {low:true, why:'Sono abaixo de '+String((typeof sleepGoalH==='function')?sleepGoalH():7).replace('.',',')+' h nas 2 últimas noites'};
  return {low:false, why:''};
}
// séries já feitas nesta semana (segunda a domingo) para o grupo, sem contar hoje
function weeklySetsFor(muscle){
  if(!muscle) return null;
  const from=weekStartISO(TODAY);
  let n=0;
  (D.volumeLog||[]).forEach(v=>{
    if(v.muscle!==muscle) return;
    const d=v.date||isoDate(new Date(v.ts));
    if(d>=from && d<TODAY) n+=(v.sets||0);
  });
  return n;
}
function rxContext(name){
  const rec=recoveryToday();
  const m=(typeof muscleOf==='function')?muscleOf(name):null;
  return { deload:isDeloadActive(), lowRecovery:rec.low, recoveryWhy:rec.why, health:healthFlagRecent(),
    weeklySets:weeklySetsFor(m), volumeCap:VOLUME_CAP_SETS, muscleLabel:m?((typeof _VOL_LABEL!=='undefined' && _VOL_LABEL[m])||m).toLowerCase():'' };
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
  const rec=recoveryToday();
  let sets=opts.fixedSets||Math.max(1,parseInt(ex.sets)||3);
  if(rec.low) sets=Math.max(1,sets-1);
  if(!hist.length) return {action:'calibrate', load:null, repsTarget:rg.hi, sets, range:rg, unit:'s', why:`Primeira vez: segure ${rg.hi}s com boa postura. O app aumenta o tempo a partir daqui.`};
  const last=hist[hist.length-1], minR=Math.min(...last.reps);
  const gap=_rxDays(last.date, TODAY);
  if(gap>RETURN_GAP[0]) return {action:'return', load:null, repsTarget:rg.lo, sets, range:rg, unit:'s', gap, why:`${gap} dias sem este exercício. Recomeça em ${rg.lo}s, sem pressa.`};
  if(minR>=rg.hi && !rec.low && !last.partial) return {action:'reps', load:null, repsTarget:minR+5, sets, range:rg, unit:'s', why:`Você segurou ${last.reps.join('/')}s. Hoje: ${minR+5}s em cada série.`};
  return {action:'hold', load:null, repsTarget:Math.max(rg.hi,minR), sets, range:rg, unit:'s', why:`Última: ${last.reps.join('/')}s. Meta: ${Math.max(rg.hi,minR)}s em todas.${rec.low?' '+rec.why+': 1 série a menos.':''}`};
}

// Decisão pura da prescrição. Não lê D: tudo chega em `inp`, para poder ser testada no Node.
// inp: { rg:{lo,hi}, baseSets, fixedSets, hist (sem hoje, em ordem), today, unit, lastLoad, effort:{r,rir,pain,ts}, ctx }
// ctx: { deload, lowRecovery, recoveryWhy, health:'sick'|'pain'|null, weeklySets, volumeCap, muscleLabel }
function rxDecide(inp){
  const rg=inp.rg, unit=inp.unit||'lb', U=' '+unit, ctx=inp.ctx||{};
  const hist=inp.hist||[], baseSets=inp.baseSets||3, fixed=!!inp.fixedSets;
  const R=`${rg.lo}–${rg.hi}`;
  const round=x=>progRound(x,unit), step=l=>progStep(l,unit);

  if(!hist.length){
    const L=inp.lastLoad||0;
    return {action:'calibrate', load:L||null, repsTarget:rg.lo, sets:baseSets, range:rg,
      why: L ? `Começando o acompanhamento com ${L}${U}. Faça ${R} reps; o app ajusta a partir daqui.`
             : `Primeira vez: escolha uma carga que você faça ${R} reps sobrando 2. O app ajusta a partir daqui.`};
  }
  const latest=hist[hist.length-1];
  const complete=hist.filter(e=>!e.partial);
  const last=complete.length?complete[complete.length-1]:latest;   // sessão parcial não serve de base para subir
  const reps=last.reps, minR=Math.min(...reps);
  const lastSets=last.sets||reps.length;
  const eff=inp.effort;
  const nearLast = !!(eff && Math.abs((eff.ts||0)-(latest.ts||0)) < 36*3600000);
  const painLast = nearLast && !!eff.pain;
  const hardLast = nearLast && (eff.r==='hard' || (eff.rir!=null && eff.rir<1));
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
    const nl = Math.max(step(last.load), round(e1rm/(1+tr/30)));
    r={action: nl>last.load?'load':'reduce', load:nl, from:last.load, repsTarget:tr, sets:baseSets, range:rg,
       why:`Você fez ${repsTxt} com ${last.load}${U}, fora da faixa ${R}. Pela sua força estimada, comece com ${nl}${U} × ${tr}. O app progride a partir daqui.`};
  } else if(last.load==null){                              // peso corporal / sem carga
    if(allTop){
      if(fixed) r={action:'load', load:null, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Você fez ${repsTxt} com o peso do corpo, topo da faixa. Segure um halter ou anilha leve e recomece em ${rg.lo} reps.`};
      else if(lastSets<5) r={action:'volume', load:null, repsTarget:rg.lo, sets:lastSets+1, range:rg, why:`Você fez ${repsTxt} (topo da faixa). Adiciona 1 série: ${lastSets+1}×${rg.lo}.`};
      else r={action:'swap', load:null, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Já está em ${lastSets} séries no topo da faixa. Troque por uma variação mais difícil (toque em ALT).`};
    } else {
      const t=Math.min(rg.hi, minR+1);
      r={action:'reps', load:null, repsTarget:t, sets:Math.max(baseSets,lastSets), range:rg, why:`Última: ${repsTxt}. Meta de hoje: ${t} reps em todas as séries.`};
    }
  } else if(allTop && !hardLast){
    const nl=round(last.load+step(last.load));
    r={action:'load', load:nl, from:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Você fez ${repsTxt} com ${last.load}${U}, topo da faixa. Sobe para ${nl}${U} e recomeça em ${rg.lo} reps.`};
  } else if(allTop && hardLast){
    r={action:'hold', load:last.load, repsTarget:rg.hi, sets:baseSets, range:rg, why:`Você fez ${repsTxt} com ${last.load}${U}, mas foi no limite (sem reps sobrando). Repete até sobrar pelo menos 1 rep; aí a carga sobe.`};
  } else if(inRange){
    const t=Math.min(rg.hi, minR+1);
    r={action:'reps', load:last.load, repsTarget:t, sets:baseSets, range:rg, why:`Mesma carga (${last.load}${U}). Última: ${repsTxt}. Meta: ${t} reps em todas; ao chegar em ${rg.hi} em todas, a carga sobe.`};
  } else if(hardLast){
    const nl=round(last.load*0.9);
    r={action:'reduce', load:nl, from:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Última ficou abaixo de ${rg.lo} reps (${repsTxt}) e foi no limite. Alivia para ${nl}${U} e firma a técnica.`};
  } else {
    r={action:'hold', load:last.load, repsTarget:rg.lo, sets:baseSets, range:rg, why:`Última ficou abaixo de ${rg.lo} reps (${repsTxt}). Mantém ${last.load}${U} e busca ${rg.lo} em todas.`};
  }

  // trava: troca qualquer aumento de carga ou de séries por "manter"
  const lockRaise=(why)=>{
    if(r.action!=='load' && r.action!=='volume') return false;
    const keep=r.from!=null?r.from:last.load;
    r={...r, action:'hold', load:keep, sets:Math.min(r.sets,lastSets||baseSets), repsTarget:Math.max(rg.lo,Math.min(rg.hi,minR)), locked:true, why};
    return true;
  };
  const keepTxt=last.load!=null?last.load+U:'o mesmo volume';

  // estagnação: 3+ sessões sem progresso → trocar exercício
  const stall=progStallSessions(hist);
  if(stall>=3 && r.action!=='load' && r.action!=='volume'){
    r={...r, action:'swap', stall, why:`Travado há ${stall} sessões sem subir carga nem reps. Troque por uma variação (toque em ALT) ou faça a semana leve.`};
  }
  // sessão parcial na última vez: sem cobrança e sem subir carga
  if(latest.partial) lockRaise(`A última sessão foi encerrada antes do fim. Sem problema: repete ${keepTxt} hoje e a progressão segue daqui.`);
  // dor neste exercício na última vez: alivia e nunca sobe
  if(painLast){
    const nl=last.load!=null?round(last.load*0.9):null;
    r={action:'reduce', load:nl, from:last.load, repsTarget:rg.lo, sets:Math.min(baseSets,lastSets||baseSets), range:rg, pain:true,
       why:`Você marcou dor neste exercício. ${nl!=null?'Alivia para '+nl+U:'Reduz a amplitude'} e só continua se não doer. Se a dor voltar, pare e troque (toque em ALT).`};
  }
  // retorno depois de pausa, doença ou dor: mantém ou reduz, nunca sobe
  const gap=(inp.today && latest.date) ? _rxDays(latest.date, inp.today) : 0;
  let back=null;
  if(gap>RETURN_GAP[2]) back={f:0.7, less:true, txt:`${gap} dias sem este exercício`};
  else if(gap>RETURN_GAP[1]) back={f:0.8, less:true, txt:`${gap} dias sem este exercício`};
  else if(gap>RETURN_GAP[0]) back={f:0.9, less:false, txt:`${gap} dias sem este exercício`};
  else if(ctx.health==='sick') back={f:0.9, less:false, txt:'Voltando de doença'};
  else if(ctx.health==='pain' && !painLast) back={f:0.9, less:false, txt:'Voltando de dor'};
  if(back){
    const nl=last.load!=null?Math.max(step(last.load), round(last.load*back.f)):null;
    const sets=back.less ? Math.max(Math.min(baseSets,2), baseSets-1) : baseSets;
    const pct=Math.round((1-back.f)*100);
    r={action:'return', load:nl, from:last.load, repsTarget:rg.lo, sets, range:rg, gap, locked:true,
       why:`${back.txt}. ${nl!=null?`Recomeça em ${nl}${U} (${pct}% abaixo de ${last.load}${U})`:`Recomeça em ${rg.lo} reps`}, ${sets} séries de ${rg.lo}. A carga volta a subir quando fechar a faixa de novo.`};
  }
  // recuperação baixa (prontidão fraca ou sono abaixo da meta): 1 série a menos e sem aumento
  if(ctx.lowRecovery){
    const w=ctx.recoveryWhy||'Recuperação baixa hoje';
    lockRaise(`${w}: sem aumento. Mantém ${keepTxt}.`);
    const s=Math.max(1, r.sets-1);
    if(s<r.sets) r={...r, sets:s, locked:true, why:r.why+(r.why.indexOf(w)<0?` ${w}:`:'')+' 1 série a menos hoje.'};
  }
  // teto semanal de volume por grupo
  if(ctx.weeklySets!=null){
    const cap=ctx.volumeCap||VOLUME_CAP_SETS, left=cap-ctx.weeklySets;
    if(left<r.sets){
      if(r.action==='volume') lockRaise(`Teto semanal de ${cap} séries${ctx.muscleLabel?' de '+ctx.muscleLabel:''} quase atingido: sem série extra.`);
      const s=Math.max(Math.min(r.sets,2), Math.min(r.sets,left));
      if(s<r.sets) r={...r, sets:s, capHit:true, why:r.why+` Teto semanal de ${cap} séries${ctx.muscleLabel?' de '+ctx.muscleLabel:''}: hoje ${s}.`};
      else r={...r, capHit:true};
    }
  }
  // semana leve
  if(ctx.deload && r.action!=='return'){
    const dl=r.load!=null?round(r.load*0.85):null;
    const ds=fixed ? baseSets : Math.max(Math.min(baseSets,2),baseSets-1);
    r={...r, action:'deload', load:dl, sets:Math.min(ds,r.sets), repsTarget:rg.lo, why:`Semana leve: ${dl!=null?dl+U+', ':''}${Math.min(ds,r.sets)} séries de ${rg.lo}, sem ir à falha. Recuperação também é progresso.`};
  }
  r.range=rg;
  return r;
}

// Prescrição de hoje para um exercício (lê o estado e chama rxDecide)
function prescribe(name, ex, opts){
  if(!ex) return null;
  opts=opts||{};
  if(typeof isTimedEx==='function' && isTimedEx(ex)) return prescribeTimed(name, ex, opts);
  const rg = opts.fixedRange ? progRange(ex.reps) : repRangeFor(ex);
  if(!rg) return null;
  ensureProgBackfill();
  const k=exNameNorm(name);
  const hist=((D.progLog||{})[k]||[]).filter(e=>e.date!==TODAY);   // estável durante o dia
  const baseSets=opts.fixedSets || Math.max(1, Math.min(8, parseInt(ex.sets)||3));
  let lastLoad=0;
  if(!hist.length){
    const ls=(typeof lastLoadByName==='function')?lastLoadByName(name):null;
    lastLoad=ls?Math.max(0,...ls.filter(Boolean).map(s=>_pnum(s.load)||0)):0;
  }
  return rxDecide({ rg, baseSets, fixedSets:opts.fixedSets, hist, today:TODAY, unit:loadUnit(), lastLoad,
    effort:(D.effortByName||{})[k]||null, ctx:rxContext(name) });
}
// quantas séries o exercício tem hoje (as reais do treino, ajustadas pela prescrição)
function exSetCount(ex, rx){
  if(rx && rx.sets) return Math.max(1, Math.min(8, rx.sets));
  return Math.max(1, Math.min(8, parseInt(ex && ex.sets)||3));
}

const RX_STYLE = {
  load:     {icon:'⬆️', color:'var(--green)', label:'SUBIR CARGA'},
  reps:     {icon:'➕', color:'var(--gold)',  label:'MAIS REPS'},
  volume:   {icon:'📈', color:'var(--green)', label:'MAIS 1 SÉRIE'},
  hold:     {icon:'⏸️', color:'var(--mid)',   label:'MANTER'},
  reduce:   {icon:'⬇️', color:'var(--red)',   label:'ALIVIAR'},
  swap:     {icon:'🔁', color:'var(--red)',   label:'TROCAR EXERCÍCIO'},
  deload:   {icon:'🌙', color:'var(--blue)',  label:'SEMANA LEVE'},
  return:   {icon:'↩️', color:'var(--blue)',  label:'RETORNO'},
  calibrate:{icon:'🎯', color:'var(--gold)',  label:'CALIBRAR'},
};
function rxTargetText(rx){ return `${rx.sets}×${rx.repsTarget}${rx.unit||''}${rx.load!=null?' · '+rx.load+' '+loadUnit():''}`; }
function rxShort(rx){
  const st=RX_STYLE[rx.action]||RX_STYLE.hold;
  return `${st.icon} Meta de hoje: ${rxTargetText(rx)}`;
}
// RIR em 1 toque: quantas reps sobraram na última série. "Dor" trava aumento e alivia a próxima.
const RIR_OPTS=[{v:'3',l:'3+',s:'sobrou muito'},{v:'2',l:'2',s:'na medida'},{v:'1',l:'1',s:'puxado'},{v:'0',l:'0',s:'no limite'},{v:'pain',l:'Dor',s:'senti dor'}];
function rirButtonsHTML(name){
  const enc=encodeURIComponent(name);
  const cur=(D.effortByName||{})[exNameNorm(name)];
  const fresh=cur && (Date.now()-(cur.ts||0))<12*3600000;
  const curV=fresh ? (cur.pain?'pain':(cur.rir!=null?String(Math.min(3,cur.rir)):'')) : '';
  return `<div class="rir-wrap">
    <div class="rir-q">Quantas reps sobraram na última série?</div>
    <div class="rir-row" role="group" aria-label="Reps em reserva">${RIR_OPTS.map(o=>{
      const on=curV===o.v;
      return `<button type="button" class="rir-btn${on?' on':''}${o.v==='pain'?' pain':''}" aria-pressed="${on?'true':'false'}" onclick="rateRir(${jsArg(enc)},${jsArg(o.v)},this)"><strong>${esc(o.l)}</strong><span>${esc(o.s)}</span></button>`;
    }).join('')}</div>
  </div>`;
}
function rxBoxHTML(rx, ex, exKey, altCall){
  const st=RX_STYLE[rx.action]||RX_STYLE.hold;
  const altName=(ex._substituted?ex._origName:ex.name).replace(/^[A-D]\d\)\s*/,'').trim();
  const swapCall = altCall || `openAlternatives(${jsArg(altName)},'cu',${jsArg(exKey)})`;
  const rg=rx.range;
  const schemeLbl = (!rx.unit && rg) ? `faixa ${rg.lo}–${rg.hi}${activeRepScheme()!=='plan'?' · '+REP_SCHEMES[activeRepScheme()].label.toLowerCase():''}` : '';
  return `<div class="rx-box">
    <div class="rx-head">
      <span class="rx-tag" style="color:${esc(st.color)}">${esc(st.icon)} ${esc(st.label)}</span>
      <span class="rx-meta"><small>META SUGERIDA</small>${esc(rx.sets)}×${esc(rx.repsTarget)}${esc(rx.unit||'')}${rx.load!=null?`<em> · ${esc(rx.load)} ${esc(loadUnit())}</em>`:''}</span>
    </div>
    ${schemeLbl?`<div class="rx-scheme">${esc(schemeLbl)}</div>`:''}
    <div class="rx-why">${esc(rx.why)}</div>
    <div class="rx-how">Abaixo você anota <strong>o que fez de verdade</strong>. Fez a meta? Só toque em ✓. Fez diferente? Digite as reps e a carga reais antes do ✓.</div>
    ${(rx.action==='swap'||rx.pain)?`<button type="button" onclick="${swapCall}" class="rx-swap">🔁 Ver alternativas</button>`:''}
    ${rirButtonsHTML(ex.name)}
  </div>`;
}

// resumo da sessão: quantos sobem, mantêm, trocam
function rxSessionSummary(exercises, opts){
  const c={load:0,reps:0,volume:0,hold:0,reduce:0,swap:0,deload:0,calibrate:0,return:0};
  (exercises||[]).forEach(e=>{ const rx=prescribe(e.name,e,opts); if(rx) c[rx.action]=(c[rx.action]||0)+1; });
  const parts=[];
  if(c.load) parts.push(`<span style="color:var(--green)">⬆️ carga em ${esc(c.load)}</span>`);
  if(c.volume) parts.push(`<span style="color:var(--green)">📈 +1 série em ${esc(c.volume)}</span>`);
  if(c.reps) parts.push(`<span style="color:var(--gold)">➕ reps em ${esc(c.reps)}</span>`);
  if(c.hold+c.reduce) parts.push(`<span style="color:var(--mid)">⏸️ manter ${esc(c.hold+c.reduce)}</span>`);
  if(c.swap) parts.push(`<span style="color:var(--red)">🔁 trocar ${esc(c.swap)}</span>`);
  if(c.deload) parts.push(`<span style="color:var(--blue)">🌙 semana leve</span>`);
  if(c.return) parts.push(`<span style="color:var(--blue)">↩️ retorno em ${esc(c.return)}</span>`);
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
  return 'HISTÓRICO RECENTE DESTE EXERCÍCIO: '+arr.map(e=>`${new Date(e.ts).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})} ${e.load!=null?e.load+' '+loadUnit():'corporal'} × ${e.reps.join('/')}${e.partial?' (sessão parcial)':''}`).join('; ')+'.';
}
function progSummaryText(){
  const log=D.progLog||{}; const keys=Object.keys(log);
  if(!keys.length) return '';
  const rows=keys.map(k=>{ const a=log[k]; const l=a[a.length-1]; return {k,l,stall:progStallSessions(a),n:a.length}; })
    .sort((a,b)=>b.l.ts-a.l.ts).slice(0,10);
  const txt=rows.map(r=>`${r.k}: ${r.l.load!=null?r.l.load+' '+loadUnit():'corporal'} × ${r.l.reps.join('/')}${r.l.lo?` (faixa ${r.l.lo}-${r.l.hi})`:''}${r.stall>=3?' [TRAVADO '+r.stall+' sessões]':''}`).join('; ');
  return 'PROGRESSÃO DOS LIFTS (última sessão de cada; o app usa dupla progressão: topo da faixa em todas as séries → sobe carga; travado 3 sessões → trocar exercício): '+txt+(isDeloadActive()?' | SEMANA LEVE ATIVA.':'');
}

// semana leve: sugerida após ~6 semanas e 12+ dias de treino
function progTrainingDaysSince(since){
  const days=new Set();
  Object.values(D.progLog||{}).forEach(arr=>arr.forEach(e=>{ if(e.ts>=since) days.add(e.date); }));
  return days.size;
}
// Sinais de fadiga dos últimos 7 dias. Dois ou mais sugerem a semana leve antes do calendário.
function deloadSignals(){
  const out=[];
  let lowRd=0, lowSl=0, slN=0, pain=0;
  const goal=(typeof sleepGoalH==='function')?sleepGoalH():7;
  for(let i=0;i<7;i++){
    const d=addDaysISO(TODAY,-i);
    if((D.readiness||{})[d]==='low') lowRd++;
    const s=(D.sleepLog||{})[d]; if(s && s.h>0){ slN++; if(s.h<goal) lowSl++; }
    const ds=dayStateOf(d); if(ds && (ds.state==='pain'||ds.state==='sick')) pain++;
  }
  Object.values(D.effortByName||{}).forEach(e=>{ if(e && e.pain && (Date.now()-(e.ts||0))<7*86400000) pain++; });
  if(lowRd>=2) out.push(lowRd+' dias marcados como fraco');
  if(slN>=3 && lowSl>=3) out.push(lowSl+' noites abaixo da meta de sono');
  if(pain>=2) out.push('dor ou doença em '+pain+' registros');
  const stalled=Object.values(D.progLog||{}).filter(a=>{ const l=a[a.length-1]; return l && (Date.now()-l.ts)<21*86400000 && progStallSessions(a)>=3; }).length;
  if(stalled>=3) out.push(stalled+' exercícios travados');
  return out;
}
function deloadDue(){
  if(isDeloadActive()) return false;
  if(D.deloadSnoozeUntil && Date.now()<D.deloadSnoozeUntil) return false;
  if(D.lastDeloadAt && (Date.now()-D.lastDeloadAt)<14*86400000) return false;
  if(deloadSignals().length>=2) return true;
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
      <div style="font-size:12px;color:var(--mid);line-height:1.5;margin-bottom:10px">${(()=>{ const sg=deloadSignals(); return sg.length>=2 ? 'Sinais de fadiga nos últimos 7 dias: '+esc(sg.join(', '))+'. Uma semana com menos carga recupera o corpo e destrava a progressão.' : 'Você treina há mais de 6 semanas sem descanso programado. Uma semana com menos carga recupera articulações e destrava a progressão.'; })()}</div>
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

// 🎚️ RIR em 1 toque (reps em reserva) → guia a próxima prescrição. Dor nunca deixa a carga subir.
function rateRir(nameEnc, v, btn){
  const name = decodeURIComponent(nameEnc);
  const k = exNameNorm(name);
  if(!D.effortByName) D.effortByName={};
  const pain = v==='pain';
  const rir = pain ? null : Math.max(0, Math.min(3, parseInt(v)||0));
  D.effortByName[k] = { r: pain?'hard':(rir>=3?'easy':rir>=1?'ok':'hard'), rir, pain, ts:Date.now() };
  save();
  if(btn && btn.parentNode){
    btn.parentNode.querySelectorAll('.rir-btn').forEach(b=>{ b.classList.toggle('on', b===btn); b.setAttribute('aria-pressed', b===btn?'true':'false'); });
  }
  toast(pain ? 'Anotado. A próxima vem mais leve. Se a dor for aguda, pare e troque o exercício.' : rir<1 ? 'Anotado: no limite. A carga não sobe na próxima.' : 'Anotado ✓');
}
// compatibilidade com botões antigos (fácil / na medida / difícil)
function rateEffort(nameEnc, r){ rateRir(nameEnc, r==='easy'?'3':r==='hard'?'0':'2'); }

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
// séries por grupo nesta semana (segunda a domingo), incluindo hoje
function weekVolumeByMuscle(){
  const from=weekStartISO(TODAY), by={};
  (D.volumeLog||[]).forEach(v=>{ const d=v.date||isoDate(new Date(v.ts)); if(d>=from) by[v.muscle]=(by[v.muscle]||0)+(v.sets||0); });
  return by;
}
function renderVolumeWeek(){
  const el=document.getElementById('volume-week-body'); if(!el) return;
  const by=weekVolumeByMuscle();
  const entries=_VOL_ORDER.filter(m=>by[m]).map(m=>({m,sets:by[m]}));
  if(!entries.length){ el.innerHTML='<div style="font-size:12px;color:var(--dim);text-align:center;padding:8px 0">Sem séries registradas nesta semana. Marque as séries dos treinos para ver aqui.</div>'; return; }
  const lo=VOLUME_BAND[0], cap=VOLUME_CAP_SETS, max=Math.max(cap+4,...entries.map(e=>e.sets));
  el.innerHTML = entries.map(e=>{
    const over=e.sets>cap, inBand=e.sets>=lo && !over;
    const col = over?'var(--red)':(inBand?'var(--green)':'var(--gold)');
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:7px">
      <div style="width:84px;font-size:12px;color:var(--mid);font-weight:600">${esc(_VOL_LABEL[e.m])}</div>
      <div style="flex:1;height:10px;background:var(--s2);border-radius:5px;overflow:hidden;position:relative">
        <div style="position:absolute;left:${Math.round(lo/max*100)}%;width:${Math.round((cap-lo)/max*100)}%;top:0;bottom:0;background:rgba(82,168,120,.16)"></div>
        <div style="position:relative;height:100%;width:${Math.round(e.sets/max*100)}%;background:${esc(col)}"></div>
      </div>
      <div style="width:64px;text-align:right;font-size:12px;color:var(--text);font-weight:700">${esc(e.sets)} séries</div>
    </div>`;
  }).join('') + `<div style="font-size:12px;color:var(--dim);margin-top:6px;line-height:1.5">Faixa útil: ${lo} a ${cap} séries por grupo na semana (área verde). Acima de ${cap} o app segura o volume: mais que isso rende pouco e cobra da recuperação.</div>`;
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { progRange, progRound, progStep, progStallSessions, rxDecide, convertLoads, convertLoadNumber, VOLUME_CAP_SETS, VOLUME_BAND, RETURN_GAP };
}
