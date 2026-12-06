"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function KakaoButton() {
  const [loading, setLoading] = useState(false);
  async function signIn() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "kakao",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }
  return (
    <button
      onClick={signIn}
      disabled={loading}
      className="w-full h-14 rounded-2xl bg-[#FEE500] text-[#191600] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#191600" d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 6l-.9 3.4c-.1.3.3.6.6.4l4-2.7h1.1c5 0 9-3.1 9-7s-4-7.1-9-7.1z" />
      </svg>
      {loading ? "카카오로 이동 중…" : "카카오로 시작하기"}
    </button>
  );
}
