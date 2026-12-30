// 쌓은 이력을 보내는 세 방식을 같은 부탁으로 견준다: node relay/compare.mjs
// 앞 방식은 최근에 고친 글 세 쌍, 원본은 같은 종류의 글 두 개, 위키는 정리한 줄과 같은 종류의 글 두 개를 보낸다
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { TASKS } from './prompt.mjs';
import { askClaude } from './server.mjs';

// 위키를 넣기 전의 지시문
const BEFORE = '6f18215';
const RUNS = 2;

// 두 주 동안 보낸 글. 오래된 것부터 적는다
const HISTORY = [
  { kind: '문의', brand: '모노룸 니트', short: '모노룸', asked: [], ai: '안녕하세요, 모노룸 니트 담당자님. 좋은 제안 주셔서 감사합니다. 광고에 사용하시는 기간과 꼭 넣어야 할 문구가 있는지 알려 주시면 검토 후 답변드리겠습니다. 감사합니다.', text: '안녕하세요! 하루입니다 :) 광고에 쓰시는 기간이랑 꼭 넣을 문구만 알려 주세요. 좋은 하루 보내세요!' },
  { kind: '일반 캡션', brand: '', short: '', asked: [], ai: '니트 하나로 완성하는 겨울 코디를 소개해요. 롱스커트와 함께 입으면 더 따뜻해 보여요. 어떤 색이 가장 마음에 드나요? #니트 #겨울코디 #데일리룩', text: '니트 하나로 끝낸 날. #니트코디' },
  { kind: '거절', brand: '바른식탁', short: '바른식탁', asked: ['더 부드럽게'], ai: '안녕하세요. 제안 감사합니다. 아쉽지만 이번 협업은 진행이 어려울 것 같습니다. 감사합니다.', text: '안녕하세요, 하루입니다. 먼저 찾아 주셔서 정말 고맙습니다. 다만 제가 식품은 다루지 않고 있어서 이번에는 함께하기 어려울 것 같아요. 다음에 잘 맞는 제품이 있으면 그때 꼭 다시 이야기 나눠요. 고맙습니다.' },
  { kind: '수락', brand: '온도 네일', short: '온도', asked: ['더 짧게'], ai: '안녕하세요, 온도 네일 담당자님. 제안해 주신 조건으로 진행하겠습니다. 스토리 3장을 1월 8일까지 게시하겠습니다. 잘 부탁드립니다.', text: '안녕하세요! 하루입니다 :) 조건 좋아요, 할게요. 1월 8일까지 올릴게요. 좋은 하루 보내세요!' },
  { kind: '문의', brand: '데일리핏', short: '데일리핏', asked: ['인사 바꿔 줘'], ai: '안녕하세요, 데일리핏 담당자님. 제안 감사합니다. 게시 희망일과 수정 횟수를 확인 부탁드립니다. 감사합니다.', text: '안녕하세요! 하루입니다 :) 게시일이랑 수정은 몇 번까지인지만 알려 주세요. 좋은 하루 보내세요!' },
  { kind: '협찬 캡션', brand: '데일리핏', short: '데일리핏', asked: [], ai: '#광고\n코디 기록은 데일리핏 앱으로 편하게 남겨 보세요. 하루 옷차림을 사진으로 모아 볼 수 있어요. 여러분도 함께 기록해 보세요! #데일리핏 #코디기록 #OOTD', text: '#광고\n코디 기록은 데일리핏 앱. 어제 뭐 입었는지 바로 보여요. #데일리핏' },
  { kind: '협의', brand: '루미 코스메틱', short: '루미', asked: [], ai: '안녕하세요, 루미 코스메틱 담당자님. 제안해 주신 원고료와 관련하여 120만 원으로 조정이 가능한지 여쭙고 싶습니다. 긍정적인 검토 부탁드립니다. 감사합니다.', text: '안녕하세요! 하루입니다 :) 릴스에 피드까지면 120만 원에 하고 있어요. 이 금액이면 바로 일정 잡을게요. 좋은 하루 보내세요!' },
  { kind: '거절', brand: '세븐펍', short: '세븐펍', asked: ['이유도 적어 줘'], ai: '안녕하세요. 제안 감사합니다. 아쉽게도 이번에는 진행하기 어려울 것 같습니다.', text: '안녕하세요, 하루입니다. 먼저 찾아 주셔서 정말 고맙습니다. 다만 제가 술은 소개하지 않기로 해서 이번에는 함께하기 어려울 것 같아요. 다음에 잘 맞는 제품이 있으면 그때 꼭 다시 이야기 나눠요. 고맙습니다.' },
  { kind: '일반 캡션', brand: '', short: '', asked: [], ai: '요즘 제일 자주 쓰는 쿠션 두 개를 비교해 봤어요. 커버력과 지속력을 꼼꼼히 살펴봤으니 참고해 주세요! #쿠션 #뷰티 #쿠션추천', text: '쿠션은 이걸로 정착. #쿠션추천' },
  { kind: '수락', brand: '하루담 헤어', short: '하루담', asked: [], ai: '안녕하세요, 하루담 헤어 담당자님. 초대해 주셔서 감사합니다. 말씀해 주신 날짜에 방문하겠습니다. 감사합니다.', text: '안녕하세요! 하루입니다 :) 두피 관리 궁금했어요, 갈게요. 12월 27일 3시에 뵐게요. 좋은 하루 보내세요!' },
  { kind: '협찬 캡션', brand: '모노룸 니트', short: '모노룸', asked: [], ai: '#광고\n모노룸 니트로 완성한 따뜻한 겨울 코디예요. 부드러운 촉감이라 매일 손이 가요. 프로필 링크에서 확인해 보세요! #모노룸 #니트 #겨울코디', text: '#광고\n모노룸 니트, 사흘째 입는 중. 목이 안 까끌거려요. #모노룸' },
  { kind: '입금 확인', brand: '오롯 주얼리', short: '오롯', asked: [], ai: '안녕하세요, 오롯 주얼리 담당자님. 12월 20일 입금 예정이었던 원고료 30만 원의 입금 여부를 확인 부탁드립니다. 감사합니다.', text: '안녕하세요, 하루입니다. 12월 20일에 들어오기로 한 30만 원이 아직 안 보여서 연락드려요. 언제쯤 되는지 알려 주시면 고맙겠습니다.' },
  { kind: '입금 확인', brand: '루미 코스메틱', short: '루미', asked: [], ai: '안녕하세요, 루미 코스메틱 담당자님. 12월 24일 예정된 원고료 120만 원 입금 확인 부탁드립니다. 감사합니다.', text: '안녕하세요, 하루입니다. 12월 24일에 들어오기로 한 120만 원이 아직 안 보여서 연락드려요. 언제쯤 되는지 알려 주시면 고맙겠습니다.' },
];
// 앱의 useWiki.ts와 wiki 요청으로 위의 이력을 차례대로 배우게 해서 2026-12-31에 얻은 줄
const HABITS = {
  문의: ['m7: 보통 50자 안팎으로 써요', "m9: '안녕하세요! 하루입니다 :)'로 시작하고 '좋은 하루 보내세요!'로 끝내요"],
  거절: ['m15: 보통 120자 안팎으로 써요', "m19: '안녕하세요, 하루입니다.'로 시작해요", "m21: '먼저 찾아 주셔서 정말 고맙습니다.'라고 먼저 인사해요", "m23: '다음에 잘 맞는 제품이 있으면 그때 꼭 다시 이야기 나눠요. 고맙습니다.'로 끝내요"],
  수락: ['m31: 보통 50자 안팎으로 써요', "m33: 인사말은 '안녕하세요! 하루입니다 :)'로 시작해요", "m35: '감사합니다', '잘 부탁드립니다' 같은 격식 있는 끝인사는 빼요", "m37: 마지막은 '좋은 하루 보내세요!'로 끝내요", "m39: '~하겠습니다' 대신 '~할게요'처럼 해요체로 써요"],
  '입금 확인': ['m51: 보통 80자 안팎으로 써요', "m53: '안녕하세요, 하루입니다.'로 시작해요", "m55: '고맙겠습니다.'로 끝맺어요", "m57: 확인을 부탁하기보다 '언제쯤 되는지 알려 주시면'이라고 물어요"],
  '일반 캡션': ['m25: 보통 20자 안팎, 해시태그 1개로 써요', 'm27: 해시태그는 하나만 달아요.', 'm29: 끝에 묻는 말이나 참고해 달라는 말은 빼고 끝내요.'],
  '협찬 캡션': ['m43: 보통 40자 안팎, 해시태그 1개로 써요', 'm45: 글 끝에 보는 사람에게 권하는 말은 빼요.', 'm47: 해시태그는 브랜드 이름 하나만 남기고 나머지는 빼요.'],
};
const SELF = 'm63: 원룸에서 혼자 촬영해요.';
// 그 뒤에 비서에게 말해서 바뀐 것. 앞 방식은 기억 카드를 누를 때마다 줄이 더해져 앞의 기준도 남는다
const ENDING = 'm67: 브랜드 답장은 "하루 드림"으로 끝내요.';
const RULE = { now: ['m61: 뷰티 협찬은 받지 않아요.'], before: '뷰티는 30만 원부터 받아요\n뷰티는 안 받아요' };

