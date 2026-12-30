import { formatDay } from '../editor/timeline';
import type { Channel, Connection, Failure, Profile } from './channel';
import type { Cover } from './covers';
import { textOr } from './deals';
import type { Message } from './example';
import type { Metric, Posted } from './insights';

// Meta Graph API의 응답을 앱의 모양으로 바꾼다. 없거나 모양이 다른 값은 비워 둔다

type Json = Record<string, unknown>;
export type Metrics = Partial<Record<Metric, number>>;

const jsonOf = (value: unknown): Json => (typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Json) : {});
const listOf = (value: unknown): Json[] => {
  const { data } = jsonOf(value);
  return Array.isArray(data) ? data.map(jsonOf) : [];
};
const countOr = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined);

// 2026-12-28T09:30:00+0000 모양이다. Hermes가 읽도록 시간대에 쌍점을 넣는다
function dateOr(value: unknown) {
  const date = new Date((textOr(value) ?? '').replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function failureOf(value: unknown): Failure | null {
  const { error } = jsonOf(value);
  if (error === undefined) return null;
  const code = countOr(jsonOf(error).code) ?? 0;
  // 토큰이 끝났거나 허락한 권한이 없어졌다
  if (code === 190 || code === 102 || code === 10 || (code >= 200 && code < 300)) return 'disconnected';
  return [4, 17, 32, 613].includes(code) ? 'busy' : 'unknown';
}

export const isPersonal = (value: unknown) => textOr(jsonOf(value).account_type)?.toUpperCase() === 'PERSONAL';

export function profileOf(value: unknown): Profile | null {
  const user = jsonOf(value);
  const username = textOr(user.username);
  if (!username) return null;
  return {
    name: textOr(user.name) ?? username,
    handle: `@${username}`,
    followers: countOr(user.followers_count),
    picture: textOr(user.profile_picture_url) ?? undefined,
  };
}

export function metricsOf(value: unknown): Metrics {
  const found = listOf(value);
  const read = (name: string) => {
    const metric = found.find((one) => one.name === name);
    const values = Array.isArray(metric?.values) ? metric.values : [];
    return countOr(jsonOf(values[0]).value) ?? countOr(jsonOf(metric?.total_value).value);
  };
  const [views, skipped, watched] = [read('views'), read('reels_skip_rate'), read('ig_reels_avg_watch_time')];
  return {
    views: views === undefined ? undefined : views / 10000,
    kept: skipped === undefined || skipped > 100 ? undefined : 100 - skipped,
    // 1000분의 1초로 온다
    watch: watched === undefined ? undefined : watched / 1000,
    saves: read('saved'),
    shares: read('shares'),
  };
}

const NAME_CHARS = 14;
// 릴스에는 제목이 없어 캡션의 첫 줄을 이름으로 쓴다. 별표는 화면에서 밑줄이 되므로 뺀다
function nameOf(caption: unknown, date: Date) {
  const line = [...(textOr(caption) ?? '').split('\n')[0].replace(/#\S+|[*"]/g, '').trim()];
  if (line.length === 0) return `${formatDay(date)} 릴스`;
  return `"${line.length > NAME_CHARS ? `${line.slice(0, NAME_CHARS).join('').trim()}…` : line.join('')}" 릴스`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
const daysAgo = (date: Date, now: Date) => Math.max(0, Math.round((midnight(now) - midnight(date)) / DAY_MS));

// 올린 날짜를 읽을 수 있는 릴스만 최신순으로 고른다
const reelsOf = (media: unknown) =>
  listOf(media)
    .flatMap((one) => {
      const [id, date] = [textOr(one.id), dateOr(one.timestamp)];
      return id && date && one.media_product_type === 'REELS' ? [{ id, date, caption: one.caption, cover: textOr(one.thumbnail_url) }] : [];
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime());

// insights는 릴스 id마다 받은 응답이고, day2는 올린 지 이틀째에 저장해 둔 숫자다
export function postsOf(media: unknown, insights: Json, day2: Record<string, Metrics>, now = new Date()): Posted[] {
  return reelsOf(media).map(({ id, date, caption }) => {
    const ago = daysAgo(date, now);
    const saved = ago >= 2 ? day2[id] : undefined;
    // 두 기준을 섞지 않도록 저장한 숫자에 빠진 지표를 누적 숫자로 채우지 않는다
    return { id, name: nameOf(caption, date), ago, basis: saved ? 'day2' : 'total', ...(saved ?? metricsOf(insights[id])) };
  });
}

export const coversOf = (media: unknown): Record<string, Cover> =>
  Object.fromEntries(reelsOf(media).flatMap(({ id, cover }) => (cover ? [[id, cover]] : [])));

// 가장 자주 올린 시간. 셋 가운데 하나도 그 시간이 아니면 보통이라고 하지 않는다
export function myHourOf(media: unknown): number | null {
  const hours = reelsOf(media).map(({ date }) => date.getHours());
  const countOf = (hour: number) => hours.filter((one) => one === hour).length;
  const [top] = [...hours].sort((a, b) => countOf(b) - countOf(a));
  return top !== undefined && countOf(top) >= Math.max(2, hours.length / 3) ? top : null;
}

export function agoText(date: Date, now: Date) {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  return minutes < 24 * 60 ? `${Math.floor(minutes / 60)}시간 전` : `${Math.floor(minutes / (24 * 60))}일 전`;
}

// 릴스마다 받은 댓글을 최신순으로 모은다. 내가 쓴 댓글과 이미 답한 댓글은 뺀다
export function messagesOf(comments: unknown[], handle: string, now = new Date()): Message[] {
  const nameOfWriter = (one: Json) => textOr(one.username) ?? textOr(jsonOf(one.from).username);
  const isMine = (one: Json) => `@${nameOfWriter(one)}` === handle;
  return comments
    .flatMap(listOf)
    .flatMap((one) => {
      const [id, text, date] = [textOr(one.id), textOr(one.text), dateOr(one.timestamp)];
      if (!id || !text || !date || isMine(one) || listOf(one.replies).some(isMine)) return [];
      return [{ date, message: { id, name: nameOfWriter(one) ?? '이름 모름', when: agoText(date, now), text } }];
    })
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map(({ message }) => message);
}

// 날마다 {"0": 12, "1": 8, …} 모양으로 온 것을 시간마다 평균 낸다. 빈 시간이 있으면 쓰지 않는다
// 몇 시를 0으로 세는지는 문서에 없어 연결할 때 확인한다
export function onlineOf(value: unknown): number[] | null {
  const { values } = listOf(value).find(({ name }) => name === 'online_followers') ?? {};
  const days = Array.isArray(values) ? values.map((day) => jsonOf(jsonOf(day).value)) : [];
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const counts = days.flatMap((day) => countOr(day[hour]) ?? []);
    return counts.length > 0 ? counts.reduce((sum, count) => sum + count, 0) / counts.length : null;
  });
  const known = hours.flatMap((count) => count ?? []);
  const peak = Math.max(...known);
  return known.length === 24 && peak > 0 ? known.map((count) => (count / peak) * 100) : null;
}

export type Answers = {
  profile: unknown;
  media: unknown;
  // 릴스 id마다 받은 지표
  insights: Json;
  // 릴스마다 받은 댓글
  comments: unknown[];
  online: unknown;
  day2: Record<string, Metrics>;
};

// 지표와 접속 시간의 오류는 그 칸만 비우고, 나머지 오류는 불러오지 못한 것으로 본다
export function connectionFrom({ profile, media, insights, comments, online, day2 }: Answers, now = new Date()): Connection {
  const failed = [profile, media, ...comments].map(failureOf).find((reason) => reason !== null);
  if (failed) return { state: 'failed', reason: failed };
  if (isPersonal(profile)) return { state: 'failed', reason: 'personal' };
  const me = profileOf(profile);
  if (!me) return { state: 'failed', reason: 'unknown' };
  const channel: Channel = {
    profile: me,
    posts: postsOf(media, insights, day2, now),
    covers: coversOf(media),
    messages: messagesOf(comments, me.handle, now),
    // 비서의 기억은 relay.ts가 따로 붙인다
    about: [],
    online: onlineOf(online),
    myHour: myHourOf(media),
  };
  return { state: 'on', channel };
}
