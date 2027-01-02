// 저장 공간이 모자라 쓰지 못한 것을 앱을 켜 둔 동안 기억했다가 다시 저장한다
export function createKeeper() {
  const unsaved = new Map<string, () => void>();
  const run = (save: () => void) => {
    try {
      save();
      return true;
    } catch {
      return false;
    }
  };
  return {
    // 저장했으면 true. 같은 것을 처음 저장하지 못했을 때만 onFail을 부른다
    keep(key: string, save: () => void, onFail: () => void) {
      if (run(save)) {
        unsaved.delete(key);
        return true;
      }
      const first = !unsaved.has(key);
      unsaved.set(key, save);
      if (first) onFail();
      return false;
    },
    // 지운 릴스처럼 더 저장하지 않을 것
    drop: (key: string) => void unsaved.delete(key),
    hasUnsaved: () => unsaved.size > 0,
    // 밀린 것을 모두 저장했으면 true
    retry() {
      if (unsaved.size === 0) return false;
      for (const [key, save] of [...unsaved]) if (run(save)) unsaved.delete(key);
      return unsaved.size === 0;
    },
  };
}
