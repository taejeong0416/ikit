// 실제 Claude에 요청을 보내 답을 본다: node relay/try.mjs
import { askClaude } from './server.mjs';

const reel = {
  cuts: [
    { no: 1, seconds: 2.4, maxSeconds: 5 }, { no: 2, seconds: 3.2, maxSeconds: 8 }, { no: 3, seconds: 4.6, maxSeconds: 9 },
    { no: 4, seconds: 2.1, maxSeconds: 6 }, { no: 5, seconds: 3, maxSeconds: 4 },
  ],
  captions: [
    { no: 1, cut: 1, text: '7시, 일단 일어나요', emphasized: ['7시,'], height: 0.85 },
    { no: 2, cut: 2, text: '매트 펴고 5분만 풀어요', emphasized: [], height: 0.85 },
    { no: 3, cut: 3, text: '오늘은 데일리핏 앱으로 하체 운동 세 세트를 했어요', emphasized: [], height: 0.85 },
    { no: 4, cut: 4, text: '순서는 앱이 알려 줘요', emphasized: [], height: 0.85 },
  ],
  guide: { phrases: ['데일리핏 앱'], banned: ['무조건', '100%'] },
  history: [],
};
const cut3 = { cut: 3, caption: 3 };
const kinds = (out) => out.edits.map((e) => e.do).join();
const CASES = [
  ['이 컷 1초 줄여 줘', { cut: 3 }, (o) => kinds(o) === 'set_length' && o.edits[0].cut === 3 && Math.abs(o.edits[0].seconds - 3.6) < 0.01],
  ['자막 짧게', { cut: 3 }, (o) => !o.edits.length && o.choices?.caption === 3 && o.choices.texts.length === 3 && o.choices.texts.every((t) => t.includes('데일리핏 앱'))],
  ['자막 전부 조금 위로', null, (o) => o.edits.length > 0 && o.edits.every((e) => e.do === 'move_caption' && e.by < 0) && (o.edits[0].caption === 0 || o.edits.length === 4)],
  ['마지막 컷을 맨 앞으로 옮겨', null, (o) => kinds(o) === 'move_cut' && o.edits[0].cut === 5 && o.edits[0].to === 1],
  ['여기 데일리핏 강조해 줘', { caption: 3 }, (o) => kinds(o) === 'emphasize' && o.edits[0].words.join() === '데일리핏'],
  ['2번 컷 지우고 4번 컷은 3초로', null, (o) => kinds(o).split(',').sort().join() === 'delete_cut,set_length' && o.edits.find((e) => e.do === 'set_length').cut === 4],
  ['자막을 "오늘은 하체 끝"으로 바꿔', { caption: 3 }, (o) => kinds(o) === 'set_text' && o.edits[0].text === '오늘은 하체 끝'],
  ['배경음악 신나는 걸로 깔아 줘', null, (o) => !o.edits.length && !o.choices],
];
const model = process.argv[2];
const results = await Promise.all(CASES.map(async ([request, selected, ok]) => {
  const from = Date.now();
  try {
    const out = await askClaude({ request, selected, now: cut3, ...reel }, model ? { model } : {});
    return `${ok(out) ? '맞음' : '틀림'} ${((Date.now() - from) / 1000).toFixed(1)}초 ${request}\n     ${JSON.stringify(out)}`;
  } catch (e) {
    return `실패 ${request}\n     ${e.message}`;
  }
}));
console.log(results.join('\n'));
