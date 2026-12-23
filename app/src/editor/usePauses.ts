import { useEffect, useMemo, useState } from 'react';

import MediaTools from '../../modules/media-tools';
import { toFilePath } from '../video/composition';
import { isSpoken, type Pause } from './pauses';
import type { Project } from './project';
import { keptSpans, LEVEL_RATE, quietOf, restOf } from './silence';
import { reelFile } from './store';

// 소리가 있는 모든 컷에서 shortest초 넘게 쉬는 곳을 찾는다. 다 읽기 전에는 null이다
export function usePauses(project: Project, shortest: number): Pause[] | null {
  const { id, clips, media } = project;
  // 원본마다 한 번만 읽어서 컷을 자르거나 나눠도 다시 읽지 않는다
  const [levels, setLevels] = useState<Record<string, number[]>>({});
  const next = media.find((m) => !levels[m.id] && clips.some((clip) => clip.mediaId === m.id && isSpoken(project, clip)));

  useEffect(() => {
    if (!next) return;
    let closed = false;
    const save = (read: number[]) => !closed && setLevels((all) => ({ ...all, [next.id]: read }));
    MediaTools.readLevels(toFilePath(reelFile(id, next.file).uri), 0, next.duration, LEVEL_RATE).then(save, () => save([]));
    return () => {
      closed = true;
    };
  }, [id, next?.id]);

  return useMemo(() => {
    if (next) return null;
    return clips
      .filter((clip) => isSpoken({ ...project, clips, media }, clip))
      .map((clip) => ({ clip, cuts: restOf(clip, keptSpans(clip, quietOf(clip, levels[clip.mediaId]), shortest)) }))
      .filter(({ cuts }) => cuts.length > 0);
  }, [clips, media, levels, next, shortest]);
}
