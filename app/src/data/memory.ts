import { File, Paths } from 'expo-file-system';

import { textOr } from './deals';

// 크리에이터가 직접 적어 둔 것. AI가 답장, 대본, 캡션을 쓸 때 함께 보낸다
export type Memory = { tone: string | null; facts: string | null };

export const MEMORY_CHARS = 500;
const FILE_NAME = 'memory.json';
const NEXT_NAME = 'memory-next.json';
const memoryFile = (name: string) => new File(Paths.document, name);
const cut = (value: unknown) => textOr(value)?.slice(0, MEMORY_CHARS) ?? null;

export function parseMemory(text: string): Memory {
  try {
    const saved = JSON.parse(text) as Partial<Memory> | null;
    return { tone: cut(saved?.tone), facts: cut(saved?.facts) };
  } catch {
    return { tone: null, facts: null };
  }
}

export function loadMemory(): Memory {
  const file = [FILE_NAME, NEXT_NAME].map(memoryFile).find((one) => one.exists);
  return parseMemory(file ? file.textSync() : '');
}

export function saveMemory(memory: Memory) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = memoryFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify({ tone: cut(memory.tone), facts: cut(memory.facts) }));
  const current = memoryFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

// AI에 보낼 칸. 적은 것이 없으면 보내지 않는다
export function memoryInput({ tone, facts }: Memory) {
  return tone || facts ? { tone: tone ?? undefined, facts: facts ?? undefined } : undefined;
}
