# 계획 색인

| 계획 | 제목 | 종류 | 결과 | 닫은 때 | 바뀐 동작 |
|---|---|---|---|---|---|
| P001 | Expo 앱 뼈대와 한국어 어절 줄바꿈 검증 화면 | feature | 끝남 | 2026-12-20 | app/에 Expo 앱 뼈대와 한국어 줄바꿈 검증 화면이 생겼다. toDisplayText가 한글이 든 어절의 글자 사이에 U+2060을 넣어, Skia 문단이 공백에서만 줄을 바꾼다. |
| P003 | 템플릿 JSON 모델과 AI 슬롯 채우기 흐름 | feature | 끝남 | 2026-12-18 | app/src/template/에 템플릿 타입과 슬롯 순수 함수, 예시 템플릿과 브리프, 사진 후보가 생겼다. app/scripts/fill-slots.ts가 프롬프트를 만들고 Claude Code CLI로 fills를 받아 검증한 뒤 채운 템플릿을 output/P003/run-<번호>/에 쓴다. |
