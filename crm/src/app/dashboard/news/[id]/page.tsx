import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { requireBusinessContext } from "@/lib/business";
import { newsCategory } from "@/lib/content";
import { UUID_RE } from "@/lib/platform-admin";

export default async function NewsDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase } = await requireBusinessContext();

  const { data: post } = await supabase
    .from("news_posts")
    .select("id, category, title, body, link_url, published_at")
    .eq("id", id)
    .maybeSingle<{ id: string; category: string; title: string; body: string; link_url: string | null; published_at: string }>();
  if (!post) notFound();

  // 읽음 표시 (이미 읽었으면 그대로)
  await supabase.from("news_reads").upsert({ post_id: post.id }, { onConflict: "user_id,post_id", ignoreDuplicates: true });

  const c = newsCategory(post.category);
  return (
    <div className="max-w-3xl space-y-5">
      <Link href="/dashboard/news" className="text-sm text-accent hover:underline">← 소식 목록</Link>
      <article className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.color}`}>{c.label}</span>
          <span className="text-xs text-muted">{format(new Date(post.published_at), "yyyy.MM.dd")}</span>
        </div>
        <h1 className="mt-3 text-[22px] font-bold text-foreground">{post.title}</h1>
        <div className="mt-4 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground">{post.body}</div>
        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-block rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
          >
            자세히 보기 ↗
          </a>
        )}
      </article>
    </div>
  );
}
