import type { Project } from '../editor/project';
import { CAN_CONNECT } from './channel';
import { feeOf, type Deal } from './example';
import { AD_KEY, bannedKey, checkGuide, isSceneDone, isSkipped, phraseKey, sceneKey, type Guide } from './guide';
import { METRIC_NAMES, ratioText, type Standout } from './insights';
import type { Shoot } from './shoot';

export type Suggestion = {
  id: string;
  title: string;
  why: string;
  // 며칠 안에 해야 하는지와 화면에 적는 말
  due?: { in: number; text: string };
  // 그림 자리에 적는 말. 없으면 표지나 아이콘을 쓴다
  mark?: string;
  open:
    | { kind: 'edit' | 'reply'; dealId: string }
    | { kind: 'shoot'; id: string }
    | { kind: 'plan' | 'talk' | 'pick' | 'paste' | 'connect' };
};

// keys는 넘길 때 릴스에 적는 이름이다
export type Check = { text: string; done: boolean; skipped: boolean; keys: string[] };
export const isLeft = ({ done, skipped }: Check) => !done && !skipped;

const checkOf = (project: Project | null, text: string, done: boolean, keys: string[]): Check => ({
  text,
  done,
  skipped: !done && project !== null && keys.every((key) => isSkipped(project, key)),
  keys,
});

// 협찬 영상에 지킬 것. 편집을 시작하지 않았으면 project가 null이다
export function dealChecks(guide: Guide, project: Project | null): Check[] {
  const made = project && checkGuide(guide, project);
  const used = made?.banned.filter(({ found }) => found) ?? [];
  return [
    ...guide.scenes.map((text) => checkOf(project, text, project !== null && isSceneDone(project, text), [sceneKey(text)])),
    ...guide.phrases.map((text, i) => checkOf(project, `"${text}" 넣기`, made !== null && made.phrases[i].found, [phraseKey(text)])),
    ...(guide.banned.length > 0
      ? [
          checkOf(
            project,
            `${guide.banned.map((text) => `"${text}"`).join(', ')} 쓰지 않기`,
            used.length === 0,
            used.map(({ text }) => bannedKey(text)),
          ),
        ]
      : []),
  ];
}

// 올리기 전에 캡션과 영상을 함께 확인한다
export function publishChecks(guide: Guide, project: Project, caption: string): Check[] {
  const { phrases, banned } = checkGuide(guide, project);
  const has = (text: string) => caption.replace(/\s/g, '').includes(text.replace(/\s/g, ''));
  const ad = caption.split('\n')[0].includes('#광고');
  const used = banned.filter(({ text, found }) => found || has(text)).map(({ text }) => text);
  return [
    ...guide.scenes.map((text) => checkOf(project, text, isSceneDone(project, text), [sceneKey(text)])),
    checkOf(project, ad ? '첫 줄에 #광고가 있어요' : '첫 줄에 #광고를 적어 주세요', ad, [AD_KEY]),
    ...phrases.map(({ text, found }) => {
      const done = found || has(text);
      return checkOf(project, `"${text}" 문구가 ${done ? '들어갔어요' : '빠졌어요'}`, done, [phraseKey(text)]);
    }),
    ...(banned.length === 0
      ? []
      : used.length === 0
        ? [checkOf(project, '쓰면 안 되는 말이 없어요', true, [])]
        : [checkOf(project, `쓰면 안 되는 말이 있어요: ${used.map((text) => `"${text}"`).join(', ')}`, false, used.map(bannedKey))]),
  ];
}

const COUNTS = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export const countWord = (count: number) => COUNTS[count] ?? `${count}`;

// 받침이 있으면 "이", 없으면 "가"를 붙인다
const withIGa = (word: string) => `${word}${(word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? '이' : '가'}`;

type Now = {
  deals: Deal[];
  isDone: (id: string) => boolean;
  // 편집을 시작한 협찬에서 남은 것의 수. 시작하지 않았으면 null이다
  leftOf: (dealId: string) => number | null;
  shoots: Shoot[];
};

const dueOf = (days: number | undefined, text: string) => (days === undefined ? undefined : { in: days, text });
const byDue = (a: Suggestion, b: Suggestion) => (a.due?.in ?? Infinity) - (b.due?.in ?? Infinity);

