import { createProject } from '../project';
import { parse, serialize } from '../store';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const project = createProject(
  'r',
  [{ id: 'a', file: 'a.mp4', duration: 3, thumbs: ['a-0.jpg'], thumbEvery: 1 }],
  '라운드랩',
);

test('저장한 릴스를 다시 읽으면 같은 내용이다', () => {
  expect(parse(serialize(project, 5))).toEqual({ version: 1, updatedAt: 5, project });
});

test.each([['{"version":1'], ['{}'], ['null'], ['{"version":2}'], ['{"version":1,"project":{"clips":[]}}']])(
  '읽을 수 없는 내용 %p는 null이다',
  (text) => {
    expect(parse(text)).toBeNull();
  },
);
