import { toPlayer } from "@/lib/content";

// 영상 재생 영역 (서버 컴포넌트). 주소는 권한 확인을 통과한 경우에만 이 컴포넌트로 넘어온다.
export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const p = toPlayer(url);
  if (p.type === "link") {
    return (
      <a href={p.href} target="_blank" rel="noopener noreferrer" className="inline-block rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover">
        영상 열기 ↗
      </a>
    );
  }
  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ paddingTop: "56.25%" }}>
      {p.type === "iframe" ? (
        <iframe
          src={p.src}
          title={title}
          className="absolute inset-0 h-full w-full"
          allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <video src={p.src} controls controlsList="nodownload" className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
