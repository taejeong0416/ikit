import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';

import { connectionOf, sourceOf, trimComments, trimReels, type Got, type Kept, type Measured, type Part, type Parts, type Reel, type Source, type State } from './channel';
import type { Metrics } from './insights';
import { isDay2 } from './instagram';

const FILE_NAME = 'channel.json';
const NEXT_NAME = 'channel-next.json';
const channelFile = (name: string) => new File(Paths.document, name);
// 저장하는 모양을 바꾸면 올린다. 다른 판의 자료는 읽지 않고 새로 받는다
const VERSION = 1;
const PARTS: Part[] = ['profile', 'posts', 'insights', 'comments', 'online'];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const IS: Record<Part, (data: unknown) => boolean> = {
  profile: isObject,
  posts: Array.isArray,
  insights: isObject,
  comments: Array.isArray,
  online: (data) => data === null || Array.isArray(data),
};

export function parseKept(text: string, id: string): Kept {
  try {
    const saved = JSON.parse(text) as { version?: number; id?: string; parts?: Record<string, unknown> } | null;
    if (saved?.version !== VERSION || saved.id !== id || !isObject(saved.parts)) return {};
    const { parts } = saved;
    return Object.fromEntries(
      PARTS.flatMap((part) => {
        const one = parts[part];
        return isObject(one) && typeof one.at === 'number' && IS[part](one.data) ? [[part, { data: one.data, at: one.at }]] : [];
      }),
    );
  } catch {
    return {};
  }
}

function loadKept(id: string): Kept {
  const file = [FILE_NAME, NEXT_NAME].map(channelFile).find((one) => one.exists);
  return file ? parseKept(file.textSync(), id) : {};
}

function saveKept(id: string, parts: Kept) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = channelFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify({ version: VERSION, id, parts }));
  const current = channelFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

const known = (metrics: Metrics | undefined) => Object.fromEntries(Object.entries(metrics ?? {}).filter(([, value]) => value !== undefined));

// 올린 지 이틀째에 받은 숫자는 이틀째 숫자로도 남긴다. 이번에 답이 없는 릴스는 앞에서 받은 숫자를 그대로 둔다
export function mergeInsights(reels: Reel[], before: Record<string, Measured>, got: Record<string, Measured>, now: number) {
  return Object.fromEntries(
    reels.flatMap(({ id, at }) => {
      const [old, fresh] = [before[id], got[id]];
      if (!fresh) return old ? [[id, old]] : [];
      const day2 = { ...(isDay2(at, now) ? known(fresh.total) : {}), ...known(old?.day2), ...known(fresh.day2) };
      return [[id, { total: fresh.total, day2: Object.keys(day2).length > 0 ? day2 : undefined }]];
    }),
  );
}

const TIMEOUT_MS = 30000;

