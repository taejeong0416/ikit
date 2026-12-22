import { BEST, dayFrom, dealOf, DEALS, feeOf, POSTS, sumOf, waitingPay } from './example';
import { readPost, tagNote, tagOf } from './insights';
import { totalSeconds, type Scene } from './shoot';

// 비서의 예시 대화. 실제 AI를 연결하면 이 파일이 하는 일을 대신한다
export type Mood = 'smile' | 'write' | 'think' | 'idea' | 'happy' | 'worry' | 'sleep';
export type Subject = { kind: 'deal'; id: string } | { kind: 'plan'; reelId?: string } | { kind: 'free' } | { kind: 'paste' };
export type Script = { topic: string; scenes: (Scene & { casual: string })[] };
export type Topic = { title: string; note: string };
export type Row = { name: string; note: string; value?: string };

export type Reply = {
  mood: Mood;
  say: string;
  draft?: string;
  topics?: Topic[];
  script?: Script;
  // 협찬마다 한 줄씩 나눈 답
  rows?: Row[];
  // 이어서 할 수 있는 말
  next: string[];
};

export const SAY = {
  price: '금액도 말할래',
  refuse: '거절할래',
  first: '처음 답장으로',
  others: '다른 주제 볼래',
  short: '더 짧은 걸로',
  shorter: '더 짧게',
  tone: '말투 바꿔 줘',
  topics: '주제 고르기',
  example: '예시로 둘러보기',
} as const;

type Line = [title: string, seconds: number, guide: string, line: string, casual: string];
const topic = (title: string, note: string, lines: Line[]) => ({
  title,
  note,
  scenes: lines.map(([name, seconds, guide, line, casual]) => ({ title: name, seconds, guide, line, casual })),
});

const TOPICS = [
  topic('3분 데일리 메이크업', '완성된 모습부터 보여 주기', [
    ['완성된 얼굴', 3, '얼굴을 가까이', '제품 세 개로 3분이면 돼요', '제품 세 개, 3분이면 끝'],
    ['쿠션 두드리기', 5, '손거울을 들고', '쿠션은 볼부터 얇게 두드려요', '쿠션은 볼부터 얇게'],
    ['틴트 바르기', 6, '입술을 가까이', '틴트는 안쪽부터 천천히 발라요', '틴트는 안쪽부터 천천히'],
    ['머리 풀기', 4, '어깨까지 나오게', '블러셔를 바르고 머리를 풀면 끝이에요', '블러셔 바르고 머리 풀면 끝'],
  ]),
  topic('팔레트 발색 비교', '핑크와 베이지를 나란히', [
    ['팔레트 두 개', 3, '카메라 앞에 들고', '어떤 색이 더 좋으세요?', '어떤 색이 더 좋아?'],
    ['손등에 바르기', 4, '손등을 가까이', '한 번씩만 문질러요', '딱 한 번씩만'],
    ['눈에 올리기', 6, '얼굴과 함께', '한쪽은 핑크, 한쪽은 베이지를 발라요', '한쪽은 핑크, 한쪽은 베이지'],
    ['나란히 보여 주기', 6, '두 눈을 가까이', '핑크는 화사하고 베이지는 차분해요', '핑크는 화사, 베이지는 차분'],
  ]),
  topic('블러셔 하나만 쓰기', '한 제품을 처음부터 끝까지', [
    ['블러셔 보여 주기', 2, '카메라 앞에 들고', '오늘은 블러셔 하나만 써요', '오늘은 블러셔 하나만'],
    ['볼에 바르기', 5, '옆에서 가까이', '광대 위에 넓게 펴 발라요', '광대 위에 넓게'],
    ['눈에 바르기', 6, '얼굴을 가까이', '남은 색을 눈에도 얹어요', '남은 색은 눈에도'],
    ['완성된 얼굴', 4, '얼굴과 함께', '볼과 눈의 색이 이어지면 성공이에요', '색이 이어지면 성공'],
  ]),
  topic('니트 하나로 두 번 입기', '하의만 바꾸기', [
    ['입은 모습', 2, '거울에 전신이 나오게', '니트 하나로 두 번 입었어요', '니트 하나로 두 번'],
    ['치마와 입기', 4, '목 아래만', '첫날은 긴 치마와 입어요', '첫날은 긴 치마'],
    ['청바지와 입기', 5, '목 아래만', '다음 날은 청바지와 입어요', '다음 날은 청바지'],
  ]),
  topic('청바지 밑단 줄이기', '자르지 않고 접는 장면', [
    ['줄인 밑단', 3, '신발과 함께', '자르지 않고 길이를 맞췄어요', '안 자르고 길이 맞추기'],
    ['안으로 접기', 4, '손만 가까이', '밑단을 안쪽으로 한 번 접어요', '안쪽으로 한 번 접기'],
    ['테이프로 붙이기', 4, '바닥에 펴 놓고', '수선 테이프를 넣고 다려요', '수선 테이프 넣고 다리기'],
  ]),
  topic('화장대 정리', '정리 전후 비교', [
    ['정리한 서랍', 3, '위에서', '화장품 자리를 바꿨어요', '화장품 자리 바꾸기'],
    ['꺼내기', 4, '손과 서랍만', '서랍에 있는 것을 모두 꺼내요', '서랍 다 꺼내기'],
    ['다시 넣기', 5, '서랍을 위에서', '매일 쓰는 것을 앞쪽에 둬요', '매일 쓰는 건 앞쪽'],
  ]),
];

