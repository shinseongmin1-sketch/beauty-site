import { format } from "date-fns";
import { requireBusinessContext } from "@/lib/business";
import { ADDONS, formatWon, isBillingCycle, monthlyPrice, planLabel, type BillingCycle } from "@/lib/billing/plans";
import { AddonsForm } from "./addons-form";
import { CardRegisterForm } from "./card-form";
import { PayNowForm } from "./pay-now-form";
import { CancelAutoRenewalButton } from "./cancel-button";
import { recheckPendingPayment } from "./actions";
import { ResumeAutoRenewalForm } from "./resume-form";
import { WidgetPayForm } from "./widget-pay-form";

const fmt = (v: string | null | undefined) => (v ? format(new Date(v), "yyyy.MM.dd HH:mm") : "-");
const fmtDate = (v: string | null | undefined) => (v ? format(new Date(v), "yyyy.MM.dd") : "-");

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  paid: { ok: true, text: "결제가 완료되었습니다. 지금부터 바로 이용할 수 있습니다." },
  registered: { ok: true, text: "결제수단이 등록되었습니다." },
  payment_failed: { ok: false, text: "결제에 실패했습니다. 카드·계좌 상태를 확인하거나 다른 결제수단으로 결제해주세요." },
  payment_pending: { ok: false, text: "결제 결과를 확인하고 있습니다. 잠시 후 이 화면을 새로고침해주세요." },
  payment_in_progress: { ok: false, text: "이미 진행 중인 결제가 있습니다. 잠시 후 새로고침해주세요." },
  already_active: { ok: false, text: "현재 이용 중이라 지금 결제할 필요가 없습니다." },
  payment_method_required: { ok: false, text: "먼저 결제수단(카드 또는 계좌)을 등록해주세요." },
  consent_required: { ok: false, text: "자동결제 안내에 동의해주세요." },
  card_register_failed: { ok: false, text: "결제수단 등록에 실패했습니다. 다시 시도해주세요." },
  card_register_canceled: { ok: false, text: "결제수단 등록이 취소되었습니다." },
  customer_mismatch: { ok: false, text: "잘못된 결제 요청입니다. 다시 시도해주세요." },
  forbidden: { ok: false, text: "대표 계정만 결제를 관리할 수 있습니다." },
  canceled: { ok: true, text: "자동결제가 해지되었습니다." },
  already_canceled: { ok: false, text: "이미 자동결제가 해지된 상태입니다." },
  not_cancellable: { ok: false, text: "해지할 자동결제가 없습니다." },
  cancel_failed: { ok: false, text: "자동결제 해지에 실패했습니다. 잠시 후 다시 시도해주세요." },
  rechecked: { ok: true, text: "확인이 끝났습니다. 진행 중인 결제가 없으니 다시 결제할 수 있습니다." },
  resumed: { ok: true, text: "구독이 연장되었습니다. 결제일에 등록된 결제수단으로 자동결제됩니다." },
  not_resumable: { ok: false, text: "이용기간이 끝나 연장할 수 없습니다. 아래 결제하기로 다시 이용해주세요." },
  resume_failed: { ok: false, text: "구독 연장에 실패했습니다. 잠시 후 다시 시도해주세요." },
  widget_canceled: { ok: false, text: "결제가 취소되었습니다." },
  addons_saved: { ok: true, text: "요금 옵션을 저장했습니다. 다음 결제부터 바뀐 금액으로 결제됩니다." },
  addons_failed: { ok: false, text: "요금 옵션을 저장하지 못했습니다. 잠시 후 다시 시도해주세요." },
  invalid_request: { ok: false, text: "잘못된 결제 요청입니다. 다시 시도해주세요." },
};

/** 지금부터 그 시각까지 남은 일수 (요청마다 서버에서 한 번 계산) */
function daysUntil(iso: string | null | undefined): number {
  return iso ? (new Date(iso).getTime() - Date.now()) / 86_400_000 : 0;
}

