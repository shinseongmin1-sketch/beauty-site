import Link from "next/link";
import { notFound } from "next/navigation";
import { requireBusinessContext } from "@/lib/business";
import { UUID_RE } from "@/lib/platform-admin";
import { videoAccessState, videoKindLabel } from "@/lib/content";
import { SubmitButton } from "@/components/submit-button";
import { VideoPlayer } from "@/components/video-player";
import { VIDEO_COLUMNS, loadAccessContext, type VideoRow } from "../data";
import { requestVerification } from "../actions";

const SUPPORT_PHONE = "010-9054-1909";

export default async function VideoDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; requested?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID_RE.test(id)) notFound();
  const { supabase, business, profile } = await requireBusinessContext();

  const { data: video } = await supabase.from("videos").select(VIDEO_COLUMNS).eq("id", id).maybeSingle<VideoRow>();
  if (!video) notFound();
  const [ctx, { data: url }] = await Promise.all([
    loadAccessContext(supabase, business.id),
    supabase.rpc("video_play_url", { p_video: id }),
  ]);
  const state = videoAccessState(video, ctx.access, ctx.verifications);
  const productName = video.product_id ? ctx.productName.get(video.product_id) : null;
  const canRequest = profile.role === "owner" || profile.role === "manager";

  return (
    <div className="max-w-4xl space-y-5">
      <Link href="/dashboard/videos" className="text-sm text-accent hover:underline">← 영상 자료실</Link>
      <div>
        <p className="text-sm text-muted">{videoKindLabel(video.kind)}{productName ? ` · ${productName}` : ""}</p>
        <h1 className="mt-1 text-[24px] font-bold text-foreground">{video.title}</h1>
        {video.instructor && <p className="mt-1 text-sm text-muted">{video.instructor}</p>}
      </div>

      {typeof url === "string" && url ? (
        <VideoPlayer url={url} title={video.title} />
      ) : (
        <div className="rounded-2xl border border-border bg-card p-6">
          <p className="text-lg font-semibold">🔒 {state.kind === "open" ? "지금은 재생할 수 없어요" : state.label}</p>
          {state.kind === "paid_locked" && (
            <p className="mt-2 text-sm text-muted">
              유료 영상은 영상 이용권이 있는 매장에서 볼 수 있어요. 이용권 문의: 고객센터 <a href={`tel:${SUPPORT_PHONE.replace(/-/g, "")}`} className="text-accent underline">{SUPPORT_PHONE}</a>
            </p>
          )}
          {state.kind === "verify_pending" && (
            <p className="mt-2 text-sm text-muted">구매 인증을 확인하고 있어요. 승인되면 바로 볼 수 있습니다. (보통 1~2 영업일)</p>
          )}
          {state.kind === "verify_needed" && (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-muted">
                이 영상은 <b>{productName ?? "해당 제품"}</b>을(를) 구매한 매장에 열려요. 구매 정보를 보내주시면 본사에서 확인 후 열어드립니다.
              </p>
              {state.rejectedNote !== null && state.rejectedNote !== undefined && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
                  이전 신청이 반려되었어요{state.rejectedNote ? `: ${state.rejectedNote}` : "."} 다시 신청할 수 있습니다.
                </p>
              )}
              {canRequest ? (
                <form action={requestVerification.bind(null, video.product_id!, video.id)} className="space-y-2">
                  <textarea
                    name="proof"
                    required
                    minLength={2}
                    maxLength={500}
                    rows={3}
                    placeholder="구매처, 구매일, 주문번호 또는 기기 시리얼 번호를 적어주세요."
                    className="w-full rounded-lg border border-border px-3 py-2 text-sm"
                  />
                  <SubmitButton pendingText="신청 중…" className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-hover">
                    구매 인증 신청
                  </SubmitButton>
                </form>
              ) : (
                <p className="text-sm text-muted">구매 인증은 대표·관리자 계정에서 신청할 수 있어요.</p>
              )}
            </div>
          )}
          {state.kind === "open" && <p className="mt-2 text-sm text-muted">영상이 비공개로 바뀌었거나 업종 설정이 달라졌을 수 있어요.</p>}
        </div>
      )}

      {sp.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{sp.error}</p>}
      {sp.requested && !sp.error && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">구매 인증을 신청했어요. 확인 후 알려드릴게요.</p>}

      {video.description && <p className="whitespace-pre-wrap rounded-2xl border border-border bg-card p-5 text-[15px] leading-relaxed">{video.description}</p>}
      <p className="text-xs text-muted">영상의 저작권은 제작한 원장님과 매니온에 있으며, 외부 공유·녹화·재배포는 금지됩니다.</p>
    </div>
  );
}
