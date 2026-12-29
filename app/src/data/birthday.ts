// 숫자 여덟 자리로 적은 생년월일을 2000-01-31 모양으로 바꾼다. 없는 날짜와 미래면 null
export function birthdayOf(text: string, today: string): string | null {
  const [, y, m, d] = text.replace(/\D/g, '').match(/^(\d{4})(\d{2})(\d{2})$/) ?? [];
  if (!y) return null;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const birthday = `${y}-${m}-${d}`;
  const real = date.getUTCMonth() === Number(m) - 1 && date.getUTCDate() === Number(d);
  return real && birthday >= '1900-01-01' && birthday <= today ? birthday : null;
}

// 만 14세부터 가입할 수 있다. 서버의 profiles 표도 같은 나이를 확인한다
export const canJoin = (birthday: string, today: string) => `${Number(birthday.slice(0, 4)) + 14}${birthday.slice(4)}` <= today;

// 적는 동안 보이는 모양
export function birthdayText(text: string) {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6)].filter(Boolean).join('. ');
}
