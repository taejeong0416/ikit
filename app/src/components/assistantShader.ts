// 비서 그림의 크기와, 뛰거나 기울일 때 잘리지 않게 그림 둘레에 두는 여백(그림의 픽셀)
export const PICTURE = { width: 536, height: 456 } as const;
export const PAD = { x: 60, top: 110, bottom: 20 } as const;
export const STAGE = { width: PICTURE.width + PAD.x * 2, height: PICTURE.height + PAD.top + PAD.bottom } as const;

// 그림을 둥근 몸처럼 휘게 그린다. lids는 감은 눈을 가져오는 그림이다
export const SKSL = `
uniform shader face;
uniform shader lids;
uniform float y;
uniform float s;
uniform float lean;
uniform float yaw;
uniform float nod;
uniform float eye;

const float2 base = float2(247, 408);
const float2 mid = float2(240, 236);
const float2 rad = float2(184, 184);

float near(float2 p, float cx) {
  return 1 - smoothstep(0.8, 1.0, length((p - float2(cx, 195)) / float2(41, 50)));
}

half4 main(float2 at) {
  float2 spot = at - float2(${PAD.x}, ${PAD.top});
  float2 p = spot;
  p.y += y;
  p -= base;
  p /= float2(1 - s * 0.8, 1 + s);
  float a = lean * (0.35 + 0.9 * clamp(-p.y / 360, 0.0, 1.2));
  p = float2x2(cos(a), -sin(a), sin(a), cos(a)) * p + base;
  float2 q = (p - mid) / rad;
  p -= float2(yaw, nod) * max(0.0, 1 - dot(q, q)) * 110;
  float shut = max(near(p, 198.5), near(p, 298.5)) * (1 - smoothstep(0.3, 0.6, eye));
  half4 body = mix(face.eval(p), lids.eval(p), half(shut));

  // 바닥 그림자
  float low = 1 - y / 110;
  float far = length((spot - float2(247, 414)) / float2(150 * (0.7 + 0.3 * low), 13));
  float dark = 0.28 * low * max(0.0, 1 - far);
  half4 shadow = half4(half3(0.157, 0.063, 0.314), 1) * half(dark);
  return body + shadow * (1 - body.a);
}`;
