'use strict';
// ══════════════════════════════════
// PROFILE PAGE
// ══════════════════════════════════
function renderProfilePage() {
  renderThemePicker();
  renderTrainingToggle();
  // Linha do objetivo atual
  const gl=document.getElementById('profile-goal-line');
  if(gl){ const goals=(D.userProfile||{}).goals; gl.textContent=(typeof goalLabelList==='function')?goalLabelList(goals):(goals&&goals.length?goals.join(', '):'—'); }
  const rl=document.getElementById('profile-reminders-line');
  if(rl && typeof remindersSummaryLine==='function') rl.textContent=remindersSummaryLine();
  // Linha de status do backup
  const bl=document.getElementById('profile-backup-line');
  if(bl){
    const on=(typeof getGistToken==='function')?!!getGistToken():false;
    if(!on){ bl.innerHTML='<span style="color:var(--red,#E05252)">⚠️ Backup na nuvem desligado.</span> Seus dados estão só neste aparelho.'; }
    else { const ts=(typeof lastSyncTs==='function')?lastSyncTs():0; const stale=!ts||(Date.now()-ts>24*3600000);
      bl.innerHTML= stale ? `<span style="color:var(--gold)">⚠️ Backup pode estar desatualizado.</span> ${ts?'Último '+timeAgoPt(ts)+'.':''}` : `<span style="color:var(--green)">✓ Backup na nuvem ${timeAgoPt(ts)}.</span>`; }
  }
  // Preenche email da conta
  const emailEl = document.getElementById('auth-user-email');
  if(emailEl && currentUser) emailEl.textContent = currentUser.email || '—';
  const p = D.userProfile || {};
  const name = D.name || '—';
  const initials = name.split(' ').map(n=>n[0]).join('').slice(0,2).toUpperCase();

  setEl('profile-name-display', name);
  setEl('profile-avatar-init', initials);

  const goalLabels = {recomp:'Recomposição',hyper:'Hipertrofia',fat:'Perda de gordura',strength:'Força',endurance:'Condicionamento',glutes:'Glúteos & pernas',mobility:'Mobilidade',health:'Saúde geral'};
  const levelLabels = {beginner:'Iniciante',inter:'Intermediário',adv:'Avançado'};
  const goalsArr = Array.isArray(p.goals) ? p.goals : (p.goal ? [p.goal] : []);
  const goalParts = goalsArr.map(g=>goalLabels[g]||g);
  if(p.goalCustom) goalParts.push(p.goalCustom);
  setEl('profile-goal-display', goalParts.length ? goalParts.join(' · ') : 'Objetivo não definido');
  setEl('profile-level-display', levelLabels[p.level] || 'Nível não definido');

  // Stats
  const lastW = D.weightLog?.length ? D.weightLog[D.weightLog.length-1] : null;
  const wLbs = lastW?.lbs || D.weightLbs;
  setEl('ps-weight', wLbs ? dispW(wLbs)+(D.weightUnit==='kg'?' kg':' lbs') : '—');

  if(D.heightIn) {
    const ft = Math.floor(D.heightIn/12), inch = D.heightIn%12;
    setEl('ps-height', ft+"'"+inch+'"');
  } else { setEl('ps-height','—'); }

  setEl('ps-age', D.age ? D.age+'a' : '—');

  if(wLbs && D.heightIn) {
    const kg=wLbs*0.453592, cm=D.heightIn*2.54;
    const bmi=(kg/Math.pow(cm/100,2)).toFixed(1);
    setEl('ps-bmi', bmi);
  } else { setEl('ps-bmi','—'); }

  setEl('ps-bf', D.bodyFat ? D.bodyFat+'%' : '—');
  setEl('ps-target', D.targetLbs ? dispW(D.targetLbs)+(D.weightUnit==='kg'?' kg':' lbs') : '—');
  // Mostra versão atual no perfil
  const verEl = document.getElementById('app-version-display');
  if(verEl){ const m=document.querySelector('meta[name="app-version"]'); verEl.textContent = m ? 'v '+m.content : ''; }
  // Destaca o nível atual
  const curLevel = (D.userProfile||{}).level || 'inter';
  ['beginner','inter','adv'].forEach(lv=>{
    const btn = document.getElementById('lvl-'+lv);
    if(!btn) return;
    const active = lv===curLevel;
    btn.style.borderColor  = active ? 'var(--gold)' : 'var(--bdr)';
    btn.style.background   = active ? 'var(--gold-bg)' : 'var(--s2)';
    btn.style.color        = active ? 'var(--gold)' : 'var(--mid)';
  });

  // Details list
  const equipLabels = {dumbbell:'Halteres',barbell:'Barra',kettlebell:'Kettlebell',bench:'Banco',rack:'Rack',cable:'Polia',legpress:'Leg press',smith:'Smith',machines:'Máquinas',hack:'Hack squat',treadmill:'Esteira',bike:'Bike',elliptical:'Elíptico',rower:'Remo',bands:'Elásticos',trx:'TRX',bodyweight:'Peso corporal',jumprope:'Corda',box:'Caixa'};
  let equipVal = null;
  if(Array.isArray(p.equipment) && p.equipment.length){
    equipVal = p.equipment.length > 4
      ? p.equipment.length+' itens'
      : p.equipment.map(e=>equipLabels[e]||e).join(', ');
  } else if(typeof p.equipment==='string' && p.equipment){
    equipVal = {full:'Academia completa',home:'Em casa',minimal:'Mínimo',none:'Sem equipamento'}[p.equipment];
  }
  const details = [
    {label:'Sexo', val: p.sex==='m'?'Masculino':p.sex==='f'?'Feminino':'Outro'},
    {label:'Equipamento', val: equipVal},
    {label:'Dias de treino', val: p.days ? p.days+'× por semana' : null},
    {label:'Horário', val: p.trainTime || null},
  ].filter(d=>d.val);

  const dl = document.getElementById('profile-details-list');
  if(dl) dl.innerHTML = details.map(d=>`
    <div style="display:flex;justify-content:space-between;align-items:center;padding:13px 16px;border-bottom:1px solid var(--bdr)">
      <div style="font-size:14px;color:var(--mid)">${d.label}</div>
      <div style="font-size:14px;color:var(--text);font-weight:600">${d.val}</div>
    </div>`).join('');

  const limLabels = {knee:'Joelhos',back:'Lombar',shoulder:'Ombros',neck:'Pescoço',wrist:'Punho/Cotovelo',hip:'Quadril',ankle:'Tornozelo/Pé',heart:'Cardíaco',pregnancy:'Gestante/Pós-parto',none:'Nenhuma'};
  const lims = (p.limitations||[]).filter(l=>l!=='none').map(l=>limLabels[l]||l);
  if(p.limitationsNote) lims.push(p.limitationsNote);
  setEl('profile-limitations', lims.length ? lims.join(', ') : 'Nenhuma restrição informada');

  // Avatar
  const avImg = document.getElementById('profile-avatar-img');
  const avInit = document.getElementById('profile-avatar-init');
  if(D.profilePhoto && avImg && avInit) {
    avImg.src = D.profilePhoto;
    avImg.style.display = 'block';
    avInit.style.display = 'none';
  } else if(avImg && avInit) {
    avImg.style.display = 'none';
    avInit.style.display = '';
  }
}

