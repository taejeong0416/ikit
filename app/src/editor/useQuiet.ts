import { useEffect, useState } from 'react';

import MediaTools from '../../modules/media-tools';
import { toFilePath } from '../video/composition';
import type { Clip, Project } from './project';
import { keptSpans, LEVEL_RATE, PAUSES, quietSpans, type Span } from './silence';
import { reelFile } from './store';
import { isSpoken, type Pause } from './steps';

// 자막이 있는 컷에서 말이 쉬는 곳을 찾는다. 자막이 없거나 다 읽기 전에는 null이다
export function useQuiet(project: Project): Pause[] | null {
  const [found, setFound] = useState<Record<string, Span[]>>({});
  const clips = project.clips.filter(
    (clip) => isSpoken(project, clip) && project.captions.some((caption) => caption.clipId === clip.id),
  );
  const keyOf = (clip: Clip) => `${clip.mediaId}:${clip.start}:${clip.end}`;
  const next = clips.find((clip) => !found[keyOf(clip)]);
  const key = next && keyOf(next);

  useEffect(() => {
    if (!next || !key) return;
    let closed = false;
    const { file } = project.media.find((m) => m.id === next.mediaId)!;
    const save = (spans: Span[]) => !closed && setFound((all) => ({ ...all, [key]: spans }));
    MediaTools.readLevels(toFilePath(reelFile(project.id, file).uri), next.start, next.end, LEVEL_RATE).then(
      (levels) => save(quietSpans(levels, next.start)),
      () => save([]),
    );
    return () => {
      closed = true;
    };
    // key가 컷의 구간을 모두 담는다
  }, [key, project.id]);

  if (next || clips.length === 0) return null;
  return clips.map((clip) => ({ clip, kept: keptSpans(clip, found[keyOf(clip)], PAUSES[1]) }));
}
