import { COVERS, type Cover } from './covers';
import { ABOUT_ME, ME, MESSAGES, MY_HOUR, ONLINE, POSTS, type Message } from './example';
import type { Posted } from './insights';

export type Profile = { name: string; handle: string; followers?: number; picture?: Cover };

// 화면이 그리는 인스타그램의 자료
export type Channel = {
  profile: Profile;
  // 최신순
  posts: Posted[];
  // 릴스 id마다 있는 표지
  covers: Record<string, Cover>;
  messages: Message[];
  // 댓글 답장에 써도 되는 사실
  about: string[];
  // 0시부터 시간마다 접속한 팔로워. 가장 많은 시간이 100이고, 받지 못했으면 null이다
  online: number[] | null;
  // 보통 올리는 시간. 일정하지 않으면 null이다
  myHour: number | null;
};

export type Failure = 'offline' | 'busy' | 'unknown' | 'disconnected' | 'personal';
export type Connection =
  | { state: 'off' }
  | { state: 'loading' }
  | { state: 'failed'; reason: Failure }
  | { state: 'on'; channel: Channel };

type Notice = { title: string; body: string; steps: string[]; button: { label: string; action: 'connect' | 'retry' } | null };

const RETRY = { label: '다시 시도', action: 'retry' } as const;
const notRead = (body: string): Notice => ({ title: '인스타그램을\n불러오지 못했어요', body, steps: [], button: RETRY });
const FAILED: Record<Failure, Notice> = {
  offline: notRead('인터넷에 연결되지 않았어요. 연결을 확인하고 다시 시도해 주세요.'),
  busy: notRead('짧은 시간에 여러 번 불러와서 인스타그램이 잠시 막았어요. 조금 뒤에 다시 시도해 주세요.'),
  unknown: notRead('인스타그램이 답하지 않았어요. 조금 뒤에 다시 시도해 주세요.'),
  disconnected: {
    title: '인스타그램 연결이\n끊겼어요',
    body: '다시 연결하면 릴스 성과와 댓글을 이어서 볼 수 있어요.',
    steps: [],
    button: { label: '다시 연결하기', action: 'connect' },
  },
  personal: {
    title: '프로페셔널 계정으로\n바꿔 주세요',
    body: '개인 계정은 릴스 성과와 댓글을 불러올 수 없어요. 인스타그램 앱에서 바꾼 뒤 돌아와 주세요.',
    steps: [
      '1. 프로필 오른쪽 위의 메뉴를 눌러요',
      '2. 계정 유형 및 도구를 눌러요',
      '3. 프로페셔널 계정으로 전환을 눌러요',
      '4. 크리에이터를 골라요',
    ],
    button: { label: '바꿨어요', action: 'retry' },
  },
};

// 자료가 없을 때 무슨 일인지와 다음에 할 일
export function noticeOf(connection: Exclude<Connection, { state: 'on' }>): Notice {
  if (connection.state === 'failed') return FAILED[connection.reason];
  if (connection.state === 'loading') {
    return { title: '인스타그램을\n읽고 있어요', body: '프로필과 릴스 성과, 댓글을 불러오고 있어요. 잠시만 기다려 주세요.', steps: [], button: null };
  }
  return {
    title: '아직 연결한 계정이 없어요',
    body: '연결하면 DM으로 온 제안과 릴스 성과를 보고 도와줄 수 있어요',
    steps: [],
    button: { label: '인스타그램 연결하기', action: 'connect' },
  };
}

const EXAMPLE: Channel = {
  profile: { ...ME, picture: COVERS.tint },
  posts: POSTS,
  covers: COVERS,
  messages: MESSAGES,
  about: ABOUT_ME,
  online: ONLINE,
  myHour: MY_HOUR,
};

const on = (part: Partial<Channel>): Connection => ({ state: 'on', channel: { ...EXAMPLE, ...part } });
// 완성된 모습부터 보여 줬는지는 Meta가 주지 않는다
const plain = (posts: Posted[]) => posts.map((post): Posted => ({ ...post, resultFirst: undefined }));

// 개발할 때 상태마다 화면을 열어 보는 자료. app/.env.local의 EXPO_PUBLIC_CHANNEL에 이름을 적는다
export const FIXTURES: Record<string, Connection> = {
  loading: { state: 'loading' },
  offline: { state: 'failed', reason: 'offline' },
  busy: { state: 'failed', reason: 'busy' },
  disconnected: { state: 'failed', reason: 'disconnected' },
  personal: { state: 'failed', reason: 'personal' },
  empty: on({ posts: [], messages: [], online: null, myHour: null, profile: { ...ME, followers: 12 } }),
  few: on({ posts: plain(POSTS.slice(0, 2)) }),
  young: on({ posts: POSTS.map((post, i) => (i === 0 ? { ...post, basis: 'total', ago: 0, views: 0.3, kept: undefined, saves: 12, shares: 2 } : post)) }),
  // 막 연결해서 이틀째의 숫자가 없는 계정
  total: on({ posts: plain(POSTS).map((post) => ({ ...post, basis: 'total' })) }),
  usual: on({ posts: plain(POSTS).map((post) => ({ ...post, views: 3, saves: 160, shares: 44 })) }),
  small: on({ online: null, profile: { ...ME, followers: 64 } }),
  quiet: on({ messages: [] }),
};

const DEV = __DEV__ ? process.env.EXPO_PUBLIC_CHANNEL : undefined;
// 댓글이 없으면 홈에서 갈 길이 없으므로 개발할 때 댓글 화면부터 연다
export const OPEN_TALK = DEV === 'quiet';

// 화면이 쓰는 자료가 나오는 한곳. 인스타그램을 연결할 때 여기만 바꾼다
export function connectionOf(example: boolean, dev = DEV): Connection {
  if (dev && FIXTURES[dev]) return FIXTURES[dev];
  return example ? EXAMPLE_ON : OFF;
}
const EXAMPLE_ON: Connection = { state: 'on', channel: EXAMPLE };
const OFF: Connection = { state: 'off' };