// 첫 장면만 바꾼 대본. 릴스마다 하나씩 있다
const REMAKES: Record<string, (typeof TOPICS)[number]> = {
  bare: topic('아침 세안 다시 찍기', '', [
    ['다 바른 얼굴', 3, '얼굴을 가까이', '세안하고 5분이면 이렇게 돼요', '세안하고 5분이면 이 얼굴'],
    ['세안하기', 4, '세면대 앞에서', '미지근한 물로 씻어요', '물은 미지근하게'],
    ['크림 바르기', 4, '손과 볼만 가까이', '크림은 얇게 두 번 발라요', '크림은 얇게 두 번'],
  ]),
  bag: topic('가방 정리 다시 찍기', '', [
    ['다 담은 가방', 3, '위에서', '작은 가방에도 이만큼 들어가요', '작은 가방에 이만큼'],
    ['모두 꺼내기', 5, '바닥을 위에서', '가방에 있는 것을 모두 꺼내요', '일단 다 꺼내기'],
    ['자주 쓰는 것부터', 5, '손만 가까이', '자주 쓰는 것을 앞주머니에 넣어요', '자주 쓰는 건 앞주머니'],
  ]),
  fitting: topic('피팅룸 다시 찍기', '', [
    ['다 입은 모습', 3, '거울에 전신이 나오게', '오늘 입어 본 것 중에 제일 마음에 들어요', '오늘 입어 본 것 중 1등'],
    ['고른 옷', 4, '옷걸이를 손에 들고', '셔츠와 맨투맨을 골랐어요', '셔츠랑 맨투맨'],
    ['겹쳐 입기', 6, '거울 앞에서', '셔츠 깃을 밖으로 빼요', '셔츠 깃은 밖으로'],
  ]),
};
const postOf = (id = BEST.id) => POSTS.find((post) => post.id === id)!;
// 첫 장면을 바꿔 다시 만들 릴스인지
export const canRemake = (id: string) => readPost(postOf(id), POSTS).weakStart;

const topicsReply = (say: string, picked: typeof TOPICS): Reply => ({
  mood: 'idea',
  say,
  topics: picked.map(({ title, note }) => ({ title, note })),
  next: [SAY.others, SAY.short],
});

const scriptReply = (say: string, script: Script): Reply => ({ mood: 'write', say, script, next: [SAY.shorter, SAY.tone] });

// 받침이 있으면 "으로", 없거나 ㄹ이면 "로"를 붙인다
export function withRo(word: string) {
  const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return `${word}${last > 0 && last !== 8 ? '으로' : '로'}`;
}
export const chooseTopic = (title: string) => `${withRo(title)} 할래`;

export const UNKNOWN: Reply = {
  mood: 'worry',
  say: 'AI가 아직 연결되지 않아서 직접 쓴 말에는 답하지 못해요. 지금은 아래 버튼으로 예시만 볼 수 있어요.',
  next: [],
};