function labelOf(status: string, reason: string | null, awaiting: boolean, prepaid: boolean) {
  if (awaiting) return "자동결제 처리 중";
  if (prepaid) return "이용 중 (직접 결제)";
  if (status === "trial") return "무료체험 중";
  if (status === "active") return "이용 중";
  if (status === "canceled") return "해지 예정";
  if (status === "suspended") return "이용 정지";
  if (reason === "payment_failed") return "결제 필요 (이용 제한)";
  if (reason === "cancelled") return "해지됨 (이용 제한)";
  return "이용 기간 종료 (이용 제한)";
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { supabase, profile, subscription } = await requireBusinessContext();
  const q = await searchParams;

  if (profile.role !== "owner") {
    return <p className="rounded-xl bg-card p-6 text-sm text-muted">구독 설정은 대표 계정만 관리할 수 있습니다.</p>;
  }

  const { data: row } = await supabase
    .from("subscriptions")
    .select("status, billing_cycle, trial_ends_at, current_period_start, current_period_end, expired_reason, auto_renew_consented_at, auto_renew_consent_version, addon_stats, addon_videos, stats_until")
    .maybeSingle();
  const { data: cardRows } = await supabase.rpc("billing_my_payment_method");
  type MethodRow = {
    method: "card" | "transfer" | null;
    card_company: string | null;
    card_number_masked: string | null;
    bank_name: string | null;
    account_number_masked: string | null;
  };
  const card = (cardRows as MethodRow[] | null)?.[0] ?? null;
  const { data: history } = await supabase
    .from("subscription_payments")
    .select("id, kind, billing_cycle, amount, supply_amount, vat_amount, status, period_start, period_end, requested_at, paid_at, addon_stats, addon_videos")
    .order("requested_at", { ascending: false })
    .limit(10);

  const cycle: BillingCycle = isBillingCycle(row?.billing_cycle) ? row.billing_cycle : "monthly";
  const addons = { stats: !!row?.addon_stats, videos: !!row?.addon_videos };
  const price = monthlyPrice(addons);
  const planName = planLabel(addons);
  const { data: videoAccess } = await supabase.from("business_video_access").select("expires_at").maybeSingle<{ expires_at: string | null }>();
  const blocked = !subscription.writable && !subscription.awaitingPayment;
  // 화면 표시용 결제수단 이름 (카드: "국민 5585****0000", 계좌: "국민은행 123-***-456 (계좌 자동이체)")
  const cardLabel = !card
    ? null
    : card.method === "transfer"
      ? `${card.bank_name ?? "계좌"} ${card.account_number_masked ?? ""}`.trim() + " (계좌 자동이체)"
      : `${card.card_company ?? "카드"} ${card.card_number_masked ?? ""}`.trim();
  // 자동결제 켜짐 = 결제수단 + 자동결제 동의 (체험/이용 중). 직접 결제(결제위젯)로 이용 중이면 동의 기록이 없다.
  const autoRenew = !!card && !!row?.auto_renew_consented_at && (row?.status === "trial" || row?.status === "active");
  const prepaid = row?.status === "active" && !autoRenew && subscription.writable;
  const nextCharge = !autoRenew ? null : row?.status === "trial" ? row.trial_ends_at : row?.current_period_end ?? null;
  const msgKey = q.paid ? "paid" : q.registered ? "registered" : q.canceled ? "canceled" : q.rechecked ? "rechecked" : q.resumed ? "resumed" : q.addons_saved ? "addons_saved" : q.error;
  const showRecheck = msgKey === "payment_pending" || msgKey === "payment_in_progress";
  // 자동결제 해지: 이용 중(active) 또는 카드를 등록한 체험 중이면 가능. 해지해도 이 종료 시각까지 이용한다.
  // 결제일이 지나 자동결제 결과를 확인 중(awaitingPayment)일 때도 해지는 접수한다 (S-3, 017).
  const usableUntil = row?.status === "trial" ? row.trial_ends_at : row?.current_period_end ?? null;
  const cancellable = (subscription.writable || subscription.awaitingPayment) && autoRenew;
  // 직접 결제를 미리 할 수 있는지 (남은 기간 31일 이내) — 최종 판단은 DB(billing_start_widget)가 한다
  const paidUntil = row?.status === "trial" ? row.trial_ends_at : row?.current_period_end ?? null;
  const daysLeft = daysUntil(paidUntil);
  const widgetTooEarly = subscription.writable && daysLeft > 31;
  const widgetNote = "카드·퀵계좌이체·토스페이·카카오페이·네이버페이·페이코 등으로 1회 결제합니다. 결제한 기간만 이용하며 자동결제되지 않습니다.";
  const canceledActive = row?.status === "canceled" && subscription.writable;
  const nowMs = new Date().getTime();
  const statsState =
    row?.status === "trial" && row.trial_ends_at && new Date(row.trial_ends_at).getTime() > nowMs
      ? `무료체험 중이라 지금은 무료로 열려 있어요 (${fmtDate(row.trial_ends_at)}까지)`
      : row?.stats_until && new Date(row.stats_until).getTime() > nowMs
        ? `${fmtDate(row.stats_until)}까지 이용 가능`
        : "지금은 잠겨 있어요";
  const videosState = !videoAccess
    ? "지금은 잠겨 있어요 (무료체험 중에도 유료영상은 결제 후 이용)"
    : videoAccess.expires_at === null
      ? "이용 가능 (기간 제한 없음)"
      : new Date(videoAccess.expires_at).getTime() > nowMs
        ? `${fmtDate(videoAccess.expires_at)}까지 이용 가능`
        : "지금은 잠겨 있어요";
  const msg = msgKey ? (MESSAGES[msgKey] ?? { ok: false, text: "요청을 처리하지 못했습니다." }) : null;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">구독 설정</h1>
        <p className="mt-1.5 text-[15px] text-muted">매니온 이용 요금제, 결제수단, 구독 연장·해지를 관리합니다.</p>
      </div>

      {msg && (
        <p className={`rounded-xl px-4 py-3 text-sm ${msg.ok ? "bg-status-mint-bg text-status-mint-text" : "bg-red-50 text-red-600"}`} data-billing-message={msgKey}>
          {msg.text}
        </p>
      )}
      {showRecheck && (
        <form action={recheckPendingPayment}>
          <button type="submit" className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium hover:bg-background" data-recheck>
            결제 결과 다시 확인
          </button>
        </form>
      )}

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="text-base font-bold text-foreground">현재 이용 상태</h2>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="text-muted">상태</dt>
          <dd className="font-semibold text-foreground" data-billing-status>
            {labelOf(row?.status ?? "expired", row?.expired_reason ?? null, subscription.awaitingPayment, prepaid)}
          </dd>
          <dt className="text-muted">요금제</dt>
          <dd className="text-foreground">
            {`월 이용료 · ${planName} · ${formatWon(price.amount)} (VAT 포함)`}
          </dd>
          {row?.status === "trial" && (
            <>
              <dt className="text-muted">무료체험 종료</dt>
              <dd className="text-foreground">{fmt(row.trial_ends_at)}</dd>
            </>
          )}
          {row?.current_period_start && (
            <>
              <dt className="text-muted">이용기간</dt>
              <dd className="text-foreground" data-billing-period>
                {fmt(row.current_period_start)} ~ {fmt(row.current_period_end)}
              </dd>
            </>
          )}
          <dt className="text-muted">다음 결제 예정</dt>
          <dd className="text-foreground" data-next-charge>
            {nextCharge ? `${fmtDate(nextCharge)} · ${formatWon(price.amount)}` : row?.status === "canceled" ? "없음 (자동결제 해지됨)" : "-"}
          </dd>
          <dt className="text-muted">결제수단</dt>
          <dd className="text-foreground" data-payment-method>{cardLabel ?? "등록된 결제수단 없음"}</dd>
          {row?.auto_renew_consented_at && (
            <>
              <dt className="text-muted">자동결제 동의</dt>
              <dd className="text-foreground" data-consent>
                {fmt(row.auto_renew_consented_at)} <span className="text-xs text-muted">(안내 문구 {row.auto_renew_consent_version})</span>
              </dd>
            </>
          )}
        </dl>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-6" data-addons>
        <div>
          <h2 className="text-base font-bold text-foreground">요금 옵션</h2>
          <p className="mt-1 text-sm text-muted">
            기본 {formatWon(9900)}에 필요한 옵션만 더해 매월 결제합니다 (VAT 포함). 옵션을 바꾸면 <b className="text-foreground">다음 결제부터</b> 바뀐 금액으로
            결제되고, 결제한 이용기간 동안 옵션 기능이 열립니다.
          </p>
        </div>
        <AddonsForm initial={addons} />
        <ul className="space-y-1 text-xs text-muted">
          <li>
            · {ADDONS.stats.label}:{" "}
            {statsState}
          </li>
          <li>
            · {ADDONS.videos.label}: {videosState}
          </li>
        </ul>
      </section>

      {canceledActive && (
        <section className="space-y-1 rounded-2xl border border-border bg-card p-5 text-sm sm:p-6" data-canceled-notice>
          <h2 className="text-base font-bold text-foreground">자동결제가 해지되었습니다.</h2>
          <p className="text-foreground">현재 이용기간: {fmt(row?.current_period_end)}까지</p>
          <p className="text-foreground">다음 자동결제 없음</p>
          <p className="pt-1 text-muted">이용기간이 끝나면 등록·수정·삭제가 제한됩니다. 기존 데이터는 그대로 유지되며, 이후 결제하기로 다시 이용할 수 있습니다.</p>
          {cardLabel && (
            <div className="mt-3 border-t border-border pt-4">
              <h3 className="mb-1 text-sm font-bold text-foreground">구독 연장</h3>
              <p className="mb-3 text-muted">
                자동결제를 다시 켜면 지금 결제되지 않고, {fmtDate(row?.current_period_end)}에 {cardLabel}로{" "}
                {formatWon(price.amount)}이 자동결제되어 이어서 이용할 수 있습니다.
              </p>
              <ResumeAutoRenewalForm cycle={cycle} />
            </div>
          )}
          <div className="mt-3 border-t border-border pt-4">
            <h3 className="mb-1 text-sm font-bold text-foreground">직접 결제로 연장</h3>
            {widgetTooEarly ? (
              <p className="text-muted">남은 이용기간이 31일 이내가 되면 간편결제 등으로 다음 기간을 미리 결제할 수 있습니다.</p>
            ) : (
              <WidgetPayForm defaultCycle={cycle} amount={price.amount} planName={planName} note={widgetNote} />
            )}
          </div>
        </section>
      )}

      {cancellable && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-5 sm:p-6" data-auto-renewal>
          <h2 className="text-base font-bold text-foreground">구독 연장·해지</h2>
          <p className="text-sm text-muted">
            지금은 <b className="text-foreground">자동 연장</b> 상태입니다. 결제일마다 등록된 결제수단으로 자동결제되어 구독이 연장됩니다.
            더 이용하지 않으려면 아래에서 해지할 수 있습니다. 간편결제(카카오페이 등)로 직접 결제하려면 먼저 자동결제를 해지해주세요.
          </p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
            <dt className="text-muted">현재 요금제</dt>
            <dd className="text-foreground">월 이용료 · {planName} · {formatWon(price.amount)} (VAT 포함)</dd>
            <dt className="text-muted">{row?.status === "trial" ? "무료체험 종료" : "이용기간 종료"}</dt>
            <dd className="text-foreground">{fmt(usableUntil)}</dd>
            <dt className="text-muted">다음 자동결제 예정</dt>
            <dd className="text-foreground">{nextCharge ? `${fmtDate(nextCharge)} · ${formatWon(price.amount)}` : "-"}</dd>
          </dl>
          <CancelAutoRenewalButton periodEndLabel={fmt(usableUntil)} />
        </section>
      )}

      {blocked ? (
        <section className="space-y-4 rounded-2xl border border-red-200 bg-card p-5 sm:p-6" data-pay-section>
          <div>
            <h2 className="text-base font-bold text-foreground">결제하기</h2>
            <p className="mt-1 text-sm text-muted">
              결제가 완료되면 바로 CRM 을 다시 이용할 수 있습니다. 새 이용기간은 결제가 완료된 시각부터 시작됩니다. 기존 데이터는 그대로 유지됩니다.
              결제 방법은 두 가지 중 편한 쪽을 고르세요.
            </p>
          </div>
          <div className="rounded-xl border border-border p-4" data-pay-auto>
            <p className="text-sm font-bold text-foreground">① 자동결제 (카드·계좌)</p>
            <p className="mb-3 text-xs text-muted">지금 결제하고, 이후 결제일마다 자동으로 결제·연장됩니다.</p>
            {cardLabel && <PayNowForm amount={price.amount} planName={planName} cardLabel={cardLabel} />}
            <div className={cardLabel ? "mt-4 border-t border-border pt-4" : ""}>
              {cardLabel && <p className="mb-3 text-sm font-semibold text-foreground">다른 결제수단으로 결제</p>}
              <CardRegisterForm
                intent="pay"
                defaultCycle={cycle}
                amount={price.amount}
                planName={planName}
                submitLabel={cardLabel ? "새 결제수단 등록 후 결제하기" : "결제수단 등록 후 결제하기"}
                autoPayNotice="등록한 결제수단으로 지금 {amount}이 결제되며,"
              />
            </div>
          </div>
          <div className="rounded-xl border border-border p-4" data-pay-widget>
            <p className="text-sm font-bold text-foreground">② 직접 결제 (간편결제 포함)</p>
            <p className="mb-3 text-xs text-muted">{widgetNote}</p>
            <WidgetPayForm defaultCycle={cycle} amount={price.amount} planName={planName} />
          </div>
        </section>
      ) : canceledActive ? null : prepaid ? (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6" data-prepaid>
          <div>
            <h2 className="text-base font-bold text-foreground">직접 결제로 이용 중</h2>
            <p className="mt-1 text-sm text-muted">
              {fmt(row?.current_period_end)}까지 이용할 수 있으며 자동결제되지 않습니다. 계속 이용하려면 기간이 끝나기 전에 다시 결제하거나,
              자동결제로 바꿔주세요.
            </p>
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="mb-3 text-sm font-bold text-foreground">다음 기간 미리 결제 (간편결제 포함)</p>
            {widgetTooEarly ? (
              <p className="text-sm text-muted">남은 이용기간이 31일 이내가 되면 미리 결제할 수 있습니다.</p>
            ) : (
              <WidgetPayForm defaultCycle={cycle} amount={price.amount} planName={planName} note={widgetNote} />
            )}
          </div>
          <div className="rounded-xl border border-border p-4">
            <p className="mb-1 text-sm font-bold text-foreground">자동결제로 바꾸기 (카드·계좌)</p>
            <p className="mb-3 text-xs text-muted">지금 결제되지 않고, 이용기간이 끝나는 {fmtDate(row?.current_period_end)}부터 자동결제됩니다.</p>
            {cardLabel ? (
              <ResumeAutoRenewalForm cycle={cycle} />
            ) : (
              <CardRegisterForm
                intent="register"
                defaultCycle={cycle}
                amount={price.amount}
                planName={planName}
                submitLabel="결제수단 등록하고 자동결제 켜기"
                autoPayNotice="이용기간이 끝나는 날부터 {amount}이 결제되며,"
              />
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-foreground">{cardLabel ? "결제수단 변경" : "① 자동결제 — 결제수단 등록 (카드·계좌)"}</h2>
            <p className="mt-1 text-sm text-muted">
              {row?.status === "trial"
                ? `무료체험 기간에는 결제되지 않습니다. 체험 종료일(${fmtDate(row.trial_ends_at)})에 선택한 옵션 금액으로 자동결제되며, 결제에 실패하면 결제일부터 이용이 제한됩니다.`
                : "다음 결제일에 선택한 옵션 금액으로 자동결제됩니다. 결제에 실패하면 결제일부터 이용이 제한됩니다."}
            </p>
          </div>
          <CardRegisterForm
            intent="register"
            defaultCycle={cycle}
            amount={price.amount}
            planName={planName}
            submitLabel={cardLabel ? "결제수단 변경하기" : "결제수단 등록하기"}
            autoPayNotice={row?.status === "trial" ? "무료체험 종료 후 {amount}이 결제되며," : "다음 결제일부터 {amount}이 결제되며,"}
          />
          {!autoRenew && (
            <div className="border-t border-border pt-4" data-pay-widget>
              <p className="text-sm font-bold text-foreground">② 직접 결제 (간편결제 포함)</p>
              <p className="mb-3 text-xs text-muted">{widgetNote}</p>
              {widgetTooEarly ? (
                <p className="text-sm text-muted">무료체험 종료 31일 전부터 미리 결제할 수 있습니다.</p>
              ) : (
                <WidgetPayForm defaultCycle={cycle} amount={price.amount} planName={planName} />
              )}
            </div>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 className="mb-3 text-base font-bold text-foreground">결제 내역</h2>
        {!history?.length ? (
          <p className="text-sm text-muted">결제 내역이 없습니다.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 font-medium">요청일</th>
                  <th className="py-2 font-medium">구분</th>
                  <th className="py-2 font-medium">금액 (공급가액 + 부가세)</th>
                  <th className="py-2 font-medium">상태</th>
                  <th className="py-2 font-medium">이용기간</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-t border-border" data-payment-status={h.status}>
                    <td className="py-2">{fmt(h.requested_at)}</td>
                    <td className="py-2">
                      {h.kind === "auto" ? "자동결제" : h.kind === "widget" ? "직접 결제(간편결제)" : "직접 결제"} · {planLabel({ stats: !!h.addon_stats, videos: !!h.addon_videos })}
                    </td>
                    <td className="py-2">
                      {formatWon(h.amount)} <span className="text-xs text-muted">({formatWon(h.supply_amount)} + {formatWon(h.vat_amount)})</span>
                    </td>
                    <td className="py-2">{h.status === "paid" ? "결제 완료" : h.status === "failed" ? "결제 실패" : "처리 중"}</td>
                    <td className="py-2">{h.period_start ? `${fmtDate(h.period_start)} ~ ${fmtDate(h.period_end)}` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
