// 올린 지 이틀째에 받은 숫자이거나 지금까지 쌓인 숫자다. 같은 기준끼리만 비교한다
export type Basis = 'day2' | 'total';
export type Metric = 'views' | 'kept' | 'watch' | 'saves' | 'shares';
// 조회는 만 회, kept는 조회 가운데 3초 넘게 본 비율(%), watch는 한 번 볼 때의 평균 시청 시간(초)
// 플랫폼이 주지 않은 지표는 비워 둔다
export type Metrics = Partial<Record<Metric, number>>;
export type Posted = {
  id: string;
  name: string;
  // 올린 때(ms)
  at: number;
  // 올린 뒤로 24시간이 몇 번 지났는지
  ago: number;
  // 완성된 모습부터 보여 줬는지. 모르면 비워 둔다
  resultFirst?: boolean;
  // 릴스의 길이. 모르면 비워 둔다
  seconds?: number;
  // 올린 지 48-72시간에 받은 숫자
  day2?: Metrics;
  total?: Metrics;
};

export const DAY_MS = 24 * 60 * 60 * 1000;
export const daysSince = (at: number, now: number) => Math.max(0, Math.floor((now - at) / DAY_MS));

const RECENT = 10;
// 평소를 셈하는 데 필요한 릴스의 수
const LEAST = 4;
const DAY2 = 2;
const SETTLED = 7;
// 이보다 오래된 릴스를 보고 다음 주제를 권하지 않는다
const FRESH_DAYS = 90;
// 평소와 뚜렷하게 다르다고 보는 가장 작은 배수
const FAR: Record<Metric, number> = { views: 1.5, saves: 1.5, shares: 1.5, kept: 1.2, watch: 1.2 };
// 릴스마다 평소에서 벗어난 폭의 중앙값의 3배. 정규분포라면 스무 개에 하나쯤만 넘는다
const SPREADS = 3;
// 횟수를 세는 지표는 평소와 차이가 모두 이만큼은 되어야 한다
const LEAST_COUNT = 5;
// 1회가 얼마인지
const ONE: Metrics = { views: 1 / 10000, saves: 1, shares: 1 };
// 길이가 이 배수 안에 있으면 비슷한 릴스다
const NEAR = 1.5;

export const METRIC_NAMES: Record<Metric, string> = {
  views: '조회',
  kept: '3초 넘게 본 비율',
  watch: '평균 시청 시간',
  saves: '저장',
  shares: '공유',
};

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  return sorted.length % 2 === 1 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// 누적 숫자는 7일이 지나야 비교에 쓴다
const isReady = (post: Posted, basis: Basis) => post[basis] !== undefined && (basis === 'day2' || post.ago >= SETTLED);
const readyIn = (basis: Basis, posts: Posted[]) => posts.filter((post) => isReady(post, basis));

// 무엇으로 비교하는지. 이틀째 숫자가 네 개가 되기 전에는 누적끼리 비교하고, 아직 비교할 수 없으면 null이다
export const basisOf = (post: Posted, posts: Posted[]): Basis | null =>
  (['day2', 'total'] as const).find((basis) => isReady(post, basis) && readyIn(basis, posts).length >= LEAST) ?? null;
// 비교할 수 없을 때는 지금까지의 숫자를 보여 준다
export const shownBasis = (post: Posted, posts: Posted[]): Basis => basisOf(post, posts) ?? (post.total || !post.day2 ? 'total' : 'day2');
export const numbersOf = (post: Posted, posts: Posted[]): Metrics => post[shownBasis(post, posts)] ?? {};

// 최근 릴스 10개. 더 오래된 릴스는 비슷한 때 올린 10개와 비교한다. posts는 최신순이고, 비교할 수 없으면 비어 있다
export function groupOf(post: Posted, posts: Posted[]) {
  const basis = basisOf(post, posts);
  if (!basis) return [];
  const ready = readyIn(basis, posts);
  const from = Math.max(0, ready.indexOf(post) - RECENT + 1);
  return ready.slice(from, from + RECENT);
}

export function groupName(post: Posted, posts: Posted[]) {
  const basis = basisOf(post, posts);
  return basis && readyIn(basis, posts).indexOf(post) >= RECENT ? '비슷한 때 올린' : '최근';
}

// 1에서 몇 배로 벗어났는지. 절반과 두 배가 같고, 0은 끝없이 멀다
const distance = (ratio: number) => Math.abs(Math.log(ratio));

