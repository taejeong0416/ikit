import { textOr } from './deals';
import { dayKey } from './plans';
import { isEdited, isSent, KINDS, mask, sentOf, type Dropped, type Job, type Kind, type Paid, type Said, type Sent, type Source } from './sources';
import { readJson, writeJson } from './storage';
import { formatDay } from '../editor/timeline';
import { feeText } from './tax';

// 비서가 정리하고 크리에이터가 고치는 문서
export type DocId = 'me' | 'rules' | 'refs' | `habit:${Kind}` | `brand:${string}`;
// 문서의 한 줄. from은 근거가 된 원본이고, 크리에이터가 적었으면 비어 있다
export type Note = {
  id: string;
  text: string;
  from: string[];
  at: number;
  by: 'ai' | 'me';
  link?: string;
  // 앱이 아는 사실이라 AI에 고치게 하지 않는 줄
  fact?: true;
};
export type Change = { id: string; doc: DocId; at: number; by: 'ai' | 'me'; source: string | null; before: Note | null; after: Note | null; index: number };
// 지우거나 되돌린 줄의 근거. 같은 문서에 다시 쓰지 않는다
type Gone = { doc: DocId; from: string[]; change: string };
export type Wiki = {
  docs: Partial<Record<DocId, Note[]>>;
  // 최신순
  changes: Change[];
  gone: Gone[];
  next: number;
  // 마지막에 끝낸 일. 저장하다가 꺼졌을 때 같은 일을 두 번 하지 않는다
  last: string | null;
};
export type Edit = { do: 'add' | 'replace' | 'remove'; doc: string; line?: string; text?: string; from: string[] };

export const NOTE_CHARS = 100;
const MAX_CHANGES = 50;
const MAX_GONE = 200;
const CHANGE_DAYS = 30;
const MAX_EDITS = 5;
// 글 버릇은 보낸 글 두 개에서 나온 것만 적는다
const HABIT_FROM = 2;
const OTHERS = 3;
const SENT_REFS = 10;
const PAST = 2;

export const habitOf = (kind: Kind): DocId => `habit:${kind}`;
export const brandOf = (brand: string): DocId => `brand:${brand}`;
const kindIn = (doc: DocId) => KINDS.find((kind) => habitOf(kind) === doc);
export function nameOf(doc: DocId) {
  if (doc === 'me') return '나에 대해';
  if (doc === 'rules') return '협찬 기준';
  if (doc === 'refs') return '레퍼런스';
  const kind = kindIn(doc);
  if (!kind) return doc.slice('brand:'.length);
  return kind.endsWith('캡션') ? kind : `${kind} 답장`;
}
export const maxOf = (doc: DocId) => (doc === 'refs' ? 30 : doc === 'me' || doc === 'rules' ? 15 : kindIn(doc) ? 8 : 10);

export const notesOf = (wiki: Wiki, doc: DocId): Note[] => wiki.docs[doc] ?? [];
export const docsOf = (wiki: Wiki) => Object.keys(wiki.docs) as DocId[];
// 근거로 쓰고 있는 원본. 되돌릴 수 있는 줄의 근거도 남긴다
export const usedSources = (wiki: Wiki) =>
  new Set([
    ...docsOf(wiki).flatMap((doc) => notesOf(wiki, doc).flatMap(({ from }) => from)),
    ...wiki.changes.flatMap(({ source, before, after }) => [...(source ? [source] : []), ...(before?.from ?? []), ...(after?.from ?? [])]),
  ]);

const withDoc = (wiki: Wiki, doc: DocId, notes: Note[]): Wiki => {
  const { [doc]: _old, ...rest } = wiki.docs;
  return { ...wiki, docs: notes.length > 0 ? { ...rest, [doc]: notes } : rest };
};
const goneIn = (wiki: Wiki, doc: DocId) => new Set(wiki.gone.filter((one) => one.doc === doc).flatMap(({ from }) => from));
const isSameText = (a: string, b: string) => a.replace(/[\s.!?]/g, '') === b.replace(/[\s.!?]/g, '');

