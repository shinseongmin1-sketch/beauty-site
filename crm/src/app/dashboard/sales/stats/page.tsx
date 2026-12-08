import Link from "next/link";
import { requireBusinessContext } from "@/lib/business";
import { requireAccess } from "@/lib/permissions";
import { hasStatsOption, StatsOptionLocked } from "@/components/stats-option-lock";
import { fetchAll } from "@/lib/fetch-all";
import { kstDateTime } from "@/lib/kst";
import { areaBreakdown, kstParts, percent, salesBreakdown, type PaymentLite } from "@/lib/sales-stats";
import { StatBars, StatCard } from "../../stat-bars";

type PaymentRow = { amount: number; paid_at: string | null; created_at: string; customer_id: string | null };

export default async function SalesStatsPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const sp = await searchParams;
  const { supabase, business, profile } = await requireBusinessContext();
  requireAccess(profile.role, "sales");
  if (!(await hasStatsOption(supabase, business.id))) return <StatsOptionLocked title="매출통계" isOwner={profile.role === "owner"} />;

  const thisYear = kstParts(new Date().toISOString()).year;
  const year = /^\d{4}$/.test(sp.year ?? "") ? Math.min(Math.max(Number(sp.year), 2000), thisYear) : thisYear;
  const month = /^(1[0-2]|[1-9])$/.test(sp.month ?? "") ? Number(sp.month) : null; // null = 1년 전체

  const start = kstDateTime(`${year}-01-01`);
  const end = kstDateTime(`${year + 1}-01-01`);

  const [payments, customers] = await Promise.all([
    fetchAll<PaymentRow>((from, to) =>
      supabase
        .from("payments")
        .select("amount, paid_at, created_at, customer_id")
        .eq("business_id", business.id)
        .eq("status", "paid")
        .gte("paid_at", start.toISOString())
        .lt("paid_at", end.toISOString())
        .order("paid_at")
        .range(from, to)
    ),
    fetchAll<{ id: string; birth_year: number | null; area: string | null }>((from, to) =>
      supabase.from("customers").select("id, birth_year, area").eq("business_id", business.id).order("id").range(from, to)
    ),
  ]);

  const birthYears = new Map(customers.map((c) => [c.id, c.birth_year]));
  const all: PaymentLite[] = payments.map((p) => ({ amount: p.amount, at: p.paid_at ?? p.created_at, customerId: p.customer_id }));
  const yearly = salesBreakdown(all, birthYears);
  const scoped = month ? salesBreakdown(all.filter((p) => kstParts(p.at).month === month), birthYears) : yearly;
  const scopeLabel = month ? `${year}년 ${month}월` : `${year}년 전체`;
  const average = scoped.count > 0 ? Math.round(scoped.total / scoped.count) : 0;

  const withBirth = customers.filter((c) => c.birth_year).length;
  const withArea = customers.filter((c) => c.area).length;
  const scopedPayments = month ? all.filter((p) => kstParts(p.at).month === month) : all;
  const byArea = areaBreakdown(scopedPayments, customers).map((r) => ({ ...r, label: `${r.label} · ${r.customers}명` }));
  const years = Array.from({ length: 3 }, (_, i) => thisYear - i);
  const q = (y: number, m: number | null) => `/dashboard/sales/stats?year=${y}${m ? `&month=${m}` : ""}`;
  const chip = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors ${
      active ? "border-accent bg-accent text-white" : "border-border bg-card text-foreground hover:bg-background"
    }`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">매출통계</h1>
        <p className="mt-1.5 text-[15px] text-muted">월별·요일별·시간별·연령별 매출과 결제 건수를 확인하세요. (결제 완료 기준)</p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {years.map((y) => (
            <Link key={y} href={q(y, null)} className={chip(y === year)}>
              {y}년
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link href={q(year, null)} className={chip(month === null)}>
            1년 전체
          </Link>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <Link key={m} href={q(year, m)} className={chip(month === m)}>
              {m}월
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label={`총 매출 (${scopeLabel})`} value={`${scoped.total.toLocaleString()}원`} />
        <StatCard label="매출 건수" value={`${scoped.count.toLocaleString()}건`} />
        <StatCard label="평균 결제금액" value={`${average.toLocaleString()}원`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StatBars title={`월별 매출 (${year}년)`} rows={yearly.byMonth} />
        <StatBars title={`요일별 매출 (${scopeLabel})`} rows={scoped.byWeekday} />
        <StatBars title={`시간별 매출 (${scopeLabel})`} rows={scoped.byHour} note="결제 시각 기준" />
        <StatBars
          title={`연령별 매출 (${scopeLabel})`}
          rows={scoped.byAge}
          note={`고객 출생연도 기준(연 나이). 출생연도 입력 고객 ${withBirth}/${customers.length}명 (${percent(withBirth, customers.length)}%) · 고객 상세에서 입력할 수 있어요.`}
        />
        <StatBars
          title={`동네별 매출 (${scopeLabel})`}
          rows={byArea}
          labelWidth="wide"
          note={`고객 동네 기준 · ○명 = 그 동네 고객 수. 동네 입력 고객 ${withArea}/${customers.length}명 (${percent(withArea, customers.length)}%)`}
        />
      </div>
    </div>
  );
}
