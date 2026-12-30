import { Directory, File, Paths } from 'expo-file-system';

import type { Media } from '../editor/project';
import { reelDir, reelFile, type ReelSummary } from '../editor/store';

export type Scene = { title: string; seconds: number; guide: string; line: string };
// 대본과 찍어 온 영상. 편집을 시작하면 같은 id의 릴스가 된다
// dealId는 대본을 쓴 협찬이고, 협찬과 관계없으면 null이다
export type Shoot = { id: string; name: string; updatedAt: number; scenes: Scene[]; media: Media[]; dealId: string | null };

const FILE_NAME = 'shoot.json';

export const createShoot = (id: string, name: string, scenes: Scene[], now = Date.now(), dealId: string | null = null): Shoot => ({
  id,
  name,
  updatedAt: now,
  scenes: scenes.map(({ title, seconds, guide, line }) => ({ title, seconds, guide, line })),
  media: [],
  dealId,
});

export const totalSeconds = (scenes: Scene[]) => scenes.reduce((sum, { seconds }) => sum + seconds, 0);

export const addMedia = (shoot: Shoot, media: Media[]): Shoot => ({ ...shoot, media: [...shoot.media, ...media] });
export const dropMedia = (shoot: Shoot, id: string): Shoot => ({ ...shoot, media: shoot.media.filter((m) => m.id !== id) });

export function parseShoot(text: string): Shoot | null {
  try {
    const shoot = JSON.parse(text) as Shoot;
    return typeof shoot.id === 'string' && Array.isArray(shoot.scenes) && Array.isArray(shoot.media) ? { ...shoot, dealId: shoot.dealId ?? null } : null;
  } catch {
    return null;
  }
}

export function saveShoot(shoot: Shoot) {
  reelDir(shoot.id).create({ intermediates: true, idempotent: true });
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = reelFile(shoot.id, 'shoot-next.json');
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(shoot));
  const current = reelFile(shoot.id, FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

export function listShoots(): Shoot[] {
  const root = new Directory(Paths.document, 'reels');
  if (!root.exists) return [];
  return root
    .list()
    .flatMap((entry) => {
      if (!(entry instanceof Directory)) return [];
      const file = [FILE_NAME, 'shoot-next.json'].map((name) => new File(entry, name)).find((one) => one.exists);
      const shoot = file ? parseShoot(file.textSync()) : null;
      return shoot ? [shoot] : [];
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

// 편집을 시작하면 대본만 지우고 영상은 릴스가 이어서 쓴다
export function closeShoot(id: string) {
  const file = reelFile(id, FILE_NAME);
  if (file.exists) file.delete();
}

export function deleteMedia(id: string, media: Media) {
  for (const name of new Set([media.file, ...media.thumbs])) {
    const file = reelFile(id, name);
    if (file.exists) file.delete();
  }
}

// 마감이 가까운 릴스를 앞에 두고, 마감이 없으면 최근에 고친 순서를 지킨다
export const orderReels = (reels: ReelSummary[], postIn: (dealId: string | null) => number | undefined) =>
  [...reels].sort((a, b) => {
    const [x, y] = [postIn(a.dealId) ?? Infinity, postIn(b.dealId) ?? Infinity];
    return x === y ? 0 : x - y;
  });