type Put = { doc: DocId; id: string | null; note: Omit<Note, 'id' | 'at' | 'by'> | null; by: 'ai' | 'me'; source: string | null; at: number };

// 한 줄을 더하거나 바꾸거나 지우고 기록한다. 자리가 없거나 이미 있는 줄이면 null이다
function put(wiki: Wiki, { doc, id, note, by, source, at }: Put): Wiki | null {
  const notes = notesOf(wiki, doc);
  const index = id === null ? notes.length : notes.findIndex((one) => one.id === id);
  if (index < 0) return null;
  const before = notes[index] ?? null;
  const after = note && { ...note, id: id ?? `m${wiki.next}`, at, by };
  if (after && notes.some((one) => one !== before && isSameText(one.text, after.text))) return null;
  if (id === null && notes.length >= maxOf(doc)) {
    // 비서가 적은 가장 오래된 줄을 뺀다. 크리에이터가 적은 줄은 밀어내지 않는다
    const old = notes.filter((one) => one.by === 'ai').sort((a, b) => a.at - b.at)[0];
    const room = old && put(wiki, { doc, id: old.id, note: null, by: 'ai', source, at });
    return room ? put(room, { doc, id, note, by, source, at }) : null;
  }
  const next = notes.toSpliced(index, before ? 1 : 0, ...(after ? [after] : []));
  const change: Change = { id: `c${wiki.next + 1}`, doc, at, by, source, before, after, index };
  return { ...withDoc(wiki, doc, next), changes: [change, ...wiki.changes].slice(0, MAX_CHANGES), next: wiki.next + 2 };
}

const bury = (wiki: Wiki, doc: DocId, from: string[], change: string): Wiki =>
  from.length === 0 ? wiki : { ...wiki, gone: [...wiki.gone, { doc, from, change }].slice(-MAX_GONE) };

// 크리에이터가 한 줄을 적거나 고치거나 지운다. id가 없으면 더하고, text가 비면 지운다
export function writeNote(wiki: Wiki, doc: DocId, id: string | null, text: string | null, at: number, link?: string): Wiki | null {
  const old = notesOf(wiki, doc).find((one) => one.id === id);
  const line = textOr(text?.replace(/\s+/g, ' '))?.slice(0, NOTE_CHARS);
  if (id === null ? !line : !old) return null;
  if (old && line === old.text && link === old.link) return wiki;
  const next = put(wiki, { doc, id, note: line ? { text: line, from: [], link, fact: old?.fact } : null, by: 'me', source: null, at });
  return next && bury(next, doc, old?.from ?? [], next.changes[0].id);
}
// 한 번에 적은 긴 글을 줄로 나눈다
export const linesIn = (text: string) =>
  text.split('\n').flatMap((line) => {
    const one = line.replace(/\s+/g, ' ').trim();
    const parts = one.length > NOTE_CHARS ? one.split(/(?<=[.!?]) /) : [one];
    return parts.flatMap((part) => part.match(new RegExp(`.{1,${NOTE_CHARS}}`, 'gu')) ?? []);
  });

// 그 뒤에 다시 바뀐 줄은 나중에 바뀐 것부터 되돌린다
export function canUndo(wiki: Wiki, { doc, before, after }: Change) {
  const now = notesOf(wiki, doc).find(({ id }) => id === (after ?? before)?.id);
  return after ? now !== undefined && now.text === after.text && now.by === after.by && now.at === after.at : now === undefined;
}
export function undo(wiki: Wiki, id: string): Wiki {
  const change = wiki.changes.find((one) => one.id === id);
  if (!change || !canUndo(wiki, change)) return wiki;
  const { doc, by, source, before, after, index } = change;
  const notes = notesOf(wiki, doc);
  const at = after ? notes.findIndex((one) => one.id === after.id) : index;
  const next = {
    ...withDoc(wiki, doc, notes.toSpliced(at, after ? 1 : 0, ...(before ? [before] : []))),
    changes: wiki.changes.filter((one) => one !== change),
  };
  if (by === 'me') return { ...next, gone: next.gone.filter((one) => one.change !== id) };
  const learned = (after?.from ?? []).filter((one) => !before?.from.includes(one));
  return bury(next, doc, learned.length > 0 ? learned : source ? [source] : [], id);
}

