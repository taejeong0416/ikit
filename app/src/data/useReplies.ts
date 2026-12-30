import { useCallback, useRef, useState } from 'react';

import type { Channel } from './channel';
import type { Message } from './example';
import { writeReplies, type Written } from './writer';

const NONE: Message[] = [];

// 댓글과 예시 제안에 단 답장의 상태. 실제로 보내지 않고, 앱을 다시 켜면 처음으로 돌아간다
export function useReplies(channel: Channel | null) {
  const messages = channel?.messages ?? NONE;
  const [sent, setSent] = useState<string[]>([]);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<Record<string, Written>>({});
  const [error, setError] = useState<string | null>(null);
  const writing = useRef<Message[] | null>(null);
  const send = useCallback((...ids: string[]) => setSent((old) => [...old, ...ids]), []);
  const edit = useCallback((id: string, text: string) => setEdited((old) => ({ ...old, [id]: text })), []);
  // 댓글을 나누고 답장을 쓰게 한다. 앱을 켠 동안 같은 댓글로는 한 번만 부른다
  const write = useCallback(async () => {
    if (!channel || messages.length === 0 || writing.current === messages) return;
    writing.current = messages;
    setError(null);
    const asked = await writeReplies(messages, channel.about, channel.posts.map(({ name }) => name));
    if ('answer' in asked) setAnswers((old) => ({ ...old, ...asked.answer }));
    // 그사이 댓글이 바뀌었으면 앞 댓글의 오류는 알리지 않는다
    else if (writing.current === messages) {
      writing.current = null;
      setError(asked.error);
    }
  }, [channel, messages]);
  const written = messages.every(({ id }) => answers[id]) ? answers : null;
  const textOf = (id: string) => edited[id] ?? answers[id]?.reply ?? '';
  const isSent = (id: string) => sent.includes(id);
  return {
    isSent,
    textOf,
    isEdited: (id: string) => edited[id] !== undefined,
    send,
    edit,
    written,
    error,
    write,
    // 아직 읽지 않았거나 보낼 답장이 남았는지
    left: written === null || messages.some(({ id }) => !isSent(id) && textOf(id) !== ''),
  };
}

export type Replies = ReturnType<typeof useReplies>;