// 시청 시간은 길이가 비슷한 릴스끼리만 견준다. 길이를 모르면 견줄 것이 없다
const isAlike = (metric: Metric, { seconds: a }: Posted, { seconds: b }: Posted) =>
  metric !== 'watch' || (a !== undefined && b !== undefined && distance(a / b) <= Math.log(NEAR));

function peersOf(metric: Metric, post: Posted, posts: Posted[]) {
  const basis = basisOf(post, posts);
  if (!basis) return [];
  return groupOf(post, posts).flatMap((one) => (isAlike(metric, post, one) ? (one[basis]?.[metric] ?? []) : []));
}

export function usualOf(metric: Metric, post: Posted, posts: Posted[]) {
  const values = peersOf(metric, post, posts);
  return values.length < LEAST ? null : median(values);
}

// 몇 회 안 되는 차이는 배수가 커도 우연으로 본다
const isEnough = (metric: Metric, value: number, usual: number) => {
  const one = ONE[metric];
  return one === undefined || (usual >= LEAST_COUNT * one && Math.abs(value - usual) >= LEAST_COUNT * one);
};

export type Tag = { metric: Metric; ratio: number };

// 정한 배수보다 벗어났으면 그 배수와, 원래 그만큼 오르내리는 계정인지를 준다
function gapIn(metric: Metric, post: Posted, posts: Posted[]) {
  const [value, usual] = [numbersOf(post, posts)[metric], usualOf(metric, post, posts)];
  if (value === undefined || !usual || !isEnough(metric, value, usual)) return null;
  const ratio = value / usual;
  if (distance(ratio) < Math.log(FAR[metric])) return null;
  const spread = median(peersOf(metric, post, posts).map((one) => distance(one / usual)));
  return { tag: { metric, ratio }, common: distance(ratio) < SPREADS * spread };
}

// 평소와 뚜렷하게 다를 때만 배수를 준다. 들쭉날쭉한 계정은 원래 오르내리는 폭보다 더 벗어나야 한다
function farIn(metric: Metric, post: Posted, posts: Posted[]): Tag | null {
  const gap = gapIn(metric, post, posts);
  return gap && !gap.common ? gap.tag : null;
}

const farthest = (metrics: Metric[], post: Posted, posts: Posted[]) =>
  metrics
    .flatMap((metric) => farIn(metric, post, posts) ?? [])
    .reduce<Tag | null>((best, tag) => (!best || distance(tag.ratio) > distance(best.ratio) ? tag : best), null);

// 평소와 뚜렷하게 다른 지표 모두
export const farMetrics = (post: Posted, posts: Posted[]) =>
  (Object.keys(METRIC_NAMES) as Metric[]).filter((metric) => farIn(metric, post, posts) !== null);

const TAGGED: Metric[] = ['saves', 'shares', 'views'];
// 평소와 많이 다른 릴스에만 붙인다
export const tagOf = (post: Posted, posts: Posted[]): Tag | null => farthest(TAGGED, post, posts);

export function canCompare(post: Posted, posts: Posted[]) {
  const numbers = numbersOf(post, posts);
  return TAGGED.some((metric) => numbers[metric] !== undefined && usualOf(metric, post, posts) !== null);
}

// 비교하기까지 남은 날이나 더 올릴 릴스의 수. 둘 다 말할 수 없으면 more가 0이다
export type Wait = { days: number } | { more: number };

export function waitOf(post: Posted, posts: Posted[]): Wait | null {
  if (basisOf(post, posts)) return null;
  // 이틀째 숫자가 이미 세 개 있을 때만 이틀 뒤를 약속한다
  if (post.ago < DAY2 && readyIn('day2', posts).length >= LEAST - 1) return { days: DAY2 - post.ago };
  // 막 올린 릴스의 숫자는 늦게 올 수 있다
  const coming = posts.filter(({ total, day2, ago }) => total !== undefined || day2 !== undefined || ago < SETTLED);
  if (!coming.includes(post)) return { more: 0 };
  if (coming.length < LEAST) return { more: LEAST - coming.length };
  const ages = coming.map(({ ago }) => ago).sort((a, b) => b - a);
  const days = SETTLED - Math.min(post.ago, ages[LEAST - 1]);
  return days > 0 ? { days } : { more: 0 };
}

export const afterText = (days: number) => (days === 1 ? '내일' : days === 2 ? '이틀 뒤에' : `${days}일 뒤에`);

