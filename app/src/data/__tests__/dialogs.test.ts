import { parseFound } from '../deals';
import { askPay, canRemake, dealIdOf, editScript, opening, originalOf, refOf, type Line, type Script } from '../dialogs';
import { DEALS, POSTS } from '../example';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const scene = (line: string) => ({ title: `${line} 장면`, seconds: 4, guide: '가까이', line });
const script: Script = { topic: '메이크업', scenes: [scene('하나'), scene('둘')] };

test('고친 대본은 줄마다 장면이 된다', () => {
  const edited = editScript(script, '새 첫 줄\n\n둘\n셋');
  expect(edited.scenes.map(({ line }) => line)).toEqual(['새 첫 줄', '둘', '셋']);
  expect(edited.scenes[0]).toMatchObject({ title: '하나 장면', seconds: 4 });
});

test('첫 3초에 많이 넘긴 릴스는 첫 장면을 바꾼 대본을 부탁한다', () => {
  for (const { id, name } of POSTS) {
    const subject = { kind: 'plan', reelId: id } as const;
    expect(refOf(subject, [], POSTS)?.title).toBe(name);
    const line = opening(subject, POSTS);
    expect('me' in line && line.me.includes('첫 장면')).toBe(canRemake(id, POSTS));
  }
});

test('협찬과 기획에서 열면 앱이 대신 부탁하고, 나머지는 비서가 먼저 말한다', () => {
  expect(opening({ kind: 'deal', id: 'greenday' }, POSTS)).toMatchObject({ auto: true });
  expect(opening({ kind: 'plan' }, POSTS)).toMatchObject({ auto: true });
  expect(opening({ kind: 'paste' }, POSTS)).toHaveProperty('reply');
  expect(opening({ kind: 'free' }, POSTS)).toHaveProperty('reply');
});

test('다시 온 글을 넣는 대화는 그 협찬을 이야기한다', () => {
  const again = { kind: 'paste', id: 'greenday' } as const;
  expect(opening(again, POSTS)).toMatchObject({ reply: { say: expect.stringContaining('다시 보낸 글') } });
  expect(refOf(again, DEALS, [])?.title).toBe('그린데이 선케어');
  expect([dealIdOf(again), dealIdOf({ kind: 'paste' }), dealIdOf({ kind: 'plan' })]).toEqual(['greenday', undefined, undefined]);
});

test('늦은 입금과 모르는 입금일은 다른 글을 부탁한다', () => {
  const deal = { ...DEALS[0], stage: '게시', amount: 40 } as const;
  expect(askPay({ ...deal, payIn: -3 })).toContain('입금 확인 글');
  expect(askPay({ ...deal, payIn: undefined })).toContain('언제 들어오는지');
});

test('이야기하는 협찬이나 릴스가 없으면 위에 적지 않는다', () => {
  expect(refOf({ kind: 'plan' }, [], [])).toBeNull();
  expect(refOf({ kind: 'deal', id: 'greenday' }, DEALS, [])).toEqual({ title: '그린데이 선케어', note: '50만 원, 릴스 1편, 스토리 1개' });
});

test('나눠 붙여 넣은 협찬은 이어진 말만 원문으로 모은다', () => {
  const deal = parseFound({ brand: '소소리', stage: '제안' })!;
  const reply = (more: object = {}): Line => ({ reply: { mood: 'smile', say: '네', next: [], ...more } });
  const lines: Line[] = [{ me: '안녕' }, reply(), { me: '소소리예요' }, reply({ deal }), { me: '35만 원이에요' }, reply({ deal })];
  expect(originalOf(lines, 5)).toBe('소소리예요\n35만 원이에요');
  expect(originalOf(lines, 3)).toBe('소소리예요');
});
