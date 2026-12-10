'use strict';
// ══════════════════════════════════
// DATA
// ══════════════════════════════════
let D = {
  apiKey: '',
  name: '',
  weightLbs: 0, targetLbs: 0,
  heightIn: 0, age: 0,
  gender: '', bodyFat: 0, leanMass: 0,
  goalKcal: 2200, goalProt: 180, goalCarb: 220, goalFat: 65,
  fastH: 16, fastStart: null,
  water: 0, streak: 0,
  log: [], weightLog: [], fastHistory: [],
  workoutHistory: [], nutritionHistory: [],
  exFeedback: {}, sessionFeedback: {},
  shopChecked: {}, mealChecked: {}, exChecked: {}, extraFoods: {},
  customPlan: { active: false, sessions: [] },
  woExLoad: {},
  woExpand: {},
  secaCardioOpen: {},
  secaTypeOverride: {},
  dietStartDate: null,
  appMode: 'full', dietType: 'balanced', useNutrition: true, useFasting: true,
  weightUnit: 'lbs',
  nutDay: 0,
  coachChats: { trainer: [], nutritionist: [] },
  cardioGoal: 15, cardioLog: [],
  trainingFocus: 'Quer braços, ombros e trapézio maiores. Estética: melhorar o peito (aspecto caído/aberto pros lados) e reduzir os flancos. Postura: está ficando corcunda/ombros pra frente — PRIORIZAR muito costas, deltóide posterior, trapézio, remadas e face pull; equilibrar todo empurrar com puxar. Sente-se fraco ultimamente: progressão de carga conservadora.',
};
const TODAY = new Date().toDateString();

// Retorna a chave de storage do usuário atual (isolamento por conta)
function _storageKey() {
  return currentUser ? 'apex_v2_' + currentUser.uid : 'apex_v2';
}

function load() {
  const key = _storageKey();
  let r = localStorage.getItem(key);
  // Migração: primeira vez que este UID loga — tenta pegar dados da chave compartilhada antiga
  if (!r && currentUser) {
    const shared = localStorage.getItem('apex_v2');
    if (shared) {
      localStorage.setItem(key, shared);   // migra para a chave do usuário
      localStorage.removeItem('apex_v2'); // remove chave compartilhada
      r = shared;
    }
  }
  if (r) Object.assign(D, JSON.parse(r));
  // Migrate from v1 if exists
  const old = localStorage.getItem('apex_v1');
  if (old && !r) {
    try {
      const parsed = JSON.parse(old);
      if (parsed.fastHistory) D.fastHistory = parsed.fastHistory;
      if (parsed.workoutHistory) D.workoutHistory = parsed.workoutHistory;
      if (parsed.weightLog) D.weightLog = parsed.weightLog;
      if (parsed.coachChats) D.coachChats = parsed.coachChats;
      if (parsed.apiKey) D.apiKey = parsed.apiKey;
      if (parsed.streak) D.streak = parsed.streak;
    } catch(e) {}
  }
  D.apiKey = localStorage.getItem('apex_api_' + (currentUser?.uid||'')) || localStorage.getItem('apex_api') || '';
  if (!D.coachChats) D.coachChats = {trainer:[], nutritionist:[]};
  if (!D.exFeedback) D.exFeedback = {};
  if (!D.sessionFeedback) D.sessionFeedback = {};
  if (!D.shopChecked) D.shopChecked = {};
  if (!D.mealChecked) D.mealChecked = {};
  if (!D.exChecked) D.exChecked = {};
  if (!D.weightLog) D.weightLog = [];
  if (!D.fastHistory) D.fastHistory = [];
  if (!D.workoutHistory) D.workoutHistory = [];
  if (!D.nutritionHistory) D.nutritionHistory = [];
  if (!D.extraFoods) D.extraFoods = {};
  if(!D.customPlan) D.customPlan = { active: false, sessions: [] };
  if(!Array.isArray(D.customPlan.sessions)) D.customPlan.sessions = [];
  if(!D.woExLoad) D.woExLoad = {};
  if(!D.woExpand) D.woExpand = {};
  if(!D.secaTypeOverride) D.secaTypeOverride = {};
  if(D.dietStartDate === undefined) D.dietStartDate = null;
  if(D.trainingFocus === undefined) D.trainingFocus = 'Quer braços, ombros e trapézio maiores. Estética: melhorar o peito (aspecto caído/aberto pros lados) e reduzir os flancos. Postura: está ficando corcunda/ombros pra frente — PRIORIZAR muito costas, deltóide posterior, trapézio, remadas e face pull; equilibrar todo empurrar com puxar. Sente-se fraco ultimamente: progressão de carga conservadora.';
  if(!D.appMode) D.appMode = 'full';
  if(!D.dietType) D.dietType = 'balanced';
  if(D.useNutrition === undefined) D.useNutrition = true;
  if(D.useFasting === undefined) D.useFasting = true;
  if (localStorage.getItem('apex_date2') !== TODAY) {
    D.log = []; D.water = 0;
    const prev = localStorage.getItem('apex_prev2');
    const yest = new Date(); yest.setDate(yest.getDate()-1);
    D.streak = (prev === yest.toDateString()) ? (D.streak||0)+1 : 1;
    localStorage.setItem('apex_date2', TODAY);
    localStorage.setItem('apex_prev2', TODAY);
  }
}
function save() {
  D.lastSavedAt = Date.now();
  localStorage.setItem(_storageKey(), JSON.stringify(D));
  localStorage.setItem('apex_api_' + (currentUser?.uid||''), D.apiKey);
  // Trigger debounced sync to GitHub Gist
  scheduleGistSync();
}
