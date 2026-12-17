// 시험이 기대하는 예시 파일 내용 (app/src/template/samples/)
// story-template.json: schemaVersion 1, canvas 1080x1920 fps [30, 1]
//   assets: placeholder-photo (image, version 1, license "user"), 모르는 필드 x-asset-note
//   pages: page-1 (duration 5000000, slotCount 없음)
//   tracks: track-photo (kind video) / track-text (kind text)
//   clips: track-photo = clip-photo1 (assetId placeholder-photo, slot photo1 accepts ["image"] fit "cover")
//          track-text = clip-headline (slot headline ["text"] maxLength 20, text.styles 1개, 모르는 필드 x-clip-note, text.x-text-note, slot.x-slot-note)
//                       clip-body (slot body ["text"] maxLength 60, text.styles 1개)
//                       clip-ad (slot 없음, text.content "#광고", locks removable false, contentEditable false, styles 1개)
//   텍스트 클립은 assetId 없음. 슬롯이 있는 클립은 locks.contentEditable true. 최상위 "x-note" 있음
//   styles[0].range는 [0, content의 UTF-16 길이], font, size, color 같은 필드를 함께 둔다
// brief.json: { productName: "촉촉 립밤", keyMessage: "하루 종일 촉촉함", bannedWords: ["최고", "1위"] }
// candidates.json: [{ uri, description }] 세 개
//   file:///sample/lip-closeup.jpg 립밤을 입술에 바르는 클로즈업
//   file:///sample/lip-product.jpg 립밤 제품을 손에 든 사진
//   file:///sample/lip-cafe.jpg 카페 테이블 위에 놓인 립밤
// 프롬프트의 규칙과 출력 형식 문구는 plan P003 요구사항 원문을 그대로 쓴다

import {
  applyFills,
  buildFillPrompt,
  listSlots,
  nextRunNumber,
  parseFillResponse,
  validateFills,
  validateTemplate,
} from '../slots';

const sampleTemplate: any = require('../samples/story-template.json');
const brief: any = require('../samples/brief.json');
const candidates: any = require('../samples/candidates.json');

const clone = (v: any): any => JSON.parse(JSON.stringify(v));
const template = (): any => clone(sampleTemplate);

const allClips = (t: any): any[] =>
  t.pages.flatMap((p: any) => p.tracks.flatMap((tr: any) => tr.clips));
const clipBySlot = (t: any, slotId: string): any =>
  allClips(t).find((c: any) => c.slot && c.slot.id === slotId);
const slotlessClips = (t: any): any[] => allClips(t).filter((c: any) => !c.slot);

const HEADLINE = '하루 종일 촉촉한 입술';
const BODY = '립밤 하나로 건조한 입술을 가볍게 채워 보세요';
const EMOJI_HEADLINE = '촉촉 립밤 \u{1F44D}\u{1F3FB}';

// 올바른 fills: 0 사진, 1 제목, 2 본문
const goodFills = (): any[] => [
  { slotId: 'photo1', assetUri: candidates[0].uri },
  { slotId: 'headline', text: HEADLINE },
  { slotId: 'body', text: BODY },
];
const run = (fills: any[]): string[] => validateFills(sampleTemplate, fills, candidates, brief);

function expectOneError(errors: string[], needles: string[]) {
  expect(errors).toHaveLength(1);
  if (!needles.some((n) => errors[0].includes(n))) {
    throw new Error(`오류 문장에 ${needles.join(' 또는 ')}이(가) 없다: ${errors[0]}`);
  }
}