// 원본을 지울 때 그것만 근거로 한 줄과 기록을 함께 지운다
export function forget(wiki: Wiki, ids: string[]): Wiki {
  const lost = (note: Note | null) => note !== null && note.from.length > 0 && note.from.every((id) => ids.includes(id));
  const docs = docsOf(wiki).reduce(
    (old, doc) =>
      withDoc(
        old,
        doc,
        notesOf(old, doc)
          .filter((note) => !lost(note))
          .map((note) => (note.from.some((id) => ids.includes(id)) ? { ...note, from: note.from.filter((id) => !ids.includes(id)) } : note)),
      ),
    wiki,
  ).docs;
  const changes = wiki.changes.filter(({ source, before, after }) => !(source && ids.includes(source)) && !lost(before) && !lost(after));
  return { ...wiki, docs, changes };
}

// 브랜드 이름을 고쳤을 때 문서를 옮긴다
export function renameBrand(wiki: Wiki, from: string, to: string): Wiki {
  const [old, next] = [brandOf(from), brandOf(to)];
  const moved = [...notesOf(wiki, next), ...notesOf(wiki, old)];
  const rename = <T extends { doc: DocId }>(one: T): T => (one.doc === old ? { ...one, doc: next } : one);
  return { ...withDoc(withDoc(wiki, old, []), next, moved), changes: wiki.changes.map(rename), gone: wiki.gone.map(rename) };
}

export const sweepChanges = (wiki: Wiki, now: number): Wiki => {
  const changes = wiki.changes.filter(({ at }) => now - at < CHANGE_DAYS * 86400000);
  return changes.length === wiki.changes.length ? wiki : { ...wiki, changes };
};

