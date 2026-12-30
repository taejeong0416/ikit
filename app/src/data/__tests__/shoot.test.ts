import { createProject, type Media } from '../../editor/project';
import type { ReelSummary } from '../../editor/store';
import { newDeal, toDeal } from '../deals';
import { addMedia, createShoot, dropMedia, orderReels, parseShoot } from '../shoot';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const media = (id: string): Media => ({ id, kind: 'video', file: `${id}.mp4`, duration: 3, thumbs: [], thumbEvery: 1 });
const scene = (title: string) => ({ title, seconds: 3, guide: '', line: '' });
const shoot = createShoot('r', '오믈렛', [scene('가'), scene('나'), scene('다')], 5);

test('영상은 대본의 장면 수와 상관없이 넣은 순서로 모이고 하나씩 뺄 수 있다', () => {
  const full = addMedia(addMedia(shoot, [media('a'), media('b')]), [media('c'), media('d')]);
  expect(full.media.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd']);
  expect(dropMedia(full, 'b').media.map(({ id }) => id)).toEqual(['a', 'c', 'd']);
});

test('협찬 대본으로 찍으면 협찬을 적어 두고, 적지 않던 때의 것도 읽는다', () => {
  const tied = createShoot('r', '오믈렛', [scene('가')], 5, 'd1');
  expect(parseShoot(JSON.stringify(tied))!.dealId).toBe('d1');
  // 편집을 시작해 릴스가 되어도 남는다
  expect(createProject(tied.id, [media('a')], toDeal(newDeal('d1'))).dealId).toBe('d1');
  const { dealId, ...before } = shoot;
  expect(parseShoot(JSON.stringify(before))).toEqual({ ...before, dealId: null });
});

test('저장한 것을 다시 읽고, 읽을 수 없으면 null이다', () => {
  const put = addMedia(shoot, [media('a')]);
  expect(parseShoot(JSON.stringify(put))).toEqual(put);
  for (const text of ['', '{}', 'null', '{"id":"r","scenes":[]}']) expect(parseShoot(text)).toBeNull();
});

test('마감이 가까운 릴스가 앞에 오고 나머지는 순서를 지킨다', () => {
  const reel = (id: string, dealId: string | null) => ({ id, dealId }) as ReelSummary;
  const reels = [reel('1', null), reel('2', 'late'), reel('3', null), reel('4', 'soon')];
  const days: Record<string, number> = { soon: 1, late: 3 };
  expect(orderReels(reels, (id) => (id ? days[id] : undefined)).map(({ id }) => id)).toEqual(['4', '2', '1', '3']);
});
