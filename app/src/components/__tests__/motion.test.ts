import { createElement as h, Fragment } from 'react';

import { piecesOf, riseDelay } from '../motion';

describe('riseDelay', () => {
  test('덩어리마다 45ms씩 늦고, 긴 목록의 뒤쪽은 270ms에서 멈춘다', () => {
    expect([0, 1, 6, 7, 40].map(riseDelay)).toEqual([0, 45, 270, 270, 270]);
  });
});

describe('piecesOf', () => {
  const keys = (some: boolean) =>
    piecesOf([
      h('a', { key: 'a' }),
      some && h(Fragment, { key: 'some' }, h('b'), null, h('c')),
      h('d', { key: 'd' }),
    ]).map(({ key }) => key);

  test('Fragment 안의 덩어리를 순서대로 펴고 빈 것은 뺀다', () => {
    const types = piecesOf(h(Fragment, null, h('a'), false, h(Fragment, null, h('b'), h('c')))).map(
      ({ node }) => (node as { type: string }).type,
    );
    expect(types).toEqual(['a', 'b', 'c']);
  });

  test('key가 겹치지 않고, 다른 덩어리가 생겨도 그대로다', () => {
    expect(new Set(keys(true)).size).toBe(4);
    expect(keys(true)).toEqual(expect.arrayContaining(keys(false)));
  });
});
