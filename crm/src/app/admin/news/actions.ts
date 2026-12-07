"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformAdmin, UUID_RE } from "@/lib/platform-admin";
import { isIndustry, NEWS_CATEGORIES, safeHttpsUrl } from "@/lib/content";
import { kstDateTime } from "@/lib/kst";

const back = (q: string) => `/admin/news${q}`;

export async function createNews(formData: FormData) {
  const { supabase } = await requirePlatformAdmin();
  const category = String(formData.get("category") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const rawLink = String(formData.get("link_url") ?? "").trim();
  const link = rawLink ? safeHttpsUrl(rawLink) : null;
  const industries = formData.getAll("industries").map(String).filter(isIndustry);
  const region = String(formData.get("target_region") ?? "").trim().slice(0, 30) || null;
  const publishDate = String(formData.get("publish_date") ?? "");
  const publishTime = String(formData.get("publish_time") ?? "") || "09:00";

  const err = (m: string) => redirect(back(`?error=${encodeURIComponent(m)}`));
  if (!NEWS_CATEGORIES.some((c) => c.key === category)) err("분류를 선택해주세요.");
  if (!title || title.length > 100) err("제목은 1~100자로 입력해주세요.");
  if (!body || body.length > 5000) err("내용은 1~5000자로 입력해주세요.");
  if (rawLink && !link) err("링크는 https:// 로 시작하는 주소만 넣을 수 있어요.");
  let publishedAt: string | undefined;
  if (publishDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(publishDate) || !/^\d{2}:\d{2}$/.test(publishTime)) err("게시 날짜를 확인해주세요.");
    publishedAt = kstDateTime(publishDate, publishTime).toISOString();
  }

  const { error } = await supabase.from("news_posts").insert({
    category,
    title,
    body,
    link_url: link,
    target_industries: industries,
    target_region: region,
    ...(publishedAt ? { published_at: publishedAt } : {}),
  });
  if (error) {
    console.error("[admin/news] insert failed", error.code);
    err("저장하지 못했습니다.");
  }
  revalidatePath("/admin/news");
  redirect(back("?saved=1"));
}

export async function deleteNews(id: string) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(id)) return;
  const { error } = await supabase.from("news_posts").delete().eq("id", id);
  if (error) console.error("[admin/news] delete failed", error.code);
  revalidatePath("/admin/news");
  redirect(back(""));
}
