// 매니온 구독 가격 (VAT 포함 최종 결제금액, 월간만). DB 의 billing_addon_price() / subscription_payments CHECK(027)와 같은 값이어야 한다.
// 결제 금액은 브라우저 값을 쓰지 않고 항상 서버/DB 기준값으로 정한다 (여기 값은 화면 표시용).
export type BillingCycle = "monthly";

export const BILLING_PLANS: Record<BillingCycle, { label: string; amount: number; supply: number; vat: number; periodLabel: string }> = {
  monthly: { label: "기본 이용료", amount: 9900, supply: 9000, vat: 900, periodLabel: "1개월" },
};

export type AddonKey = "stats" | "videos";
export const ADDONS: Record<AddonKey, { label: string; desc: string; amount: number; supply: number; vat: number }> = {
  stats: { label: "통계 옵션", desc: "매출통계 · 이탈 고객 분석 · 지출관리", amount: 4000, supply: 3636, vat: 364 },
  videos: { label: "유료영상 옵션", desc: "영상 자료실의 관리·마케팅 영상", amount: 8000, supply: 7273, vat: 727 },
};

export type Addons = { stats: boolean; videos: boolean };

/** 옵션 포함 월 결제금액 (VAT 포함) */
export function monthlyPrice(a: Addons): { amount: number; supply: number; vat: number } {
  const base = BILLING_PLANS.monthly;
  const parts = [base, ...(a.stats ? [ADDONS.stats] : []), ...(a.videos ? [ADDONS.videos] : [])];
  return {
    amount: parts.reduce((s, p) => s + p.amount, 0),
    supply: parts.reduce((s, p) => s + p.supply, 0),
    vat: parts.reduce((s, p) => s + p.vat, 0),
  };
}

/** "기본 + 통계 + 유료영상" 같은 요금 구성 이름 */
export function planLabel(a: Addons): string {
  return ["기본", ...(a.stats ? ["통계"] : []), ...(a.videos ? ["유료영상"] : [])].join(" + ");
}

export const isBillingCycle = (v: unknown): v is BillingCycle => v === "monthly";

export const formatWon = (n: number) => `${n.toLocaleString("ko-KR")}원`;
