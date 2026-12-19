import { CAPTIONS } from '../../video/composition';
import {
  clampTime,
  clipFile,
  clipIndexAtTime,
  clipRanges,
  createSampleProject,
  createTestProject,
  deleteClip,
  loadView,
  moveClip,
  saveMessage,
  setCaption,
  timeAfterDelete,
  timeAfterMove,
  timeForSelection,
  toolsFor,
  type Project,
} from '../project';

const clip = (id: string) => ({
  id,
  sourceId: 'sample-1',
  title: id,
  duration: 5,
  caption: { text: `${id} 자막`, style: 'box' as const, position: 'bottom' as const },
});
const project = (...ids: string[]): Project => ({ id: 'p', name: '시험', clips: ids.map(clip) });
const ids = (p: Project) => p.clips.map((c) => c.id);

describe('프로젝트 만들기', () => {
  test('예시 프로젝트', () => {
    const p = createSampleProject();
    expect(p.name).toBe('촉촉 립밤 릴스');
    expect(p.clips.map((c) => c.duration)).toEqual([5, 5, 5]);
    expect(p.clips.map((c) => c.caption)).toEqual(
      [
        '오늘은 새로 나온 립밤을 써 봤어요',
        '한 번만 발라도 하루 종일 촉촉해요',
        '가방에 쏙 넣고 다니기 좋아요',
      ].map((text) => ({ text, style: 'box', position: 'bottom' })),
    );
    expect(p.clips.map(clipFile)).toEqual([
      'video/sample/clip1.mp4',
      'video/sample/clip2.mp4',
      'video/sample/clip3.mp4',
    ]);
  });

  test('시험 클립 프로젝트', () => {
    const p = createTestProject();
    expect(p.name).toBe('시험 클립');
    expect(p.clips.map((c) => c.duration)).toEqual([5, 5, 5]);
    expect(p.clips.map((c) => c.caption.text)).toEqual(CAPTIONS);
    expect(p.clips.map(clipFile)).toEqual(['video/clip1.mp4', 'video/clip2.mp4', 'video/clip3.mp4']);
    expect(p.id).not.toBe(createSampleProject().id);
  });
});

describe('moveClip', () => {
  test('가운데 클립을 앞뒤로 옮기고 자막이 따라간다', () => {
    const p = project('a', 'b', 'c');
    expect(ids(moveClip(p, 'b', -1))).toEqual(['b', 'a', 'c']);
    const after = moveClip(p, 'b', 1);
    expect(ids(after)).toEqual(['a', 'c', 'b']);
    expect(after.clips.map((c) => c.caption.text)).toEqual(['a 자막', 'c 자막', 'b 자막']);
  });

  test('끝에서 더 옮기면 받은 프로젝트를 돌려준다', () => {
    const p = project('a', 'b', 'c');
    expect(moveClip(p, 'a', -1)).toBe(p);
    expect(moveClip(p, 'c', 1)).toBe(p);
  });

  test('원래 프로젝트를 바꾸지 않는다', () => {
    const p = project('a', 'b', 'c');
    moveClip(p, 'b', 1);
    expect(p).toEqual(project('a', 'b', 'c'));
  });
});

describe('deleteClip', () => {
  test('클립과 자막을 지우고 시작 시각을 당긴다', () => {
    const p = project('a', 'b', 'c');
    const after = deleteClip(p, 'a');
    expect(after.clips.map((c) => c.caption.text)).toEqual(['b 자막', 'c 자막']);
    expect(clipRanges(after)).toEqual([
      { id: 'b', start: 0, duration: 5 },
      { id: 'c', start: 5, duration: 5 },
    ]);
    expect(p).toEqual(project('a', 'b', 'c'));
  });

  test('하나 남은 클립은 지우지 않는다', () => {
    const p = project('a');
    expect(deleteClip(p, 'a')).toBe(p);
  });
});

