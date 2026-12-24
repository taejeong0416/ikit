import { useCallback, useRef, useState } from 'react';

import { ABOUT_ME, MESSAGES, POSTS } from './example';
import { writeReplies, type Written } from './writer';

// 예시 댓글과 제안에 단 답장의 상태. 실제로 보내지 않고, 앱을 다시 켜면 처음으로 돌아간다
export function useReplies() {
  const [sent, setSent] = useState<string[]>([]);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [written, setWritten] = useState<Record<string, Written> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const writing = useRef(false);
  const send = useCallback((...ids: string[]) => setSent((old) => [...old, ...ids]), []);
  const edit = useCallback((id: string, text: string) => setEdited((old) => ({ ...old, [id]: text })), []);
  // 댓글을 나누고 답장을 쓰게 한다. 앱을 켠 동안 한 번만 부른다
  const write = useCallback(async () => {
    if (writing.current) return;
    writing.current = true;
    setError(null);
    const asked = await writeReplies(MESSAGES, ABOUT_ME, POSTS.map(({ name }) => name));
    if ('error' in asked) {
      writing.current = false;
      setError(asked.error);
    } else setWritten(asked.answer);
  }, []);
  const textOf = (id: string) => edited[id] ?? written?.[id]?.reply ?? '';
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
    left: written === null || MESSAGES.some(({ id }) => !isSent(id) && textOf(id) !== ''),
  };
}

export type Replies = ReturnType<typeof useReplies>;
