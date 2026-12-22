import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, type View } from 'react-native';

// 키보드가 이 화면의 아래를 가리는 높이. 닫혀 있으면 null이고, 창이 줄어드는 기기에서는 0이다
export function useKeyboardInset() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const top = useRef<number | null>(null);
  const [inset, setInset] = useState<number | null>(null);
  const place = useCallback(() => {
    ref.current?.measureInWindow((_x, y, _w, height) => {
      setInset(top.current === null ? null : Math.max(0, Math.round(y + height - top.current)));
    });
  }, []);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      top.current = e.endCoordinates.screenY;
      place();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      top.current = null;
      setInset(null);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [place]);
  return { ref, inset, onLayout: place };
}
