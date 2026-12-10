'use strict';
// ══════════════════════════════════
// EXERCISE ALTERNATIVES
// ══════════════════════════════════
// Pools de alternativas por grupo muscular — ~10 opções cada
const MUSCLE_ALTS = {
  peito: [
    { name:'Supino Reto com Barra', detail:'Máquinas/barra · Base de peito, força' },
    { name:'Supino Inclinado com Halteres', detail:'Halteres · Peito superior' },
    { name:'Supino Reto com Halteres', detail:'Halteres · Mais amplitude que a barra' },
    { name:'Crucifixo Inclinado', detail:'Halteres · Isolamento do peito superior' },
    { name:'Crucifixo Reto com Halteres', detail:'Halteres · Alongamento e contração' },
    { name:'Peck Deck (Voador)', detail:'Máquina · Isolamento seguro' },
    { name:'Crossover na Polia', detail:'Polia · Tensão constante, ótima contração' },
    { name:'Flexão de Braço', detail:'Peso corporal · Em qualquer lugar' },
    { name:'Flexão Inclinada (pés elevados)', detail:'Peso corporal · Foco peito superior' },
    { name:'Supino na Máquina', detail:'Máquina · Trajetória guiada e segura' },
    { name:'Pullover com Halter', detail:'Halter · Peito e serrátil' },
  ],
  costas: [
    { name:'Puxada Frente (Pulldown)', detail:'Polia alta · Largura das costas' },
    { name:'Puxada Aberta', detail:'Polia · Foco no grande dorsal' },
    { name:'Remada Curvada com Barra', detail:'Barra · Espessura das costas' },
    { name:'Remada com Halter (1 braço)', detail:'Halter · Unilateral, apoiado no banco' },
    { name:'Remada Baixa na Polia', detail:'Polia · Retração de escápula' },
    { name:'Remada Cavalinho', detail:'Barra/máquina · Costas médias' },
    { name:'Remada na Máquina', detail:'Máquina · Trajetória guiada' },
    { name:'Barra Fixa (Pull-up)', detail:'Peso corporal · O rei das costas' },
    { name:'Pull-over na Polia', detail:'Polia alta · Isolamento do dorsal' },
    { name:'Remada com Elástico', detail:'Elástico · Em casa, sem peso' },
    { name:'Levantamento Terra', detail:'Barra · Costas, posterior e core' },
  ],
  ombro: [
    { name:'Desenvolvimento com Halteres', detail:'Halteres · Ombro completo' },
    { name:'Desenvolvimento na Máquina', detail:'Máquina · Guiado e seguro' },
    { name:'Arnold Press', detail:'Halteres · Ativa as 3 porções do deltóide' },
    { name:'Elevação Lateral com Halteres', detail:'Halteres · Deltóide lateral' },
    { name:'Elevação Lateral na Polia', detail:'Polia baixa · Tensão constante' },
    { name:'Elevação Frontal', detail:'Halter/anilha · Deltóide anterior' },
    { name:'Crucifixo Invertido', detail:'Halteres · Deltóide posterior' },
    { name:'Facepull na Polia', detail:'Polia · Ombro posterior e postura' },
    { name:'Elevação Lateral na Polia', detail:'Polia baixa · Tensão constante, até a linha do ombro' },
    { name:'Desenvolvimento com Barra', detail:'Barra · Força de ombro' },
    { name:'Elevação Lateral com Elástico', detail:'Elástico · Em casa' },
  ],
  biceps: [
    { name:'Rosca Direta com Barra', detail:'Barra · Base do bíceps' },
    { name:'Rosca Direta com Barra W', detail:'Barra W · Menos stress no punho' },
    { name:'Rosca Alternada com Halteres', detail:'Halteres · Unilateral, supinação' },
    { name:'Rosca Martelo', detail:'Halteres · Bíceps e braquial' },
    { name:'Rosca Concentrada', detail:'Halter · Pico de contração' },
    { name:'Rosca Scott', detail:'Banco Scott · Isolamento total' },
    { name:'Rosca na Polia Baixa', detail:'Polia · Tensão constante' },
    { name:'Rosca Inversa', detail:'Barra · Pegada pronada, antebraço' },
    { name:'Rosca 21', detail:'Barra · Técnica de intensidade' },
    { name:'Rosca com Elástico', detail:'Elástico · Em casa, sem peso' },
  ],
  triceps: [
    { name:'Tríceps na Polia com Corda', detail:'Polia · Abre as mãos no final' },
    { name:'Tríceps na Polia com Barra', detail:'Polia · Cabeça longa' },
    { name:'Tríceps Testa com Barra W', detail:'Barra W · Deitado, cotovelos fixos' },
    { name:'Tríceps Francês com Halter', detail:'Halter · Acima da cabeça' },
    { name:'Tríceps Coice (Kickback)', detail:'Halter · Isolamento, sem máquina' },
    { name:'Mergulho entre Bancos (Dips)', detail:'Peso corporal · Joelhos dobrados' },
    { name:'Mergulho nas Paralelas', detail:'Peso corporal · Tríceps e peito' },
    { name:'Tríceps na Máquina', detail:'Máquina · Guiado e seguro' },
    { name:'Flexão Fechada (Diamante)', detail:'Peso corporal · Mãos juntas' },
    { name:'Extensão de Tríceps Unilateral', detail:'Polia/halter · Corrige assimetria' },
  ],
  quadriceps: [
    { name:'Agachamento Livre', detail:'Barra · O rei das pernas' },
    { name:'Agachamento no Smith', detail:'Smith · Trajetória guiada' },
    { name:'Leg Press 45°', detail:'Máquina · Muita carga com segurança' },
    { name:'Cadeira Extensora', detail:'Máquina · Isolamento do quadríceps' },
    { name:'Hack Squat', detail:'Máquina · Quadríceps com apoio de costas' },
    { name:'Afundo (Passada)', detail:'Halteres/peso corporal · Unilateral' },
    { name:'Agachamento Búlgaro', detail:'Halteres · Pé traseiro elevado' },
    { name:'Agachamento Goblet', detail:'Halter/kettlebell · Ótimo para iniciantes' },
    { name:'Agachamento na Parede (Wall Sit)', detail:'Peso corporal · Isométrico' },
    { name:'Step-up no Banco', detail:'Halteres · Subida funcional' },
  ],
  posterior: [
    { name:'Mesa Flexora', detail:'Máquina · Isquiotibiais deitado' },
    { name:'Cadeira Flexora (sentado)', detail:'Máquina · Posterior de coxa' },
    { name:'Stiff com Barra', detail:'Barra · Posterior e glúteo' },
    { name:'Stiff com Halteres', detail:'Halteres · Mais amplitude' },
    { name:'Levantamento Terra Romeno', detail:'Barra · Alongamento do posterior' },
    { name:'Flexora em Pé', detail:'Máquina/caneleira · Unilateral' },
    { name:'Good Morning', detail:'Barra · Posterior e lombar' },
    { name:'Elevação Pélvica (foco posterior)', detail:'Barra · Quadril' },
    { name:'Nórdico (Nordic Curl)', detail:'Peso corporal · Avançado, excêntrico' },
    { name:'Flexora com Bola', detail:'Bola suíça · Em casa' },
  ],
  gluteo: [
    { name:'Elevação Pélvica (Hip Thrust)', detail:'Barra · O melhor para glúteo' },
    { name:'Glúteo na Polia (Coice)', detail:'Polia · Extensão de quadril' },
    { name:'Cadeira Abdutora', detail:'Máquina · Glúteo médio' },
    { name:'Cadeira Adutora', detail:'Máquina · Parte interna da coxa' },
    { name:'Agachamento Sumô', detail:'Halter/barra · Pernas abertas, glúteo' },
    { name:'Afundo Reverso', detail:'Halteres · Passada para trás' },
    { name:'Glúteo 4 Apoios', detail:'Caneleira/peso corporal · Isolamento' },
    { name:'Ponte de Glúteo', detail:'Peso corporal · Em casa' },
    { name:'Abdução com Elástico', detail:'Elástico · Glúteo médio, aquecimento' },
    { name:'Búlgaro (foco glúteo)', detail:'Halteres · Tronco inclinado à frente' },
  ],
  panturrilha: [
    { name:'Panturrilha em Pé na Máquina', detail:'Máquina · Gastrocnêmio' },
    { name:'Panturrilha Sentado', detail:'Máquina · Sóleo' },
    { name:'Panturrilha no Leg Press', detail:'Leg press · Só a ponta do pé' },
    { name:'Panturrilha no Smith', detail:'Smith · Com step embaixo' },
    { name:'Panturrilha com Halter (unilateral)', detail:'Halter · Corrige assimetria' },
    { name:'Elevação de Panturrilha no Step', detail:'Step · Amplitude total' },
    { name:'Panturrilha no Hack', detail:'Hack squat · Boa estabilidade' },
    { name:'Panturrilha em Pé sem Peso', detail:'Peso corporal · Em casa, alto volume' },
    { name:'Burro (Donkey Calf)', detail:'Máquina/parceiro · Alongamento extra' },
    { name:'Pular Corda', detail:'Corda · Resistência de panturrilha' },
  ],
  abdomen: [
    { name:'Abdominal Supra (Crunch)', detail:'Peso corporal · Reto abdominal superior' },
    { name:'Abdominal Infra', detail:'Peso corporal · Elevação de quadril' },
    { name:'Prancha Isométrica', detail:'Peso corporal · Core completo' },
    { name:'Prancha Lateral', detail:'Peso corporal · Oblíquos' },
    { name:'Abdominal Oblíquo', detail:'Peso corporal · Cintura' },
    { name:'Elevação de Pernas', detail:'Barra fixa/banco · Abdômen inferior' },
    { name:'Russian Twist', detail:'Peso corporal/anilha · Rotação' },
    { name:'Abdominal na Máquina', detail:'Máquina · Com carga progressiva' },
    { name:'Abdominal Bicicleta', detail:'Peso corporal · Reto + oblíquos' },
    { name:'Dead Bug', detail:'Peso corporal · Core sem dor lombar' },
    { name:'Mountain Climber', detail:'Peso corporal · Core + cardio' },
  ],
};

