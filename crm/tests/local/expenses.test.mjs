// 지출 장부 계산 (src/lib/expenses.ts) — DB 없이 실행
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseYearMonth, shiftMonth, summarizeExpenses, validateExpense } from "../../src/lib/expenses.ts";

test("매출 대비·지출 중 비중, 남는 금액", () => {
  const s = summarizeExpenses(1_000_000, [
    { category: "product", method: "card", amount: 150_000 },
    { category: "rent", method: "transfer", amount: 300_000 },
    { category: "etc", method: "cash", amount: 50_000 },
  ]);
  assert.equal(s.total, 500_000);
  assert.equal(s.profit, 500_000);
  assert.equal(s.expenseRatio, 50);
  assert.deepEqual(s.byCategory.find((r) => r.key === "rent"), { key: "rent", label: "월세·관리비", amount: 300_000, ofRevenue: 30, ofExpense: 60 });
  assert.deepEqual(s.byMethod.find((r) => r.key === "cash"), { key: "cash", label: "현금", amount: 50_000, ofRevenue: 5, ofExpense: 10 });
  assert.equal(s.byCategory.length, 5);
});

test("매출이 0이면 매출 대비 0%, 적자 표시", () => {
  const s = summarizeExpenses(0, [{ category: "tax", method: "card", amount: 10_000 }]);
  assert.equal(s.expenseRatio, 0);
  assert.equal(s.profit, -10_000);
  assert.equal(s.byCategory.find((r) => r.key === "tax").ofExpense, 100);
});

test("월 이동·형식 검사", () => {
  assert.deepEqual(shiftMonth(2026, 1, -1), [2025, 12]);
  assert.deepEqual(shiftMonth(2026, 12, 1), [2027, 1]);
  assert.deepEqual(shiftMonth(2026, 6, -5), [2026, 1]);
  assert.deepEqual(parseYearMonth("2026-03"), [2026, 3]);
  assert.equal(parseYearMonth("2026-13"), null);
  assert.equal(parseYearMonth("x"), null);
});

test("입력 검사", () => {
  const ok = validateExpense({ spentOn: "2026-12-07", category: "product", method: "cash", amount: "150,000", memo: " 샴푸 " });
  assert.deepEqual(ok, { ok: true, value: { spent_on: "2026-12-07", category: "product", method: "cash", amount: 150000, memo: "샴푸" } });
  assert.equal(validateExpense({ spentOn: "2026-12-07", category: "food", method: "cash", amount: "1", memo: "" }).ok, false);
  assert.equal(validateExpense({ spentOn: "2026-12-07", category: "tax", method: "coin", amount: "1", memo: "" }).ok, false);
  assert.equal(validateExpense({ spentOn: "2026-12-07", category: "tax", method: "card", amount: "0", memo: "" }).ok, false);
  assert.equal(validateExpense({ spentOn: "2026-12-07", category: "tax", method: "card", amount: "1.5", memo: "" }).ok, false);
  assert.equal(validateExpense({ spentOn: "12/07", category: "tax", method: "card", amount: "1", memo: "" }).ok, false);
  assert.equal(validateExpense({ spentOn: "2026-12-07", category: "tax", method: "card", amount: "1", memo: "a".repeat(201) }).ok, false);
});
