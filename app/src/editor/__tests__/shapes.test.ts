import { bubble, cutPaper, handLine, handRing, markerBand, seedOf, tape, tornPaper, type Area } from '../shapes';

const area: Area = { x: 100, y: 50, width: 400, height: 80 };
const shapes = { cutPaper, tornPaper, markerBand, handLine, handRing, tape, bubble };

test('글이 같으면 모양도 같고, 글이 다르면 모양도 다르다', () => {
  expect(cutPaper(area, seedOf('하루'))).toBe(cutPaper(area, seedOf('하루')));
  expect(cutPaper(area, seedOf('하루'))).not.toBe(cutPaper(area, seedOf('이틀')));
});

test.each(Object.entries(shapes))('%s의 경로는 주어진 자리를 크게 벗어나지 않는다', (_name, draw) => {
  const path = draw(area, seedOf('세라마이드'));
  expect(path).toMatch(/^M[-\d.]/);
  expect(path).not.toContain('NaN');
  // 말풍선의 호에는 반지름과 방향이 섞여 있어 뺀다
  const numbers = path.replace(/A[\d.]+ [\d.]+ 0 0 1/g, '').match(/-?[\d.]+/g)!.map(Number);
  expect(Math.min(...numbers)).toBeGreaterThan(area.y - 20);
  expect(Math.max(...numbers)).toBeLessThan(area.x + area.width + 40);
});

test('한 글자짜리 좁은 자리에서도 경로를 만든다', () => {
  for (const draw of Object.values(shapes)) {
    expect(draw({ x: 0, y: 0, width: 20, height: 60 }, 1)).not.toContain('NaN');
  }
});
