import { formatDay } from '../editor/timeline';
import type { Guide } from './guide';

// 연동하기 전까지 화면을 채우는 예시. 날짜는 오늘을 기준으로 만든다
export function dayFrom(offset: number, now = new Date()) {
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

export type Stage = '제안' | '협의' | '제작' | '게시' | '정산';

export type Deal = {
  id: string;
  brand: string;
  stage: Stage;
  fee: string;
  work: string;
  source: string;
  due: string;
  conditions: { label: string; value: string; missing?: boolean }[];
  original?: string;
  draft?: string;
  // 오늘부터 며칠 뒤에 올리는지. 만드는 중인 협찬에만 있다
  postIn?: number;
  // 릴스를 만드는 협찬에만 있다
  reelGuide?: Guide;
};

export const DEALS: Deal[] = [
  {
    id: 'greenday',
    brand: '그린데이 선케어',
    stage: '제안',
    fee: '50만 원',
    work: '릴스 1편, 스토리 1개',
    source: '인스타 DM',
    due: '오늘 18:00까지 답장',
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 1편, 스토리 1개' },
      { label: '원고료', value: '50만 원 (내 단가 80만 원)' },
      { label: '게시 마감', value: dayFrom(11) },
      { label: '광고 활용 기간', value: '원문에 없음', missing: true },
    ],
    original: `안녕하세요, 그린데이 선케어 마케팅팀입니다. 겨울 선케어 캠페인으로 릴스 1편과 스토리 1편을 제안드려요. 원고료는 50만 원이고 ${dayFrom(11)}까지 게시 부탁드립니다. 오늘 중으로 가능 여부를 알려 주세요.`,
    draft: `안녕하세요, 제안 감사합니다. 릴스 1편과 스토리 1편 기준 원고료는 80만 원이고, ${dayFrom(11)} 게시는 가능합니다. 영상의 광고 활용 기간도 알려 주시면 조건을 정리해 드릴게요.`,
  },
  {
    id: 'monoroom',
    brand: '모노룸 리빙',
    stage: '협의',
    fee: '80만 원',
    work: '릴스 2편',
    source: '전용 메일',
    due: '내일 12:00까지 답장',
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 2편' },
      { label: '원고료', value: '80만 원 (내 단가 160만 원)' },
      { label: '게시 마감', value: dayFrom(18) },
      { label: '광고 활용 기간', value: '3개월' },
    ],
    original: '릴스 2편에 80만 원으로 진행할 수 있을까요? 영상은 저희 광고에도 3개월 동안 쓰려고 합니다.',
    draft:
      '제안해 주신 조건 확인했습니다. 릴스 2편과 광고 활용 3개월을 포함하면 160만 원이 제 단가예요. 예산이 정해져 있다면 릴스 1편으로 줄여 80만 원에 진행하는 방법도 있습니다.',
  },
  {
    id: 'harudam',
    brand: '하루담 티',
    stage: '제안',
    fee: '제품 제공',
    work: '체험단 방문 1회',
    source: '체험단 URL',
    due: `${dayFrom(6)} 방문`,
    conditions: [
      { label: '요구 콘텐츠', value: '피드 1개' },
      { label: '원고료', value: '원문에 없음', missing: true },
      { label: '방문일', value: dayFrom(6) },
    ],
    original: `하루담 티 체험단으로 초대해요. ${dayFrom(6)}에 매장에서 티 코스를 드셔 보시고 피드 1개를 올려 주세요.`,
    draft: `안녕하세요, 초대 감사합니다. ${dayFrom(6)} 방문은 가능해요. 제품 제공 외에 원고료도 있는지 알려 주시면 일정을 확정할게요.`,
  },
  {
    id: 'dailyfit',
    brand: '데일리핏',
    stage: '제작',
    fee: '60만 원',
    work: '릴스 1편',
    source: '내 제안 폼',
    due: '내일까지 게시',
    postIn: 1,
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 1편' },
      { label: '원고료', value: '60만 원' },
      { label: '게시 마감', value: dayFrom(1) },
    ],
    reelGuide: {
      phrases: ['데일리핏 앱'],
      banned: ['무조건', '100%'],
      scenes: ['앱 화면을 3초 이상 보여 주기'],
    },
  },
  {
    id: 'cafeondo',
    brand: '카페 온도',
    stage: '제작',
    fee: '제품 제공',
    work: '스토리 3장',
    source: '체험단 URL',
    due: `${dayFrom(3)}까지 게시`,
    postIn: 3,
    conditions: [
      { label: '요구 콘텐츠', value: '스토리 3장' },
      { label: '필수 멘션', value: '@cafe_ondo' },
      { label: '게시 마감', value: dayFrom(3) },
    ],
  },
  {
    id: 'lumi',
    brand: '루미 코스메틱',
    stage: '게시',
    fee: '120만 원',
    work: '릴스 1편, 피드 1개',
    source: 'Outlook',
    due: `${dayFrom(7)} 입금 예정`,
    conditions: [
      { label: '게시한 날', value: dayFrom(-7) },
      { label: '원고료', value: '120만 원' },
      { label: '입금 예정', value: dayFrom(7) },
    ],
  },
  {
    id: 'orot',
    brand: '오롯 베이커리',
    stage: '정산',
    fee: '30만 원',
    work: '피드 1개',
    source: '내 제안 폼',
    due: `${dayFrom(-5)} 입금`,
    conditions: [
      { label: '원고료', value: '30만 원' },
      { label: '원천징수 3.3%', value: '9,900원' },
      { label: '받은 금액', value: '290,100원' },
    ],
  },
];

