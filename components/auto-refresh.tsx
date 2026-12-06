"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// 새 DM이 웹훅으로 들어오면 화면이 알아서 갱신되도록 주기적으로 새로고침 (탭이 보일 때만)
export function AutoRefresh({ ms = 15000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, ms]);
  return null;
}
