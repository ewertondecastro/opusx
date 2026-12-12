'use strict';
// ══════════════════════════════════════════════════════════════
// PLANO PADRÃO DE TREINO (schema de sessão v1, ver core/session.js)
// 3 dias de força de corpo inteiro com membros inferiores de baixo impacto,
// 2 dias de stamina em Zona 2 e 2 dias de descanso (1 deles total).
// Sem cargas fixas e sem dados de nenhuma pessoa: a carga de cada exercício sai do
// motor de progressão (core/progression.js) a partir do que o usuário registrar.
// ══════════════════════════════════════════════════════════════
const _WP_START = { pt: 'Comece leve: termine a série com 2 a 3 reps sobrando', en: 'Start light: finish each set with 2 to 3 reps left' };
// [nome pt, nome en, séries, reps, descanso, execução pt, execução en, busca no YouTube]
const _WP = {
  Mon: { type: 'lift', label: ['SEG', 'MON'], name: ['FORÇA A', 'STRENGTH A'], focus: ['Pernas + empurrar', 'Legs + push'], ex: [
    ['Leg Press (amplitude confortável)', 'Leg Press (comfortable range)', 3, '12-15', '90s', 'Pés na largura do quadril. Desça só até onde o joelho ficar confortável e empurre pelo calcanhar. Não trave os joelhos no topo.', 'Feet hip-width. Go only as deep as your knees feel fine and push through the heels. Do not lock the knees.', 'leg+press+execução+correta'],
    ['Supino Inclinado com Halteres', 'Incline Dumbbell Press', 3, '10-12', '90s', 'Desça em 3 segundos até a linha do peito. Punhos alinhados com os cotovelos. Não trave os cotovelos no topo.', 'Lower in 3 seconds to chest level. Wrists over elbows. Do not lock out.', 'supino+inclinado+halter+execução+correta'],
    ['Desenvolvimento com Halteres', 'Seated Dumbbell Shoulder Press', 3, '10-12', '90s', 'Sentado, costas apoiadas. Sem arquear a lombar. Desça até os cotovelos ficarem na altura dos ombros.', 'Seated, back supported. No lower-back arch. Lower until elbows reach shoulder height.', 'desenvolvimento+halter+ombro+execução'],
    ['Elevação Lateral', 'Lateral Raise', 3, '12-15', '60s', 'Suba até a linha do ombro, cotovelos levemente dobrados. Sem balançar o tronco. Desça devagar.', 'Raise to shoulder height with a soft elbow. No swinging. Lower slowly.', 'elevação+lateral+ombro+correto'],
    ['Tríceps na Polia', 'Triceps Pushdown', 3, '12-15', '60s', 'Cotovelos colados ao corpo. Estenda até o fim e volte devagar.', 'Elbows pinned to your sides. Full extension, slow return.', 'tríceps+polia+corda+execução'],
    ['Prancha Isométrica', 'Plank', 3, '30-45s', '60s', 'Quadril alinhado com os ombros, abdômen firme. Pare antes de a lombar ceder.', 'Hips in line with shoulders, brace the core. Stop before the lower back sags.', 'prancha+isométrica+correta+abdominal'],
  ] },
  Tue: { type: 'cardio', label: ['TER', 'TUE'], name: ['STAMINA · ZONA 2', 'STAMINA · ZONE 2'], focus: ['Base aeróbica em ritmo de conversa', 'Aerobic base at talking pace'], ex: [
    ['Zona 2 (bike, elíptico, remo ou caminhada inclinada)', 'Zone 2 (bike, elliptical, rower or incline walk)', 1, '20-40 min', '—', 'Ritmo em que dá para conversar em frases inteiras. O tempo de hoje está no cartão Stamina. Sem impacto e sem sprint.', 'A pace at which you can speak in full sentences. Today\'s time is in the Stamina card. No impact, no sprints.', 'zona+2+cardio+como+fazer'],
    ['Mobilidade de Quadril e Tornozelo', 'Hip and Ankle Mobility', 1, '5 min', '—', 'Círculos de quadril, balanço de perna apoiado e tornozelo na parede. Movimento lento, sem dor.', 'Hip circles, supported leg swings and ankle rocks at the wall. Slow, pain-free.', 'mobilidade+quadril+tornozelo'],
  ] },
  Wed: { type: 'lift', label: ['QUA', 'WED'], name: ['FORÇA B', 'STRENGTH B'], focus: ['Posterior + puxar', 'Hamstrings + pull'], ex: [
    ['Mesa Flexora', 'Lying Leg Curl', 3, '12-15', '75s', 'Flexione controlado, segure 1 segundo no fim e volte devagar. Quadril colado no banco.', 'Curl under control, hold 1 second, return slowly. Hips stay on the pad.', 'mesa+flexora+execução+correta'],
    ['Remada na Máquina (Sentado)', 'Seated Machine Row', 3, '10-12', '90s', 'Puxe na direção do umbigo e junte as escápulas no fim. Tronco parado.', 'Pull toward the navel and squeeze the shoulder blades. Keep the torso still.', 'remada+sentada+máquina+execução'],
    ['Pulldown na Polia', 'Lat Pulldown', 3, '10-12', '90s', 'Pegada um pouco mais aberta que os ombros. Puxe até a parte alta do peito, cotovelos para baixo. Sem jogar o tronco para trás.', 'Grip slightly wider than shoulders. Pull to the upper chest, elbows down. No leaning back.', 'pulldown+polia+costas+execução'],
    ['Face Pull na Polia', 'Cable Face Pull', 3, '12-15', '60s', 'Polia na altura do rosto. Puxe abrindo os cotovelos e gire os punhos para trás. Bom para a postura.', 'Cable at face height. Pull with elbows wide and rotate the wrists back. Good for posture.', 'facepull+polia+execução'],
    ['Rosca Direta com Halteres', 'Dumbbell Biceps Curl', 3, '10-12', '60s', 'Cotovelos parados ao lado do corpo. Suba sem balançar e desça até estender.', 'Elbows still at your sides. Curl without swinging and lower fully.', 'rosca+direta+halter+execução+correta'],
    ['Prancha Lateral', 'Side Plank', 3, '20-30s', '45s', 'Corpo em linha reta, quadril alto. Troque de lado a cada série.', 'Straight line, hips high. Switch sides each set.', 'prancha+lateral+oblíquo+execução'],
  ] },
  Thu: { type: 'cardio', label: ['QUI', 'THU'], name: ['STAMINA · ZONA 2', 'STAMINA · ZONE 2'], focus: ['Base aeróbica + mobilidade', 'Aerobic base + mobility'], ex: [
    ['Zona 2 (bike, elíptico, remo ou caminhada inclinada)', 'Zone 2 (bike, elliptical, rower or incline walk)', 1, '20-40 min', '—', 'Ritmo em que dá para conversar em frases inteiras. O tempo de hoje está no cartão Stamina.', 'A pace at which you can speak in full sentences. Today\'s time is in the Stamina card.', 'zona+2+cardio+como+fazer'],
    ['Respiração Diafragmática', 'Diaphragmatic Breathing', 1, '5 min', '—', 'Deitado. Inspire pelo nariz em 4 segundos, segure 2 e solte em 6. Ajuda a recuperar.', 'Lying down. Inhale through the nose for 4 seconds, hold 2, exhale 6. Helps recovery.', 'respiração+diafragmática+recuperação'],
  ] },
  Fri: { type: 'lift', label: ['SEX', 'FRI'], name: ['FORÇA C', 'STRENGTH C'], focus: ['Glúteo + corpo inteiro', 'Glutes + full body'], ex: [
    ['Elevação Pélvica (Hip Thrust)', 'Hip Thrust', 3, '12-15', '90s', 'Costas apoiadas no banco, olhar para a frente. Suba pelo calcanhar, aperte o glúteo 1 segundo no topo. Sem arquear a lombar.', 'Upper back on the bench, eyes forward. Drive through the heels, squeeze 1 second on top. No lower-back arch.', 'hip+thrust+elevação+pélvica+execução'],
    ['Supino Reto com Halteres', 'Flat Dumbbell Press', 3, '10-12', '90s', 'Escápulas juntas no banco. Desça controlado até a linha do peito.', 'Shoulder blades together on the bench. Lower under control to chest level.', 'supino+reto+halter+execução'],
    ['Remada Unilateral com Halter', 'One-Arm Dumbbell Row', 3, '10-12', '75s', 'Mão e joelho apoiados no banco, coluna reta. Puxe o cotovelo para trás, rente ao corpo.', 'Hand and knee on the bench, flat back. Pull the elbow back close to the body.', 'remada+unilateral+halter+execução'],
    ['Panturrilha em Pé na Máquina', 'Standing Calf Raise', 3, '15-20', '45s', 'Suba até a ponta do pé, segure 1 segundo e desça até alongar. Sem quicar.', 'Rise onto the toes, hold 1 second, lower to a stretch. No bouncing.', 'panturrilha+em+pé+execução'],
    ['Rosca Martelo', 'Hammer Curl', 3, '10-12', '60s', 'Pegada neutra, cotovelos parados. Sem balançar.', 'Neutral grip, elbows still. No swinging.', 'rosca+martelo+bíceps+execução'],
    ['Abdominal na Máquina', 'Machine Crunch', 3, '12-15', '60s', 'Solte o ar ao contrair. Sem puxar o pescoço. Volte devagar.', 'Exhale as you crunch. Do not pull on the neck. Return slowly.', 'abdominal+máquina+crunch+execução'],
  ] },
  Sat: { type: 'rest', label: ['SÁB', 'SAT'], name: ['DESCANSO ATIVO', 'ACTIVE REST'], focus: ['Caminhada leve se der vontade', 'Easy walk if you feel like it'] },
  Sun: { type: 'rest', label: ['DOM', 'SUN'], name: ['DESCANSO TOTAL', 'FULL REST'], focus: ['Dia sem meta de treino', 'No training target today'] },
};

