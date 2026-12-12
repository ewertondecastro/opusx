# OpusX v2 — diário da refatoração

Branch: `refactor/opusx-v2`. Nada vai para a `main` sem aprovação.
Testes: `npm test` (node:test + jsdom, sem rede).

Legenda: [x] feito e testado · [~] parcial (ver nota) · [ ] pendente

## Fase 0 — fundação
- [x] Branch separada; auto-push removido (`scripts/auto-push.sh`, `install-auto-push.sh`) e trocado por `scripts/release.sh` (testa, atualiza a versão, commita na branch; nunca dá push)
- [x] Divisão mecânica do `index.html` (13.730 linhas) em `css/`, `data/`, `core/`, `ui/`, `legacy/` (conteúdo idêntico)
- [x] Harness de testes (`tests/harness.js`) e workflow `.github/workflows/test.yml`

## Fase 1 — dados, persistência, sync, segurança

### 1. Integridade dos treinos
- [x] `D.exChecked` e `D.seriesData` pertencem a um dia (`D.exDay`); `rollDay()` limpa quando deixam de ser de hoje, com 3 h de tolerância para treino que cruza a meia-noite
- [x] `woSeriesDone` idempotente: `recordExerciseDone` grava uma entrada por (dia, exercício) em `loadHistory`, `loadByName`, `volumeLog`, `loadTrend`, `prByName`, `progLog`
- [x] Desmarcar uma série desfaz o concluído do exercício e o registro do dia (`undoExerciseDone`, `unregisterSetStats`, `unrecordProgression`, `unrecordLoadByName`)
- [x] Poda: `seriesData`/`exChecked` zeram por dia; mapas por data têm prazo (`KEEP_DAYS` em `core/schema.js`)

### 2. Integridade da nutrição
- [x] `D.mealChecked[YYYY-MM-DD][chave] = {kcal, prot}`; o total do dia é a soma do que está marcado
- [x] `renderNutDay` não grava nada nem chama `save()`
- [x] `renderNutHistory` mostra consumo real por dia (`nutritionDays`, `consumedOn`)

### 3. Sync
- [x] `pullFromGist` grava na chave do usuário (`_persist`), nunca em `apex_v2`
- [x] Boot: `load()` → pull → `checkDayRollover()` (`core/boot.js`)
- [x] Merge por registro/timestamp com lápides de exclusão (`core/merge.js`); push sempre puxa e junta antes de gravar
- [x] Pull ao voltar para o app (`visibilitychange`/`focus`/`pageshow`), a cada 5 min e ao voltar a internet
- [x] Mostra qual aparelho gravou por último (`deviceInfo`, `lastSyncInfo`, barra de backup na Home)

### 4. Persistência, backup, reset
- [x] `save()`/`load()` nunca lançam; JSON corrompido é guardado em `<chave>_corrupt`; cota estourada vira aviso (`saveFailed()`)
- [x] Backup versionado sem segredos, com fotos e preferências (`buildBackup`)
- [x] Importar e restaurar da nuvem: validação, prévia, "mesclar" ou "substituir tudo", input limpo
- [x] `resetApp` → `wipeAllData`: todas as chaves `apex_`/`opx_`, IndexedDB de fotos, caches e `signOut`

### 5. Datas, cálculos, código quebrado
- [x] `TODAY` é getter dinâmico em ISO; `checkDayRollover()` a cada minuto e ao voltar ao app
- [x] Migração `schemaVersion` 1→2 converte todas as datas `toDateString` para ISO (valores e chaves)
- [x] Meta com data configurável (`D.goal`, padrão `2027-07-31`), sem título nem números fixos; `goalDaysLeft()`
- [x] Semana ISO real em `isoWeekKey`/`weekStartISO` (o `getCurrentWeekKey` antigo saiu junto com o Opus 15)
- [x] `secaAiQuick`/`sendSecaMsg`: removidos com o modo legado Opus 15 (`legacy/opus15.js`, `pg-seca`); o código está no git em `3b65b0e`
- [x] Código morto: `D.log`, `nav-hi-l`
- [x] `?nova`: limpa caches e a soneca de atualização e sai da URL; não apaga dados (`handleUrlFlags`)

