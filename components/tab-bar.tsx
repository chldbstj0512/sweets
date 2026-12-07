"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/inbox", label: "인박스", d: "M3 13l3-8h12l3 8v6H3z M3 13h5l1 2h6l1-2h5" },
  { href: "/pickup", label: "픽업", d: "M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16" },
  { href: "/menu", label: "메뉴", d: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01" },
  { href: "/settings", label: "설정", d: "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M12 2v3 M12 19v3 M2 12h3 M19 12h3" },
];

// 폰: 하단 탭 / 태블릿(md 이상): 왼쪽 레일
export function TabBar() {
  const path = usePathname();
  const items = TABS.map((t) => {
    const active = path === t.href || path.startsWith(`${t.href}/`);
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={`flex flex-col items-center gap-1 min-w-14 py-1 text-[11px] ${active ? "text-plum font-bold" : "text-muted"}`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d={t.d} />
        </svg>
        {t.label}
      </Link>
    );
  });
  return (
    <>
      <nav aria-label="주요 메뉴" className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-line z-20" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 12px)" }}>
        <div className="flex justify-around pt-2">{items}</div>
      </nav>
      <nav aria-label="주요 메뉴" className="hidden md:flex fixed left-0 inset-y-0 w-[84px] bg-white border-r border-line flex-col items-center gap-5 pt-5 z-20">
        <span className="w-11 h-11 rounded-xl bg-plum text-white text-[26px] font-bold flex items-center justify-center mb-2">s</span>
        {items}
      </nav>
    </>
  );
}
