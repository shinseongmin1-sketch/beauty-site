import Link from "next/link";
import { requirePlatformAdmin, formatDateTime } from "@/lib/platform-admin";
import { INDUSTRIES, VIDEO_KINDS, industriesText, videoKindLabel } from "@/lib/content";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import {
  createProduct,
  createVideo,
  deleteVideo,
  reviewVerification,
  setVideoPublished,
  toggleProduct,
} from "./actions";

type Product = { id: string; name: string; description: string | null; industries: string[]; active: boolean };
type Video = { id: string; title: string; kind: string; is_paid: boolean; product_id: string | null; industries: string[]; instructor: string | null; published: boolean; created_at: string };
type Verification = {
  id: string; business_id: string; business_name: string; product_name: string; proof: string;
  status: string; admin_note: string | null; created_at: string; reviewed_at: string | null;
};

const STATUS: Record<string, string> = { pending: "대기", approved: "승인", rejected: "반려" };
const input = "w-full rounded-lg border border-border px-3 py-2 text-sm";

function IndustryChecks() {
  return (
    <div className="flex flex-wrap gap-3 text-sm">
      {INDUSTRIES.map((i) => (
        <label key={i.key} className="flex items-center gap-1.5">
          <input type="checkbox" name="industries" value={i.key} className="rounded border-border" />
          {i.label}
        </label>
      ))}
    </div>
  );
}

