// 올린 지 이틀째에 저장해 둔 숫자이거나 지금까지 쌓인 숫자다. 같은 기준끼리만 비교한다
export type Basis = 'day2' | 'total';
// 플랫폼이 주지 않은 지표는 비워 둔다
export type Posted = {
  id: string;
  name: string;
  // 며칠 전에 올렸는지
  ago: number;
  // 적지 않으면 이틀째의 숫자다
  basis?: Basis;
  // 완성된 모습부터 보여 줬는지. 모르면 비워 둔다
  resultFirst?: boolean;
  // 만
  views?: number;
  // 3초 넘게 본 사람의 비율(%)
  kept?: number;
  // 평균 시청 시간(초)
  watch?: number;
  saves?: number;
  shares?: number;
};
export type Metric = 'views' | 'kept' | 'watch' | 'saves' | 'shares';

const RECENT = 10;
// 평소를 셈하는 데 필요한 릴스의 수
const LEAST = 4;
const DAY2 = 2;
const SETTLED = 7;
// 평소와 많이 다르다고 보는 배수
const FAR = 1.5;
const BETTER = 1.1;

export const METRIC_NAMES: Record<Metric, string> = {
  views: '조회',
  kept: '3초 넘게 본 사람',
  watch: '평균 시청 시간',
  saves: '저장',
  shares: '공유',
};

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  return sorted.length % 2 === 1 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export const basisOf = ({ basis = 'day2' }: Posted) => basis;
const isReady = (post: Posted) => basisOf(post) === 'day2' || post.ago >= SETTLED;
const readyIn = (basis: Basis, posts: Posted[]) => posts.filter((post) => isReady(post) && basisOf(post) === basis);

// 최근 릴스 10개. 더 오래된 릴스는 비슷한 때 올린 10개와 비교한다. posts는 최신순이고, 비교할 수 없으면 비어 있다
export function groupOf(post: Posted, posts: Posted[]) {
  const ready = readyIn(basisOf(post), posts);
  const index = ready.indexOf(post);
  if (index < 0 || ready.length < LEAST) return [];
  const from = Math.max(0, index - RECENT + 1);
  return ready.slice(from, from + RECENT);
}

export const groupName = (post: Posted, posts: Posted[]) =>
  readyIn(basisOf(post), posts).indexOf(post) < RECENT ? '최근' : '비슷한 때 올린';

export function usualOf(metric: Metric, group: Posted[]) {
  const values = group.flatMap((post) => post[metric] ?? []);
  return values.length < LEAST ? null : median(values);
}

export type Tag = { metric: Metric; ratio: number };

// 0은 몇 배인지 말할 수 없어 비운다
function ratioIn(metric: Metric, post: Posted, group: Posted[]) {
  const [value, usual] = [post[metric], usualOf(metric, group)];
  return value && usual ? value / usual : null;
}

const distance = (ratio: number) => Math.abs(Math.log(ratio));
const farthest = (metrics: Metric[], post: Posted, group: Posted[]) =>
  metrics.reduce<Tag | null>((best, metric) => {
    const ratio = ratioIn(metric, post, group);
    return ratio !== null && (!best || distance(ratio) > distance(best.ratio)) ? { metric, ratio } : best;
  }, null);

const farTag = (post: Posted, posts: Posted[]) => farthest(['saves', 'shares', 'views'], post, groupOf(post, posts));

// 평소와 많이 다른 릴스에만 붙인다
export function tagOf(post: Posted, posts: Posted[]): Tag | null {
  const far = farTag(post, posts);
  return far && distance(far.ratio) >= Math.log(FAR) ? far : null;
}

export const canCompare = (post: Posted, posts: Posted[]) => farTag(post, posts) !== null;

// 비교하기까지 남은 날이나 더 올릴 릴스의 수. 둘 다 말할 수 없으면 more가 0이다
export type Wait = { days: number } | { more: number };

// 이틀이 안 된 릴스는 이틀째의 숫자를 저장하게 된다
const nextBasis = (post: Posted): Basis => (post.ago < DAY2 ? 'day2' : basisOf(post));
// 앞으로 올리는 릴스는 이틀째의 숫자끼리 비교한다
const moreOf = (posts: Posted[]) => Math.max(0, LEAST - posts.filter((post) => nextBasis(post) === 'day2').length);

