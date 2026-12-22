import { BEST, MY_HOUR, ONLINE, POSTS } from '../example';
import { bestHours, compare, groupName, groupOf, hourText, median, rankOf, readPost, resultFirstLift, tagNote, tagOf, tagText, usualOf, type Posted } from '../insights';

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
