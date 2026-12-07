import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePlatformAdmin, UUID_RE } from "@/lib/platform-admin";
import { industriesText, videoKindLabel } from "@/lib/content";
import { VideoPlayer } from "@/components/video-player";

export default async function AdminVideoPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase } = await requirePlatformAdmin();
  const [{ data: v }, { data: url }] = await Promise.all([
    supabase.from("videos").select("id, title, kind, industries, instructor, description, published").eq("id", id)
      .maybeSingle<{ id: string; title: string; kind: string; industries: string[]; instructor: string | null; description: string | null; published: boolean }>(),
    supabase.rpc("video_play_url", { p_video: id }),
  ]);
  if (!v) notFound();
  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/admin/videos" className="text-sm text-accent hover:underline">← 영상 관리</Link>
      <h1 className="text-[24px] font-bold">{v.title}</h1>
      <p className="text-sm text-muted">{videoKindLabel(v.kind)} · {industriesText(v.industries)} · {v.published ? "공개" : "비공개"}{v.instructor ? ` · ${v.instructor}` : ""}</p>
      {typeof url === "string" && url ? <VideoPlayer url={url} title={v.title} /> : <p className="text-sm text-red-600">영상 주소를 불러오지 못했습니다.</p>}
      {typeof url === "string" && <p className="break-all text-xs text-muted">원본 주소: {url}</p>}
      {v.description && <p className="whitespace-pre-wrap text-sm">{v.description}</p>}
    </div>
  );
}
