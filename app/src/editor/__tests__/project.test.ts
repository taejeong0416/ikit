import { addOverlay, anchorRange, spotAt } from '../overlays';
import {
  addCaption,
  addFreeze,
  addMedia,
  applyClipToAll,
  applyLookToAll,
  canCut,
  canSplit,
  captionAt,
  captionRanges,
  captionBeside,
  clipRanges,
  compositionKey,
  coverTime,
  createProject,
  cutClip,
  deleteCaption,
  deleteClip,
  duplicateClip,
  editCaption,
  joinCaption,
  mergeClip,
  moveClip,
  placeClip,
  replaceClip,
  sceneAt,
  splitCaption,
  splitClip,
  timeForSelection,
  toggleMute,
  totalDuration,
  trimCaption,
  trimClip,
  updateClip,
  type Media,
  type Project,
} from '../project';

const media = (id: string, duration: number): Media => ({
  id,
  kind: 'video',
  file: `${id}.mp4`,
  duration,
  thumbs: Array.from({ length: duration }, (_, i) => `${id}-${i}.jpg`),
  thumbEvery: 1,
});

// 4초, 6초 영상
const base = createProject('r', [media('a', 4), media('b', 6)], { id: 'd', brand: '라운드랩' });
const [a, b] = base.clips.map((c) => c.id);

const withCaption = (project: Project, time: number, text = '자막') => {
  const added = addCaption(project, time, text);
  return { project: added.project, id: added.id! };
};

test('새 릴스는 영상 전체를 순서대로 담는다', () => {
  expect([base.name, base.dealId]).toEqual(['라운드랩 릴스', 'd']);
  expect(clipRanges(base).map(({ start, end }) => [start, end])).toEqual([
    [0, 4],
    [4, 10],
  ]);
  expect(createProject('r', [media('a', 4)], null, [], new Date(2026, 11, 20)).name).toBe('12월 20일 릴스');
});

describe('클립', () => {
  test('나누면 전체 길이는 그대로이고 둘이 이어진다', () => {
    const split = splitClip(base, 6);
    expect(split.clips.map(({ mediaId, start, end }) => [mediaId, start, end])).toEqual([
      ['a', 0, 4],
      ['b', 0, 2],
      ['b', 2, 6],
    ]);
    expect(totalDuration(split)).toBe(10);
  });

  test('0.5초보다 짧은 조각이 생기는 자리에서는 나누지 않는다', () => {
    expect(canSplit(base, 4.3)).toBe(false);
    expect(splitClip(base, 9.8)).toBe(base);
    expect(canSplit(base, 5)).toBe(true);
  });

  test('앞뒤를 자르고 원본 길이까지 다시 늘린다', () => {
    const cut = trimClip(trimClip(base, b, 'start', 1), b, 'end', -2);
    expect(cut.clips[1]).toMatchObject({ start: 1, end: 4 });
    expect(trimClip(trimClip(cut, b, 'start', -9), b, 'end', 9).clips[1]).toMatchObject({ start: 0, end: 6 });
    expect(trimClip(base, b, 'start', 99).clips[1]).toMatchObject({ start: 5.5, end: 6 });
    expect(trimClip(base, b, 'end', -99).clips[1]).toMatchObject({ start: 0, end: 0.5 });
  });

  test('순서를 바꾸고, 끝에서는 그대로 둔다', () => {
    expect(moveClip(base, b, -1).clips.map((c) => c.id)).toEqual([b, a]);
    expect(moveClip(base, a, -1)).toBe(base);
    expect(moveClip(base, b, 1)).toBe(base);
  });

  test('지우면 그 클립의 자막도 지우고, 마지막 하나는 지우지 않는다', () => {
    const { project } = withCaption(base, 5);
    const left = deleteClip(project, b);
    expect(left.clips.map((c) => c.id)).toEqual([a]);
    expect(left.captions).toEqual([]);
    expect(deleteClip(left, a)).toBe(left);
  });

  test('영상은 재생선이 놓인 클립 뒤에 들어간다', () => {
    const added = addMedia(base, [media('c', 3)], 1);
    expect(added.project.clips.map((c) => c.mediaId)).toEqual(['a', 'c', 'b']);
    expect(added.firstId).toBe(added.project.clips[1].id);
    expect(addMedia(base, [media('c', 3)], 10).project.clips.map((c) => c.mediaId)).toEqual(['a', 'b', 'c']);
  });

  test('소리를 껐다 켠다', () => {
    const muted = toggleMute(base, a);
    expect(muted.clips.map((c) => c.muted)).toEqual([true, false]);
    expect(toggleMute(muted, a)).toEqual(base);
    const zero = updateClip(base, a, { volume: 0, muted: true });
    expect(toggleMute(zero, a)).toEqual(base);
  });

  test('한 클립의 소리 크기를 모든 클립에 적용한다', () => {
    const quiet = applyClipToAll(updateClip(base, b, { volume: 0.3 }), b, 'volume');
    expect(quiet.clips.map((c) => [c.volume, c.muted])).toEqual([[0.3, false], [0.3, false]]);
  });
});

