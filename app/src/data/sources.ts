import { readJson, writeJson } from './storage';

export const REPLY_KINDS = ['문의', '수락', '거절', '협의', '입금 확인'] as const;
export type ReplyKind = (typeof REPLY_KINDS)[number];
export const KINDS = [...REPLY_KINDS, '일반 캡션', '협찬 캡션'] as const;
export type Kind = (typeof KINDS)[number];

// brand와 short는 어느 브랜드의 일인지 모르면 비어 있다
type Of = { dealId: string | null; brand: string; short: string };
// ai는 AI가 처음 쓴 글이고 직접 썼으면 비어 있다. asked는 고쳐 달라고 한 말이다
export type Sent = Of & { type: 'sent'; kind: Kind; reelId: string | null; ai: string; text: string; asked: string[] };
export type Said = { type: 'said'; about: 'fact' | 'rule' | 'ref'; text: string; link: string | null };
export type Dropped = Of & { type: 'dropped'; work: string; amount: number | null; why: string };
// late는 약속한 날보다 며칠 늦게 받았는지다
export type Paid = Of & { type: 'paid'; work: string; amount: number | null; on: string | null; late: number };
export type Fresh = Sent | Said | Dropped | Paid;

// 비서가 배우는 원본. 배우고 나서도 고치지 않는다
export type Source<T extends Fresh = Fresh> = T & { id: string; at: number };
// 원본을 보고 고칠 문서. 앱이 꺼져도 남는다
export type Job = { source: string; at: number; docs: string[] };
// list는 최신순이다
export type Shelf = { list: Source[]; jobs: Job[]; next: number };

export const MAX_SENT = 20;
const MAX_JOBS = 30;
const TEXT_CHARS = 2000;
const ASKED_CHARS = 100;

export const isSent = (one: Source): one is Source<Sent> => one.type === 'sent';
const squash = (text: string) => text.replace(/\s/g, '');
export const isSame = (a: string, b: string) => squash(a) === squash(b);
export const isEdited = ({ ai, text, asked }: Sent) => asked.length > 0 || !isSame(ai, text);

// 같은 글을 다시 보냈는지. 캡션은 릴스마다 하나다
const isAgain = (a: Sent, b: Sent) =>
  a.reelId !== null || b.reelId !== null
    ? a.reelId === b.reelId
    : a.dealId === b.dealId && a.brand === b.brand && (isSame(a.text, b.text) || (a.ai !== '' && isSame(a.ai, b.ai)));

// 이미 있는 글이면 id가 null이다. 같은 초안을 더 고쳐 보냈으면 마지막에 보낸 글만 남긴다
export function addSource(shelf: Shelf, fresh: Fresh, at: number): { shelf: Shelf; id: string | null } {
  const one =
    fresh.type === 'sent'
      ? { ...fresh, ai: fresh.ai.slice(0, TEXT_CHARS), text: fresh.text.slice(0, TEXT_CHARS), asked: fresh.asked.map((text) => text.slice(0, ASKED_CHARS)) }
      : fresh;
  if (one.type === 'sent' && squash(one.text) === '') return { shelf, id: null };
  const old = one.type === 'sent' ? shelf.list.find((other) => isSent(other) && isAgain(other, one)) : undefined;
  if (old && isSent(old) && one.type === 'sent' && isSame(old.text, one.text)) return { shelf, id: null };
  const id = old?.id ?? `s${shelf.next}`;
  const list = [{ ...one, id, at }, ...shelf.list.filter((other) => other !== old)];
  return { shelf: { ...shelf, list, next: old ? shelf.next : shelf.next + 1 }, id };
}

export const addJob = (shelf: Shelf, job: Job): Shelf =>
  job.docs.length === 0 ? shelf : { ...shelf, jobs: [...shelf.jobs.filter(({ source }) => source !== job.source), job].slice(-MAX_JOBS) };

export const dropSources = (shelf: Shelf, ids: string[]): Shelf => ({
  ...shelf,
  list: shelf.list.filter(({ id }) => !ids.includes(id)),
  jobs: shelf.jobs.filter(({ source }) => !ids.includes(source)),
});

