import { formatDay } from '../editor/timeline';
import type { Failure, Got, Measured, Profile, Reel } from './channel';
import { textOr } from './deals';
import type { Message } from './example';
import { DAY_MS, type Metrics } from './insights';

// Meta Graph API의 응답을 앱의 모양으로 바꾼다. 없거나 모양이 다른 값은 비워 둔다
// 연결할 때 만드는 Source의 함수가 응답을 받아 여기에 넘긴다

type Json = Record<string, unknown>;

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
  // 토큰이 끝났다
  if (code === 190 || code === 102) return 'disconnected';
  // 이 자료를 읽는 권한이 없다
  if (code === 10 || (code >= 200 && code < 300)) return 'denied';
  return [4, 17, 32, 613].includes(code) ? 'busy' : 'unknown';
}

// 릴스마다 나눠 받은 응답. 한둘만 답이 없으면 그 릴스만 비우고, 끊겼거나 막혔으면 모두 받지 못한 것으로 본다
function failureIn(values: unknown[]): Failure | null {
  const failures = values.map(failureOf);
  const reason = failures.find((one) => one !== null && one !== 'unknown');
  return reason ?? (failures.length > 0 && failures.every((one) => one !== null) ? 'unknown' : null);
}

export const isPersonal = (value: unknown) => textOr(jsonOf(value).account_type)?.toUpperCase() === 'PERSONAL';

export function profileFrom(value: unknown): Got<Profile> {
  const user = jsonOf(value);
  const username = textOr(user.username);
  const failed = failureOf(value) ?? (isPersonal(value) ? 'personal' : username ? null : 'unknown');
  if (failed || !username) return { failed: failed ?? 'unknown' };
  return {
    data: {
      name: textOr(user.name) ?? username,
      handle: `@${username}`,
      followers: countOr(user.followers_count),
      picture: textOr(user.profile_picture_url) ?? undefined,
    },
  };
}

// 되풀이해 본 시간까지 세므로 릴스보다 길 수 있지만, 이 배수를 넘으면 단위가 다른 것으로 본다
const MOST_LOOPS = 3;
// 길이를 모르는 릴스의 평균 시청 시간으로 믿을 수 있는 가장 긴 초
const LONGEST_WATCH = 180;
const SHORTEST_WATCH = 0.5;

export function metricsOf(value: unknown, seconds?: number): Metrics {
  const found = listOf(value);
  const read = (name: string) => {
    const metric = found.find((one) => one.name === name);
    const values = Array.isArray(metric?.values) ? metric.values : [];
    return countOr(jsonOf(values[0]).value) ?? countOr(jsonOf(metric?.total_value).value);
  };
  const [views, skipped, watched] = [read('views'), read('reels_skip_rate'), read('ig_reels_avg_watch_time')];
  // 1000분의 1초로 온다고 보고 바꾼다
  const watch = watched === undefined ? undefined : watched / 1000;
  // 조회가 없으면 비율과 평균은 뜻이 없다
  const seen = views !== 0;
  return {
    views: views === undefined ? undefined : views / 10000,
    kept: !seen || skipped === undefined || skipped > 100 ? undefined : 100 - skipped,
    watch: seen && watch !== undefined && watch <= (seconds === undefined ? LONGEST_WATCH : seconds * MOST_LOOPS) ? watch : undefined,
    saves: read('saved'),
    shares: read('shares'),
  };
}

// 모든 릴스의 값이 말이 안 되게 작으면 단위가 다른 것으로 보고 그 지표를 비운다
export function dropOddUnits(list: Metrics[]): Metrics[] {
  const all = (metric: 'kept' | 'watch', isOdd: (value: number) => boolean) => {
    const values = list.flatMap((one) => one[metric] ?? []);
    return values.length > 0 && values.every(isOdd);
  };
  // 건너뛴 비율이 모두 1 이하이면 퍼센트가 아니라 0에서 1 사이의 비율이다
  const oddKept = all('kept', (kept) => kept >= 99);
  const oddWatch = all('watch', (watch) => watch < SHORTEST_WATCH);
  return list.map((one) => ({ ...one, ...(oddKept && { kept: undefined }), ...(oddWatch && { watch: undefined }) }));
}

const isKnown = (metrics: Metrics) => Object.values(metrics).some((value) => value !== undefined);
// 올린 지 48-72시간에 받은 숫자만 이틀째 숫자로 쓴다
export const isDay2 = (at: number, taken: number) => taken - at >= 2 * DAY_MS && taken - at < 3 * DAY_MS;

// 서버가 이틀째에 받아 둔 응답과 받은 때(ms)
export type Taken = { at: number; insights: unknown };

