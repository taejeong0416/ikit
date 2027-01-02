import { Directory, File, Paths } from 'expo-file-system';

import { CAPTION_DEFAULTS, CLIP_DEFAULTS, coverTime, NO_POST, sceneAt, totalDuration, type Project } from './project';

type Saved = { version: 1; updatedAt: number; project: Project };
export type ReelSummary = {
  id: string;
  name: string;
  dealId: string | null;
  duration: number;
  updatedAt: number;
  cover: string;
};

const FILE_NAME = 'reel.json';
const EMPTY = { dealId: null, ratio: '9:16', cover: null, overlays: [], sounds: [], checked: [], post: NO_POST } satisfies Partial<Project>;
const root = () => new Directory(Paths.document, 'reels');

export const reelDir = (id: string) => new Directory(root(), id);
export const reelFile = (id: string, name: string) => new File(reelDir(id), name);

export const serialize = (project: Project, updatedAt: number) =>
  JSON.stringify({ version: 1, updatedAt, project } satisfies Saved);

export function parse(text: string): Saved | null {
  try {
    const saved = JSON.parse(text) as Saved;
    if (saved.version !== 1 || saved.project.clips.length === 0) return null;
    const { project } = saved;
    // 나중에 생긴 항목이 없는 릴스도 읽는다
    return {
      ...saved,
      project: {
        ...EMPTY,
        ...project,
        media: project.media.map((m) => ({ ...m, kind: m.kind ?? 'video' })),
        clips: project.clips.map((c) => ({ ...CLIP_DEFAULTS, ...c })),
        overlays: (project.overlays ?? []).map((o) => ({ ...o, loop: o.loop ?? 'none' })),
        captions: project.captions.map((c) => ({ ...CAPTION_DEFAULTS, ...c, marks: c.marks ?? [] })),
      },
    };
  } catch {
    return null;
  }
}

export function saveReel(project: Project) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = reelFile(project.id, 'next.json');
  next.create({ overwrite: true });
  next.writeSync(serialize(project, Date.now()));
  const current = reelFile(project.id, FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

function read(id: string): Saved | null {
  for (const name of [FILE_NAME, 'next.json']) {
    const file = reelFile(id, name);
    const saved = file.exists ? parse(file.textSync()) : null;
    if (saved) return saved;
  }
  return null;
}

export const loadReel = (id: string) => read(id)?.project ?? null;

export function listReels(): ReelSummary[] {
  if (!root().exists) return [];
  return root()
    .list()
    .flatMap((entry) => {
      const saved = entry instanceof Directory ? read(entry.name) : null;
      if (!saved) return [];
      const { project, updatedAt } = saved;
      return [
        {
          id: project.id,
          name: project.name,
          dealId: project.dealId,
          duration: totalDuration(project),
          updatedAt,
          cover: reelFile(project.id, sceneAt(project, coverTime(project))).uri,
        },
      ];
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function deleteReel(id: string) {
  const dir = reelDir(id);
  if (dir.exists) dir.delete();
}
