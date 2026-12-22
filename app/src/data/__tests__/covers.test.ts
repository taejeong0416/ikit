import { COVERS, TOPIC_COVERS } from '../covers';
import { opening, respond, SAY, type Subject } from '../dialogs';
import { POSTS } from '../example';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

test('올린 릴스마다 사진이 있다', () => {
  expect(POSTS.filter(({ id }) => COVERS[id] === undefined)).toEqual([]);
});

test('비서가 권하는 주제마다 사진이 있다', () => {
  const plan: Subject = { kind: 'plan' };
  const topics = [opening(plan), ...[SAY.others, SAY.short].map((said) => respond(plan, said, null)!)].flatMap((reply) => reply.topics!);
  expect(topics.filter(({ title }) => TOPIC_COVERS[title] === undefined)).toEqual([]);
});
