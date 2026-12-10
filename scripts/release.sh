#!/usr/bin/env bash
# release.sh — prepara uma versão para revisão. Substitui o antigo auto-push.
#
# O que faz, nesta ordem:
#   1. recusa rodar na main (a main só muda por merge de pull request revisado)
#   2. roda a suíte de testes; se algo falhar, para aqui
#   3. atualiza a <meta name="app-version"> (é ela que avisa os aparelhos da versão nova)
#   4. faz o commit na branch atual
# O que NÃO faz: push, merge ou deploy. O push da branch e o pull request são passos seus.
#
# uso: ./scripts/release.sh ["mensagem do commit"]
set -euo pipefail
cd "$(dirname "$0")/.."

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" = "main" ] || [ "$BRANCH" = "master" ]; then
  echo "[release] você está na $BRANCH. Crie uma branch: git switch -c minha-mudanca" >&2
  exit 1
fi

echo "[release] rodando os testes…"
npm test

TS="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
sed -i '' -E "s|(<meta name=\"app-version\" content=\")[^\"]*(\">)|\1${TS}\2|" index.html
grep -q "content=\"${TS}\"" index.html || { echo "[release] não achei a meta app-version no index.html" >&2; exit 1; }

git add -A
if git diff --cached --quiet; then
  echo "[release] nada para commitar."
  exit 0
fi
git commit -m "${1:-versão $TS}"

echo
echo "[release] commit feito na branch $BRANCH (versão $TS). Nada foi enviado."
echo "[release] próximos passos, quando quiser:"
echo "    git push -u origin $BRANCH"
echo "    gh pr create --base main"
