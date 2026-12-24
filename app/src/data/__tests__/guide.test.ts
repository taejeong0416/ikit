import { addCaption, createProject, trimClip } from '../../editor/project';
import { addOverlay, TEXT_DEFAULTS } from '../../editor/overlays';
import { checkGuide, confirmScenes, isSceneDone, missingOf, scenesLeft, skipMissing, skipScenes, unskip } from '../guide';

const guide = { phrases: ['데일리핏 앱', '7일 무료'], banned: ['무조건'], scenes: [] };
const base = createProject('r', [{ id: 'a', kind: 'video', file: 'a.mp4', duration: 6, thumbs: ['a.jpg'], thumbEvery: 1 }], null);

test('자막에서 필수 문구와 금지 표현을 찾는다', () => {
  const project = addCaption(addCaption(base, 0, '무조건 빠져요').project, 3, '데일리핏앱으로 기록').project;
  expect(checkGuide(guide, project)).toEqual({
    phrases: [
      { text: '데일리핏 앱', found: true },
      { text: '7일 무료', found: false },
    ],
    banned: [{ text: '무조건', found: true }],
  });
});

test('화면에 얹은 텍스트도 찾는다', () => {
  const { project } = addOverlay(base, 0, { kind: 'text', text: '7일\n무료', ...TEXT_DEFAULTS });
  expect(checkGuide(guide, project).phrases[1].found).toBe(true);
});

test('잘려 나가 보이지 않는 자막은 세지 않는다', () => {
  const project = trimClip(addCaption(base, 4, '데일리핏 앱').project, base.clips[0].id, 'end', -3);
  expect(checkGuide(guide, project).phrases[0].found).toBe(false);
});

test('내보내기 전에는 빠진 문구와 쓴 금지 표현만 알린다', () => {
  expect(missingOf(guide, addCaption(base, 0, '무조건 빠져요').project)).toEqual([
    '"데일리핏 앱" 문구가 빠졌어요',
    '"7일 무료" 문구가 빠졌어요',
    '쓰면 안 되는 말이 있어요: "무조건"',
  ]);
  expect(missingOf(guide, addCaption(base, 0, '데일리핏 앱 7일 무료').project)).toEqual([]);
});

test('넣었다고 답한 장면은 다시 묻지 않는다', () => {
  const scenes = { ...guide, scenes: ['앱 화면'] };
  expect(scenesLeft(scenes, base)).toEqual(['앱 화면']);
  const answered = confirmScenes(scenes, base);
  expect(isSceneDone(answered, '앱 화면')).toBe(true);
  expect(scenesLeft(scenes, answered)).toEqual([]);
});

test('넘긴 조건은 다시 묻지 않고, 되돌리면 다시 묻는다', () => {
  const scenes = { ...guide, scenes: ['앱 화면'] };
  const project = addCaption(base, 0, '무조건 빠져요').project;
  const passed = skipScenes(scenes, skipMissing(scenes, project));
  expect(missingOf(scenes, passed)).toEqual([]);
  expect(scenesLeft(scenes, passed)).toEqual([]);
  expect(isSceneDone(passed, '앱 화면')).toBe(false);
  expect(unskip(passed).checked).toEqual([]);
  expect(missingOf(scenes, unskip(passed))).toHaveLength(3);
});