// 자료마다 받은 것과 실패한 이유를 따로 들고 있는다. 화면이 없어도 돌아간다
export function createStore(source: Source) {
  const kept = source.kept ?? (source.keeps ? loadKept(source.id) : {});
  let state = Object.fromEntries(
    PARTS.map((part) => [part, { data: kept[part]?.data ?? null, at: kept[part]?.at ?? null, loading: false, failed: null }]),
  ) as State;
  const listeners = new Set<() => void>();
  let running: Promise<void> | null = null;
  let tried = 0;
  let stopped = false;

  const set = (change: Partial<State>) => {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener());
  };

  const save = () => {
    const parts = Object.fromEntries(PARTS.flatMap((part) => (state[part].at === null ? [] : [[part, { data: state[part].data, at: state[part].at }]])));
    try {
      saveKept(source.id, parts);
    } catch (error) {
      console.warn('받은 자료를 저장하지 못했다', error);
    }
  };

  const run = async () => {
    // 30초가 지난 뒤에 온 답은 버린다
    let open = true;
    const isLive = () => open && !stopped;
    tried = Date.now();
    set(Object.fromEntries(PARTS.map((part) => [part, { ...state[part], loading: true }])));

    const ask = async <P extends Part>(part: P, get: () => Promise<Got<Parts[P]>>, tidy: (data: Parts[P]) => Parts[P] = (data) => data) => {
      const settle = (got: Got<Parts[P]>) => {
        if (!isLive()) return;
        const next = 'failed' in got ? { ...state[part], loading: false, failed: got.failed } : { data: tidy(got.data), at: Date.now(), loading: false, failed: null };
        set({ [part]: next } as Partial<State>);
      };
      try {
        settle(await get());
      } catch {
        settle({ failed: 'unknown' });
      }
    };

    const me = ask('profile', source.profile);
    const online = ask('online', source.online);
    const posts = ask('posts', source.posts, trimReels);
    // 숫자와 댓글은 릴스를 알아야 받는다. 릴스를 새로 받지 못하면 받아 둔 릴스로 부탁한다
    const insights = posts.then(() =>
      ask(
        'insights',
        async () => (state.posts.data ? source.insights(state.posts.data) : { failed: state.posts.failed ?? 'unknown' }),
        (got) => mergeInsights(state.posts.data ?? [], state.insights.data ?? {}, got, Date.now()),
      ),
    );
    const comments = Promise.all([me, posts]).then(() =>
      ask(
        'comments',
        async () => {
          const { posts: reels, profile } = state;
          if (!reels.data) return { failed: reels.failed ?? 'unknown' };
          // 내 이름을 모르면 내가 쓴 댓글을 뺄 수 없다
          return profile.data ? source.comments(reels.data, profile.data) : { failed: profile.failed ?? 'unknown' };
        },
        (got) => trimComments(got, Date.now()),
      ),
    );

    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<void>((done) => (timer = setTimeout(done, TIMEOUT_MS)));
    await Promise.race([Promise.all([me, online, insights, comments]), late]);
    clearTimeout(timer);
    open = false;
    running = null;
    if (stopped) return;
    const slow = PARTS.filter((part) => state[part].loading);
    if (slow.length > 0) set(Object.fromEntries(slow.map((part) => [part, { ...state[part], loading: false, failed: 'unknown' }])));
    if (source.keeps) save();
  };

  return {
    get: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    // 받는 중이면 그것을 함께 기다린다
    refresh: () => (running ??= run()),
    // 마지막으로 받아 본 때
    tried: () => tried,
    // 모두 지운 뒤에 늦게 온 답이 다시 저장되지 않게 한다
    stop: () => {
      stopped = true;
    },
  };
}

const HOUR_MS = 60 * 60 * 1000;
// 앱으로 돌아왔을 때 이만큼 지났으면 새로 받는다
const AGAIN_MS = 10 * 60 * 1000;
const noSubscribe = () => () => {};
const noState = () => null;

export function useChannel(example: boolean) {
  const { source, store } = useMemo(() => {
    const source = sourceOf(example);
    return { source, store: source && createStore(source) };
  }, [example]);
  const state = useSyncExternalStore<State | null>(store?.subscribe ?? noSubscribe, store?.get ?? noState);
  const [pulled, setPulled] = useState(false);

  useEffect(() => {
    if (!store) return;
    store.refresh();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && Date.now() - store.tried() > AGAIN_MS) store.refresh();
    });
    return () => {
      subscription.remove();
      store.stop();
    };
  }, [store]);

  // 며칠 지났는지는 시간이 가면 달라진다
  const hour = Math.floor(Date.now() / HOUR_MS);
  const connection = useMemo(() => connectionOf(state, source?.about), [state, hour]);
  const refresh = () => store?.refresh();
  return {
    connection,
    refresh,
    pull: {
      refreshing: pulled,
      onRefresh: async () => {
        setPulled(true);
        await refresh();
        setPulled(false);
      },
    },
  };
}
