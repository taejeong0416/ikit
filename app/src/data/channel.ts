import { COVERS, type Cover } from './covers';
import { ABOUT_ME, ME, messagesAt, ONLINE, postsAt, type Message } from './example';
import { agoText, DAY_MS, daysSince, myHourOf, type Posted } from './insights';

export type Profile = { name: string; handle: string; followers?: number; picture?: Cover };
// 릴스 하나와 그 숫자. 숫자는 따로 받는다
export type Reel = Pick<Posted, 'id' | 'name' | 'at' | 'resultFirst' | 'seconds'> & { cover?: Cover };
export type Measured = Pick<Posted, 'day2' | 'total'>;

// 따로 받고 따로 실패하는 자료
export type Parts = {
  profile: Profile;
  // 최신순
  posts: Reel[];
  // 릴스 id마다 있는 숫자
  insights: Record<string, Measured>;
  // 답하지 않은 댓글
  comments: Message[];
  // 0시부터 시간마다 접속한 팔로워. 가장 많은 시간이 100이고, 인스타그램이 주지 않으면 null이다
  online: number[] | null;
};
export type Part = keyof Parts;
// denied는 연결은 되어 있지만 그 자료를 읽는 권한이 없는 것이다
export type Failure = 'offline' | 'busy' | 'unknown' | 'disconnected' | 'denied' | 'personal';
export type Got<T> = { data: T } | { failed: Failure };
export type Kept = { [P in Part]?: { data: Parts[P]; at: number } };

// 자료를 받는 곳. 인스타그램을 연결할 때 이 모양의 함수를 만들어 sourceOf에서 돌려준다
export type Source = {
  // 계정마다 달라야 한다. 다른 계정에서 받아 둔 자료를 쓰지 않게 한다
  id: string;
  // 댓글 답장에 써도 되는 사실. 비서의 기억은 relay.ts가 따로 붙인다
  about: string[];
  // 받은 자료를 휴대폰에 두는지
  keeps: boolean;
  // 휴대폰에 둔 것 대신 먼저 보여 줄 자료
  kept?: Kept;
  profile: () => Promise<Got<Profile>>;
  posts: () => Promise<Got<Reel[]>>;
  insights: (reels: Reel[]) => Promise<Got<Record<string, Measured>>>;
  comments: (reels: Reel[], me: Profile) => Promise<Got<Message[]>>;
  online: () => Promise<Got<number[] | null>>;
};

// at은 마지막으로 받은 때다. 새로 받는 중이거나 받지 못해도 앞에서 받은 자료는 남는다
export type Status = { at: number | null; loading: boolean; failed: Failure | null };
export type State = { [P in Part]: Status & { data: Parts[P] | null } };

// 화면이 그리는 인스타그램의 자료
export type Channel = {
  // 받지 못했으면 null이다
  profile: Profile | null;
  // 최신순
  posts: Posted[];
  // 릴스 id마다 있는 표지
  covers: Record<string, Cover>;
  messages: Message[];
  about: string[];
  online: number[] | null;
  // 보통 올리는 시간. 일정하지 않으면 null이다
  myHour: number | null;
  status: Record<Part, Status>;
};

export type Connection =
  | { state: 'off' }
  | { state: 'loading' }
  // part는 받지 못한 자료다. 적지 않으면 화면을 여는 데 필요한 릴스다
  | { state: 'failed'; reason: Failure; part?: Part }
  | { state: 'on'; channel: Channel };

// 인스타그램에 연결할 수 있는지. 로그인을 만들면 켠다. 그 전에는 연결하는 버튼을 어디에도 두지 않는다
export const CAN_CONNECT: boolean = false;

const MAX_REELS = 30;
const MAX_COMMENTS = 50;
const COMMENT_DAYS = 14;

// 어디서 받든 이만큼만 쓴다
export const trimReels = (reels: Reel[]) => reels.slice(0, MAX_REELS);
export const trimComments = (comments: Message[], now: number) =>
  comments.filter(({ at }) => now - at <= COMMENT_DAYS * DAY_MS).slice(0, MAX_COMMENTS);

