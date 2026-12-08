import Link from "next/link";
import { format } from "date-fns";
import { requireBusinessContext } from "@/lib/business";
import { requireAccess } from "@/lib/permissions";
import { hasStatsOption, StatsOptionLocked } from "@/components/stats-option-lock";
import { fetchAll } from "@/lib/fetch-all";
import { churnAnalysis, percent } from "@/lib/sales-stats";
import { StatCard } from "../../stat-bars";

const OPTIONS = [2, 3, 6] as const; // 개월
const LIST_LIMIT = 100;

export default async function ChurnPage({ searchParams }: { searchParams: Promise<{ months?: string }> }) {
  const sp = await searchParams;
  const { supabase, business, profile } = await requireBusinessContext();
  requireAccess(profile.role, "revisit");
  if (!(await hasStatsOption(supabase, business.id))) return <StatsOptionLocked title="이탈 고객 분석" isOwner={profile.role === "owner"} />;
  const months = OPTIONS.find((m) => String(m) === sp.months) ?? 3;

  const [customers, visits, payments] = await Promise.all([
    fetchAll<{ id: string; name: string; birth_year: number | null }>((from, to) =>
      supabase.from("customers").select("id, name, birth_year").eq("business_id", business.id).order("id").range(from, to)
    ),
    fetchAll<{ customer_id: string; start_time: string }>((from, to) =>
      supabase
        .from("reservations")
        .select("customer_id, start_time")
        .eq("business_id", business.id)
        .eq("status", "completed")
        .not("customer_id", "is", null)
        .order("id")
        .range(from, to)
    ),
    fetchAll<{ customer_id: string; amount: number; paid_at: string | null; created_at: string }>((from, to) =>
      supabase
        .from("payments")
        .select("customer_id, amount, paid_at, created_at")
        .eq("business_id", business.id)
        .eq("status", "paid")
        .not("customer_id", "is", null)
        .order("id")
        .range(from, to)
    ),
  ]);

  const result = churnAnalysis(
    customers.map((c) => ({ id: c.id, name: c.name, birthYear: c.birth_year })),
    visits.map((v) => ({ customerId: v.customer_id, at: v.start_time })),
    payments.map((p) => ({ customerId: p.customer_id, amount: p.amount, at: p.paid_at ?? p.created_at })),
    months * 30
  );
  const maxRate = Math.max(0, ...result.byAge.map((g) => percent(g.churned, g.customers)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">이탈 고객 분석</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          방문한 적이 있는 고객 중 마지막 방문(완료된 예약 또는 결제) 후 {months}개월({months * 30}일)이 지난 고객을 이탈로 봅니다.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">이탈 기준</span>
        {OPTIONS.map((m) => (
          <Link
            key={m}
            href={`/dashboard/customers/churn?months=${m}`}
            className={`rounded-xl border px-3 py-1.5 font-medium ${
              m === months ? "border-accent bg-accent text-white" : "border-border bg-card hover:bg-background"
            }`}
          >
            {m}개월
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="방문 고객" value={`${result.visited}명`} />
        <StatCard label="이탈 고객" value={`${result.churnedCount}명`} />
        <StatCard label="이탈률" value={`${percent(result.churnedCount, result.visited)}%`} />
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <h2 className="border-b border-border p-4 font-semibold text-foreground">연령대별 이탈</h2>
        {result.byAge.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">방문 기록이 있는 고객이 없습니다.</p>
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th className="p-3 font-medium">연령대</th>
                <th className="p-3 font-medium">방문 고객</th>
                <th className="p-3 font-medium">이탈</th>
                <th className="w-1/3 p-3 font-medium">이탈률</th>
                <th className="p-3 font-medium">이탈 고객 평균 방문</th>
                <th className="p-3 font-medium">이탈 고객 평균 결제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.byAge.map((g) => {
                const rate = percent(g.churned, g.customers);
                return (
                  <tr key={g.label}>
                    <td className="p-3 font-medium text-foreground">{g.label}</td>
                    <td className="p-3">{g.customers}명</td>
                    <td className="p-3">{g.churned}명</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2.5 flex-1 rounded-full bg-background">
                          <div className="h-2.5 rounded-full bg-red-400" style={{ width: `${maxRate > 0 ? (rate / maxRate) * 100 : 0}%` }} />
                        </div>
                        <span className="w-12 text-right">{rate}%</span>
                      </div>
                    </td>
                    <td className="p-3">{g.churned ? `${g.avgVisits}회` : "-"}</td>
                    <td className="p-3">{g.churned ? `${g.avgSpent.toLocaleString()}원` : "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <p className="border-t border-border p-3 text-xs text-muted">
          연령대는 고객 출생연도 기준(연 나이)입니다. 출생연도가 없는 고객은 &quot;미입력&quot;으로 표시되며, 고객 상세 &gt; 기본정보에서 입력할 수 있어요.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <h2 className="border-b border-border p-4 font-semibold text-foreground">
          이탈 고객 목록 <span className="text-sm font-normal text-muted">(최근 이탈 순{result.churned.length > LIST_LIMIT ? `, ${LIST_LIMIT}명까지` : ""})</span>
        </h2>
        {result.churned.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">이탈 고객이 없습니다.</p>
        ) : (
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th className="p-3 font-medium">이름</th>
                <th className="p-3 font-medium">연령대</th>
                <th className="p-3 font-medium">마지막 방문</th>
                <th className="p-3 font-medium">경과</th>
                <th className="p-3 font-medium">방문 횟수</th>
                <th className="p-3 font-medium">누적 결제</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.churned.slice(0, LIST_LIMIT).map((c) => (
                <tr key={c.id}>
                  <td className="p-3">
                    <Link href={`/dashboard/customers/${c.id}`} className="font-medium text-accent hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="p-3">{c.ageGroup}</td>
                  <td className="p-3">{format(new Date(c.lastVisit), "yyyy.MM.dd")}</td>
                  <td className="p-3">{c.daysSince}일</td>
                  <td className="p-3">{c.visits}회</td>
                  <td className="p-3">{c.spent.toLocaleString()}원</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
