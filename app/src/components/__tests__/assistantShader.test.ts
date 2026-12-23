import CanvasKitInit from 'canvaskit-wasm/full';

import { REST } from '../assistantMotion';
import { SKSL } from '../assistantShader';

test('비서 shader가 컴파일되고 uniform이 자세의 값과 짝이 맞는다', async () => {
  const kit = await CanvasKitInit();
  const errors: string[] = [];
  const effect = kit.RuntimeEffect.Make(SKSL, (message) => errors.push(message));
  expect(errors).toEqual([]);
  const names = Array.from({ length: effect!.getUniformCount() }, (_, i) => effect!.getUniformName(i));
  expect(names.sort()).toEqual(Object.keys(REST).sort());
});
