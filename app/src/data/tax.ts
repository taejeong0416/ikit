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

// 만 원으로 적은 금액을 원까지만 남긴다. 소수를 더하면 99.89999999999999처럼 나온다
export const roundMan = (amount: number) => Math.round(amount * 10000) / 10000;
// 만 원으로 적은 금액을 화면에 적는 말
export function feeText(amount: number) {
  const won = Math.round(amount * 10000);
  const eok = Math.floor(won / 1e8);
  const man = (won - eok * 1e8) / 10000;
  const text = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  return [...(eok > 0 ? [`${text(eok)}억`] : []), ...(man > 0 || eok === 0 ? [`${text(man)}만`] : [])].join(' ') + ' 원';
}
// 금액 칸에 적은 글을 만 원으로 읽는다. 읽을 수 없거나 0이면 null이다
export function readFee(text: string) {
  const found = text.replace(/,/g, '').match(/\d+(\.\d*)?|\.\d+/);
  return (found && roundMan(Number(found[0]))) || null;
}

export const wonText = (won: number) => `${won.toLocaleString('ko-KR')}원`;
