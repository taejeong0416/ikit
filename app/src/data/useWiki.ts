import { useEffect, useState } from 'react';

import type { SavedDeal } from './deals';
import { askRelay, isAsking, whenIdle } from './relay';
import { addJob, addSource, dropSources, loadShelf, saveShelf, sourcesOf, sweepSources, type Dropped, type Fresh, type Paid, type Said, type Sent, type Shelf } from './sources';
import { dayOf } from './plans';
import {
  addFact,
  addSize,
  applyEdits,
  docsFor,
  forget,
  keyOf,
  loadWiki,
  parseEdits,
  renameBrand,
  saveWiki,
  sweepChanges,
  undo,
  usedSources,
  wikiInput,
  type Wiki,
} from './wiki';

type Memory = { wiki: Wiki; shelf: Shelf };
const load = (): Memory => ({ wiki: loadWiki(), shelf: loadShelf() });
const listeners = new Set<() => void>();

// 저장하다가 꺼지면 끝낸 일을 위키가 알고 있도록 위키를 먼저 쓴다
function save(before: Memory, next: Memory) {
  if (next.wiki !== before.wiki) saveWiki(next.wiki);
  if (next.shelf !== before.shelf) saveShelf(next.shelf);
  listeners.forEach((run) => run());
}
export function changeWiki(change: (wiki: Wiki) => Wiki) {
  const now = load();
  save(now, { ...now, wiki: change(now.wiki) });
}
export const undoChange = (id: string) => changeWiki((wiki) => undo(wiki, id));

// 비서의 기억. 뒤에서 고치면 다시 읽는다
export function useWiki(): Memory {
  const [memory, setMemory] = useState(load);
  useEffect(() => {
    const read = () => setMemory(load());
    listeners.add(read);
    read();
    return () => {
      listeners.delete(read);
    };
  }, []);
  return memory;
}

// 보낸 글을 남기고, 길이는 바로 세어 적고, 나머지는 뒤에서 배운다
export function keepSent(sent: Sent, at = Date.now()) {
  const now = load();
  const { shelf, id } = addSource(now.shelf, sent, at);
  if (!id) return;
  save(now, { wiki: addSize(now.wiki, shelf.list, sent.kind, at), shelf: addJob(shelf, { source: id, at, docs: docsFor(sent, []) }) });
  runJobs();
}

// 대화에서 들은 말을 남기고 그 원본의 id를 돌려준다
export function keepSaid(said: Said, brands: string[], at = Date.now()): string {
  const now = load();
  const { shelf, id } = addSource(now.shelf, said, at);
  save(now, { ...now, shelf: addJob(shelf, { source: id!, at, docs: docsFor(said, brands) }) });
  runJobs();
  return id!;
}

// 원본과 그것만 근거로 한 줄을 지운다
const without = ({ wiki, shelf }: Memory, ids: string[]): Memory => (ids.length > 0 ? { wiki: forget(wiki, ids), shelf: dropSources(shelf, ids) } : { wiki, shelf });
export function forgetSources(ids: string[]) {
  const now = load();
  save(now, without(now, ids));
}

const lateDays = (due: string | null, on: string | null) => (due && on ? Math.max(0, Math.round((dayOf(on).getTime() - dayOf(due).getTime()) / 86400000)) : 0);
function factsOf(deal: SavedDeal, before: SavedDeal | undefined): (Dropped | Paid)[] {
  const { id: dealId, brand, short, work, amount, dropped, stage, payOn } = deal;
  const what = { dealId, brand, short, work, amount };
  if (dropped !== null) return [{ ...what, type: 'dropped', why: dropped }];
  if (stage !== '정산') return [];
  return [{ ...what, type: 'paid', on: payOn, late: before && before.stage !== '정산' ? lateDays(before.payOn, payOn) : 0 }];
}
const isSameFact = (a: Fresh, b: Fresh) =>
  a.type === 'dropped' && b.type === 'dropped'
    ? a.why === b.why && a.amount === b.amount && a.work === b.work
    : a.type === 'paid' && b.type === 'paid' && a.on === b.on && a.amount === b.amount && a.work === b.work;