export function waitText(wait: Wait) {
  if ('days' in wait) return `비교할 릴스의 숫자가 아직 늘고 있어요. ${afterText(wait.days)} 평소와 비교해 줄게요.`;
  return wait.more > 0
    ? `릴스를 ${wait.more}개 더 올리고 며칠 지나면 평소와 비교해 줄게요. 그때까지는 숫자만 보여 줘요.`
    : '비교할 숫자가 모자라서 지금은 숫자만 보여 줘요.';
}

export const ratioText = (ratio: number) => `${ratio.toFixed(1)}배`;
// 1보다 작은 배수를 읽는 말. under면 그보다 적다
export function partOf(ratio: number): { of: string; under: boolean } {
  if (ratio < 1 / 3) return { of: '3분의 1', under: true };
  if (ratio < 0.45) return { of: '절반', under: true };
  return ratio <= 0.55 ? { of: '절반', under: false } : { of: '3분의 2', under: ratio < 0.66 };
}
export const withGa = (metric: Metric) => `${METRIC_NAMES[metric]}${metric === 'saves' || metric === 'kept' || metric === 'watch' ? '이' : '가'}`;

export function tagNote(tag: Tag | null) {
  if (!tag) return '평소와 비슷해요';
  const { metric, ratio } = tag;
  if (ratio === 0) return `${withGa(metric)} 아직 없어요`;
  if (ratio > 1) return `${withGa(metric)} 평소의 ${ratioText(ratio)}`;
  const { of, under } = partOf(ratio);
  return `${withGa(metric)} 평소의 ${of}${under ? '보다 적어요' : ''}`;
}
export function noteOf(post: Posted, posts: Posted[]) {
  if (!canCompare(post, posts)) return '아직 비교할 수 없어요';
  const tag = tagOf(post, posts);
  return !tag && TAGGED.some((metric) => gapIn(metric, post, posts)) ? '평소에도 이만큼 오르내려요' : tagNote(tag);
}
// 표지 위에 적는 짧은 말
export function tagText({ metric, ratio }: Tag) {
  if (ratio === 0) return `${METRIC_NAMES[metric]} 없음`;
  if (ratio > 1) return `${METRIC_NAMES[metric]} ${ratioText(ratio)}`;
  const { of, under } = partOf(ratio);
  return `${METRIC_NAMES[metric]} ${of}${under ? ' 미만' : ''}`;
}

// 비교할 수 없으면 usual이 null이다
export type Compared = { metric: Metric; value: number; usual: number | null; farthest: boolean };

export function compare(post: Posted, posts: Posted[]): Compared[] {
  const metrics: Metric[] = ['kept', 'watch', 'saves', 'shares'];
  const far = farthest(metrics, post, posts);
  const numbers = numbersOf(post, posts);
  const shown: Metric[] = basisOf(post, posts) ? metrics : ['views', ...metrics];
  return shown.flatMap((metric) => {
    const value = numbers[metric];
    return value === undefined ? [] : [{ metric, value, usual: usualOf(metric, post, posts), farthest: metric === far?.metric }];
  });
}

export function rankOf(post: Posted, metric: Metric, posts: Posted[]) {
  const mine = numbersOf(post, posts)[metric] ?? 0;
  const basis = shownBasis(post, posts);
  return groupOf(post, posts).filter((other) => (other[basis]?.[metric] ?? 0) > mine).length + 1;
}

type Level = 'up' | 'down' | 'same';
const KEPT: Record<Level, [string, string]> = {
  up: ['평소보다 높아요', '평소보다 높고'],
  down: ['평소보다 낮아요', '평소보다 낮고'],
  same: ['평소와 크게 다르지 않아요', '평소와 크게 다르지 않고'],
};
const WATCH: Record<Level, string> = { up: '평소보다 길어요', down: '평소보다 짧아요', same: '평소와 크게 다르지 않아요' };

