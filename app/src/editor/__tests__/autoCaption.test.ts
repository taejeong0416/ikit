import { LINE_LENGTH, placeLines, speechSources, toLines, windowsOf, type Placed, type Segment, type SpeechSource } from '../autoCaption';
import { addCaption, captionRanges, createProject, editCaption, splitClip, updateClip, type Media } from '../project';
import { addSound, updateSound } from '../sounds';

const media = (id: string, duration: number, kind: Media['kind'] = 'video'): Media => ({
  id,
  kind,
  file: `${id}.mp4`,
  duration,
  thumbs: [],
  thumbEvery: 1,
});
const base = createProject('r', [media('a', 10), media('b', 6)], null);
const [a, b] = base.clips.map((c) => c.id);

const source: SpeechSource = { file: 'a.mp4', from: 0, to: 60, start: 0, end: 60, speed: 1 };
const whole: Placed[] = [{ source, at: 0, length: 60, quiet: [] }];
// 어절마다 시작하는 초를 적은 받아쓰기 결과
const segment = (words: [string, number][], rest: Partial<Segment> = {}): Segment => ({
  text: ` ${words.map(([text]) => text).join(' ')}`,
  tokens: words.map(([text, at]) => ({ text: ` ${text}`, tDtw: at * 100 })),
  ...rest,
});
const evenly = (text: string, start: number, gap = 0.4) =>
  text.split(' ').map((word, i): [string, number] => [word, start + i * gap]);
const texts = (segments: Segment[], placed = whole) => toLines(segments, placed).map(({ text }) => text);

test('긴 말은 어절에서 비슷한 길이로 나눈다', () => {
  const lines = texts([segment(evenly('오늘은 제가 요즘 매일 하는 아침 루틴을 보여 드릴게요.', 0))]);
  expect(lines).toEqual(['오늘은 제가 요즘 매일 하는', '아침 루틴을 보여 드릴게요']);
  for (const line of lines) expect(line.length).toBeLessThanOrEqual(LINE_LENGTH);
});

test('뒷말에 붙는 한 글자 낱말 뒤에서는 나누지 않는다', () => {
  expect(texts([segment(evenly('사실 저는 아침에 정말 못 일어나는 사람이었어요.', 0))])).toEqual([
    '사실 저는 아침에 정말',
    '못 일어나는 사람이었어요',
  ]);
});

test('문장이 끝나거나 쉬면 짧아도 끊고, 물음표는 남긴다', () => {
  expect(texts([segment([['안녕하세요.', 0], ['오늘은', 1.2], ['어때요?', 1.6], ['저는', 2.2], ['좋아요', 5]])])).toEqual([
    '안녕하세요',
    '오늘은 어때요?',
    '저는',
    '좋아요',
  ]);
});

test('여러 토큰으로 쪼개진 글자는 첫 토큰의 시각을 쓴다', () => {
  const tokens = [
    { text: ' 할', tDtw: 100 },
    { text: '', tDtw: 130 },
    { text: '줄', tDtw: 140 },
    { text: '', tDtw: 200 },
    { text: ' 알아요', tDtw: 210 },
  ];
  const [line] = toLines([{ text: ' 할줄 알아요', tokens }], whole);
  expect(line).toMatchObject({ text: '할줄 알아요', start: 1 });
});

test('쉬었다 하는 말은 조용한 구간의 끝에서 시작하고, 쉬기 전의 말은 조용해질 때 끝난다', () => {
  const quiet = [
    { start: 0, end: 0.8 },
    { start: 2.5, end: 2.6 },
    { start: 3, end: 4.2 },
  ];
  const lines = toLines([segment([['안녕', 1], ['하세요오오오오', 2], ['그런데', 4.5]])], [{ ...whole[0], quiet }]);
  expect(lines.map(({ text, start, end }) => [text, start, end])).toEqual([
    ['안녕 하세요오오오오', 0.8, 3],
    ['그런데', 4.2, 5.45],
  ]);
});

test('긴 소리는 쉬는 곳에서 30초 안쪽으로 나누고, 없으면 가장 긴 틈에서, 틈도 없으면 30초에서 나눈다', () => {
  const quiet = [
    { start: 5, end: 6 },
    { start: 20, end: 21 },
    { start: 27, end: 28 },
    { start: 29.4, end: 29.5 },
  ];
  expect(windowsOf([{ ...whole[0], quiet }])).toEqual([
    { start: 0, end: 27.5 },
    { start: 27.5, end: 57.5 },
    { start: 57.5, end: 60 },
  ]);
  const short = [
    { start: 15, end: 15.3 },
    { start: 29.4, end: 29.5 },
  ];
  expect(windowsOf([{ source, at: 0, length: 40, quiet: short }])[0]).toEqual({ start: 0, end: 15.15 });
  expect(windowsOf([{ source, at: 0, length: 12, quiet }])).toEqual([{ start: 0, end: 12 }]);
});

