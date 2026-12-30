import { BEST, MY_HOUR, ONLINE, POSTS } from '../example';
import {
  agoText,
  basisOf,
  bestHours,
  bestOf,
  canCompare,
  compare,
  countText,
  daysSince,
  farMetrics,
  groupName,
  groupOf,
  hourText,
  median,
  myHourOf,
  noteOf,
  numbersOf,
  rankOf,
  readPost,
  resultFirstLift,
  summaryOf,
  tagNote,
  tagOf,
  tagText,
  usualOf,
  waitOf,
  waitText,
  type Metrics,
  type Posted,
} from '../insights';

const usual: Metrics = { views: 3, kept: 60, watch: 10, saves: 100, shares: 20 };
const plain: Posted = { id: 'x', name: 'x', at: 0, ago: 3, seconds: 20, day2: usual };
const having = (numbers: Metrics, more: Partial<Posted> = {}): Posted => ({ ...plain, day2: { ...usual, ...numbers }, ...more });
const with10 = (post: Posted) => [post, ...Array.from({ length: 11 }, (_, i) => ({ ...plain, id: `${i}` }))];
const post = (id: string) => POSTS.find((one) => one.id === id)!;

test('평소는 최근 릴스 10개의 중앙값이다', () => {
  expect(median([1, 100, 3])).toBe(3);
  expect(median([1, 2, 4, 100])).toBe(3);
  expect(groupOf(POSTS[0], POSTS)).toEqual(POSTS.slice(0, 10));
  expect(groupOf(POSTS[11], POSTS)).toEqual(POSTS.slice(2, 12));
  expect([9, 10].map((i) => groupName(POSTS[i], POSTS))).toEqual(['최근', '비슷한 때 올린']);
  expect(usualOf('saves', POSTS[0], POSTS)).toBe(162);
});

test('1.5배 이상이거나 3분의 2 이하인 릴스에만 표시가 붙는다', () => {
  const tag = (over: Metrics) => {
    const one = having(over);
    return tagOf(one, with10(one));
  };
  expect(tag({})).toBeNull();
  expect(tag({ saves: 149 })).toBeNull();
  expect(tag({ saves: 150 })?.metric).toBe('saves');
  expect(tag({ views: 2.1 })).toBeNull();
  expect(tag({ views: 1.9 })?.metric).toBe('views');
  expect(tag({ saves: 160, shares: 60 })?.metric).toBe('shares');
});

test('첫 3초에 많이 넘긴 릴스에서만 첫 장면 바꾸기가 나온다', () => {
  const read = (over: Metrics) => {
    const one = having(over);
    return readPost(one, with10(one));
  };
  expect(read({}).weakStart).toBe(false);
  expect(read({ kept: 40 })).toMatchObject({ weakStart: true, text: expect.stringContaining('첫 장면만') });
  expect(read({ kept: 40, watch: 5 })).toMatchObject({ weakStart: true, text: expect.stringContaining('시간도 평소보다 짧아요') });
  expect(read({ kept: 75, watch: 13 }).text).not.toContain('저장');
  expect(read({ kept: 75, watch: 13, saves: 200 }).text).toContain('저장도');
  expect(read({ saves: 200, shares: 90 }).text).toMatch(/다르지 않아요\. 저장과 공유는 평소보다 많아요\.$/);
});

test('예시 문구가 예시 숫자와 맞는다', () => {
  const best = post('tint');
  expect(tagNote(tagOf(best, POSTS))).toBe(BEST.note);
  expect(POSTS.flatMap((one) => tagOf(one, POSTS) ?? []).map(tagText)).toEqual(['저장 2.1배', '공유 1.8배', '저장 1.8배']);
  expect(rankOf(best, 'saves', POSTS)).toBe(1);
  expect(rankOf(post('bare'), 'views', POSTS)).toBe(9);
  expect(compare(post('bare'), POSTS).find(({ farthest }) => farthest)?.metric).toBe('kept');
  expect(compare(post('closet'), POSTS).some(({ farthest }) => farthest)).toBe(false);
  expect(resultFirstLift(POSTS).count).toBe(4);
  expect(resultFirstLift(POSTS).ratio).toBeCloseTo(1.7, 1);
});