export const dealOf = (id: string | null) => DEALS.find((deal) => deal.id === id) ?? null;

// 만들거나 올린 협찬의 원고료(만 원)
export const incomes = () =>
  DEALS.filter((deal) => deal.stage === '제작' || deal.stage === '게시')
    .map((deal) => ({ deal, amount: parseInt(deal.fee, 10) || 0 }))
    .filter(({ amount }) => amount > 0)
    .sort((a, b) => b.amount - a.amount);
export const expectedIncome = () => incomes().reduce((sum, { amount }) => sum + amount, 0);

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

export type Task = {
  id: string;
  kind: 'reply' | 'reel' | 'praise';
  dealId?: string;
  mark: string;
  due: string;
  // 목록에 적는 이름과, 지금 할 일일 때 크게 적는 말
  title: string;
  headline: string;
  note: string;
  button: string;
};

const TASKS: Task[] = [
  {
    id: 'offer',
    kind: 'reply',
    dealId: 'greenday',
    mark: '그',
    due: '오늘 18:00까지',
    title: '그린데이 선케어 제안에 답장',
    headline: '그린데이 선케어가\n50만 원을 제안했어요',
    note: '내 단가 80만 원으로 답장을 써 뒀어요.',
    button: '답장 확인하기',
  },
  {
    id: 'reel',
    kind: 'reel',
    dealId: 'dailyfit',
    mark: '데',
    due: '내일까지 게시',
    title: '데일리핏 릴스 편집',
    headline: '데일리핏 릴스를\n편집할 차례예요',
    note: '찍어 둔 영상을 고르면 바로 시작해요.',
    button: '영상 고르기',
  },
  {
    id: 'fee',
    kind: 'reply',
    dealId: 'monoroom',
    mark: '모',
    due: '내일 12:00까지',
    title: '모노룸 리빙 단가 답장',
    headline: '모노룸 리빙이 릴스 2편에\n80만 원을 제안했어요',
    note: '고를 수 있는 조건 두 가지로 답장을 써 뒀어요.',
    button: '답장 확인하기',
  },
  {
    id: 'praise',
    kind: 'praise',
    mark: '칭',
    due: '답장을 써 뒀어요',
    title: '칭찬 댓글에 답장',
    headline: '칭찬 댓글에 보낼\n답장을 써 뒀어요',
    note: '읽어 보고 한 번에 보내면 돼요.',
    button: '답장 읽어 보기',
  },
];

// 남은 할 일. 칭찬 답장은 써 둔 답장을 모두 보내야 끝난다
export function todayTasks(isDone: (id: string) => boolean): Task[] {
  return TASKS.filter((task) =>
    task.dealId ? !isDone(task.dealId) : MESSAGES.some((m) => m.kind === '칭찬' && m.reply && !isDone(m.id)),
  );
}

export const TOPICS = ['신발장 정리 전후 비교', '냉장고 칸 나누기', '책상 위 선 정리'];

// 인스타그램 일별 조회수(만). 마지막 값이 오늘이다
export const VIEWS = [8.1, 9.0, 9.6, 10.7, 11.4, 13.9, 19.7];
export const CHANNELS = [
  { name: '인스타그램', views: '82.4만', change: '+42%' },
  { name: '유튜브', views: '47.1만', change: '+18%' },
  { name: '틱톡', views: '21.9만', change: '+31%' },
];
