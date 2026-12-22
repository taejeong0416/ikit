#!/bin/bash
# 구독 토큰을 화면에 보이지 않게 받아 .env에 넣고 시험한다
set -euo pipefail
cd "$(dirname "$0")"
read -rsp '토큰을 붙여 넣고 Enter: ' token
echo
token="${token//[[:space:]]/}"
[[ "$token" == sk-ant-oat* ]] || { echo '토큰이 sk-ant-oat로 시작하지 않는다. 다시 실행한다.'; exit 1; }
umask 077
{ grep -v '^CLAUDE_CODE_OAUTH_TOKEN=' .env; printf 'CLAUDE_CODE_OAUTH_TOKEN=%s\n' "$token"; } > .env.new
mv .env.new .env
docker compose up -d --force-recreate
docker compose exec -T relay claude -p '확인이라고만 답해' < /dev/null
