import { loadMemory, MEMORY_CHARS, memoryInput, parseMemory, saveMemory } from '../memory';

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

const NOTHING = { tone: null, facts: null };

beforeEach(() => mockDisk.clear());

test('적은 기억을 다시 읽고, 적지 않았으면 비어 있다', () => {
  expect(loadMemory()).toEqual(NOTHING);
  saveMemory({ tone: ' 짧게 ', facts: null });
  expect(loadMemory()).toEqual({ tone: '짧게', facts: null });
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
  saveMemory({ tone: null, facts: '가'.repeat(MEMORY_CHARS + 10) });
  expect(loadMemory().facts).toHaveLength(MEMORY_CHARS);
  expect(memoryInput(NOTHING)).toBeUndefined();
  expect(memoryInput({ tone: '짧게', facts: null })).toEqual({ tone: '짧게', facts: undefined });
});
