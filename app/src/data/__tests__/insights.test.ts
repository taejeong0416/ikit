import { BEST, MY_HOUR, ONLINE, POSTS } from '../example';
import { bestHours, bestOf, canCompare, compare, countText, groupName, groupOf, hourText, median, noteOf, rankOf, readPost, resultFirstLift, summaryOf, tagNote, tagOf, tagText, usualOf, waitOf, waitText, type Posted } from '../insights';

const plain: Posted = { id: 'x', name: 'x', ago: 1, views: 3, kept: 60, watch: 10, saves: 100, shares: 20 };
const with10 = (post: Posted) => [post, ...Array.from({ length: 11 }, (_, i) => ({ ...plain, id: `${i}` }))];
const post = (id: string) => POSTS.find((one) => one.id === id)!;

test('평소는 최근 릴스 10개의 중앙값이다', () => {
  expect(median([1, 100, 3])).toBe(3);
  expect(median([1, 2, 4, 100])).toBe(3);
  expect(groupOf(POSTS[0], POSTS)).toEqual(POSTS.slice(0, 10));
  expect(groupOf(POSTS[11], POSTS)).toEqual(POSTS.slice(2, 12));
  expect([9, 10].map((i) => groupName(POSTS[i], POSTS))).toEqual(['최근', '비슷한 때 올린']);
  expect(usualOf('saves', POSTS.slice(0, 10))).toBe(162);
});

test('1.5배 이상이거나 3분의 2 이하인 릴스에만 표시가 붙는다', () => {
  const tag = (over: Partial<Posted>) => {
    const one = { ...plain, ...over };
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
  const read = (over: Partial<Posted>) => {
    const one = { ...plain, ...over };
    return readPost(one, with10(one));
  };
  expect(read({}).weakStart).toBe(false);
  expect(read({ kept: 40 })).toMatchObject({ weakStart: true, text: expect.stringContaining('첫 장면만') });
  expect(read({ kept: 40, watch: 5 })).toMatchObject({ weakStart: true, text: expect.stringContaining('짧게') });
  expect(read({ kept: 75, watch: 13 }).text).not.toContain('저장');
  expect(read({ kept: 75, watch: 13, saves: 200 }).text).toContain('저장도');
});

test('예시 문구가 예시 숫자와 맞는다', () => {
  const best = post('tint');
  expect(tagNote(tagOf(best, POSTS))).toBe(BEST.note);
  expect(POSTS.flatMap((one) => tagOf(one, POSTS) ?? []).map(tagText)).toEqual(['저장 2.1배', '공유 1.8배', '저장 1.6배', '조회 0.6배', '저장 1.5배', '조회 0.6배', '저장 1.8배']);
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

const posted = (id: string, over: Partial<Posted> = {}): Posted => ({ ...plain, id, ago: 9, ...over });
const some = (count: number, over: Partial<Posted> = {}) => Array.from({ length: count }, (_, i) => posted(`${i}`, over));

test('같은 기준의 릴스끼리만 비교한다', () => {
  const day2 = some(4, { saves: 100 });
  const total = some(5, { basis: 'total', saves: 900 });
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
  // 이틀째의 숫자가 있는 릴스가 모자라면 날짜를 약속하지 않는다
  const joined = [young, ...some(6, { basis: 'total' })];
  expect(waitOf(young, joined)).toEqual({ more: 3 });
  expect(waitText({ more: 3 })).toContain('3개 더');
});

test('빠진 지표는 그 줄만 빼고 비교한다', () => {
  const post = posted('x', { kept: undefined, saves: 200 });
  const posts = [post, ...some(5)];
  expect(compare(post, posts).map(({ metric }) => metric)).toEqual(['watch', 'saves', 'shares']);
  expect(readPost(post, posts)).toEqual({ weakStart: false, text: '시청 시간이 평소와 비슷해요.' });
  expect(tagOf(post, posts)).toMatchObject({ metric: 'saves', ratio: 2 });
  const none = some(5, { kept: undefined, watch: undefined, saves: 0, shares: undefined, views: undefined });
  expect(noteOf(none[0], none)).toBe('아직 비교할 수 없어요');
  expect(compare(none[0], none)).toEqual([{ metric: 'saves', value: 0, usual: 0, farthest: false }]);
});

test('분석의 제목은 아는 것에 맞춰 바뀐다', () => {
  const known = (count: number) => POSTS.filter(({ resultFirst }) => resultFirst).slice(count).map(({ id }) => id);
  const forget = (count: number) => POSTS.map((one) => (known(count).includes(one.id) ? { ...one, resultFirst: undefined } : one));
  expect(summaryOf(POSTS)).toMatchObject({ kind: 'resultFirst', count: 4 });
  expect(summaryOf(forget(3))).toMatchObject({ kind: 'resultFirst', count: 3 });
  expect(summaryOf(forget(2))).toMatchObject({ kind: 'standout', post: { id: BEST.id } });
  expect(bestOf(POSTS)?.post).toMatchObject({ id: BEST.id, name: BEST.name });
  const low = [posted('low', { views: 1 }), ...some(5)];
  expect(summaryOf(low)).toMatchObject({ kind: 'standout', post: { id: 'low' } });
  expect(bestOf(low)).toBeNull();
  expect(summaryOf(some(5))).toEqual({ kind: 'usual' });
});

test('큰 수는 만으로 줄인다', () => {
  expect([64, 3000, 32000, 128900].map(countText)).toEqual(['64', '3,000', '3.2만', '12.8만']);
});
