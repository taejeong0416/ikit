import { dependencies } from '../../../package.json';
import { LICENSES, nameOf, paragraphs, RULE } from '../licenses';

// 빌드할 때만 쓰고 앱에 들어가지 않는다
const BUILD_ONLY = ['expo-build-properties'];
const GOOGLE = '@expo-google-fonts/';

const items = LICENSES.flatMap((group) => group.items);
const fonts = LICENSES.find(({ title }) => title === '글꼴')!.items;
const listed = new Set(items.flatMap(({ names }) => names));
const fontIds = new Set(fonts.flatMap(({ names }) => names.map((name) => name.toLowerCase().replaceAll(' ', '-'))));

test('앱에 넣은 패키지가 모두 목록에 있다. 실패하면 릴리스 빌드 뒤에 node scripts/make-licenses.mjs를 돌린다', () => {
  const missing = Object.keys(dependencies).filter((name) => {
    if (BUILD_ONLY.includes(name)) return false;
    return name.startsWith(GOOGLE) ? !fontIds.has(name.slice(GOOGLE.length)) : !listed.has(name);
  });
  expect(missing).toEqual([]);
});

test('편집기 글꼴 열세 가지에 저작권 표시와 OFL 본문이 있다', () => {
  expect(fonts.flatMap(({ names }) => names)).toHaveLength(13);
  for (const { text } of fonts) {
    expect(text).toMatch(/copyright/i);
    expect(text).toContain('SIL OPEN FONT LICENSE');
  }
});

test('모든 항목에 이름, 라이선스 이름, 본문이 있다', () => {
  for (const { names, license, text } of items) {
    expect(names.length).toBeGreaterThan(0);
    expect(license).toBeTruthy();
    expect(text.trim()).toBeTruthy();
  }
});

test('여럿을 묶은 줄에는 첫 이름과 나머지 개수를 적는다', () => {
  expect(nameOf({ names: ['a'], license: 'MIT', text: 'x' })).toBe('a');
  expect(nameOf({ names: ['a', 'b', 'c'], license: 'MIT', text: 'x' })).toBe('a 외 2개');
});

test('폭에 맞춰 자른 줄만 잇고, 구분선을 빼고는 글을 그대로 둔다', () => {
  const text = 'MIT License\n\nPermission is hereby granted, free of charge, to any person\nobtaining a copy\n\n1. first\n2. second';
  expect(paragraphs(text)).toEqual(['MIT License', 'Permission is hereby granted, free of charge, to any person obtaining a copy', '1. first', '2. second']);
  expect(paragraphs(`앞\n${'-'.repeat(60)}\n뒤`)).toEqual(['앞', '뒤']);
  const words = (value: string) => value.split(/\r?\n/).filter((line) => !RULE.test(line)).join(' ').split(/\s+/).filter(Boolean).join(' ');
  for (const item of items) expect(words(paragraphs(item.text).join('\n'))).toBe(words(item.text));
});
