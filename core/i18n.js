'use strict';
// ══════════════════════════════════════
// LANGUAGE
// ══════════════════════════════════════
// O app é pt-BR. A tradução para inglês cobre só parte das telas, então o botão EN fica escondido
// para ninguém cair numa interface misturada. Para reativar: OPUSX_EN_TOGGLE = true.
const OPUSX_EN_TOGGLE = false;
let lang = (OPUSX_EN_TOGGLE && _lsGet('apex_lang')) || 'pt';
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
  pt14:{pt:'Mais leve',en:'Lighter'}, pt16:{pt:'Mais usado',en:'Most used'},
  cproto_lbl:{pt:'Personalizado:',en:'Custom:'}, cproto_h:{pt:'horas (até 16)',en:'hours (up to 16)'},
  streak_title:{pt:'DIAS ATIVOS (7 DIAS)',en:'ACTIVE DAYS (7 DAYS)'}, zones_eye:{pt:'O QUE MUDA AO LONGO DAS HORAS',en:'WHAT CHANGES OVER THE HOURS'},
  win_eye:{pt:'JANELA DE ALIMENTAÇÃO',en:'EATING WINDOW'},
  win_ended:{pt:'Encerrado às',en:'Ended at'}, win_eat_by:{pt:'Comer até:',en:'Eat by:'},
  win_tip:{pt:'Quebre com proteína leve. Evite açúcar.',en:'Break with light protein. Avoid sugar.'},
  fh_title:{pt:'HISTÓRICO',en:'HISTORY'}, fh_empty:{pt:'Nenhum jejum registrado',en:'No fasts recorded'},
  fh_complete:{pt:'OK',en:'OK'}, fh_partial:{pt:'PARCIAL',en:'PARTIAL'},
  z0_name:{pt:'Alimentado',en:'Fed'}, z0_desc:{pt:'Digestão e absorção da última refeição',en:'Digesting and absorbing the last meal'},
  z4_name:{pt:'Fim da digestão',en:'Post-absorptive'}, z4_desc:{pt:'A digestão termina e a insulina tende a baixar',en:'Digestion ends and insulin tends to drop'},
  z8_name:{pt:'Início do jejum',en:'Early fast'}, z8_desc:{pt:'O corpo passa a usar mais as próprias reservas',en:'The body starts relying more on its reserves'},
  z12_name:{pt:'Jejum da noite',en:'Overnight fast'}, z12_desc:{pt:'O uso de gordura como energia tende a aumentar. Varia de pessoa para pessoa',en:'Fat use for energy tends to rise. It varies from person to person'},
  z16_name:{pt:'Jejum mais longo',en:'Longer fast'}, z16_desc:{pt:'Faixa mais longa que o app acompanha. Fome e cansaço podem aumentar',en:'The longest range the app tracks. Hunger and fatigue may rise'},
  rec14:{pt:'14:10 costuma ser o mais fácil de manter.',en:'14:10 is usually the easiest to keep.'},
  rec16:{pt:'16:8 é o formato mais estudado.',en:'16:8 is the most studied format.'},
  h_fast_title:{pt:'JEJUM',en:'FAST'}, h_water_title:{pt:'ÁGUA',en:'WATER'},
  h_water_note:{pt:'Toque para registrar · Meta: 8 copos',en:'Tap to log · Goal: 8 cups'},
  h_workout_title:{pt:'TREINO DE HOJE',en:'TODAY\'S WORKOUT'},
  wo_ey:{pt:'PLANO SEMANAL',en:'WEEKLY PLAN'}, wo_title:{pt:'TREINOS',en:'WORKOUTS'},
  nu_ey:{pt:'PLANO 7 DIAS',en:'7-DAY PLAN'}, nu_title:{pt:'NUTRIÇÃO',en:'NUTRITION'},
  hist_ey:{pt:'PAINEL',en:'DASHBOARD'}, hist_title:{pt:'EVOLUÇÃO',en:'PROGRESS'},
  nav_home:{pt:'Início',en:'Home'}, nav_fast:{pt:'Jejum',en:'Fast'}, nav_wo:{pt:'Treino',en:'Workout'},
  nav_nu:{pt:'Nutrição',en:'Nutrition'}, nav_hi:{pt:'Evolução',en:'Progress'},
  sheet_cancel:{pt:'Cancelar',en:'Cancel'}, sheet_save:{pt:'Salvar',en:'Save'},
  sheet_desc:{pt:'Opcional. Liga os coaches de IA. A chave é criada em <strong>console.anthropic.com</strong> → API Keys e o uso é pago na sua conta da Anthropic.',en:'Optional. Turns on the AI coaches. Create the key at <strong>console.anthropic.com</strong> → API Keys; usage is billed to your Anthropic account.'},
  w_cur_lbl:{pt:'PESO ATUAL',en:'CURRENT WEIGHT'}, bmi_under:{pt:'Abaixo',en:'Under'},
  bmi_normal:{pt:'Faixa de referência',en:'Reference range'}, bmi_over:{pt:'Acima',en:'Above'},
  w_log_btn:{pt:'LOG',en:'LOG'}, shop_title:{pt:'LISTA DE COMPRAS',en:'SHOPPING LIST'}, shop_sub:{pt:'Semana completa',en:'Full week'},
  h_streak_lbl:{pt:'Dias ativos',en:'Active days'},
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
  const lb=document.getElementById('lang-btn'); if(lb){ lb.textContent = lang==='pt'?'EN':'PT'; lb.hidden = !OPUSX_EN_TOGGLE; }
  const s=(id,k)=>{const e=document.getElementById(id);if(e)e.innerHTML=tr(k);};
  const st=(id,k)=>{const e=document.getElementById(id);if(e)e.textContent=tr(k);};
  s('h-sub','sub');s('rl-kl','calories');s('rl-pl','protein');s('rl-wl','cups');
  s('h-fast-title','h_fast_title');s('h-water-title','h_water_title');s('h-water-note','h_water_note');s('h-workout-title','h_workout_title');
  s('fast-title','fast_title');
  s('fm-goal-l','fast_goal');s('fm-rem-l','fast_remain');s('fm-pct-l','fast_progress');
  s('proto-eye','proto_eye');s('pt14','pt14');s('pt16','pt16');
  s('cproto-lbl','cproto_lbl');s('cproto-h','cproto_h');s('streak-title','streak_title');s('zones-eye','zones_eye');s('win-eye','win_eye');
  document.getElementById('fast-btn').textContent=D.fastStart?tr('fast_end_btn'):tr('fast_start_btn');
  s('fh-title','fh_title');s('fh-empty','fh_empty');
  s('wo-ey','wo_ey');s('wo-title','wo_title');
  s('nu-ey','nu_ey');s('nu-title','nu_title');
  s('hist-ey','hist_ey');s('hist-title','hist_title');
  s('nav-home-l','nav_home');s('nav-fast-l','nav_fast');s('nav-wo-l','nav_wo');s('nav-nu-l','nav_nu');
  s('sheet-cancel','sheet_cancel');s('sheet-save','sheet_save');s('sheet-desc','sheet_desc');
  s('w-cur-lbl','w_cur_lbl');s('bmi-l0','bmi_under');s('bmi-l1','bmi_normal');s('bmi-l2','bmi_over');
  s('shop-title','shop_title');s('shop-sub','shop_sub');s('h-streak-lbl','h_streak_lbl');
  document.getElementById('w-log-btn').textContent=tr('w_log_btn');
  s('nut-ai-label','nut_ai_label');
  buildZones(); renderWeek(); updateCoachRec(); renderNutDay(); renderShoppingList();
  renderFastHistory(); renderWeightPage(); renderWorkoutHistory(); buildWorkoutUI();
}
function toggleLang(){if(!OPUSX_EN_TOGGLE)return;lang=lang==='pt'?'en':'pt';_lsSet('apex_lang',lang);applyLang();}
