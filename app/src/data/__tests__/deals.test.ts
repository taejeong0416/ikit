import { actsOf, changesOf, conditionsOf, DATE_OF, datesOf, dropReasons, FRESH, isSameBrand, markPosted, mergeDeal, moveOn, newDeal, parseFound, parseSaved, pastPay, pastText, STAGES, tidyDeal, toDeal, type Found, type SavedDeal } from '../deals';
import { feeOf, latePay, paid, waitingPay } from '../example';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const now = new Date(2026, 11, 24, 22);
const found = (more: object = {}): Found =>
  parseFound({ brand: '소소리', short: '소소리', stage: '제안', work: '릴스 1편', asks: [], facts: [], phrases: [], banned: [], scenes: [], ...more })!;
const saved = (more: object = {}): SavedDeal => ({ ...found(more), ...FRESH, id: 'd1', original: '글' });

test('브랜드나 단계를 모르는 답은 버린다', () => {
  expect(parseFound(undefined)).toBeNull();
  expect(parseFound({ brand: ' ', stage: '제안' })).toBeNull();
  expect(parseFound({ brand: '소소리', stage: '협의' })).toBeNull();
});

test('없는 날짜와 틀린 시각, 빈 글은 비운다', () => {
  const deal = found({ postOn: '2026-02-30', payOn: '다음 주', replyOn: '2026-12-26', replyAt: '25:00', amount: 0, asks: ['기간', '', 3] });
  expect(deal).toMatchObject({ postOn: null, payOn: null, replyOn: '2026-12-26', replyAt: null, amount: null, asks: ['기간'] });
});

test('금액을 모르는 것과 제품만 받는 것을 나눈다', () => {
  const fee = (more: object) => feeOf(toDeal(found(more), now));
  expect([fee({ amount: 35 }), fee({ product: true }), fee({})]).toEqual(['35만 원', '제품 제공', '금액 모름']);
});

test('마감은 오늘부터 센 날짜로 적는다', () => {
  const due = (more: object) => toDeal(found(more), now).due;
  expect(due({ replyOn: '2026-12-24', replyAt: '18:00' })).toBe('오늘 18:00까지 답장');
  expect(due({ replyOn: '2026-12-25' })).toBe('내일까지 답장');
  expect(due({})).toBe('답장 기한이 안 적혀 있어요');
  expect(due({ stage: '제작', postOn: '2027-01-02' })).toBe('1월 2일까지 올리기');
  expect(due({ replyOn: '2026-12-23', replyAt: '18:00' })).toBe('답장 기한이 1일 지났어요');
  expect(due({ stage: '제작', postOn: '2026-12-21' })).toBe('올릴 날이 3일 지났어요');
  expect(due({ stage: '게시', payOn: '2027-01-15' })).toBe('1월 15일 입금 예정');
  expect(toDeal(found({ stage: '제작', postOn: '2027-01-02' }), now).postIn).toBe(9);
  expect(toDeal(found({ stage: '제작', postOn: '2026-12-23' }), now).postIn).toBe(-1);
});

test('만들기로 한 협찬에만 편집할 때 지킬 것이 붙는다', () => {
  expect(toDeal(found({ phrases: ['촉촉'] }), now).reelGuide).toBeUndefined();
  expect(toDeal(found({ stage: '제작', phrases: ['촉촉'] }), now).reelGuide).toEqual({ phrases: ['촉촉'], banned: [], scenes: [] });
});

test('다음 단계로 옮기고 입금일은 들어온 날로 적는다', () => {
  const steps = ['제안', '제작', '게시', '정산'];
  let deal = saved({ payOn: '2027-01-15' });
  for (const stage of steps) {
    expect(deal.stage).toBe(stage);
    deal = moveOn(deal, now);
  }
  expect(deal).toMatchObject({ stage: '정산', payOn: '2026-12-24' });
});

test('저장한 협찬을 그대로 읽고 망가진 것은 버린다', () => {
  const deal = saved({ amount: 35, replyOn: '2026-12-26' });
  expect(parseSaved(JSON.stringify([deal, { brand: '소소리' }]))).toEqual([deal]);
  expect(parseSaved('{')).toEqual([]);
});

test('완성본을 만든 협찬을 저장해 두고 다시 읽는다', () => {
  expect(parseSaved(JSON.stringify([{ ...saved(), made: true }]))[0].made).toBe(true);
});

