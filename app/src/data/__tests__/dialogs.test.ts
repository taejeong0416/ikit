import { parseFound } from '../deals';
import { askPay, canRemake, dealIdOf, editScript, isExampleTalk, isPasted, letterOf, opening, originalOf, refOf, wantedKind, type Line, type Reply, type Script } from '../dialogs';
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

const mine = { ...DEALS[0], id: 'd1', brand: '소소리', short: '소소리', own: true };
const wrote = (draft: string, more: Partial<Reply> = {}): Line => ({ reply: { mood: 'write', say: '썼어요', draft, kind: '문의', next: [], ...more } });
const START: Line = { me: '이 제안에 보낼 답장을 써 줘', auto: true };

test('답장은 처음 쓴 글과 말로 고친 과정을 함께 남긴다', () => {
  const lines: Line[] = [START, wrote('처음'), { me: '더 짧게' }, wrote('짧게'), { me: '기간이 뭐야?' }, { reply: { mood: 'smile', say: '광고에 쓰는 기간이에요', next: [] } }, { me: '인사 넣어 줘' }, wrote('손으로 고침', { wrote: '인사 넣음' })];
  expect(letterOf(lines, { kind: 'deal', id: 'd1' }, [mine])).toEqual({ ai: '처음', asked: ['더 짧게', '인사 넣어 줘'], kind: '문의', dealId: 'd1', brand: '소소리', short: '소소리' });
  expect(letterOf([START, wrote('손으로 고침', { wrote: '처음' })], { kind: 'deal', id: 'd1' }, [mine])).toMatchObject({ ai: '처음', asked: [] });
  expect(letterOf([START], { kind: 'deal', id: 'd1' }, [mine])).toBeNull();
});

test('다른 종류의 답장을 부탁하거나 받은 글을 붙여 넣으면 새 답장으로 본다', () => {
  const no = [START, wrote('물어봐요'), { me: '거절할래' }, wrote('어려워요', { kind: '거절' }), { me: '더 짧게' }, wrote('죄송해요', { kind: '거절' })];
  expect(letterOf(no, { kind: 'deal', id: 'd1' }, [mine])).toMatchObject({ ai: '어려워요', asked: ['더 짧게'], kind: '거절' });
  const paste = '안녕하세요 크리에이터님, 답장 감사합니다. 영상은 광고에 3개월 동안 사용하고 문구는 없습니다. 검토 부탁드립니다.';
  expect(letterOf([START, wrote('물어봐요'), { me: paste }, wrote('좋아요')], { kind: 'deal', id: 'd1' }, [mine])).toMatchObject({ ai: '좋아요', asked: [] });
  expect([isPasted(paste), isPasted('안녕하세요는 빼 줘'), isPasted('가'.repeat(201))]).toEqual([true, false, true]);
  // AI가 종류를 다르게 적어도 고쳐 달라고 한 말은 잃지 않는다
  expect(letterOf([START, wrote('처음'), { me: '더 짧게' }, wrote('짧게', { kind: '수락' })], { kind: 'deal', id: 'd1' }, [mine])).toMatchObject({ ai: '처음', asked: ['더 짧게'] });
});

test('협찬을 고르지 않은 대화의 답장은 붙여 넣거나 이름을 말한 브랜드의 것이고, 예시에서는 남기지 않는다', () => {
  const deal = parseFound({ brand: '온도 네일', short: '온도', stage: '제안' })!;
  const pasted: Line[] = [{ me: '제안' }, { reply: { mood: 'smile', say: '정리했어요', deal, next: [] } }, { me: '답장 써 줘' }, wrote('네')];
  expect(letterOf(pasted, { kind: 'paste' }, [mine])).toMatchObject({ dealId: null, brand: '온도 네일', short: '온도' });
  const named = (name: string): Line[] => [{ me: `${name}에 보낼 답장 써 줘` }, wrote('네')];
  expect(letterOf(named('소소리'), { kind: 'free' }, [mine, ...DEALS])).toMatchObject({ dealId: 'd1', brand: '소소리' });
  expect(letterOf(named('그린데이'), { kind: 'free' }, [mine, ...DEALS])).toBeNull();
  expect(letterOf(named('담당자'), { kind: 'free' }, [mine, ...DEALS])).toMatchObject({ dealId: null, brand: '' });
  expect(letterOf([START, wrote('네')], { kind: 'deal', id: 'greenday' }, DEALS)).toBeNull();
  expect([isExampleTalk({ kind: 'deal', id: 'greenday' }, DEALS), isExampleTalk({ kind: 'deal', id: 'd1' }, [mine]), isExampleTalk({ kind: 'plan', reelId: 'tint' }, []), isExampleTalk({ kind: 'free' }, DEALS)]).toEqual([true, false, true, false]);
});

test('부탁한 말에서 답장의 종류를 가린다', () => {
  expect(['거절하는 답장을 써 줘', '안 하기로 했어', '입금이 안 됐다고 물어봐 줘', '금액을 올려 달라고 해 줘', '할래', '기간 물어봐 줘', '더 짧게'].map(wantedKind)).toEqual(['거절', '거절', '입금 확인', '협의', '수락', '문의', null]);
});
