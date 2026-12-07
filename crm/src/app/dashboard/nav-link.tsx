"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

export function NavLink({
  href,
  icon,
  children,
  exact,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  exact?: boolean;
}) {
  const pathname = usePathname();
  const active = href === "/dashboard" || exact ? pathname === href : pathname.startsWith(href);

  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
        active
          ? "bg-accent text-white"
          : "text-navy-muted hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <span className="shrink-0 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      {children}
    </Link>
  );
}

// 메뉴 그룹 접기/펼치기 상태. 이 브라우저에만 저장(localStorage), 저장 못 하면 모두 펼침.
const NAV_KEY = "manion_nav_collapsed";
const listeners = new Set<() => void>();
function readCollapsed(): string {
  try {
    return localStorage.getItem(NAV_KEY) ?? "";
  } catch {
    return "";
  }
}
function setCollapsed(href: string, collapsed: boolean) {
  const list = readCollapsed().split(",").filter((x) => x && x !== href);
  if (collapsed) list.push(href);
  try {
    localStorage.setItem(NAV_KEY, list.join(","));
  } catch {
    /* 저장 못 해도 이번 화면에서는 동작 */
  }
  memory = list.join(",");
  listeners.forEach((l) => l());
}
let memory: string | null = null;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => (memory ??= readCollapsed());
const getServerSnapshot = () => "";

// 예약관리 / 고객관리처럼 여러 하위 메뉴를 묶는 그룹. 그룹명은 대표 화면 링크,
// 오른쪽 ▼ 버튼으로 하위 메뉴를 접고 펼친다.
export function NavGroup({
  href,
  icon,
  label,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const groupActive = pathname.startsWith(href);
  const collapsedList = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const open = !collapsedList.split(",").includes(href);
  const panelId = `nav-sub-${href.replace(/[^a-z]/g, "-")}`;

  return (
    <div className="space-y-0.5">
      <div className="flex items-center">
        <Link
          href={href}
          className={`flex flex-1 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
            groupActive ? "text-white" : "text-navy-muted hover:text-white"
          }`}
        >
          <span className="shrink-0 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
          {label}
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed(href, open)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${label} 하위 메뉴 ${open ? "접기" : "펼치기"}`}
          title={open ? "접기" : "펼치기"}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-navy-muted hover:bg-white/[0.06] hover:text-white"
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`h-4 w-4 transition-transform ${open ? "" : "-rotate-90"}`}
            aria-hidden="true"
          >
            <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {open && (
        <div id={panelId} className="space-y-0.5 border-l border-white/10 pl-3.5">
          {children}
        </div>
      )}
    </div>
  );
}

export function SubNavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = pathname === href;

  return (
    <Link
      href={href}
      className={`block rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
        active
          ? "bg-accent text-white"
          : "text-navy-muted hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}
