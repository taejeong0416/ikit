import { captionRanges, type Project } from '../editor/project';

// 브랜드가 보낸 협찬 가이드에서 편집할 때 지킬 것
export type Guide = { phrases: string[]; banned: string[]; scenes: string[] };
export type GuideCheck = { text: string; found: boolean };

const squeeze = (text: string) => text.replace(/\s/g, '');

// 영상에 보이는 자막과 텍스트에서 필수 문구와 금지 표현을 띄어쓰기와 상관없이 찾는다
export function checkGuide(guide: Guide, project: Project): { phrases: GuideCheck[]; banned: GuideCheck[] } {
  const shown = new Set(captionRanges(project).map((range) => range.id));
  const captions = project.captions.filter((c) => shown.has(c.id)).map((c) => c.text);
  const texts = project.overlays.flatMap(({ content }) => (content.kind === 'text' ? [content.text] : []));
  const all = [...captions, ...texts].map(squeeze);
  const check = (text: string) => ({ text, found: all.some((line) => line.includes(squeeze(text))) });
  return { phrases: guide.phrases.map(check), banned: guide.banned.map(check) };
}
