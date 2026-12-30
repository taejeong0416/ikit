import { formatDay } from '../editor/timeline';
import type { Guide } from './guide';
import { daysSince, type Metrics, type Posted } from './insights';
import { afterTax, rateText, wonText } from './tax';

// 연동하기 전까지 화면을 채우는 예시. 날짜는 오늘을 기준으로 만든다
export const dateFrom = (offset: number, now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
export const dayFrom = (offset: number, now = new Date()) => formatDay(dateFrom(offset, now));

export type Stage = '제안' | '방문' | '제작' | '게시' | '정산';

export type Deal = {
  id: string;
  brand: string;
  // 달력 칸에 적는 이름
  short: string;
  stage: Stage;
  // 만 원. 제품만 받으면 null이다
  amount: number | null;
  work: string;
  source: string;
  due: string;
  // 오늘부터 며칠 뒤인지. 지난 날은 음수다
  replyIn?: number;
  replyAt?: string;
  postIn?: number;
  visitIn?: number;
  payIn?: number;
  // 브랜드에 초안을 보낼 날
  draftIn?: number;
  draftSent?: boolean;
  // 실제로 게시한 날
  postedIn?: number;
  // 원문에 없어서 물어볼 것
  asks: string[];
  // 원문에서 확인한 것
  facts: string[];
  original?: string;
  reelGuide?: Guide;
  // 하기로 하기 전에도 아는, 영상에 지킬 것. 비서에게만 보낸다
  guide?: Guide;
  // 붙여 넣은 글이 내 협찬 기준과 다른 점
  against?: string[];
  // 완성본을 만들었는지
  made?: boolean;
  // 돈을 주는지 글에 적혀 있지 않은 협찬
  feeUnknown?: boolean;
  // 예시가 아니라 직접 넣은 협찬
  own?: boolean;
  // 안 하기로 한 이유
  dropped?: string;
};

export const DEALS: Deal[] = [
  {
    id: 'greenday',
    brand: '그린데이 선케어',
    short: '그린데이',
    stage: '제안',
    amount: 50,
    work: '릴스 1편, 스토리 1개',
    source: '인스타 DM',
    due: '오늘 18:00까지 답장',
    replyIn: 0,
    replyAt: '18:00',
    asks: ['영상을 광고에 쓰는 기간', '꼭 넣을 문구나 장면'],
    facts: ['원고료 50만 원', '릴스 1편, 스토리 1개', `${dayFrom(11)}까지 게시`],
    original: `안녕하세요, 그린데이 선케어 마케팅팀입니다. 겨울 선케어 캠페인으로 릴스 1편과 스토리 1개를 제안드려요. 원고료는 50만 원이고 ${dayFrom(11)}까지 게시 부탁드립니다. 오늘 18시까지 가능 여부를 알려 주세요.`,
  },
  {
    id: 'monoroom',
    brand: '모노룸 니트',
    short: '모노룸',
    stage: '제안',
    amount: 80,
    work: '릴스 2편',
    source: '전용 메일',
    due: '내일 12:00까지 답장',
    replyIn: 1,
    replyAt: '12:00',
    asks: ['꼭 넣을 문구나 장면'],
    facts: ['원고료 80만 원', '릴스 2편', `${dayFrom(18)}까지 게시`, '광고에 3개월 동안 사용'],
    original: `안녕하세요, 모노룸 니트입니다. ${dayFrom(18)}까지 릴스 2편을 80만 원에 진행할 수 있을까요? 영상은 저희 광고에도 3개월 동안 쓰려고 합니다. 내일 12시까지 답을 부탁드려요.`,
  },
  {
    id: 'harudam',
    brand: '하루담 헤어',
    short: '하루담',
    stage: '방문',
    amount: null,
    work: '피드 1개',
    source: '체험단 링크',
    due: `${dayFrom(6)} 방문`,
    visitIn: 6,
    asks: [],
    facts: ['제품 제공', '피드 1개', `${dayFrom(6)}에 매장 방문`],
    original: `하루담 헤어 체험단으로 초대해요. ${dayFrom(6)}에 매장에서 두피 관리를 받아 보시고 피드 1개를 올려 주세요.`,
  },
  {
    id: 'dailyfit',
    brand: '데일리핏',
    short: '데일리핏',
    stage: '제작',
    amount: 60,
    work: '릴스 1편',
    source: '내 제안 폼',
    due: '내일까지 게시',
    postIn: 1,
    asks: [],
    facts: ['원고료 60만 원', '릴스 1편', `${dayFrom(1)}까지 게시`],
    reelGuide: {
      phrases: ['데일리핏 앱'],
      banned: ['무조건', '100%'],
      scenes: ['앱 화면을 3초 이상 보여 주기'],
    },
  },
  {
    id: 'ondonail',
    brand: '온도 네일',
    short: '온도',
    stage: '제작',
    amount: null,
    work: '스토리 3장',
    source: '체험단 링크',
    due: `${dayFrom(3)}까지 게시`,
    postIn: 3,
    asks: [],
    facts: ['제품 제공', '스토리 3장', '@ondo_nail 멘션', `${dayFrom(3)}까지 게시`],
  },
  {
    id: 'lumi',
    brand: '루미 코스메틱',
    short: '루미',
    stage: '게시',
    amount: 120,
    work: '릴스 1편, 피드 1개',
    source: 'Outlook',
    due: `${dayFrom(7)} 입금 예정`,
    payIn: 7,
    asks: [],
    facts: ['원고료 120만 원', `${dayFrom(-7)}에 게시`, `${dayFrom(7)} 입금 예정`],
  },
  {
    id: 'orot',
    brand: '오롯 주얼리',
    short: '오롯',
    stage: '정산',
    amount: 30,
    work: '피드 1개',
    source: '내 제안 폼',
    due: `${dayFrom(-5)} 입금`,
    payIn: -5,
    asks: [],
    facts: ['원고료 30만 원', `세금 ${rateText(dateFrom(-5))}를 떼고 ${wonText(afterTax(30, dateFrom(-5)))} 입금`],
  },
];

export const dealOf = (id: string | null) => DEALS.find((deal) => deal.id === id) ?? null;
export const feeOf = ({ amount, feeUnknown }: Pick<Deal, 'amount' | 'feeUnknown'>) =>
  amount !== null ? `${amount}만 원` : feeUnknown ? '금액 모름' : '제품 제공';

// 돈 없이 제품이나 서비스만 받는지
export const isFree = ({ amount, feeUnknown }: Pick<Deal, 'amount' | 'feeUnknown'>) => amount === null && !feeUnknown;
// 입금 예정일이 며칠 지났는지. 늦지 않았으면 0이다
export const lateDays = (deal: Pick<Deal, 'stage' | 'payIn' | 'amount' | 'feeUnknown'>) =>
  deal.stage === '게시' && !isFree(deal) && deal.payIn !== undefined ? Math.max(0, -deal.payIn) : 0;
// 가장 오래 늦은 것부터
export const latePay = (deals: Deal[]) => deals.filter((deal) => lateDays(deal) > 0).sort((a, b) => lateDays(b) - lateDays(a));

// 올릴 것의 이름
export const postName = ({ work }: Pick<Deal, 'work'>) => work.match(/릴스|피드|스토리|쇼츠/)?.[0] ?? '게시물';
// 이 앱에서 영상을 만들 협찬인지. 할 일을 모르면 만들 수도 있다고 본다
export const isVideo = ({ work }: Pick<Deal, 'work'>) => /릴스|쇼츠|틱톡|영상/.test(work) || !/피드|스토리|블로그/.test(work);

// 하기로 한 협찬의 원고료(만 원)
export const waitingPay = (deals: Deal[]) =>
  deals.filter((deal) => (deal.stage === '방문' || deal.stage === '제작' || deal.stage === '게시') && deal.amount !== null);
export const paid = (deals: Deal[]) => deals.filter((deal) => deal.stage === '정산' && !isFree(deal));
export const sumOf = (deals: Deal[]) => deals.reduce((sum, { amount }) => sum + (amount ?? 0), 0);

export function isThisMonth({ payIn }: Deal, now = new Date()) {
  if (payIn === undefined) return false;
  const day = dateFrom(payIn, now);
  return day.getMonth() === now.getMonth() && day.getFullYear() === now.getFullYear();
}
// 이번 달에 들어온 돈과 들어올 돈
export function monthPay(deals: Deal[], now = new Date()) {
  const thisMonth = (deal: Deal) => isThisMonth(deal, now);
  return { came: sumOf(paid(deals).filter(thisMonth)), left: sumOf(waitingPay(deals).filter(thisMonth)) };
}

// at은 쓴 때(ms). reel은 댓글이 달린 릴스의 이름이고, 그 릴스가 목록에 없으면 비어 있다
export type Message = { id: string; name: string; text: string; at: number; reelId: string; reel?: string };

const MINUTE_MS = 60 * 1000;
// 두 번째 칸은 몇 분 전에 썼는지
const TALK: [id: string, minutes: number, name: string, reelId: string, text: string][] = [
  ['q1', 5, 'hye_ootd', 'knit', '니트 사이즈가 어떻게 돼요?'],
  ['q2', 40, 'one_look', 'tint', '틴트는 어디 제품이에요?'],
  ['q3', 120, 'sol.log', 'bare', '영상은 휴대폰으로 찍으세요?'],
  ['p1', 2, 'su_daily', 'cushion', '쿠션 꿀팁 너무 좋아요 바로 따라 했어요'],
  ['p2', 18, 'minji.mood', 'knit', '영상 분위기 너무 좋아요'],
  ['p3', 60, 'jun_fit', 'coat', '코트랑 잘 어울려요. 바지 어디 제품인지 궁금해요'],
  ['c1', 180, 'nari_92', 'waist', '링크가 안 열려요'],
  ['s1', 60, 'bonus_event', 'tint', '당첨되셨습니다 프로필 링크 확인하세요'],
  ['s2', 240, 'follow_up1', 'coat', '팔로워 늘려 드려요'],
];
export const messagesAt = (now: number): Message[] =>
  TALK.map(([id, minutes, name, reelId, text]) => ({ id, name, text, at: now - minutes * MINUTE_MS, reelId }));
export const MESSAGES = messagesAt(Date.now());
// 인스타그램을 연결했을 때 마이페이지에 나오는 예시 프로필
export const ME = { name: '하루', handle: '@ikit.haru', followers: 32000 };
// 답장에 써도 되는 예시 크리에이터의 사실
export const ABOUT_ME = ['니트는 프리 사이즈이고 어깨너비는 52cm다', '평소에 55를 입는다', '영상은 모두 휴대폰으로 찍고 삼각대를 쓴다'];

// 저장이 평소보다 많았던 예시 릴스
export const BEST = { id: 'tint', name: '틴트 릴스', note: '저장이 평소의 2.1배' };

// 보통 올리는 시간
export const MY_HOUR = 14;
// 최신순. days는 며칠 전에 올렸는지
const REELS: { id: string; name: string; days: number; resultFirst?: boolean; seconds: number; day2: Metrics }[] = [
  { id: 'tint', name: '틴트 릴스', days: 2, resultFirst: true, seconds: 20, day2: { views: 4.2, kept: 71, watch: 12, saves: 340, shares: 41 } },
  { id: 'knit', name: '니트 릴스', days: 4, seconds: 18, day2: { views: 3, kept: 58, watch: 9, saves: 160, shares: 44 } },
  { id: 'coat', name: '코트 릴스', days: 6, seconds: 20, day2: { views: 3.9, kept: 64, watch: 10, saves: 190, shares: 79 } },
  { id: 'cushion', name: '쿠션 릴스', days: 7, resultFirst: true, seconds: 20, day2: { views: 3.6, kept: 66, watch: 11, saves: 260, shares: 46 } },
  { id: 'bare', name: '아침 세안 릴스', days: 8, seconds: 19, day2: { views: 1.8, kept: 39, watch: 9, saves: 120, shares: 40 } },
  { id: 'waist', name: '청바지 릴스', days: 10, seconds: 18, day2: { views: 2.9, kept: 57, watch: 9, saves: 150, shares: 45 } },
  { id: 'palette', name: '팔레트 릴스', days: 12, resultFirst: true, seconds: 20, day2: { views: 3.4, kept: 65, watch: 11, saves: 250, shares: 50 } },
  { id: 'bag', name: '가방 정리 릴스', days: 14, seconds: 17, day2: { views: 2.4, kept: 50, watch: 8, saves: 140, shares: 38 } },
  { id: 'mascara', name: '마스카라 릴스', days: 16, seconds: 18, day2: { views: 3, kept: 58, watch: 9, saves: 164, shares: 44 } },
  { id: 'fitting', name: '피팅룸 릴스', days: 18, seconds: 17, day2: { views: 1.7, kept: 44, watch: 8, saves: 130, shares: 36 } },
  { id: 'blusher', name: '블러셔 릴스', days: 20, resultFirst: true, seconds: 20, day2: { views: 3.8, kept: 67, watch: 11, saves: 290, shares: 48 } },
  { id: 'closet', name: '옷장 정리 릴스', days: 22, seconds: 18, day2: { views: 2.8, kept: 56, watch: 9, saves: 155, shares: 43 } },
];
export const postsAt = (now: number): Posted[] =>
  REELS.map(({ days, ...reel }) => {
    const at = dateFrom(-days, new Date(now)).setHours(MY_HOUR);
    return { ...reel, at, ago: daysSince(at, now) };
  });
export const POSTS = postsAt(Date.now());

// 0시부터 시간마다 접속한 팔로워. 가장 많은 시간이 100이다
export const ONLINE = [5, 3, 2, 2, 3, 8, 20, 36, 40, 34, 32, 38, 52, 46, 36, 34, 38, 46, 58, 70, 86, 100, 82, 40];
