// 매출 통계 · 이탈 고객 분석 계산 (DB·화면과 분리한 순수 함수, tests/local/sales-stats.test.mjs)
// 시각은 항상 한국 시간(UTC+9, 서머타임 없음)으로 나눈다. 서버 시간대 설정과 무관하다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Bucket = { label: string; amount: number; count: number };
export type PaymentLite = { amount: number; at: string; customerId: string | null };
export type VisitLite = { customerId: string; at: string };
export type CustomerLite = { id: string; name: string; birthYear: number | null };

/** 한국 시간 기준 연·월(1~12)·요일(0=일)·시(0~23) */
export function kstParts(iso: string) {
  const d = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, weekday: d.getUTCDay(), hour: d.getUTCHours() };
}

export const AGE_GROUPS = ["10대 이하", "20대", "30대", "40대", "50대", "60대 이상", "미입력"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

/** 연 나이(기준 연도 − 출생연도) 기준 연령대. 출생연도가 없거나 이상하면 "미입력" */
export function ageGroup(birthYear: number | null | undefined, atYear: number): AgeGroup {
  if (!birthYear || birthYear < 1900 || birthYear > atYear) return "미입력";
  const age = atYear - birthYear;
  if (age < 20) return "10대 이하";
  if (age >= 60) return "60대 이상";
  return `${Math.floor(age / 10) * 10}대` as AgeGroup;
}

/** 출생연도 입력값 검사: 비우면 null, 4자리 연도(1900~올해)만 허용, 그 외는 "invalid" */
export function parseBirthYear(raw: unknown, now: Date = new Date()): number | null | "invalid" {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (!/^\d{4}$/.test(s)) return "invalid";
  const y = Number(s);
  return y >= 1900 && y <= kstParts(now.toISOString()).year ? y : "invalid";
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 월요일부터

function add(map: Map<string, Bucket>, label: string, amount: number) {
  const b = map.get(label) ?? { label, amount: 0, count: 0 };
  b.amount += amount;
  b.count += 1;
  map.set(label, b);
}

/** 월별(1~12월 모두 표시)·요일별(월~일)·시간별(결제가 있는 시간대 범위)·연령대별 매출과 건수 */
export function salesBreakdown(payments: PaymentLite[], birthYears: Map<string, number | null>) {
  const month = new Map<string, Bucket>();
  const weekday = new Map<string, Bucket>();
  const hour = new Map<string, Bucket>();
  const age = new Map<string, Bucket>();
  let minHour = 24, maxHour = -1, total = 0;
  for (const p of payments) {
    const k = kstParts(p.at);
    total += p.amount;
    add(month, `${k.month}월`, p.amount);
    add(weekday, WEEKDAYS[k.weekday], p.amount);
    add(hour, `${k.hour}시`, p.amount);
    minHour = Math.min(minHour, k.hour);
    maxHour = Math.max(maxHour, k.hour);
    const g = p.customerId ? ageGroup(birthYears.get(p.customerId) ?? null, k.year) : "미입력";
    add(age, g, p.amount);
  }
  const pick = (map: Map<string, Bucket>, labels: string[]) => labels.map((l) => map.get(l) ?? { label: l, amount: 0, count: 0 });
  const hours: string[] = [];
  for (let h = minHour; h <= maxHour; h++) hours.push(`${h}시`);
  return {
    total,
    count: payments.length,
    byMonth: pick(month, Array.from({ length: 12 }, (_, i) => `${i + 1}월`)),
    byWeekday: pick(weekday, WEEK_ORDER.map((d) => WEEKDAYS[d])),
    byHour: pick(hour, hours),
    byAge: pick(age, [...AGE_GROUPS]).filter((b) => b.count > 0 || b.label !== "미입력"),
  };
}

export type ChurnCustomer = {
  id: string;
  name: string;
  ageGroup: AgeGroup;
  lastVisit: string;
  daysSince: number;
  visits: number;
  spent: number;
};
export type ChurnGroup = { label: AgeGroup; customers: number; churned: number; avgVisits: number; avgSpent: number };

/**
 * 이탈 분석. 한 번이라도 방문(완료 예약 또는 결제)한 고객 중, 마지막 방문이 thresholdDays 일보다 오래된 고객 = 이탈.
 * 같은 날 예약 완료 + 결제는 방문 1회로 센다.
 */
export function churnAnalysis(
  customers: CustomerLite[],
  visits: VisitLite[],
  payments: PaymentLite[],
  thresholdDays: number,
  now: Date = new Date()
) {
  const nowYear = kstParts(now.toISOString()).year;
  const days = new Map<string, Set<string>>();
  const last = new Map<string, string>();
  const spent = new Map<string, number>();
  const mark = (id: string, at: string) => {
    const k = kstParts(at);
    const set = days.get(id) ?? new Set<string>();
    set.add(`${k.year}-${k.month}-${new Date(new Date(at).getTime() + KST_OFFSET_MS).getUTCDate()}`);
    days.set(id, set);
    const prev = last.get(id);
    if (!prev || new Date(at) > new Date(prev)) last.set(id, at);
  };
  for (const v of visits) mark(v.customerId, v.at);
  for (const p of payments) {
    if (!p.customerId) continue;
    mark(p.customerId, p.at);
    spent.set(p.customerId, (spent.get(p.customerId) ?? 0) + p.amount);
  }

  const churned: ChurnCustomer[] = [];
  const groups = new Map<AgeGroup, { customers: number; churned: number; visits: number; spent: number }>();
  for (const g of AGE_GROUPS) groups.set(g, { customers: 0, churned: 0, visits: 0, spent: 0 });
  for (const c of customers) {
    const lastAt = last.get(c.id);
    if (!lastAt) continue; // 방문 기록이 없는 고객은 이탈 판단에서 뺀다
    const g = ageGroup(c.birthYear, nowYear);
    const row = groups.get(g)!;
    row.customers += 1;
    const since = Math.floor((now.getTime() - new Date(lastAt).getTime()) / DAY_MS);
    if (since > thresholdDays) {
      const visitsCount = days.get(c.id)?.size ?? 0;
      const total = spent.get(c.id) ?? 0;
      row.churned += 1;
      row.visits += visitsCount;
      row.spent += total;
      churned.push({ id: c.id, name: c.name, ageGroup: g, lastVisit: lastAt, daysSince: since, visits: visitsCount, spent: total });
    }
  }
  const byAge: ChurnGroup[] = AGE_GROUPS.map((label) => {
    const r = groups.get(label)!;
    return {
      label,
      customers: r.customers,
      churned: r.churned,
      avgVisits: r.churned ? Math.round((r.visits / r.churned) * 10) / 10 : 0,
      avgSpent: r.churned ? Math.round(r.spent / r.churned) : 0,
    };
  }).filter((g) => g.customers > 0);
  const visited = byAge.reduce((s, g) => s + g.customers, 0);
  churned.sort((a, b) => a.daysSince - b.daysSince);
  return { visited, churnedCount: churned.length, byAge, churned };
}

export function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

/** 동네 입력값 정리: 앞뒤 공백 제거, 연속 공백 1칸, 30자 이내. 비면 null */
export function normalizeArea(raw: unknown): string | null {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ");
  return s ? s.slice(0, 30) : null;
}

/** 동네별 매출·건수 + 동네별 고객 수. 매출 큰 순, 최대 limit 개 + "기타 동네" 묶음 + "미입력" */
export function areaBreakdown(
  payments: PaymentLite[],
  customers: { id: string; area: string | null }[],
  limit = 15
) {
  const areaOf = new Map(customers.map((c) => [c.id, normalizeArea(c.area)]));
  const people = new Map<string, number>();
  for (const c of customers) {
    const a = normalizeArea(c.area) ?? "미입력";
    people.set(a, (people.get(a) ?? 0) + 1);
  }
  const map = new Map<string, Bucket>();
  for (const p of payments) {
    const a = (p.customerId ? areaOf.get(p.customerId) : null) ?? "미입력";
    add(map, a, p.amount);
  }
  for (const a of people.keys()) if (!map.has(a)) map.set(a, { label: a, amount: 0, count: 0 });
  const named = [...map.values()].filter((b) => b.label !== "미입력").sort((a, b) => b.amount - a.amount || b.count - a.count);
  const top = named.slice(0, limit);
  const rest = named.slice(limit);
  const rows = top.map((b) => ({ ...b, customers: people.get(b.label) ?? 0 }));
  if (rest.length) {
    rows.push({
      label: `기타 ${rest.length}곳`,
      amount: rest.reduce((s, b) => s + b.amount, 0),
      count: rest.reduce((s, b) => s + b.count, 0),
      customers: rest.reduce((s, b) => s + (people.get(b.label) ?? 0), 0),
    });
  }
  const none = map.get("미입력");
  if (none && (none.count > 0 || (people.get("미입력") ?? 0) > 0)) rows.push({ ...none, customers: people.get("미입력") ?? 0 });
  return rows;
}