export function waitOf(post: Posted, posts: Posted[]): Wait | null {
  if (groupOf(post, posts).length > 0) return null;
  const basis = nextBasis(post);
  const ages = posts.filter((one) => nextBasis(one) === basis).map(({ ago }) => ago).sort((a, b) => b - a);
  if (ages.length < LEAST) return { more: moreOf(posts) };
  return { days: (basis === 'day2' ? DAY2 : SETTLED) - Math.min(post.ago, ages[LEAST - 1]) };
}

export const afterText = (days: number) => (days === 1 ? '내일' : days === 2 ? '이틀 뒤에' : `${days}일 뒤에`);

export function waitText(wait: Wait) {
  if ('days' in wait) return `비교할 릴스의 숫자가 아직 늘고 있어요. ${afterText(wait.days)} 평소와 비교해 줄게요.`;
  return wait.more > 0
    ? `릴스를 ${wait.more}개 더 올리면 평소와 비교해 줄게요. 그때까지는 숫자만 보여 줘요.`
    : '비교할 숫자가 모자라서 지금은 숫자만 보여 줘요.';
}

export const ratioText = (ratio: number) => `${ratio.toFixed(1)}배`;
export const withGa = (metric: Metric) => `${METRIC_NAMES[metric]}${metric === 'saves' ? '이' : '가'}`;
export const tagNote = (tag: Tag | null) => (tag ? `${withGa(tag.metric)} 평소의 ${ratioText(tag.ratio)}` : '평소와 비슷해요');
export const noteOf = (post: Posted, posts: Posted[]) =>
  canCompare(post, posts) ? tagNote(tagOf(post, posts)) : '아직 비교할 수 없어요';
export const tagText = ({ metric, ratio }: Tag) => `${METRIC_NAMES[metric]} ${ratioText(ratio)}`;

// 비교할 수 없으면 usual이 null이다
export type Compared = { metric: Metric; value: number; usual: number | null; farthest: boolean };

export function compare(post: Posted, posts: Posted[]): Compared[] {
  const group = groupOf(post, posts);
  const metrics: Metric[] = ['kept', 'watch', 'saves', 'shares'];
  const far = farthest(metrics, post, group);
  // 평소와 비슷하면 아무것도 강조하지 않는다
  const marked = far !== null && distance(far.ratio) >= Math.log(BETTER);
  const shown: Metric[] = group.length > 0 ? metrics : ['views', ...metrics];
  return shown.flatMap((metric) => {
    const value = post[metric];
    return value === undefined ? [] : [{ metric, value, usual: usualOf(metric, group), farthest: marked && metric === far.metric }];
  });
}

export const rankOf = (post: Posted, metric: Metric, posts: Posted[]) =>
  groupOf(post, posts).filter((other) => (other[metric] ?? 0) > (post[metric] ?? 0)).length + 1;

// 숫자를 읽는 법. weakStart면 첫 장면부터 바꿔 보게 한다
export function readPost(post: Posted, posts: Posted[]): { text: string; weakStart: boolean } {
  const wait = waitOf(post, posts);
  if (wait) {
    const young = 'days' in wait && post.ago < DAY2;
    return {
      weakStart: false,
      text: young ? `올린 지 이틀이 안 돼서 숫자가 아직 늘고 있어요. ${afterText(wait.days)} 평소와 비교해 줄게요.` : waitText(wait),
    };
  }
  const group = groupOf(post, posts);
  const ratio = (metric: Metric) => ratioIn(metric, post, group);
  const [kept, watch] = [ratio('kept'), ratio('watch')];
  if (kept === null || watch === null) return readPart(kept, watch);
  if (kept <= 1 / BETTER) {
    return {
      weakStart: true,
      text:
        watch <= 1 / BETTER
          ? '첫 3초에 많이 넘겼고, 남은 사람도 평소보다 짧게 봤어요. 첫 장면부터 바꿔 볼 만해요.'
          : '첫 3초에 많이 넘겼어요. 남은 사람은 평소만큼 봤으니 첫 장면만 바꿔 볼 만해요.',
    };
  }
  if (kept >= BETTER && watch >= BETTER) {
    const more = (['saves', 'shares'] as const).filter((metric) => (ratio(metric) ?? 0) >= FAR).map((metric) => METRIC_NAMES[metric]);
    const also = more.length > 0 ? ` ${more.join('과 ')}도 평소보다 많아요.` : '';
    return { weakStart: false, text: `첫 3초에 넘긴 사람이 적었고, 남은 사람도 평소보다 오래 봤어요.${also}` };
  }
  return { weakStart: false, text: '첫 3초에 넘긴 사람과 시청 시간이 평소와 비슷해요.' };
}

