import groups from './licenses.json';

export type License = { names: string[]; license: string; text: string };

// scripts/make-licenses.mjs가 만든 목록
export const LICENSES: { title: string; items: License[] }[] = groups;

export const nameOf = ({ names }: License) => (names.length > 1 ? `${names[0]} 외 ${names.length - 1}개` : names[0]);

// 이보다 긴 줄은 원문이 폭에 맞춰 자른 줄로 본다
const WRAPPED = 50;
const STARTS = /^\s*([-*•=]|\d+[.)]|\(?[a-z0-9]{1,3}\)|copyright\b)/i;

// 글자로 그린 구분선
export const RULE = /^[#\s]*[-=]{5,}\s*$/;

// 원문이 폭에 맞춰 자른 줄을 이어 문단으로 만든다. 구분선만 빼고 글은 바꾸지 않는다
export function paragraphs(text: string): string[] {
  const out: string[] = [];
  let last = '';
  for (const line of text.split(/\r?\n/)) {
    const words = RULE.test(line) ? '' : line.trim();
    if (words && last.length >= WRAPPED && !STARTS.test(line)) out[out.length - 1] += ` ${words}`;
    else if (words) out.push(words);
    last = words;
  }
  return out;
}
