// DB 깨우기 (Vercel Cron, 하루 1회). Supabase 무료 플랜은 일주일 동안 사용이 없으면 프로젝트를 일시정지한다.
// 매일 가벼운 조회 1번으로 "사용 중" 상태를 유지한다. 데이터를 바꾸지 않고, 결과 내용도 돌려주지 않는다.
// Vercel Cron 은 Authorization: Bearer ${CRON_SECRET} 를 붙여 호출한다. 그 외 요청은 거부한다.
import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ ok: false }, { status: 401 });
  const admin = await createAdminClient();
  const { error } = await admin.from("businesses").select("id", { head: true, count: "exact" }).limit(1);
  if (error) {
    console.error("[cron/keepalive] query failed", error.code);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
