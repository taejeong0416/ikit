import type {
  Brief,
  Clip,
  FillItem,
  ParseFillResult,
  PhotoCandidate,
  SlotInfo,
  Template,
} from './types';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const countChars = (s: string): number => Array.from(s).length;

const acceptsOnly = (accepts: unknown, kind: string): boolean =>
  Array.isArray(accepts) && accepts.length === 1 && accepts[0] === kind;

function allClips(template: Template): Array<{ pageId: string; clip: Clip }> {
  const out: Array<{ pageId: string; clip: Clip }> = [];
  for (const page of template.pages) {
    for (const track of page.tracks) {
      for (const clip of track.clips) out.push({ pageId: page.id, clip });
    }
  }
  return out;
}

export function validateTemplate(template: Template): string[] {
  const errors: string[] = [];
  if (template.schemaVersion !== 1) {
    errors.push(`schemaVersion은 1이어야 한다: ${String(template.schemaVersion)}`);
  }
  const { width, height } = template.canvas;
  if (!(width > 0)) errors.push(`canvas width는 0보다 커야 한다: ${String(width)}`);
  if (!(height > 0)) errors.push(`canvas height는 0보다 커야 한다: ${String(height)}`);

  const dup = (kind: string, seen: Set<string>, id: string) => {
    if (seen.has(id)) errors.push(`${kind} id가 겹친다: ${id}`);
    seen.add(id);
  };

  const assetIds = new Set<string>();
  for (const asset of template.assets) dup('에셋', assetIds, asset.id);

  const pageIds = new Set<string>();
  const trackIds = new Set<string>();
  const clipIds = new Set<string>();
  for (const page of template.pages) {
    dup('페이지', pageIds, page.id);
    for (const track of page.tracks) {
      dup('트랙', trackIds, track.id);
      for (const clip of track.clips) dup('클립', clipIds, clip.id);
    }
  }

  const slotIds = new Set<string>();
  for (const { clip } of allClips(template)) {
    if (clip.assetId !== undefined && !assetIds.has(clip.assetId)) {
      errors.push(`클립 ${clip.id}의 assetId가 없는 에셋을 가리킨다: ${clip.assetId}`);
    }
    const slot = clip.slot;
    if (!slot) continue;
    dup('슬롯', slotIds, slot.id);
    const isText = acceptsOnly(slot.accepts, 'text');
    if (!isText && !acceptsOnly(slot.accepts, 'image')) {
      errors.push(`슬롯 ${slot.id}의 accepts는 ["text"]나 ["image"]여야 한다: ${JSON.stringify(slot.accepts)}`);
    }
    if (clip.locks?.contentEditable === false) {
      errors.push(`슬롯 ${slot.id}가 달린 클립 ${clip.id}의 locks.contentEditable이 false이다`);
    }
    if (isText) {
      const styles = clip.text?.styles;
      const n = Array.isArray(styles) ? styles.length : 0;
      if (n !== 1) {
        errors.push(`텍스트 슬롯 ${slot.id}의 클립 ${clip.id}는 text.styles가 정확히 1개여야 한다: ${n}개`);
      }
      if (!Number.isInteger(slot.maxLength) || (slot.maxLength as number) <= 0) {
        errors.push(`텍스트 슬롯 ${slot.id}의 maxLength는 양의 정수여야 한다: ${String(slot.maxLength)}`);
      }
    }
  }
  return errors;
}

export function listSlots(template: Template): SlotInfo[] {
  const out: SlotInfo[] = [];
  for (const { pageId, clip } of allClips(template)) {
    if (!clip.slot) continue;
    out.push({
      slotId: clip.slot.id,
      pageId,
      clipId: clip.id,
      accepts: clip.slot.accepts,
      maxLength: clip.slot.maxLength,
    });
  }
  return out;
}

export function buildFillPrompt(
  template: Template,
  brief: Brief,
  candidates: PhotoCandidate[],
): string {
  const slotLines = listSlots(template).map((s) =>
    acceptsOnly(s.accepts, 'text')
      ? `- ${s.slotId}: text, 최대 ${s.maxLength}자`
      : `- ${s.slotId}: ${s.accepts.join(', ')}`,
  );
  const banned = brief.bannedWords.length > 0 ? brief.bannedWords.join(', ') : '없음';
  return [
    '협찬 광고 스토리 한 장의 슬롯을 채운다. 아래 브리프와 사진 후보를 보고 슬롯마다 들어갈 문구나 사진을 고른다.',
    '',
    '## 브리프',
    `- 제품명: ${brief.productName}`,
    `- 핵심 메시지: ${brief.keyMessage}`,
    `- 금지어: ${banned}`,
    '',
    '## 슬롯 목록',
    ...slotLines,
    '',
    '## 사진 후보',
    ...candidates.map((c) => `- ${c.uri}: ${c.description}`),
    '',
    '## 규칙',
    '- 슬롯 목록에 있는 슬롯만 채운다.',
    '- 모든 슬롯을 한 번씩 채운다.',
    '- 사진 슬롯에는 후보 uri만 쓴다.',
    '- 최대 글자 수를 넘지 않는다.',
    '- 금지어를 쓰지 않는다.',
    "- '#광고' 표시처럼 슬롯 목록에 없는 문구는 채우지 않는다.",
    '',
    '## 출력 형식',
    '{"fills": [...]} JSON만 내놓고 다른 글을 쓰지 않는다.',
    '항목은 {"slotId": "...", "text": "..."} 또는 {"slotId": "...", "assetUri": "..."}이다.',
    'text와 assetUri 가운데 하나만 둔다.',
    '텍스트 슬롯에는 text를, 사진 슬롯에는 assetUri를 쓴다.',
  ].join('\n');
}