describe('자막', () => {
  const span = (project: Project) => captionRanges(project).map(({ start, end }) => [start, end]);

  test('재생선 자리에 2초를 넣고 클립 끝을 넘지 않는다', () => {
    expect(span(withCaption(base, 5).project)).toEqual([[5, 7]]);
    expect(span(withCaption(base, 3).project)).toEqual([[3, 4]]);
    expect(span(withCaption(base, 10).project)).toEqual([[9.5, 10]]);
  });

  test('빈 문구나 다른 자막과 겹치는 자리에는 넣지 않는다', () => {
    const { project } = withCaption(base, 5);
    expect(addCaption(base, 5, '  ').id).toBeNull();
    expect(addCaption(project, 6, '겹침').id).toBeNull();
    expect(span(withCaption(project, 4).project)).toEqual([
      [4, 5],
      [5, 7],
    ]);
  });

  test('클립을 옮기고 자르고 나눠도 같은 장면에 남는다', () => {
    const { project } = withCaption(base, 5);
    expect(span(moveClip(project, b, -1))).toEqual([[1, 3]]);
    expect(span(trimClip(project, b, 'start', 2))).toEqual([[4, 5]]);
    expect(span(trimClip(project, b, 'start', 4))).toEqual([]);
    expect(span(splitClip(project, 6))).toEqual([
      [5, 6],
      [6, 7],
    ]);
    expect(new Set(splitClip(project, 6).captions.map((c) => c.id)).size).toBe(2);
  });

  test('구간을 바꿔도 옆 자막이나 클립 밖으로 나가지 않는다', () => {
    const first = withCaption(base, 5);
    const { project } = withCaption(first.project, 8);
    expect(span(trimCaption(project, first.id, 'end', 9))[0]).toEqual([5, 8]);
    expect(span(trimCaption(project, first.id, 'start', -9))[0]).toEqual([4, 7]);
    expect(span(trimCaption(project, first.id, 'end', -9))[0]).toEqual([5, 5.5]);
  });

  test('모두 적용은 스타일과 위치만 맞춘다', () => {
    const first = withCaption(base, 1, '하나');
    const second = withCaption(first.project, 5, '둘');
    const styled = editCaption(second.project, second.id, { style: 'invert', position: 'top' });
    expect(applyLookToAll(styled, second.id).captions).toMatchObject([
      { text: '하나', style: 'invert', position: 'top' },
      { text: '둘', style: 'invert', position: 'top' },
    ]);
    expect(withCaption(styled, 8).project.captions[2]).toMatchObject({ style: 'invert', position: 'top' });
  });

  test('문구를 고쳐도 남은 단어의 강조를 지키고, 모두 적용은 강조 모양만 맞춘다', () => {
    const first = withCaption(base, 1, '하루 10분');
    const second = withCaption(first.project, 5, '둘');
    const marked = editCaption(second.project, first.id, { marks: [1], emphasis: 'ring', accent: '#FF4D5E' });
    expect(editCaption(marked, first.id, { text: '딱 하루 10분' }).captions[0].marks).toEqual([2]);
    expect(applyLookToAll(marked, first.id).captions[1]).toMatchObject({ marks: [], emphasis: 'ring', accent: '#FF4D5E' });
  });

  test('문구를 비우거나 삭제하면 사라진다', () => {
    const { project, id } = withCaption(base, 5);
    expect(editCaption(project, id, { text: ' 새 문구 ' }).captions[0].text).toBe('새 문구');
    expect(editCaption(project, id, { text: ' ' }).captions).toEqual([]);
    expect(deleteCaption(project, id).captions).toEqual([]);
  });
});

