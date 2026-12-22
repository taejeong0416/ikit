import { formatDay } from '../editor/timeline';
import type { Guide } from './guide';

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
  // 원문에 없어서 물어볼 것
  asks: string[];
  // 원문에서 확인한 것
  facts: string[];
  original?: string;
  // AI가 쓴 답장. 뒤의 둘은 비서에게 말하면 바꿔 준다
  draft?: string;
  priceDraft?: string;
  refuseDraft?: string;
  reelGuide?: Guide;
  caption?: string;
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
    draft:
      '제안 감사합니다. 영상을 광고에 쓰실 기간과 꼭 넣어야 할 문구나 장면을 알려 주시면 확인하고 답드리겠습니다.',
    priceDraft:
      '제안 감사합니다. 영상을 광고에 쓰실 기간과 꼭 넣어야 할 문구나 장면을 알려 주세요. 원고료도 함께 조율할 수 있을지 여쭙고 싶습니다.',
    refuseDraft: '제안 감사합니다. 이번에는 일정이 맞지 않아 함께하기 어려울 것 같아요. 다음에 좋은 기회로 뵙겠습니다.',
  },
  {
    id: 'monoroom',
    brand: '모노룸 리빙',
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
    original: `안녕하세요, 모노룸 리빙입니다. ${dayFrom(18)}까지 릴스 2편을 80만 원에 진행할 수 있을까요? 영상은 저희 광고에도 3개월 동안 쓰려고 합니다. 내일 12시까지 답을 부탁드려요.`,
    draft: '제안해 주신 조건을 확인했습니다. 영상에 꼭 넣어야 할 문구나 장면이 있으면 알려 주세요. 보고 바로 답드리겠습니다.',
    priceDraft:
      '제안해 주신 조건을 확인했습니다. 광고에 3개월 동안 쓰시는 만큼 원고료를 조율할 수 있을까요? 꼭 넣어야 할 문구나 장면도 알려 주시면 함께 보겠습니다.',
    refuseDraft: '제안 감사합니다. 이번 달에는 릴스 2편을 맡기 어려워 정중히 사양할게요. 다음에 또 연락 주세요.',
  },
  {
    id: 'harudam',
    brand: '하루담 티',
    short: '하루담',
    stage: '방문',
    amount: null,
    work: '피드 1개',
    source: '체험단 링크',
    due: `${dayFrom(6)} 방문`,
    visitIn: 6,
    asks: [],
    facts: ['제품 제공', '피드 1개', `${dayFrom(6)}에 매장 방문`],
    original: `하루담 티 체험단으로 초대해요. ${dayFrom(6)}에 매장에서 티 코스를 드셔 보시고 피드 1개를 올려 주세요.`,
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
    caption: '#광고 집에서 3분, 런지 자세부터 잡아 봐요. 기록은 데일리핏 앱으로 해요.',
  },
  {
    id: 'cafeondo',
    brand: '카페 온도',
    short: '카페',
    stage: '제작',
    amount: null,
    work: '스토리 3장',
    source: '체험단 링크',
    due: `${dayFrom(3)}까지 게시`,
    postIn: 3,
    asks: [],
    facts: ['제품 제공', '스토리 3장', '@cafe_ondo 멘션', `${dayFrom(3)}까지 게시`],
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
    brand: '오롯 베이커리',
    short: '오롯',
    stage: '정산',
    amount: 30,
    work: '피드 1개',
    source: '내 제안 폼',
    due: `${dayFrom(-5)} 입금`,
    payIn: -5,
    asks: [],
    facts: ['원고료 30만 원', '세금 3.3% 9,900원', '받은 금액 290,100원'],
  },
];

export const dealOf = (id: string | null) => DEALS.find((deal) => deal.id === id) ?? null;
export const feeOf = ({ amount }: Deal) => (amount === null ? '제품 제공' : `${amount}만 원`);

// 만들거나 올린 협찬의 원고료(만 원)
export const waitingPay = () =>
  DEALS.filter((deal) => (deal.stage === '제작' || deal.stage === '게시') && deal.amount !== null);
export const paid = () => DEALS.filter((deal) => deal.stage === '정산');
export const sumOf = (deals: Deal[]) => deals.reduce((sum, { amount }) => sum + (amount ?? 0), 0);

// 이번 달에 들어온 돈과 들어올 돈
export function monthPay(now = new Date()) {
  const thisMonth = ({ payIn }: Deal) => payIn !== undefined && dateFrom(payIn, now).getMonth() === now.getMonth();
  return { came: sumOf(paid().filter(thisMonth)), left: sumOf(waitingPay().filter(thisMonth)) };
}

export type Message = {
  id: string;
  kind: '질문' | '칭찬' | '불만' | '스팸';
  name: string;
  when: string;
  text: string;
  reply?: string;
  // 초안을 쓰지 않았거나 묶음에서 뺀 이유
  note?: string;
};

export const MESSAGES: Message[] = [
  { id: 'q1', kind: '질문', name: 'hye_home', when: '5분 전', text: '수납함 사이즈가 어떻게 돼요?', reply: '가로 38cm, 깊이 26cm예요. 신발장 한 칸에 두 개가 들어가요.' },
  { id: 'q2', kind: '질문', name: 'one_room', when: '40분 전', text: '조명은 어디 제품이에요?', note: '제품 이름을 알 수 없어 초안을 쓰지 않았어요' },
  { id: 'q3', kind: '질문', name: 'sol.log', when: '2시간 전', text: '영상은 휴대폰으로 찍으세요?', reply: '네, 전부 휴대폰으로 찍고 삼각대만 같이 써요.' },
  { id: 'p1', kind: '칭찬', name: 'su_daily', when: '2분 전', text: '수납 꿀팁 너무 좋아요 바로 따라 했어요', reply: '따라 해 주셨다니 기뻐요! 다음엔 신발장 편도 올릴게요' },
  { id: 'p2', kind: '칭찬', name: 'minji.home', when: '18분 전', text: '영상 분위기 너무 좋아요', reply: '고마워요, 오늘도 편안한 밤 보내세요' },
  { id: 'p3', kind: '칭찬', name: 'jun_room', when: '1시간 전', text: '정리된 거 보니 시원해요. 선반 어디 제품인지 궁금해요', note: '질문이 섞여 있어 묶음에서 뺐어요' },
  { id: 'c1', kind: '불만', name: 'nari_92', when: '3시간 전', text: '링크가 안 열려요', reply: '불편하셨죠. 링크를 고쳤으니 다시 눌러 봐 주세요.' },
  { id: 's1', kind: '스팸', name: 'bonus_event', when: '1시간 전', text: '당첨되셨습니다 프로필 링크 확인하세요', note: '답장하지 않고 모아 두기만 했어요' },
  { id: 's2', kind: '스팸', name: 'follow_up1', when: '4시간 전', text: '팔로워 늘려 드려요', note: '답장하지 않고 모아 두기만 했어요' },
];

// 저장이 평소보다 많았던 예시 릴스
export const BEST = { name: '달걀 릴스', note: '저장이 평소의 2.1배', when: `${dayFrom(-2)}에 올린 릴스` };
export const OTHER = { name: '스트레칭 릴스', note: '저장이 평소와 비슷해요' };

// 일별 조회수(만). 마지막 값이 오늘이다
export const VIEWS = [3.1, 2.8, 3.9, 3.5, 5.1, 4.8, 6.4];