test('안 하기로 한 이유를 저장하고, 없던 때에 저장한 협찬도 읽는다', () => {
  const [why] = dropReasons(false);
  expect(toDeal(parseSaved(JSON.stringify([{ ...saved(), dropped: why }]))[0], now).dropped).toBe(why);
  const { dropped, made, answered, draftSent, postedOn, against, draftOn, ...before } = saved();
  expect(parseSaved(JSON.stringify([before]))).toEqual([saved()]);
  // 답장을 보내 두었던 협찬은 답을 기다리는 것으로 읽는다
  expect(parseSaved(JSON.stringify([{ ...before, sent: '안녕하세요' }]))[0]).toMatchObject({ sent: '안녕하세요', answered: true });
  expect(toDeal(saved(), now).dropped).toBeUndefined();
  expect(dropReasons(true).filter((one) => !dropReasons(false).includes(one))).toEqual(['답이 없어요']);
  expect(dropReasons(true, true)).toContain('브랜드가 취소했어요');
});

test('하기로 한 내 협찬 가운데 만들 것이 겹치는 것만 최근 순으로 고른다', () => {
  const deal = (id: string, more: object) => ({ ...toDeal({ ...saved({ stage: '정산', amount: 40, ...more }), id }, now) });
  const offer = deal('new', { stage: '제안', work: '릴스 1편, 스토리 1개' });
  const list = [
    offer,
    deal('old', { payOn: '2026-10-01' }),
    deal('recent', { payOn: '2026-12-01', work: '스토리 3장' }),
    deal('blog', { work: '블로그 1편' }),
    deal('free', { amount: null, product: true }),
    deal('asked', { stage: '제안' }),
    deal('making', { stage: '제작', postOn: '2026-12-28' }),
    deal('older', { payOn: '2026-08-01' }),
    { ...deal('example', { payOn: '2026-12-20' }), own: undefined },
  ];
  expect(pastPay(offer, list).map(({ id }) => id)).toEqual(['making', 'recent', 'old']);
  // 만들 것을 모르면 최근에 한 것을 보여 준다
  expect(pastPay({ ...offer, work: '할 일을 아직 몰라요' }, list).map(({ id }) => id)).toEqual(['making', 'recent', 'old']);
  expect(pastPay(offer, [deal('gone', { payOn: '2026-12-01' })].map((one) => ({ ...one, dropped: '다른 이유예요' })))).toEqual([]);
  expect(pastText(deal('later', { payOn: '2027-01-03' }), now)).toBe('진행 중, 릴스 1편');
  expect([pastText(list[2], now), pastText(deal('last', { payOn: '2025-11-03' }), now)]).toEqual(['12월, 스토리 3장', '2025년 11월, 릴스 1편']);
});

test('직접 적은 협찬은 단계에 맞는 날짜로 들어간다', () => {
  const blank = newDeal('d2');
  const due = STAGES.map((stage) => {
    const deal = tidyDeal({ ...blank, brand: ' 소소리 ', stage, [DATE_OF[stage].key]: '2026-12-25' }, blank);
    expect(parseSaved(JSON.stringify([deal]))).toEqual([deal]);
    return toDeal(deal, now).due;
  });
  expect(due).toEqual(['내일까지 답장', '내일 방문', '내일까지 올리기', '내일 입금 예정', '내일 입금']);
  const written = toDeal(tidyDeal({ ...blank, brand: ' 소소리 ', amount: 35, work: '릴스 1편' }, blank), now);
  expect(written).toMatchObject({ brand: '소소리', short: '소소리', source: '직접 적음', amount: 35, work: '릴스 1편' });
  // 비워 둔 칸에는 안내를 보여 주고 저장하지는 않는다
  const empty = tidyDeal({ ...blank, brand: '소소리' }, blank);
  expect([empty.work, toDeal(empty, now).work]).toEqual(['', '할 일을 아직 몰라요']);
});

