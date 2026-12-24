import { captionRanges, type Project } from '../editor/project';
import { textOr } from './deals';
import type { Deal, Message } from './example';
import { askRelay } from './relay';

// before는 앞에서 쓴 캡션. 다시 쓰게 할 때 넣는다
export function captionInput(project: Project, deal: Deal | null, before: string) {
  return {
    name: project.name,
    captions: captionRanges(project).map(({ id }) => project.captions.find((one) => one.id === id)!.text),
    deal: deal && {
      brand: deal.brand,
      work: deal.work,
      facts: deal.facts,
      phrases: deal.reelGuide?.phrases ?? [],
      banned: deal.reelGuide?.banned ?? [],
    },
    before: before || undefined,
  };
}
export const parseCaption = (value: unknown) => textOr((value as { caption?: unknown } | null)?.caption);

export const writeCaption = (project: Project, deal: Deal | null, before: string) =>
  askRelay('caption', captionInput(project, deal, before), parseCaption);

const KINDS = ['질문', '칭찬', '불만', '스팸'] as const;
// 댓글의 종류와 AI가 쓴 답장. 답장이 없으면 note에 이유를 적는다
export type Written = { kind: (typeof KINDS)[number]; reply: string; note: string };

export function parseReplies(messages: Message[], value: unknown): Record<string, Written> | null {
  const found = (value as { replies?: unknown } | null)?.replies;
  if (!Array.isArray(found)) return null;
  return Object.fromEntries(
    messages.map(({ id }) => {
      const one = found.find((reply) => reply?.id === id);
      const kind = KINDS.find((name) => name === one?.kind) ?? '질문';
      const reply = kind === '스팸' ? '' : (textOr(one?.reply) ?? '');
      return [id, { kind, reply, note: reply ? '' : (textOr(one?.note) ?? '답장을 쓰지 못했어요.') }];
    }),
  );
}

export const writeReplies = (messages: Message[], about: string[], posts: string[]) =>
  askRelay(
    'replies',
    { comments: messages.map(({ id, name, text }) => ({ id, name, text })), about, posts },
    (value) => parseReplies(messages, value),
  );