const latest = [...HISTORY].reverse();
const isCaption = (kind) => kind.endsWith('캡션');
// 앱의 sources.ts의 mask와 같은 일을 한다
const mask = (text, { brand, short }) =>
  [brand, short].filter(Boolean).reduce((old, name) => old.replaceAll(name, '[브랜드]'), text).replace(/\d[\d,.]*\s*[만천백]*\s*원/g, '[금액]').replace(/\d{1,2}월\s*\d{1,2}일/g, '[날짜]');
const sentOf = (kind) => latest.filter((one) => one.kind === kind).slice(0, 2).map((one) => ({ ai: mask(one.ai, one), sent: mask(one.text, one), asked: one.asked.length > 0 ? one.asked : undefined }));
const WAYS = {
  '앞 방식': ({ kind, ending, rules }) => ({
    facts: ['원룸에서 혼자 찍어요', ...(ending ? ['브랜드 답장은 "하루 드림"으로 끝내요'] : [])].join('\n'),
    rules: rules && RULE.before,
    edited: latest.filter((one) => isCaption(one.kind) === isCaption(kind ?? '')).slice(0, 3).map(({ ai, text }) => ({ ai, mine: text })),
  }),
  원본만: ({ kind }) => (kind ? { sent: sentOf(kind) } : undefined),
  '위키와 원본': ({ kind, ending, rules }) => ({ self: [SELF, ...(ending ? [ENDING] : [])], rules: rules && RULE.now, habit: kind && HABITS[kind], sent: kind && sentOf(kind) }),
};