const dayText = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일`;
};
const NO_REASON = '다른 이유예요';
// 앱이 아는 사실은 AI를 부르지 않고 적는다
export function factText(one: Dropped | Paid) {
  const work = one.work || '협찬';
  if (one.type === 'dropped') {
    const fee = one.amount === null ? '' : ` ${feeText(one.amount)}`;
    return `${work}${fee} 제안은 안 하기로 했어요${one.why === NO_REASON ? '' : `. 이유: ${one.why}`}`;
  }
  if (one.amount === null) return `${work}, 끝낸 협찬이에요`;
  const late = one.late > 0 ? `. 약속보다 ${one.late}일 늦었어요` : '';
  return `${work}, ${feeText(one.amount)}을 ${one.on ? `${dayText(one.on)}에 ` : ''}받았어요${late}`;
}
export const addFact = (wiki: Wiki, source: Source<Dropped | Paid>): Wiki =>
  put(wiki, {
    doc: brandOf(source.brand),
    id: null,
    note: { text: factText(source).slice(0, NOTE_CHARS), from: [source.id], fact: true },
    by: 'ai',
    source: source.id,
    at: source.at,
  }) ?? wiki;

const middle = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor((numbers.length - 1) / 2)];
const SIZE = /^보통 (\d+)자 안팎/;
// 고쳐서 보낸 글의 길이를 세어 적는다. 크리에이터가 고친 줄은 그대로 둔다
export function addSize(wiki: Wiki, list: Source[], kind: Kind, at: number): Wiki {
  const doc = habitOf(kind);
  const old = notesOf(wiki, doc).find(({ fact }) => fact);
  const gone = goneIn(wiki, doc);
  const some = sentOf(list, kind).filter((one) => isEdited(one) && !gone.has(one.id)).slice(0, 5);
  if (old?.by === 'me' || some.length < HABIT_FROM) return wiki;
  const chars = Math.max(10, Math.round(middle(some.map(({ text }) => text.length)) / 10) * 10);
  const tags = middle(some.map(({ text }) => text.match(/#(?!광고(?:\s|$))[^\s#]+/g)?.length ?? 0));
  const before = Number(old?.text.match(SIZE)?.[1] ?? 0);
  if (Math.abs(chars - before) <= before * 0.2) return wiki;
  const text = kind.endsWith('캡션') ? `보통 ${chars}자 안팎, 해시태그 ${tags}개로 써요` : `보통 ${chars}자 안팎으로 써요`;
  return put(wiki, { doc, id: old?.id ?? null, note: { text, from: some.map(({ id }) => id), fact: true }, by: 'ai', source: some[0].id, at }) ?? wiki;
}

// 원본을 보고 고칠 문서. brands는 하고 있는 협찬의 이름이다
export function docsFor(one: Sent | Said, brands: string[]): DocId[] {
  if (one.type === 'sent') return [...(isEdited(one) ? [habitOf(one.kind)] : []), ...(one.brand && !one.reelId ? [brandOf(one.brand)] : [])];
  if (one.about === 'rule') return ['rules'];
  if (one.about === 'ref') return ['refs'];
  const brand = brands.find((name) => one.text.includes(name));
  return [brand ? brandOf(brand) : 'me'];
}

const lineOf = ({ id, text }: Note) => `${id}: ${text}`;
// 짝이 될 다른 글이 없으면 글 버릇은 아직 배우지 않는다
const othersOf = (wiki: Wiki, list: Source[], one: Source, doc: DocId) => {
  const kind = kindIn(doc);
  const gone = goneIn(wiki, doc);
  return kind && isSent(one) ? sentOf(list, kind).filter((other) => other.id !== one.id && isEdited(other) && !gone.has(other.id)).slice(0, OTHERS) : [];
};
const letterIn = ({ id, ai, text, asked, brand, short }: Source<Sent>, hide: boolean) => {
  const cover = (value: string) => (hide ? mask(value, { brand, short }) : value).slice(0, 600);
  return { id, ai: cover(ai), sent: cover(text), asked: asked.map(cover) };
};

export type WikiInput = {
  today: string;
  docs: { doc: string; name: string; lines: string[]; mine: string[] }[];
  source: object;
  others: object[];
};
// 위키를 고치게 할 때 보내는 것. 받은 제안의 글은 넣지 않는다. 고칠 문서가 없으면 null이다
export function wikiInput(wiki: Wiki, list: Source[], { source, docs }: Pick<Job, 'source' | 'docs'>, now: Date): WikiInput | null {
  const one = list.find(({ id }) => id === source);
  if (!one || (one.type !== 'sent' && one.type !== 'said')) return null;
  const said = one.type === 'said';
  const open = (docs as DocId[]).filter((doc) => !goneIn(wiki, doc).has(source) && (!kindIn(doc) || othersOf(wiki, list, one, doc).length + 1 >= HABIT_FROM));
  if (open.length === 0) return null;
  return {
    today: dayKey(now),
    docs: open.map((doc) => {
      const notes = notesOf(wiki, doc).filter(({ fact, by }) => !fact || by === 'me');
      const free = notes.filter(({ by }) => said || by === 'ai');
      return { doc: doc.split(':')[0], name: nameOf(doc), lines: free.map(lineOf), mine: notes.filter((note) => !free.includes(note)).map(({ text }) => text) };
    }),
    source: isSent(one) ? { type: 'sent', kind: one.kind, brand: one.brand || undefined, ...letterIn(one, false) } : { type: 'said', id: one.id, said: one.text },
    others: open.flatMap((doc) => othersOf(wiki, list, one, doc)).map((other) => letterIn(other, true)),
  };
}

export function parseEdits(value: unknown): Edit[] | null {
  const found = (value as { edits?: unknown } | null)?.edits;
  if (!Array.isArray(found)) return null;
  return found.flatMap((one: Record<string, unknown> | null) => {
    const what = (['add', 'replace', 'remove'] as const).find((name) => name === one?.do);
    const from = Array.isArray(one?.from) ? one.from.filter((id): id is string => typeof id === 'string') : [];
    return what ? [{ do: what, doc: textOr(one?.doc) ?? '', line: textOr(one?.line) ?? undefined, text: textOr(one?.text)?.replace(/\s+/g, ' '), from }] : [];
  });
}

export const keyOf = ({ source, at }: Job) => `${source}@${at}`;

// AI가 고친 것을 검사해 맞는 것만 적용한다. seen은 AI에 보낸 때의 위키다
export function applyEdits(wiki: Wiki, seen: Wiki, list: Source[], job: Job, edits: Edit[], at: number): Wiki {
  const one = list.find(({ id }) => id === job.source);
  const done = { ...wiki, last: keyOf(job) };
  if (!one || (one.type !== 'sent' && one.type !== 'said')) return done;
  const said = one.type === 'said';
  return edits.slice(0, MAX_EDITS).reduce((now: Wiki, edit) => {
    const doc = (job.docs as DocId[]).find((id) => id.split(':')[0] === edit.doc);
    if (!doc || goneIn(now, doc).has(one.id)) return now;
    const old = edit.do === 'add' ? null : notesOf(now, doc).find(({ id }) => id === edit.line);
    // 없는 줄, 보낸 뒤에 바뀐 줄, 앱이 적은 사실은 고치지 않는다
    if (old === undefined) return now;
    if (old && (old.text !== notesOf(seen, doc).find(({ id }) => id === old.id)?.text || (old.by === 'me' ? !said : old.fact))) return now;
    const text = edit.do === 'remove' ? null : edit.text;
    if (text === undefined || (text !== null && text.length > NOTE_CHARS)) return now;
    let from = [one.id];
    if (kindIn(doc)) {
      const known = new Set([one.id, ...othersOf(now, list, one, doc).map(({ id }) => id)]);
      from = [...new Set(edit.from)].filter((id) => known.has(id));
      // 다른 브랜드의 글에도 쓰는 줄이라 이름과 금액이 든 것은 버린다
      const brands = list.flatMap((other) => ('brand' in other && known.has(other.id) ? [other] : []));
      if (from.length < HABIT_FROM || (text && brands.some((other) => mask(text, other) !== text))) return now;
    }
    if (text !== null && old && !said) from = [...new Set([...old.from, ...from])];
    const link = said && one.link ? one.link : old?.link;
    return put(now, { doc, id: old?.id ?? null, note: text === null ? null : { text, from, link }, by: 'ai', source: one.id, at }) ?? now;
  }, done);
}

// 부탁마다 고르는 것. kind는 쓸 글의 종류이고 글을 쓰지 않으면 null이다
export type Need = { kind?: Kind | null; brands?: string[]; rules?: boolean; refs?: boolean };
export type Me = {
  // 나에 대해
  self?: string[];
  rules?: string[];
  refs?: string[];
  habit?: string[];
  brands?: { brand: string; lines: string[] }[];
  sent?: { ai?: string; sent: string; asked?: string[] }[];
};

// AI에 함께 보낼 줄. 보낼 것이 없으면 undefined다
export function meFor(wiki: Wiki, list: Source[], { kind, brands = [], rules, refs }: Need): Me | undefined {
  const lines = (doc: DocId, max = Infinity) => {
    const notes = notesOf(wiki, doc).slice(-max).map(lineOf);
    return notes.length > 0 ? notes : undefined;
  };
  const known = brands.flatMap((brand) => {
    const some = lines(brandOf(brand));
    return some ? [{ brand, lines: some }] : [];
  });
  const past = kind ? sentOf(list, kind).slice(0, PAST) : [];
  const me: Me = {
    self: lines('me'),
    rules: rules ? lines('rules') : undefined,
    refs: refs ? lines('refs', SENT_REFS) : undefined,
    habit: kind ? lines(habitOf(kind)) : undefined,
    brands: known.length > 0 ? known : undefined,
    sent:
      past.length > 0
        ? past.map((one) => ({
            ai: one.ai && isEdited(one) ? mask(one.ai, one).slice(0, 300) : undefined,
            sent: mask(one.text, one).slice(0, 400),
            asked: one.asked.length > 0 ? one.asked.slice(0, 3).map((text) => mask(text, one)) : undefined,
          }))
        : undefined,
  };
  return Object.values(me).some((one) => one !== undefined) ? me : undefined;
}

// AI가 썼다고 적어 보낸 줄의 글. 보내지 않은 줄은 버린다
export function usedOf(me: Me | undefined, value: unknown): string[] {
  const { self = [], rules = [], refs = [], habit = [], brands = [] } = me ?? {};
  const lines = new Map([...self, ...rules, ...refs, ...habit, ...brands.flatMap((one) => one.lines)].map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 2)]));
  return Array.isArray(value) ? [...new Set(value)].flatMap((id) => lines.get(id as string) ?? []) : [];
}

const shorten = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);
// 문서의 줄 아래에 적는 근거
export function whyOf({ from, by, at }: Note, list: Source[]) {
  const day = formatDay(new Date(at));
  if (by === 'me') return `${day}, 직접 적었어요`;
  const some = from.flatMap((id) => list.find((one) => one.id === id) ?? []);
  const said = some.find((one) => one.type === 'said');
  if (said?.type === 'said') return `${day}, "${shorten(said.text)}"라고 말했어요`;
  const sent = some.filter(isSent);
  const names = [...new Set(sent.flatMap(({ brand }) => brand || []))];
  if (sent.length > 0) return `${day}, ${names.length > 0 ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` 등 ${names.length}곳` : ''}에 ` : ''}보낸 글 ${sent.length}개를 봤어요`;
  return some.length > 0 ? `${day}, 협찬 목록에서 가져왔어요` : day;
}