function muscleOf(name){
  const n = (name||'').toLowerCase();
  if(/panturrilha/.test(n)) return 'panturrilha';
  if(/abdominal|prancha|obl[ií]quo|\bcore\b/.test(n)) return 'abdomen';
  if(/tr[ií]ceps|testa|mergulho|dips/.test(n)) return 'triceps';
  if(/rosca|b[ií]ceps/.test(n)) return 'biceps';
  if(/supino|crucifixo|peck|voador|peito|flex[aã]o de bra/.test(n)) return 'peito';
  if(/puxad|remada|pulldown|barra fixa|pull-?up|pull-?apart|dorsal|superman/.test(n)) return 'costas';
  if(/eleva[cç][aã]o lateral|eleva[cç][aã]o frontal|desenvolvimento|arnold|face ?pull|encolhimento|deslizamento|wall slide|ombro|deltoide/.test(n)) return 'ombro';
  if(/flexora|stiff|posterior|terra romeno|isquio|good morning/.test(n)) return 'posterior';
  if(/abdutora|adutora|gl[uú]teo|p[eé]lvica|hip thrust|coice|sum[oô]/.test(n)) return 'gluteo';
  if(/extensora|agachamento|leg press|hack|afundo|quadr[ií]ceps|b[uú]lgaro|step-?up/.test(n)) return 'quadriceps';
  return null;
}