### 6. Segurança e privacidade
- [x] Escape contextual em todo HTML montado pelo app: `esc()` em texto e atributo, `jsArg()`/`jsVal()`/`jsJson()` em handler inline, `mdToHtml()` para resposta de IA (auditoria em `tools/escape-audit.py`)
- [x] `onclick` com apóstrofo (`openAlternatives` e afins) passa o nome inteiro, sem cortar caracteres
- [x] Consentimento explícito por destino (`core/privacy.js`): IA (Anthropic), backup (Gist) e estatísticas (PostHog). Sem o sim, nada sai do aparelho. Perfil → Privacidade liga e desliga
- [x] Telemetria desligada por padrão: o script do PostHog só é carregado depois do sim; sem `identify`, sem e-mail, sem pageview, sem autocapture; só passam `kind`, `complete`, `onboarded`, `stop`
- [x] Um único ponto de saída para a IA (`core/ai.js`, `askClaude`): checa `res.ok`, traduz 401/402/403/404/413/429/529/5xx, falha de rede, tempo esgotado, recusa e resposta cortada em mensagens claras
- [x] Prompts sem nome nem e-mail (`userProfileText`)
- [x] Modelo e texto de custo saem das mesmas constantes (`AI_MODEL`, `AI_PRICE_USD_PER_MTOK`, `aiCostNote`); nenhum preço escrito à mão no HTML
- [~] Modelo trocado de `claude-opus-4-5` (sai do ar em 22/01/2027) para `claude-opus-5-5`. Testado com a API simulada; **não foi testado com chave real** (eu não tenho nem peço a chave). Conferir uma mensagem no coach antes do merge
- [x] Token do Gist nunca aparece em aviso (nem prefixo)
- [x] Cadastro usa `autocomplete="new-password"`; entrar usa `current-password`

## Fase 2 — saúde, treino, stamina, nutrição e jejum

### 1. Nutrição (`core/nutrition.js`, `data/nutrition-plans.js`, `ui/nutrition.js`, `ui/weight.js`)
- [x] `estTargets` usa o sexo real do perfil (`normSex`) e o mesmo cálculo na Home e na Nutrição (`calcTargets(nutritionProfile())`)
- [x] Pisos seguros de calorias e proteína por sexo, peso e dias de treino (`safeFloors`); meta manual abaixo do piso é recusada com orientação para acompanhamento profissional; meta perigosa vinda de backup sobe para o mínimo
- [x] `NUT_PLANS` sem totais escritos à mão: refeição e dia são somados dos alimentos, e cada alimento fecha 4P+4C+9G = kcal. No original a refeição desviava até 56% da soma dos alimentos
- [x] Low Carb conferida por teste (menos de 100 g de carbo por dia)
- [x] Carnívora: plano gerado pela meta de calorias e proteína, fases corte e manutenção, guia de adaptação, prazo da fase, aviso de acompanhamento e exames
- [x] Opus 15 fora (arquivado na Fase 0) e a frase "compense na atividade física" não existe mais
- [x] 6-DAY CUT: data inicial escolhida (padrão hoje), plano anterior volta sozinho no boot e na virada do dia (`cutAutoFinish`), sem jejum (três refeições em 12 h), 5 dias de força com 1 de recuperação no meio, sono na meta do app (7 h)
- [x] Peso: média móvel de 7 dias no lugar de verde e vermelho, meta validada contra faixa de referência e ritmo de cerca de 1% por semana, rótulos de IMC neutros