describe('예시 파일', () => {
  test('템플릿의 id와 구조', () => {
    expect(sampleTemplate.schemaVersion).toBe(1);
    expect(sampleTemplate.canvas).toEqual({ width: 1080, height: 1920, fps: [30, 1] });
    expect(sampleTemplate.assets.map((a: any) => a.id)).toEqual(['placeholder-photo']);
    expect(sampleTemplate.pages.map((p: any) => p.id)).toEqual(['page-1']);
    expect(sampleTemplate.pages[0].tracks.map((t: any) => t.id)).toEqual(['track-photo', 'track-text']);
    expect(sampleTemplate.pages[0].tracks[0].clips.map((c: any) => c.id)).toEqual(['clip-photo1']);
    expect(sampleTemplate.pages[0].tracks[1].clips.map((c: any) => c.id)).toEqual([
      'clip-headline',
      'clip-body',
      'clip-ad',
    ]);
    expect(clipBySlot(sampleTemplate, 'photo1').slot.fit).toBe('cover');
    expect(clipBySlot(sampleTemplate, 'photo1').assetId).toBe('placeholder-photo');
  });

  test("'#광고' 클립은 슬롯이 없고 잠겨 있으며 텍스트 클립은 assetId가 없다", () => {
    const ads = slotlessClips(sampleTemplate);
    expect(ads).toHaveLength(1);
    expect(ads[0].id).toBe('clip-ad');
    expect(ads[0].text.content).toBe('#광고');
    expect(ads[0].locks.removable).toBe(false);
    expect(ads[0].locks.contentEditable).toBe(false);
    expect(clipBySlot(sampleTemplate, 'headline').assetId).toBeUndefined();
    expect(clipBySlot(sampleTemplate, 'body').assetId).toBeUndefined();
  });

  test('모르는 필드가 최상위, 클립, text, slot, 에셋에 있다', () => {
    const head = clipBySlot(sampleTemplate, 'headline');
    expect(sampleTemplate['x-note']).toBeDefined();
    expect(head['x-clip-note']).toBeDefined();
    expect(head.text['x-text-note']).toBeDefined();
    expect(head.slot['x-slot-note']).toBeDefined();
    expect(sampleTemplate.assets[0]['x-asset-note']).toBeDefined();
  });

  test('브리프', () => {
    expect(brief).toEqual({
      productName: '촉촉 립밤',
      keyMessage: '하루 종일 촉촉함',
      bannedWords: ['최고', '1위'],
    });
  });

  test('사진 후보 세 개', () => {
    expect(candidates).toEqual([
      { uri: 'file:///sample/lip-closeup.jpg', description: '립밤을 입술에 바르는 클로즈업' },
      { uri: 'file:///sample/lip-product.jpg', description: '립밤 제품을 손에 든 사진' },
      { uri: 'file:///sample/lip-cafe.jpg', description: '카페 테이블 위에 놓인 립밤' },
    ]);
  });
});

describe('validateTemplate', () => {
  test('예시 템플릿은 오류가 없다', () => {
    expect(validateTemplate(sampleTemplate)).toEqual([]);
  });

  const cases: Array<[string, (t: any) => string[]]> = [
    ['schemaVersion 2', (t) => ((t.schemaVersion = 2), ['schemaVersion'])],
    ['canvas 너비 0', (t) => ((t.canvas.width = 0), ['width'])],
    ['canvas 너비 -1', (t) => ((t.canvas.width = -1), ['width'])],
    ['canvas 높이 0', (t) => ((t.canvas.height = 0), ['height'])],
    [
      '겹치는 페이지 id',
      (t) => {
        t.pages.push({ id: t.pages[0].id, duration: t.pages[0].duration, tracks: [] });
        return [t.pages[0].id];
      },
    ],
    [
      '겹치는 트랙 id',
      (t) => {
        t.pages[0].tracks.push({ id: t.pages[0].tracks[0].id, kind: 'overlay', clips: [] });
        return [t.pages[0].tracks[0].id];
      },
    ],
    [
      '겹치는 클립 id',
      (t) => {
        const ad = slotlessClips(t)[0];
        const track = t.pages[0].tracks.find((tr: any) => tr.clips.includes(ad));
        track.clips.push(clone(ad));
        return [ad.id];
      },
    ],
    [
      '겹치는 에셋 id',
      (t) => {
        t.assets.push(clone(t.assets[0]));
        return [t.assets[0].id];
      },
    ],
    [
      '없는 에셋을 가리키는 assetId',
      (t) => {
        clipBySlot(t, 'photo1').assetId = 'no-such-asset';
        return ['no-such-asset', 'assetId'];
      },
    ],
    [
      '겹치는 슬롯 id',
      (t) => {
        clipBySlot(t, 'body').slot.id = 'headline';
        return ['headline'];
      },
    ],
    [
      '스타일이 0개인 텍스트 슬롯',
      (t) => {
        const c = clipBySlot(t, 'headline');
        c.text.styles = [];
        return ['styles', c.id, 'headline'];
      },
    ],
    [
      '스타일이 2개인 텍스트 슬롯',
      (t) => {
        const c = clipBySlot(t, 'headline');
        c.text.styles.push(clone(c.text.styles[0]));
        return ['styles', c.id, 'headline'];
      },
    ],
    [
      'contentEditable이 false인 슬롯 클립',
      (t) => {
        const c = clipBySlot(t, 'headline');
        c.locks.contentEditable = false;
        return ['contentEditable', c.id, 'headline'];
      },
    ],
    [
      'accepts ["video"]',
      (t) => {
        clipBySlot(t, 'photo1').slot.accepts = ['video'];
        return ['accepts', 'photo1'];
      },
    ],
    [
      'accepts ["image", "video"]',
      (t) => {
        clipBySlot(t, 'photo1').slot.accepts = ['image', 'video'];
        return ['accepts', 'photo1'];
      },
    ],
    [
      'accepts ["text", "image"]',
      (t) => {
        clipBySlot(t, 'headline').slot.accepts = ['text', 'image'];
        return ['accepts', 'headline'];
      },
    ],
    [
      'maxLength 없음',
      (t) => {
        delete clipBySlot(t, 'headline').slot.maxLength;
        return ['maxLength', 'headline'];
      },
    ],
    [
      'maxLength 0',
      (t) => {
        clipBySlot(t, 'headline').slot.maxLength = 0;
        return ['maxLength', 'headline'];
      },
    ],
    [
      'maxLength 1.5',
      (t) => {
        clipBySlot(t, 'headline').slot.maxLength = 1.5;
        return ['maxLength', 'headline'];
      },
    ],
  ];

  test.each(cases)('%s: 오류가 정확히 하나이고 바꾼 id나 필드 이름이 들어 있다', (_name, mutate) => {
    const t = template();
    const needles = mutate(t);
    expectOneError(validateTemplate(t), needles);
  });
});

