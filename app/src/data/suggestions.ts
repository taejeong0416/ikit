import type { Project } from '../editor/project';
import { CAN_CONNECT } from './channel';
import { feeOf, isFree, isVideo, lateDays, postName, type Deal } from './example';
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
    | { kind: 'edit' | 'reply' | 'deal' | 'publish'; dealId: string }
    | { kind: 'shoot'; id: string }
    | { kind: 'plan' | 'talk' | 'pick' | 'paste' | 'connect' };
};

// keys는 넘길 때 릴스에 적는 이름이다
export type Check = { text: string; done: boolean; skipped: boolean; keys: string[] };
export const isLeft = ({ done, skipped }: Check) => !done && !skipped;
export const skippedIn = (checks: Check[]) => checks.filter(({ skipped }) => skipped).length;
// 남은 조건이 없을 때. 넘긴 것이 있으면 다 지켰다고 하지 않는다
export const keptText = (skipped: number, gap = ' ') =>
  skipped > 0 ? `조건 ${countWord(skipped)} 가지를${gap}넘겼어요` : `조건을 다${gap}지켰어요`;

const checkOf = (project: Project | null, text: string, done: boolean, keys: string[]): Check => ({
  text,
  done,
  skipped: !done && project !== null && keys.every((key) => isSkipped(project, key)),
  keys,
});

const hasAd = (caption: string) => caption.split('\n')[0].includes('#광고');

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
    // 광고 표시는 올릴 준비에서 확인하고, 넘겼을 때만 여기에도 남긴다
    ...(project && isSkipped(project, AD_KEY) && !hasAd(project.post.text) ? [checkOf(project, '캡션 첫 줄에 #광고 적기', false, [AD_KEY])] : []),
  ];
}

// 올리기 전에 캡션과 영상을 함께 확인한다
export function publishChecks(guide: Guide, project: Project, caption: string): Check[] {
  const { phrases, banned } = checkGuide(guide, project);
  const has = (text: string) => caption.replace(/\s/g, '').includes(text.replace(/\s/g, ''));
  const ad = hasAd(caption);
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
  // 답장했거나 이미 시작한 일인지
  isDone: (id: string) => boolean;
  // 완성본을 만든 협찬인지
  isMade: (dealId: string) => boolean;
  // 편집을 시작한 협찬에서 남은 것의 수. 시작하지 않았으면 null이다
  leftOf: (dealId: string) => number | null;
  // 그 협찬에서 넘긴 조건의 수
  skippedOf: (dealId: string) => number;
  shoots: Shoot[];
};

const dueOf = (days: number | undefined, text: string) => (days === undefined ? undefined : { in: days, text });
const isSoon = (days: number | undefined) => days === 0 || days === 1;
// 오늘, 내일, 지난 것, 그 뒤의 순서. 지난 일이 쌓여도 오늘과 내일까지인 일이 밀려나지 않게 한다
export const dayRank = (days: number | undefined) => (days === undefined ? 1000 : days < 0 ? 1.5 : days);
const byDue = (a: Suggestion, b: Suggestion) => dayRank(a.due?.in) - dayRank(b.due?.in);

// 받침이 있으면 "을", 없으면 "를"을 붙인다
const withEul = (word: string) => `${word}${(word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? '을' : '를'}`;

const dayText = (days: number) => (days === 0 ? '오늘' : days === 1 ? '내일' : days > 0 ? `${days}일 뒤` : `${-days}일 지났어요`);
// 올리고 이만큼 지나도록 입금일을 모르면 확인하게 한다
const PAYDAY_WAIT = 14;

// 만들고 올리는 협찬에서 지금 할 일
function makingSuggestion(deal: Deal, { isMade, leftOf, skippedOf, shoots }: Now): Suggestion {
  const { id, short, postIn, draftIn, due } = deal;
  const made = isMade(id);
  const left = leftOf(id);
  const shoot = left === null ? shoots.find(({ dealId }) => dealId === id) : undefined;
  const drafting = draftIn !== undefined && !deal.draftSent;
  const draftDue = drafting ? { in: draftIn, text: draftIn < 0 ? `초안 보낼 날이 ${dayText(draftIn)}` : `${dayText(draftIn)}까지 초안` } : undefined;
  const postDue = dueOf(postIn, postIn !== undefined && postIn < 0 ? `올릴 날이 ${dayText(postIn)}` : due);
  // 초안 보낼 날과 올릴 날 가운데 먼저 오는 날
  const first = draftDue && (postDue === undefined || draftDue.in <= postDue.in) ? draftDue : postDue;
  const video = isVideo(deal) || left !== null || shoot !== undefined;
  const reel = /릴스/.test(deal.work) ? '릴스' : postName(deal) === '게시물' ? '게시물' : '영상';
  if (drafting && (made || !video)) {
    return { id, title: `${short} 초안을 보낼까요?`, why: '보냈으면 협찬에서 초안 보냈어요를 눌러 주세요.', due: draftDue, open: { kind: 'deal', dealId: id } };
  }
  if (made && left !== null) {
    return { id, title: `만들어 둔 ${short} ${withEul(reel)} 올릴까요?`, why: skippedOf(id) > 0 ? `협찬 ${keptText(skippedOf(id))}.` : '캡션을 쓰고 협찬 조건을 확인해요.', due: postDue, open: { kind: 'publish', dealId: id } };
  }
  if (made || !video) {
    return { id, title: `${short} ${withEul(postName(deal))} ${postIn !== undefined && postIn > 1 ? '준비할까요?' : '올릴까요?'}`, why: '올렸으면 협찬에서 올렸어요를 눌러 주세요.', due: postDue, open: { kind: 'deal', dealId: id } };
  }
  if (shoot) return { ...shootSuggestion(shoot), id, due: first };
  return {
    id,
    title: left === null ? `${short} ${withEul(reel)} 만들까요?` : `${short} ${withEul(reel)} 이어서 편집할까요?`,
    why:
      left === null
        ? '찍어 둔 영상을 고르면 바로 시작해요.'
        : left > 0
          ? `협찬 조건이 ${countWord(left)} 가지 남았어요.`
          : `협찬 ${keptText(skippedOf(id))}.`,
    due: first,
    open: { kind: 'edit', dealId: id },
  };
}