function changeAvatar() {
  // input fica no DOM — iOS não abre o seletor de input solto
  let inp = document.getElementById('avatar-file-input');
  if(!inp){
    inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.id = 'avatar-file-input';
    inp.style.display = 'none';
    document.body.appendChild(inp);
  }
  inp.onchange = e => {
    const file = e.target.files && e.target.files[0];
    inp.value = '';
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        // recorta quadrado central e redimensiona p/ 320px (mantém o arquivo pequeno)
        const SIZE = 320;
        const canvas = document.createElement('canvas');
        canvas.width = SIZE; canvas.height = SIZE;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
        let dataUrl;
        try { dataUrl = canvas.toDataURL('image/jpeg', 0.82); }
        catch(err){ toast('Não foi possível processar a imagem'); return; }
        const prev = D.profilePhoto;
        D.profilePhoto = dataUrl;
        try {
          save();
          renderProfilePage();
          toast('Foto do perfil atualizada ✓');
        } catch(err){
          D.profilePhoto = prev || null;
          console.warn('[avatar] save failed', err);
          toast('Erro ao salvar a foto — tente outra imagem');
        }
      };
      img.onerror = () => toast('Imagem inválida — tente outra');
      img.src = ev.target.result;
    };
    reader.onerror = () => toast('Erro ao ler o arquivo');
    reader.readAsDataURL(file);
  };
  inp.click();
}

