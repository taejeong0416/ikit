import { addExampleReels, isExampleReel } from '../exampleReels';

const mockFiles = new Map<string, string>();
const mockSaved: { id: string; dealId: string | null }[] = [];

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(dir: string, name = '') {
      this.uri = `${dir}/${name}`;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    create() {
      mockFiles.set(this.uri, '');
    }
    write(text: string) {
      mockFiles.set(this.uri, text);
    }
    textSync() {
      return mockFiles.get(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    async copy() {}
  }
  return { Paths: { document: 'doc', cache: 'cache' }, File };
});
jest.mock('expo-asset', () => {
  const asset = { localUri: 'file', async downloadAsync() { return asset; } };
  return { Asset: { fromModule: () => asset } };
});
jest.mock('../../editor/importMedia', () => ({
  importMedia: async (_id: string, assets: unknown[]) => assets.map((_, i) => ({ id: `m${i}`, kind: 'photo', file: `${i}.jpg`, durationMs: 3000, width: 540, height: 960 })),
}));
jest.mock('../../editor/store', () => ({
  deleteReel: jest.fn(),
  saveReel: (project: { id: string; dealId: string | null }) => mockSaved.push(project),
}));

test('협찬이 없는 예시 릴스만 예시로 알아본다', async () => {
  expect(isExampleReel('r1')).toBe(false);
  expect(await addExampleReels([])).toBe(true);
  const [tint, dailyfit] = mockSaved;
  expect([tint.dealId, dailyfit.dealId]).toEqual([null, 'dailyfit']);
  expect([tint.id, dailyfit.id, 'r1'].map(isExampleReel)).toEqual([true, false, false]);
  expect(await addExampleReels([])).toBe(false);
});