// 첫 3초나 시청 시간이 오지 않았을 때 있는 것만 읽는다
function readPart(kept: number | null, watch: number | null) {
  const read = (ratio: number, more: string, less: string, same: string) => (ratio >= BETTER ? more : ratio <= 1 / BETTER ? less : same);
  if (kept !== null) {
    return {
      weakStart: kept <= 1 / BETTER,
      text: read(
        kept,
        '첫 3초에 넘긴 사람이 평소보다 적었어요.',
        '첫 3초에 많이 넘겼어요. 첫 장면부터 바꿔 볼 만해요.',
        '첫 3초에 넘긴 사람이 평소와 비슷해요.',
      ),
    };
  }
  if (watch === null) return { weakStart: false, text: '첫 3초에 넘긴 사람과 시청 시간은 비교할 숫자가 아직 없어요.' };
  return { weakStart: false, text: read(watch, '평소보다 오래 봤어요.', '평소보다 짧게 봤어요.', '시청 시간이 평소와 비슷해요.') };
}

// 완성된 모습부터 보여 준 릴스의 저장이 평소의 몇 배인지. 견줄 것이 없으면 null이다
export function resultFirstLift(posts: Posted[]) {
  const day2 = readyIn('day2', posts);
  const ready = day2.length >= LEAST ? day2 : readyIn('total', posts);
  const saves = ready.flatMap((post) => (post.resultFirst ? (post.saves ?? []) : []));
  const usual = usualOf('saves', ready.slice(0, RECENT));
  return { count: saves.length, ratio: saves.length > 0 && usual ? median(saves) / usual : null };
}

export type Standout = { post: Posted; tag: Tag };

// 최근에 평소와 많이 달랐던 릴스. 잘된 것이 앞이다
const standouts = (posts: Posted[]): Standout[] =>
  posts
    .filter((post) => canCompare(post, posts))
    .slice(0, RECENT)
    .flatMap((post) => {
      const tag = tagOf(post, posts);
      return tag ? [{ post, tag }] : [];
    })
    .sort((a, b) => b.tag.ratio - a.tag.ratio);

// 가장 잘된 릴스
export const bestOf = (posts: Posted[]) => standouts(posts).find(({ tag }) => tag.ratio > 1) ?? null;

export type Summary =
  | { kind: 'resultFirst'; count: number; ratio: number }
  | ({ kind: 'standout' } & Standout)
  | { kind: 'usual' }
  | { kind: 'wait'; wait: Wait };

// 분석의 제목으로 삼을 것
export function summaryOf(posts: Posted[]): Summary {
  const { count, ratio } = resultFirstLift(posts);
  if (count >= 3 && ratio !== null && ratio >= BETTER) return { kind: 'resultFirst', count, ratio };
  if (posts.some((post) => canCompare(post, posts))) {
    const top = bestOf(posts) ?? standouts(posts).at(-1);
    return top ? { kind: 'standout', ...top } : { kind: 'usual' };
  }
  const waits = posts.map((post) => waitOf(post, posts));
  const days = waits.flatMap((wait) => (wait && 'days' in wait ? wait.days : []));
  if (days.length > 0) return { kind: 'wait', wait: { days: Math.min(...days) } };
  return { kind: 'wait', wait: { more: waits.every((wait) => wait !== null) ? moreOf(posts) : 0 } };
}

// 만 단위 아래는 그대로 적고, 넘으면 3.2만처럼 줄인다
export const countText = (count: number) =>
  count < 10000 ? Math.round(count).toLocaleString('ko-KR') : `${Math.floor(count / 1000) / 10}만`;

export function hourText(hour: number) {
  const part = hour < 6 ? '새벽' : hour < 12 ? '오전' : hour < 18 ? '오후' : hour < 21 ? '저녁' : '밤';
  return `${part} ${hour % 12 === 0 ? 12 : hour % 12}시`;
}
// 접속이 가장 많은 시간과 그보다 한 시간 이른 올릴 시간
export function bestHours(online: number[]) {
  const peak = online.indexOf(Math.max(...online));
  return { peak, post: (peak + 23) % 24 };
}