describe('합치기', () => {
  test('나눈 클립을 합치면 나누기 전과 같다', () => {
    const before = withCaption(base, 5).project;
    const split = splitClip(before, 6);
    expect(split.captions).toHaveLength(2);
    expect(mergeClip(split, 6)).toEqual({ project: before, id: b });
    expect(mergeClip(split, 6, split.clips[2].id)?.project).toEqual(before);
  });

  test('앞뒤가 모두 이어지면 재생선에 가까운 쪽과 합친다', () => {
    const split = splitClip(splitClip(base, 6), 8);
    const middle = split.clips[2].id;
    const spans = (time: number) => mergeClip(split, time, middle)!.project.clips.map(({ start, end }) => [start, end]);
    expect(spans(6.2)).toEqual([
      [0, 4],
      [0, 4],
      [4, 6],
    ]);
    expect(spans(7.8)).toEqual([
      [0, 4],
      [0, 2],
      [2, 6],
    ]);
  });

  test('다른 영상이거나 사이를 잘랐거나 순서가 바뀌면 합치지 않는다', () => {
    expect(mergeClip(base, 4)).toBeNull();
    const split = splitClip(base, 6);
    const right = split.clips[2].id;
    expect(mergeClip(trimClip(split, right, 'start', 1), 6, right)).toBeNull();
    expect(mergeClip(moveClip(split, right, -1), 4, right)).toBeNull();
  });

  test('잘려 나가 보이지 않던 자막은 합친 뒤에 나타나지 않는다', () => {
    const split = splitClip(base, 6);
    const hidden = withCaption(trimClip(split, b, 'end', 2), 6.5).project;
    const merged = mergeClip(trimClip(hidden, b, 'end', -2), 6)!.project;
    expect(merged.captions).toEqual([]);
  });
});

describe('재생선 앞뒤 지우기', () => {
  test('재생선이 놓인 클립만 줄어든다', () => {
    expect(cutClip(base, 5, 'start').clips).toMatchObject([
      { id: a, start: 0, end: 4 },
      { id: b, start: 1, end: 6 },
    ]);
    expect(cutClip(base, 3, 'end').clips).toMatchObject([
      { id: a, start: 0, end: 3 },
      { id: b, start: 0, end: 6 },
    ]);
  });

  test('남는 쪽이 0.5초보다 짧거나 지울 것이 없으면 그대로 둔다', () => {
    expect(canCut(base, 3.7, 'start')).toBe(false);
    expect(canCut(base, 4.2, 'end')).toBe(false);
    expect(canCut(base, 4, 'start')).toBe(false);
    expect(cutClip(base, 3.7, 'start')).toBe(base);
  });
});

test('재생선이 놓인 자막을 찾는다', () => {
  const { project, id } = withCaption(base, 1);
  expect(captionAt(project, 1.5)?.id).toBe(id);
  expect(captionAt(project, 3)).toBeUndefined();
});

test('새 자막은 앞 자막의 크기를 따르고 모두 적용은 크기도 맞춘다', () => {
  const first = withCaption(base, 0);
  const second = withCaption(editCaption(first.project, first.id, { size: 'large' }), 2);
  expect(second.project.captions[1].size).toBe('large');
  const mixed = editCaption(second.project, second.id, { size: 'small' });
  expect(applyLookToAll(mixed, second.id).captions.map((c) => c.size)).toEqual(['small', 'small']);
});

test('같은 이름의 릴스가 있으면 번호를 붙인다', () => {
  const name = (taken: string[]) => createProject('r', [media('a', 4)], null, taken, new Date(2026, 11, 20)).name;
  expect(name([])).toBe('12월 20일 릴스');
  expect(name(['12월 20일 릴스'])).toBe('12월 20일 릴스 2');
  expect(name(['12월 20일 릴스', '12월 20일 릴스 2'])).toBe('12월 20일 릴스 3');
});

test('그 시각의 장면 이미지를 고른다', () => {
  expect(sceneAt(base, 0)).toBe('a-0.jpg');
  expect(sceneAt(trimClip(base, b, 'start', 2), 4.5)).toBe('b-2.jpg');
  expect(sceneAt(base, 10)).toBe('b-5.jpg');
});

test('선택한 블록 안이면 재생선을 그대로 둔다', () => {
  const block = { id: b, start: 4, end: 10 };
  expect(timeForSelection(block, 7)).toBe(7);
  expect(timeForSelection(block, 2)).toBe(4);
});

