import { addCaption, createProject } from '../../editor/project';
import { dealOf, MESSAGES } from '../example';
import { captionInput, parseCaption, parseReplies, repliesInput } from '../writer';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

test('캡션을 쓸 때 자막과 협찬 조건을 보낸다', () => {
  const media = [{ id: 'a', kind: 'video' as const, file: 'a.mp4', duration: 6, thumbs: [], thumbEvery: 1 }];
  const late = addCaption(createProject('r', media, null), 4, '둘째').project;
  const project = addCaption(late, 0.5, '첫째').project;
  const input = captionInput(project, dealOf('dailyfit'), '');
  expect(input).toMatchObject({ captions: ['첫째', '둘째'], deal: { phrases: ['데일리핏 앱'], banned: ['무조건', '100%'] }, before: undefined });
  expect(captionInput(project, null, '앞 글')).toMatchObject({ deal: null, before: '앞 글' });
});

test('빈 캡션은 받지 않는다', () => {
  expect(parseCaption({ caption: ' 좋아요 ' })).toBe('좋아요');
  expect([parseCaption({ caption: '' }), parseCaption(null)]).toEqual([null, null]);
});

test('답장이 빠진 댓글은 이유를 적고, 스팸의 답장은 버린다', () => {
  const [a, b, c] = MESSAGES;
  const made = parseReplies([a, b, c], {
    replies: [{ id: a.id, kind: '칭찬', reply: '고마워요' }, { id: b.id, kind: '스팸', reply: '눌러 볼게요' }, null],
  });
  expect(made).toEqual({
    [a.id]: { kind: '칭찬', reply: '고마워요', note: '' },
    [b.id]: { kind: '스팸', reply: '', note: '답장을 쓰지 못했어요.' },
    [c.id]: { kind: '질문', reply: '', note: '답장을 쓰지 못했어요.' },
  });
  expect(parseReplies([a], {})).toBeNull();
});

test('댓글마다 어느 릴스에 언제 썼는지 함께 보낸다', () => {
  const now = Date.now();
  const [one] = repliesInput([{ ...MESSAGES[0], at: now - 3 * 24 * 60 * 60 * 1000, reel: '니트 릴스' }], [], ['니트 릴스'], now).comments;
  expect(one).toEqual({ id: 'q1', name: 'hye_ootd', text: '니트 사이즈가 어떻게 돼요?', reel: '니트 릴스', when: '3일 전' });
  // 서버는 64KB까지 받는다
  const long = Array.from({ length: 50 }, (_, i) => ({ ...MESSAGES[0], id: `${i}`, text: '가'.repeat(2200) }));
  expect(Buffer.byteLength(JSON.stringify(repliesInput(long, [], Array(30).fill('"가나다라마바사아자차카타파하…" 릴스'))))).toBeLessThan(56 * 1024);
});
