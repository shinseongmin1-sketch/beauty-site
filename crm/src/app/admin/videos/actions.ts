"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePlatformAdmin, UUID_RE } from "@/lib/platform-admin";
import { isIndustry, safeHttpsUrl, VIDEO_KINDS } from "@/lib/content";
import { kstDateTime } from "@/lib/kst";

const done = (q = "") => {
  revalidatePath("/admin/videos");
  redirect(`/admin/videos${q}`);
};
const fail = (m: string) => redirect(`/admin/videos?error=${encodeURIComponent(m)}`);

export async function createProduct(formData: FormData) {
  const { supabase } = await requirePlatformAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const industries = formData.getAll("industries").map(String).filter(isIndustry);
  if (!name || name.length > 100) fail("제품 이름을 1~100자로 입력해주세요.");
  const { error } = await supabase.from("products").insert({ name, description, industries });
  if (error) { console.error("[admin/videos] product insert", error.code); fail("제품을 저장하지 못했습니다."); }
  done("?saved=product");
}

export async function toggleProduct(id: string, active: boolean) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(id)) return;
  await supabase.from("products").update({ active }).eq("id", id);
  done();
}

export async function createVideo(formData: FormData) {
  const { supabase } = await requirePlatformAdmin();
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const kind = String(formData.get("kind") ?? "");
  const productId = String(formData.get("product_id") ?? "") || null;
  const instructor = String(formData.get("instructor") ?? "").trim().slice(0, 50) || null;
  const url = safeHttpsUrl(formData.get("video_url"));
  const industries = formData.getAll("industries").map(String).filter(isIndustry);
  const isPaid = formData.get("is_paid") === "on";
  const published = formData.get("published") === "on";

  if (!title || title.length > 100) fail("제목을 1~100자로 입력해주세요.");
  if (!VIDEO_KINDS.some((k) => k.key === kind)) fail("영상 종류를 선택해주세요.");
  if (kind === "product" && (!productId || !UUID_RE.test(productId))) fail("기기·제품 활용 영상은 제품을 선택해야 합니다.");
  if (!url) fail("영상 주소는 https:// 로 시작해야 합니다.");
  if (description && description.length > 2000) fail("설명은 2000자까지 입력할 수 있어요.");

  const { error } = await supabase.from("videos").insert({
    title,
    description,
    kind,
    product_id: kind === "product" ? productId : null,
    instructor,
    video_url: url,
    industries,
    is_paid: kind === "product" ? true : isPaid,
    published,
  });
  if (error) { console.error("[admin/videos] video insert", error.code); fail("영상을 저장하지 못했습니다."); }
  done("?saved=video");
}

export async function setVideoPublished(id: string, published: boolean) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(id)) return;
  await supabase.from("videos").update({ published }).eq("id", id);
  done();
}

export async function deleteVideo(id: string) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(id)) return;
  const { error } = await supabase.from("videos").delete().eq("id", id);
  if (error) console.error("[admin/videos] delete", error.code);
  done();
}

export async function reviewVerification(id: string, approve: boolean, formData: FormData) {
  const { supabase, user } = await requirePlatformAdmin();
  if (!UUID_RE.test(id)) return;
  const note = String(formData.get("admin_note") ?? "").trim().slice(0, 200) || null;
  const { error } = await supabase
    .from("product_verifications")
    .update({ status: approve ? "approved" : "rejected", admin_note: note, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
    .eq("id", id);
  if (error) { console.error("[admin/videos] review", error.code); fail("처리하지 못했습니다."); }
  done("#verifications");
}

/** 매장 영상 이용권 부여/연장 (만료일 비우면 무기한) */
export async function grantVideoAccess(businessId: string, formData: FormData) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(businessId)) return;
  const until = String(formData.get("expires_on") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 200) || null;
  const back = `/admin/businesses/${businessId}`;
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) redirect(`${back}?error=${encodeURIComponent("만료일을 확인해주세요.")}`);
  const { error } = await supabase.from("business_video_access").upsert(
    {
      business_id: businessId,
      expires_at: until ? kstDateTime(until, "23:59").toISOString() : null,
      note,
      granted_at: new Date().toISOString(),
    },
    { onConflict: "business_id" }
  );
  if (error) {
    console.error("[admin/videos] grant", error.code);
    redirect(`${back}?error=${encodeURIComponent("이용권을 저장하지 못했습니다.")}`);
  }
  revalidatePath(back);
  redirect(`${back}?saved=1`);
}

export async function revokeVideoAccess(businessId: string) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(businessId)) return;
  await supabase.from("business_video_access").delete().eq("business_id", businessId);
  revalidatePath(`/admin/businesses/${businessId}`);
  redirect(`/admin/businesses/${businessId}`);
}

/** 통계 옵션 기간 직접 부여(고객센터 판매 등). 비우면 회수. 판단·권한은 DB(admin_set_stats_until, 027). */
export async function setStatsOption(businessId: string, formData: FormData) {
  const { supabase } = await requirePlatformAdmin();
  if (!UUID_RE.test(businessId)) return;
  const until = String(formData.get("stats_until") ?? "");
  const back = `/admin/businesses/${businessId}`;
  if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) redirect(`${back}?error=${encodeURIComponent("날짜를 확인해주세요.")}`);
  const { error } = await supabase.rpc("admin_set_stats_until", {
    p_business: businessId,
    p_until: until ? kstDateTime(until, "23:59").toISOString() : null,
  });
  if (error) {
    console.error("[admin] stats option", error.code);
    redirect(`${back}?error=${encodeURIComponent("통계 옵션을 저장하지 못했습니다.")}`);
  }
  revalidatePath(back);
  redirect(`${back}?saved=1`);
}
