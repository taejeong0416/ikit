import { createKeeper } from '../keeper';

test('저장하지 못하면 한 번만 알리고, 자리가 나면 마지막 것을 다시 저장한다', () => {
  const keeper = createKeeper();
  const saved: string[] = [];
  let full = true;
  const save = (text: string) => () => {
    if (full) throw new Error('ENOSPC');
    saved.push(text);
  };
  const onFail = jest.fn();
  expect(keeper.keep('r1', save('처음'), onFail)).toBe(false);
  expect(keeper.keep('r1', save('마지막'), onFail)).toBe(false);
  expect(onFail).toHaveBeenCalledTimes(1);
  expect([keeper.retry(), keeper.hasUnsaved()]).toEqual([false, true]);
  full = false;
  expect([keeper.retry(), keeper.hasUnsaved(), saved]).toEqual([true, false, ['마지막']]);
  // 밀린 것이 없으면 다시 저장했다고 하지 않는다
  expect(keeper.retry()).toBe(false);
});

test('다음 저장이 되거나 지운 릴스면 다시 저장하지 않는다', () => {
  const keeper = createKeeper();
  const fail = () => {
    throw new Error('ENOSPC');
  };
  keeper.keep('r1', fail, () => {});
  keeper.keep('r2', fail, () => {});
  expect(keeper.keep('r1', () => {}, () => {})).toBe(true);
  keeper.drop('r2');
  expect(keeper.hasUnsaved()).toBe(false);
});
