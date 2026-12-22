import { BEST, dealOf, feeOf, POSTS } from './example';
import { readPost, tagNote, tagOf } from './insights';
import { totalSeconds, type Scene } from './shoot';

// 비서의 예시 대화. 실제 AI를 연결하면 이 파일이 하는 일을 대신한다
export type Mood = 'smile' | 'write' | 'think' | 'idea' | 'happy' | 'worry' | 'sleep';
export type Subject = { kind: 'deal'; id: string } | { kind: 'plan'; reelId?: string } | { kind: 'free' } | { kind: 'paste' };
export type Script = { topic: string; scenes: (Scene & { casual: string })[] };
export type Topic = { title: string; note: string };
export type Reply = {
  mood: Mood;
  say: string;
  draft?: string;
  topics?: Topic[];
  script?: Script;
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
  topic('3분 오믈렛', '완성된 모습부터 보여 주기', [
    ['완성된 오믈렛', 3, '접시를 위에서', '달걀 두 개로 3분이면 돼요', '달걀 두 개, 3분이면 끝'],
    ['달걀 풀기', 5, '손과 그릇만', '소금 한 꼬집 넣고 풀어요', '소금 한 꼬집 넣고 풀기'],
    ['팬에 붓기', 6, '옆에서 가까이', '약한 불에 천천히 부어요', '약불에 천천히 붓기'],
    ['접시에 담기', 4, '자르는 순간까지', '반 접어서 접시에 담으면 끝이에요', '반 접어서 담으면 끝'],
  ]),
  topic('달걀 삶는 시간 비교', '6분, 8분, 10분을 나란히', [
    ['자른 달걀 세 개', 3, '위에서 나란히', '몇 분 삶은 게 제일 좋으세요?', '몇 분이 제일 좋아?'],
    ['물에 넣기', 4, '냄비를 위에서', '끓는 물에 조심히 넣어요', '끓는 물에 조심히'],
    ['시간마다 꺼내기', 6, '시계와 함께', '6분, 8분, 10분에 하나씩 꺼내요', '6분, 8분, 10분에 하나씩'],
    ['단면 보여 주기', 6, '하나씩 가까이', '6분은 촉촉하고 10분은 단단해요', '6분은 촉촉, 10분은 단단'],
  ]),
  topic('달걀로 차린 아침', '한 접시를 처음부터 끝까지', [
    ['빈 접시', 2, '위에서', '오늘 아침은 달걀로 차려요', '오늘 아침은 달걀'],
    ['빵 굽기', 5, '옆에서 가까이', '빵을 먼저 노릇하게 구워요', '빵 먼저 노릇하게'],
    ['달걀 올리기', 6, '손과 접시만', '반숙 달걀을 올려요', '반숙 달걀 올리기'],
    ['한 입 먹기', 4, '얼굴과 함께', '노른자가 흐르면 성공이에요', '노른자 흐르면 성공'],
  ]),
  topic('전자레인지 달걀찜', '설거지는 컵 하나', [
    ['부푼 달걀찜', 2, '컵을 옆에서', '컵 하나로 만드는 달걀찜이에요', '컵 하나로 달걀찜'],
    ['섞기', 4, '컵 안을 위에서', '달걀과 물을 같은 양으로 섞어요', '달걀이랑 물 반반'],
    ['돌리고 꺼내기', 5, '문을 여는 순간', '2분 돌리고 1분 기다려요', '2분 돌리고 1분 기다리기'],
  ]),
  topic('달걀 껍데기 쉽게 까기', '한 번에 벗기는 장면', [
    ['한 번에 벗기기', 3, '손만 가까이', '껍데기가 한 번에 벗겨져요', '껍데기 한 번에 벗기기'],
    ['얼음물에 담그기', 4, '그릇을 위에서', '삶자마자 얼음물에 담가요', '삶자마자 얼음물'],
    ['굴리기', 4, '도마 위에서', '살살 굴려서 금을 내요', '살살 굴려서 금 내기'],
  ]),
  topic('냉장고 달걀 정리', '정리 전후 비교', [
    ['정리한 칸', 3, '정면에서', '달걀 자리를 바꿨어요', '달걀 자리 바꾸기'],
    ['꺼내기', 4, '손과 냉장고만', '문 쪽 달걀을 모두 꺼내요', '문 쪽 달걀 다 꺼내기'],
    ['안쪽에 넣기', 5, '선반을 정면에서', '온도가 일정한 안쪽에 둬요', '온도 일정한 안쪽으로'],
  ]),
];

// 첫 장면만 바꾼 대본. 릴스마다 하나씩 있다
const REMAKES: Record<string, (typeof TOPICS)[number]> = {
  wake: topic('아침 기상 다시 찍기', '', [
    ['다 차린 아침상', 3, '식탁을 위에서', '7시에 일어나면 이렇게 먹어요', '7시에 일어나면 이 아침'],
    ['알람 끄기', 4, '손과 시계만', '알람은 침대에서 먼 곳에 둬요', '알람은 멀리 두기'],
    ['물 한 잔', 4, '옆에서 가까이', '일어나자마자 물부터 마셔요', '일어나면 물부터'],
  ]),
  shelf: topic('선반 정리 다시 찍기', '', [
    ['정리된 선반', 3, '정면에서', '10분이면 이렇게 바뀌어요', '10분이면 이렇게'],
    ['모두 꺼내기', 5, '선반을 정면에서', '선반에 있는 것을 모두 꺼내요', '일단 다 꺼내기'],
    ['자주 쓰는 것부터', 5, '손만 가까이', '자주 쓰는 것을 눈높이에 둬요', '자주 쓰는 건 눈높이'],
  ]),
  breath: topic('호흡 다시 찍기', '', [
    ['편해진 얼굴', 3, '얼굴을 가까이', '1분만 따라 하면 어깨가 내려가요', '1분이면 어깨가 내려가'],
    ['들이쉬기', 4, '옆에서', '코로 넷을 세며 들이쉬어요', '코로 넷 세기'],
    ['내쉬기', 6, '옆에서', '입으로 여섯을 세며 내쉬어요', '입으로 여섯 세기'],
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
  if (subject.kind === 'plan' && subject.reelId && subject.reelId !== BEST.id) return topicsReply('예시로 고른 주제예요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
  if (subject.kind === 'plan') return topicsReply('달걀로 이어서 찍을 만한 주제를 세 개 골랐어요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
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
  if (said === SAY.topics) return topicsReply('예시로 고른 주제예요. 어떤 걸로 할까요?', TOPICS.slice(0, 3));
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
