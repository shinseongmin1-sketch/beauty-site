import type { SupabaseClient } from "@supabase/supabase-js";

// 영상 주소(video_url)는 브라우저 권한으로 읽을 수 없으므로 항상 이 컬럼 목록만 조회한다
export const VIDEO_COLUMNS = "id, title, description, kind, is_paid, product_id, industries, instructor, created_at";
export type VideoRow = {
  id: string;
  title: string;
  description: string | null;
  kind: string;
  is_paid: boolean;
  product_id: string | null;
  industries: string[];
  instructor: string | null;
  created_at: string;
};
export type VerificationRow = { id: string; product_id: string; status: string; admin_note: string | null; created_at: string };

export async function loadAccessContext(supabase: SupabaseClient, businessId: string) {
  const [{ data: access }, { data: verifications }, { data: products }] = await Promise.all([
    supabase.from("business_video_access").select("expires_at").eq("business_id", businessId).maybeSingle<{ expires_at: string | null }>(),
    supabase
      .from("product_verifications")
      .select("id, product_id, status, admin_note, created_at")
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .returns<VerificationRow[]>(),
    supabase.from("products").select("id, name").returns<{ id: string; name: string }[]>(),
  ]);
  return {
    access: access ?? null,
    verifications: verifications ?? [],
    productName: new Map((products ?? []).map((p) => [p.id, p.name])),
  };
}