### 2. Jejum em modo estudo (`core/limits.js`, `ui/fasting.js`, `data/academia-jejum.js`)
- [x] Biblioteca atribuída a Adriana Sant'Anna, marcada como material de estudo
- [x] Fora: todos os protocolos de doença ou condição clínica (ficaram os 6 roteiros por objetivo), doses de suplemento, raspagem de língua, aterramento, shot matinal
- [x] `useFasting = false` por padrão; `fastGate` libera a ativação a partir de `2027-02-01` (data editável) ou por ativação manual com confirmação; nada liga o jejum sozinho (onboarding, `rebuildFromGoal`, `autoSetupFromProfile`, cut)
- [x] Gestação bloqueia o cronômetro; condição cardíaca só com liberação médica declarada
- [x] Presets 20:4, OMAD e 36H removidos; personalizado até 16 h; zonas reescritas sem promessa de cetose ou autofagia
- [x] `TRAINER_SYSTEM`, `NUT_SYSTEM`, `COACH_SYSTEM` e `FAST_COACH_SYSTEM` com regras de segurança tiradas do perfil, sem diagnóstico nem prescrição
- [x] Preset 18:6 removido: o teto é 16 h em todo lugar (presets, personalizado, migração v3 para v4)

### 3. Treino, limitações e progressão
- [x] `rxDecide` (função pura em `core/progression.js`): retorno pós-pausa (mais de 14 dias reduz 10%, mais de 28 reduz 20%, mais de 56 reduz 30%, nunca sobe), igual depois de doença ou dor, RIR em 1 toque (RIR 0 ou dor nunca sobe carga), sessão parcial não sobe carga, teto de 20 séries por grupo na semana, semana leve por sinais de fadiga, kg e lb
- [x] Séries reais do exercício no lugar de `NSERIES = 3`; linha de série única (`seriesRowHTML`) com META separada do FEITO
- [x] Sessão parcial com motivo (dor, tempo, cansaço) em `logSession` e `logCustomSession`
- [x] Fora: `_progressionTip`, `progressionInsight`, `saveWoExLoad`, `_VOL_FOCO`
- [x] `ui/safety.js`: geradores passam por `guardExercises` (treino por músculo, IA, coach, plano semanal, Queima 60, cut); aviso com troca em 1 toque no que já estava salvo; aquecimento de 5 a 8 min; liberação profissional declarada
- [x] `buildAutoSchedule`: máximo 5 dias de força; `sanitizeSchedule` no plano semanal
- [x] `openAlternatives` ordenado por risco, com regressão, equivalente e progressão; remada alta fora do padrão; cues do pulldown e da elevação lateral corrigidas
- [x] Plano padrão (`data/workout-plan.js`): 3 dias de força (leg press, mesa flexora, hip thrust, panturrilha), 2 de Zona 2 e 2 de descanso. Nenhuma carga em número: a carga sai do motor. Cargas fixas em lb também saíram dos planos prontos e das alternativas
- [x] Stamina & Energia (`core/stamina.js`, `ui/stamina.js`): Zona 2 de 20 a 40 min só em dia sem força, sempre 1 dia de descanso total, sobe 5 min ao fechar 2 sessões na semana; condicionamento de baixo impacto é opcional e fica bloqueado sem liberação profissional
- [x] Seletor kg / lb visível (Treino e Perfil) ligado ao motor (`setLoadUnit`, `convertLoads`), com confirmação antes de converter o histórico
- [x] "BOM DIA, EWERTON" e o Spotify pessoal saíram do HTML; "poupar o joelho" segue o perfil

### 4. Aderência sem culpa (`core/adherence.js`, `ui/today.js`, `core/reminders.js`)
- [x] Um controle de estado do dia (dor, doente, dormi mal, em viagem) que leva à versão mínima (3 primeiros exercícios, 2 séries) ou ao descanso, sem registrar falha
- [x] "Hoje não dá?" com 3 saídas (versão mínima, trocar por exercício sem dor, descanso hoje) e os sinais de parada sempre visíveis
- [x] `_coachFallback` prioriza dor, lesão e tontura, com palavra inteira
- [x] Meta de sono única na tela (padrão 7 h, piso 7 h): 2 noites abaixo da meta ou prontidão "Fraco" tiram 1 série e travam aumento de carga; sono e dor entram nos relatórios
- [x] "Dias ativos nos últimos 7 dias" no lugar de streak e chama; checklist de biohacking e score diário fora; lembretes `.ics` opcionais, desligados por padrão, com TZID e UID estável
- [~] O score do Cut (`cutScore`) ficou como estava: é da tela do Cut, não da Home. Decidir se sai
- [x] Frases do topo da Home (`FRASES` em `data/motivation.js`): as 8 que cobravam ("A dor de não ter treinado fica", "Nunca pule segunda", "Seus filhos estão te observando") viraram frases curtas de retomada e ação pequena ("Hoje conta. Comece pelo primeiro bloco."). A lista `MOTIVATION`, de 12 frases de cobrança que nenhuma tela usava, saiu do código. Teste trava a volta desse tipo de frase