// 받은 자료를 지금 시각의 화면으로 바꾼다. 릴스와 숫자를 한 번은 받아 봐야 화면을 연다
export function connectionOf(state: State | null, about: string[] = [], now = Date.now()): Connection {
  if (!state) return { state: 'off' };
  const { profile, posts, insights, comments, online } = state;
  if (profile.failed === 'personal' && !posts.data) return { state: 'failed', reason: 'personal' };
  if (!posts.data) return posts.failed && !posts.loading ? { state: 'failed', reason: posts.failed } : { state: 'loading' };
  if (!insights.data && !insights.failed) return { state: 'loading' };
  const names = Object.fromEntries(posts.data.map(({ id, name }) => [id, name]));
  const channel: Channel = {
    profile: profile.data,
    posts: posts.data.map(({ cover, ...reel }) => ({ ...reel, ago: daysSince(reel.at, now), ...insights.data?.[reel.id] })),
    covers: Object.fromEntries(posts.data.flatMap(({ id, cover }) => (cover ? [[id, cover]] : []))),
    messages: (comments.data ?? []).map((one) => ({ ...one, reel: names[one.reelId] })),
    about,
    online: online.data,
    myHour: myHourOf(posts.data),
    status: state,
  };
  return { state: 'on', channel };
}

// 그 자료를 한 번도 받지 못했으면 받는 중인지 실패했는지
export function missingPart(channel: Channel, part: Part): Exclude<Connection, { state: 'on' }> | null {
  const { at, loading, failed } = channel.status[part];
  if (at !== null) return null;
  return failed && !loading ? { state: 'failed', reason: failed, part } : { state: 'loading' };
}

export type Notice = { title: string; body: string; steps: string[]; button: { label: string; action: 'connect' | 'retry' } | null };

const RETRY = { label: '다시 시도', action: 'retry' } as const;
const RECONNECT = CAN_CONNECT ? ({ label: '다시 연결하기', action: 'connect' } as const) : null;
const PART_NAMES: Record<Part, string> = { profile: '프로필을', posts: '릴스를', insights: '릴스 성과를', comments: '댓글을', online: '접속 시간을' };
const notRead = (part: Part, body: string): Notice => ({
  title: `${part === 'posts' ? '인스타그램을' : PART_NAMES[part]}\n불러오지 못했어요`,
  body,
  steps: [],
  button: RETRY,
});

// 자료를 받지 못한 이유와 다음에 할 일
export function failureNotice(reason: Failure, part: Part = 'posts'): Notice {
  if (reason === 'offline') return notRead(part, '인터넷에 연결되지 않았어요. 연결을 확인하고 다시 시도해 주세요.');
  if (reason === 'busy') return notRead(part, '짧은 시간에 여러 번 불러와서 인스타그램이 잠시 막았어요. 조금 뒤에 다시 시도해 주세요.');
  if (reason === 'unknown') return notRead(part, '인스타그램이 답하지 않았어요. 조금 뒤에 다시 시도해 주세요.');
  if (reason === 'disconnected') {
    return { title: '인스타그램 연결이\n끊겼어요', body: '다시 연결하면 릴스 성과와 댓글을 이어서 볼 수 있어요.', steps: [], button: RECONNECT };
  }
  if (reason === 'denied') {
    return {
      title: `${PART_NAMES[part]}\n볼 권한이 없어요`,
      body: `인스타그램을 다시 연결하면서 ${PART_NAMES[part]} 읽도록 허락해 주세요.`,
      steps: [],
      button: RECONNECT,
    };
  }
  return {
    title: '프로페셔널 계정으로\n바꿔 주세요',
    body: '개인 계정은 릴스 성과와 댓글을 불러올 수 없어요. 인스타그램 앱에서 바꾼 뒤 돌아와 주세요.',
    steps: [
      '1. 프로필 오른쪽 위의 메뉴를 눌러요',
      '2. 계정 유형 및 도구를 눌러요',
      '3. 프로페셔널 계정으로 전환을 눌러요',
      '4. 크리에이터를 골라요',
    ],
    button: { label: '바꿨어요', action: 'retry' },
  };
}

// 자료가 없을 때 무슨 일인지와 다음에 할 일
export function noticeOf(connection: Exclude<Connection, { state: 'on' }>): Notice {
  if (connection.state === 'failed') return failureNotice(connection.reason, connection.part);
  if (connection.state === 'loading') {
    return { title: '인스타그램을\n읽고 있어요', body: '프로필과 릴스 성과, 댓글을 불러오고 있어요. 잠시만 기다려 주세요.', steps: [], button: null };
  }
  const body = '연결하면 릴스 성과와 댓글을 보고 도와줄 수 있어요.';
  return CAN_CONNECT
    ? { title: '아직 연결한 계정이 없어요', body, steps: [], button: { label: '인스타그램 연결하기', action: 'connect' } }
    : { title: '인스타그램 연결을\n준비하고 있어요', body, steps: [], button: null };
}