function setFitnessLevel(level) {
  if(!D.userProfile) D.userProfile = {};
  D.userProfile.level = level;
  save();
  renderProfilePage(); // atualiza o highlight
  const labels = {beginner:'Iniciante',inter:'Intermediário',adv:'Avançado'};
  toast('Nível atualizado: '+labels[level]);
}

function openEditProfile() {
  // Re-open onboarding from step 1 pre-filled
  const p = D.userProfile||{};
  obProfile = {...p, name:D.name||p.name||''};
  // migrar perfis antigos: goal string -> goals array; equipment string -> array
  if(!Array.isArray(obProfile.goals)) obProfile.goals = obProfile.goal ? [obProfile.goal] : [];
  if(!Array.isArray(obProfile.equipment)) obProfile.equipment = [];
  if(!Array.isArray(obProfile.limitations)) obProfile.limitations = [];
  document.getElementById('ob-overlay').classList.add('show');
  obShowScreen(1);
  setTimeout(()=>{
    const ni = document.getElementById('ob-name');
    if(ni) ni.value = D.name||'';
    obRestoreVisuals();
  },100);
}

// Restaura o estado visual (.sel) das telas multi-seleção ao editar o perfil
function obRestoreVisuals(){
  (obProfile.goals||[]).forEach(g=>document.getElementById('goal-'+g)?.classList.add('sel'));
  (obProfile.limitations||[]).forEach(l=>{
    const id = l==='none' ? 'lim-none' : 'lim-'+l;
    document.getElementById(id)?.classList.add('sel');
  });
  (obProfile.equipment||[]).forEach(e=>document.getElementById('eq-'+e)?.classList.add('sel'));
  if(obProfile.days) document.getElementById('days-'+obProfile.days)?.classList.add('sel');
  const ln = document.getElementById('ob-lim-note'); if(ln) ln.value = obProfile.limitationsNote||'';
  const en = document.getElementById('ob-equip-note'); if(en) en.value = obProfile.equipmentNote||'';
  const gc = document.getElementById('ob-goal-custom'); if(gc) gc.value = obProfile.goalCustom||'';
  const trainOn = obProfile.training !== false;
  const ty=document.getElementById('train-yes'), tn=document.getElementById('train-no');
  if(ty) ty.classList.toggle('sel', trainOn);
  if(tn) tn.classList.toggle('sel', !trainOn);
}

async function _runAppInit() {
  load();
  // Try restoring data from Gist before first render (silent if no token)
  if(getGistToken() && getGistId()){
    try { await pullFromGist(); } catch(e){}
  }
  track('app_opened', {uid: currentUser?.uid, onboarded: !!D.onboarded});
  if(currentUser && window.posthog) {
    try { posthog.identify(currentUser.uid, {email: currentUser.email}); } catch(e){}
  }
  applyLang();
  applyTrainingMode();
  initHome();
  initWater();
  initFastTimer();
  buildWorkoutUI();
  snapNutDayToToday();
  renderNutDay();
  renderShoppingList();
  renderFoodGuide();
  initTrainerChat();
  initNutChat();
  renderFastHistory();
  renderFastCoach();
  renderWeightPage();
  renderWeek();
  renderWorkoutHistory();
  renderReportsHistory();
  renderProfilePage();
  setTimeout(checkPeriodicReports, 3000);
  // Show onboarding on first launch
  if(!D.onboarded) {
    document.getElementById('ob-overlay').classList.add('show');
  }
}

window.onload = async () => {
  // Aguarda Firebase resolver o estado de autenticação
  const user = await _authInitPromise;
  if(!user){
    // Não autenticado — overlay já está visível, aguarda login
    return;
  }
  // Autenticado — esconde overlay e inicializa o app
  _appStarted = true;
  hideAuthOverlay();
  await _runAppInit();
};
