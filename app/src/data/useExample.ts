import { useState } from 'react';
import { File, Paths } from 'expo-file-system';

// 예시 협찬과 성과를 채워서 보는지. 앱을 다시 켜도 남는다
const flag = () => new File(Paths.document, 'example.txt');

export function useExample() {
  const [on, setOn] = useState(() => flag().exists);
  const change = (next: boolean) => {
    if (next) flag().create({ overwrite: true });
    else if (flag().exists) flag().delete();
    setOn(next);
  };
  return [on, change] as const;
}
