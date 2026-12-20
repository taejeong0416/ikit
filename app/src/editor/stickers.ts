// 100x100 칸에 그린 도형. weight가 있으면 선으로, 없으면 채워서 그린다
export type Sticker = { name: string; label: string; path: string; weight?: number };

const burst = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 === 0 ? 47 : 37;
  const angle = (i * Math.PI) / 12;
  return `${i === 0 ? 'M' : 'L'}${(50 + r * Math.sin(angle)).toFixed(1)} ${(50 - r * Math.cos(angle)).toFixed(1)}`;
}).join(' ');

export const STICKERS: Sticker[] = [
  { name: 'arrow', label: '화살표', path: 'M12 26 C22 68 52 82 84 62 M62 52 L87 60 L76 84', weight: 9 },
  {
    name: 'ring',
    label: '동그라미',
    path: 'M70 14 C30 4 6 26 8 52 C10 84 52 96 78 80 C102 64 96 22 56 12',
    weight: 6,
  },
  { name: 'underline', label: '밑줄', path: 'M6 48 C30 38 66 38 94 45 M20 64 C40 57 62 57 82 61', weight: 8 },
  { name: 'lines', label: '강조선', path: 'M50 12 V44 M14 28 L34 54 M86 28 L66 54', weight: 9 },
  {
    name: 'heart',
    label: '하트',
    path: 'M50 90 C20 68 6 50 6 33 C6 19 17 10 29 10 C38 10 46 15 50 23 C54 15 62 10 71 10 C83 10 94 19 94 33 C94 50 80 68 50 90 Z',
  },
  { name: 'star', label: '별', path: 'M50 6 L62 37 L95 39 L69 60 L78 92 L50 74 L22 92 L31 60 L5 39 L38 37 Z' },
  {
    name: 'sparkle',
    label: '반짝임',
    path: 'M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z',
  },
  { name: 'burst', label: '딱지', path: `${burst} Z` },
  {
    name: 'bubble',
    label: '말풍선',
    path: 'M20 10 H80 A14 14 0 0 1 94 24 V58 A14 14 0 0 1 80 72 H48 L28 92 V72 H20 A14 14 0 0 1 6 58 V24 A14 14 0 0 1 20 10 Z',
  },
  { name: 'check', label: '체크', path: 'M12 54 L40 82 L90 20', weight: 13 },
  { name: 'cross', label: '엑스', path: 'M20 20 L80 80 M80 20 L20 80', weight: 13 },
];

export const stickerOf = (name: string) => STICKERS.find((sticker) => sticker.name === name)!;

export const EMOJIS = [
  ...['😀', '😂', '😍', '🥹', '😎', '🤔', '😱', '😭', '🥰', '😴', '🤩', '🫣'],
  ...['👍', '👏', '🙌', '🙏', '💪', '👀', '👇', '👉', '✌️', '🫶', '❤️', '🔥'],
  ...['✨', '⭐', '🎉', '💯', '✅', '❌', '❗', '❓', '💡', '📌', '🛒', '🎁'],
  ...['☕', '🍽️', '🍰', '🍜', '🌸', '🌈', '☀️', '🌙', '✈️', '🏠', '📷', '🎵'],
];