test('접속이 가장 많은 시간보다 한 시간 앞에 올리게 한다', () => {
  expect(ONLINE).toHaveLength(24);
  expect(bestHours(ONLINE)).toEqual({ peak: 21, post: 20 });
  expect(bestHours([9, ...Array(23).fill(1)])).toEqual({ peak: 0, post: 23 });
  expect([0, 9, 12, MY_HOUR, 20, 21].map(hourText)).toEqual(['새벽 12시', '오전 9시', '오후 12시', '오후 2시', '저녁 8시', '밤 9시']);
});

// numbers에 적은 지표만 바꾼다. basis가 total이면 이틀째 숫자가 없다
type Over = Partial<Posted> & { basis?: 'day2' | 'total'; numbers?: Metrics };
const posted = (id: string, { basis = 'day2', numbers, ...over }: Over = {}): Posted => ({
  ...plain,
  id,
  ago: 9,
  day2: undefined,
  [basis]: { ...usual, ...numbers },
  ...over,
});
const some = (count: number, over: Over = {}) => Array.from({ length: count }, (_, i) => posted(`${over.basis ?? 'day2'}${i}`, over));

test('같은 기준의 릴스끼리만 비교한다', () => {
  const day2 = some(4, { numbers: { saves: 100 } });
  const total = some(5, { basis: 'total', numbers: { saves: 900 } });
  const posts = [...day2, ...total];
  expect(groupOf(day2[0], posts)).toEqual(day2);
  expect(groupOf(total[0], posts)).toEqual(total);
  expect(posts.some((one) => tagOf(one, posts))).toBe(false);
});

test('누적 숫자는 올린 지 7일이 지난 릴스끼리 비교한다', () => {
  const posts = [posted('new', { basis: 'total', ago: 6 }), ...some(4, { basis: 'total', ago: 7 })];
  expect(groupOf(posts[0], posts)).toEqual([]);
  expect(groupOf(posts[1], posts)).toEqual(posts.slice(1));
  expect(waitOf(posts[0], posts)).toEqual({ days: 1 });
});

test('비교할 릴스가 네 개보다 적으면 숫자만 보여 준다', () => {
  const posts = some(3);
  expect(canCompare(posts[0], posts)).toBe(false);
  expect(noteOf(posts[0], posts)).toBe('아직 비교할 수 없어요');
  expect(compare(posts[0], posts).map(({ metric, usual }) => [metric, usual])).toEqual(
    ['views', 'kept', 'watch', 'saves', 'shares'].map((metric) => [metric, null]),
  );
  expect(summaryOf(posts)).toEqual({ kind: 'wait', wait: { more: 1 } });
  expect(summaryOf([])).toEqual({ kind: 'wait', wait: { more: 4 } });
  expect(canCompare(posts[0], [...posts, posted('d')])).toBe(true);
});

test('이틀이 안 된 릴스는 비교하지 않고 언제 비교하는지 알린다', () => {
  const young = posted('new', { basis: 'total', ago: 0 });
  const posts = [young, ...some(4)];
  expect(tagOf(young, posts)).toBeNull();
  expect(readPost(young, posts)).toEqual({ weakStart: false, text: expect.stringMatching(/이틀이 안 돼서.*이틀 뒤에/) });
  // 이틀째의 숫자가 있는 릴스가 모자라면 이틀 뒤가 아니라 누적으로 비교할 날을 알린다
  const joined = [young, ...some(6, { basis: 'total' })];
  expect(waitOf(young, joined)).toEqual({ days: 7 });
  expect(waitText({ more: 3 })).toContain('3개 더');
});

