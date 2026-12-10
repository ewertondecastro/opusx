'use strict';
// ══════════════════════════════════════
// LANGUAGE
// ══════════════════════════════════════
let lang = _lsGet('apex_lang') || 'pt';
const T = {
  greet_morning:{pt:'BOM DIA',en:'GOOD MORNING'}, greet_after:{pt:'BOA TARDE',en:'GOOD AFTERNOON'}, greet_evening:{pt:'BOA NOITE',en:'GOOD EVENING'},
  sub:{pt:'Consistência bate perfeição.',en:'Consistency beats perfection.'},
  calories:{pt:'Calorias',en:'Calories'}, protein:{pt:'Proteína',en:'Protein'}, cups:{pt:'Copos água',en:'Water cups'},
  fast_ey:{pt:'PROTOCOLO',en:'PROTOCOL'}, fast_title:{pt:'JEJUM INTERMITENTE',en:'INTERMITTENT FASTING'},
  fast_ready:{pt:'PRONTO PARA INICIAR',en:'READY TO START'}, fast_active:{pt:'JEJUM ATIVO',en:'FAST ACTIVE'},
  fast_done:{pt:'CONCLUÍDO',en:'COMPLETE'}, fast_standby:{pt:'EM ESPERA',en:'STANDING BY'},
  fast_going:{pt:'EM JEJUM',en:'FASTING'}, fast_goal_reached:{pt:'META ATINGIDA',en:'GOAL REACHED'},
  fast_goal:{pt:'Meta',en:'Goal'}, fast_remain:{pt:'Restante',en:'Remaining'}, fast_progress:{pt:'Progresso',en:'Progress'},
  fast_start_btn:{pt:'INICIAR JEJUM',en:'START FAST'}, fast_end_btn:{pt:'ENCERRAR JEJUM',en:'END FAST'},
  proto_eye:{pt:'PROTOCOLO',en:'PROTOCOL'},
  pt14:{pt:'Iniciante',en:'Beginner'}, pt16:{pt:'Popular',en:'Popular'}, pt18:{pt:'Avançado',en:'Advanced'},
  pt20:{pt:'Guerreiro',en:'Warrior'}, pt24:{pt:'1 refeição',en:'1 meal/day'}, pt36:{pt:'Estendido',en:'Extended'},
  cproto_lbl:{pt:'Personalizado:',en:'Custom:'}, cproto_h:{pt:'horas',en:'hours'},
  streak_title:{pt:'CONSISTÊNCIA',en:'CONSISTENCY'}, zones_eye:{pt:'ZONAS DE JEJUM',en:'FASTING ZONES'},
  win_eye:{pt:'JANELA DE ALIMENTAÇÃO',en:'EATING WINDOW'},
  win_ended:{pt:'Encerrado às',en:'Ended at'}, win_eat_by:{pt:'Comer até:',en:'Eat by:'},
  win_tip:{pt:'Quebre com proteína leve. Evite açúcar.',en:'Break with light protein. Avoid sugar.'},
  fh_title:{pt:'HISTÓRICO',en:'HISTORY'}, fh_empty:{pt:'Nenhum jejum registrado',en:'No fasts recorded'},
  fh_complete:{pt:'OK',en:'OK'}, fh_partial:{pt:'PARCIAL',en:'PARTIAL'},
  z0_name:{pt:'Anabólico',en:'Anabolic'}, z0_desc:{pt:'Absorvendo nutrientes, energia alta',en:'Absorbing nutrients, energy high'},
  z4_name:{pt:'Catabólico',en:'Catabolic'}, z4_desc:{pt:'Glicose cai, queima de gordura inicia',en:'Blood sugar drops, fat burning begins'},
  z8_name:{pt:'Queima de Gordura',en:'Fat Burning'}, z8_desc:{pt:'Cetose iniciando, gordura como combustível',en:'Ketosis starting, fat as fuel'},
  z12_name:{pt:'Cetose',en:'Ketosis'}, z12_desc:{pt:'Queima intensa, clareza mental',en:'Deep fat burning, mental clarity'},
  z18_name:{pt:'Autofagia',en:'Autophagy'}, z18_desc:{pt:'Reparo celular ativo',en:'Cellular repair active'},
  z24_name:{pt:'Autofagia Profunda',en:'Deep Autophagy'}, z24_desc:{pt:'Limpeza celular máxima',en:'Peak cellular cleansing'},
  rec14:{pt:'14:10 é o ponto de entrada. Ideal para começar. Janela: 10h–20h.',en:'14:10 is the entry point. Ideal to start. Window: 10am–8pm.'},
  rec16:{pt:'16:8 é o padrão para recomposição corporal. Janela: 12h–20h. Mantenha.',en:'16:8 is the standard for body recomposition. Window: 12pm–8pm. Stick with it.'},
  rec18:{pt:'18:6 aumenta a queima de gordura visceral. Janela: 14h–20h. Avançado.',en:'18:6 increases visceral fat burning. Window: 2pm–8pm. Advanced.'},
  rec20:{pt:'20:4 Warrior Diet. Uma refeição grande + lanches pequenos.',en:'20:4 Warrior Diet. One large meal + small snacks.'},
  rec24:{pt:'OMAD. Extremo. Necessita de acompanhamento médico com sua condição.',en:'OMAD. Extreme. Requires medical supervision with your condition.'},
  rec36:{pt:'Jejum terapêutico. Não recomendado sem orientação médica.',en:'Therapeutic fast. Not recommended without medical guidance.'},
  h_fast_title:{pt:'JEJUM',en:'FAST'}, h_water_title:{pt:'ÁGUA',en:'WATER'},
  h_water_note:{pt:'Toque para registrar · Meta: 8 copos',en:'Tap to log · Goal: 8 cups'},
  h_workout_title:{pt:'TREINO DE HOJE',en:'TODAY\'S WORKOUT'},
  wo_ey:{pt:'PLANO SEMANAL',en:'WEEKLY PLAN'}, wo_title:{pt:'TREINOS',en:'WORKOUTS'},
  nu_ey:{pt:'PLANO 7 DIAS',en:'7-DAY PLAN'}, nu_title:{pt:'NUTRIÇÃO',en:'NUTRITION'},
  hist_ey:{pt:'REGISTRO',en:'LOG'}, hist_title:{pt:'HISTÓRICO',en:'HISTORY'},
  nav_home:{pt:'Home',en:'Home'}, nav_fast:{pt:'Jejum',en:'Fast'}, nav_wo:{pt:'Treino',en:'Workout'},
  nav_nu:{pt:'Nutrição',en:'Nutrition'}, nav_hi:{pt:'Histórico',en:'History'},
  sheet_cancel:{pt:'Cancelar',en:'Cancel'}, sheet_save:{pt:'Salvar',en:'Save'},
  sheet_desc:{pt:'Opcional. Liga os coaches de IA. A chave é criada em <strong>console.anthropic.com</strong> → API Keys e o uso é pago na sua conta da Anthropic.',en:'Optional. Turns on the AI coaches. Create the key at <strong>console.anthropic.com</strong> → API Keys; usage is billed to your Anthropic account.'},
  w_cur_lbl:{pt:'PESO ATUAL',en:'CURRENT WEIGHT'}, bmi_under:{pt:'Abaixo',en:'Under'},
  bmi_normal:{pt:'Normal',en:'Normal'}, bmi_over:{pt:'Sobre',en:'Over'}, bmi_obese:{pt:'Obeso',en:'Obese'},
  w_log_btn:{pt:'LOG',en:'LOG'}, shop_title:{pt:'LISTA DE COMPRAS',en:'SHOPPING LIST'}, shop_sub:{pt:'Semana completa',en:'Full week'},
  h_streak_lbl:{pt:'Streak',en:'Streak'},
  t_fast_start:{pt:'Jejum iniciado!',en:'Fast started!'}, t_fast_end:{pt:'Jejum concluído!',en:'Fast complete!'},
  t_weight_ok:{pt:'Peso registrado',en:'Weight logged'}, t_api_saved:{pt:'API Key salva',en:'API key saved'},
  t_api_needed:{pt:'Configure sua API Key',en:'Set your API key'}, t_wo_logged:{pt:'Sessão registrada!',en:'Session logged!'},
  t_ex_saved:{pt:'Feedback salvo',en:'Feedback saved'}, t_weight_inv:{pt:'Peso inválido',en:'Invalid weight'},
  days:{pt:['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],en:['Sun','Mon','Tue','Wed','Thu','Fri','Sat']},
  nut_qr1:{pt:'Posso comer fora do plano hoje?',en:'Can I eat off-plan today?'},
  nut_qr2:{pt:'Qual o melhor alimento pós-treino?',en:'Best post-workout food?'},
  nut_qr3:{pt:'Como ajustar se saí do plano?',en:'How to adjust if I went off-plan?'},
  nut_qr4:{pt:'Posso trocar o frango por ovo?',en:'Can I swap chicken for egg?'},
  wo_qr1:{pt:'Modo 2: treino de hoje',en:'Mode 2: today\'s workout'},
  wo_qr2:{pt:'Sinto dor no joelho, o que faço?',en:'Knee pain, what should I do?'},
  wo_qr3:{pt:'Posso aumentar a carga?',en:'Can I increase the load?'},
  wo_qr4:{pt:'Não consegui completar, e agora?',en:'Could not finish, what now?'},
  prev_day:{pt:'← ANTERIOR',en:'← PREV'}, next_day:{pt:'PRÓXIMO →',en:'NEXT →'},
  feedback_ph:{pt:'Como foi esse exercício? Carga, dificuldade, observações…',en:'How was this exercise? Load, difficulty, notes…'},
  session_fb_ph:{pt:'Como foi a sessão? Nível de energia, dificuldades, conquistas…',en:'How was the session? Energy level, difficulties, wins…'},
  log_session_btn:{pt:'REGISTRAR SESSÃO',en:'LOG SESSION'},
  wo_ai_label:{pt:'PERSONAL TRAINER IA',en:'AI PERSONAL TRAINER'},
  nut_ai_label:{pt:'NUTRICIONISTA IA',en:'AI NUTRITIONIST'},
};
const tr = k => T[k]?.[lang] || T[k]?.pt || k;

function applyLang(){
  document.documentElement.lang = lang==='pt'?'pt-BR':'en';
  document.getElementById('lang-btn').textContent = lang==='pt'?'EN':'PT';
  const s=(id,k)=>{const e=document.getElementById(id);if(e)e.innerHTML=tr(k);};
  const st=(id,k)=>{const e=document.getElementById(id);if(e)e.textContent=tr(k);};
  s('h-sub','sub');s('rl-kl','calories');s('rl-pl','protein');s('rl-wl','cups');
  s('h-fast-title','h_fast_title');s('h-water-title','h_water_title');s('h-water-note','h_water_note');s('h-workout-title','h_workout_title');
  s('fast-ey','fast_ey');s('fast-title','fast_title');
  s('fm-goal-l','fast_goal');s('fm-rem-l','fast_remain');s('fm-pct-l','fast_progress');
  s('proto-eye','proto_eye');s('pt14','pt14');s('pt16','pt16');s('pt18','pt18');s('pt20','pt20');s('pt24','pt24');s('pt36','pt36');
  s('cproto-lbl','cproto_lbl');s('cproto-h','cproto_h');s('streak-title','streak_title');s('zones-eye','zones_eye');s('win-eye','win_eye');
  document.getElementById('fast-btn').textContent=D.fastStart?tr('fast_end_btn'):tr('fast_start_btn');
  s('fh-title','fh_title');s('fh-empty','fh_empty');
  s('wo-ey','wo_ey');s('wo-title','wo_title');
  s('nu-ey','nu_ey');s('nu-title','nu_title');
  s('hist-ey','hist_ey');s('hist-title','hist_title');
  s('nav-home-l','nav_home');s('nav-fast-l','nav_fast');s('nav-wo-l','nav_wo');s('nav-nu-l','nav_nu');
  s('sheet-cancel','sheet_cancel');s('sheet-save','sheet_save');s('sheet-desc','sheet_desc');
  s('w-cur-lbl','w_cur_lbl');s('bmi-l0','bmi_under');s('bmi-l1','bmi_normal');s('bmi-l2','bmi_over');s('bmi-l3','bmi_obese');
  s('shop-title','shop_title');s('shop-sub','shop_sub');s('h-streak-lbl','h_streak_lbl');
  document.getElementById('w-log-btn').textContent=tr('w_log_btn');
  s('nut-ai-label','nut_ai_label');
  buildZones(); renderWeek(); updateCoachRec(); renderNutDay(); renderShoppingList();
  renderFastHistory(); renderWeightPage(); renderWorkoutHistory(); buildWorkoutUI();
}
function toggleLang(){lang=lang==='pt'?'en':'pt';_lsSet('apex_lang',lang);applyLang();}
