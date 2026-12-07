// 매출 통계 · 이탈 분석 계산 (src/lib/sales-stats.ts) — DB 없이 실행
//   node --test tests/local/sales-stats.test.mjs   (Node 22.18+ 의 TypeScript 타입 제거 기능 사용)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageGroup, churnAnalysis, kstParts, parseBirthYear, salesBreakdown } from "../../src/lib/sales-stats.ts";

test("한국 시간 기준으로 나눈다: UTC 15:30 = 다음날 00시(KST)", () => {
  assert.deepEqual(kstParts("2026-03-31T15:30:00Z"), { year: 2026, month: 4, weekday: 3, hour: 0 });
  assert.deepEqual(kstParts("2026-12-31T15:00:00Z"), { year: 2027, month: 1, weekday: 5, hour: 0 });
});

test("연령대: 연 나이, 미입력·미래 연도 처리", () => {
  assert.equal(ageGroup(1996, 2026), "30대");
  assert.equal(ageGroup(2007, 2026), "10대 이하");
  assert.equal(ageGroup(1966, 2026), "60대 이상");
  assert.equal(ageGroup(1967, 2026), "50대");
  assert.equal(ageGroup(null, 2026), "미입력");
  assert.equal(ageGroup(2030, 2026), "미입력");
});

test("출생연도 입력 검사", () => {
  const now = new Date("2026-12-07T00:00:00Z");
  assert.equal(parseBirthYear("", now), null);
  assert.equal(parseBirthYear(" 1990 ", now), 1990);
  assert.equal(parseBirthYear("90", now), "invalid");
  assert.equal(parseBirthYear("1899", now), "invalid");
  assert.equal(parseBirthYear("2027", now), "invalid");
});

test("월·요일·시간·연령별 합계와 건수", () => {
  const births = new Map([["a", 1996], ["b", null]]);
  const r = salesBreakdown(
    [
      { amount: 30000, at: "2026-01-05T01:00:00Z", customerId: "a" }, // 1월 5일(월) 10시
      { amount: 20000, at: "2026-01-05T05:00:00Z", customerId: "b" }, // 1월 5일(월) 14시, 출생연도 없음
      { amount: 50000, at: "2026-03-07T03:00:00Z", customerId: null }, // 3월 7일(토) 12시, 비회원
    ],
    births
  );
  assert.equal(r.total, 100000);
  assert.equal(r.count, 3);
  assert.equal(r.byMonth.length, 12);
  assert.deepEqual(r.byMonth[0], { label: "1월", amount: 50000, count: 2 });
  assert.deepEqual(r.byMonth[2], { label: "3월", amount: 50000, count: 1 });
  assert.equal(r.byWeekday[0].label, "월");
  assert.deepEqual(r.byWeekday[0], { label: "월", amount: 50000, count: 2 });
  assert.deepEqual(r.byWeekday[5], { label: "토", amount: 50000, count: 1 });
  assert.deepEqual(r.byHour.map((h) => h.label), ["10시", "11시", "12시", "13시", "14시"]);
  assert.deepEqual(r.byAge.find((g) => g.label === "30대"), { label: "30대", amount: 30000, count: 1 });
  assert.deepEqual(r.byAge.find((g) => g.label === "미입력"), { label: "미입력", amount: 70000, count: 2 });
});

test("빈 데이터", () => {
  const r = salesBreakdown([], new Map());
  assert.equal(r.total, 0);
  assert.equal(r.byHour.length, 0);
  assert.equal(r.byAge.some((g) => g.label === "미입력"), false);
});

test("이탈 분석: 기준일 초과만 이탈, 같은 날 예약+결제는 1회 방문, 방문 없는 고객 제외", () => {
  const now = new Date("2026-12-07T03:00:00Z");
  const customers = [
    { id: "a", name: "가", birthYear: 1996 }, // 30대, 마지막 방문 120일 전 → 이탈
    { id: "b", name: "나", birthYear: 1996 }, // 30대, 10일 전 → 유지
    { id: "c", name: "다", birthYear: null }, // 미입력, 200일 전 → 이탈
    { id: "d", name: "라", birthYear: 1980 }, // 방문 기록 없음 → 제외
  ];
  const ago = (d) => new Date(now.getTime() - d * 86400000).toISOString();
  const visits = [
    { customerId: "a", at: ago(150) },
    { customerId: "a", at: ago(120) },
    { customerId: "b", at: ago(10) },
  ];
  const payments = [
    { customerId: "a", amount: 40000, at: ago(120) }, // a 의 120일 전 예약과 같은 날
    { customerId: "c", amount: 10000, at: ago(200) },
  ];
  const r = churnAnalysis(customers, visits, payments, 90, now);
  assert.equal(r.visited, 3);
  assert.equal(r.churnedCount, 2);
  const g30 = r.byAge.find((g) => g.label === "30대");
  assert.deepEqual(g30, { label: "30대", customers: 2, churned: 1, avgVisits: 2, avgSpent: 40000 });
  assert.deepEqual(r.churned.map((c) => [c.id, c.daysSince, c.visits]), [["a", 120, 2], ["c", 200, 1]]);
  assert.equal(r.byAge.some((g) => g.label === "40대"), false);
});

test("동네별: 공백 정리, 매출 순, 기타 묶음, 미입력, 고객 수", async () => {
  const { areaBreakdown, normalizeArea } = await import("../../src/lib/sales-stats.ts");
  assert.equal(normalizeArea("  역삼   1동 "), "역삼 1동");
  assert.equal(normalizeArea("   "), null);
  const customers = [
    { id: "a", area: "역삼동" }, { id: "b", area: " 역삼동" }, { id: "c", area: "삼성동" },
    { id: "d", area: "대치동" }, { id: "e", area: null },
  ];
  const at = "2026-01-05T01:00:00Z";
  const rows = areaBreakdown(
    [
      { amount: 10000, at, customerId: "a" }, { amount: 20000, at, customerId: "b" },
      { amount: 50000, at, customerId: "c" }, { amount: 5000, at, customerId: "e" }, { amount: 7000, at, customerId: null },
    ],
    customers,
    1
  );
  assert.deepEqual(rows, [
    { label: "삼성동", amount: 50000, count: 1, customers: 1 },
    { label: "기타 2곳", amount: 30000, count: 2, customers: 3 },
    { label: "미입력", amount: 12000, count: 2, customers: 1 },
  ]);
});