test('빠진 지표는 그 줄만 빼고 비교한다', () => {
  const post = posted('x', { numbers: { kept: undefined, saves: 200 } });
  const posts = [post, ...some(5)];
  expect(compare(post, posts).map(({ metric }) => metric)).toEqual(['watch', 'saves', 'shares']);
  expect(readPost(post, posts)).toEqual({ weakStart: false, text: '평균 시청 시간이 평소와 크게 다르지 않아요. 저장은 평소보다 많아요.' });
  expect(tagOf(post, posts)).toMatchObject({ metric: 'saves', ratio: 2 });
  const none = some(5, { numbers: { kept: undefined, watch: undefined, saves: 0, shares: undefined, views: undefined } });
  // 0도 받은 숫자다
  expect(noteOf(none[0], none)).toBe('평소와 비슷해요');
  expect(compare(none[0], none)).toEqual([{ metric: 'saves', value: 0, usual: 0, farthest: false }]);
});

test('분석의 제목은 아는 것에 맞춰 바뀐다', () => {
  const known = (count: number) => POSTS.filter(({ resultFirst }) => resultFirst).slice(count).map(({ id }) => id);
  const forget = (count: number) => POSTS.map((one) => (known(count).includes(one.id) ? { ...one, resultFirst: undefined } : one));
  expect(summaryOf(POSTS)).toMatchObject({ kind: 'resultFirst', count: 4 });
  expect(summaryOf(forget(3))).toMatchObject({ kind: 'resultFirst', count: 3 });
  expect(summaryOf(forget(2))).toMatchObject({ kind: 'standout', post: { id: BEST.id } });
  expect(bestOf(POSTS)?.post).toMatchObject({ id: BEST.id, name: BEST.name });
  const low = [posted('low', { numbers: { views: 1 } }), ...some(5)];
  expect(summaryOf(low)).toMatchObject({ kind: 'standout', post: { id: 'low' } });
  expect(bestOf(low)).toBeNull();
  expect(summaryOf(some(5))).toEqual({ kind: 'usual' });
});

test('큰 수는 만으로 줄인다', () => {
  expect([64, 3000, 32000, 128900].map(countText)).toEqual(['64', '3,000', '3.2만', '12.8만']);
});

test('자주 올린 시간이 없으면 비워 둔다', () => {
  const hours = (list: number[]) => myHourOf(list.map((hour, i) => ({ at: new Date(2026, 11, 30 - i, hour).getTime() })));
  expect(hours([14, 9, 14, 20])).toBe(14);
  expect(hours([14, 9, 11, 20])).toBeNull();
  expect(hours([])).toBeNull();
});

test('지난 시간은 날짜가 아니라 24시간으로 센다', () => {
  const at = new Date(2026, 11, 28, 23, 50).getTime();
  expect([new Date(2026, 11, 29, 0, 10), new Date(2026, 11, 30, 23, 49), new Date(2026, 11, 30, 23, 50), new Date(2026, 11, 28, 20)].map((now) => daysSince(at, now.getTime()))).toEqual([0, 1, 2, 0]);
  expect([0, 5, 150, 3000].map((minutes) => agoText(at, at + minutes * 60000))).toEqual(['방금', '5분 전', '2시간 전', '2일 전']);
});

const saves = (values: number[], over: Over = {}) => values.map((value, i) => posted(`${i}`, { ...over, numbers: { saves: value } }));

test('누적 여섯 개와 이틀째 한 개가 섞인 계정에서 새 릴스를 비교한다', () => {
  const old = saves([100, 104, 96, 101, 99, 100], { basis: 'total' });
  const at = (ago: number) => [posted('new', { ago, total: { ...usual, saves: 210 } }), ...old];
  // 이틀째 숫자가 하나뿐이면 누적과 섞어 비교하지 않고 일주일을 기다린다
  const young = at(3);
  expect([basisOf(young[0], young), waitOf(young[0], young)]).toEqual([null, { days: 4 }]);
  expect(numbersOf(young[0], young).saves).toBe(210);
  const posts = at(7);
  const [fresh] = posts;
  expect(basisOf(fresh, posts)).toBe('total');
  expect(groupOf(fresh, posts)).toEqual(posts);
  // 이틀째의 저장 100이 아니라 누적 210을 쓴다
  expect(tagOf(fresh, posts)).toEqual({ metric: 'saves', ratio: 210 / 100 });
});