// insights는 릴스 id마다 지금 받은 응답이다
export function insightsFrom(reels: Reel[], insights: Json, day2: Record<string, Taken> = {}): Got<Record<string, Measured>> {
  const failed = failureIn(Object.values(insights));
  if (failed) return { failed };
  const rows = reels.flatMap(({ id, at, seconds }) => [
    { id, basis: 'total', metrics: metricsOf(insights[id], seconds) },
    { id, basis: 'day2', metrics: day2[id] && isDay2(at, day2[id].at) ? metricsOf(day2[id].insights, seconds) : {} },
  ]);
  const data: Record<string, Measured> = {};
  dropOddUnits(rows.map(({ metrics }) => metrics)).forEach((metrics, i) => {
    const { id, basis } = rows[i];
    if (isKnown(metrics)) data[id] = { ...data[id], [basis]: metrics };
  });
  return { data };
}

const NAME_CHARS = 14;
// 릴스에는 제목이 없어 캡션의 첫 줄을 이름으로 쓴다. 별표는 화면에서 밑줄이 되므로 뺀다
function captionOf(caption: unknown) {
  const line = [...(textOr(caption) ?? '').split('\n')[0].replace(/#\S+|[*"]/g, '').trim()];
  if (line.length === 0) return null;
  return `"${line.length > NAME_CHARS ? `${line.slice(0, NAME_CHARS).join('').trim()}…` : line.join('')}" 릴스`;
}

const two = (value: number) => `${value}`.padStart(2, '0');

// 올린 날짜를 읽을 수 있는 릴스만 최신순으로 고른다
export function reelsFrom(media: unknown): Got<Reel[]> {
  const failed = failureOf(media) ?? (Array.isArray(jsonOf(media).data) ? null : 'unknown');
  if (failed) return { failed };
  const reels = listOf(media).flatMap((one) => {
    const [id, date] = [textOr(one.id), dateOr(one.timestamp)];
    if (!id || !date || one.media_product_type !== 'REELS') return [];
    return [{ id, date, day: formatDay(date), name: captionOf(one.caption), cover: textOr(one.thumbnail_url) ?? undefined }];
  });
  const plain = reels.filter(({ name }) => name === null).map(({ day }) => day);
  return {
    data: reels
      .map(({ id, date, day, name, cover }) => {
        const time = plain.filter((one) => one === day).length > 1 ? ` ${two(date.getHours())}:${two(date.getMinutes())}` : '';
        return { id, at: date.getTime(), name: name ?? `${day}${time} 릴스`, cover };
      })
      .sort((a, b) => b.at - a.at),
  };
}

// 릴스 id마다 받은 댓글을 최신순으로 모은다. 내가 쓴 댓글과 이미 답한 댓글은 뺀다
export function commentsFrom(pages: Json, handle: string): Got<Message[]> {
  const failed = failureIn(Object.values(pages));
  if (failed) return { failed };
  const nameOfWriter = (one: Json) => textOr(one.username) ?? textOr(jsonOf(one.from).username);
  const isMine = (one: Json) => `@${nameOfWriter(one)}` === handle;
  return {
    data: Object.entries(pages)
      .flatMap(([reelId, page]) =>
        listOf(page).flatMap((one) => {
          const [id, text, date] = [textOr(one.id), textOr(one.text), dateOr(one.timestamp)];
          if (!id || !text || !date || isMine(one) || listOf(one.replies).some(isMine)) return [];
          return [{ id, name: nameOfWriter(one) ?? '이름 모름', text, at: date.getTime(), reelId }];
        }),
      )
      .sort((a, b) => b.at - a.at),
  };
}

const hourIn = (zone: string, date: Date) =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(date));

// 날마다 {"0": 12, "1": 8, …} 모양으로 온 것을 휴대폰의 시간으로 옮겨 시간마다 평균 낸다. 빈 시간이 있으면 쓰지 않는다
// zone은 0시를 세는 시간대("America/Los_Angeles")다. 문서에 없어 연결할 때 확인하고, 모르면 null을 넘겨 비운다
export function onlineFrom(value: unknown, zone: string | null, now = new Date()): Got<number[] | null> {
  const failed = failureOf(value);
  if (failed) return { failed };
  const { values } = listOf(value).find(({ name }) => name === 'online_followers') ?? {};
  if (!zone || !Array.isArray(values)) return { data: null };
  const days = values.map((day) => {
    // 서머타임이 바뀌는 날이 끼어도 맞도록 날마다 시차를 센다
    const date = dateOr(jsonOf(day).end_time) ?? now;
    return { counts: jsonOf(jsonOf(day).value), ahead: date.getHours() - hourIn(zone, date) + 24 };
  });
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const counts = days.flatMap(({ counts: day, ahead }) => countOr(day[(hour - ahead + 48) % 24]) ?? []);
    return counts.length > 0 ? counts.reduce((sum, count) => sum + count, 0) / counts.length : null;
  });
  const known = hours.flatMap((count) => count ?? []);
  const peak = Math.max(...known);
  return { data: known.length === 24 && peak > 0 ? known.map((count) => (count / peak) * 100) : null };
}
