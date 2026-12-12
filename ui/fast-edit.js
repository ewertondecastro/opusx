'use strict';
// ══════════════════════════════════
// FAST EDIT (forgot to start)
// ══════════════════════════════════
// _fastEditIdx: -1 = jejum ativo (ou pronto pra iniciar); >=0 = índice no D.fastHistory
let _fastEditIdx = -1;

function _setDT(dateId, timeId, ms){
  if(ms==null){ document.getElementById(dateId).value=''; document.getElementById(timeId).value=''; return; }
  const x = new Date(ms);
  document.getElementById(dateId).value = `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`;
  document.getElementById(timeId).value = `${pad(x.getHours())}:${pad(x.getMinutes())}`;
}

function openFastEdit() {
  _fastEditIdx = -1;
  _setDT('fe-date','fe-time', D.fastStart || Date.now());
  // jejum ativo começa sem fim preenchido (= em andamento)
  document.getElementById('fe-end-date').value = '';
  document.getElementById('fe-end-time').value = '';
  document.getElementById('fe-title').textContent = lang==='pt'?'EDITAR JEJUM':'EDIT FAST';
  document.getElementById('fe-desc').textContent = lang==='pt'
    ? 'Ajuste o início e, se esqueceu de parar, preencha o fim no horário certo.'
    : 'Adjust the start and, if you forgot to stop, fill in the correct end time.';
  document.getElementById('fe-del-btn').style.display = 'none';
  document.getElementById('fe-end-clear').style.display = '';
  openSheet('fast-edit-ov');
}

function openFastEditEntry(idx){
  const h = (D.fastHistory||[])[idx]; if(!h) return;
  _fastEditIdx = idx;
  _setDT('fe-date','fe-time', h.ts);
  _setDT('fe-end-date','fe-end-time', h.endTs || (h.ts + (h.elapsed||0)*60000));
  document.getElementById('fe-title').textContent = lang==='pt'?'EDITAR JEJUM':'EDIT FAST';
  document.getElementById('fe-desc').textContent = lang==='pt'
    ? 'Corrija a data e hora de início e fim deste jejum.'
    : 'Fix the start and end date/time of this fast.';
  document.getElementById('fe-del-btn').style.display = '';
  document.getElementById('fe-end-clear').style.display = 'none';
  openSheet('fast-edit-ov');
}

function clearFastEditEnd(){
  document.getElementById('fe-end-date').value = '';
  document.getElementById('fe-end-time').value = '';
}

function applyFastEdit() {
  const dateVal = document.getElementById('fe-date').value;
  const timeVal = document.getElementById('fe-time').value;
  if(!dateVal||!timeVal){toast(lang==='pt'?'Preencha data e hora de início':'Fill start date and time');return;}
  const start = new Date(dateVal+'T'+timeVal);
  if(isNaN(start.getTime())){toast(lang==='pt'?'Data/hora inválida':'Invalid date/time');return;}

  const endDateVal = document.getElementById('fe-end-date').value;
  const endTimeVal = document.getElementById('fe-end-time').value;
  const hasEnd = endDateVal && endTimeVal;
  let end = null;
  if(hasEnd){
    end = new Date(endDateVal+'T'+endTimeVal);
    if(isNaN(end.getTime())){toast(lang==='pt'?'Fim inválido':'Invalid end');return;}
    if(end <= start){toast(lang==='pt'?'O fim tem que ser depois do início':'End must be after start');return;}
    if(end > new Date(Date.now()+60000)){toast(lang==='pt'?'O fim não pode ser no futuro':'End cannot be in the future');return;}
    if(end.getTime() - start.getTime() > 365*24*3600000){toast(lang==='pt'?'Duração muito longa':'Duration too long');return;}
  }
  if(start > new Date()){toast(lang==='pt'?'O início não pode ser no futuro':'Start cannot be in the future');return;}

  // ── Editando uma entrada do histórico ──
  if(_fastEditIdx >= 0){
    if(!hasEnd){toast(lang==='pt'?'Preencha a data e hora de fim':'Fill the end date and time');return;}
    const h = D.fastHistory[_fastEditIdx]; if(!h){closeSheet('fast-edit-ov');return;}
    const elapsedMin = Math.floor((end-start)/60000);
    h.ts = start.getTime();
    h.endTs = end.getTime();
    h.elapsed = elapsedMin;
    h.date = isoDate(start);
    h.complete = elapsedMin/60 >= (h.goal||D.fastH||16);
    D.fastHistory.sort((a,b)=>b.ts-a.ts);
    save();
    renderFastHistory(); renderFastHistory2(); setEl('h-fasts',(D.fastHistory||[]).length);
    closeSheet('fast-edit-ov');
    const hh=Math.floor(elapsedMin/60), mm=elapsedMin%60;
    toast(lang==='pt'?`Jejum atualizado: ${hh}h${mm?' '+mm+'min':''} ✓`:`Fast updated: ${hh}h${mm?' '+mm+'min':''} ✓`);
    return;
  }

  // ── Jejum ativo / pronto pra iniciar ──
  D.fastStart = start.getTime();
  save();
  if(hasEnd){
    // Esqueceu de parar: encerra no horário informado
    endFast(end.getTime());
    closeSheet('fast-edit-ov');
    return;
  }
  // Sem fim: mantém o jejum em andamento a partir do novo início
  if(!document.getElementById('fast-btn').classList.contains('btn-red')){
    document.getElementById('fast-btn').textContent = tr('fast_end_btn');
    document.getElementById('fast-btn').classList.remove('btn-gold');
    document.getElementById('fast-btn').classList.add('btn-red');
    document.getElementById('fast-badge').className = 'badge badge-green';
    setEl('fast-badge-txt', tr('fast_active'));
    document.getElementById('fast-pulse').style.display = '';
    setEl('t-state', tr('fast_going'));
    clearInterval(fastTick); fastTick = setInterval(tickFast,1000);
  }
  tickFast();
  closeSheet('fast-edit-ov');
  toast(lang==='pt'?'Início do jejum ajustado!':'Fast start time updated!');
}

async function deleteFastEntry(){
  if(_fastEditIdx < 0) return;
  if(!(await uiConfirm('Excluir este jejum do histórico? Não dá para desfazer.', {title:'Excluir jejum', ok:'Excluir', cancel:'Manter', danger:true}))) return;
  if(_fastEditIdx < 0) return;
  const gone=D.fastHistory.splice(_fastEditIdx,1)[0];
  if(gone && gone.ts) tombstone('fastHistory', gone.ts);
  save();
  renderFastHistory(); renderFastHistory2(); setEl('h-fasts',(D.fastHistory||[]).length);
  closeSheet('fast-edit-ov');
  toast(lang==='pt'?'Jejum excluído':'Fast deleted');
}
