import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// 카카오 로그인 후 Supabase가 code를 붙여 여기로 돌려보낸다
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const origin = request.nextUrl.origin;
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const { data: store } = await supabase.from("stores").select("ig_user_id").eq("owner_id", data.user.id).maybeSingle();
      return NextResponse.redirect(`${origin}${store?.ig_user_id ? "/inbox" : "/welcome"}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth`);
}