const ALTERNATIVES = {
  // Key: exercise name fragment → alternatives
  'Supino Inclinado': [
    { name: 'Crucifixo Inclinado', detail: '3×15 · 12lb cada · Isolamento do peitoral superior' },
    { name: 'Flexão de Braço Inclinado', detail: '3×máximo · Pés elevados na cadeira' },
    { name: 'Peck Deck (Máquina)', detail: '3×15 · 40lb · Substitui supino sem banco livre' },
  ],
  'Desenvolvimento': [
    { name: 'Elevação Frontal Alternada', detail: '3×12 cada · 10lb · Sem máquina necessária' },
    { name: 'Arnold Press', detail: '3×12 · 12lb cada · Mais ativação do deltóide' },
    { name: 'Máquina de Ombro', detail: '3×15 · 40lb · Se disponível' },
  ],
  'Elevação Lateral': [
    { name: 'Cabecinho na Polia Baixa', detail: '3×15 cada lado · 5lb · Mais resistência constante' },
    { name: 'Face Pull na Polia', detail: '3×15 · Corda na altura do rosto · Ombro posterior e postura' },
    { name: 'Elevação Lateral na Máquina', detail: '3×15 · Se disponível · Trajetória guiada e segura' },
    { name: 'Elevação Lateral com Elástico', detail: '3×20 · Elástico médio · Em casa, sem peso' },
  ],
  'Tríceps na Polia': [
    { name: 'Tríceps com Haltere (Francês)', detail: '3×12 · 15lb · Deitado ou sentado' },
    { name: 'Tríceps no Banco (Dips)', detail: '3×máximo · Corporal · Mãos no banco, joelhos dobrados' },
    { name: 'Kickback com Halter', detail: '3×15 · 12lb cada · Sem polia necessária' },
  ],
  'Prancha Isométrica': [
    { name: 'Abdominal Bicicleta', detail: '3×20 alternados · Corporal · Ativa core + oblíquos' },
    { name: 'Dead Bug', detail: '3×10 · Corporal · Excelente para core sem pressão no joelho' },
    { name: 'Hollow Body Hold', detail: '3×20s · Corporal · Core isométrico avançado' },
  ],
  'Abdominal na Máquina': [
    { name: 'Crunch no Cabo (Polia Alta)', detail: '3×15 · 20lb · Mesmo padrão de movimento' },
    { name: 'Abdominal Invertido', detail: '3×15 · Corporal · Deitado, pernas a 90°' },
    { name: 'Russian Twist', detail: '3×20 · Corporal ou 10lb · Foco no oblíquo' },
  ],
  'Remada na Máquina': [
    { name: 'Remada com Halter (1 braço)', detail: '3×12 cada · 30lb · Apoiado no banco' },
    { name: 'Remada Baixa na Polia', detail: '3×12 · 45lb · Se disponível' },
    { name: 'Remada Curvado com Halteres', detail: '3×12 · 20lb cada · Sem máquina' },
  ],
  'Pulldown': [
    { name: 'Pull-Over com Halter', detail: '3×12 · 25lb · Deitado no banco' },
    { name: 'Remada em Pé com Elástico', detail: '3×15 · Elástico médio · Ativa as costas' },
    { name: 'Pulldown no Cabo com Corda', detail: '3×12 · 35lb · Pegada diferente, mesmo músculo' },
  ],
  'Rosca Direta': [
    { name: 'Rosca Concentrada', detail: '3×12 · 15lb · Cotovelo no joelho, isolamento total' },
    { name: 'Rosca na Polia Baixa', detail: '3×12 · 20lb · Tensão constante' },
    { name: 'Rosca com Halteres Alternada', detail: '3×12 cada · 15lb · Sem barra, foco unilateral' },
    { name: 'Rosca com Elástico', detail: '3×20 · Elástico médio · Em casa, sem equipamento' },
  ],
  'Encolhimento': [
    { name: 'Encolhimento na Máquina', detail: '4×15 · Se disponível · Mais estabilidade' },
    { name: 'Encolhimento com Barra', detail: '4×15 · 40lb · Pegada pronada ou supinada' },
    { name: 'Trapézio na Polia', detail: '4×15 · 25lb · Polia baixa, movimento de elevação' },
  ],
  'Facepull': [
    { name: 'Crucifixo Invertido com Halteres', detail: '3×15 · Leve · Ombro posterior, tronco apoiado' },
    { name: 'Crucifixo Invertido (Bent Over)', detail: '3×15 · 10lb cada · Posterior do ombro' },
    { name: 'Facepull com Elástico', detail: '3×20 · Elástico médio · Mesma função, em casa' },
  ],
  'Prancha Lateral': [
    { name: 'Abdominal Oblíquo Cruzado', detail: '3×20 · Corporal · Cotovelo ao joelho oposto' },
    { name: 'Toque no Calcanhar', detail: '3×20 · Corporal · Deitado, flexão lateral' },
    { name: 'Russian Twist', detail: '3×20 · Corporal ou 10lb · Rotação de tronco sentado' },
  ],
  'Supino Reto': [
    { name: 'Supino com Halteres', detail: '3×12 · 25lb cada · Mais amplitude que a barra' },
    { name: 'Crucifixo Reto com Halteres', detail: '3×15 · 12lb cada · Sem banco inclinado' },
    { name: 'Peck Deck', detail: '3×15 · 45lb · Máquina de crucifixo' },
    { name: 'Flexão de Braço', detail: '3×máximo · Corporal · Sem equipamento' },
  ],
  'Rosca Martelo': [
    { name: 'Rosca Direta com Barra EZ', detail: '3×12 · 30lb · Menos stress no pulso' },
    { name: 'Rosca Inversa', detail: '3×12 · 15lb · Pronada, ativa braquiorradial' },
    { name: 'Rosca Martelo na Polia com Corda', detail: '3×15 · 25lb · Tensão constante' },
  ],
  'Tríceps Testa': [
    { name: 'Tríceps no Cabo com Barra Reta', detail: '3×12 · 25lb · Cabeça longa do tríceps' },
    { name: 'Dips entre Bancos', detail: '3×máximo · Corporal · Joelhos dobrados, sem impacto' },
    { name: 'Tríceps Francês com Halter', detail: '3×12 · 20lb · Sentado, acima da cabeça' },
  ],
  'Rosca Scott': [
    { name: 'Rosca Concentrada no Banco', detail: '3×12 · 15lb · Mesmo isolamento do bíceps' },
    { name: 'Rosca na Polia (ambos os lados)', detail: '3×12 · 15lb · Tensão constante' },
    { name: 'Rosca Scott com Halter', detail: '3×12 cada · 15lb · No banco inclinado, unilateral' },
  ],
  'Cadeira Abdominal': [
    { name: 'Abdominal no Solo (Crunch)', detail: '3×25 · Corporal · Mãos atrás da cabeça leve' },
    { name: 'Abdominal com Haltere', detail: '3×15 · 10lb · Seguro no peito' },
  ],
  'Caminhada Inclinada': [
    { name: 'Bicicleta Ergométrica', detail: '35 min · Resistência 6 · Sem impacto · Ótimo para joelho' },
    { name: 'Elíptico', detail: '30 min · Nível 5 · Cardio de baixo impacto' },
    { name: 'Remo Ergométrico (se disponível)', detail: '20 min · Nível 4 · Full body, sem joelho' },
  ],
  'Bicicleta': [
    { name: 'Caminhada Inclinada', detail: '30 min · Vel 3.0 · Incl 8% · Esteira' },
    { name: 'Elíptico', detail: '30 min · Nível 5 · Zero impacto' },
  ],
  'Mobilidade de Quadril': [
    { name: 'Alongamento do Piriforme', detail: '2×30s cada lado · Deitado · Ótimo para quadril' },
    { name: 'Gato-Vaca (Cat-Cow)', detail: '2×10 · Mobilidade lombar e quadril' },
  ],
  'Elevação de Panturrilha': [
    { name: 'Panturrilha Sentado', detail: '3×20 · 25lb no joelho · Sem apoio em pé' },
    { name: 'Panturrilha na Leg Press', detail: '3×20 · 60lb · Se máquina disponível' },
  ],
  'Agachamento Smith': [
    { name: 'Leg Press Horizontal', detail: '3×15–20 · 60–80 lb · Zero impacto nos joelhos · Amplitude 90°' },
    { name: 'Cadeira Extensora', detail: '3×15–20 · 40 lb · Isolamento do quadríceps · Amplitude controlada' },
    { name: 'Afundo Estático com Halter', detail: '3×15 cada · 10 lb cada · Pé da frente fixo · Sem avanço' },
  ],
  'Stiff': [
    { name: 'Mesa Flexora (Máquina)', detail: '3×15–20 · 30 lb · Isquiotibial isolado · Zero stress no joelho' },
    { name: 'Cadeira Flexora', detail: '3×15–20 · 35 lb · Mais seguro para joelhos' },
    { name: 'Elevação Pélvica', detail: '3×20 · Corporal ou 25 lb no quadril · Ativa glúteo e posterior' },
  ],
  'Máquina Flexora': [
    { name: 'Mesa Flexora (deitado)', detail: '3×15–20 · 30 lb · Mesmo músculo, posição diferente' },
    { name: 'Cadeira Flexora', detail: '3×15–20 · 35 lb · Se flexora em pé estiver ocupada' },
  ],
  'Máquina Extensora': [
    { name: 'Leg Press Horizontal', detail: '3×15–20 · 60 lb · Quadríceps sem stress no joelho' },
    { name: 'Agachamento Parcial com Halter', detail: '3×15 · 15 lb cada · Amplitude 45°' },
  ],
  'Máquina Abdutora': [
    { name: 'Elevação Lateral de Perna (deitado)', detail: '3×20 cada · Corporal · Glúteo médio sem impacto' },
    { name: 'Monster Walk com Elástico', detail: '3×15 passos · Elástico leve · Sem impacto' },
  ],
  'Máquina Adutora': [
    { name: 'Adução com Elástico (deitado)', detail: '3×20 · Elástico leve · Zero impacto' },
    { name: 'Plie Parcial', detail: '3×15 · Corporal · Pés bem abertos · Amplitude mínima' },
  ],
  'Abdominal Supra': [
    { name: 'Crunch no Cabo (Polia Alta)', detail: '3×15–20 · 20 lb · Mesmo padrão' },
    { name: 'Crunch com Halter no peito', detail: '3×15 · 10 lb · Mais resistência' },
  ],
  'Abdominal Infra': [
    { name: 'Elevação de Pernas (deitado)', detail: '3×15 · Corporal · Joelhos levemente dobrados' },
    { name: 'Canivete', detail: '3×12 · Corporal · Sobe pernas e tronco juntos' },
  ],
  'Abdominal Oblíquo': [
    { name: 'Toque no Calcanhar', detail: '3×20 · Corporal · Deitado, flexão lateral alternada' },
    { name: 'Russian Twist', detail: '3×20 · 10 lb · Sentado, girar o tronco' },
  ],
  'Panturrilha no Leg': [
    { name: 'Panturrilha em Pé na Parede', detail: '3×20 · Corporal · Apoio na parede · Amplitude total' },
    { name: 'Panturrilha Sentado com Halter', detail: '3×20 · 25 lb no joelho · Sóleus + panturrilha' },
  ],
  'Crucifixo Inclinado': [
    { name: 'Peck Deck (Máquina Crucifixo)', detail: '3×15–20 · 40 lb · Mesmo padrão de movimento' },
    { name: 'Crossover na Polia Alta', detail: '3×15 · 15 lb cada · Se disponível' },
  ],
  'Desenvolvimento Máquina': [
    { name: 'Desenvolvimento com Halteres (sentado)', detail: '3×15 · 15 lb cada · Sem arquear lombar' },
    { name: 'Arnold Press', detail: '3×12 · 12 lb cada · Mais ativação do deltóide' },
  ],
  'Rosca Alternada': [
    { name: 'Rosca Concentrada', detail: '3×12 cada · 15 lb · Cotovelo no joelho · Isolamento total' },
    { name: 'Rosca na Polia Baixa', detail: '3×12 · 20 lb · Tensão constante no bíceps' },
  ],
  'Tríceps Testa': [
    { name: 'Tríceps no Cabo com Barra Reta', detail: '3×12 · 25 lb · Cabeça longa do tríceps' },
    { name: 'Dips entre Bancos', detail: '3×máximo · Corporal · Joelhos dobrados, sem impacto' },
  ],
  'Remada Baixa com Triângulo': [
    { name: 'Remada com Halter 1 Braço', detail: '3×12 cada · 30 lb · Apoiado no banco' },
    { name: 'Remada Curvada com Halteres', detail: '3×12 · 20 lb cada · Sem máquina' },
  ],
};

