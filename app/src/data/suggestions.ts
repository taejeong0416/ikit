import type { Project } from '../editor/project';
import { stepsOf } from '../editor/steps';
import { BEST, DEALS, dealOf, feeOf, MESSAGES } from './example';
import { checkGuide, type Guide } from './guide';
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

export type Check = { text: string; done: boolean };

// 협찬 영상에 지킬 것. 편집을 시작하지 않았으면 project가 null이다
export function dealChecks(guide: Guide, project: Project | null): Check[] {
  const steps = project ? stepsOf(project, guide, null) : [];
  const done = (key: string) => steps.some((step) => step.key === key && step.done);
  return [
    ...guide.scenes.map((text) => ({ text, done: done(`scene:${text}`) })),
    ...guide.phrases.map((text) => ({ text: `"${text}" 넣기`, done: done(`phrase:${text}`) })),
    { text: `${guide.banned.map((text) => `"${text}"`).join(', ')} 쓰지 않기`, done: project === null || done('banned') },
  ];
}

// 올리기 전에 캡션과 영상을 함께 확인한다
export function publishChecks(guide: Guide, project: Project, caption: string): Check[] {
  const { phrases, banned } = checkGuide(guide, project);
  const has = (text: string) => caption.replace(/\s/g, '').includes(text.replace(/\s/g, ''));
  const ad = caption.split('\n')[0].includes('#광고');
  const used = banned.filter(({ text, found }) => found || has(text)).map(({ text }) => `"${text}"`);
  return [
    // 장면은 앱이 확인할 수 없어 편집할 때 직접 체크한 것을 본다
    ...dealChecks(guide, project).slice(0, guide.scenes.length),
    { text: ad ? '첫 줄에 #광고가 있어요' : '첫 줄에 #광고를 적어 주세요', done: ad },
    ...phrases.map(({ text, found }) =>
      found || has(text)
        ? { text: `"${text}" 문구가 들어갔어요`, done: true }
        : { text: `"${text}" 문구가 빠졌어요`, done: false },
    ),
    used.length === 0
      ? { text: '쓰면 안 되는 말이 없어요', done: true }
      : { text: `쓰면 안 되는 말이 있어요: ${used.join(', ')}`, done: false },
  ];
}

const COUNTS = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
export const countWord = (count: number) => COUNTS[count] ?? `${count}`;

type Now = {
  isDone: (id: string) => boolean;
  // 편집을 시작한 협찬에서 남은 것의 수. 시작하지 않았으면 null이다
  leftOf: (dealId: string) => number | null;
  shoots: Shoot[];
};

export function suggest({ isDone, leftOf, shoots }: Now): Suggestion[] {
  const all: Suggestion[] = [];
  const reel = dealOf('dailyfit')!;
  if (!isDone(reel.id)) {
    const left = leftOf(reel.id);
    all.push({
      id: reel.id,
      title: left === null ? '데일리핏 릴스를 만들까요?' : '데일리핏 릴스를 이어서 편집할까요?',
      why:
        left === null
          ? '찍어 둔 영상을 고르면 바로 시작해요.'
          : left > 0
            ? `협찬 조건이 ${countWord(left)} 가지 남았어요.`
            : '협찬 조건은 다 지켰어요.',
      due: { in: reel.postIn!, text: reel.due },
      open: { kind: 'edit', dealId: reel.id },
    });
  }
  const [offer, ...offers] = DEALS.filter((deal) => deal.stage === '제안' && !isDone(deal.id)).map(
    (deal): Suggestion => ({
      id: deal.id,
      title: `${deal.short}에 ${countWord(deal.asks.length)} 가지를 더 물어볼까요?`,
      why: `${deal.asks.join(', ')}이 안 적혀 있어요.`,
      due: { in: deal.replyIn!, text: deal.due },
      mark: feeOf(deal).replace(' 원', ''),
      open: { kind: 'reply', dealId: deal.id },
    }),
  );
  if (offer) all.push(offer);
  // 마감이 가까운 일을 앞에 둔다
  all.sort((a, b) => a.due!.in - b.due!.in);
  all.push(...shoots.map(shootSuggestion));
  if (!isDone('plan') && shoots.length === 0) {
    all.push({ id: 'plan', title: '달걀 릴스를 하나 더 찍을까요?', why: `지난 ${BEST.name}가 평소보다 2.1배 저장됐어요.`, open: { kind: 'plan' } });
  }
  all.push(...offers);
  if (MESSAGES.some((m) => m.kind === '칭찬' && m.reply && !isDone(m.id))) {
    all.push({ id: 'praise', title: '칭찬 댓글에 답장할까요?', why: '답장을 써 뒀어요. 읽어 보고 한 번에 보내면 돼요.', open: { kind: 'talk' } });
  }
  return all.slice(0, 3);
}

// 밑줄은 기한이 가장 가까운 제안 하나에만 친다
export const mostUrgent = (list: Suggestion[]) =>
  list.reduce<Suggestion | null>((best, one) => (one.due && (!best || one.due.in < best.due!.in) ? one : best), null);

const shootSuggestion = ({ id, name, media }: Shoot): Suggestion => ({
  id,
  title: media.length > 0 ? `${name} 편집을 시작할까요?` : `${name} 영상을 찍었나요?`,
  why: media.length > 0 ? `영상 ${media.length}개를 넣어 뒀어요.` : '찍은 영상을 넣으면 바로 편집할 수 있어요.',
  open: { kind: 'shoot', id },
});

// 예시를 채우지 않았을 때
export const firstSuggestions = (shoots: Shoot[]): Suggestion[] =>
  [
    ...shoots.map(shootSuggestion),
    { id: 'pick', title: '찍어 둔 영상으로 릴스를 만들까요?', why: '영상을 고르면 바로 편집을 시작해요.', open: { kind: 'pick' } },
    { id: 'paste', title: '받은 협찬 제안을 정리할까요?', why: '조건과 빠진 내용을 찾아 줄게요.', open: { kind: 'paste' } },
    { id: 'connect', title: '인스타그램을 연결할까요?', why: '잘된 릴스를 보고 다음에 찍을 것을 골라 줄게요.', open: { kind: 'connect' } },
  ].slice(0, 3) as Suggestion[];