test('협찬을 고쳐도 받은 글에서 찾은 것은 남는다', () => {
  const before = saved({ brand: '소소리 코스메틱', replyOn: '2026-12-26', replyAt: '18:00', facts: ['원고료 35만 원'], product: true });
  const same = tidyDeal({ ...before, amount: 40 }, before);
  expect(same).toMatchObject({ short: '소소리', replyAt: '18:00', facts: ['원고료 35만 원'], product: false });
  const moved = tidyDeal({ ...before, brand: '다온', replyOn: '2026-12-27' }, before);
  expect(moved).toMatchObject({ short: '다온', replyAt: null });
});

const offer = () =>
  saved({ amount: 50, replyOn: '2026-12-24', replyAt: '18:00', postOn: '2027-01-04', asks: ['광고에 쓰는 기간', '꼭 넣을 문구'], facts: ['원고료 50만 원', '1월 4일까지 게시', '수정 두 번'], phrases: ['촉촉'] });

test('다시 온 글은 적힌 것만 고치고 없는 조건은 지킨다', () => {
  const before = { ...offer(), answered: true, against: ['릴스 60만 원부터인데 50만 원이에요'] };
  const again = { found: found({ work: '', amount: 60, postOn: '2027-01-08', draftOn: '2027-01-05', asks: ['꼭 넣을 문구'], facts: ['광고에 3개월 사용'] }), text: '60만 원으로 올려 드릴게요' };
  const after = mergeDeal(before, again, now);
  expect(after).toMatchObject({ id: 'd1', stage: '제안', work: '릴스 1편', amount: 60, replyOn: '2026-12-24', replyAt: '18:00', postOn: '2027-01-08', draftOn: '2027-01-05' });
  // 앞 금액과 앞 날짜가 적힌 조건은 새 값과 어긋나서 빠지고, 답을 들은 질문도 빠진다
  expect(after).toMatchObject({ facts: ['수정 두 번', '광고에 3개월 사용'], phrases: ['촉촉'], asks: ['꼭 넣을 문구'], against: [], answered: false });
  expect(after.original).toBe('글\n\n다시 온 글\n60만 원으로 올려 드릴게요');
  expect(mergeDeal(after, again, now)).toEqual(after);
  expect(changesOf(before, after)).toEqual({
    rows: [
      { name: '금액', from: '50만 원', to: '60만 원' },
      { name: '초안', from: '아직 몰라요', to: '1월 5일' },
      { name: '올리기', from: '1월 4일', to: '1월 8일' },
      { name: '단계', from: '답을 기다리는 중', to: '답할 제안' },
    ],
    added: ['광고에 3개월 사용'],
    gone: ['원고료 50만 원', '1월 4일까지 게시'],
    heard: ['광고에 쓰는 기간'],
  });
});

test('다시 온 글로 돈 대신 제품을 받게 되거나, 하기로 한 뒤에 날짜가 바뀐 것도 반영한다', () => {
  expect(mergeDeal(offer(), { found: found({ product: true }), text: '제품만' }, now)).toMatchObject({ amount: null, product: true });
  const making = { ...offer(), stage: '제작' as const, answered: true, draftOn: '2026-12-28', draftSent: true };
  const moved = mergeDeal(making, { found: found({ draftOn: '2026-12-30' }), text: '초안 하루 더' }, now);
  expect(moved).toMatchObject({ stage: '제작', answered: true, draftSent: false, asks: making.asks });
  expect(mergeDeal(making, { found: found({ visitOn: '2026-12-27' }), text: '매장으로 와 주세요' }, now).stage).toBe('방문');
});

test('다시 온 글에 브랜드와 단계가 없으면 그 협찬의 것으로 읽는다', () => {
  expect(parseFound({ amount: 60 }, { brand: '소소리', stage: '제안' })).toMatchObject({ brand: '소소리', stage: '제안', amount: 60 });
  expect([isSameBrand('그린데이', '그린데이 선케어'), isSameBrand('소소리', '그린데이')]).toEqual([true, false]);
});

test('올리면 올린 날을 적고, 받을 돈이 없으면 바로 끝난다', () => {
  const deal = saved({ stage: '제작', amount: 35, postOn: '2026-12-25' });
  expect(moveOn(deal, now)).toMatchObject({ stage: '게시', postedOn: '2026-12-24' });
  expect(moveOn({ ...deal, amount: null, product: true }, now)).toMatchObject({ stage: '정산', payOn: null });
  expect(markPosted({ ...deal, stage: '방문' }, now)).toMatchObject({ stage: '게시', postedOn: '2026-12-24' });
  expect(moveOn(saved({ visitOn: '2026-12-26' }), now).stage).toBe('방문');
  expect(moveOn(saved({ visitOn: '2026-12-20' }), now).stage).toBe('제작');
});

