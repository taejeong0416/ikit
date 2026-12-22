import { parseAnswer, type Answer, type chatInput } from './chatEdit';

// app/.env.local에 적는다. 본인 휴대폰에만 설치하는 시제품이라 암호를 앱에 함께 넣는다
const URL = process.env.EXPO_PUBLIC_CHAT_URL;
const KEY = process.env.EXPO_PUBLIC_CHAT_KEY;
const TIMEOUT_MS = 60000;

export type Turn = { me: string; reply: string };
type Input = ReturnType<typeof chatInput> & { request: string; history: Turn[] };
export type Asked = { answer: Answer } | { error: string };

const ERRORS: Record<number, string> = {
  401: '채팅 서버의 암호가 맞지 않아요. 앱을 새로 설치해 주세요.',
  413: '릴스의 자막이 너무 길어서 보낼 수 없어요.',
  429: '앞의 요청을 처리하고 있어요. 잠시 뒤에 다시 보내 주세요.',
};

export async function askChat(input: Input): Promise<Asked> {
  if (!URL || !KEY) return { error: '이 앱에는 채팅 서버가 연결되어 있지 않아요.' };
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${URL}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify(input),
      signal: abort.signal,
    });
    if (!res.ok) return { error: ERRORS[res.status] ?? 'AI가 답하지 못했어요. 잠시 뒤에 다시 보내 주세요.' };
    const answer = parseAnswer(await res.json());
    return answer ? { answer } : { error: 'AI의 답을 읽지 못했어요. 다시 보내 주세요.' };
  } catch {
    return {
      error: abort.signal.aborted
        ? '답이 오래 걸려서 멈췄어요. 다시 보내 주세요.'
        : '채팅 서버에 연결할 수 없어요. 인터넷을 확인하고 다시 보내 주세요.',
    };
  } finally {
    clearTimeout(timer);
  }
}