// start의 { 에서 짝이 맞는 } 까지의 끝 위치
function matchingBrace(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function parseFillResponse(text: string): ParseFillResult {
  let sawNonArrayFills = false;
  for (let i = text.indexOf('{'); i !== -1; i = text.indexOf('{', i + 1)) {
    const end = matchingBrace(text, i);
    if (end === -1) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text.slice(i, end + 1));
    } catch {
      continue;
    }
    if (!isRecord(parsed) || !('fills' in parsed)) continue;
    if (Array.isArray(parsed.fills)) return { ok: true, fills: parsed.fills };
    sawNonArrayFills = true;
  }
  return {
    ok: false,
    error: sawNonArrayFills
      ? '응답의 fills가 배열이 아니다'
      : '응답에서 fills가 든 JSON 객체를 찾지 못했다',
  };
}

export function validateFills(
  template: Template,
  fills: unknown[],
  candidates: PhotoCandidate[],
  brief: Brief,
): string[] {
  if (!Array.isArray(fills)) return ['fills가 배열이 아니다'];
  const errors: string[] = [];
  const slots = new Map(listSlots(template).map((s) => [s.slotId, s]));
  const uris = new Set(candidates.map((c) => c.uri));
  const filled = new Set<string>();

  fills.forEach((item, i) => {
    if (!isRecord(item)) {
      errors.push(`fills[${i}]는 객체가 아니다`);
      return;
    }
    const slotId = item.slotId;
    if (typeof slotId !== 'string') {
      errors.push(`fills[${i}]의 slotId가 문자열이 아니다`);
      return;
    }
    const where = `fills[${i}] (${slotId})`;
    const slot = slots.get(slotId);
    if (!slot) {
      errors.push(`${where}: 템플릿에 없는 슬롯이다`);
      return;
    }
    if (filled.has(slotId)) {
      errors.push(`${where}: 같은 슬롯을 두 번 채웠다`);
      return;
    }
    filled.add(slotId);

    const hasText = item.text !== undefined;
    const hasUri = item.assetUri !== undefined;
    if (hasText === hasUri) {
      errors.push(`${where}: text와 assetUri 가운데 정확히 하나만 있어야 한다`);
      return;
    }

    if (acceptsOnly(slot.accepts, 'text')) {
      if (hasUri) {
        errors.push(`${where}: 텍스트 슬롯에 assetUri를 넣었다`);
        return;
      }
      const text = item.text;
      if (typeof text !== 'string' || text === '') {
        errors.push(`${where}: text가 문자열이 아니거나 비어 있다`);
        return;
      }
      if (slot.maxLength !== undefined && countChars(text) > slot.maxLength) {
        errors.push(`${where}: 최대 ${slot.maxLength}자를 넘는다 (${countChars(text)}자)`);
      }
      const hits = brief.bannedWords.filter((w) => text.includes(w));
      if (hits.length > 0) {
        errors.push(`${where}: 금지어가 들어 있다: ${hits.join(', ')}`);
      }
    } else {
      if (hasText) {
        errors.push(`${where}: 이미지 슬롯에 text를 넣었다`);
        return;
      }
      const uri = item.assetUri;
      if (typeof uri !== 'string' || !uris.has(uri)) {
        errors.push(`${where}: 후보 목록에 없는 assetUri이다: ${String(uri)}`);
      }
    }
  });

  for (const slotId of slots.keys()) {
    if (!filled.has(slotId)) errors.push(`채우지 않은 슬롯이 있다: ${slotId}`);
  }
  return errors;
}

export function applyFills(template: Template, fills: FillItem[]): Template {
  const out = structuredClone(template);
  const clips = allClips(out);
  for (const fill of fills) {
    const clip = clips.find((c) => c.clip.slot?.id === fill.slotId)?.clip;
    if (!clip) continue;
    if (fill.text !== undefined) {
      const text = clip.text;
      if (!text) continue;
      text.content = fill.text;
      text.styles[0].range = [0, fill.text.length];
    } else if (fill.assetUri !== undefined) {
      const id = `fill-${fill.slotId}`;
      const existing = out.assets.find((a) => a.id === id);
      if (existing) existing.uri = fill.assetUri;
      else out.assets.push({ id, kind: 'image', uri: fill.assetUri, version: 1, license: 'user' });
      clip.assetId = id;
    }
  }
  return out;
}

// 아직 없는 가장 작은 run 번호
export function nextRunNumber(names: string[]): number {
  const used = new Set<number>();
  for (const name of names) {
    const m = /^run-(\d+)$/.exec(name);
    if (m) used.add(Number(m[1]));
  }
  let n = 1;
  while (used.has(n)) n++;
  return n;
}
