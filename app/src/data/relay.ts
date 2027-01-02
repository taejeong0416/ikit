// app/.env.local에 적는다. 본인 휴대폰에만 설치하는 시제품이라 암호를 앱에 함께 넣는다
const URL = process.env.EXPO_PUBLIC_CHAT_URL;
const KEY = process.env.EXPO_PUBLIC_CHAT_KEY;
const TIMEOUT_MS = 60000;

export type Asked<T> = { answer: T } | { error: string };

const ERRORS: Record<number, string> = {
  401: '지금 버전에서는 AI를 쓸 수 없어요. 앱을 지우지 말고 업데이트해 주세요.',
  413: '내용이 너무 길어서 보낼 수 없어요.',
  429: '앞의 요청을 처리하고 있어요. 잠시 뒤에 다시 보내 주세요.',
};

// 서버가 한 번에 두 요청만 받아, 뒤에서 하는 위키 고치기는 다른 부탁이 없을 때 한다
let asking = 0;
let onIdle = () => {};
export const isAsking = () => asking > 0;
export const whenIdle = (run: () => void) => {
  onIdle = run;
};

// 중계 서버를 거쳐 Claude에 묻는다. task는 relay/prompt.mjs의 TASKS에 있는 이름이다
export async function askRelay<T>(
  task: 'chat' | 'assistant' | 'caption' | 'replies' | 'wiki',
  input: object,
  parse: (value: unknown) => T | null,
): Promise<Asked<T>> {
  if (!URL || !KEY) return { error: '이 앱에는 AI 서버가 연결되어 있지 않아요.' };
  const front = task !== 'wiki';
  if (front) asking += 1;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${URL}/${task}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify(input),
      signal: abort.signal,
    });
    if (!res.ok) return { error: ERRORS[res.status] ?? 'AI가 답하지 못했어요. 잠시 뒤에 다시 보내 주세요.' };
    const answer = parse(await res.json());
    return answer ? { answer } : { error: 'AI의 답을 읽지 못했어요. 다시 보내 주세요.' };
  } catch {
    return {
      error: abort.signal.aborted
        ? '답이 오래 걸려서 멈췄어요. 다시 보내 주세요.'
        : 'AI 서버에 연결할 수 없어요. 인터넷을 확인하고 다시 보내 주세요.',
    };
  } finally {
    clearTimeout(timer);
    if (front) asking -= 1;
    // 부탁한 쪽이 답을 먼저 처리하게 한다
    if (front && asking === 0) setTimeout(onIdle);
  }
}