// 첫 3초와 시청 시간은 조회마다 센 숫자라 사람의 수로 말하지 않는다
function startText(kept: Level | null, watch: Level | null) {
  if (kept && watch) {
    if (kept === 'same' && watch === 'same') return '3초 넘게 본 비율과 평균 시청 시간이 평소와 크게 다르지 않아요.';
    return kept === watch
      ? `3초 넘게 본 비율이 ${KEPT[kept][1]}, 평균 시청 시간도 ${WATCH[watch]}.`
      : `3초 넘게 본 비율은 ${KEPT[kept][1]}, 평균 시청 시간은 ${WATCH[watch]}.`;
  }
  if (kept) return `3초 넘게 본 비율이 ${KEPT[kept][0]}.`;
  if (watch) return `평균 시청 시간이 ${WATCH[watch]}.`;
  return '3초 넘게 본 비율은 비교할 숫자가 없어요.';
}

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
  const level = (metric: Metric): Level | null => {
    if (numbersOf(post, posts)[metric] === undefined || usualOf(metric, post, posts) === null) return null;
    const far = farIn(metric, post, posts);
    return !far ? 'same' : far.ratio > 1 ? 'up' : 'down';
  };
  const [kept, watch] = [level('kept'), level('watch')];
  const text = startText(kept, watch);
  if (kept === 'down') {
    return { weakStart: true, text: `${text} 첫 장면${watch === 'same' || watch === 'up' ? '만' : '부터'} 바꿔 볼 만해요.` };
  }
  const more = (['saves', 'shares'] as const).filter((metric) => level(metric) === 'up');
  const too = kept === 'up' || watch === 'up' ? '도' : more.at(-1) === 'saves' ? '은' : '는';
  const also = more.length > 0 ? ` ${more.map((metric) => METRIC_NAMES[metric]).join('과 ')}${too} 평소보다 많아요.` : '';
  return { weakStart: false, text: text + also };
}

const isFresh = ({ ago }: Posted) => ago <= FRESH_DAYS;

// 완성된 모습부터 보여 준 릴스의 저장이 평소의 몇 배인지. 견줄 것이 없으면 null이다
export function resultFirstLift(posts: Posted[]) {
  const basis = readyIn('day2', posts).length >= LEAST ? 'day2' : 'total';
  const ready = readyIn(basis, posts).filter(isFresh);
  const savesIn = (list: Posted[]) => list.flatMap((post) => post[basis]?.saves ?? []);
  const [saves, all] = [savesIn(ready.filter(({ resultFirst }) => resultFirst)), savesIn(ready.slice(0, RECENT))];
  const usual = all.length < LEAST ? null : median(all);
  return { count: saves.length, ratio: saves.length > 0 && usual && isEnough('saves', median(saves), usual) ? median(saves) / usual : null };
}

export type Standout = { post: Posted; tag: Tag };

// 최근 90일에 평소와 많이 달랐던 릴스. 잘된 것이 앞이다
const standouts = (posts: Posted[]): Standout[] =>
  posts
    .filter((post) => isFresh(post) && canCompare(post, posts))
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
  // 최근 90일에 올린 릴스가 없다
  | { kind: 'rested' }
  | { kind: 'wait'; wait: Wait };

// 분석의 제목으로 삼을 것
export function summaryOf(posts: Posted[]): Summary {
  if (posts.length > 0 && !posts.some(isFresh)) return { kind: 'rested' };
  const { count, ratio } = resultFirstLift(posts);
  if (count >= 3 && ratio !== null && ratio >= FAR.saves) return { kind: 'resultFirst', count, ratio };
  if (posts.some((post) => isFresh(post) && canCompare(post, posts))) {
    const top = bestOf(posts) ?? standouts(posts).at(-1);
    return top ? { kind: 'standout', ...top } : { kind: 'usual' };
  }
  const waits = posts.flatMap((post) => waitOf(post, posts) ?? []);
  const days = waits.flatMap((wait) => ('days' in wait ? wait.days : []));
  if (days.length > 0) return { kind: 'wait', wait: { days: Math.min(...days) } };
  return { kind: 'wait', wait: { more: posts.length === 0 ? LEAST : Math.max(0, ...waits.map((wait) => ('more' in wait ? wait.more : 0))) } };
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

// 가장 자주 올린 시간. 셋 가운데 하나도 그 시간이 아니면 보통이라고 하지 않는다
export function myHourOf(posts: { at: number }[]): number | null {
  const hours = posts.map(({ at }) => new Date(at).getHours());
  const countOf = (hour: number) => hours.filter((one) => one === hour).length;
  const [top] = [...hours].sort((a, b) => countOf(b) - countOf(a));
  return top !== undefined && countOf(top) >= Math.max(2, hours.length / 3) ? top : null;
}

export function agoText(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  return minutes < 24 * 60 ? `${Math.floor(minutes / 60)}시간 전` : `${Math.floor(minutes / (24 * 60))}일 전`;
}
