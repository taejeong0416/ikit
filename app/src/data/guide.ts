import { captionRanges, type Project } from '../editor/project';

// 브랜드가 보낸 협찬 가이드에서 편집할 때 지킬 것
export type Guide = { phrases: string[]; banned: string[]; scenes: string[] };
export type GuideCheck = { text: string; found: boolean };

const squeeze = (text: string) => text.replace(/\s/g, '');

// 영상에 보이는 자막과 텍스트에서 필수 문구와 금지 표현을 띄어쓰기와 상관없이 찾는다
export function checkGuide(guide: Guide, project: Project): { phrases: GuideCheck[]; banned: GuideCheck[] } {
  const shown = new Set(captionRanges(project).map((range) => range.id));
  const captions = project.captions.filter((c) => shown.has(c.id)).map((c) => c.text);
  const texts = project.overlays.flatMap(({ content }) => ('text' in content && content.kind !== 'emoji' ? [content.text] : []));
  const all = [...captions, ...texts].map(squeeze);
  const check = (text: string) => ({ text, found: all.some((line) => line.includes(squeeze(text))) });
  return { phrases: guide.phrases.map(check), banned: guide.banned.map(check) };
}

// 지키지 않고 넘기기로 한 조건을 릴스에 적어 둔다
const SKIP = 'skip:';
export const AD_KEY = 'ad';
export const phraseKey = (text: string) => `phrase:${text}`;
export const bannedKey = (text: string) => `banned:${text}`;
export const isSkipped = (project: Project, key: string) => project.checked.includes(SKIP + key);
export const skip = (project: Project, keys: string[]): Project => ({
  ...project,
  checked: [...new Set([...project.checked, ...keys.map((key) => SKIP + key)])],
});
export const unskip = (project: Project): Project => ({
  ...project,
  checked: project.checked.filter((key) => !key.startsWith(SKIP)),
});

function unmetOf(guide: Guide, project: Project) {
  const { phrases, banned } = checkGuide(guide, project);
  return {
    lost: phrases.filter(({ text, found }) => !found && !isSkipped(project, phraseKey(text))).map(({ text }) => text),
    used: banned.filter(({ text, found }) => found && !isSkipped(project, bannedKey(text))).map(({ text }) => text),
  };
}

// 자막과 텍스트에서 고칠 것
export function missingOf(guide: Guide, project: Project): string[] {
  const { lost, used } = unmetOf(guide, project);
  return [
    ...lost.map((text) => `"${text}" 문구가 빠졌어요`),
    ...(used.length > 0 ? [`쓰면 안 되는 말이 있어요: ${used.map((text) => `"${text}"`).join(', ')}`] : []),
  ];
}
export function skipMissing(guide: Guide, project: Project): Project {
  const { lost, used } = unmetOf(guide, project);
  return skip(project, [...lost.map(phraseKey), ...used.map(bannedKey)]);
}

// 필수 장면은 앱이 확인할 수 없어 넣었다고 답한 것을 릴스에 적어 둔다
export const sceneKey = (text: string) => `scene:${text}`;
export const isSceneDone = (project: Project, text: string) => project.checked.includes(sceneKey(text));
export const scenesLeft = (guide: Guide, project: Project) =>
  guide.scenes.filter((text) => !isSceneDone(project, text) && !isSkipped(project, sceneKey(text)));
export const skipScenes = (guide: Guide, project: Project) => skip(project, scenesLeft(guide, project).map(sceneKey));
export const confirmScenes = (guide: Guide, project: Project): Project => ({
  ...project,
  checked: [...project.checked, ...scenesLeft(guide, project).map(sceneKey)],
});