export default async function AdminVideosPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requirePlatformAdmin();
  const [{ data: products }, { data: videos }, { data: vData }] = await Promise.all([
    supabase.from("products").select("id, name, description, industries, active").order("created_at", { ascending: false }).returns<Product[]>(),
    supabase
      .from("videos")
      .select("id, title, kind, is_paid, product_id, industries, instructor, published, created_at")
      .order("created_at", { ascending: false })
      .returns<Video[]>(),
    supabase.rpc("admin_product_verifications"),
  ]);
  const verifications = (vData ?? []) as Verification[];
  const productName = new Map((products ?? []).map((p) => [p.id, p.name]));
  const pending = (verifications ?? []).filter((v) => v.status === "pending").length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">영상 자료실 관리</h1>
        <p className="mt-1 text-sm text-muted">
          유료 영상 = 영상 이용권이 있는 매장만(이용권은 사업장 상세에서 부여) · 기기·제품 활용 영상 = 구매 인증 승인 매장만 · 무료 영상 = 모든 매장.
          대상 업종을 비우면 모든 업종에 보입니다.
        </p>
        {sp.error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{sp.error}</p>}
        {sp.saved && !sp.error && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">저장했습니다.</p>}
      </div>

      <section id="verifications" className="space-y-3">
        <h2 className="text-lg font-bold">구매 인증 신청 {pending > 0 && <span className="ml-1 rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">대기 {pending}</span>}</h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th className="p-3 font-medium">매장</th>
                <th className="p-3 font-medium">제품</th>
                <th className="p-3 font-medium">구매 정보</th>
                <th className="p-3 font-medium">신청일</th>
                <th className="p-3 font-medium">상태 / 처리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(verifications ?? []).length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">신청이 없습니다.</td></tr>}
              {(verifications ?? []).map((v) => (
                <tr key={v.id} className="align-top">
                  <td className="p-3"><Link href={`/admin/businesses/${v.business_id}`} className="text-accent hover:underline">{v.business_name}</Link></td>
                  <td className="p-3">{v.product_name}</td>
                  <td className="max-w-xs whitespace-pre-wrap break-words p-3">{v.proof}</td>
                  <td className="p-3 text-muted">{formatDateTime(v.created_at)}</td>
                  <td className="p-3">
                    {v.status === "pending" ? (
                      <form className="space-y-2">
                        <input name="admin_note" maxLength={200} placeholder="메모 (반려 사유 등, 매장에 보임)" className={input} />
                        <div className="flex gap-2">
                          <button formAction={reviewVerification.bind(null, v.id, true)} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white">승인</button>
                          <button formAction={reviewVerification.bind(null, v.id, false)} className="rounded-lg border border-border px-3 py-1.5 text-xs">반려</button>
                        </div>
                      </form>
                    ) : (
                      <span>{STATUS[v.status] ?? v.status}{v.admin_note ? ` · ${v.admin_note}` : ""}<br /><span className="text-xs text-muted">{formatDateTime(v.reviewed_at)}</span></span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">영상 등록</h2>
        <form action={createVideo} className="space-y-4 rounded-2xl border border-border bg-card p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-sm"><span className="mb-1 block font-medium">제목</span><input name="title" required maxLength={100} className={input} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">강사 / 원장님 (선택)</span><input name="instructor" maxLength={50} placeholder="예: OO헤어 김OO 원장" className={input} /></label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">종류</span>
              <select name="kind" required className={input}>
                {VIDEO_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">제품 (기기·제품 활용 영상만)</span>
              <select name="product_id" className={input}>
                <option value="">선택 안 함</option>
                {(products ?? []).filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">영상 주소</span>
            <input name="video_url" required maxLength={500} placeholder="https://vimeo.com/… 또는 https://youtu.be/…" className={input} />
            <span className="mt-1 block text-xs text-muted">
              유료 영상은 비메오(Vimeo) 비공개 + &quot;app.manion.kr 에서만 재생&quot;(도메인 제한) 설정을 권장합니다. 유튜브 일부공개 주소는 다른 사람에게 공유될 수 있어요.
            </span>
          </label>
          <label className="block text-sm"><span className="mb-1 block font-medium">설명 (선택)</span><textarea name="description" maxLength={2000} rows={3} className={input} /></label>
          <div><p className="mb-1 text-sm font-medium">대상 업종 (선택 안 하면 전체)</p><IndustryChecks /></div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-1.5"><input type="checkbox" name="is_paid" defaultChecked className="rounded border-border" /> 유료 영상 (이용권 필요)</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" name="published" className="rounded border-border" /> 바로 공개</label>
          </div>
          <SubmitButton pendingText="저장 중…" className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">영상 등록</SubmitButton>
        </form>

        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-muted">
              <tr className="border-b border-border">
                <th className="p-3 font-medium">제목</th>
                <th className="p-3 font-medium">종류</th>
                <th className="p-3 font-medium">이용 조건</th>
                <th className="p-3 font-medium">대상</th>
                <th className="p-3 font-medium">공개</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(videos ?? []).length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">등록한 영상이 없습니다.</td></tr>}
              {(videos ?? []).map((v) => (
                <tr key={v.id}>
                  <td className="p-3">
                    <Link href={`/admin/videos/${v.id}`} className="font-medium text-accent hover:underline">{v.title}</Link>
                    {v.instructor && <span className="block text-xs text-muted">{v.instructor}</span>}
                  </td>
                  <td className="p-3">{videoKindLabel(v.kind)}</td>
                  <td className="p-3">{v.kind === "product" ? `구매 인증 (${productName.get(v.product_id ?? "") ?? "-"})` : v.is_paid ? "유료 (이용권)" : "무료"}</td>
                  <td className="p-3 text-muted">{industriesText(v.industries)}</td>
                  <td className="p-3">
                    <form action={setVideoPublished.bind(null, v.id, !v.published)}>
                      <button className={`rounded-full px-2.5 py-1 text-xs font-semibold ${v.published ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                        {v.published ? "공개 중 (숨기기)" : "비공개 (공개하기)"}
                      </button>
                    </form>
                  </td>
                  <td className="p-3 text-right">
                    <form action={deleteVideo.bind(null, v.id)}>
                      <ConfirmSubmitButton message="이 영상을 삭제할까요?">삭제</ConfirmSubmitButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">기기·제품</h2>
        <form action={createProduct} className="space-y-3 rounded-2xl border border-border bg-card p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-sm"><span className="mb-1 block font-medium">제품 이름</span><input name="name" required maxLength={100} className={input} /></label>
            <label className="text-sm"><span className="mb-1 block font-medium">설명 (선택)</span><input name="description" maxLength={1000} className={input} /></label>
          </div>
          <div><p className="mb-1 text-sm font-medium">주 사용 업종 (참고용)</p><IndustryChecks /></div>
          <SubmitButton pendingText="저장 중…" className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-background">제품 추가</SubmitButton>
        </form>
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {(products ?? []).length === 0 && <li className="p-6 text-center text-sm text-muted">등록한 제품이 없습니다.</li>}
          {(products ?? []).map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span>
                <b>{p.name}</b> <span className="text-muted">· {industriesText(p.industries)}</span>
                {p.description && <span className="block text-xs text-muted">{p.description}</span>}
              </span>
              <form action={toggleProduct.bind(null, p.id, !p.active)}>
                <button className="text-xs text-accent hover:underline">{p.active ? "사용 중 (끄기)" : "꺼짐 (켜기)"}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
