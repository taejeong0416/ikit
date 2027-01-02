import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { colors, fonts, fontSize, radius, size, space } from '../theme';
import Press from './Press';

const SHOW_MS = 2500;
const ACTION_MS = 6000;

type Action = { label: string; onPress: () => void };
type Show = (message: string, ...actions: Action[]) => void;

const ToastContext = createContext<Show>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; actions: Action[] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<Show>((message, ...actions) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, actions });
    timer.current = setTimeout(() => setToast(null), actions.length > 0 ? ACTION_MS : SHOW_MS);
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
        <View style={styles.toast} pointerEvents={toast.actions.length > 0 ? 'auto' : 'none'} accessibilityLiveRegion="polite">
          <Text style={styles.text}>{toast.message}</Text>
          {toast.actions.length > 0 && (
            <View style={styles.actions}>
              {toast.actions.map(({ label, onPress }) => (
                <Press
                  key={label}
                  style={styles.action}
                  hitSlop={space.md}
                  onPress={() => {
                    setToast(null);
                    onPress();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.text}>{label}</Text>
                  <ChevronRight size={18} color={colors.bg} />
                </Press>
              ))}
            </View>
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
  actions: { flexDirection: 'row', gap: space.xl, marginTop: space.sm },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  text: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
});