const NOT_NEW: Record<Failure, string> = {
  offline: '인터넷에 연결되지 않아 새로 받지 못했어요.',
  busy: '인스타그램이 잠시 막아서 새로 받지 못했어요.',
  unknown: '인스타그램이 답하지 않아 새로 받지 못했어요.',
  disconnected: '연결이 끊겨 새로 받지 못했어요. 인스타그램을 다시 연결해 주세요.',
  denied: '권한이 없어 새로 받지 못했어요. 인스타그램을 다시 연결해 주세요.',
  personal: '개인 계정으로 바뀌어 새로 받지 못했어요. 프로페셔널 계정으로 바꿔 주세요.',
};
const OLD_MS = 60 * 60 * 1000;
const midnight = (at: number) => new Date(at).setHours(0, 0, 0, 0);

// 받아 둔 자료를 보여 줄 때 언제 받은 것인지 알린다. 방금 받았으면 null이다
export function staleText({ at, loading, failed }: Status, what: '숫자예요' | '댓글이에요', now = Date.now()) {
  if (at === null || (!failed && !(loading && now - at > OLD_MS))) return null;
  const days = Math.round((midnight(now) - midnight(at)) / DAY_MS);
  const ago = agoText(at, now);
  const when = days === 1 ? '어제' : days > 1 ? `${days}일 전에` : ago === '방금' ? ago : `${ago}에`;
  return `${when} 받은 ${what}. ${loading || !failed ? '새로 받고 있어요.' : NOT_NEW[failed]}`;
}

type Given = { [P in Part]?: Parts[P] | { failed: Failure } };

// 릴스와 숫자를 나눠 받은 것처럼 만든다
const splitPosts = (posts: Posted[]): Pick<Parts, 'posts' | 'insights'> => ({
  posts: posts.map(({ id, name, at, resultFirst, seconds }) => ({ id, name, at, resultFirst, seconds, cover: COVERS[id.split('-')[0]] })),
  insights: Object.fromEntries(posts.map(({ id, day2, total }) => [id, { day2, total }])),
});
const exampleAt = (now: number): Parts => ({
  profile: { ...ME, picture: COVERS.tint },
  ...splitPosts(postsAt(now)),
  comments: messagesAt(now),
  online: ONLINE,
});
const keptAt = (at: number): Kept => {
  const { profile, posts, insights, comments, online } = exampleAt(at);
  return { profile: { data: profile, at }, posts: { data: posts, at }, insights: { data: insights, at }, comments: { data: comments, at }, online: { data: online, at } };
};

// 예시 자료에서 give가 준 것만 바꿔 받는 것처럼 돌려준다
function pretend(id: string, give: (now: number) => Given = () => ({}), more: Partial<Source> = {}, waitMs = 0): Source {
  const get = async <P extends Part>(part: P): Promise<Got<Parts[P]>> => {
    if (waitMs > 0) await new Promise((done) => setTimeout(done, waitMs));
    const now = Date.now();
    const one = { ...exampleAt(now), ...give(now) }[part] as Parts[P] | { failed: Failure };
    return typeof one === 'object' && one !== null && 'failed' in one ? (one as { failed: Failure }) : { data: one as Parts[P] };
  };
  return {
    id,
    about: ABOUT_ME,
    keeps: true,
    profile: () => get('profile'),
    posts: () => get('posts'),
    insights: () => get('insights'),
    comments: () => get('comments'),
    online: () => get('online'),
    ...more,
  };
}

const allFailed = (failed: Failure) => (): Given => ({ profile: { failed }, posts: { failed }, insights: { failed }, comments: { failed }, online: { failed } });
// 완성된 모습부터 보여 줬는지와 릴스의 길이는 Meta가 주지 않는다
const plain = (posts: Posted[]) => posts.map((post): Posted => ({ ...post, resultFirst: undefined, seconds: undefined }));
// 이틀째 숫자를 받아 두지 못한 릴스. 하루 더 지난 것으로 한다
const late = (posts: Posted[]) => plain(posts).map((post): Posted => ({ ...post, at: post.at - DAY_MS, day2: undefined, total: post.day2 }));
const withPosts = (change: (posts: Posted[], now: number) => Posted[]) => (now: number) => splitPosts(change(postsAt(now), now));

