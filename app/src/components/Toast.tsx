import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { colors, fonts, fontSize, radius, size, space } from '../theme';

const SHOW_MS = 2500;
const ACTION_MS = 6000;

type Action = { label: string; onPress: () => void };
type Show = (message: string, action?: Action) => void;

const ToastContext = createContext<Show>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; action?: Action } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<Show>((message, action) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, action });
    timer.current = setTimeout(() => setToast(null), action ? ACTION_MS : SHOW_MS);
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
      {toast && (
        <View style={styles.toast} pointerEvents={toast.action ? 'auto' : 'none'} accessibilityLiveRegion="polite">
          <Text style={styles.text}>{toast.message}</Text>
          {toast.action && (
            <Pressable
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
              hitSlop={space.md}
              onPress={() => {
                setToast(null);
                toast.action?.onPress();
              }}
              accessibilityRole="button"
            >
              <Text style={styles.text}>{toast.action.label}</Text>
              <ChevronRight size={18} color={colors.bg} />
            </Pressable>
          )}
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
    bottom: size.tabBar + size.cta + 2 * space.page,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.text,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.sm },
  pressed: { opacity: 0.6 },
  text: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
});