## Fase 3 — Modo Academia, timers, Home e Evolução
- [x] Modo Academia (`ui/gym.js`): 1 exercício por tela, última vez, meta do dia, barra da sessão, série em 1 toque que já inicia o descanso, RIR e dor em 1 toque, alvos de 44 px ou mais
- [x] Timers por relógio (`core/timers.js`): `Date.now()` + `visibilitychange`, um descanso por vez, aviso sonoro opcional pela Web Audio API, minutos parciais no cardio (inclusive atravessando a meia-noite)
- [x] Banner de atualização nunca aparece com treino ou cronômetro ativo (`core/updater.js`)
- [x] Home de 4 blocos (`ui/home-blocks.js`): estado do dia, ação de hoje com versão mínima, nutrição real de hoje, no máximo 2 hábitos. O resto fica recolhido em "Mais"
- [x] Painel de Evolução (`core/evolution.js`, `ui/evolution.js`): 1RM estimado por exercício (Epley), volume semanal por grupo com faixa de 10 a 20 e teto, Zona 2 por semana, peso com média de 7 dias e resumo da semana (o que funcionou, onde travou, 1 ajuste)

## Fase 4 — offline, responsividade e acessibilidade
- [x] `sw.js`: rede primeiro com cópia de reserva; navegação cai para o cache em 4 s; guarda shell, SDK de login e fontes; nunca intercepta POST, IA, sync, login, telemetria nem a checagem de versão (`?t=`). Registrado só em https ou localhost
- [x] Boot sem Firebase (`core/auth.js`): abre com a última conta deste aparelho (`opx_last_user`) depois de 4 s sem resposta; sem conta conhecida fica no login com aviso de sem conexão. PostHog só carrega com consentimento
- [x] Manifest com ícones `any` e `maskable` separados (`icons/maskable-*.png`, gerados por `scripts/make-icons-kettlebell.py`)
- [x] Viewport sem `user-scalable=no` nem `maximum-scale`; `viewport-fit=cover` e `env(safe-area-inset-*)`; `@media` de 700 px (2 colunas) e 1100 px (navegação lateral); `#coach-fab` abaixo das folhas (z-index 150); `scrollTo(0,0)` ao trocar de página
- [x] Navegação e controles como `<button>` com foco visível e `aria-*`; `prefers-reduced-motion`; nenhuma fonte de 11 px ou menos; `prompt`, `confirm` e `alert` nativos trocados por folhas (`ui/dialogs.js`); botão EN escondido (`OPUSX_EN_TOGGLE = false`) porque a tradução era parcial
- [~] Cerca de 40 `<div onclick>` em templates e 26 no `index.html` (contêineres com controles dentro) não viraram `<button>`: `ui/a11y.js` dá papel de botão, foco e Enter/Espaço a eles
- [x] Engrenagem (`.cfg-btn`): deixou de ficar presa na tela. Agora fica no topo da página e rola junto, então não passa mais por cima do conteúdo. A navegação não mudou

## Fase 5 — schema único e conferência
- [x] `core/session.js`: `normSession` (schema de sessão `v: 1`) para o plano padrão, o plano próprio e o treino rápido; as chaves de marcação continuam as mesmas, então nada marcado se perde
- [x] Estado v4 (`_migrate_3_to_4`); todo ponto de gravação passa por `makeSession` ou `normSession`, e o `save()` normaliza qualquer sessão fora do formato antes de gravar
- [x] 186 testes em 16 arquivos (`npm test`)
- [x] Conferência no navegador (375 x 812, 768 x 1024 e 1280 x 800) em Início, Treino, Modo Academia, Nutrição (Low Carb e Carnívora), Jejum em modo estudo, Evolução e Perfil, sem erro de console. Achados corrigidos: rótulos da navegação se atropelando, chips do estado do dia cortados, seletor kg/lb sem estilo, faixa semanal da stamina estourando, gráfico de Zona 2 em ordem invertida, "Última vez" mostrando a série recém-marcada, botões de enviar sem nome acessível e 14 campos sem rótulo

