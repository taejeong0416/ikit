import { eraseAll, eraseModel, sizeText, usedBytes } from '../storage';

const mockDisk = new Map<string, number>();

jest.mock('expo-file-system', () => {
  class Entry {
    name: string;
    constructor(_dir: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockDisk.has(this.name);
    }
    get size() {
      return mockDisk.get(this.name);
    }
    delete() {
      mockDisk.delete(this.name);
    }
  }
  return { Paths: { document: 'doc' }, File: Entry, Directory: Entry };
});

const SAVED = ['reels', 'models', 'deals.json', 'plans.json', 'plans-next.json', 'memory.json', 'example.txt', 'example-made.txt'];

beforeEach(() => {
  mockDisk.clear();
  for (const name of [...SAVED, '다른 라이브러리의 파일']) mockDisk.set(name, 5e6);
});

test('모두 지우면 앱이 저장한 것만 없어진다', () => {
  eraseAll();
  expect([...mockDisk.keys()]).toEqual(['다른 라이브러리의 파일']);
  expect(usedBytes()).toEqual({ works: 0, model: 0 });
});

test('자막 모델만 지우면 릴스는 남는다', () => {
  eraseModel();
  expect(usedBytes()).toEqual({ works: 5e6, model: 0 });
});

test('크기를 읽기 쉽게 적는다', () => {
  expect([0, 3000, 264_464_607, 1.26e9].map(sizeText)).toEqual(['0MB', '1MB', '264MB', '1.3GB']);
});