test('늦은 입금은 가장 늦은 것부터 세고, 받은 돈과 섞이지 않는다', () => {
  const deal = (id: string, more: object) => toDeal({ ...saved({ stage: '게시', amount: 40, ...more }), id }, now);
  const deals = [
    deal('soon', { payOn: '2026-12-28' }),
    deal('late', { payOn: '2026-12-20' }),
    deal('later', { payOn: '2026-12-01', amount: null }),
    deal('free', { payOn: '2026-12-01', amount: null, product: true }),
    deal('done', { payOn: '2026-12-01', stage: '정산' }),
  ];
  expect(latePay(deals).map(({ id, due }) => [id, due])).toEqual([['later', '입금이 23일 늦었어요'], ['late', '입금이 4일 늦었어요']]);
  expect(waitingPay(deals).map(({ id }) => id).sort()).toEqual(['late', 'soon']);
  expect(paid(deals).map(({ id }) => id)).toEqual(['done']);
});

test('상세 화면은 단계마다 할 일 하나를 크게 둔다', () => {
  const has = { replied: false, reel: false, shoot: false, finished: false };
  const acts = (more: object, now_: Partial<typeof has> = {}) => actsOf(toDeal(saved(more), now), { ...has, ...now_ });
  const making = { stage: '제작', amount: 40 };
  expect(acts({})).toMatchObject({ main: 'reply', side: 'drop', more: expect.arrayContaining(['answered', 'next']) });
  expect(acts({}, { replied: true })).toMatchObject({ main: 'next', more: ['again', 'reply'] });
  expect(acts(making)).toMatchObject({ main: 'edit', more: expect.arrayContaining(['script', 'drop']) });
  expect(acts(making, { shoot: true }).main).toBe('shoot');
  expect(acts(making, { reel: true, finished: true }).main).toBe('publish');
  expect(acts({ ...making, draftOn: '2026-12-26' }, { reel: true, finished: true }).main).toBe('draft');
  expect(acts({ ...making, work: '스토리 3장' }).main).toBe('next');
  expect(acts({ ...making, stage: '게시', payOn: '2026-12-20' })).toMatchObject({ main: 'askPay', side: 'next' });
  expect(acts({ ...making, stage: '게시' }).side).toBe('payday');
  expect(acts({ ...making, stage: '정산' })).toEqual({ more: [] });
  // 예시 협찬은 저장하지 않으므로 단계를 옮기지 않는다
  expect(actsOf({ ...toDeal(saved(), now), own: undefined }, has)).toEqual({ main: 'reply', more: [] });
});

test('적는 창은 단계에 맞는 날짜를 묻고, 돈을 받지 않으면 입금일을 묻지 않는다', () => {
  const keys = (deal: Parameters<typeof datesOf>[0]) => datesOf(deal).map(({ key }) => key);
  expect(keys({ stage: '제작', amount: 40, product: false })).toEqual(['postOn', 'draftOn', 'payOn']);
  expect(keys({ stage: '제작', amount: null, product: true })).toEqual(['postOn', 'draftOn']);
  const before = saved({ stage: '제작', draftOn: '2026-12-26' });
  const sent = { ...before, draftSent: true };
  expect(tidyDeal({ ...sent, draftOn: '2026-12-27' }, sent, now).draftSent).toBe(false);
  expect(tidyDeal({ ...sent, amount: 50 }, sent, now).draftSent).toBe(true);
  expect(tidyDeal({ ...before, stage: '게시' }, before, now).postedOn).toBe('2026-12-24');
});

test('꼭 넣을 문구와 쓰지 않을 표현을 조건과 함께 보여 준다', () => {
  const deal = toDeal({ ...newDeal('d'), facts: ['원고료 35만 원', '제품 바르는 장면 넣기'], phrases: ['하루 종일 촉촉'], banned: ['완치'], scenes: ['제품 바르는 장면'] });
  expect(conditionsOf(deal)).toEqual(['원고료 35만 원', '제품 바르는 장면 넣기', '"하루 종일 촉촉" 넣기', '"완치" 쓰지 않기']);
});
