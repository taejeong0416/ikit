import type { Guide } from '../data/guide';
import { captionCenter } from './caption';
import type { History } from './history';
import { wordsOf } from './labels';
import {
  captionAt,
  captionRanges,
  clipIndexAt,
  clipLength,
  deleteCaption,
  deleteClip,
  editCaption,
  MIN_CLIP_SECONDS,
  placeClip,
  RATIO_SIZE,
  trimClip,
  type Caption,
  type Project,
  type Ratio,
  type Selection,
} from './project';

// 번호는 요청을 보낼 때의 차례이고 1부터 센다. relay/prompt.mjs와 형식을 맞춘다
export type ChatEdit = {
  do: 'set_length' | 'move_cut' | 'delete_cut' | 'set_text' | 'emphasize' | 'move_caption' | 'delete_caption';
  cut?: number;
  // move_caption에서 0이면 모든 자막
  caption?: number;
  seconds?: number;
  edge?: 'start' | 'end';
  to?: number;
  text?: string;
  words?: string[];
  by?: number;
};
export type Choices = { caption: number; texts: string[] };
export type Answer = { reply: string; edits: ChatEdit[]; choices: Choices | null };

// 중간 크기 자막 한 줄의 높이
const LINE_HEIGHT = 80;
const heightOf = ({ position }: Caption, ratio: Ratio) => captionCenter(position, LINE_HEIGHT, RATIO_SIZE[ratio].height);
const round = (value: number) => Math.round(value * 100) / 100;

// 영상에 나오는 차례대로 센 자막
export const captionIds = (project: Project) => captionRanges(project).map((range) => range.id);

export function targetOf(project: Project, selection: Selection): { cut: number } | { caption: number } | null {
  if (selection?.type === 'clip') return { cut: project.clips.findIndex((c) => c.id === selection.id) + 1 };
  if (selection?.type === 'caption') return { caption: captionIds(project).indexOf(selection.id) + 1 };
  return null;
}

export function chatInput(project: Project, selection: Selection, time: number, guide: Guide | null) {
  const ids = captionIds(project);
  const here = captionAt(project, time);
  return {
    selected: targetOf(project, selection),
    now: { cut: clipIndexAt(project, time) + 1, caption: here ? ids.indexOf(here.id) + 1 : null },
    cuts: project.clips.map((clip, i) => {
      const { duration, kind } = project.media.find((m) => m.id === clip.mediaId)!;
      return { no: i + 1, kind, seconds: round(clipLength(clip)), maxSeconds: round((duration - clip.start) / clip.speed) };
    }),
    captions: ids.map((id, i) => {
      const caption = project.captions.find((c) => c.id === id)!;
      const words = wordsOf(caption.text);
      return {
        no: i + 1,
        cut: project.clips.findIndex((c) => c.id === caption.clipId) + 1,
        text: caption.text,
        emphasized: caption.marks.map((mark) => words[mark]),
        height: round(heightOf(caption, project.ratio)),
      };
    }),
    guide: guide && { phrases: guide.phrases, banned: guide.banned },
  };
}

// 할 수 없는 명령이면 null
function applyOne(project: Project, clipId: string | undefined, captions: string[], edit: ChatEdit): Project | null {
  const clip = project.clips.find((c) => c.id === clipId);
  const found = project.captions.filter((c) => captions.includes(c.id));
  const { seconds, to, text, words, by } = edit;
  if (edit.do === 'set_length') {
    if (!clip || seconds === undefined || seconds < MIN_CLIP_SECONDS) return null;
    const more = seconds - clipLength(clip);
    const next = trimClip(project, clip.id, edit.edge ?? 'end', edit.edge === 'start' ? -more : more);
    const made = clipLength(next.clips.find((c) => c.id === clip.id)!);
    return Math.abs(made - seconds) < 0.05 ? next : null;
  }
  if (edit.do === 'move_cut') {
    if (!clip || to === undefined || to < 1 || to > project.clips.length) return null;
    return placeClip(project, clip.id, to - 1);
  }
  if (edit.do === 'delete_cut') return clip && project.clips.length > 1 ? deleteClip(project, clip.id) : null;
  if (found.length === 0) return null;
  const [caption] = found;
  if (edit.do === 'set_text') return text?.trim() ? editCaption(project, caption.id, { text }) : null;
  if (edit.do === 'emphasize') {
    if (!words) return null;
    const marks = wordsOf(caption.text).flatMap((word, i) => (words.includes(word) ? [i] : []));
    return words.length > 0 && marks.length === 0 ? null : editCaption(project, caption.id, { marks });
  }
  if (edit.do === 'move_caption') {
    if (by === undefined) return null;
    return found.reduce(
      (next, c) => editCaption(next, c.id, { position: Math.min(0.95, Math.max(0.05, round(heightOf(c, project.ratio) + by))) }),
      project,
    );
  }
  return edit.do === 'delete_caption' ? deleteCaption(project, caption.id) : null;
}

// sent는 요청을 보낼 때의 릴스. 그 뒤에 손으로 바꾼 편집은 그대로 둔다
export function applyEdits(project: Project, sent: Project, edits: ChatEdit[]): { project: Project; missed: number } {
  const ids = captionIds(sent);
  let next = project;
  let missed = 0;
  for (const edit of edits) {
    const all = edit.do === 'move_caption' && edit.caption === 0;
    const captions = all ? ids : ids.slice((edit.caption ?? 0) - 1, edit.caption ?? 0);
    const made = applyOne(next, sent.clips[(edit.cut ?? 0) - 1]?.id, captions, edit);
    if (made) next = made;
    else missed += 1;
  }
  return { project: next, missed };
}

export function parseAnswer(value: unknown): Answer | null {
  const answer = value as Partial<Answer> | null;
  if (typeof answer?.reply !== 'string' || !Array.isArray(answer.edits)) return null;
  const texts = answer.choices?.texts?.filter((text) => typeof text === 'string' && text.trim() !== '') ?? [];
  const choices = answer.choices && texts.length > 0 ? { caption: answer.choices.caption, texts } : null;
  return { reply: answer.reply, edits: answer.edits, choices };
}

export const isUndone = (history: History<Project>, made: Project) =>
  history.present !== made && !history.past.includes(made);
