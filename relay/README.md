# Claude 중계 서버

앱의 AI 요청을 Claude Code에 넘기고, 정해 둔 형식의 답을 돌려준다. 본인 휴대폰에서 시험하는 용도이며 본인의 Claude 구독을 쓴다. 다른 사람이 쓰게 할 때는 API 키로 바꾼다.

## 동작

| 주소 | 하는 일 |
|---|---|
| `POST /chat` | 편집기 채팅을 편집 명령으로 바꾼다 |
| `POST /assistant` | 비서의 답과 답장, 대본, 주제, 협찬 카드를 쓴다 |
| `POST /caption` | 릴스의 캡션을 쓴다 |
| `POST /replies` | 댓글을 나누고 답장을 쓴다 |
| `POST /wiki` | 보낸 글이나 크리에이터의 말을 보고 비서의 기억에서 고칠 줄을 알려 준다 |
| `GET /health` | 서버가 떠 있는지 알려 준다 |

- `POST` 요청은 `Authorization: Bearer <RELAY_KEY>`가 맞아야 받는다. 본문은 64KB까지, 동시 요청은 두 개까지 받는다.
- 비서, 캡션, 댓글 답장 요청에는 비서의 기억에서 그 부탁에 필요한 줄만 `me`로 함께 온다. 줄은 "m3: 글"처럼 id가 붙어 있고, 비서와 캡션은 참고한 줄의 id를 `used`로 돌려준다. 적거나 쌓은 것이 없으면 오지 않는다.
- 위키 요청(`/wiki`)에는 앱이 고른 문서의 줄과 새 원본, 같은 종류로 전에 보낸 글 세 개까지만 온다. 받은 제안의 글은 오지 않는다. 돌려준 답은 앱의 app/src/data/wiki.ts가 검사하고 맞는 것만 적용한다.
- Claude Code는 도구 없이 실행하고, 답은 prompt.mjs에 요청마다 정한 형식으로만 받는다.

`me`의 칸은 아래와 같다.

| 칸 | 내용 | 오는 때 |
|---|---|---|
| self | 나에 대해 | 언제나 |
| habit | 같은 종류의 글을 고친 버릇 | 답장과 캡션을 쓸 때 |
| sent | 같은 종류로 전에 보낸 글 두 개까지. 브랜드, 금액, 날짜는 가려져 있다 | 답장과 캡션을 쓸 때 |
| brands | 그 브랜드와 있었던 일 | 협찬에서 연 대화이거나 이름을 말했을 때 |
| rules | 협찬 기준 | 제안과 협찬을 이야기할 때 |
| refs | 레퍼런스의 메모 | 주제와 대본을 쓸 때 |

## 환경 변수

`.env`에 두고 git에 올리지 않는다.

| 이름 | 내용 |
|---|---|
| RELAY_KEY | 앱과 서버가 함께 쓰는 암호. 24자 이상이며 app/.env.local의 EXPO_PUBLIC_CHAT_KEY와 같다 |
| CLAUDE_CODE_OAUTH_TOKEN | `claude setup-token`으로 만든 구독 토큰 |
| CLAUDE_MODEL | 쓸 모델. 비우면 claude-haiku-5-5을 쓴다 |

앱에 넣은 암호는 APK를 뜯으면 볼 수 있으므로 APK를 다른 사람에게 주지 않는다.

## 서버에 올리기

오라클 서버의 `/opt/ikit`에 둔다. 서버에 접속하는 방법은 이 PC의 `~/.claude/reference/oracle-server.md`에 있다.

1. `df -h /`로 디스크가 2GB 넘게 남았는지 확인한다. 이미지는 750MB다.
2. 이 폴더의 파일과 `.env`를 `/opt/ikit`에 복사한다.
3. `/opt/ikit`에서 `docker compose build`를 실행한다.
4. `./set-token.sh`를 실행하고 구독 토큰을 붙여 넣는다. 컨테이너가 다시 뜨고 Claude가 "확인"이라고 답하면 된다.
5. 마지미 Caddy의 Caddyfile 끝에 아래 블록을 더하고 다시 읽힌다. 다른 서비스의 블록이 함께 있으므로 파일을 통째로 바꾸지 않는다.

```
ikit.168.138.36.235.sslip.io {
	reverse_proxy ikit-relay:8787
}
```

## 확인

- 서버 검사: `node --test relay/server.test.mjs`
- 이 PC의 구독으로 실제 요청 시험: `node relay/try.mjs`
- 이력을 보내는 세 방식 견주기: `node relay/compare.mjs`. 요청을 48번 보낸다. 끝에 부탁이나 방식의 이름을 붙이면 그것만 한다
- 서버의 구독으로 실제 요청 시험: `/opt/ikit`에서 `docker compose exec relay node try.mjs`
- 한 가지만 시험할 때는 끝에 `chat`, `assistant`, `caption`, `replies`, `wiki`, `이력` 가운데 하나를 붙인다
