import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { igAuthorizeUrl } from "@/lib/instagram";

// 설정 화면의 '인스타 연결' 버튼 -> 인스타그램 공식 로그인 화면으로 보낸다
// (사장님 비밀번호는 스위츠가 절대 받지 않는다)
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_SITE_URL));

  const state = randomBytes(16).toString("hex");
  (await cookies()).set("ig_oauth_state", state, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return NextResponse.redirect(igAuthorizeUrl(state));
}