// 개발할 때 상태마다 화면을 열어 보는 자료. app/.env.local의 EXPO_PUBLIC_CHANNEL에 이름을 적는다
export const FIXTURES: Record<string, () => Source> = {
  // 처음 열면 3초 동안 받고, 앱을 다시 켜면 받아 둔 것부터 보여 준다
  slow: () => pretend('slow', undefined, undefined, 3000),
  // 끝내 답이 없어 30초 뒤에 실패한다
  loading: () => pretend('loading', undefined, undefined, DAY_MS),
  offline: () => pretend('offline', allFailed('offline')),
  busy: () => pretend('busy', allFailed('busy')),
  disconnected: () => pretend('disconnected', allFailed('disconnected')),
  personal: () => pretend('personal', allFailed('personal')),
  // 어제 받아 둔 것이 있고 지금은 인터넷이 없다
  stale: () => pretend('stale', allFailed('offline'), { keeps: false, kept: keptAt(Date.now() - DAY_MS) }),
  expired: () => pretend('expired', allFailed('disconnected'), { keeps: false, kept: keptAt(Date.now() - DAY_MS) }),
  // 첫 번째는 인터넷이 없고 다시 시도하면 받는다
  subway: () => {
    let tried = 0;
    const isOff = () => tried < 2;
    return pretend('subway', () => (isOff() ? allFailed('offline')() : {}), {
      keeps: false,
      profile: async () => {
        tried += 1;
        return isOff() ? { failed: 'offline' } : { data: exampleAt(Date.now()).profile };
      },
    });
  },
  noComments: () => pretend('noComments', () => ({ comments: { failed: 'denied' } })),
  noInsights: () => pretend('noInsights', () => ({ insights: { failed: 'denied' }, online: { failed: 'denied' } })),
  empty: () => pretend('empty', () => ({ posts: [], insights: {}, comments: [], online: null, profile: { ...ME, followers: 12 } })),
  few: () => pretend('few', withPosts((posts) => plain(posts.slice(0, 2)))),
  young: () =>
    pretend(
      'young',
      withPosts(([first, ...rest], now) => [{ ...first, at: now - 3 * 60 * 60 * 1000, day2: undefined, total: { views: 0.3, saves: 12, shares: 2 } }, ...rest]),
    ),
  // 막 연결해서 이틀째의 숫자가 없는 계정
  total: () => pretend('total', withPosts(late)),
  // 누적 여섯 개에 이틀째 숫자가 있는 새 릴스 하나가 섞인 계정
  mixed: () => pretend('mixed', withPosts(([first, , ...rest], now) => [{ ...plain([first])[0], at: now - 3 * DAY_MS, total: first.day2 }, ...late(rest.slice(2, 8))])),
  usual: () => pretend('usual', withPosts((posts) => plain(posts).map((post) => ({ ...post, day2: { ...post.day2, views: 3, saves: 160, shares: 44 } })))),
  // 저장과 공유가 몇 회 안 되는 계정
  tiny: () =>
    pretend('tiny', (now) => ({
      ...splitPosts(plain(postsAt(now)).map((post, i) => ({ ...post, day2: { ...post.day2, views: 0.012 + 0.001 * (i % 3), saves: i % 4, shares: i === 0 ? 3 : i % 2 } }))),
      online: null,
      profile: { ...ME, followers: 64 },
    })),
  many: () =>
    pretend(
      'many',
      withPosts((posts, now) => Array.from({ length: 300 }, (_, i) => ({ ...posts[i % posts.length], id: `${posts[i % posts.length].id}-${i}`, at: now - (i + 2) * DAY_MS }))),
    ),
  quiet: () => pretend('quiet', () => ({ comments: [] })),
  // 새로 고칠 때마다 댓글이 하나씩 늘어난다
  chatty: () => {
    let more = 0;
    return pretend('chatty', undefined, {
      comments: async () => {
        const now = Date.now();
        const added = Array.from({ length: more++ }, (_, i): Message => ({ id: `new${i}`, name: 'new_fan', text: '코트 색이 뭐예요?', at: now, reelId: 'coat' }));
        return { data: [...added.reverse(), ...messagesAt(now)] };
      },
    });
  },
};

const DEV = __DEV__ ? process.env.EXPO_PUBLIC_CHANNEL : undefined;
// 홈에서 댓글 화면으로 가는 길이 없는 자료는 개발할 때 댓글 화면부터 연다
export const OPEN_TALK = DEV === 'quiet' || DEV === 'noComments';

// 자료를 받는 곳이 정해지는 한곳. 연결하지 않았으면 null이다
export function sourceOf(example: boolean, dev = DEV): Source | null {
  if (dev && FIXTURES[dev]) return FIXTURES[dev]();
  // 예시는 받는 동안 화면이 비지 않게 처음부터 함께 준다
  return example ? pretend('example', undefined, { keeps: false, kept: keptAt(Date.now()) }) : null;
}
