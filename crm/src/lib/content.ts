// 업종 · 소식 · 영상 자료실 공통 상수와 도우미 (순수 함수, tests/local/content.test.mjs)

export const INDUSTRIES = [
  { key: "hair", label: "미용실" },
  { key: "nail", label: "네일샵" },
  { key: "skin", label: "피부샵" },
  { key: "pet", label: "애견미용" },
  { key: "lash", label: "속눈썹·반영구" },
  { key: "etc", label: "기타" },
] as const;
export type Industry = (typeof INDUSTRIES)[number]["key"];
export const industryLabel = (k: string | null | undefined) => INDUSTRIES.find((i) => i.key === k)?.label ?? "미설정";
/** 매장 업종 표시: 기타 + 직접 입력이 있으면 "기타 (반려동물 목욕)" */
export const businessIndustryLabel = (b: { industry: string | null; industry_other?: string | null }) =>
  b.industry === "etc" && b.industry_other ? `기타 (${b.industry_other})` : industryLabel(b.industry);
/** 기타 업종 직접 입력값 정리: 앞뒤 공백·연속 공백 정리, 30자 초과면 "invalid", 비면 null */
export function normalizeIndustryOther(raw: unknown): string | null | "invalid" {
  const v = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!v) return null;
  return v.length > 30 ? "invalid" : v;
}
export const isIndustry = (k: unknown): k is Industry => INDUSTRIES.some((i) => i.key === k);
export const industriesText = (list: string[] | null | undefined) =>
  !list || list.length === 0 ? "전체 업종" : list.map(industryLabel).join(", ");

export const NEWS_CATEGORIES = [
  { key: "promotion", label: "프로모션", color: "bg-orange-100 text-orange-700" },
  { key: "education", label: "교육 일정", color: "bg-blue-100 text-blue-700" },
  { key: "local", label: "지역 소식", color: "bg-emerald-100 text-emerald-700" },
  { key: "notice", label: "공지", color: "bg-gray-100 text-gray-700" },
] as const;
export const newsCategory = (k: string) => NEWS_CATEGORIES.find((c) => c.key === k) ?? NEWS_CATEGORIES[3];

export const VIDEO_KINDS = [
  { key: "management", label: "관리 영상" },
  { key: "marketing", label: "마케팅 영상" },
  { key: "product", label: "기기·제품 활용" },
] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number]["key"];
export const videoKindLabel = (k: string) => VIDEO_KINDS.find((v) => v.key === k)?.label ?? k;

/** https 주소만 허용 (500자 이내). 아니면 null */
export function safeHttpsUrl(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s || s.length > 500 || /\s/.test(s)) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * 영상 주소 → 화면에 넣을 재생 방식.
 *  - 유튜브(watch / youtu.be / shorts / embed) → youtube-nocookie 임베드
 *  - 비메오(vimeo.com/123, vimeo.com/123/해시, player.vimeo.com) → 비메오 플레이어
 *  - Cloudflare Stream 임베드 주소 → 그대로
 *  - .mp4 / .webm 파일 → <video>
 *  - 그 밖 → 새 창 링크
 */
export function toPlayer(url: string):
  | { type: "iframe"; src: string }
  | { type: "video"; src: string }
  | { type: "link"; href: string } {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { type: "link", href: url };
  }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const ytId = /^[A-Za-z0-9_-]{6,20}$/;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/?#]+)/)?.[1];
    if (id && ytId.test(id)) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
  }
  if (host === "youtu.be") {
    const id = u.pathname.slice(1).split("/")[0];
    if (ytId.test(id)) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
  }
  if (host === "vimeo.com") {
    const m = u.pathname.match(/^\/(\d+)(?:\/([0-9a-f]+))?/);
    if (m) return { type: "iframe", src: `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}` };
  }
  if (host === "player.vimeo.com" && /^\/video\/\d+/.test(u.pathname)) return { type: "iframe", src: u.toString() };
  if (host === "iframe.videodelivery.net" || /^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(host)) {
    return { type: "iframe", src: u.toString() };
  }
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { type: "video", src: u.toString() };
  return { type: "link", href: u.toString() };
}

export type VideoAccessState =
  | { kind: "open"; label: "무료" | "이용권 이용 중" | "구매 인증 완료" }
  | { kind: "paid_locked"; label: "이용권 필요" }
  | { kind: "verify_needed"; label: "구매 인증 필요"; rejectedNote?: string | null }
  | { kind: "verify_pending"; label: "인증 확인 중" };

/**
 * 화면 표시용 잠금 상태 (실제 재생 허용 여부는 DB 함수 video_play_url 이 최종 판단).
 * verifications: 이 매장의 해당 제품 인증 신청들 (최근 것이 앞)
 */
export function videoAccessState(
  video: { kind: string; is_paid: boolean; product_id: string | null },
  access: { expires_at: string | null } | null,
  verifications: { product_id: string; status: string; admin_note: string | null }[],
  now: Date = new Date()
): VideoAccessState {
  if (video.kind === "product") {
    const mine = verifications.filter((v) => v.product_id === video.product_id);
    if (mine.some((v) => v.status === "approved")) return { kind: "open", label: "구매 인증 완료" };
    if (mine.some((v) => v.status === "pending")) return { kind: "verify_pending", label: "인증 확인 중" };
    const rejected = mine.find((v) => v.status === "rejected");
    return { kind: "verify_needed", label: "구매 인증 필요", rejectedNote: rejected ? (rejected.admin_note ?? "") : null };
  }
  if (!video.is_paid) return { kind: "open", label: "무료" };
  const active = access && (access.expires_at === null || new Date(access.expires_at) > now);
  return active ? { kind: "open", label: "이용권 이용 중" } : { kind: "paid_locked", label: "이용권 필요" };
}
