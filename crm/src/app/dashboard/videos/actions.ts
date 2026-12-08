"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusinessContext } from "@/lib/business";
import { UUID_RE } from "@/lib/platform-admin";

export async function requestVerification(productId: string, videoId: string, formData: FormData) {
  const { supabase, profile } = await requireBusinessContext();
  const back = (q: string) => redirect(`/dashboard/videos/${videoId}${q}`);
  if (!UUID_RE.test(productId) || !UUID_RE.test(videoId)) back("");
  if (profile.role !== "owner" && profile.role !== "manager") back(`?error=${encodeURIComponent("구매 인증은 대표·관리자만 신청할 수 있어요.")}`);
  const proof = String(formData.get("proof") ?? "").trim();
  if (proof.length < 2 || proof.length > 500) back(`?error=${encodeURIComponent("구매 정보를 2~500자로 입력해주세요.")}`);

  const { error } = await supabase.from("product_verifications").insert({ product_id: productId, proof });
  if (error) {
    console.error("[videos] verification request failed", error.code);
    const msg = error.code === "23505" ? "이미 신청한 제품입니다. 확인을 기다려주세요." : "신청하지 못했습니다. 잠시 후 다시 시도해주세요.";
    back(`?error=${encodeURIComponent(msg)}`);
  }
  revalidatePath(`/dashboard/videos/${videoId}`);
  revalidatePath("/dashboard/videos");
  back("?requested=1");
}
