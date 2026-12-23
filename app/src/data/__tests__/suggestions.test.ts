import { addCaption, createProject } from '../../editor/project';
import { DEALS } from '../example';
import { createShoot } from '../shoot';
import { dealChecks, firstSuggestions, isUrgent, publishChecks, suggest } from '../suggestions';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const shoot = createShoot('r', '3분 오믈렛', [{ title: '가', seconds: 3, guide: '', line: '' }], 5);
const ids = (done: string[], shoots = [] as (typeof shoot)[]) =>
  suggest({ isDone: (id) => done.includes(id), leftOf: () => null, shoots }).map(({ id }) => id);

test('제안은 세 개까지 나오고 끝낸 일이 빠지면 다음 일이 올라온다', () => {
  expect(ids([])).toEqual(['greenday', 'dailyfit', 'plan']);
  expect(ids(['dailyfit'])).toEqual(['greenday', 'plan', 'monoroom']);
  expect(ids(['dailyfit', 'greenday', 'plan', 'p1'])).toEqual(['monoroom', 'praise']);
});

test('오늘과 내일까지인 제안만 급하다', () => {
  const [first] = firstSuggestions([]);
  const dueIn = (days: number) => isUrgent({ ...first, due: { in: days, text: '' } });
  expect([0, 1, 2].map(dueIn)).toEqual([true, true, false]);
  expect(isUrgent(first)).toBe(false);
  const all = suggest({ isDone: () => false, leftOf: () => null, shoots: [] });
  expect(all.filter(isUrgent).map(({ id }) => id)).toEqual(['greenday', 'dailyfit']);
});

test('모두 끝내면 제안이 없다', () => {
  expect(ids(['dailyfit', 'greenday', 'monoroom', 'plan', 'p1', 'p2'])).toEqual([]);
});

test('찍던 릴스가 있으면 새 주제 대신 나온다', () => {
  expect(ids([], [shoot])).toEqual(['greenday', 'dailyfit', 'r']);
  expect(firstSuggestions([shoot]).map(({ id }) => id)).toEqual(['r', 'pick', 'paste']);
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
