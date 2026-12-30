import { addCaption, createProject } from '../../editor/project';
import { CAN_CONNECT } from '../channel';
import { DEALS, POSTS } from '../example';
import { createShoot } from '../shoot';
import { skip } from '../guide';
import { bestOf } from '../insights';
import { dealChecks, firstSuggestions, isLeft, isUrgent, publishChecks, suggest } from '../suggestions';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const shoot = createShoot('r', '3분 오믈렛', [{ title: '가', seconds: 3, guide: '', line: '' }], 5);
const now = { deals: DEALS, isDone: () => false, leftOf: () => null, shoots: [] };
const ids = (done: string[], shoots = [] as (typeof shoot)[]) =>
  suggest({ ...now, isDone: (id) => done.includes(id), shoots, best: bestOf(POSTS), talkLeft: !done.includes('talk') }).map(({ id }) => id);

test('제안은 세 개까지 나오고 끝낸 일이 빠지면 다음 일이 올라온다', () => {
  expect(ids([])).toEqual(['greenday', 'dailyfit', 'plan']);
  expect(ids(['dailyfit'])).toEqual(['greenday', 'plan', 'monoroom']);
  expect(ids(['dailyfit', 'greenday', 'plan'])).toEqual(['monoroom', 'talk']);
});

test('오늘과 내일까지인 제안만 급하다', () => {
  const [first] = firstSuggestions({ ...now, deals: [] });
  const dueIn = (days: number) => isUrgent({ ...first, due: { in: days, text: '' } });
  expect([0, 1, 2].map(dueIn)).toEqual([true, true, false]);
  expect(isUrgent(first)).toBe(false);
  const all = suggest({ ...now, best: bestOf(POSTS), talkLeft: true });
  expect(all.filter(isUrgent).map(({ id }) => id)).toEqual(['greenday', 'dailyfit']);
});

test('모두 끝내면 제안이 없다', () => {
  expect(ids(['dailyfit', 'greenday', 'monoroom', 'plan', 'talk'])).toEqual([]);
});

test('찍던 릴스가 있으면 새 주제 대신 나온다', () => {
  expect(ids([], [shoot])).toEqual(['greenday', 'dailyfit', 'r']);
  expect(firstSuggestions({ ...now, deals: [], shoots: [shoot] }).map(({ id }) => id)).toEqual(['r', 'pick', 'paste']);
});

test('협찬 조건은 자막에 넣은 만큼 끝난 것으로 나온다', () => {
  const guide = DEALS.find((deal) => deal.reelGuide)!.reelGuide!;
  const project = createProject(
    'r',
    [{ id: 'a', kind: 'video', file: 'a.mp4', duration: 3, thumbs: [], thumbEvery: 1 }],
    null,
  );
  expect(dealChecks(guide, null).map(({ done }) => done)).toEqual([false, false, true]);
  expect(dealChecks(guide, addCaption(project, 1, '데일리핏 앱').project).map(({ done }) => done)).toEqual([false, true, true]);
  expect(dealChecks(guide, addCaption(project, 1, '무조건 돼요').project).map(({ done }) => done)).toEqual([false, false, false]);
});

test('올리기 전에 캡션과 영상을 함께 확인한다', () => {
  const guide = { phrases: ['데일리핏 앱'], banned: ['무조건'], scenes: ['앱 화면'] };
  const project = createProject(
    'r',
    [{ id: 'a', kind: 'video', file: 'a.mp4', duration: 3, thumbs: [], thumbEvery: 1 }],
    null,
  );
  const done = (caption: string, checked: string[] = []) =>
    publishChecks(guide, { ...project, checked }, caption).map((check) => check.done);
  expect(done('#광고 데일리핏 앱으로 해요', ['scene:앱 화면'])).toEqual([true, true, true, true]);
  expect(done('운동해요\n#광고')).toEqual([false, false, false, true]);
  expect(done('#광고 무 조건 돼요')).toEqual([false, true, false, false]);
});

test('직접 넣은 협찬은 예시를 꺼도 먼저 나온다', () => {
  const [offer] = DEALS;
  const open = { ...offer, id: 'own', replyIn: undefined, asks: ['수정 횟수'] };
  const [first, second] = firstSuggestions({ ...now, deals: [open, offer] });
  expect([first.id, second.id]).toEqual(['greenday', 'own']);
  expect(second).toMatchObject({ due: undefined, why: '수정 횟수가 안 적혀 있어요.' });
  expect(isUrgent(second)).toBe(false);
});

test('쓰면 안 되는 말이 없는 협찬에는 그 조건을 보이지 않는다', () => {
  const guide = { phrases: ['촉촉'], banned: [], scenes: [] };
  expect(dealChecks(guide, null).map(({ text, done }) => [text, done])).toEqual([['"촉촉" 넣기', false]]);
});

test('넘긴 조건은 남은 조건으로 세지 않는다', () => {
  const guide = { phrases: ['데일리핏 앱'], banned: ['무조건'], scenes: ['앱 화면'] };
  const base = createProject('r', [{ id: 'a', kind: 'video', file: 'a.mp4', duration: 3, thumbs: [], thumbEvery: 1 }], null);
  const project = addCaption(base, 1, '무조건 돼요').project;
  const left = publishChecks(guide, project, '운동해요').filter(isLeft);
  expect(left).toHaveLength(4);
  const passed = skip(project, left.flatMap(({ keys }) => keys));
  const checks = publishChecks(guide, passed, '운동해요');
  expect(checks.filter(isLeft)).toEqual([]);
  expect(checks.every(({ done, skipped }) => !done && skipped)).toBe(true);
  expect(dealChecks(guide, passed).filter(isLeft)).toEqual([]);
});

test('가장 잘된 릴스를 이어서 찍게 하고, 없으면 주제를 고르게 한다', () => {
  const planOf = (best: ReturnType<typeof bestOf>) => suggest({ ...now, deals: [], best, talkLeft: false })[0];
  expect(planOf(bestOf(POSTS))).toMatchObject({ title: '틴트 릴스를 하나 더 찍을까요?', why: '지난 틴트 릴스가 평소보다 2.1배 저장됐어요.' });
  expect(planOf(null).title).toBe('다음에 찍을 주제를 고를까요?');
});

test('연결할 수 없는 동안에는 인스타그램 연결을 권하지 않는다', () => {
  const first = firstSuggestions({ ...now, deals: [] }).map(({ id }) => id);
  expect(first).toEqual(CAN_CONNECT ? ['pick', 'paste', 'connect'] : ['pick', 'paste']);
});

test('90일이 지난 릴스를 이어서 찍으라고 하지 않는다', () => {
  const old = POSTS.map((post) => ({ ...post, ago: post.ago + 90 }));
  expect(suggest({ ...now, deals: [], best: bestOf(old), talkLeft: false })[0].title).toBe('다음에 찍을 주제를 고를까요?');
});