let _altContext = null; // {type, i, exName} de quem abriu a lista de alternativas

function openAlternatives(exName, type, i) {
  const list = document.getElementById('alt-list');
  setEl('alt-title', 'SUBSTITUIR EXERCÍCIO');
  setEl('alt-desc', `Substituições para: <strong style="color:var(--gold)">${esc(exName)}</strong>`);

  const canSubstitute = (typeof type !== 'undefined' && typeof i !== 'undefined');
  _altContext = {type, i, exName, canSubstitute};

  // Alternativas: primeiro o pool do grupo muscular (~10), fallback no mapa antigo
  const muscle = muscleOf(exName);
  let allAlts = null;
  if(muscle && MUSCLE_ALTS[muscle]){
    allAlts = MUSCLE_ALTS[muscle].filter(a => a.name.toLowerCase() !== exName.toLowerCase());
  } else {
    const key = Object.keys(ALTERNATIVES).find(k => exName.includes(k));
    allAlts = key ? ALTERNATIVES[key] : null;
  }
  // remove exercícios marcados como "não tenho acesso"
  const unavailable = D.unavailable || [];
  const avail = (allAlts||[]).filter(a => !unavailable.includes(a.name));
  const hiddenCount = (allAlts||[]).length - avail.length;
  // limitações do perfil tiram o que está bloqueado; o resto vem do menor para o maior risco,
  // marcado como regressão (mais fácil ou mais seguro), equivalente ou progressão
  const ranked = rankAlternatives(exName, avail, D);
  const alts = ranked.map(x => x.alt);
  const blockedCount = avail.length - alts.length;
  const KIND_LBL = { regressao:'regressão', equivalente:'equivalente', progressao:'progressão' };

  let html = '';

  // Se já está substituído, oferece voltar ao original
  if(canSubstitute && (D.exSub||{})[type+'_'+i]){
    html += `<div style="background:var(--gold-bg);border:1px solid rgba(201,169,110,.3);border-radius:var(--rs);padding:14px;display:flex;align-items:center;justify-content:space-between;gap:10px">
      <div style="font-size:13px;color:var(--mid);flex:1">Este exercício está substituído.</div>
      <button onclick="revertExercise()" style="padding:8px 12px;background:var(--s1);border:1px solid var(--bdr);border-radius:6px;color:var(--gold);font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap">↩ Voltar ao original</button>
    </div>`;
  }

  if(!alts||!alts.length){
    html += `<div style="font-size:14px;color:var(--mid);padding:10px 0">${esc(lang==='pt'?'Nenhuma alternativa disponível. Pergunte ao seu personal trainer IA na aba do treino.':'No alternatives available.')}</div>`;
  } else {
    html += alts.map((a,ai)=>{
      const ytUrl = 'https://www.youtube.com/results?search_query='+encodeURIComponent(a.name+' execução técnica');
      return `<div style="background:var(--s2);border:1px solid var(--bdr);border-radius:var(--rs);padding:14px">
        <div style="font-size:15px;font-weight:700;color:var(--text);margin-bottom:4px">${esc(a.name)}<span class="alt-kind ${esc(ranked[ai].kind)}">${esc(KIND_LBL[ranked[ai].kind])}</span></div>
        <div style="font-size:13px;color:var(--mid);margin-bottom:10px">${esc(a.detail)}</div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <a href="${esc(ytUrl)}" target="_blank" style="padding:8px 11px;background:var(--s1);border:1px solid var(--bdr);border-radius:6px;color:var(--text);font-size:12px;font-weight:700;cursor:pointer;text-decoration:none;display:flex;align-items:center;gap:5px">▶ Vídeo</a>
          <button onclick="markUnavailable(${jsArg(a.name)})" style="padding:8px 11px;background:var(--s1);border:1px solid var(--bdr);border-radius:6px;color:var(--dim);font-size:12px;font-weight:600;cursor:pointer">🚫 Não tenho</button>
          ${canSubstitute?`<button onclick="substituteExercise(${jsVal(ai)})" style="padding:8px 14px;background:var(--gold);border:none;border-radius:6px;color:var(--gold-ink);font-size:12px;font-weight:700;cursor:pointer;margin-left:auto">SUBSTITUIR</button>`:''}
        </div>
      </div>`;
    }).join('');
  }
  if(hiddenCount>0){
    html += `<div style="text-align:center;padding:6px"><span onclick="restoreUnavailable()" style="font-size:12px;color:var(--dim);cursor:pointer;text-decoration:underline">${esc(hiddenCount)} exercício(s) oculto(s) — restaurar todos</span></div>`;
  }
  if(blockedCount>0){
    const lim = limitsOf(D).map(id=>LIMIT_LABELS[id]).join(', ');
    html += `<div style="font-size:12px;color:var(--dim);padding:6px 2px;line-height:1.5">${esc(blockedCount)} opção(ões) fora da lista por causa do seu perfil (${esc(lim)}).</div>`;
  }
  // guarda os alts atuais (filtrados) pra o substituteExercise
  _altContext && (_altContext.alts = alts || []);
  list.innerHTML = html;
  openSheet('alt-ov');
}