test('이틀째 숫자가 네 개가 되면 이틀째끼리 비교하고, 그 숫자가 없는 릴스는 누적끼리 비교한다', () => {
  const both = Array.from({ length: 4 }, (_, i) => posted(`both${i}`, { ago: 8 + i, total: { ...usual, saves: 500 } }));
  const late = posted('late', { basis: 'total', ago: 20, numbers: { saves: 480 } });
  const posts = [...both, late];
  expect(basisOf(both[0], posts)).toBe('day2');
  expect(usualOf('saves', both[0], posts)).toBe(100);
  expect(basisOf(late, posts)).toBe('total');
  expect(usualOf('saves', late, posts)).toBe(500);
  expect(posts.map((post) => tagOf(post, posts))).toEqual(posts.map(() => null));
});

test('일주일에 한 번 올리는 계정은 가장 새 릴스만 기다린다', () => {
  const posts = [0, 7, 14, 21, 28].map((ago) => posted(`${ago}`, { basis: 'total', ago }));
  expect(posts.map((post) => waitOf(post, posts))).toEqual([{ days: 7 }, null, null, null, null]);
  const three = posts.slice(0, 3);
  expect(three.map((post) => waitOf(post, three))).toEqual([{ more: 1 }, { more: 1 }, { more: 1 }]);
});

test('숫자가 오지 않은 오래된 릴스에는 언제 비교한다고 하지 않는다', () => {
  const posts = [posted('none', { ago: 30, day2: undefined }), ...some(5, { basis: 'total' })];
  expect(waitOf(posts[0], posts)).toEqual({ more: 0 });
  expect(noteOf(posts[0], posts)).toBe('아직 비교할 수 없어요');
});

test('원래 들쭉날쭉한 계정은 그 폭보다 더 벗어난 릴스만 표시한다', () => {
  const steady = [160, 98, 103, 100, 97, 105, 101, 99];
  const noisy = [160, 60, 140, 100, 55, 170, 100, 75];
  const first = (values: number[]) => tagOf(saves(values)[0], saves(values));
  expect(first(steady)).toMatchObject({ metric: 'saves' });
  expect(first(noisy)).toBeNull();
  expect(noteOf(saves(noisy)[0], saves(noisy))).toBe('평소에도 이만큼 오르내려요');
  expect(first([900, ...noisy.slice(1)])).toMatchObject({ metric: 'saves' });
  // 뜬 릴스 하나가 나머지의 폭을 넓히지 않는다
  const spiked = saves([160, 5000, 103, 100, 97, 105, 101, 99]);
  expect(tagOf(spiked[0], spiked)).toMatchObject({ metric: 'saves' });
});

test('몇 회 안 되는 차이는 표시하지 않는다', () => {
  const only = (metric: 'saves' | 'shares' | 'views', value: number, normal: number) => {
    const blank = { views: undefined, saves: undefined, shares: undefined };
    const posts = [value, normal, normal, normal, normal].map((one, i) => posted(`${i}`, { numbers: { ...blank, [metric]: one } }));
    return { tag: tagOf(posts[0], posts), text: noteOf(posts[0], posts), marked: compare(posts[0], posts).some(({ farthest }) => farthest) };
  };
  expect(only('shares', 3, 1)).toEqual({ tag: null, text: '평소와 비슷해요', marked: false });
  expect(only('saves', 9, 4).tag).toBeNull();
  expect(only('saves', 9, 5).tag).toBeNull();
  expect(only('saves', 10, 5).tag).toEqual({ metric: 'saves', ratio: 2 });
  // 조회는 만 회로 적으므로 0.0003이 3회다
  expect(only('views', 0.0006, 0.0003).tag).toBeNull();
  expect(only('views', 0.06, 0.03).tag).toMatchObject({ metric: 'views' });
});