test('compositionKey는 자막만 바뀌면 같고 클립이 바뀌면 다르다', () => {
  expect(compositionKey(withCaption(base, 5).project)).toBe(compositionKey(base));
  expect(compositionKey(toggleMute(base, a))).not.toBe(compositionKey(base));
  expect(compositionKey(updateClip(base, a, { volume: 0.5 }))).not.toBe(compositionKey(base));
});

const still: Media = { id: 'p', kind: 'image', file: 'p.jpg', duration: 3600, thumbs: ['p.jpg'], thumbEvery: 3600 };

describe('속도', () => {
  // a는 2초, b는 6초로 보인다
  const fast = updateClip(base, a, { speed: 2 });

  test('클립 길이가 속도만큼 줄고 뒤 클립이 당겨진다', () => {
    expect(clipRanges(fast).map(({ start, end }) => [start, end])).toEqual([
      [0, 2],
      [2, 8],
    ]);
  });

  test('자막은 같은 장면에 남고 빨라진 만큼 짧게 보인다', () => {
    const { project } = withCaption(base, 2);
    expect(captionRanges(project)[0]).toMatchObject({ start: 2, end: 4 });
    expect(captionRanges(updateClip(project, a, { speed: 2 }))[0]).toMatchObject({ start: 1, end: 2 });
  });

  test('새 자막은 속도와 상관없이 2초 동안 보인다', () => {
    const slow = updateClip(base, a, { speed: 0.5 });
    expect(captionRanges(withCaption(slow, 1).project)[0]).toMatchObject({ start: 1, end: 3 });
  });

  test('나누고 자르는 위치는 원본 시각으로 바꿔 센다', () => {
    expect(splitClip(fast, 1).clips[0]).toMatchObject({ start: 0, end: 2, speed: 2 });
    expect(trimClip(fast, a, 'end', -0.5).clips[0].end).toBe(3);
    expect(cutClip(fast, 0.5, 'start').clips[0].start).toBe(1);
    expect(canSplit(fast, 0.4)).toBe(false);
  });

  test('속도가 다른 클립은 합치지 않는다', () => {
    const split = splitClip(base, 6);
    expect(mergeClip(split, 6)).not.toBeNull();
    expect(mergeClip(updateClip(split, b, { speed: 2 }), 6)).toBeNull();
  });
});

describe('클립 다루기', () => {
  test('사진은 3초이고 앞뒤로 늘릴 수 있다', () => {
    const photo = createProject('r', [still], null);
    expect(totalDuration(photo)).toBe(3);
    const { id } = photo.clips[0];
    expect(totalDuration(trimClip(trimClip(photo, id, 'start', -4), id, 'end', 5))).toBe(12);
  });

  test('끌어 놓은 자리로 옮긴다', () => {
    const three = addMedia(base, [media('c', 2)], 10).project;
    expect(placeClip(three, a, 2).clips.map((c) => c.mediaId)).toEqual(['b', 'c', 'a']);
    expect(placeClip(three, three.clips[2].id, 0).clips.map((c) => c.mediaId)).toEqual(['c', 'a', 'b']);
  });

  test('복제하면 바로 뒤에 자막까지 같은 클립이 생긴다', () => {
    const { project, id } = duplicateClip(withCaption(base, 1).project, a);
    expect(project.clips.map((c) => c.mediaId)).toEqual(['a', 'a', 'b']);
    expect(project.clips[1].id).toBe(id);
    expect(captionRanges(project).map((r) => r.start)).toEqual([1, 5]);
  });

  test('교체하면 길이와 자막 자리는 그대로이고 원본만 바뀐다', () => {
    const { project } = withCaption(base, 1);
    const next = replaceClip(project, a, media('c', 9));
    expect(next.clips[0]).toMatchObject({ mediaId: 'c', start: 0, end: 4 });
    const photo = replaceClip(project, a, still);
    expect(totalDuration(photo)).toBe(10);
    expect(captionRanges(photo)[0]).toMatchObject({ start: 1, end: 3 });
  });

  test('짧은 영상으로 교체하면 그 길이로 줄어든다', () => {
    expect(totalDuration(replaceClip(base, a, media('c', 1)))).toBe(7);
  });

  test('정지 화면은 재생선 자리에 2초로 들어간다', () => {
    const { project, id } = addFreeze(base, 1, still);
    expect(project.clips.map((c) => c.mediaId)).toEqual(['a', 'p', 'a', 'b']);
    expect(clipRanges(project).find((r) => r.id === id)).toMatchObject({ start: 1, end: 3 });
  });

  test('나눌 수 없는 자리의 정지 화면은 가까운 경계에 들어간다', () => {
    expect(addFreeze(base, 0.1, still).project.clips.map((c) => c.mediaId)).toEqual(['p', 'a', 'b']);
    expect(addFreeze(base, 3.9, still).project.clips.map((c) => c.mediaId)).toEqual(['a', 'p', 'b']);
  });
});

