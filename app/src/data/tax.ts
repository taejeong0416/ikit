// 사업자등록이 없는 사람에게 돈을 주는 쪽이 미리 떼는 세금. 지방소득세를 더한 비율이고 근거는 wiki/04-법률과-규제.md에 있다
const rateOf = (paidOn: Date) => (paidOn.getFullYear() >= 2027 ? 2 : 3);
export const rateText = (paidOn: Date) => (rateOf(paidOn) === 2 ? '2.2%' : '3.3%');

// 10원 아래는 떼지 않는다
const cut = (won: number) => Math.floor(won / 10) * 10;

// 만 원으로 적은 금액에서 세금을 떼고 실제로 들어오는 원
export function afterTax(amount: number, paidOn: Date) {
  const won = Math.round(amount * 10000);
  const tax = cut((won * rateOf(paidOn)) / 100);
  return won - tax - cut(tax / 10);
}

export const wonText = (won: number) => `${won.toLocaleString('ko-KR')}원`;
