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
