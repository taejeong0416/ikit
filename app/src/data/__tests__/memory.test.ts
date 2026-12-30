import {
  addRef,
  keepIn,
  linesOf,
  loadMemory,
  MAX_REFS,
  MEMORY_CHARS,
  memoryInput,
  parseMemory,
  putLine,
  readRef,
  refText,
  saveMemory,
  type Memory,
} from '../memory';
import type { Writing } from '../writings';

const mockDisk = new Map<string, string>();

jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: class {
    name: string;
    constructor(_dir: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockDisk.has(this.name);
    }
    create() {
      mockDisk.set(this.name, '');
    }
    writeSync(text: string) {
      mockDisk.set(this.name, text);
    }
    textSync() {
      return mockDisk.get(this.name);
    }
    delete() {
      mockDisk.delete(this.name);
    }
    moveSync(to: { name: string }) {
      mockDisk.set(to.name, mockDisk.get(this.name)!);
      mockDisk.delete(this.name);
    }
  },
}));

const NOTHING: Memory = { tone: null, facts: null, rules: null, refs: [], pay: null };
const wrote = (n: number, kind: Writing['kind'] = 'reply'): Writing => ({ kind, of: `${n}`, to: '브랜드', ai: `초안 ${n}`, mine: `고친 글 ${n}`, at: n });

beforeEach(() => mockDisk.clear());

test('적은 기억을 다시 읽고, 적지 않았으면 비어 있다', () => {
  expect(loadMemory()).toEqual(NOTHING);
  saveMemory({ ...NOTHING, tone: ' 짧게 ' });
  expect(loadMemory()).toEqual({ ...NOTHING, tone: '짧게' });
  saveMemory(NOTHING);
  expect(loadMemory()).toEqual(NOTHING);
  expect([...mockDisk.keys()]).toEqual(['memory.json']);
});

test('쓰다가 꺼졌으면 새 파일을 읽고, 읽을 수 없으면 비운다', () => {
  mockDisk.set('memory-next.json', '{"tone":"짧게"}');
  expect(loadMemory().tone).toBe('짧게');
  expect([parseMemory('{"tone'), parseMemory('null')]).toEqual([NOTHING, NOTHING]);
});

test('긴 글은 자르고, 비어 있으면 AI에 보내지 않는다', () => {
  saveMemory({ ...NOTHING, facts: '가'.repeat(MEMORY_CHARS + 10) });
  expect(loadMemory().facts).toHaveLength(MEMORY_CHARS);
  expect(memoryInput(NOTHING, 'assistant', [])).toBeUndefined();
  expect(memoryInput({ ...NOTHING, tone: '짧게' }, 'assistant', [])).toEqual({ tone: '짧게', facts: undefined });
});

test('사실을 하나씩 더하고 고치고 지운다', () => {
  const one = putLine(NOTHING, 'facts', 0, ' 키는\n162cm ')!;
  const two = putLine(one, 'facts', 1, '상의는 55')!;
  expect(linesOf(two, 'facts')).toEqual(['키는 162cm', '상의는 55']);
  expect(linesOf(putLine(two, 'facts', 0, '키는 163cm')!, 'facts')).toEqual(['키는 163cm', '상의는 55']);
  expect(putLine(one, 'facts', 0, null)).toEqual(NOTHING);
  expect(putLine(two, 'facts', 2, '가'.repeat(MEMORY_CHARS))).toBeNull();
});

test('받는 방식을 저장하고, 모르는 값은 고르지 않은 것으로 읽는다', () => {
  saveMemory({ ...NOTHING, pay: 'withheld' });
  expect(loadMemory().pay).toBe('withheld');
  expect(parseMemory('{"pay":"현금"}').pay).toBeNull();
  expect(memoryInput(loadMemory(), 'assistant', [])).toBeUndefined();
});

test('기준과 레퍼런스가 없던 때에 저장한 기억을 그대로 읽는다', () => {
  expect(parseMemory('{"tone":"짧게","facts":"키는 162cm","pay":"invoice"}')).toEqual({ ...NOTHING, tone: '짧게', facts: '키는 162cm', pay: 'invoice' });
  expect(parseMemory('{"refs":[{"link":"https://a.b"},null,{"note":" 첫 장면 "}]}').refs).toEqual([{ note: '첫 장면', link: null }]);
});

test('레퍼런스는 메모가 있어야 하고 링크는 없어도 된다', () => {
  expect(readRef('https://www.instagram.com/reel/abc/?igsh=1')).toBeNull();
  const ref = readRef('첫 장면이 좋아요\nhttps://www.instagram.com/reel/abc/')!;
  expect(ref).toEqual({ note: '첫 장면이 좋아요', link: 'https://www.instagram.com/reel/abc/' });
  expect(readRef(refText(ref))).toEqual(ref);
  expect(readRef('자막이 커서 좋아요')).toEqual({ note: '자막이 커서 좋아요', link: null });
  const full = { ...NOTHING, refs: Array(MAX_REFS).fill(ref) };
  expect(addRef(full, ref)).toBeNull();
});

test('비서의 카드에서 고른 것을 맞는 칸에 넣고, 같은 것은 다시 넣지 않는다', () => {
  const rule = keepIn(NOTHING, { kind: 'rule', text: '식품은 안 받아요' })!;
  expect(linesOf(rule, 'rules')).toEqual(['식품은 안 받아요']);
  expect(keepIn(rule, { kind: 'rule', text: '식품은 안 받아요' })).toBe(rule);
  expect(linesOf(keepIn(rule, { kind: 'fact', text: '원룸에서 찍어요' })!, 'facts')).toEqual(['원룸에서 찍어요']);
  expect(keepIn(NOTHING, { kind: 'ref', text: '첫 장면' })!.refs).toEqual([{ note: '첫 장면', link: null }]);
});

test('부탁한 일에 쓰는 기억만 보내고 레퍼런스의 링크는 보내지 않는다', () => {
  const memory = { ...NOTHING, tone: '짧게', rules: '식품은 안 받아요', refs: [{ note: '첫 장면', link: 'https://a.b' }] };
  const list = [wrote(5), wrote(4), wrote(3), wrote(2), wrote(1, 'caption')];
  const assistant = memoryInput(memory, 'assistant', list)!;
  expect(assistant).toMatchObject({ tone: '짧게', rules: '식품은 안 받아요', refs: ['첫 장면'] });
  expect(assistant.edited).toEqual([5, 4, 3].map((n) => ({ ai: `초안 ${n}`, mine: `고친 글 ${n}` })));
  expect(memoryInput(memory, 'caption', list)).toEqual({ tone: '짧게', edited: [{ ai: '초안 1', mine: '고친 글 1' }] });
  expect(memoryInput(memory, 'replies', list)).toEqual({ tone: '짧게' });
});
