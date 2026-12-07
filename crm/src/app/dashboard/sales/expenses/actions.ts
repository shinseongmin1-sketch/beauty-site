"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusinessContext } from "@/lib/business";
import { requireWritable } from "@/lib/subscription";
import { requireAccess } from "@/lib/permissions";
import { validateExpense } from "@/lib/expenses";

const back = (month: string, q: string) => `/dashboard/sales/expenses?month=${encodeURIComponent(month)}${q}`;

export async function addExpense(formData: FormData) {
  const { supabase, business, profile, subscription } = await requireBusinessContext();
  requireAccess(profile.role, "sales");
  requireWritable(subscription);

  const spentOn = String(formData.get("spent_on") ?? "");
  const month = spentOn.slice(0, 7);
  const v = validateExpense({
    spentOn,
    category: String(formData.get("category") ?? ""),
    method: String(formData.get("method") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    memo: String(formData.get("memo") ?? ""),
  });
  if (!v.ok) redirect(back(String(formData.get("month") ?? month), `&error=${encodeURIComponent(v.error)}`));

  const { error } = await supabase.from("expenses").insert({ business_id: business.id, ...v.value });
  if (error) {
    console.error("[expenses] insert failed", error.code);
    redirect(back(month, `&error=${encodeURIComponent("저장하지 못했습니다. 잠시 후 다시 시도해주세요.")}`));
  }
  revalidatePath("/dashboard/sales/expenses");
  redirect(back(month, "&saved=1"));
}

export async function deleteExpense(id: string, month: string) {
  const { supabase, business, profile, subscription } = await requireBusinessContext();
  requireAccess(profile.role, "sales");
  requireWritable(subscription);
  const { error } = await supabase.from("expenses").delete().eq("id", id).eq("business_id", business.id);
  if (error) console.error("[expenses] delete failed", error.code);
  revalidatePath("/dashboard/sales/expenses");
  redirect(back(month, ""));
}
