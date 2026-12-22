import { canRemake, refOf, chooseTopic, editScript, opening, respond, SAY, withRo, type Reply, type Subject } from '../dialogs';
import { POSTS } from '../example';
import { totalSeconds } from '../shoot';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const plan: Subject = { kind: 'plan' };

test('이어서 할 말로 내놓은 버튼과 주제에는 모두 답이 있다', () => {
  const subjects: Subject[] = [plan, { kind: 'free' }, { kind: 'deal', id: 'greenday' }, { kind: 'deal', id: 'monoroom' }];
  for (const subject of subjects) {
    const seen = new Set<string>();
    const visit = (reply: Reply) => {
      for (const said of [...reply.next, ...(reply.topics ?? []).map(({ title }) => chooseTopic(title))]) {
        if (seen.has(said)) continue;
        seen.add(said);
        const answer = respond(subject, said, reply.script ?? null);
        expect([said, answer?.say]).toEqual([said, expect.any(String)]);
        visit(answer!);
      }
    };
    visit(opening(subject));
    expect(seen.size).toBeGreaterThan(2);
  }
});

test('준비하지 않은 말에는 답이 없다', () => {
  expect(respond(plan, '안녕', null)).toBeNull();
  expect(respond(plan, SAY.shorter, null)).toBeNull();
});

test('대본을 줄이고 말투를 바꾼다', () => {
  const script = respond(plan, '3분 데일리 메이크업으로 할래', null)!.script!;
  expect(totalSeconds(script.scenes)).toBe(18);
  expect(totalSeconds(respond(plan, SAY.shorter, script)!.script!.scenes)).toBe(14);
  const casual = respond(plan, SAY.tone, script)!.script!;
  expect(respond(plan, SAY.tone, casual)!.script).toEqual(script);
});

test('고친 대본은 줄마다 장면이 된다', () => {
  const script = respond(plan, '3분 데일리 메이크업으로 할래', null)!.script!;
  const edited = editScript(script, `새 첫 줄\n\n${script.scenes[1].line}\n셋\n넷\n다섯`);
  expect(edited.scenes.map(({ line }) => line)).toEqual(['새 첫 줄', script.scenes[1].line, '셋', '넷', '다섯']);
  expect(edited.scenes[0].title).toBe('완성된 얼굴');
});

test('받침에 맞는 조사를 붙인다', () => {
  expect(['오믈렛', '비교', '연필'].map(withRo)).toEqual(['오믈렛으로', '비교로', '연필로']);
});

test('첫 3초에 많이 넘긴 릴스는 첫 장면을 바꾼 대본이 바로 나온다', () => {
  for (const { id, name } of POSTS) {
    const subject = { kind: 'plan', reelId: id } as const;
    expect(refOf(subject)?.title).toBe(name);
    expect(opening(subject).script !== undefined).toBe(canRemake(id));
  }
});
