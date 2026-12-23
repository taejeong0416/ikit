import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

let still = false;
const listeners = new Set<() => void>();
const change = (next: boolean) => {
  still = next;
  listeners.forEach((listener) => listener());
};
AccessibilityInfo.isReduceMotionEnabled().then(change, () => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', change);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// 애니메이션 줄이기. 앱을 켜 둔 채 설정을 바꿔도 따라간다
export const isStill = () => still;
export const useStill = () => useSyncExternalStore(subscribe, isStill);

export function useAwake() {
  const [awake, setAwake] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAwake(state !== 'background'));
    return () => subscription.remove();
  }, []);
  return awake;
}