function markUnavailable(name){
  if(!D.unavailable) D.unavailable = [];
  if(!D.unavailable.includes(name)) D.unavailable.push(name);
  save();
  track('exercise_marked_unavailable', {name});
  toast('"'+name+'" não será mais recomendado');
  // re-renderiza a lista de alternativas
  if(_altContext) openAlternatives(_altContext.exName, _altContext.type, _altContext.i);
}

function restoreUnavailable(){
  D.unavailable = [];
  save();
  toast('Exercícios restaurados ✓');
  if(_altContext) openAlternatives(_altContext.exName, _altContext.type, _altContext.i);
}

function substituteExercise(altIdx){
  if(!_altContext || !_altContext.alts || !_altContext.alts[altIdx]) return;
  const a = _altContext.alts[altIdx];
  if(!D.exSub) D.exSub = {};
  D.exSub[_altContext.type+'_'+_altContext.i] = { name:a.name, detail:a.detail };
  save();
  track('exercise_substituted', {to:a.name});
  closeSheet('alt-ov');
  toast('Exercício substituído por: '+a.name);
  if(_altContext.type === 'wo') buildWorkoutUI();
  else if(_altContext.type === 'cu'){ renderCustomPlan(); if(typeof renderQuickWorkout==='function') renderQuickWorkout(); }
}

function revertExercise(){
  if(!_altContext || !D.exSub) return;
  delete D.exSub[_altContext.type+'_'+_altContext.i];
  save();
  closeSheet('alt-ov');
  toast('Voltou ao exercício original ✓');
  if(_altContext.type === 'wo') buildWorkoutUI();
  else if(_altContext.type === 'cu'){ renderCustomPlan(); if(typeof renderQuickWorkout==='function') renderQuickWorkout(); }
}
