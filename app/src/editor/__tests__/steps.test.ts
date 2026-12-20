import { addCaption, createProject, totalDuration, type Media, type Project } from '../project';
import { addSound } from '../sounds';
import { cutPauses, stepsOf, toggleStep, type Pause } from '../steps';

const media = (id: string, kind: Media['kind'] = 'video'): Media => ({
  id,
  kind,
  file: id,
  duration: 10,
  thumbs: [],
  thumbEvery: 1,
});
const guide = { phrases: ['데일리핏 앱'], banned: ['무조건'], scenes: ['앱 화면 보여 주기'] };
const empty = createProject('r', [media('a'), media('b')], null);
const [a, b] = empty.clips;
const pauses: Pause[] = [
  { clip: a, kept: [{ start: 0, end: 4 }, { start: 6, end: 10 }] },
  { clip: b, kept: [{ start: 1, end: 10 }] },
];
const step = (project: Project, key: string, found: Pause[] | null = null) =>
  stepsOf(project, guide, found).find((one) => one.key === key)!;

describe('stepsOf', () => {
  test('협찬이 아니면 협찬 항목이 없다', () => {
    expect(stepsOf(empty, undefined, null).map((one) => one.key)).toEqual(['caption', 'silence', 'music', 'cover']);
    expect(stepsOf(empty, guide, null).filter((one) => one.deal).map((one) => one.key)).toEqual([
      'scene:앱 화면 보여 주기',
      'phrase:데일리핏 앱',
      'banned',
      'ad',
    ]);
  });
  test('말이 없는 릴스에는 자막과 쉬는 곳이 없다', () => {
    const photo = createProject('r', [media('a', 'image')], null);
    expect(stepsOf(photo, undefined, null).map((one) => one.key)).toEqual(['music', 'cover']);
  });
  test('자막에 필수 문구를 넣으면 저절로 끝난다', () => {
    expect(step(empty, 'phrase:데일리핏 앱').done).toBe(false);
    const written = addCaption(empty, 0, '데일리핏앱으로 운동해요').project;
    expect(step(written, 'phrase:데일리핏 앱').done).toBe(true);
    expect(step(written, 'caption').done).toBe(true);
  });
  test('금지 표현을 쓰면 다시 할 일이 된다', () => {
    expect(step(empty, 'banned').done).toBe(true);
    expect(step(addCaption(empty, 0, '무조건 좋아요').project, 'banned').done).toBe(false);
  });
  test('쉬는 곳은 찾은 뒤 남은 곳이 없어야 끝난다', () => {
    expect(step(empty, 'silence').done).toBe(false);
    expect(step(empty, 'silence', pauses)).toMatchObject({ done: false, note: '2군데, 3.0초 짧아져요' });
    expect(step(empty, 'silence', []).done).toBe(true);
  });
  test('음악과 커버를 넣으면 끝난다', () => {
    const song = addSound(empty, 0, 'music', { file: 'm', name: '노래', length: 5, wave: [] }).project;
    expect(step(song, 'music').done).toBe(true);
    expect(step(addSound(empty, 0, 'effect', { file: 'm', name: '딩동', length: 5, wave: [] }).project, 'music').done).toBe(false);
    expect(step({ ...empty, cover: { clipId: a.id, at: 1 } }, 'cover').done).toBe(true);
  });
  test('앱이 모르는 항목은 직접 체크하고 다시 풀 수 있다', () => {
    const key = 'scene:앱 화면 보여 주기';
    const checked = toggleStep(empty, key);
    expect(step(checked, key)).toMatchObject({ done: true, found: false });
    expect(step(toggleStep(checked, key), key).done).toBe(false);
  });
});

test('cutPauses는 모든 컷의 쉬는 곳을 한 번에 지운다', () => {
  const next = cutPauses(empty, pauses);
  expect(next.clips).toHaveLength(3);
  expect(totalDuration(next)).toBeCloseTo(17);
});
