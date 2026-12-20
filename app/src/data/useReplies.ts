import { useCallback, useState } from 'react';

// 예시 답장의 상태. 실제로 보내지 않고, 앱을 다시 켜면 처음으로 돌아간다
export function useReplies() {
  const [sent, setSent] = useState<string[]>([]);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const send = useCallback((...ids: string[]) => setSent((old) => [...old, ...ids]), []);
  const edit = useCallback((id: string, text: string) => setEdited((old) => ({ ...old, [id]: text })), []);
  return {
    isSent: (id: string) => sent.includes(id),
    // 고친 답장이 있으면 그것을, 없으면 AI가 쓴 초안을 쓴다
    textOf: (id: string, draft = '') => edited[id] ?? draft,
    isEdited: (id: string) => edited[id] !== undefined,
    send,
    edit,
  };
}

export type Replies = ReturnType<typeof useReplies>;