// 협찬에서 할 일. 만들 릴스와 가장 급한 답장을 앞에 둔다
function dealSuggestions({ deals, isDone, leftOf }: Omit<Now, 'shoots'>) {
  const reels = deals
    .filter(({ id, stage, work }) => stage === '제작' && work.includes('릴스') && !isDone(id))
    .map(({ id, short, postIn, due }): Suggestion => {
      const left = leftOf(id);
      return {
        id,
        title: left === null ? `${short} 릴스를 만들까요?` : `${short} 릴스를 이어서 편집할까요?`,
        why:
          left === null
            ? '찍어 둔 영상을 고르면 바로 시작해요.'
            : left > 0
              ? `협찬 조건이 ${countWord(left)} 가지 남았어요.`
              : '협찬 조건은 다 지켰어요.',
        due: dueOf(postIn, due),
        open: { kind: 'edit', dealId: id },
      };
    });
  const [offer, ...offers] = deals
    .filter((deal) => deal.stage === '제안' && !isDone(deal.id))
    .map((deal): Suggestion => {
      const { id, short, asks, replyIn, due } = deal;
      return {
        id,
        title: asks.length > 0 ? `${short}에 ${countWord(asks.length)} 가지를 더 물어볼까요?` : `${short}에 답장할까요?`,
        why: asks.length > 0 ? `${withIGa(asks.join(', '))} 안 적혀 있어요.` : '물어볼 조건은 다 적혀 있어요.',
        due: dueOf(replyIn, due),
        mark: feeOf(deal).replace(' 원', ''),
        open: { kind: 'reply', dealId: id },
      };
    })
    .sort(byDue);
  return { first: [...reels, ...(offer ? [offer] : [])].sort(byDue), later: offers };
}

// 가장 잘된 릴스가 있으면 이어서 찍게 한다
const planSuggestion = (best: Standout | null): Suggestion => ({
  id: 'plan',
  title: best ? `${best.post.name}를 하나 더 찍을까요?` : '다음에 찍을 주제를 고를까요?',
  why: best ? `지난 ${best.post.name}가 평소보다 ${ratioText(best.tag.ratio)} ${METRIC_NAMES[best.tag.metric]}됐어요.` : '비서가 주제를 몇 가지 골라 줄게요.',
  open: { kind: 'plan' },
});

// talkLeft는 답장할 댓글이 남았는지
export function suggest({ talkLeft, best, ...now }: Now & { talkLeft: boolean; best: Standout | null }): Suggestion[] {
  const { first, later } = dealSuggestions(now);
  const all = [...first, ...now.shoots.map(shootSuggestion)];
  if (!now.isDone('plan') && now.shoots.length === 0) {
    all.push(planSuggestion(best));
  }
  all.push(...later);
  if (talkLeft) all.push({ id: 'talk', title: '댓글에 답장할까요?', why: '답장을 써 줄게요. 읽어 보고 보내면 돼요.', open: { kind: 'talk' } });
  return all.slice(0, 3);
}

// 오늘이나 내일까지인 제안의 기한에는 밑줄을 친다
export const isUrgent = ({ due }: Suggestion) => due !== undefined && due.in <= 1;

const shootSuggestion = ({ id, name, media }: Shoot): Suggestion => ({
  id,
  title: media.length > 0 ? `${name} 편집을 시작할까요?` : `${name} 영상을 찍었나요?`,
  why: media.length > 0 ? `영상 ${media.length}개를 넣어 뒀어요.` : '찍은 영상을 넣으면 바로 편집할 수 있어요.',
  open: { kind: 'shoot', id },
});

// 예시를 채우지 않았을 때
export function firstSuggestions(now: Now): Suggestion[] {
  const { first, later } = dealSuggestions(now);
  const start: Suggestion[] = [
    { id: 'pick', title: '찍어 둔 영상으로 릴스를 만들까요?', why: '영상을 고르면 바로 편집을 시작해요.', open: { kind: 'pick' } },
    { id: 'paste', title: '받은 협찬 제안을 정리할까요?', why: '조건과 빠진 내용을 찾아 줄게요.', open: { kind: 'paste' } },
    ...(CAN_CONNECT
      ? [{ id: 'connect', title: '인스타그램을 연결할까요?', why: '잘된 릴스를 보고 다음에 찍을 것을 골라 줄게요.', open: { kind: 'connect' } } as const]
      : []),
  ];
  return [...first, ...now.shoots.map(shootSuggestion), ...later, ...start].slice(0, 3);
}
