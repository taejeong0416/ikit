import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, radius, size, space } from '../theme';

const SHOW_MS = 2500;
const NOT_READY = '아직 준비 중인 기능이에요. 지금은 릴스 편집을 쓸 수 있어요.';

const ToastContext = createContext<(message: string) => void>(() => {});

// 만들지 않은 기능의 버튼이 부른다
export function useNotReady() {
  const show = useContext(ToastContext);
  return useCallback(() => show(NOT_READY), [show]);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((next: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(next);
    timer.current = setTimeout(() => setMessage(null), SHOW_MS);
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== null && (
        <View style={styles.toast} pointerEvents="none" accessibilityLiveRegion="polite">
          <Text style={styles.text}>{message}</Text>
        </View>
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    bottom: size.tabBar + size.cta + space.xl,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.text,
  },
  text: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
});
