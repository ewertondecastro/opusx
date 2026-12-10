'use strict';
// ══════════════════════════════════
// WORKOUT PLAN DATA
// ══════════════════════════════════
const WORKOUT_PLAN = {
  pt: {
    Mon: {
      type: 'lift', label: 'SEG', title: 'FULL BODY A', focus: 'Empurrar + Core',
      exercises: [
        { name: 'Supino Inclinado com Halteres', sets: '3', reps: '12–15', rest: '90s', load: '20 lb cada', notes: 'Controle a descida em 3 segundos. Amplitude controlada. Não trave os cotovelos no topo.', yt: 'supino+inclinado+halter+execução+correta' },
        { name: 'Desenvolvimento com Halteres', sets: '3', reps: '12–15', rest: '90s', load: '15 lb cada', notes: 'Sentado. Sem arquear a lombar. Cotovelo a 90° na descida.', yt: 'desenvolvimento+halter+ombro+execução' },
        { name: 'Elevação Lateral', sets: '3', reps: '15', rest: '60s', load: '10 lb cada', notes: 'Movimento controlado. Sem balançar o corpo. Pivô fora da articulação.', yt: 'elevação+lateral+ombro+correto' },
        { name: 'Tríceps na Polia', sets: '3', reps: '15', rest: '60s', load: '25 lb', notes: 'Cotovelos fixos ao lado do corpo. Extensão completa. Sem abrir os cotovelos.', yt: 'tríceps+polia+corda+execução' },
        { name: 'Prancha Isométrica', sets: '3', reps: '30–45s', rest: '60s', load: 'Corporal', notes: 'Quadril neutro. Não deixar cair. Abdômen contraído. Joelhos estendidos.', yt: 'prancha+isométrica+correta+abdominal' },
        { name: 'Abdominal na Máquina', sets: '3', reps: '15', rest: '60s', load: '30 lb', notes: 'Sem puxar o pescoço. Contração no topo. Descida controlada.', yt: 'abdominal+máquina+crunch+execução' },
      ]
    },
    Wed: {
      type: 'lift', label: 'QUA', title: 'FULL BODY B', focus: 'Puxar + Trapézio',
      exercises: [
        { name: 'Remada na Máquina (Sentado)', sets: '3', reps: '12', rest: '90s', load: '50 lb', notes: 'Puxar até o umbigo. Retrair a escápula no final. Não jogar o tronco.', yt: 'remada+sentada+máquina+execução' },
        { name: 'Pulldown na Polia', sets: '3', reps: '12', rest: '90s', load: '40 lb', notes: 'Pegada aberta. Puxar até o queixo. Cotovelos para baixo e trás.', yt: 'pulldown+polia+costas+execução' },
        { name: 'Rosca Direta com Halteres', sets: '3', reps: '12', rest: '60s', load: '20 lb cada', notes: 'Cotovelos fixos. Supinação no topo. Desça completamente.', yt: 'rosca+direta+halter+execução+correta' },
        { name: 'Encolhimento de Ombros (Halteres)', sets: '4', reps: '15', rest: '60s', load: '30 lb cada', notes: 'FOCO TRAPÉZIO. Elevação pura. Sem girar. Segura 1 segundo no topo. Amplitude máxima.', yt: 'encolhimento+ombros+trapézio+halter' },
        { name: 'Facepull na Polia', sets: '3', reps: '15', rest: '60s', load: '20 lb', notes: 'Polia alta. Puxar em direção ao rosto. Cotovelos para cima. Ótimo para postura.', yt: 'facepull+polia+trapézio+execução' },
        { name: 'Prancha Lateral', sets: '3', reps: '20–30s cada lado', rest: '45s', load: 'Corporal', notes: 'Quadril elevado. Corpo reto. Alvo: oblíquo e flancos.', yt: 'prancha+lateral+oblíquo+execução' },
      ]
    },
    Fri: {
      type: 'lift', label: 'SEX', title: 'FULL BODY C', focus: 'Força + Braços',
      exercises: [
        { name: 'Supino Reto com Halteres', sets: '3', reps: '10–12', rest: '90s', load: '25 lb cada', notes: 'Amplitude completa. Controle a descida. Não bater no peito.', yt: 'supino+reto+halter+execução' },
        { name: 'Rosca Martelo', sets: '3', reps: '12', rest: '60s', load: '20 lb cada', notes: 'Pegada neutra. FOCO BÍCEPS BRAQUIAL. Sem balançar.', yt: 'rosca+martelo+bíceps+execução' },
        { name: 'Tríceps Testa com Halteres', sets: '3', reps: '12', rest: '60s', load: '15 lb cada', notes: 'Deitado. Cotovelos fixos. Leve ao topo da cabeça. Extensão completa.', yt: 'tríceps+testa+halter+execução' },
        { name: 'Rosca Scott', sets: '3', reps: '12', rest: '60s', load: '30 lb (barra)', notes: 'ISOLAMENTO TOTAL do bíceps. Sem trapacear. Amplitude máxima.', yt: 'rosca+scott+bíceps+execução' },
        { name: 'Encolhimento Unilateral (Halteres)', sets: '3', reps: '15 cada', rest: '60s', load: '35 lb', notes: 'TRAPÉZIO unilateral. Rotação leve no final para ativar o trapézio superior.', yt: 'encolhimento+unilateral+trapézio' },
        { name: 'Cadeira Abdominal (Crunch)', sets: '3', reps: '20', rest: '60s', load: '25 lb', notes: 'Expirar na contração. Não puxar o pescoço. Foco no abdômen.', yt: 'crunch+máquina+abdominal+execução' },
      ]
    },
    Tue: {
      type: 'cardio', label: 'TER', title: 'CARDIO A', focus: 'Esteira inclinada',
      exercises: [
        { name: 'Caminhada Inclinada — Esteira', sets: '1', reps: '30–35 min', rest: '—', load: 'Vel: 2.8–3.2 | Incl: 8–12%', notes: 'Sem segurar nas barras. Frequência cardíaca: 120–140 bpm. Joelhos: amplitude reduzida, sem impacto. Conversa possível = zona certa.', yt: 'caminhada+inclinada+esteira+fat+burning' },
        { name: 'Alongamento — Quadríceps', sets: '1', reps: '30s cada lado', rest: '—', load: 'Corporal', notes: 'Segurar na parede se necessário. Sem forçar o joelho.', yt: 'alongamento+quadríceps+joelho+seguro' },
        { name: 'Respiração Diafragmática', sets: '1', reps: '5 min', rest: '—', load: 'Corporal', notes: 'Deitado. Inspire pelo nariz 4s, segura 2s, expira 6s. Ativa recuperação.', yt: 'respiração+diafragmática+recuperação' },
      ]
    },
    Thu: {
      type: 'cardio', label: 'QUI', title: 'CARDIO B', focus: 'Bicicleta + mobilidade',
      exercises: [
        { name: 'Bicicleta Ergométrica', sets: '1', reps: '30 min', rest: '—', load: 'Resistência 5–7/20', notes: 'Sem impacto. Ideal para joelhos. Ritmo constante. FC: 120–140 bpm.', yt: 'bicicleta+ergométrica+cardio+emagrecimento' },
        { name: 'Mobilidade de Quadril', sets: '2', reps: '10 cada lado', rest: '30s', load: 'Corporal', notes: 'Rotação de quadril deitado. Proteção dos joelhos. Movimento lento.', yt: 'mobilidade+quadril+deitado+exercício' },
        { name: 'Elevação de Panturrilha (Em pé)', sets: '3', reps: '20', rest: '30s', load: 'Corporal', notes: 'Segure na parede. Sem impacto. Fortalece tornozelo e panturrilha.', yt: 'elevação+panturrilha+em+pé+execução' },
      ]
    },
    Sat: { type: 'rest', label: 'SAB', title: 'DESCANSO', focus: 'Recuperação ativa' },
    Sun: { type: 'rest', label: 'DOM', title: 'DESCANSO', focus: 'Recuperação ativa' },
  },
  en: {
    Mon: {
      type: 'lift', label: 'MON', title: 'FULL BODY A', focus: 'Push + Core',
      exercises: [
        { name: 'Incline Dumbbell Press', sets: '3', reps: '12–15', rest: '90s', load: '20 lb each', notes: 'Control the descent 3 seconds. Controlled range. Don\'t lock elbows at top.', yt: 'incline+dumbbell+press+proper+form' },
        { name: 'Seated Dumbbell Press', sets: '3', reps: '12–15', rest: '90s', load: '15 lb each', notes: 'Seated. No lower back arch. Elbows at 90° at bottom.', yt: 'seated+dumbbell+shoulder+press+form' },
        { name: 'Lateral Raise', sets: '3', reps: '15', rest: '60s', load: '10 lb each', notes: 'Controlled movement. No body swing. Pivot outside the joint.', yt: 'lateral+raise+shoulder+proper+form' },
        { name: 'Cable Tricep Pushdown', sets: '3', reps: '15', rest: '60s', load: '25 lb', notes: 'Elbows fixed to sides. Full extension. Don\'t flare elbows.', yt: 'cable+tricep+pushdown+rope+form' },
        { name: 'Isometric Plank', sets: '3', reps: '30–45s', rest: '60s', load: 'Bodyweight', notes: 'Neutral hips. Don\'t sag. Core contracted.', yt: 'plank+proper+form+core+abs' },
        { name: 'Machine Crunch', sets: '3', reps: '15', rest: '60s', load: '30 lb', notes: 'Don\'t pull neck. Contract at top. Controlled descent.', yt: 'machine+crunch+abs+proper+form' },
      ]
    },
    Wed: {
      type: 'lift', label: 'WED', title: 'FULL BODY B', focus: 'Pull + Traps',
      exercises: [
        { name: 'Seated Cable Row', sets: '3', reps: '12', rest: '90s', load: '50 lb', notes: 'Pull to navel. Retract scapula at end. Don\'t throw torso.', yt: 'seated+cable+row+proper+form' },
        { name: 'Lat Pulldown', sets: '3', reps: '12', rest: '90s', load: '40 lb', notes: 'Wide grip. Pull to chin. Elbows down and back.', yt: 'lat+pulldown+proper+form+back' },
        { name: 'Dumbbell Curl', sets: '3', reps: '12', rest: '60s', load: '20 lb each', notes: 'Fixed elbows. Supinate at top. Full descent.', yt: 'dumbbell+curl+bicep+proper+form' },
        { name: 'Dumbbell Shrug', sets: '4', reps: '15', rest: '60s', load: '30 lb each', notes: 'TRAP FOCUS. Pure elevation. No rotation. Hold 1 second at top.', yt: 'dumbbell+shrug+trap+proper+form' },
        { name: 'Cable Face Pull', sets: '3', reps: '15', rest: '60s', load: '20 lb', notes: 'High pulley. Pull to face. Elbows up. Great for posture.', yt: 'cable+face+pull+proper+form+traps' },
        { name: 'Side Plank', sets: '3', reps: '20–30s each', rest: '45s', load: 'Bodyweight', notes: 'Hips elevated. Body straight. Target: oblique and love handles.', yt: 'side+plank+oblique+proper+form' },
      ]
    },
    Fri: {
      type: 'lift', label: 'FRI', title: 'FULL BODY C', focus: 'Strength + Arms',
      exercises: [
        { name: 'Flat Dumbbell Press', sets: '3', reps: '10–12', rest: '90s', load: '25 lb each', notes: 'Full range. Control descent. Don\'t bounce off chest.', yt: 'flat+dumbbell+press+proper+form' },
        { name: 'Hammer Curl', sets: '3', reps: '12', rest: '60s', load: '20 lb each', notes: 'Neutral grip. BRACHIALIS FOCUS. No swinging.', yt: 'hammer+curl+proper+form+bicep' },
        { name: 'Dumbbell Skull Crusher', sets: '3', reps: '12', rest: '60s', load: '15 lb each', notes: 'Lying down. Fixed elbows. Lower to top of head. Full extension.', yt: 'skull+crusher+dumbbell+proper+form' },
        { name: 'Preacher Curl', sets: '3', reps: '12', rest: '60s', load: '30 lb (bar)', notes: 'TOTAL BICEP ISOLATION. No cheating. Full range.', yt: 'preacher+curl+bicep+proper+form' },
        { name: 'Unilateral Dumbbell Shrug', sets: '3', reps: '15 each', rest: '60s', load: '35 lb', notes: 'TRAP UNILATERAL. Light rotation at end to activate upper trap.', yt: 'unilateral+shrug+trap+form' },
        { name: 'Crunch Machine', sets: '3', reps: '20', rest: '60s', load: '25 lb', notes: 'Exhale on contraction. Don\'t pull neck. Core focus.', yt: 'crunch+machine+abs+proper+form' },
      ]
    },
    Tue: {
      type: 'cardio', label: 'TUE', title: 'CARDIO A', focus: 'Incline treadmill',
      exercises: [
        { name: 'Incline Treadmill Walk', sets: '1', reps: '30–35 min', rest: '—', load: 'Spd: 2.8–3.2 | Inc: 8–12%', notes: 'Don\'t hold bars. Heart rate: 120–140 bpm. Knees: reduced range, no impact. Can talk = right zone.', yt: 'incline+treadmill+walking+fat+burning+zone' },
        { name: 'Quad Stretch', sets: '1', reps: '30s each leg', rest: '—', load: 'Bodyweight', notes: 'Hold wall if needed. Don\'t stress knee.', yt: 'quad+stretch+knee+safe' },
        { name: 'Diaphragmatic Breathing', sets: '1', reps: '5 min', rest: '—', load: 'Bodyweight', notes: 'Lying down. Inhale 4s, hold 2s, exhale 6s. Activates recovery.', yt: 'diaphragmatic+breathing+recovery' },
      ]
    },
    Thu: {
      type: 'cardio', label: 'THU', title: 'CARDIO B', focus: 'Bike + mobility',
      exercises: [
        { name: 'Stationary Bike', sets: '1', reps: '30 min', rest: '—', load: 'Resistance 5–7/20', notes: 'No impact. Ideal for knees. Steady pace. HR: 120–140 bpm.', yt: 'stationary+bike+cardio+fat+loss' },
        { name: 'Hip Mobility (Lying)', sets: '2', reps: '10 each side', rest: '30s', load: 'Bodyweight', notes: 'Lying hip rotation. Knee protection. Slow movement.', yt: 'hip+mobility+lying+rotation+exercise' },
        { name: 'Standing Calf Raise', sets: '3', reps: '20', rest: '30s', load: 'Bodyweight', notes: 'Hold wall. No impact. Strengthens ankle and calf.', yt: 'standing+calf+raise+proper+form' },
      ]
    },
    Sat: { type: 'rest', label: 'SAT', title: 'REST', focus: 'Active recovery' },
    Sun: { type: 'rest', label: 'SUN', title: 'REST', focus: 'Active recovery' },
  }
};

// Day order: Mon=0, Tue=1, Wed=2, Thu=3, Fri=4, Sat=5, Sun=6
const DAY_ORDER = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const JS_TO_PLAN = [6,0,1,2,3,4,5]; // JS: 0=Sun,1=Mon,2=Tue... → Plan: Mon=0,Tue=1... Sun=6