// 협찬이 바뀌면 안 하기로 한 이유와 받은 돈을 AI 없이 맞추고, 지운 협찬의 원본을 지운다
export function followDeals(before: SavedDeal[], after: SavedDeal[], at = Date.now()) {
  const start = load();
  let now = start;
  for (const old of before) {
    const deal = after.find(({ id }) => id === old.id);
    if (!deal) now = without(now, sourcesOf(now.shelf, old.id, old.brand, !after.some(({ brand }) => brand === old.brand)));
    else if (deal.brand !== old.brand && !after.some(({ brand }) => brand === old.brand)) {
      const list = now.shelf.list.map((one) => ('brand' in one && one.brand === old.brand ? { ...one, brand: deal.brand, short: deal.short } : one));
      now = { wiki: renameBrand(now.wiki, old.brand, deal.brand), shelf: { ...now.shelf, list } };
    }
  }
  for (const deal of after) {
    const old = before.find(({ id }) => id === deal.id);
    if (old === deal) continue;
    const had = now.shelf.list.filter((one) => (one.type === 'dropped' || one.type === 'paid') && one.dealId === deal.id);
    const facts = factsOf(deal, old);
    if (had.length === facts.length && facts.every((fact) => had.some((one) => isSameFact(one, fact)))) continue;
    now = without(now, had.map(({ id }) => id));
    for (const fact of facts) {
      const late = had.find((one) => one.type === 'paid');
      const { shelf, id } = addSource(now.shelf, fact.type === 'paid' && late?.type === 'paid' ? { ...fact, late: late.late } : fact, at);
      const source = shelf.list.find((one) => one.id === id);
      now = { shelf, wiki: source && (source.type === 'dropped' || source.type === 'paid') ? addFact(now.wiki, source) : now.wiki };
    }
  }
  if (now !== start) save(start, now);
}

// 한 일을 끝낸다. 실패하면 false다
async function runJob(): Promise<boolean> {
  const seen = load();
  const job = seen.shelf.jobs[0];
  const input = seen.wiki.last === keyOf(job) ? null : wikiInput(seen.wiki, seen.shelf.list, job, new Date());
  const asked = input ? await askRelay('wiki', input, parseEdits) : { answer: [] };
  const now = load();
  // 그사이 원본이나 앱의 내용을 지웠으면 적지 않는다
  if (!now.shelf.jobs.some((one) => keyOf(one) === keyOf(job))) return true;
  const rest = now.shelf.jobs.filter((one) => keyOf(one) !== keyOf(job));
  if ('error' in asked) {
    // 한 가지 일이 뒤의 일을 막지 않게 끝으로 보낸다
    save(now, { ...now, shelf: { ...now.shelf, jobs: [...rest, job] } });
    return false;
  }
  const wiki = now.wiki.last === keyOf(job) ? now.wiki : applyEdits(now.wiki, seen.wiki, now.shelf.list, job, asked.answer, Date.now());
  save(now, { wiki, shelf: sweepSources({ ...now.shelf, jobs: rest }, usedSources(wiki)) });
  return true;
}

let running = false;
// 밀린 일을 하나씩 한다. 실패하면 멈추고, 다음 부탁이 끝났을 때나 앱을 다시 켰을 때 이어서 한다
export async function runJobs() {
  if (running) return;
  running = true;
  try {
    while (!isAsking() && loadShelf().jobs.length > 0) if (!(await runJob())) break;
  } finally {
    running = false;
  }
}
whenIdle(runJobs);

// 앱을 켤 때 오래된 기록을 지우고 밀린 일을 한다
export function startWiki() {
  const now = load();
  const wiki = sweepChanges(now.wiki, Date.now());
  const shelf = sweepSources(now.shelf, usedSources(wiki));
  if (wiki !== now.wiki || shelf !== now.shelf) save(now, { wiki, shelf });
  runJobs();
}
