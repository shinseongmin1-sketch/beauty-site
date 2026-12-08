import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformAdmin, formatDate, formatDateTime, SUBSCRIPTION_STATUS_LABEL, UUID_RE } from "@/lib/platform-admin";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { grantVideoAccess, revokeVideoAccess, setStatsOption } from "../../videos/actions";

interface Detail {
  id: string;
  name: string;
  representative_name: string | null;
  business_number_masked: string | null;
  created_at: string;
  status: string;
  trial_started_at: string | null;
  trial_ends_at: string | null;
  trial_denied_reason: string | null;
  staff_count: number;
  customer_count: number;
  reservation_count: number;
  payment_count: number;
  last_activity_at: string | null;
}

const DENIED: Record<string, string> = {
  business_number_used: "이미 무료체험을 이용한 사업자번호",
  phone_limit: "같은 전화번호의 무료체험 한도 초과",
};

export default async function AdminBusinessDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID_RE.test(id)) notFound();
  const { supabase } = await requirePlatformAdmin();

  // 상세 열람은 DB 함수가 감사 로그(platform.business_view)로 기록한다.
  const { data, error } = await supabase.rpc("admin_business_detail", { p_business: id });
  if (error?.code === "P0002") notFound();
  if (error || !data) {
    console.error("[admin] detail failed", error?.code);
    return <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">사업장 정보를 불러오지 못했습니다.</p>;
  }
  const b = data as Detail;
  const { data: access } = await supabase
    .from("business_video_access")
    .select("expires_at, note, granted_at")
    .eq("business_id", id)
    .maybeSingle<{ expires_at: string | null; note: string | null; granted_at: string }>();
  const { data: statsUntil } = await supabase.rpc("admin_get_stats_until", { p_business: id });
  const statsUntilIso = typeof statsUntil === "string" ? statsUntil : null;
  const accessActive = access && (access.expires_at === null || new Date(access.expires_at) > new Date());

  const info: [string, string][] = [
    ["대표자명", b.representative_name ?? "-"],
    ["사업자등록번호", b.business_number_masked ?? "미등록"],
    ["가입일", formatDateTime(b.created_at)],
    ["현재 상태", SUBSCRIPTION_STATUS_LABEL[b.status] ?? b.status],
    ["무료체험 시작", formatDateTime(b.trial_started_at)],
    ["무료체험 종료", formatDateTime(b.trial_ends_at)],
    ["마지막 활동", formatDateTime(b.last_activity_at)],
  ];
  if (b.trial_denied_reason) info.splice(4, 0, ["무료체험 거부 사유", DENIED[b.trial_denied_reason] ?? b.trial_denied_reason]);

  const counts: [string, number][] = [
    ["등록된 직원(담당자)", b.staff_count],
    ["고객 수", b.customer_count],
    ["예약 수", b.reservation_count],
    ["매출 건수", b.payment_count],
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/businesses" className="text-sm text-accent hover:underline">← 사업장 목록</Link>
        <h1 className="mt-2 text-[26px] font-bold text-foreground">{b.name}</h1>
        <p className="mt-1 text-xs text-muted">
          건수만 표시됩니다. 고객·직원의 이름/연락처 등 개인정보는 운영자 화면에 표시되지 않으며, 이 화면을 연 기록은 감사 로그에 남습니다.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {counts.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-[26px] font-bold text-foreground" data-count={label}>{value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-4 text-[15px] font-bold text-foreground">기본 정보</h2>
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {info.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-border pb-2">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-1 text-[15px] font-bold text-foreground">유료 영상 이용권</h2>
        <p className="mb-4 text-sm text-muted">
          현재:{" "}
          {access ? (
            <b className={accessActive ? "text-emerald-700" : "text-red-600"}>
              {access.expires_at ? `${formatDate(access.expires_at)}까지` : "무기한"} {accessActive ? "(이용 중)" : "(만료)"}
            </b>
          ) : (
            <b>없음</b>
          )}
          {access?.note ? ` · ${access.note}` : ""}
        </p>
        {sp.error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{sp.error}</p>}
        {sp.saved && !sp.error && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">저장했습니다.</p>}
        <div className="flex flex-wrap items-end gap-3">
          <form action={grantVideoAccess.bind(null, b.id)} className="flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium">만료일 (비우면 무기한)</span>
              <input type="date" name="expires_on" className="rounded-lg border border-border px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">메모</span>
              <input name="note" maxLength={200} placeholder="예: 12월 입금 확인" className="rounded-lg border border-border px-3 py-2" />
            </label>
            <SubmitButton pendingText="저장 중…" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
              {access ? "이용권 변경" : "이용권 부여"}
            </SubmitButton>
          </form>
          {access && (
            <form action={revokeVideoAccess.bind(null, b.id)}>
              <ConfirmSubmitButton message="이 매장의 영상 이용권을 회수할까요?" className="rounded-lg border border-border px-4 py-2 text-sm text-red-600">
                이용권 회수
              </ConfirmSubmitButton>
            </form>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="mb-1 text-[15px] font-bold text-foreground">통계 옵션 (월 4,000원)</h2>
        <p className="mb-4 text-sm text-muted">
          현재: <b>{statsUntilIso ? `${formatDate(statsUntilIso)}까지` : "없음"}</b> · 무료체험 중에는 따로 주지 않아도 열려 있습니다. 결제하면 자동으로 늘어납니다.
        </p>
        <form action={setStatsOption.bind(null, b.id)} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">이용 마감일 (비우고 저장하면 회수)</span>
            <input type="date" name="stats_until" className="rounded-lg border border-border px-3 py-2" />
          </label>
          <SubmitButton pendingText="저장 중…" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
            저장
          </SubmitButton>
        </form>
      </section>

      <Link href={`/admin/audit?business=${b.id}`} className="inline-block rounded-lg border border-border px-4 py-2 text-sm hover:bg-background">
        이 사업장의 감사 로그 보기
      </Link>
    </div>
  );
}