test('1보다 작은 배수와 0은 말로 적는다', () => {
  const read = (value: number, metric: 'saves' | 'views' = 'saves') => {
    const posts = [posted('x', { numbers: { [metric]: value } }), ...some(6)];
    const tag = tagOf(posts[0], posts);
    return [noteOf(posts[0], posts), tag && tagText(tag)];
  };
  expect(read(0)).toEqual(['저장이 아직 없어요', '저장 없음']);
  expect(read(20)).toEqual(['저장이 평소의 3분의 1보다 적어요', '저장 3분의 1 미만']);
  expect(read(40)).toEqual(['저장이 평소의 절반보다 적어요', '저장 절반 미만']);
  expect(read(50)).toEqual(['저장이 평소의 절반', '저장 절반']);
  expect(read(1.8, 'views')).toEqual(['조회가 평소의 3분의 2보다 적어요', '조회 3분의 2 미만']);
  expect(read(210)).toEqual(['저장이 평소의 2.1배', '저장 2.1배']);
  // 저장이 한 번도 없는 계정도 비교하지 못한다고 하지 않는다
  const none = some(5, { numbers: { saves: 0, shares: 0 } });
  expect([canCompare(none[0], none), noteOf(none[0], none)]).toEqual([true, '평소와 비슷해요']);
});

test('시청 시간은 길이가 비슷한 릴스끼리만 비교하고, 길이를 모르면 길고 짧다고 하지 않는다', () => {
  const short = Array.from({ length: 5 }, (_, i) => posted(`s${i}`, { seconds: 15, numbers: { watch: 8 } }));
  const long = Array.from({ length: 5 }, (_, i) => posted(`l${i}`, { seconds: 60, numbers: { watch: 24 } }));
  const mixed = [...short, ...long];
  expect(usualOf('watch', short[0], mixed)).toBe(8);
  expect(farMetrics(long[0], mixed)).toEqual([]);
  expect(readPost(long[0], mixed).text).toBe('3초 넘게 본 비율과 평균 시청 시간이 평소와 크게 다르지 않아요.');
  const blind = mixed.map((post) => ({ ...post, seconds: undefined }));
  expect(readPost(blind[9], blind).text).toBe('3초 넘게 본 비율이 평소와 크게 다르지 않아요.');
  expect(compare(blind[9], blind).find(({ metric }) => metric === 'watch')).toEqual({ metric: 'watch', value: 24, usual: null, farthest: false });
});

test('첫 장면은 3초 넘게 본 비율이 뚜렷하게 낮을 때만 바꾸라고 한다', () => {
  const weak = (values: number[]) => {
    const posts = values.map((kept, i) => posted(`${i}`, { seconds: undefined, numbers: { kept } }));
    return readPost(posts[0], posts);
  };
  expect(weak([54, 60, 61, 59, 60, 62])).toMatchObject({ weakStart: false });
  expect(weak([40, 60, 61, 59, 60, 62])).toEqual({ weakStart: true, text: '3초 넘게 본 비율이 평소보다 낮아요. 첫 장면부터 바꿔 볼 만해요.' });
  // 비율이 원래 크게 오르내리는 계정
  expect(weak([44, 70, 38, 62, 75, 50, 58])).toMatchObject({ weakStart: false });
});

test('조회마다 센 숫자를 사람의 수로 말하지 않는다', () => {
  for (const kept of [40, 60, 80]) {
    for (const watch of [5, 10, 15, undefined]) {
      const posts = [posted('x', { numbers: { kept, watch } }), ...some(6)];
      expect(readPost(posts[0], posts).text).not.toMatch(/사람|남은|봤어요/);
    }
  }
});

test('90일이 지난 릴스로는 다음 주제를 권하지 않는다', () => {
  const at = (ago: number) => [...some(5, { ago: 10 }), posted('hit', { ago, numbers: { saves: 300 } })];
  expect(bestOf(at(90))?.post.id).toBe('hit');
  expect(bestOf(at(91))).toBeNull();
  expect(summaryOf(at(91))).toEqual({ kind: 'usual' });
  expect(summaryOf(at(91).map((post) => ({ ...post, ago: 200 })))).toEqual({ kind: 'rested' });
});
