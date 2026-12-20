import { formatDay } from '../editor/timeline';
import type { Guide } from './guide';

// 연동하기 전까지 화면을 채우는 예시. 날짜는 오늘을 기준으로 만든다
export function dayFrom(offset: number, now = new Date()) {
  return formatDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
}

export const STAGES = ['제안', '협의', '제작', '게시', '정산'] as const;
export type Stage = (typeof STAGES)[number];

export type Deal = {
  id: string;
  brand: string;
  stage: Stage;
  fee: string;
  work: string;
  source: string;
  // 카드 아래 오른쪽에 적는 지금 상태. urgent면 강조색 점을 붙인다
  status: string;
  urgent?: boolean;
  due: string;
  conditions: { label: string; value: string; missing?: boolean }[];
  original?: string;
  draft?: string;
  // 릴스를 만드는 협찬에만 있다
  reelGuide?: Guide;
};

export const DEALS: Deal[] = [
  {
    id: 'greenday',
    brand: '그린데이 선케어',
    stage: '제안',
    fee: '50만 원',
    work: '릴스 1, 스토리 1',
    source: '인스타 DM',
    status: '답장 필요',
    urgent: true,
    due: `게시 마감 ${dayFrom(11)}`,
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 1, 스토리 1' },
      { label: '원고료', value: '50만 원 (내 단가 80만 원)' },
      { label: '게시 마감', value: dayFrom(11) },
      { label: '광고 활용 기간', value: '원문에 없음', missing: true },
    ],
    original: `안녕하세요, 그린데이 선케어 마케팅팀입니다. 겨울 선케어 캠페인으로 릴스 1편과 스토리 1편을 제안드려요. 원고료는 50만 원이고 ${dayFrom(11)}까지 게시 부탁드립니다. 오늘 중으로 가능 여부를 알려 주세요.`,
    draft: `안녕하세요, 제안 감사합니다. 릴스 1편과 스토리 1편 기준 원고료는 80만 원이고, ${dayFrom(11)} 게시는 가능합니다. 영상의 광고 활용 기간도 알려 주시면 조건을 정리해 드릴게요.`,
  },
  {
    id: 'harudam',
    brand: '하루담 티',
    stage: '제안',
    fee: '제품 제공',
    work: '체험단 방문 1회',
    source: '체험단 URL',
    status: '조건 확인 중',
    due: `방문 ${dayFrom(6)}`,
    conditions: [
      { label: '요구 콘텐츠', value: '피드 1' },
      { label: '원고료', value: '원문에 없음', missing: true },
      { label: '방문일', value: dayFrom(6) },
    ],
  },
  {
    id: 'monoroom',
    brand: '모노룸 리빙',
    stage: '협의',
    fee: '80만 원',
    work: '릴스 2',
    source: '전용 메일',
    status: '내일 12:00까지 답장',
    due: `게시 마감 ${dayFrom(18)}`,
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 2' },
      { label: '원고료', value: '80만 원 (내 단가 160만 원)' },
      { label: '게시 마감', value: dayFrom(18) },
      { label: '광고 활용 기간', value: '3개월' },
    ],
    original: '릴스 2편에 80만 원으로 진행할 수 있을까요? 영상은 저희 광고에도 3개월 동안 쓰려고 합니다.',
    draft:
      '제안해 주신 조건 확인했습니다. 릴스 2편과 광고 활용 3개월을 포함하면 160만 원이 제 단가예요. 예산이 정해져 있다면 릴스 1편으로 줄여 80만 원에 진행하는 방법도 있습니다.',
  },
  {
    id: 'dailyfit',
    brand: '데일리핏',
    stage: '제작',
    fee: '60만 원',
    work: '릴스 1',
    source: '내 제안 폼',
    status: '편집할 차례',
    due: `게시 마감 ${dayFrom(1)}`,
    conditions: [
      { label: '요구 콘텐츠', value: '릴스 1' },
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
    work: '스토리 3',
    source: '체험단 URL',
    status: '사진 6장 골라 둠',
    due: `게시 마감 ${dayFrom(3)}`,
    conditions: [
      { label: '요구 콘텐츠', value: '스토리 3' },
      { label: '필수 멘션', value: '@cafe_ondo' },
      { label: '게시 마감', value: dayFrom(3) },
    ],
  },
  {
    id: 'lumi',
    brand: '루미 코스메틱',
    stage: '게시',
    fee: '120만 원',
    work: '릴스 1, 피드 1',
    source: 'Outlook',
    status: '7일 보고서 준비됨',
    due: `입금 예정 ${dayFrom(7)}`,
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
    work: '피드 1',
    source: '내 제안 폼',
    status: '입금 확인',
    due: `${dayFrom(-5)} 입금`,
    conditions: [
      { label: '원고료', value: '30만 원' },
      { label: '원천징수 3.3%', value: '9,900원' },
      { label: '받은 금액', value: '290,100원' },
    ],
  },
];

export const dealOf = (id: string | null) => DEALS.find((deal) => deal.id === id) ?? null;

export const SCHEDULE = [
  { day: dayFrom(1), text: '데일리핏 릴스 게시' },
  { day: dayFrom(3), text: '카페 온도 스토리 마감' },
  { day: dayFrom(6), text: '하루담 티 방문' },
];

export const SORTED_BY_AI = [
  { title: '새 협찬 제안 2건을 딜 카드로 만들었어요', sub: '그린데이 선케어, 하루담 티' },
  { title: '사칭 의심 3건을 따로 모았어요', sub: '지우거나 차단하지 않았어요' },
  { title: '루미 코스메틱 7일 보고서를 만들었어요', sub: '보낼 지표를 고르면 링크가 생겨요' },
];

export const KINDS = ['질문', '칭찬', '불만', '스팸'] as const;
export type Kind = (typeof KINDS)[number];
export type Message = {
  id: string;
  kind: Kind;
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

export const TOPICS = ['신발장 정리 전후 비교', '냉장고 칸 나누기', '책상 위 선 정리'];

// 일별 조회수(만). 마지막 값이 오늘이다
export const VIEWS = {
  instagram: [8.1, 9.0, 9.6, 10.7, 11.4, 13.9, 19.7],
  youtube: [6.2, 6.5, 6.4, 6.8, 7.0, 7.2, 7.0],
  tiktok: [2.6, 2.9, 3.1, 3.0, 3.3, 3.4, 3.6],
};
