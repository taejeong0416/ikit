import { File, Paths } from 'expo-file-system';

export const PLAN_KINDS = ['촬영', '답장', '초안', '게시', '방문', '입금', '기타'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

// 직접 추가한 일정. date는 2026-12-23, time은 18:00 모양이다
export type Plan = {
  id: string;
  title: string;
  date: string;
  kind: PlanKind | null;
  time: string | null;
  dealId: string | null;
};

const FILE_NAME = 'plans.json';
const NEXT_NAME = 'plans-next.json';
const planFile = (name: string) => new File(Paths.document, name);

const two = (n: number) => String(n).padStart(2, '0');
export const dayKey = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const timeKey = (hour: number, minute: number) => `${two(hour)}:${two(minute)}`;

export function dayOf(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

// 같은 id가 있으면 바꾸고 없으면 더한다
export const putPlan = (plans: Plan[], plan: Plan): Plan[] =>
  plans.some(({ id }) => id === plan.id) ? plans.map((one) => (one.id === plan.id ? plan : one)) : [...plans, plan];
export const dropPlan = (plans: Plan[], id: string): Plan[] => plans.filter((plan) => plan.id !== id);

export function parsePlans(text: string): Plan[] {
  try {
    const plans = JSON.parse(text) as Plan[];
    return plans.filter(({ id, title, date }) => [id, title, date].every((one) => typeof one === 'string'));
  } catch {
    return [];
  }
}

export function savePlans(plans: Plan[]) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = planFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(plans));
  const current = planFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

export function listPlans(): Plan[] {
  const file = [FILE_NAME, NEXT_NAME].map(planFile).find((one) => one.exists);
  return file ? parsePlans(file.textSync()) : [];
}
