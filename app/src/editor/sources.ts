// 효과음, 스티커처럼 목록에서 골라 넣는 소스. tags는 이름 말고 찾을 때 쓰는 낱말
export type Findable = { label: string; group: string; tags?: readonly string[] };

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const FIRST = 0xac00;
const LAST = 0xd7a3;

// 한글 음절은 초성으로 바꾸고 나머지 글자는 그대로 둔다
export function initialsOf(text: string): string {
  return [...flat(text)]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code >= FIRST && code <= LAST ? INITIALS[Math.floor((code - FIRST) / 588)] : ch;
    })
    .join('');
}

const flat = (text: string) => text.toLowerCase().replace(/\s+/g, '');
const onlyInitials = (text: string) => [...text].every((ch) => INITIALS.includes(ch));

export function searchSources<T extends Findable>(items: readonly T[], query: string, group: string | null): T[] {
  const wanted = flat(query);
  return items.filter((item) => {
    if (group !== null && item.group !== group) return false;
    if (wanted === '') return true;
    const words = [item.label, ...(item.tags ?? [])].map(flat);
    if (words.some((word) => word.includes(wanted))) return true;
    return onlyInitials(wanted) && words.some((word) => initialsOf(word).includes(wanted));
  });
}