### Avisos
- O modelo da IA é `claude-haiku-4-5` (`AI_MODEL` em `core/ai.js`); não foi testado com chave real nesta branch
- O service worker precisa de 1 abertura com rede para guardar o app; só depois abre offline
- Offline, o app abre com a última conta usada neste aparelho; trocar de conta exige internet

## Pendências registradas em 11/12/2026 (decisão do Ewerton: não mexer agora)

- [ ] **Score do Cut** (`cutScore` em `ui/cut.js`): continua como estava. Junto com ele ficam as notas do dia seguinte que dependem do score ("Ontem rendeu pouco…") e o texto "Compensar é o que quebra o plano". Decidir se o score sai, muda de nome ou fica
- [ ] **`<div onclick>` restantes**: cerca de 40 em templates e 26 no `index.html` ainda não são `<button>`. Hoje `ui/a11y.js` dá papel de botão, foco e Enter/Espaço a eles. Falta trocar a marcação
- [ ] **Comportamento offline**: o service worker só funciona depois de 1 abertura com rede, e o cache é rede primeiro com cópia de reserva. Nada foi alterado
- [ ] **Troca de conta**: offline o app abre só com a última conta usada no aparelho; trocar de conta exige internet. Nada foi alterado
- [ ] Fora do pedido e também parado: 7 frases neutras antigas seguem na lista do topo da Home, o lema "Performance. Disciplina. Legado." segue na tela de entrada, e a engrenagem tem 38 px (abaixo dos 44 px dos outros alvos de toque)


## Bugs reproduzidos no código original (commit 3b65b0e)
Os testes de `tests/fase1-dados.test.js` foram escritos antes das correções e rodados contra o código original: 20 de 20 falharam. Os de `tests/fase1-seguranca.test.js` rodados contra o código antes do escape: 4 de 7 falharam (os outros 3 testam helpers novos).

| Bug | O que o teste viu no código original |
|---|---|
| Marcações de treino da semana passada | `D.exChecked` voltou com `seg_ex_0` e `wos_seg_ex_0_s0` marcados 7 dias depois |
| Desmarcar não desfaz o concluído | `D.exChecked[exKey]` continuou `true` depois de desmarcar a série |
| Remarcar duplica histórico | `loadHistory` e `volumeLog` com 2 entradas no mesmo dia |
| Refeição de ontem marcada hoje | 2 refeições com `.done` no dia seguinte |
| Render grava | `D.lastSavedAt` mudou só por chamar `renderNutDay()`; `nutritionHistory` recebeu o plano como consumido |
| Histórico de nutrição vazio | "Nenhum registro ainda" mesmo com comida registrada (filtro `h.logged`, que nunca é setado) |
| Pull na chave errada | estado da nuvem gravado em `apex_v2`, não em `apex_v2_u1` |
| Reset antes do pull | água e treino de ontem voltaram da nuvem depois do reset |
| Último a gravar ganha | o peso do dia 9 sumiu quando a nuvem (com o dia 8) era mais nova |
| JSON corrompido | `SyntaxError` no boot, `_appStarted` nunca completou os renders |
| Cota estourada | `save()` lançou `QuotaExceededError` |
| Chave no backup | `exportBackup` serializava `D` inteiro, com `apiKey` |
| Reset incompleto | sobraram `apex_last_sync_u1`, `opx_upd_snooze`, o banco `opusx-photos` e a sessão |
| `daysLeft = NaN` | `new Date('Thu Dec 10 2026T00:00:00')` é data inválida |
| `TODAY` congelado | constante calculada uma vez no carregamento |
| Handlers quebrados | `secaAiQuick`, `sendSecaMsg` sem definição |
| `?nova` | sem handler |

Achado extra: `photoDB()` abria duas conexões quando chamado em paralelo e uma vazava, o que bloqueia `deleteDatabase` no reset. Corrigido com promessa única.
