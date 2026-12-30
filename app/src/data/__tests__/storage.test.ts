import { eraseAll, eraseModel, sizeText, usedBytes, workBytes } from '../storage';

const mockDisk = new Map<string, number>();

jest.mock('expo-file-system', () => {
  class Entry {
    name: string;
    constructor(_dir: string, ...path: string[]) {
      this.name = path.join('/');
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

const SAVED = [
  'reels',
  'models',
  'deals.json',
  'plans.json',
  'plans-next.json',
  'sources.json',
  'wiki.json',
  'wiki-next.json',
  'channel.json',
  'channel-next.json',
  'pay.txt',
  'example.txt',
  'example-made.txt',
  'notices.txt',
];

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
  expect([0, 3000, 999_000, 264_464_607, 1.26e9].map(sizeText)).toEqual(['0MB', '3KB', '999KB', '264MB', '1.3GB']);
});

test('릴스마다 차지한 크기를 잰다', () => {
  mockDisk.set('reels/r1', 2e6);
  expect([workBytes('r1'), workBytes('없는 릴스')]).toEqual([2e6, 0]);
});