export function opening(subject: Subject): Reply {
  if (subject.kind === 'plan' && subject.reelId && canRemake(subject.reelId)) {
    const { title, scenes } = REMAKES[subject.reelId];
    return scriptReply('첫 3초에 결과가 보이게 첫 장면을 바꿨어요.', { topic: title, scenes });
  }
  if (subject.kind === 'plan' && subject.reelId && subject.reelId !== BEST.id) return topicsReply('이어서 찍을 만한 주제를 세 개 골랐어요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
  if (subject.kind === 'plan') return topicsReply('메이크업으로 이어서 찍을 만한 주제를 세 개 골랐어요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
  if (subject.kind === 'paste') {
    return { mood: 'worry', say: '제안을 읽는 AI가 아직 연결되지 않았어요. 어떻게 정리되는지 예시로 먼저 볼까요?', next: [SAY.example] };
  }
  const deal = subject.kind === 'deal' ? dealOf(subject.id) : null;
  if (!deal?.draft) return { mood: 'smile', say: '무엇을 도와줄까요?', next: [SAY.topics] };
  return { mood: 'write', say: '안 적혀 있던 것을 물어보는 답장이에요.', draft: deal.draft, next: [SAY.price, SAY.refuse] };
}

export function refOf(subject: Subject): { title: string; note: string } | null {
  if (subject.kind === 'plan') {
    const post = postOf(subject.reelId);
    return { title: post.name, note: tagNote(tagOf(post, POSTS)) };
  }
  const deal = subject.kind === 'deal' ? dealOf(subject.id) : null;
  return deal && { title: deal.brand, note: `${feeOf(deal)}, ${deal.work}` };
}

// 준비해 둔 말이 아니면 null이다
export function respond(subject: Subject, said: string, script: Script | null): Reply | null {
  const deal = subject.kind === 'deal' ? dealOf(subject.id) : null;
  if (deal?.draft) {
    if (said === SAY.price) return { mood: 'write', say: '원고료를 조율하고 싶다는 말을 넣었어요.', draft: deal.priceDraft, next: [SAY.first, SAY.refuse] };
    if (said === SAY.refuse) return { mood: 'write', say: '정중하게 거절하는 답장이에요.', draft: deal.refuseDraft, next: [SAY.first, SAY.price] };
    if (said === SAY.first) return opening(subject);
  }
  if (said === SAY.topics) return topicsReply('찍을 만한 주제를 세 개 골랐어요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
  if (said === SAY.others) return topicsReply('다른 주제를 세 개 더 골랐어요.', TOPICS.slice(3));
  if (said === SAY.short) {
    const short = [...TOPICS].sort((a, b) => totalSeconds(a.scenes) - totalSeconds(b.scenes)).slice(0, 3);
    return topicsReply('짧게 찍을 수 있는 주제만 골랐어요.', short);
  }
  const chosen = TOPICS.find(({ title }) => chooseTopic(title) === said);
  if (chosen) return scriptReply('결과부터 보여 주는 대본을 썼어요.', { topic: chosen.title, scenes: chosen.scenes });
  if (script && said === SAY.shorter) {
    const scenes = script.scenes.map((scene) => ({ ...scene, seconds: Math.max(2, scene.seconds - 1) }));
    const same = totalSeconds(scenes) === totalSeconds(script.scenes);
    return scriptReply(same ? '더 줄이면 장면이 너무 짧아서 그대로 뒀어요.' : '장면마다 조금씩 줄였어요.', { ...script, scenes });
  }
  if (script && said === SAY.tone) {
    const scenes = script.scenes.map((scene) => ({ ...scene, line: scene.casual, casual: scene.line }));
    return scriptReply('말투를 바꿨어요.', { ...script, scenes });
  }
  return null;
}

// 직접 쓴 말에 든 낱말을 보고 예시 숫자로 답한다
const ANSWERS: [RegExp, () => Reply][] = [
  [
    /입금|정산|받을 돈|들어오는 돈|수입/,
    () => {
      // 입금일을 아는 것부터 적는다
      const pays = waitingPay().sort((a, b) => (a.payIn ?? Infinity) - (b.payIn ?? Infinity));
      return {
        mood: 'smile',
        say: `받을 돈은 모두 ${sumOf(pays)}만 원이에요.`,
        rows: pays.map((deal) => ({
          name: deal.brand,
          note: deal.payIn === undefined ? '입금일을 아직 몰라요' : `${dayFrom(deal.payIn)} 입금 예정`,
          value: feeOf(deal),
        })),
        next: [],
      };
    },
  ],
  [
    /일정|마감|이번 주|뭐부터/,
    () => ({
      mood: 'write',
      say: '오늘은 그린데이 답장부터 하면 돼요.',
      rows: DEALS.filter(({ stage }) => stage === '제안' || stage === '제작').map(({ short, due }) => ({ name: short, note: due })),
      next: [],
    }),
  ],
  [
    /왜|잘된|잘됐|분석|조회|저장/,
    () => ({ mood: 'idea', say: `${BEST.name}는 ${BEST.note}였어요. ${readPost(postOf(), POSTS).text}`, next: [SAY.topics] }),
  ],
  [
    /협찬|제안|답장/,
    () => {
      const offers = DEALS.filter(({ stage }) => stage === '제안');
      return {
        mood: 'write',
        say: `답할 제안이 ${offers.length}개 있어요. 답장은 모두 써 뒀어요.`,
        rows: offers.map((deal) => ({ name: deal.short, note: deal.due, value: feeOf(deal) })),
        next: [],
      };
    },
  ],
  [/주제|찍|기획|릴스/, () => respond({ kind: 'free' }, SAY.topics, null)!],
];
export const answerExample = (text: string): Reply | null => ANSWERS.find(([words]) => words.test(text))?.[1]() ?? null;

export const MISSED: Reply = {
  mood: 'think',
  say: '일정, 협찬, 입금, 릴스 성과를 물어보거나 찍을 주제를 골라 달라고 해 보세요.',
  next: [],
};

// 입력창으로 연 대화에 보이는 지난 대화
export const pastTalk = () =>
  ['루미 입금 언제 돼?', '틴트 릴스는 왜 잘된 거야?'].map((said) => ({ said, reply: answerExample(said)! }));

// 한 줄이 한 장면이다. 늘린 줄은 새 장면이 된다
export function editScript(script: Script, text: string): Script {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line !== '');
  return {
    ...script,
    scenes: lines.map((line, i) => {
      const old = script.scenes[i];
      if (!old) return { title: line, seconds: 3, guide: '원하는 대로', line, casual: line };
      return old.line === line ? old : { ...old, line, casual: line };
    }),
  };
}
