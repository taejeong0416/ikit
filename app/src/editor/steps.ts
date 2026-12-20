import { checkGuide, type Guide } from '../data/guide';
import type { Mode } from './mode';
import type { Clip, Project } from './project';
import { keepSpans, savedBy, type Span } from './silence';

// 쉬는 곳을 뺀 나머지 구간
export type Pause = { clip: Clip; kept: Span[] };

export type Step = {
  key: string;
  title: string;
  note: string;
  // 이 일을 하는 화면
  mode: Mode;
  // 협찬 가이드에 있는 항목
  deal: boolean;
  // 앱이 확인한 항목은 직접 풀 수 없다
  found: boolean;
  done: boolean;
};

export const isSpoken = (project: Project, clip: Clip) =>
  !clip.muted && project.media.find((m) => m.id === clip.mediaId)!.kind === 'video';

// 편집 가이드의 항목. pauses가 null이면 쉬는 곳을 아직 찾지 못했다
export function stepsOf(project: Project, guide: Guide | undefined, pauses: Pause[] | null): Step[] {
  const steps: Omit<Step, 'done'>[] = [];
  const add = (step: Omit<Step, 'done' | 'deal'>, deal = false) => steps.push({ ...step, deal });

  if (guide) {
    const { phrases, banned } = checkGuide(guide, project);
    for (const text of guide.scenes) {
      add({ key: `scene:${text}`, title: text, note: '꼭 넣을 장면이에요', mode: 'home', found: false }, true);
    }
    for (const { text, found } of phrases) {
      const note = found ? '자막에 있어요' : '자막에 꼭 넣을 문구예요';
      add({ key: `phrase:${text}`, title: `"${text}" 문구 넣기`, note, mode: 'captions', found }, true);
    }
    const used = banned.filter((one) => one.found).map((one) => one.text);
    if (banned.length > 0) {
      const note = used.length > 0 ? `자막에 ${used.join(', ')} 표현이 있어요` : banned.map((one) => one.text).join(', ');
      add({ key: 'banned', title: '금지 표현 쓰지 않기', note, mode: 'captions', found: used.length === 0 }, true);
    }
  }
  if (project.clips.some((clip) => isSpoken(project, clip))) {
    const written = project.captions.length;
    const note = written > 0 ? `${written}줄을 넣었어요` : '영상의 말을 대신 받아써요';
    add({ key: 'caption', title: '자막 넣기', note, mode: 'captions', found: written > 0 });
    const { count, seconds } = savedOf(pauses ?? []);
    const waiting = written > 0 ? '쉬는 곳을 찾고 있어요' : '자막을 넣으면 찾아 드려요';
    const quiet = count > 0 ? `${count}군데, ${seconds.toFixed(1)}초 짧아져요` : '쉬는 곳이 없어요';
    add({
      key: 'silence',
      title: '말이 쉬는 곳 지우기',
      note: pauses === null ? waiting : quiet,
      mode: 'cut',
      found: pauses !== null && count === 0,
    });
  }
  const music = project.sounds.find((sound) => sound.kind === 'music');
  add({ key: 'music', title: '배경음악 넣기', note: music?.name ?? '영상 소리와 함께 나와요', mode: 'sound', found: !!music });
  const covered = project.cover !== null;
  add({ key: 'cover', title: '커버 고르기', note: covered ? '고른 장면이 있어요' : '지금은 첫 장면이에요', mode: 'screen', found: covered });
  if (guide) {
    add({ key: 'ad', title: '캡션 첫 줄에 #광고 적기', note: '게시할 때 적어요', mode: 'home', found: false }, true);
  }
  return steps.map((step) => ({ ...step, done: step.found || project.checked.includes(step.key) }));
}

export const toggleStep = (project: Project, key: string): Project => ({
  ...project,
  checked: project.checked.includes(key) ? project.checked.filter((one) => one !== key) : [...project.checked, key],
});

// 지우는 곳의 수와 줄어드는 시간을 모두 더한다
export const savedOf = (pauses: Pause[]) =>
  pauses
    .map(({ clip, kept }) => savedBy(clip, kept))
    .reduce((sum, one) => ({ count: sum.count + one.count, seconds: sum.seconds + one.seconds }), { count: 0, seconds: 0 });

export const cutPauses = (project: Project, pauses: Pause[]): Project =>
  pauses.reduce((next, { clip, kept }) => keepSpans(next, clip.id, kept), project);
