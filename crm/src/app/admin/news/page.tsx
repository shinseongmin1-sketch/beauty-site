import { requirePlatformAdmin, formatDateTime } from "@/lib/platform-admin";
import { INDUSTRIES, NEWS_CATEGORIES, industriesText, newsCategory } from "@/lib/content";
import { SubmitButton } from "@/components/submit-button";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { createNews, deleteNews } from "./actions";

type Post = {
  id: string;
  category: string;
  title: string;
  target_industries: string[];
  target_region: string | null;
  published_at: string;
};

export default async function AdminNewsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requirePlatformAdmin();
  const { data: posts } = await supabase
    .from("news_posts")
    .select("id, category, title, target_industries, target_region, published_at")
    .order("published_at", { ascending: false })
    .limit(200)
    .returns<Post[]>();
  const now = new Date().getTime();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">소식지 보내기</h1>
        <p className="mt-1 text-sm text-muted">매장 CRM의 &quot;매니온 소식&quot; 메뉴에 표시됩니다. 대상 업종·지역을 비우면 모든 매장이 받습니다.</p>
      </div>

      <form action={createNews} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        {sp.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{sp.error}</p>}
        {sp.saved && !sp.error && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">등록했습니다.</p>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
          <label className="text-sm">
            <span className="mb-1 block font-medium">분류</span>
            <select name="category" required className="w-full rounded-lg border border-border px-3 py-2">
              {NEWS_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">제목</span>
            <input name="title" required maxLength={100} placeholder="예: 12월 연말 프로모션 안내" className="w-full rounded-lg border border-border px-3 py-2" />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">내용</span>
          <textarea name="body" required maxLength={5000} rows={8} className="w-full rounded-lg border border-border px-3 py-2" />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">링크 (선택)</span>
          <input name="link_url" maxLength={500} placeholder="https://… (신청서, 상세 안내 등)" className="w-full rounded-lg border border-border px-3 py-2" />
        </label>
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">대상 업종 (선택 안 하면 전체)</legend>
          <div className="flex flex-wrap gap-3">
            {INDUSTRIES.map((i) => (
              <label key={i.key} className="flex items-center gap-1.5">
                <input type="checkbox" name="industries" value={i.key} className="rounded border-border" />
                {i.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="text-sm">
            <span className="mb-1 block font-medium">대상 지역 (선택)</span>
            <input name="target_region" maxLength={30} placeholder="예: 강남구, 부산" className="w-full rounded-lg border border-border px-3 py-2" />
            <span className="mt-1 block text-xs text-muted">매장 주소에 이 글자가 들어간 매장만 받습니다.</span>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">게시 날짜 (선택)</span>
            <input type="date" name="publish_date" className="w-full rounded-lg border border-border px-3 py-2" />
            <span className="mt-1 block text-xs text-muted">비우면 바로 게시. 미래 날짜는 그때 보입니다.</span>
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">게시 시각</span>
            <input type="time" name="publish_time" defaultValue="09:00" className="w-full rounded-lg border border-border px-3 py-2" />
          </label>
        </div>
        <SubmitButton pendingText="등록 중…" className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">
          소식 등록
        </SubmitButton>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-muted">
            <tr className="border-b border-border">
              <th className="p-3 font-medium">분류</th>
              <th className="p-3 font-medium">제목</th>
              <th className="p-3 font-medium">대상</th>
              <th className="p-3 font-medium">게시</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(posts ?? []).length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted">등록한 소식이 없습니다.</td></tr>
            )}
            {(posts ?? []).map((p) => (
              <tr key={p.id}>
                <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${newsCategory(p.category).color}`}>{newsCategory(p.category).label}</span></td>
                <td className="p-3 font-medium">{p.title}</td>
                <td className="p-3 text-muted">{industriesText(p.target_industries)}{p.target_region ? ` · ${p.target_region}` : ""}</td>
                <td className="p-3 text-muted">
                  {formatDateTime(p.published_at)}
                  {new Date(p.published_at).getTime() > now && <span className="ml-1 text-amber-600">(예약)</span>}
                </td>
                <td className="p-3 text-right">
                  <form action={deleteNews.bind(null, p.id)}>
                    <ConfirmSubmitButton message="이 소식을 삭제할까요? 매장 화면에서도 사라집니다.">삭제</ConfirmSubmitButton>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
