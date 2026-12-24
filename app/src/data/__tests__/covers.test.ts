import { COVERS } from '../covers';
import { POSTS } from '../example';

test('예시 릴스마다 사진이 있다', () => {
  expect(POSTS.filter(({ id }) => !COVERS[id])).toEqual([]);
});