describe('장면에 묶인 요소', () => {
  const blur = { kind: 'blur', shape: 'circle' } as const;
  const { project: placed } = addOverlay(base, 5, blur);
  const startOf = (project: Project) => anchorRange(project, project.overlays[0]).start;

  test('클립을 옮기거나 빠르게 해도 같은 장면에서 시작한다', () => {
    expect(startOf(placed)).toBe(5);
    expect(startOf(moveClip(placed, b, -1))).toBe(1);
    expect(startOf(updateClip(placed, b, { speed: 2 }))).toBe(4.5);
  });

  test('나누고 합쳐도 시작이 그대로다', () => {
    const split = splitClip(placed, 4.5);
    expect(split.overlays[0].clipId).toBe(split.clips[2].id);
    expect(startOf(split)).toBe(5);
    const merged = mergeClip(split, 4.5)!.project;
    expect([merged.overlays[0].clipId, startOf(merged)]).toEqual([b, 5]);
  });

  test('클립을 지우면 요소와 커버도 지워진다', () => {
    const covered = { ...placed, cover: spotAt(placed, 6) };
    expect(coverTime(covered)).toBe(6);
    expect(deleteClip(covered, b)).toMatchObject({ overlays: [], cover: null });
    expect(deleteClip(covered, a).overlays).toHaveLength(1);
  });
});

test('재생선 자리에서 이전 자막과 다음 자막을 찾는다', () => {
  const { project: base } = { project: createProject('r', [media('a', 20)], null) };
  const first = addCaption(base, 2, '하나');
  const second = addCaption(first.project, 8, '둘');
  const { project } = second;
  expect(captionBeside(project, 0, -1)).toBeUndefined();
  expect(captionBeside(project, 0, 1)?.id).toBe(first.id);
  // 자막 위에서는 그 자막을 건너뛴다
  expect(captionBeside(project, 2, 1)?.id).toBe(second.id);
  expect(captionBeside(project, 2, -1)).toBeUndefined();
  expect(captionBeside(project, 6, -1)?.id).toBe(first.id);
  expect(captionBeside(project, 8.5, -1)?.id).toBe(first.id);
  expect(captionBeside(project, 8.5, 1)).toBeUndefined();
});

describe('자막 나누기와 합치기', () => {
  const made = withCaption(base, 1, '가나 다라 마바사아');
  const marked = editCaption(made.project, made.id, { marks: [0, 2], style: 'paper' });

  test('커서와 가까운 띄어쓰기에서 나누고 시간과 강조도 나눈다', () => {
    const split = splitCaption(marked, made.id, '가나 다라 마바사아', 6);
    if (typeof split === 'string') throw new Error(split);
    expect(split.text).toBe('가나 다라');
    expect(split.project.captions).toMatchObject([
      { id: made.id, text: '가나 다라', marks: [0], style: 'paper', start: 1 },
      { text: '마바사아', marks: [0], style: 'paper', end: 3 },
    ]);
    const [left, right] = split.project.captions;
    expect(left.end).toBeCloseTo(1 + (2 * 5) / 9);
    expect(right.start).toBe(left.end);
    expect(joinCaption(split.project, made.id, split.text)!.project.captions).toEqual(marked.captions);
  });

  test('나눌 띄어쓰기가 없거나 너무 짧으면 이유를 알린다', () => {
    expect(splitCaption(marked, made.id, '가나다', 1)).toBe('word');
    const short = trimCaption(marked, made.id, 'end', -1.2);
    expect(splitCaption(short, made.id, '가나 다라', 2)).toBe('short');
  });

  test('다른 컷의 자막과는 합치지 않는다', () => {
    const second = withCaption(marked, 5, '다른 컷');
    expect(joinCaption(second.project, made.id, '가나')).toBeNull();
    expect(joinCaption(second.project, second.id, '다른 컷')).toBeNull();
  });
});
