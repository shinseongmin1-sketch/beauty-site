import Link from "next/link";
import { format } from "date-fns";
import { requireBusinessContext } from "@/lib/business";
import { requireAccess } from "@/lib/permissions";
import { hasStatsOption, StatsOptionLocked } from "@/components/stats-option-lock";
import { fetchAll } from "@/lib/fetch-all";
import { kstDateTime } from "@/lib/kst";
import { kstParts } from "@/lib/sales-stats";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_METHODS,
  categoryLabel,
  methodLabel,
  parseYearMonth,
  shiftMonth,
  summarizeExpenses,
  ym,
  type ShareRow,
} from "@/lib/expenses";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { StatCard } from "../../stat-bars";
import { addExpense, deleteExpense } from "./actions";

type ExpenseRow = { id: string; spent_on: string; category: string; method: string; amount: number; memo: string | null };
const TREND_MONTHS = 6;

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; error?: string; saved?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, business, profile } = await requireBusinessContext();
  requireAccess(profile.role, "sales");
  if (!(await hasStatsOption(supabase, business.id))) return <StatsOptionLocked title="지출관리" isOwner={profile.role === "owner"} />;

  const nowDate = new Date();
  const now = kstParts(nowDate.toISOString());
  const [year, month] = parseYearMonth(sp.month) ?? [now.year, now.month];
  const cur = ym(year, month);
  const [ty, tm] = shiftMonth(year, month, -(TREND_MONTHS - 1));
  const [ny, nm] = shiftMonth(year, month, 1);
  const [py, pm] = shiftMonth(year, month, -1);
  const rangeStart = `${ym(ty, tm)}-01`;
  const rangeEnd = `${ym(ny, nm)}-01`;

  const [payments, expenses] = await Promise.all([
    fetchAll<{ amount: number; paid_at: string }>((from, to) =>
      supabase
        .from("payments")
        .select("amount, paid_at")
        .eq("business_id", business.id)
        .eq("status", "paid")
        .gte("paid_at", kstDateTime(rangeStart).toISOString())
        .lt("paid_at", kstDateTime(rangeEnd).toISOString())
        .order("paid_at")
        .range(from, to)
    ),
    fetchAll<ExpenseRow>((from, to) =>
      supabase
        .from("expenses")
        .select("id, spent_on, category, method, amount, memo")
        .eq("business_id", business.id)
        .gte("spent_on", rangeStart)
        .lt("spent_on", rangeEnd)
        .order("spent_on", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to)
    ),
  ]);

  const revenueOf = (y: number, m: number) =>
    payments.filter((p) => { const k = kstParts(p.paid_at); return k.year === y && k.month === m; }).reduce((s, p) => s + p.amount, 0);
  const expensesOf = (y: number, m: number) => expenses.filter((e) => e.spent_on.startsWith(ym(y, m)));

  const monthExpenses = expensesOf(year, month);
  const summary = summarizeExpenses(revenueOf(year, month), monthExpenses);
  const trend = Array.from({ length: TREND_MONTHS }, (_, i) => {
    const [y, m] = shiftMonth(year, month, -i);
    const s = summarizeExpenses(revenueOf(y, m), expensesOf(y, m));
    return { label: `${y}.${String(m).padStart(2, "0")}`, ...s };
  });

  const today = `${ym(now.year, now.month)}-${String(new Date(nowDate.getTime() + 9 * 3600_000).getUTCDate()).padStart(2, "0")}`;
  const defaultDate = cur === ym(now.year, now.month) ? today : `${cur}-01`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">지출관리</h1>
        <p className="mt-1.5 text-[15px] text-muted">지출을 기록하면 매출 대비 항목별 비중과 남는 금액을 계산해 드려요.</p>
      </div>

      <div className="flex items-center gap-2">
        <Link href={`/dashboard/sales/expenses?month=${ym(py, pm)}`} className="rounded-xl border border-border bg-card px-3 py-2 text-sm hover:bg-background" aria-label="이전 달">
          ‹
        </Link>
        <span className="min-w-[7rem] text-center text-lg font-semibold">
          {year}년 {month}월
        </span>
        <Link href={`/dashboard/sales/expenses?month=${ym(ny, nm)}`} className="rounded-xl border border-border bg-card px-3 py-2 text-sm hover:bg-background" aria-label="다음 달">
          ›
        </Link>
        {cur !== ym(now.year, now.month) && (
          <Link href="/dashboard/sales/expenses" className="ml-2 text-sm text-accent hover:underline">
            이번 달
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="매출" value={`${summary.revenue.toLocaleString()}원`} sub="결제 완료 기준" />
        <StatCard label="지출" value={`${summary.total.toLocaleString()}원`} sub={summary.revenue > 0 ? `매출의 ${summary.expenseRatio}%` : undefined} />
        <StatCard label="남는 금액" value={`${summary.profit.toLocaleString()}원`} sub={summary.revenue > 0 ? `매출의 ${summary.profitRatio}%` : undefined} />
        <StatCard
          label="현금 지출"
          value={`${(summary.byMethod.find((m) => m.key === "cash")?.amount ?? 0).toLocaleString()}원`}
          sub={summary.total > 0 ? `지출의 ${summary.byMethod.find((m) => m.key === "cash")?.ofExpense ?? 0}%` : undefined}
        />
      </div>

      <form action={addExpense} className="grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-6">
        <input type="hidden" name="month" value={cur} />
        <label className="col-span-1 text-sm">
          <span className="mb-1 block font-medium">날짜</span>
          <input type="date" name="spent_on" required defaultValue={defaultDate} className="w-full rounded-lg border border-border px-3 py-2" />
        </label>
        <label className="col-span-1 text-sm">
          <span className="mb-1 block font-medium">항목</span>
          <select name="category" required className="w-full rounded-lg border border-border px-3 py-2">
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="col-span-1 text-sm">
          <span className="mb-1 block font-medium">지출 수단</span>
          <select name="method" required className="w-full rounded-lg border border-border px-3 py-2">
            {EXPENSE_METHODS.map((m) => (
              <option key={m.key} value={m.key}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="col-span-1 text-sm">
          <span className="mb-1 block font-medium">금액 (원)</span>
          <input type="number" name="amount" required min={1} step={1} inputMode="numeric" placeholder="예: 150000" className="w-full rounded-lg border border-border px-3 py-2" />
        </label>
        <label className="col-span-2 text-sm md:col-span-1">
          <span className="mb-1 block font-medium">메모 (선택)</span>
          <input name="memo" maxLength={200} placeholder="예: 샴푸 10개" className="w-full rounded-lg border border-border px-3 py-2" />
        </label>
        <div className="col-span-2 flex items-end md:col-span-1">
          <SubmitButton pendingText="저장 중…" className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
            + 지출 추가
          </SubmitButton>
        </div>
        {sp.error && <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 md:col-span-6">{sp.error}</p>}
        {sp.saved && !sp.error && <p className="col-span-2 text-sm text-accent md:col-span-6">저장했습니다.</p>}
      </form>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ShareTable title="항목별 지출 비중" rows={summary.byCategory} hasRevenue={summary.revenue > 0} />
        <ShareTable title="지출 수단별 비중" rows={summary.byMethod} hasRevenue={summary.revenue > 0} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <h2 className="border-b border-border p-4 font-semibold text-foreground">최근 {TREND_MONTHS}개월</h2>
        <table className="w-full min-w-[520px] text-sm">
          <thead className="text-left text-muted">
            <tr className="border-b border-border">
              <th className="p-3 font-medium">월</th>
              <th className="p-3 font-medium">매출</th>
              <th className="p-3 font-medium">지출</th>
              <th className="p-3 font-medium">지출 비율</th>
              <th className="p-3 font-medium">남는 금액</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {trend.map((t) => (
              <tr key={t.label}>
                <td className="p-3">{t.label}</td>
                <td className="p-3">{t.revenue.toLocaleString()}원</td>
                <td className="p-3">{t.total.toLocaleString()}원</td>
                <td className="p-3">{t.revenue > 0 ? `${t.expenseRatio}%` : "-"}</td>
                <td className={`p-3 ${t.profit < 0 ? "text-red-600" : ""}`}>{t.profit.toLocaleString()}원</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <h2 className="border-b border-border p-4 font-semibold text-foreground">
          {month}월 지출 내역 <span className="text-sm font-normal text-muted">({monthExpenses.length}건)</span>
        </h2>
        {monthExpenses.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">이 달에 기록한 지출이 없습니다.</p>
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th className="p-3 font-medium">날짜</th>
                <th className="p-3 font-medium">항목</th>
                <th className="p-3 font-medium">수단</th>
                <th className="p-3 font-medium">금액</th>
                <th className="p-3 font-medium">메모</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {monthExpenses.map((e) => (
                <tr key={e.id}>
                  <td className="p-3">{format(new Date(`${e.spent_on}T00:00:00`), "MM.dd")}</td>
                  <td className="p-3">{categoryLabel(e.category)}</td>
                  <td className="p-3">{methodLabel(e.method)}</td>
                  <td className="p-3">{e.amount.toLocaleString()}원</td>
                  <td className="max-w-[16rem] truncate p-3 text-muted">{e.memo ?? ""}</td>
                  <td className="p-3 text-right">
                    <form action={deleteExpense.bind(null, e.id, cur)}>
                      <ConfirmSubmitButton message="이 지출 기록을 삭제할까요?">삭제</ConfirmSubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function ShareTable({ title, rows, hasRevenue }: { title: string; rows: ShareRow[]; hasRevenue: boolean }) {
  const max = Math.max(0, ...rows.map((r) => r.amount));
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <h2 className="font-semibold text-foreground">{title}</h2>
        <p className="mt-0.5 text-xs text-muted">막대 = 금액 · 오른쪽 = 매출 대비 % / 지출 중 %</p>
      </div>
      <ul className="space-y-2.5 p-4">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
            <span>{r.label}</span>
            <div>
              <div className="h-2.5 rounded-full bg-background">
                <div className="h-2.5 rounded-full bg-accent" style={{ width: `${max > 0 ? (r.amount / max) * 100 : 0}%` }} />
              </div>
              <p className="mt-1 text-xs text-muted">{r.amount.toLocaleString()}원</p>
            </div>
            <span className="text-right text-xs text-muted">
              {hasRevenue ? `매출 ${r.ofRevenue}%` : "매출 -"}
              <br />
              지출 {r.ofExpense}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
