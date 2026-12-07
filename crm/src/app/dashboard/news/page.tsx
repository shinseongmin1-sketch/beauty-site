import Link from "next/link";
import { format } from "date-fns";
import { requireBusinessContext } from "@/lib/business";
import { businessIndustryLabel, newsCategory, NEWS_CATEGORIES } from "@/lib/content";

type Post = { id: string; category: string; title: string; body: string; published_at: string };

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, business, profile } = await requireBusinessContext();
  const category = NEWS_CATEGORIES.some((c) => c.key === sp.category) ? sp.category! : null;

  let q = supabase.from("news_posts").select("id, category, title, body, published_at").order("published_at", { ascending: false }).limit(100);
  if (category) q = q.eq("category", category);
  const [{ data: posts }, { data: reads }] = await Promise.all([
    q.returns<Post[]>(),
    supabase.from("news_reads").select("post_id").eq("user_id", user.id),
  ]);
  const read = new Set((reads ?? []).map((r) => r.post_id as string));
  const chip = (active: boolean) =>
    `rounded-xl border px-3 py-1.5 text-sm font-medium ${active ? "border-accent bg-accent text-white" : "border-border bg-card hover:bg-background"}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold text-foreground">매니온 소식</h1>
        <p className="mt-1.5 text-[15px] text-muted">월별 프로모션, 교육 일정, 지역 소식을 본사에서 보내드려요.</p>
      </div>

      {!business.industry && (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          매장 업종이 설정되지 않아 업종별 소식은 보이지 않아요.
          {profile.role === "owner" ? (
            <> <Link href="/dashboard/settings" className="font-semibold underline">기본 설정</Link>에서 업종을 선택해주세요.</>
          ) : (
            " 대표님께 기본 설정에서 업종 선택을 요청해주세요."
          )}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/news" className={chip(!category)}>전체</Link>
        {NEWS_CATEGORIES.map((c) => (
          <Link key={c.key} href={`/dashboard/news?category=${c.key}`} className={chip(category === c.key)}>
            {c.label}
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card">
        {(posts ?? []).length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">아직 도착한 소식이 없어요.</p>
        ) : (
          <ul className="divide-y divide-border">
            {(posts ?? []).map((p) => {
              const c = newsCategory(p.category);
              const unread = !read.has(p.id);
              return (
                <li key={p.id}>
                  <Link href={`/dashboard/news/${p.id}`} className="flex items-start gap-3 p-4 hover:bg-background">
                    <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${c.color}`}>{c.label}</span>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate ${unread ? "font-bold text-foreground" : "text-foreground"}`}>
                        {unread && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-red-500 align-middle" aria-label="안 읽음" />}
                        {p.title}
                      </p>
                      <p className="mt-0.5 truncate text-sm text-muted">{p.body.replace(/\s+/g, " ").slice(0, 80)}</p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">{format(new Date(p.published_at), "MM.dd")}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {business.industry && <p className="text-xs text-muted">우리 매장 업종: {businessIndustryLabel(business)}</p>}
    </div>
  );
}
