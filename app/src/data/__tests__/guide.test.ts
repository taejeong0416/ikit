import { addCaption, createProject, trimClip } from '../../editor/project';
import { addOverlay, TEXT_DEFAULTS } from '../../editor/overlays';
import { checkGuide } from '../guide';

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