test('말이 아닌 소리와 말이 없다고 본 구간은 뺀다', () => {
  expect(texts([segment([['(음악)', 0]]), segment([['감사합니다.', 3]], { noSpeechProb: 0.28 })])).toEqual([]);
  expect(texts([segment([['감사합니다.', 3]], { noSpeechProb: 0.12 })])).toEqual(['감사합니다']);
});

test('이어 붙인 WAV의 시각을 타임라인의 시각으로 바꾸고 소리가 바뀌면 끊는다', () => {
  const first = { ...source, start: 0, end: 5, speed: 2, to: 10 };
  const second = { ...source, file: 'b.mp4', start: 5, end: 11, to: 6 };
  const placed = [
    { source: first, at: 0, length: 10, quiet: [] },
    { source: second, at: 10.5, length: 6, quiet: [] },
  ];
  const lines = toLines([segment([['앞', 9.5], ['뒤', 10.7]])], placed);
  expect(lines.map(({ text, start }) => [text, Math.round(start * 100) / 100])).toEqual([
    ['앞', 4.75],
    ['뒤', 5.2],
  ]);
  expect(lines[0].end).toBeLessThanOrEqual(5);
});

test('소리를 끈 클립과 사진은 받아쓰지 않고, 녹음을 먼저 받아쓴다', () => {
  const still = createProject('r', [media('a', 10), media('b', 6), media('p', 600, 'image')], null);
  const [x, y] = still.clips.map((c) => c.id);
  const muted = updateClip(still, x, { muted: true });
  const record = { name: '녹음', file: 'v.m4a', length: 3, wave: [] };
  const { project, id } = addSound(muted, 2, 'voice', record);
  const music = addSound(project, 0, 'music', { ...record, file: 'm.m4a' }).project;
  expect(speechSources(music)).toEqual([
    { file: 'v.m4a', from: 0, to: 3, start: 2, end: 5, speed: 1 },
    { file: 'b.mp4', from: 0, to: 6, start: 10, end: 16, speed: 1 },
  ]);
  expect(speechSources(updateSound(updateClip(music, y, { volume: 0 }), id, { volume: 0 }))).toEqual([]);
});

const spans = (project: typeof base) =>
  captionRanges(project).map(({ id, start, end }) => [
    project.captions.find((c) => c.id === id)!.text,
    Math.round(start * 100) / 100,
    Math.round(end * 100) / 100,
  ]);

test('자막은 겹치지 않고, 잠깐 비는 사이는 잇고, 0.5초보다 길게 나온다', () => {
  const lines = [
    { text: '하나', start: 1, end: 2 },
    { text: '둘', start: 2.2, end: 3 },
    { text: '셋', start: 5, end: 5.1 },
  ];
  expect(spans(placeLines(base, lines))).toEqual([
    ['하나', 1, 2.2],
    ['둘', 2.2, 3],
    ['셋', 5, 5.5],
  ]);
});

test('녹음과 영상의 말이 겹치면 녹음이 남는다', () => {
  const lines = [
    { text: '녹음', start: 2, end: 4 },
    { text: '가려진 말', start: 2.5, end: 3.5 },
    { text: '걸친 말', start: 3, end: 6 },
  ];
  expect(spans(placeLines(base, lines))).toEqual([
    ['녹음', 2, 4],
    ['걸친 말', 4, 6],
  ]);
});

test('클립 경계에 걸친 자막은 양쪽에 남기고, 짧게 걸친 쪽은 뺀다', () => {
  const lines = [
    { text: '걸친 말', start: 9, end: 11 },
    { text: '끝', start: 15.9, end: 16.8 },
  ];
  const next = placeLines(base, lines);
  expect(next.captions.map((c) => [c.text, c.clipId, c.start, c.end])).toEqual([
    ['걸친 말', a, 9, 10],
    ['걸친 말', b, 0, 1],
    ['끝', b, 5.9, 6],
  ]);
  const slight = placeLines(base, [{ text: '살짝', start: 8, end: 10.2 }]);
  expect(slight.captions.map((c) => [c.clipId, c.start, c.end])).toEqual([[a, 8, 10]]);
});

test('속도를 바꾼 클립에도 말하는 시각에 놓인다', () => {
  const fast = splitClip(updateClip(base, a, { speed: 2 }), 2);
  const next = placeLines(fast, [{ text: '말', start: 3, end: 4 }]);
  expect(next.captions[0]).toMatchObject({ clipId: fast.clips[1].id, start: 6, end: 8 });
  expect(spans(next)).toEqual([['말', 3, 4]]);
});

test('전에 있던 자막은 지우고 그 모양을 따른다', () => {
  const { project, id } = addCaption(base, 1, '전 자막');
  const styled = editCaption(project, id!, { size: 'large', position: 'top' });
  const next = placeLines(styled, [{ text: '새 자막', start: 3, end: 4 }]);
  expect(next.captions).toHaveLength(1);
  expect(next.captions[0]).toMatchObject({ text: '새 자막', size: 'large', position: 'top' });
});