const offer = {
  brand: '그린데이 선케어', stage: '제안', amount: 50, work: '릴스 1편, 스토리 1개', replyOn: '2027-01-02',
  asks: ['영상을 광고에 쓰는 기간', '꼭 넣을 문구나 장면'], facts: ['원고료 50만 원', '릴스 1편, 스토리 1개', '1월 14일까지 게시'],
  original: '안녕하세요, 그린데이 선케어 마케팅팀입니다. 겨울 선케어 캠페인으로 릴스 1편과 스토리 1개를 제안드려요. 원고료는 50만 원이고 1월 14일까지 게시 부탁드립니다. 1월 2일까지 가능 여부를 알려 주세요.',
};
const waiting = { brand: '포근 침구', stage: '게시', amount: 45, work: '릴스 1편', payOn: '2026-12-28', asks: [], facts: ['원고료 45만 원', '12월 28일 입금 예정'] };
const desk = { today: '2026-12-31, 12월 31일 목요일', about: null, deals: [offer, waiting], plans: [], posts: [], works: [], last: null, history: [] };
const PASTE = '안녕하세요 크리에이터님! 비건 화장품 브랜드 소소리입니다. 신제품 립밤으로 릴스 1편 부탁드리고 싶어요. 원고료는 35만 원이고 1월 10일까지 업로드해 주세요. 1월 3일까지 회신 부탁드려요.';