describe('listSlots', () => {
  test('슬롯을 템플릿 순서대로 돌려주고 슬롯 없는 클립은 넣지 않는다', () => {
    const pageId = sampleTemplate.pages[0].id;
    const slots = listSlots(sampleTemplate) as any[];
    expect(slots.map((s) => s.slotId)).toEqual(['photo1', 'headline', 'body']);
    expect(slots.map((s) => s.accepts)).toEqual([['image'], ['text'], ['text']]);
    expect(slots.map((s) => s.maxLength)).toEqual([undefined, 20, 60]);
    expect(slots.map((s) => s.pageId)).toEqual([pageId, pageId, pageId]);
    expect(slots.map((s) => s.clipId)).toEqual(
      ['photo1', 'headline', 'body'].map((id) => clipBySlot(sampleTemplate, id).id),
    );
    const adId = slotlessClips(sampleTemplate)[0].id;
    expect(slots.map((s) => s.clipId)).not.toContain(adId);
  });
});

describe('buildFillPrompt', () => {
  const TITLES = ['## 브리프', '## 슬롯 목록', '## 사진 후보', '## 규칙', '## 출력 형식'];
  const prompt = (): string => buildFillPrompt(sampleTemplate, brief, candidates);

  function sectionsOf(p: string): string[][] {
    const lines = p.split(/\r?\n/);
    const at = TITLES.map((t) => lines.findIndex((l) => l === t));
    return at.map((start, k) => lines.slice(start + 1, k + 1 < at.length ? at[k + 1] : lines.length));
  }

  test('슬롯 목록 절의 - 줄이 정확히 세 줄이다', () => {
    const slotLines = sectionsOf(prompt())[1].filter((l) => l.startsWith('- '));
    expect(slotLines).toEqual([
      '- photo1: image',
      '- headline: text, 최대 20자',
      '- body: text, 최대 60자',
    ]);
  });

  test('다섯 절 제목 줄이 한 번씩, 브리프 슬롯 목록 사진 후보 규칙 출력 형식 순서로 나온다', () => {
    const lines = prompt().split(/\r?\n/);
    const positions = TITLES.map((t) => {
      const found = lines.map((l, i) => (l === t ? i : -1)).filter((i) => i >= 0);
      expect(found).toHaveLength(1);
      return found[0];
    });
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  test('브리프 절에 제품명, 핵심 메시지, 금지어 두 개가 있다', () => {
    const text = sectionsOf(prompt())[0].join('\n');
    expect(text).toContain('촉촉 립밤');
    expect(text).toContain('하루 종일 촉촉함');
    expect(text).toContain('최고');
    expect(text).toContain('1위');
  });

  test('사진 후보 절에 후보마다 uri와 설명 한 줄이 있다', () => {
    const lines = sectionsOf(prompt())[2];
    for (const c of candidates) {
      expect(lines).toContain(`- ${c.uri}: ${c.description}`);
    }
  });

  test('규칙 절에 규칙 여섯 가지의 문장이 있다', () => {
    const text = sectionsOf(prompt())[3].join('\n');
    expect(text).toContain('슬롯 목록에 있는 슬롯만 채운다');
    expect(text).toContain('모든 슬롯을 한 번씩 채운다');
    expect(text).toContain('사진 슬롯에는 후보 uri만 쓴다');
    expect(text).toContain('최대 글자 수를 넘지 않는다');
    expect(text).toContain('금지어를 쓰지 않는다');
    expect(text).toContain('#광고');
    expect(text).toContain('슬롯 목록에 없는 문구는 채우지 않는다');
  });

  test('출력 형식 절에 fills, 항목 키, 하나만 둔다는 문장, 슬롯별 키, 다른 글 금지 문장이 있다', () => {
    const text = sectionsOf(prompt())[4].join('\n');
    expect(text).toContain('{"fills": [...]}');
    expect(text).toContain('{"slotId": "...", "text": "..."}');
    expect(text).toContain('{"slotId": "...", "assetUri": "..."}');
    expect(text).toContain('text와 assetUri 가운데 하나만 둔다');
    expect(text).toContain('텍스트 슬롯에는 text를, 사진 슬롯에는 assetUri를 쓴다');
    expect(text).toContain('다른 글을 쓰지 않는다');
  });
});

describe('parseFillResponse', () => {
  const fills = [
    { slotId: 'photo1', assetUri: 'file:///sample/lip-closeup.jpg' },
    { slotId: 'headline', text: HEADLINE },
  ];
  const json = JSON.stringify({ fills });
  const ok = { ok: true, fills };

  const readable: Array<[string, string]> = [
    ['순수 JSON', json],
    ['```json 울타리 안의 JSON', '```json\n' + json + '\n```'],
    ['앞뒤에 설명 글이 붙은 JSON', '다음과 같이 채웠습니다.\n' + json + '\n도움이 되길 바랍니다.'],
    ['앞 설명 글에 {slotId}가 든 응답', '슬롯 {slotId}별로 채웠습니다.\n' + json],
    ['올바른 fills 앞에 {}가 든 응답', '빈 객체 {} 를 먼저 적는다.\n' + json],
    [
      '올바른 fills 앞에 fills 없는 읽히는 객체가 든 응답',
      '예시는 {"slotId":"headline","text":"예시"} 이다.\n' + json,
    ],
    ['뒤 설명 글에 }가 든 응답', json + '\n끝맺음 } 입니다.'],
    [
      'text 값 안에 중괄호와 이스케이프가 든 JSON',
      JSON.stringify({ fills }).replace(HEADLINE, '{촉촉}과 \\" } 와 \\\\'),
    ],
  ];

  test.each(readable)('%s를 읽는다', (name, text) => {
    const r: any = parseFillResponse(text);
    expect(r.ok).toBe(true);
    if (name.startsWith('text 값')) {
      expect(r.fills[1].text).toBe('{촉촉}과 " } 와 \\');
    } else {
      expect(r).toEqual(ok);
    }
  });

  test('JSON 객체 두 개가 이어지면 첫 객체를 읽는다', () => {
    const second = JSON.stringify({ fills: [{ slotId: 'body', text: '두 번째' }] });
    expect(parseFillResponse(json + '\n' + second)).toEqual(ok);
    expect(parseFillResponse(json + second)).toEqual(ok);
  });

  test('항목의 모양은 검사하지 않는다', () => {
    expect(parseFillResponse('{"fills":[1,"x",{"slotId":5}]}')).toEqual({
      ok: true,
      fills: [1, 'x', { slotId: 5 }],
    });
  });

  const unreadable: Array<[string, string]> = [
    ['빈 문자열', ''],
    ['JSON이 없는 글', '그냥 설명 글만 있다'],
    ['짝이 맞지 않는 중괄호', '{"fills": ['],
    ['fills가 문자열', '{"fills": "headline"}'],
    ['fills가 객체', '{"fills": {"slotId": "headline"}}'],
    ['fills가 null', '{"fills": null}'],
    ['fills가 없는 객체', '{"other": []}'],
  ];

  test.each(unreadable)('%s이면 ok false와 오류 문장을 돌려준다', (_name, text) => {
    const r: any = parseFillResponse(text);
    expect(r.ok).toBe(false);
    expect(typeof r.error).toBe('string');
    expect(r.error.length).toBeGreaterThan(0);
  });
});

describe('validateFills', () => {
  const itemNeedles = (slotId: string, index: number) => [slotId, String(index), String(index + 1)];

  test('올바른 fills는 빈 목록이다', () => {
    expect(run(goodFills())).toEqual([]);
  });

  test('객체가 아닌 항목', () => {
    const f = [...goodFills(), 'headline'];
    expectOneError(run(f), [String(3), String(4)]);
  });

  test('slotId가 숫자인 항목', () => {
    const f = [...goodFills(), { slotId: 5, text: '안녕' }];
    expectOneError(run(f), [String(3), String(4)]);
  });

  test('없는 슬롯', () => {
    const f = [...goodFills(), { slotId: 'ghost', text: '안녕' }];
    expectOneError(run(f), ['ghost']);
  });

  test('text와 assetUri가 둘 다 있는 항목', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: HEADLINE, assetUri: candidates[0].uri };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('text와 assetUri가 둘 다 없는 항목', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline' };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('빈 text', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: '' };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('숫자 text', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: 123 };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('중복 슬롯', () => {
    const f = goodFills();
    f[2] = { slotId: 'headline', text: '촉촉한 하루' };
    const errors = run(f);
    expect(errors.some((e) => e.includes('headline') && e.includes('두 번'))).toBe(true);
    expect(errors.some((e) => e.includes('최대'))).toBe(false);
  });

  test('텍스트 슬롯에 넣은 assetUri', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', assetUri: candidates[0].uri };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('이미지 슬롯에 넣은 text', () => {
    const f = goodFills();
    f[0] = { slotId: 'photo1', text: '사진' };
    expectOneError(run(f), itemNeedles('photo1', 0));
  });

  test('21자 제목', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: '가'.repeat(21) };
    expectOneError(run(f), itemNeedles('headline', 1));
  });

  test('후보에 없는 uri', () => {
    const f = goodFills();
    f[0] = { slotId: 'photo1', assetUri: 'file:///not/in/candidates.jpg' };
    expectOneError(run(f), itemNeedles('photo1', 0));
  });

  test('빠진 슬롯', () => {
    const f = goodFills().filter((i) => i.slotId !== 'body');
    expect(run(f).some((e) => e.includes('body'))).toBe(true);
  });

  test.each([
    ['제목', 1, 'headline', '최고의 촉촉함'],
    ['본문', 2, 'body', '촉촉 1위 립밤'],
  ])('금지어가 든 %s 문구', (_name, index, slotId, text) => {
    const f = goodFills();
    f[index as number] = { slotId, text };
    expectOneError(run(f), itemNeedles(slotId as string, index as number));
  });

  test('정확히 20자인 제목은 통과한다', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: '가'.repeat(20) };
    expect(run(f)).toEqual([]);
  });

  test('code point로 20자이고 UTF-16 길이는 20을 넘는 이모지 제목은 통과한다', () => {
    const text = '가'.repeat(10) + '\u{1F44D}'.repeat(10);
    expect(Array.from(text).length).toBe(20);
    expect(text.length).toBeGreaterThan(20);
    const f = goodFills();
    f[1] = { slotId: 'headline', text };
    expect(run(f)).toEqual([]);
  });
});

