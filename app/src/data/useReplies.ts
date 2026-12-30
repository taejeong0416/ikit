import { useCallback, useRef, useState } from 'react';

import type { Channel } from './channel';
import type { Message } from './example';
import type { Asked } from './relay';
import { writeReplies, type Written } from './writer';

const NONE: Message[] = [];
// 댓글이 많으면 답이 오래 걸려 나눠 부탁한다
const AT_ONCE = 20;

// 아직 부탁하지 않은 댓글의 답장만 쓰게 한다. asked는 부탁한 댓글의 id이고, 실패하면 다시 뺀다
// 답이 오는 대로 onWritten에 넘기고, 받지 못한 이유가 있으면 돌려준다
export async function writeNew(
  messages: Message[],
  asked: Set<string>,
  ask: (messages: Message[]) => Promise<Asked<Record<string, Written>>>,
  onWritten: (written: Record<string, Written>) => void,
): Promise<string | null> {
  const fresh = messages.filter(({ id }) => !asked.has(id));
  fresh.forEach(({ id }) => asked.add(id));
  for (let i = 0; i < fresh.length; i += AT_ONCE) {
    const got = await ask(fresh.slice(i, i + AT_ONCE));
    if ('error' in got) {
      fresh.slice(i).forEach(({ id }) => asked.delete(id));
      return got.error;
    }
    onWritten(got.answer);
  }
  return null;
}

// 댓글과 예시 제안에 단 답장의 상태. 실제로 보내지 않고, 앱을 다시 켜면 처음으로 돌아간다
export function useReplies(channel: Channel | null) {
  const messages = channel?.messages ?? NONE;
  const [sent, setSent] = useState<string[]>([]);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, Written>>({});
  const [error, setError] = useState<string | null>(null);
  const asked = useRef(new Set<string>());
  const send = useCallback((...ids: string[]) => setSent((old) => [...old, ...ids]), []);
  const edit = useCallback((id: string, text: string) => setEdited((old) => ({ ...old, [id]: text })), []);
  // 댓글을 나누고 답장을 쓰게 한다. 앱을 켠 동안 같은 댓글로는 한 번만 부른다
  const write = useCallback(async () => {
    if (!channel || messages.every(({ id }) => asked.current.has(id))) return;
    setError(null);
    const names = channel.posts.map(({ name }) => name);
    const failed = await writeNew(
      messages,
      asked.current,
      (some) => writeReplies(some, channel.about, names),
      (written) => setAnswers((old) => ({ ...old, ...written })),
    );
    if (failed) setError(failed);
  }, [channel, messages]);
  const waiting = messages.filter(({ id }) => !answers[id]);
  const textOf = (id: string) => edited[id] ?? answers[id]?.reply ?? '';
  const isSent = (id: string) => sent.includes(id);
  return {
    isSent,
    textOf,
    isEdited: (id: string) => edited[id] !== undefined,
    send,
    edit,
    // 댓글 id마다 있는 답장. 아직 쓰지 못한 댓글은 없다
    written: answers,
    waiting,
    error,
    write,
    // 아직 읽지 않았거나 보낼 답장이 남았는지
    left: waiting.length > 0 || messages.some(({ id }) => !isSent(id) && textOf(id) !== ''),
  };
}

export type Replies = ReturnType<typeof useReplies>;
