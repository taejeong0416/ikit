import { factsOf, loadMemory, MEMORY_CHARS, memoryInput, parseMemory, putFact, saveMemory } from '../memory';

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

const NOTHING = { tone: null, facts: null, pay: null };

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
  expect(memoryInput(NOTHING)).toBeUndefined();
  expect(memoryInput({ tone: '짧게', facts: null })).toEqual({ tone: '짧게', facts: undefined });
});

test('사실을 하나씩 더하고 고치고 지운다', () => {
  const one = putFact(NOTHING, 0, ' 키는\n162cm ')!;
  const two = putFact(one, 1, '상의는 55')!;
  expect(factsOf(two)).toEqual(['키는 162cm', '상의는 55']);
  expect(factsOf(putFact(two, 0, '키는 163cm')!)).toEqual(['키는 163cm', '상의는 55']);
  expect(putFact(one, 0, null)).toEqual(NOTHING);
  expect(putFact(two, 2, '가'.repeat(MEMORY_CHARS))).toBeNull();
});

test('받는 방식을 저장하고, 모르는 값은 고르지 않은 것으로 읽는다', () => {
  saveMemory({ ...NOTHING, pay: 'withheld' });
  expect(loadMemory().pay).toBe('withheld');
  expect(parseMemory('{"pay":"현금"}').pay).toBeNull();
  expect(memoryInput(loadMemory())).toBeUndefined();
});
