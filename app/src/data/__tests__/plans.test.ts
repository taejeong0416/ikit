import { dayKey, dayOf, dropPlan, listPlans, parsePlans, putPlan, savePlans, timeKey, type Plan } from '../plans';

const mockDisk = new Map<string, string>();

jest.mock('expo-file-system', () => ({
  Paths: { document: 'doc' },
  File: class {
    name: string;
    constructor(_dir: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockDisk.has(this.name);
    }
    create() {
      mockDisk.set(this.name, '');
    }
    writeSync(text: string) {
      mockDisk.set(this.name, text);
    }
    textSync() {
      return mockDisk.get(this.name);
    }
    delete() {
      mockDisk.delete(this.name);
    }
    moveSync(to: { name: string }) {
      mockDisk.set(to.name, mockDisk.get(this.name)!);
      mockDisk.delete(this.name);
    }
  },
}));

beforeEach(() => mockDisk.clear());

const shoot: Plan = { id: 'a', title: '코트 촬영', date: '2026-12-24', kind: '촬영', time: '14:30', dealId: 'dailyfit' };
const memo: Plan = { id: 'b', title: '소품 사기', date: '2026-12-25', kind: null, time: null, dealId: null };

test('저장한 일정을 다시 읽고, 저장한 것이 없으면 비어 있다', () => {
  expect(listPlans()).toEqual([]);
  savePlans([shoot]);
  savePlans([shoot, memo]);
  expect(listPlans()).toEqual([shoot, memo]);
  expect([...mockDisk.keys()]).toEqual(['plans.json']);
});

test('파일을 바꾸다가 꺼져도 일정이 남는다', () => {
  mockDisk.set('plans-next.json', JSON.stringify([shoot]));
  expect(listPlans()).toEqual([shoot]);
  mockDisk.set('plans.json', JSON.stringify([memo]));
  mockDisk.set('plans-next.json', '[{"id"');
  expect(listPlans()).toEqual([memo]);
});

test('읽을 수 없는 내용은 비어 있고, 모양이 다른 일정은 뺀다', () => {
  for (const text of ['', '{}', 'null', '[null]', '[{"id"']) expect(parsePlans(text)).toEqual([]);
  expect(parsePlans(JSON.stringify([{ id: 'x' }, shoot]))).toEqual([shoot]);
});

test('일정을 더하고, 고치고, 지운다', () => {
  const plans = putPlan(putPlan([], shoot), memo);
  expect(plans).toEqual([shoot, memo]);
  const later = { ...shoot, title: '니트 촬영', date: '2027-01-02' };
  expect(putPlan(plans, later)).toEqual([later, memo]);
  expect(dropPlan(plans, 'a')).toEqual([memo]);
});

test('날짜와 시간을 두 자리로 적고 같은 날로 되돌린다', () => {
  expect(dayKey(new Date(2027, 0, 2, 23, 59))).toBe('2027-01-02');
  expect(dayOf('2027-01-02')).toEqual(new Date(2027, 0, 2));
  expect(timeKey(9, 0)).toBe('09:00');
});
