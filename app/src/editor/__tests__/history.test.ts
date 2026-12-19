import { applyEdit, createHistory, redo, undo } from '../history';

describe('이력', () => {
  test('편집 두 번, 취소 두 번, 다시 실행 한 번이면 첫 편집 결과다', () => {
    let h = createHistory({ n: 0 });
    h = applyEdit(h, { n: 1 });
    h = applyEdit(h, { n: 2 });
    h = undo(undo(h));
    expect(h.present).toEqual({ n: 0 });
    h = redo(h);
    expect(h.present).toEqual({ n: 1 });
  });

  test('취소한 뒤 편집하면 다시 실행할 것이 없다', () => {
    let h = applyEdit(createHistory({ n: 0 }), { n: 1 });
    h = applyEdit(undo(h), { n: 5 });
    expect(h.future).toEqual([]);
    expect(redo(h)).toBe(h);
    expect(h.present).toEqual({ n: 5 });
  });

  test('내용이 같은 편집은 쌓이지 않는다', () => {
    const h = createHistory({ n: 0 });
    expect(applyEdit(h, h.present)).toBe(h);
    expect(applyEdit(h, { n: 0 })).toBe(h);
  });

  test('처음 상태에서 취소와 다시 실행은 바꾸지 않는다', () => {
    const h = createHistory({ n: 0 });
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
  });
});