describe('setCaption', () => {
  test('지정한 클립의 값만 바꾸고 문구의 앞뒤 공백을 뺀다', () => {
    const p = project('a', 'b');
    const after = setCaption(p, 'b', { text: '  새 문구 ', style: 'outline', position: 'top' });
    expect(after.clips[1].caption).toEqual({ text: '새 문구', style: 'outline', position: 'top' });
    expect(after.clips[0]).toBe(p.clips[0]);
    expect(p).toEqual(project('a', 'b'));
  });

  test('준 값만 바꾼다', () => {
    const after = setCaption(project('a'), 'a', { style: 'invert' });
    expect(after.clips[0].caption).toEqual({ text: 'a 자막', style: 'invert', position: 'bottom' });
  });

  test('바뀐 것이 없으면 받은 프로젝트를 돌려준다', () => {
    const p = project('a');
    expect(setCaption(p, 'a', { text: ' a 자막 ' })).toBe(p);
  });
});

describe('시각', () => {
  const p = project('a', 'b', 'c');

  test('clipRanges', () => {
    expect(clipRanges(p)).toEqual([
      { id: 'a', start: 0, duration: 5 },
      { id: 'b', start: 5, duration: 5 },
      { id: 'c', start: 10, duration: 5 },
    ]);
  });

  test.each([
    [0, 0],
    [4.999, 0],
    [5, 1],
    [15, 2],
  ])('clipIndexAtTime %p초는 %p', (time, index) => {
    expect(clipIndexAtTime(p, time)).toBe(index);
  });

  test('timeAfterMove는 옮긴 클립의 시작을 돌려준다', () => {
    expect(timeAfterMove(moveClip(p, 'a', 1), 'a')).toBe(5);
  });

  test.each([
    ['a', 0, 0],
    ['b', 1, 5],
    ['c', 2, 5],
  ])('timeAfterDelete는 %s를 지운 뒤 그 자리 클립의 시작을 돌려준다', (id, index, time) => {
    expect(timeAfterDelete(deleteClip(p, id), index)).toBe(time);
  });

  test('timeForSelection은 블록 안이면 그대로, 밖이면 시작을 돌려준다', () => {
    const middle = { start: 5, duration: 5 };
    expect(timeForSelection(middle, 7, 15)).toBe(7);
    expect(timeForSelection(middle, 2, 15)).toBe(5);
    expect(timeForSelection(middle, 10, 15)).toBe(5);
    expect(timeForSelection({ start: 10, duration: 5 }, 15, 15)).toBe(15);
  });

  test('clampTime', () => {
    expect(clampTime(15, 10)).toBe(10);
    expect(clampTime(3, 10)).toBe(3);
    expect(clampTime(-1, 10)).toBe(0);
  });
});

describe('toolsFor', () => {
  const p = project('a', 'b', 'c');
  const tools = (p2: Project, selection: Parameters<typeof toolsFor>[1]) =>
    toolsFor(p2, selection).map((t) => [t.label, t.enabled]);

  test('선택 없음, 자막, 광고 표시', () => {
    expect(tools(p, null)).toEqual([
      ['자막', true],
      ['클립', true],
    ]);
    expect(tools(p, { type: 'caption', clipId: 'b' })).toEqual([
      ['문구', true],
      ['스타일', true],
      ['위치', true],
    ]);
    expect(tools(p, { type: 'ad' })).toEqual([]);
  });

  test.each([
    ['a', false, true],
    ['b', true, true],
    ['c', true, false],
  ])('클립 %s', (clipId, forward, backward) => {
    expect(tools(p, { type: 'clip', clipId })).toEqual([
      ['앞으로', forward],
      ['뒤로', backward],
      ['삭제', true],
    ]);
  });

  test('하나 남은 클립은 옮기거나 지울 수 없다', () => {
    expect(tools(project('a'), { type: 'clip', clipId: 'a' })).toEqual([
      ['앞으로', false],
      ['뒤로', false],
      ['삭제', false],
    ]);
  });
});

test('loadView', () => {
  expect(loadView('loading')).toEqual({ message: '영상 불러오는 중', retry: false, interactive: false });
  expect(loadView('failed')).toEqual({
    message: '영상을 불러오지 못했어요',
    retry: true,
    interactive: false,
  });
  expect(loadView('ready')).toEqual({ message: null, retry: false, interactive: true });
});

test('saveMessage', () => {
  expect(saveMessage({ ok: true })).toBe('갤러리에 저장했어요');
  expect(saveMessage({ ok: false, reason: '권한 거부' })).toBe('갤러리에 저장하지 못했어요: 권한 거부');
});