function _buildWorkoutPlan(li) {
  const lg = li ? 'en' : 'pt', out = {};
  Object.keys(_WP).forEach(day => {
    const s = _WP[day];
    const raw = { id: 'plan_' + day, type: s.type, name: s.name[li], focus: s.focus[li], preset: 'default',
      exercises: (s.ex || []).map(e => ({ name: e[li], sets: e[2], reps: e[3], rest: e[4], load: s.type === 'lift' && !/\ds$/.test(e[3]) ? _WP_START[lg] : '', notes: e[5 + li], yt: e[7] })) };
    const ses = (typeof normSession === 'function') ? normSession(raw) : raw;
    // src/day dizem de onde a sessão vem; title é o nome antigo de `name` (mantido para quem ainda lê)
    out[day] = Object.assign(ses, { src: 'plan', day, label: s.label[li], title: ses.name });
  });
  return out;
}
const WORKOUT_PLAN = { pt: _buildWorkoutPlan(0), en: _buildWorkoutPlan(1) };

// Day order: Mon=0, Tue=1, Wed=2, Thu=3, Fri=4, Sat=5, Sun=6
const DAY_ORDER = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const JS_TO_PLAN = [6,0,1,2,3,4,5]; // JS: 0=Sun,1=Mon,2=Tue... → Plan: Mon=0,Tue=1... Sun=6

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { WORKOUT_PLAN, DAY_ORDER, JS_TO_PLAN, _buildWorkoutPlan };
}
