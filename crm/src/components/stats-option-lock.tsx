import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ADDONS, formatWon } from "@/lib/billing/plans";

/** 통계 옵션 권한 (무료체험 중 무료, 그 외엔 결제한 기간 안). 판단은 DB(business_has_stats, 027). */
export async function hasStatsOption(supabase: SupabaseClient, businessId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("business_has_stats", { p_business: businessId });
  return !error && data === true;
}

/** 통계 옵션이 없을 때 보여주는 안내 (데이터는 그대로 보관되고, 옵션을 켜면 다시 보인다) */
export function StatsOptionLocked({ title, isOwner }: { title: string; isOwner: boolean }) {
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-[26px] font-bold text-foreground">{title}</h1>
      <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-sm" data-stats-locked>
        <p className="text-base font-bold text-foreground">🔒 {ADDONS.stats.label}에서 볼 수 있는 화면이에요</p>
        <p className="text-muted">
          {ADDONS.stats.desc}을(를) 월 {formatWon(ADDONS.stats.amount)}(VAT 포함)에 이용할 수 있습니다. 입력해 둔 매출·고객·지출 기록은 그대로 보관되며,
          옵션을 켜고 결제하면 바로 다시 보입니다.
        </p>
        {isOwner ? (
          <Link href="/dashboard/billing" className="inline-block rounded-xl bg-accent px-4 py-2.5 font-semibold text-white hover:bg-accent-hover">
            구독 설정에서 통계 옵션 켜기
          </Link>
        ) : (
          <p className="text-muted">대표님 계정의 [설정 &gt; 구독 설정]에서 켤 수 있어요.</p>
        )}
      </div>
    </div>
  );
}
