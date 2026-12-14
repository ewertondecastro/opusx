# Opus X

App de treino, stamina e nutrição. PWA estático (HTML, CSS e JavaScript sem build), hospedado no GitHub Pages.

Endereço oficial: <https://ewertondecastro.com/opusx/>
Origem (onde os arquivos ficam): <https://ewertondecastro.github.io/opusx/>

Quem abre a origem no navegador é levado para o endereço oficial (`core/moved.js`). Se o aparelho
tem dados guardados na origem, o app mostra um aviso para fazer o backup antes, em vez de redirecionar.
Para ficar na origem sem aviso: `?ficar=1`.

O endereço oficial é um Worker da Cloudflare (`cloudflare/worker.js`) montado na rota
`ewertondecastro.com/opusx*`, que busca os arquivos do GitHub Pages. O Worker só muda quando o
`worker.js` muda:

```bash
cd cloudflare && npx -y wrangler@4 deploy
```

## Backup na nuvem

`/opusx/api/backup` é atendido pelo mesmo Worker (`cloudflare/backup.mjs`) e guarda os dados no D1
(`opusx-backup`). A conta vem do token de login do Firebase, conferido no servidor. Cada gravação é
uma versão: ficam as 10 últimas e a última de cada dia, por 30 dias com uso. Limites: 1,9 MB por
backup e 30 contas. As fotos não entram.

Mudou o banco? Crie um arquivo em `cloudflare/migrations/` e rode, antes do `deploy`:

```bash
cd cloudflare && npx -y wrangler@4 d1 migrations apply opusx-backup --remote
```

O backup antigo, em Gist do GitHub, só é lido uma vez por aparelho que tenha o token. Nada é gravado
nem apagado lá.

## Estrutura

| Pasta | O que tem |
|---|---|
| `index.html` | marcação das telas e a ordem de carga dos scripts |
| `css/` | estilos |
| `data/` | conteúdo: planos de treino e nutrição, alternativas de exercício, biblioteca de estudo |
| `core/` | estado, datas, migração de schema, sync, backup, privacidade, IA, progressão |
| `ui/` | uma tela ou componente por arquivo |
| `tests/` | suíte automatizada (`node:test` + jsdom, sem rede) |
| `docs/REFACTOR-V2.md` | diário da refatoração v2, com o que foi feito e o que foi testado |

Os scripts são clássicos (sem módulos, sem bundler), então o app abre direto de um servidor de arquivos.

## Testes

```bash
npm install
```

```bash
npm test
```

O GitHub Actions (`.github/workflows/test.yml`) roda a mesma suíte em todo pull request.

## Publicar

A `main` é o que está no ar. Ela só muda por merge de pull request com os testes verdes.
Não existe mais auto-push.

```bash
./scripts/release.sh "o que mudou"
```

O script recusa rodar na `main`, roda os testes, atualiza a versão e faz o commit na branch atual.
Ele não dá push. O push da branch e o pull request são passos manuais.

## Como funciona o auto-update

1. O `index.html` tem uma `<meta name="app-version">` com timestamp.
2. Quando o app abre no celular, ele busca o `index.html` mais recente do GitHub e compara as versões.
3. Se a versão remota mudou, um banner aparece pedindo pra atualizar.
4. Ao clicar **Atualizar**, o cache é limpo e a página recarrega na versão nova.

A meta é atualizada pelo `scripts/release.sh` a cada versão.
