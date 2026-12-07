// 업종·소식·영상 도우미 (src/lib/content.ts) — DB 없이 실행
import { test } from "node:test";
import assert from "node:assert/strict";
import { industriesText, safeHttpsUrl, toPlayer } from "../../src/lib/content.ts";

test("영상 주소 → 재생 방식", () => {
  const yt = { type: "iframe", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0" };
  assert.deepEqual(toPlayer("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10"), yt);
  assert.deepEqual(toPlayer("https://youtu.be/dQw4w9WgXcQ?si=x"), yt);
  assert.deepEqual(toPlayer("https://m.youtube.com/shorts/dQw4w9WgXcQ"), yt);
  assert.deepEqual(toPlayer("https://vimeo.com/123456789"), { type: "iframe", src: "https://player.vimeo.com/video/123456789" });
  assert.deepEqual(toPlayer("https://vimeo.com/123456789/abc123def"), { type: "iframe", src: "https://player.vimeo.com/video/123456789?h=abc123def" });
  assert.equal(toPlayer("https://player.vimeo.com/video/1?h=2").type, "iframe");
  assert.equal(toPlayer("https://customer-abc123.cloudflarestream.com/xyz/iframe").type, "iframe");
  assert.deepEqual(toPlayer("https://cdn.example.com/a/b.mp4"), { type: "video", src: "https://cdn.example.com/a/b.mp4" });
  assert.equal(toPlayer("https://drive.google.com/file/d/1").type, "link");
  assert.equal(toPlayer("https://www.youtube.com/watch?v=<script>").type, "link");
});

test("https 주소만", () => {
  assert.equal(safeHttpsUrl(" https://manion.kr/a "), "https://manion.kr/a");
  assert.equal(safeHttpsUrl("http://manion.kr"), null);
  assert.equal(safeHttpsUrl("javascript:alert(1)"), null);
  assert.equal(safeHttpsUrl("https://a b.com"), null);
  assert.equal(safeHttpsUrl(""), null);
});

test("대상 업종 표시", () => {
  assert.equal(industriesText([]), "전체 업종");
  assert.equal(industriesText(["hair", "nail"]), "미용실, 네일샵");
});

test("영상 잠금 상태", async () => {
  const { videoAccessState } = await import("../../src/lib/content.ts");
  const now = new Date("2026-12-07T00:00:00Z");
  const free = { kind: "marketing", is_paid: false, product_id: null };
  const paid = { kind: "management", is_paid: true, product_id: null };
  const prod = { kind: "product", is_paid: true, product_id: "p1" };
  assert.equal(videoAccessState(free, null, [], now).kind, "open");
  assert.equal(videoAccessState(paid, null, [], now).kind, "paid_locked");
  assert.equal(videoAccessState(paid, { expires_at: null }, [], now).label, "이용권 이용 중");
  assert.equal(videoAccessState(paid, { expires_at: "2026-12-06T00:00:00Z" }, [], now).kind, "paid_locked");
  assert.equal(videoAccessState(prod, { expires_at: null }, [], now).kind, "verify_needed");
  assert.equal(videoAccessState(prod, null, [{ product_id: "p2", status: "approved", admin_note: null }], now).kind, "verify_needed");
  assert.equal(videoAccessState(prod, null, [{ product_id: "p1", status: "pending", admin_note: null }], now).kind, "verify_pending");
  assert.deepEqual(videoAccessState(prod, null, [{ product_id: "p1", status: "rejected", admin_note: "영수증 확인 불가" }], now), { kind: "verify_needed", label: "구매 인증 필요", rejectedNote: "영수증 확인 불가" });
  assert.equal(videoAccessState(prod, null, [{ product_id: "p1", status: "rejected", admin_note: null }, { product_id: "p1", status: "approved", admin_note: null }], now).kind, "open");
});

test("기타 업종 직접 입력", async () => {
  const { businessIndustryLabel, normalizeIndustryOther } = await import("../../src/lib/content.ts");
  assert.equal(businessIndustryLabel({ industry: "etc", industry_other: "왁싱샵" }), "기타 (왁싱샵)");
  assert.equal(businessIndustryLabel({ industry: "etc", industry_other: null }), "기타");
  assert.equal(businessIndustryLabel({ industry: "hair", industry_other: "x" }), "미용실");
  assert.equal(normalizeIndustryOther("  두피   케어 "), "두피 케어");
  assert.equal(normalizeIndustryOther("   "), null);
  assert.equal(normalizeIndustryOther("가".repeat(31)), "invalid");
});