// 마이페이지에 적는 요약
export function summaryOf(wiki: Wiki) {
  const count = (doc: DocId) => notesOf(wiki, doc).length;
  const docs = docsOf(wiki);
  const parts = [
    ...(['me', 'rules', 'refs'] as const).map((doc) => [nameOf(doc), count(doc)] as const),
    ['글 버릇', docs.filter(kindIn).reduce((sum, doc) => sum + count(doc), 0)] as const,
    ['브랜드', docs.filter((doc) => doc.startsWith('brand:')).length] as const,
  ].filter(([, n]) => n > 0);
  return parts.length > 0 ? parts.map(([name, n]) => `${name} ${n}개`).join(', ') : '말투와 자주 묻는 것을 알려 주면 글이 나와 비슷해져요';
}

const isNote = (value: unknown): value is Note => {
  const one = value as Partial<Note> | null;
  return typeof one?.id === 'string' && textOr(one.text) !== null && Array.isArray(one.from) && typeof one.at === 'number' && (one.by === 'ai' || one.by === 'me');
};
const isDoc = (doc: unknown): doc is DocId => doc === 'me' || doc === 'rules' || doc === 'refs' || (typeof doc === 'string' && (kindIn(doc as DocId) !== undefined || /^brand:./.test(doc)));

export function parseWiki(value: unknown): Wiki {
  const saved = value as Partial<Wiki> | null;
  const docs = Object.fromEntries(
    Object.entries(saved?.docs ?? {}).flatMap(([doc, notes]) => {
      const some = isDoc(doc) && Array.isArray(notes) ? notes.filter(isNote) : [];
      return some.length > 0 ? [[doc, some]] : [];
    }),
  );
  const changes = (Array.isArray(saved?.changes) ? saved.changes : []).filter(
    (one) => typeof one?.id === 'string' && isDoc(one.doc) && typeof one.at === 'number' && [one.before, one.after].every((note) => note === null || isNote(note)) && (one.before ?? one.after) !== null,
  );
  const gone = (Array.isArray(saved?.gone) ? saved.gone : []).filter((one) => isDoc(one?.doc) && Array.isArray(one.from));
  const ids = [...Object.values(docs).flat(), ...changes].map(({ id }) => Number(id.slice(1)) || 0);
  return { docs, changes, gone, next: Math.max(0, ...ids, (Number(saved?.next) || 1) - 1) + 1, last: textOr(saved?.last) };
}

export const loadWiki = () => parseWiki(readJson('wiki'));
export const saveWiki = (wiki: Wiki) => writeJson('wiki', wiki);