function visitSuggestion({ id, brand, visitIn, short, postIn, due, work }: Deal): Suggestion[] {
  const open = { kind: 'deal', dealId: id } as const;
  if (visitIn !== undefined && visitIn < 0) return [{ id, title: `${brand}에 다녀왔나요?`, why: '다녀왔으면 협찬에서 방문했어요를 눌러 주세요.', due: { in: visitIn, text: `방문일이 ${dayText(visitIn)}` }, open }];
  if (visitIn !== undefined && visitIn <= 1) return [{ id, title: `${dayText(visitIn)} ${brand}에 가는 날이에요`, why: '협찬 조건을 한 번 더 읽고 가요.', due: { in: visitIn, text: due }, open }];
  if (postIn !== undefined && postIn <= 1) return [{ id, title: `${short} ${withEul(postName({ work }))} 올릴까요?`, why: '올렸으면 협찬에서 알려 주세요.', due: { in: postIn, text: `${dayText(postIn)} 올리기` }, open }];
  return [];
}

// 늦은 입금과, 올리고 오래 지나도록 모르는 입금일
function paySuggestion(deal: Deal): Suggestion[] {
  if (deal.stage !== '게시') return [];
  const { id, short, payIn, postedIn } = deal;
  const open = { kind: 'deal', dealId: id } as const;
  const mark = feeOf(deal).replace(' 원', '');
  const late = lateDays(deal);
  if (late > 0) return [{ id, title: `${short} 협찬비가 들어왔나요?`, why: '아직이면 브랜드에 보낼 확인 글을 써 줄게요.', due: { in: -late, text: `입금이 ${late}일 늦었어요` }, mark, open }];
  if (payIn === undefined && !isFree(deal) && postedIn !== undefined && postedIn <= -PAYDAY_WAIT) {
    return [{ id, title: `${short} 입금일을 확인할까요?`, why: `올린 지 ${-postedIn}일이 지났어요.`, mark, open }];
  }
  return [];
}

// 협찬에서 할 일. 만들고 올리고 갈 일, 오늘이나 내일까지인 답장, 가장 급한 답장과 입금 하나씩을 앞에 둔다
function dealSuggestions(now: Now) {
  const { deals, isDone } = now;
  // 예시 협찬은 올린 것으로 옮길 수 없으므로 만들 릴스만 제안한다
  const canMake = (deal: Deal) => deal.own || (isVideo(deal) && !now.isMade(deal.id));
  const work = deals.flatMap((deal) =>
    deal.stage === '제작' ? (canMake(deal) ? [makingSuggestion(deal, now)] : []) : deal.stage === '방문' ? visitSuggestion(deal) : [],
  );
  const [pay, ...pays] = deals.flatMap(paySuggestion).sort((a, b) => (a.due?.in ?? 0) - (b.due?.in ?? 0));
  const offers = deals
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
  const isFirst = (offer: Suggestion, i: number) => i === 0 || isSoon(offer.due?.in);
  return {
    first: [...offers.filter(isFirst), ...(pay ? [pay] : []), ...work].sort(byDue),
    later: [...offers.filter((offer, i) => !isFirst(offer, i)), ...pays],
  };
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
  const all = [...first, ...freeShoots(now).map(shootSuggestion)];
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

// 협찬에 묶인 촬영은 그 협찬의 할 일로 나온다. 아직 답하는 중인 협찬의 것만 따로 보인다
const freeShoots = ({ shoots, deals }: Now) =>
  shoots.filter(({ dealId }) => dealId === null || deals.some(({ id, stage }) => id === dealId && stage === '제안'));

// 인스타그램을 연결하지 않았을 때. started는 내 협찬이나 릴스가 있는지이고, 있으면 할 일만 보인다
export function firstSuggestions(now: Now, started = false): Suggestion[] {
  const { first, later } = dealSuggestions(now);
  const start: Suggestion[] = started ? [] : [
    { id: 'pick', title: '찍어 둔 영상으로 릴스를 만들까요?', why: '영상을 고르면 바로 편집을 시작해요.', open: { kind: 'pick' } },
    { id: 'paste', title: '받은 협찬 제안을 정리할까요?', why: '조건과 빠진 내용을 찾아 줄게요.', open: { kind: 'paste' } },
    ...(CAN_CONNECT
      ? [{ id: 'connect', title: '인스타그램을 연결할까요?', why: '잘된 릴스를 보고 다음에 찍을 것을 골라 줄게요.', open: { kind: 'connect' } } as const]
      : []),
  ];
  return [...first, ...freeShoots(now).map(shootSuggestion), ...later, ...start].slice(0, 3);
}
