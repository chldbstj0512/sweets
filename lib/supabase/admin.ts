import "server-only";
import { createClient } from "@supabase/supabase-js";

// 서버 전용 관리자 클라이언트 (RLS 우회). 웹훅·토큰 저장에만 사용한다.
// SUPABASE_SECRET_KEY는 절대 NEXT_PUBLIC_ 로 노출하지 않는다.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
