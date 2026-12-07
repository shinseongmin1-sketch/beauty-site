import Link from "next/link";
import { requireBusinessContext } from "@/lib/business";
import { VIDEO_KINDS, videoAccessState, videoKindLabel, businessIndustryLabel } from "@/lib/content";
import { formatDate } from "@/lib/platform-admin";
import { VIDEO_COLUMNS, loadAccessContext, type VideoRow } from "./data";

const BADGE: Record<string, string> = {
  open: "bg-emerald-100 text-emerald-700",
  paid_locked: "bg-amber-100 text-amber-800",
  verify_needed: "bg-violet-100 text-violet-700",
  verify_pending: "bg-blue-100 text-blue-700",
};

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const sp = await searchParams;
  const { supabase, business, profile } = await requireBusinessContext();
  const kind = VIDEO_KINDS.some((k) => k.key === sp.kind) ? sp.kind! : null;

  let q = supabase.from("videos").select(VIDEO_COLUMNS).order("created_at", { ascending: false }).limit(200);
  if (kind) q = q.eq("kind", kind);
  const [{ data: videos }, ctx] = await Promise.all([q.returns<VideoRow[]>(), loadAccessContext(supabase, business.id)]);
  const accessActive = ctx.access && (ctx.access.expires_at === null || new Date(ctx.access.expires_at) > new Date());
  const chip = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-sm font-medium ${active ? "border-accent bg-accent text-white" : "border-border bg-card hover:bg-background"}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">영상 자료실</h1>
        <p className="mt-1.5 text-[15px] text-muted">
          현장 원장님들의 관리 노하우, 매장 마케팅, 기기·제품 활용 영상을 업종에 맞춰 보여드려요.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 text-sm">
        <span>
          우리 매장 업종: <b>{businessIndustryLabel(business)}</b>
        </span>
        <span className="text-muted">·</span>
        <span>
          유료 영상 이용권:{" "}
          {accessActive ? (
            <b className="text-emerald-700">
              이용 중{ctx.access?.expires_at ? ` (${formatDate(ctx.access.expires_at)}까지)` : ""}
            </b>
          ) : (
            <b className="text-amber-700">없음</b>
          )}
        </span>
        {!business.industry && profile.role === "owner" && (
          <Link href="/dashboard/settings" className="text-accent underline">업종 설정하기</Link>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/videos" className={chip(!kind)}>전체</Link>
        {VIDEO_KINDS.map((k) => (
          <Link key={k.key} href={`/dashboard/videos?kind=${k.key}`} className={chip(kind === k.key)}>{k.label}</Link>
        ))}
      </div>

      {(videos ?? []).length === 0 ? (
        <p className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted">
          아직 준비된 영상이 없어요. 곧 업종별 영상을 올려드릴게요.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(videos ?? []).map((v) => {
            const s = videoAccessState(v, ctx.access, ctx.verifications);
            return (
              <li key={v.id}>
                <Link href={`/dashboard/videos/${v.id}`} className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 hover:border-accent">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-muted">{videoKindLabel(v.kind)}</span>
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${BADGE[s.kind]}`}>{s.kind === "open" ? "▶ " : "🔒 "}{s.label}</span>
                  </div>
                  <p className="mt-2 font-semibold text-foreground">{v.title}</p>
                  {v.instructor && <p className="mt-0.5 text-sm text-muted">{v.instructor}</p>}
                  {v.product_id && <p className="mt-0.5 text-xs text-muted">제품: {ctx.productName.get(v.product_id) ?? "-"}</p>}
                  {v.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{v.description}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