describe('applyFills', () => {
  const apply = (fills: any[] = goodFills(), base: any = sampleTemplate): any => applyFills(base, fills);

  test('제목과 본문 content가 바뀌고 스타일 range가 새 길이에 맞는다', () => {
    const out = apply();
    for (const [slotId, text] of [
      ['headline', HEADLINE],
      ['body', BODY],
    ]) {
      const c = clipBySlot(out, slotId);
      expect(c.text.content).toBe(text);
      expect(c.text.styles).toHaveLength(1);
      expect(c.text.styles[0].range).toEqual([0, text.length]);
    }
  });

  test('스타일의 range 말고 다른 필드와 text의 나머지 필드는 그대로이다', () => {
    const out = apply();
    const before = clipBySlot(sampleTemplate, 'headline');
    const after = clipBySlot(out, 'headline');
    const { range: _a, ...styleBefore } = before.text.styles[0];
    const { range: _b, ...styleAfter } = after.text.styles[0];
    expect(styleAfter).toEqual(styleBefore);
    expect(after.text.rangeUnit).toBe(before.text.rangeUnit);
    expect(after.slot).toEqual(before.slot);
    expect(after.locks).toEqual(before.locks);
  });

  test('사진 클립 assetId가 fill-photo1이고 그 에셋이 정해진 모양이다', () => {
    const out = apply();
    const photo = clipBySlot(out, 'photo1');
    expect(photo.assetId).toBe('fill-photo1');
    expect(out.assets.filter((a: any) => a.id === 'fill-photo1')).toEqual([
      { id: 'fill-photo1', kind: 'image', uri: candidates[0].uri, version: 1, license: 'user' },
    ]);
    expect(out.assets).toHaveLength(sampleTemplate.assets.length + 1);
    const before = clipBySlot(sampleTemplate, 'photo1');
    expect({ ...photo, assetId: undefined }).toEqual({ ...before, assetId: undefined });
  });

  test("'#광고' 클립은 그대로이다", () => {
    const out = apply();
    expect(slotlessClips(out)).toEqual(slotlessClips(sampleTemplate));
  });

  test('최상위와 클립, text, slot, 에셋 안의 모르는 필드는 그대로이다', () => {
    const out = apply();
    const before = clipBySlot(sampleTemplate, 'headline');
    const after = clipBySlot(out, 'headline');
    expect(out['x-note']).toEqual(sampleTemplate['x-note']);
    expect(after['x-clip-note']).toEqual(before['x-clip-note']);
    expect(after.text['x-text-note']).toEqual(before.text['x-text-note']);
    expect(after.slot['x-slot-note']).toEqual(before.slot['x-slot-note']);
    expect(out.assets[0]).toEqual(sampleTemplate.assets[0]);
    expect(out.assets[0]['x-asset-note']).toEqual(sampleTemplate.assets[0]['x-asset-note']);
  });

  test('원래 템플릿 객체는 바뀌지 않고 새 객체를 돌려준다', () => {
    const original = template();
    const snapshot = clone(original);
    const out = applyFills(original, goodFills());
    expect(out).not.toBe(original);
    expect(original).toEqual(snapshot);
  });

  test('결과에 validateTemplate을 돌리면 빈 목록이다', () => {
    expect(validateTemplate(apply())).toEqual([]);
  });

  test('이모지가 든 제목은 스타일 range 끝이 UTF-16 길이이다', () => {
    const f = goodFills();
    f[1] = { slotId: 'headline', text: EMOJI_HEADLINE };
    expect(Array.from(EMOJI_HEADLINE).length).toBe(8);
    expect(EMOJI_HEADLINE.length).toBe(10);
    const c = clipBySlot(apply(f), 'headline');
    expect(c.text.content).toBe(EMOJI_HEADLINE);
    expect(c.text.styles[0].range).toEqual([0, 10]);
  });

  test('채운 템플릿에 다른 사진으로 다시 돌리면 fill-photo1 에셋이 하나뿐이고 uri가 새 사진이다', () => {
    const first = apply();
    const f = goodFills();
    f[0] = { slotId: 'photo1', assetUri: candidates[1].uri };
    const second = apply(f, first);
    const filled = second.assets.filter((a: any) => a.id === 'fill-photo1');
    expect(filled).toHaveLength(1);
    expect(filled[0].uri).toBe(candidates[1].uri);
    expect(second.assets).toHaveLength(first.assets.length);
    expect(clipBySlot(second, 'photo1').assetId).toBe('fill-photo1');
    expect(validateTemplate(second)).toEqual([]);
  });
});

describe('nextRunNumber', () => {
  test('빈 목록이면 1이다', () => {
    expect(nextRunNumber([])).toBe(1);
  });

  test('run-1, run-3이면 2이다', () => {
    expect(nextRunNumber(['run-1', 'run-3'])).toBe(2);
  });

  test('run-1, run-2, notes이면 3이다', () => {
    expect(nextRunNumber(['run-1', 'run-2', 'notes'])).toBe(3);
  });

  test('run-1이 없으면 1이다', () => {
    expect(nextRunNumber(['run-2'])).toBe(1);
  });
});
