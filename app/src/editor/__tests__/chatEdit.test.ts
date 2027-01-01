import { applyEdits, chatInput, isUndone, parseAnswer, type ChatEdit } from '../chatEdit';
import { applyEdit, createHistory, undo } from '../history';
import { addCaption, clipLength, createProject, moveClip, type Media } from '../project';

const media = (id: string, duration: number): Media => ({
  id,
  kind: 'video',
  file: `${id}.mp4`,
  duration,
  thumbs: [`${id}.jpg`],
  thumbEvery: duration,
});
const empty = createProject('r', [media('a', 4), media('b', 6), media('c', 5)], null);
const one = addCaption(empty, 1, '오늘은 하체 운동');
const two = addCaption(one.project, 5, '세 세트 완료');
const project = two.project;
const [a, b, c] = project.clips.map((clip) => clip.id);
const run = (...edits: ChatEdit[]) => applyEdits(project, project, edits);

test('릴스를 번호로 적어 보낸다', () => {
  const input = chatInput(project, { type: 'caption', id: two.id! }, 5, null);
  expect(input.selected).toEqual({ caption: 2 });
  expect(input.now).toEqual({ cut: 2, caption: 2 });
  expect(input.cuts.map(({ no, seconds, maxSeconds }) => [no, seconds, maxSeconds])).toEqual([
    [1, 4, 4],
    [2, 6, 6],
    [3, 5, 5],
  ]);
  expect(input.captions.map(({ no, cut, text }) => [no, cut, text])).toEqual([
    [1, 1, '오늘은 하체 운동'],
    [2, 2, '세 세트 완료'],
  ]);
});

test('컷의 길이, 순서, 삭제를 바꾼다', () => {
  expect(clipLength(run({ do: 'set_length', cut: 2, seconds: 3 }).project.clips[1])).toBeCloseTo(3);
  const front = run({ do: 'set_length', cut: 2, seconds: 3, edge: 'start' }).project.clips[1];
  expect([front.start, front.end]).toEqual([3, 6]);
  expect(run({ do: 'move_cut', cut: 3, to: 1 }).project.clips.map((clip) => clip.id)).toEqual([c, a, b]);
  expect(run({ do: 'delete_cut', cut: 1 }).project.clips.map((clip) => clip.id)).toEqual([b, c]);
});

test('자막의 문구, 강조, 위치, 삭제를 바꾼다', () => {
  expect(run({ do: 'set_text', caption: 1, text: '하체 끝' }).project.captions[0].text).toBe('하체 끝');
  expect(run({ do: 'emphasize', caption: 1, words: ['하체'] }).project.captions[0].marks).toEqual([1]);
  const moved = run({ do: 'move_caption', caption: 0, by: -0.1 }).project.captions;
  expect(moved.map((caption) => caption.position)).toEqual([0.63, 0.63]);
  expect(run({ do: 'delete_caption', caption: 2 }).project.captions).toHaveLength(1);
});

test('앞 명령으로 순서가 바뀌어도 보낼 때의 번호를 쓴다', () => {
  const next = run({ do: 'delete_cut', cut: 1 }, { do: 'set_length', cut: 3, seconds: 2 }).project;
  expect(next.clips.map((clip) => clip.id)).toEqual([b, c]);
  expect(clipLength(next.clips[1])).toBeCloseTo(2);
});

test('답을 기다리는 동안 손으로 바꾼 편집을 지킨다', () => {
  const { project: next } = applyEdits(moveClip(project, c, -1), project, [{ do: 'set_length', cut: 3, seconds: 2 }]);
  expect(next.clips.map((clip) => clip.id)).toEqual([a, c, b]);
  expect(clipLength(next.clips[1])).toBeCloseTo(2);
});

test('할 수 없는 명령은 건너뛰고 센다', () => {
  const bad = run(
    { do: 'delete_cut', cut: 9 },
    { do: 'set_length', cut: 1 },
    { do: 'set_length', cut: 1, seconds: 30 },
    { do: 'set_text', caption: 1, text: ' ' },
    { do: 'emphasize', caption: 1, words: ['없는말'] },
  );
  expect(bad).toEqual({ project, missed: 5 });
  const all = run({ do: 'delete_cut', cut: 1 }, { do: 'delete_cut', cut: 2 }, { do: 'delete_cut', cut: 3 });
  expect([all.project.clips.length, all.missed]).toEqual([1, 1]);
});

test('답의 형식이 틀리면 읽지 않는다', () => {
  expect(parseAnswer({ reply: '네', edits: [], choices: { caption: 1, texts: ['가', ''] } })).toEqual({
    reply: '네',
    edits: [],
    choices: { caption: 1, texts: ['가'] },
  });
  expect(parseAnswer({ reply: '네', edits: [] })?.choices).toBeNull();
  expect(parseAnswer({ edits: [] })).toBeNull();
  expect(parseAnswer(null)).toBeNull();
});

test('되돌린 편집을 알아본다', () => {
  const next = run({ do: 'delete_cut', cut: 1 }).project;
  const history = applyEdit(createHistory(project), next);
  expect(isUndone(history, next)).toBe(false);
  expect(isUndone(undo(history), next)).toBe(true);
});
