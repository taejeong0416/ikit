import { addOverlay } from '../overlays';
import { addCaption, createProject } from '../project';
import { parse, serialize } from '../store';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const project = createProject(
  'r',
  [{ id: 'a', kind: 'video', file: 'a.mp4', duration: 3, thumbs: ['a-0.jpg'], thumbEvery: 1 }],
  { id: 'd', brand: '라운드랩' },
);

test('저장한 릴스를 다시 읽으면 같은 내용이다', () => {
  expect(parse(serialize(project, 5))).toEqual({ version: 1, updatedAt: 5, project });
});

test('협찬 연결 없이 저장된 릴스는 연결이 null이다', () => {
  const { dealId: _, ...rest } = project;
  const saved = parse(JSON.stringify({ version: 1, updatedAt: 5, project: rest }));
  expect(saved?.project).toEqual({ ...project, dealId: null });
});

test('크기와 강조 없이 저장된 자막은 기본값으로 채운다', () => {
  const { project: withCaption } = addCaption(project, 1, '자막');
  const { size: _s, marks: _m, emphasis: _e, accent: _a, ...old } = withCaption.captions[0];
  const saved = parse(JSON.stringify({ version: 1, updatedAt: 5, project: { ...withCaption, captions: [old] } }));
  expect(saved?.project).toEqual(withCaption);
});

test('속도와 전환, 얹은 요소, 소리, 가이드 체크, 캡션이 없던 릴스는 기본값으로 채운다', () => {
  const { ratio: _r, cover: _c, overlays: _o, sounds: _s, checked: _k, post: _p, ...rest } = project;
  const media = project.media.map(({ kind: _, ...m }) => m);
  const clips = project.clips.map(({ id, mediaId, start, end, muted }) => ({ id, mediaId, start, end, muted }));
  const saved = parse(JSON.stringify({ version: 1, updatedAt: 5, project: { ...rest, media, clips } }));
  expect(saved?.project).toEqual(project);
});

test('움직임 없이 저장된 얹은 요소는 움직이지 않는다', () => {
  const { project: placed } = addOverlay(project, 1, { kind: 'emoji', text: '🎁' });
  const { loop: _l, ...old } = placed.overlays[0];
  const saved = parse(JSON.stringify({ version: 1, updatedAt: 5, project: { ...placed, overlays: [old] } }));
  expect(saved?.project).toEqual(placed);
});

test.each([['{"version":1'], ['{}'], ['null'], ['{"version":2}'], ['{"version":1,"project":{"clips":[]}}']])(
  '읽을 수 없는 내용 %p는 null이다',
  (text) => {
    expect(parse(text)).toBeNull();
  },
);
