// 지출 장부 상수·계산 (순수 함수, tests/local/expenses.test.mjs)

export const EXPENSE_CATEGORIES = [
  { key: "product", label: "제품비" },
  { key: "marketing", label: "마케팅" },
  { key: "rent", label: "월세·관리비" },
  { key: "tax", label: "세금" },
  { key: "etc", label: "기타 잡비" },
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]["key"];

export const EXPENSE_METHODS = [
  { key: "card", label: "카드" },
  { key: "cash", label: "현금" },
  { key: "transfer", label: "계좌이체" },
] as const;
export type ExpenseMethod = (typeof EXPENSE_METHODS)[number]["key"];

export const categoryLabel = (k: string) => EXPENSE_CATEGORIES.find((c) => c.key === k)?.label ?? k;
export const methodLabel = (k: string) => EXPENSE_METHODS.find((m) => m.key === k)?.label ?? k;

export type ExpenseLite = { category: string; method: string; amount: number };
export type ShareRow = { key: string; label: string; amount: number; ofRevenue: number; ofExpense: number };

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

/** 매출 대비 지출 요약: 항목별·지출수단별 금액, 매출 대비 %, 지출 중 % */
export function summarizeExpenses(revenue: number, expenses: ExpenseLite[]) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const sumBy = (key: "category" | "method", k: string) =>
    expenses.filter((e) => e[key] === k).reduce((s, e) => s + e.amount, 0);
  const byCategory: ShareRow[] = EXPENSE_CATEGORIES.map((c) => {
    const amount = sumBy("category", c.key);
    return { key: c.key, label: c.label, amount, ofRevenue: pct(amount, revenue), ofExpense: pct(amount, total) };
  });
  const byMethod: ShareRow[] = EXPENSE_METHODS.map((m) => {
    const amount = sumBy("method", m.key);
    return { key: m.key, label: m.label, amount, ofRevenue: pct(amount, revenue), ofExpense: pct(amount, total) };
  });
  return {
    revenue,
    total,
    profit: revenue - total,
    expenseRatio: pct(total, revenue),
    profitRatio: revenue > 0 ? pct(revenue - total, revenue) : 0,
    byCategory,
    byMethod,
  };
}

/** "2026-12" 형식 검사 → [연, 월]. 아니면 null */
export function parseYearMonth(v: string | undefined): [number, number] | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(v ?? "");
  return m ? [Number(m[1]), Number(m[2])] : null;
}

export function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const i = year * 12 + (month - 1) + delta;
  return [Math.floor(i / 12), (i % 12) + 1];
}

export const ym = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

/** 지출 입력 검사. 오류면 한국어 메시지 */
export function validateExpense(input: { spentOn: string; category: string; method: string; amount: string; memo: string }):
  | { ok: true; value: { spent_on: string; category: ExpenseCategory; method: ExpenseMethod; amount: number; memo: string | null } }
  | { ok: false; error: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.spentOn) || Number.isNaN(new Date(`${input.spentOn}T00:00:00Z`).getTime())) {
    return { ok: false, error: "지출 날짜를 확인해주세요." };
  }
  if (!EXPENSE_CATEGORIES.some((c) => c.key === input.category)) return { ok: false, error: "지출 항목을 선택해주세요." };
  if (!EXPENSE_METHODS.some((m) => m.key === input.method)) return { ok: false, error: "지출 수단을 선택해주세요." };
  const amount = Number(String(input.amount).replace(/[,\s원]/g, ""));
  if (!Number.isInteger(amount) || amount <= 0 || amount > 1_000_000_000) return { ok: false, error: "금액을 확인해주세요." };
  const memo = input.memo.trim();
  if (memo.length > 200) return { ok: false, error: "메모는 200자까지 입력할 수 있어요." };
  return {
    ok: true,
    value: {
      spent_on: input.spentOn,
      category: input.category as ExpenseCategory,
      method: input.method as ExpenseMethod,
      amount,
      memo: memo || null,
    },
  };
}
