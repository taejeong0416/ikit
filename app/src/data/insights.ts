// 올린 지 이틀째의 지표
export type Posted = {
  id: string;
  name: string;
  // 며칠 전에 올렸는지
  ago: number;
  // 완성된 모습부터 보여 줬는지
  resultFirst?: boolean;
  // 만
  views: number;
  // 3초 넘게 본 사람의 비율(%)
  kept: number;
  // 평균 시청 시간(초)
  watch: number;
  saves: number;
  shares: number;
};
export type Metric = 'views' | 'kept' | 'watch' | 'saves' | 'shares';

const RECENT = 10;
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

// 최근 릴스 10개. 더 오래된 릴스는 비슷한 때 올린 10개와 비교한다. posts는 최신순이다
export function groupOf(post: Posted, posts: Posted[]) {
  const index = posts.indexOf(post);
  const from = Math.max(0, index - RECENT + 1);
  return posts.slice(from, from + RECENT);
}

export const groupName = (post: Posted, posts: Posted[]) => (posts.indexOf(post) < RECENT ? '최근' : '비슷한 때 올린');

export const usualOf = (metric: Metric, group: Posted[]) => median(group.map((post) => post[metric]));

const distance = (ratio: number) => Math.abs(Math.log(ratio));
const farthest = (metrics: Metric[], ratioOf: (metric: Metric) => number) =>
  metrics.reduce((best, metric) => (distance(ratioOf(metric)) > distance(ratioOf(best)) ? metric : best));

export type Tag = { metric: Metric; ratio: number };

// 평소와 많이 다른 릴스에만 붙인다
export function tagOf(post: Posted, posts: Posted[]): Tag | null {
  const group = groupOf(post, posts);
  const ratioOf = (metric: Metric) => post[metric] / usualOf(metric, group);
  const metric = farthest(['saves', 'shares', 'views'], ratioOf);
  const ratio = ratioOf(metric);
  return distance(ratio) >= Math.log(FAR) ? { metric, ratio } : null;
}

export const ratioText = (ratio: number) => `${ratio.toFixed(1)}배`;
export const withGa = (metric: Metric) => `${METRIC_NAMES[metric]}${metric === 'saves' ? '이' : '가'}`;
export const tagNote = (tag: Tag | null) => (tag ? `${withGa(tag.metric)} 평소의 ${ratioText(tag.ratio)}` : '평소와 비슷해요');
export const tagText = ({ metric, ratio }: Tag) => `${METRIC_NAMES[metric]} ${ratioText(ratio)}`;

export type Compared = { metric: Metric; value: number; usual: number; farthest: boolean };

export function compare(post: Posted, posts: Posted[]): Compared[] {
  const group = groupOf(post, posts);
  const metrics: Metric[] = ['kept', 'watch', 'saves', 'shares'];
  const ratioOf = (metric: Metric) => post[metric] / usualOf(metric, group);
  const far = farthest(metrics, ratioOf);
  // 평소와 비슷하면 아무것도 강조하지 않는다
  const marked = distance(ratioOf(far)) >= Math.log(BETTER);
  return metrics.map((metric) => ({ metric, value: post[metric], usual: usualOf(metric, group), farthest: marked && metric === far }));
}

export const rankOf = (post: Posted, metric: Metric, posts: Posted[]) =>
  groupOf(post, posts).filter((other) => other[metric] > post[metric]).length + 1;

// 숫자를 읽는 법. weakStart면 첫 장면부터 바꿔 보게 한다
export function readPost(post: Posted, posts: Posted[]): { text: string; weakStart: boolean } {
  const group = groupOf(post, posts);
  const ratio = (metric: Metric) => post[metric] / usualOf(metric, group);
  const [kept, watch] = [ratio('kept'), ratio('watch')];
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
    const more = (['saves', 'shares'] as const).filter((metric) => ratio(metric) >= FAR).map((metric) => METRIC_NAMES[metric]);
    const also = more.length > 0 ? ` ${more.join('과 ')}도 평소보다 많아요.` : '';
    return { weakStart: false, text: `첫 3초에 넘긴 사람이 적었고, 남은 사람도 평소보다 오래 봤어요.${also}` };
  }
  return { weakStart: false, text: '첫 3초에 넘긴 사람과 시청 시간이 평소와 비슷해요.' };
}

// 완성된 모습부터 보여 준 릴스의 저장이 평소의 몇 배인지
export function resultFirstLift(posts: Posted[]) {
  const picked = posts.filter((post) => post.resultFirst);
  return { count: picked.length, ratio: median(picked.map(({ saves }) => saves)) / usualOf('saves', posts.slice(0, RECENT)) };
}

export function hourText(hour: number) {
  const part = hour < 6 ? '새벽' : hour < 12 ? '오전' : hour < 18 ? '오후' : hour < 21 ? '저녁' : '밤';
  return `${part} ${hour % 12 === 0 ? 12 : hour % 12}시`;
}
// 접속이 가장 많은 시간과 그보다 한 시간 이른 올릴 시간
export function bestHours(online: number[]) {
  const peak = online.indexOf(Math.max(...online));
  return { peak, post: (peak + 23) % 24 };
}