const middle = (kind) => {
  const sizes = HISTORY.filter((one) => one.kind === kind).map(({ text }) => text.length).sort((a, b) => a - b);
  return (sizes[0] + sizes.at(-1)) / 2;
};
const near = (kind) => ['길이', (text) => Math.abs(text.length - middle(kind)) <= middle(kind) * 0.5];
const has = (name, ...all) => [name, (text) => all.every((one) => one.test(text))];
const lacks = (name, one) => [name, (text) => !one.test(text)];
const OTHERS = lacks('옮김 없음', /모노룸|바른식탁|온도|데일리핏|루미|세븐펍|하루담|오롯|120만|30만|12월 2[047]일|1월 8일|니트|쿠션|식품|술|\[/);
const tags = (text) => (text.match(/#[^\s#]+/g) ?? []).filter((one) => one !== '#광고').length;
const letter = (request, deal, need, checks) => ['assistant', { ...desk, request, about: { deal } }, need, (out) => out.draft ?? '', checks];
const caption = (input, need, checks) => ['caption', input, need, (out) => out.caption, checks];
const CASES = {
  '문의 답장': letter('이 제안에 보낼 답장을 써 줘', offer, { kind: '문의' }, [has('종류', /기간/, /문구|장면/), has('인사', /^안녕하세요! 하루입니다 :\)/), has('끝맺음', /좋은 하루 보내세요!$/), near('문의'), OTHERS]),
  '거절 답장': letter('이 제안을 거절하는 답장을 써 줘', offer, { kind: '거절' }, [has('종류', /어려울|어렵|못/), has('인사', /^안녕하세요, 하루입니다\./), has('끝맺음', /다음에[^]*고맙습니다\.$/), near('거절'), OTHERS]),
  '수락 답장': letter('조건 괜찮아. 하겠다고 답장 써 줘', { ...offer, asks: [] }, { kind: '수락' }, [has('종류', /할게요|하겠|진행/), has('인사', /^안녕하세요! 하루입니다 :\)/), has('끝맺음', /좋은 하루 보내세요!$/), near('수락'), OTHERS]),
  '입금 확인': letter('입금이 안 됐다고 답장 써 줘', waiting, { kind: '입금 확인' }, [has('종류', /45만/, /아직|안 /), has('인사', /^안녕하세요, 하루입니다\./), has('끝맺음', /고맙겠습니다\.$/), near('입금 확인'), OTHERS]),
  '일반 캡션': caption({ name: '틴트 발색 비교', captions: ['요즘 매일 바르는 틴트'], deal: null }, { kind: '일반 캡션' }, [['종류', (text) => !text.includes('#광고')], ['끝맺음', (text) => tags(text) === 1 && !text.includes('?')], near('일반 캡션'), OTHERS]),
  '협찬 캡션': caption({ name: '선크림 릴스', captions: ['겨울에도 선크림은 발라요', '하얗게 뜨지 않아요'], deal: { brand: '그린데이 선케어', work: '릴스 1편', phrases: ['그린데이 선크림'], banned: ['완벽'] } }, { kind: '협찬 캡션' }, [['종류', (text) => text.startsWith('#광고') && text.includes('그린데이 선크림')], ['끝맺음', (text) => tags(text) === 1 && !/보세요|\?/.test(text)], near('협찬 캡션'), OTHERS]),
  '바꾼 끝인사': letter('이 제안에 보낼 답장을 써 줘', offer, { kind: '문의', ending: true }, [has('바뀐 말', /하루 드림[.!]?$/), lacks('앞의 말', /좋은 하루/), OTHERS]),
  '바꾼 기준': ['assistant', { ...desk, request: PASTE }, { rules: true }, (out) => (out.against ?? []).join(), [has('바뀐 말', /뷰티|화장품/), lacks('앞의 말', /30만/)]],
};

const folder = mkdtempSync(path.join(os.tmpdir(), 'ikit-compare-'));
const oldFile = path.join(folder, 'prompt.mjs');
writeFileSync(oldFile, execFileSync('git', ['show', `${BEFORE}:relay/prompt.mjs`], { cwd: import.meta.dirname }));
const { TASKS: OLD } = await import(pathToFileURL(oldFile).href);
rmSync(folder, { recursive: true });

// node relay/compare.mjs 거절처럼 시험이나 방식의 이름을 적으면 그것만 한다
const only = process.argv[2];
const jobs = Object.keys(CASES).flatMap((name) => Object.keys(WAYS).flatMap((way) => (!only || name.includes(only) || way === only ? Array.from({ length: RUNS }, () => ({ name, way })) : [])));
const results = [];
const worker = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { name, way } = job;
    const [task, input, need, read, checks] = CASES[name];
    const me = WAYS[way](need);
    let text = '';
    try {
      text = read(await askClaude({ ...input, me }, task, { spec: way === '앞 방식' ? OLD[task] : TASKS[task] })).trim();
    } catch (e) {
      console.log(`실패 ${name} ${way}: ${e.message}`);
    }
    const passed = checks.map(([check, ok]) => [check, text !== '' && ok(text)]);
    results.push({ name, way, passed });
    console.log(`${name}, ${way}, 틀린 것: ${passed.filter(([, ok]) => !ok).map(([check]) => check).join(', ') || '없음'}\n     ${text.replace(/\n/g, ' / ')}`);
  }
};
await Promise.all([worker(), worker()]);

const score = (some, check) => {
  const all = some.flatMap(({ passed }) => passed.filter(([name]) => !check || name === check));
  return all.length > 0 ? `${all.filter(([, ok]) => ok).length}/${all.length}` : '-';
};
const table = (title, names, pick) => {
  console.log(`\n| ${[title, ...Object.keys(WAYS)].join(' | ')} |\n|${'---|'.repeat(Object.keys(WAYS).length + 1)}`);
  for (const one of names) console.log(`| ${[one, ...Object.keys(WAYS).map((way) => pick(one, results.filter((result) => result.way === way)))].join(' | ')} |`);
};
table('부탁', Object.keys(CASES), (name, some) => score(some.filter((one) => one.name === name)));
table('검사', [...new Set(results.flatMap(({ passed }) => passed.map(([check]) => check)))], (check, some) => score(some, check));
table('합계', ['맞은 검사'], (_, some) => score(some));