// 지우는 협찬의 원본. 그 브랜드의 마지막 협찬이면 협찬을 넣기 전에 쓴 답장도 함께 고른다
export const sourcesOf = (shelf: Shelf, dealId: string, brand: string, isLast: boolean) =>
  shelf.list.flatMap((one) => ('dealId' in one && (one.dealId === dealId || (isLast && one.dealId === null && one.brand === brand)) ? [one.id] : []));

// 종류마다 최근 글만 남긴다. 위키의 근거인 글과 아직 배우지 않은 글은 지우지 않는다
export function sweepSources(shelf: Shelf, used: Set<string>): Shelf {
  const count = new Map<Kind, number>();
  const waiting = new Set(shelf.jobs.map(({ source }) => source));
  const list = shelf.list.filter((one) => {
    if (used.has(one.id) || waiting.has(one.id)) return true;
    if (one.type === 'said') return false;
    if (one.type !== 'sent') return true;
    count.set(one.kind, (count.get(one.kind) ?? 0) + 1);
    return count.get(one.kind)! <= MAX_SENT;
  });
  return list.length === shelf.list.length ? shelf : { ...shelf, list };
}

// 같은 종류로 보낸 글. 고쳐서 보낸 글을 앞에 둔다
export function sentOf(list: Source[], kind: Kind): Source<Sent>[] {
  const same = list.filter(isSent).filter((one) => one.kind === kind);
  return [...same.filter(isEdited), ...same.filter((one) => !isEdited(one))];
}

// 다른 일에 옮겨지지 않게 브랜드, 금액, 날짜를 가린다
export function mask(text: string, { brand, short }: Pick<Of, 'brand' | 'short'>) {
  const names = [brand, short].filter((name) => name.length > 1).sort((a, b) => b.length - a.length);
  return names
    .reduce((old, name) => old.replaceAll(name, '[브랜드]'), text)
    .replace(/\d[\d,.]*\s*[만천백]*\s*원|\d[\d,.]*\s*만(?!\s*(?:명|회|뷰|번))/g, '[금액]')
    .replace(/\d{1,2}월\s*\d{1,2}일|\d{4}-\d{2}-\d{2}/g, '[날짜]');
}

const isText = (value: unknown): value is string => typeof value === 'string';
const SHAPES: Record<Fresh['type'], (one: Record<string, unknown>) => boolean> = {
  sent: (one) => KINDS.some((kind) => kind === one.kind) && isText(one.ai) && isText(one.text) && Array.isArray(one.asked) && one.asked.every(isText),
  said: (one) => ['fact', 'rule', 'ref'].some((about) => about === one.about) && isText(one.text),
  dropped: (one) => isText(one.why) && isText(one.work),
  paid: (one) => isText(one.work) && typeof one.late === 'number',
};

export function parseShelf(value: unknown): Shelf {
  const saved = value as Partial<Shelf> | null;
  const list = (Array.isArray(saved?.list) ? saved.list : []).filter(
    (one) =>
      isText(one?.id) &&
      typeof one.at === 'number' &&
      Object.hasOwn(SHAPES, one.type) &&
      (one.type === 'said' || (isText(one.brand) && isText(one.short))) &&
      SHAPES[one.type](one),
  );
  const jobs = (Array.isArray(saved?.jobs) ? saved.jobs : []).filter(
    (job) => list.some(({ id }) => id === job?.source) && typeof job.at === 'number' && Array.isArray(job.docs) && job.docs.every(isText),
  );
  // 번호를 읽지 못했으면 남은 원본 다음부터 센다
  const top = Math.max(0, ...list.map(({ id }) => Number(id.slice(1)) || 0));
  return { list, jobs, next: Math.max(top + 1, Number(saved?.next) || 1) };
}

export const loadShelf = () => parseShelf(readJson('sources'));
export const saveShelf = (shelf: Shelf) => writeJson('sources', shelf);
