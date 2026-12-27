import { dragHeight, folds, mostHeight, windowHeight } from '../chatWindow';

describe('채팅 창의 높이', () => {
  const most = mostHeight(732, null);

  test('대화가 짧으면 기본 높이이고, 길어지면 정해진 데까지만 커진다', () => {
    expect(windowHeight(180, null, most)).toBe(247);
    expect(windowHeight(280, null, most)).toBe(280);
    expect(windowHeight(900, null, most)).toBe(300);
  });

  test('끌어서 맞춘 높이는 대화가 길어져도 그대로다', () => {
    expect(windowHeight(900, 210, most)).toBe(210);
    expect(windowHeight(180, 400, most)).toBe(400);
  });

  test('가장 크게 끌어도 영상이 남는다', () => {
    expect(dragHeight(247, -600, most)).toBe(most);
    expect(732 - 60 - most).toBeGreaterThanOrEqual(220);
  });

  test('낮은 화면에서도 기본 높이는 지킨다', () => {
    expect(mostHeight(540, null)).toBe(247);
  });

  test('키보드가 열리면 영상이 남는 만큼으로 줄어든다', () => {
    const typing = mostHeight(756, 300);
    expect(windowHeight(900, 400, typing)).toBe(typing);
    expect(756 - 300 - 60 - typing).toBeGreaterThanOrEqual(130);
  });

  test('낮은 화면에서 키보드가 열리면 제목 줄과 입력 줄만 남기고, 눌러도 접히지 않는다', () => {
    const typing = mostHeight(568, 268);
    expect(typing).toBe(132);
    expect(folds(windowHeight(180, null, typing), typing)).toBe(false);
  });

  test('끝까지 내려서 놓을 때만 접는다', () => {
    expect(folds(dragHeight(247, 200, most), most)).toBe(true);
    expect(folds(190, most)).toBe(false);
    expect(folds(247, most)).toBe(false);
  });
});
