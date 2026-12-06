import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { exchangeCode, toLongLived, getMe, subscribeMessages, siteUrl } from "@/lib/instagram";

// 사장님이 인스타 화면에서 '허용'을 누르면 여기로 돌아온다
export async function GET(request: NextRequest) {
  const back = (q: string) => NextResponse.redirect(`${siteUrl()}/settings?${q}`);
  const p = request.nextUrl.searchParams;
  const cookieStore = await cookies();
  const expected = cookieStore.get("ig_oauth_state")?.value;
  cookieStore.delete("ig_oauth_state");

  if (p.get("error")) return back("ig=denied");
  const code = p.get("code");
  if (!code || !expected || p.get("state") !== expected) return back("ig=invalid");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${siteUrl()}/login`);

  try {
    const short = await exchangeCode(code.replace(/#_$/, ""));
    const long = await toLongLived(short.access_token);
    const me = await getMe(long.access_token);
    await subscribeMessages(long.access_token);

    const admin = createAdminClient();
    const { data: store, error } = await admin
      .from("stores")
      .update({ ig_user_id: String(me.user_id), ig_username: me.username })
      .eq("owner_id", user.id)
      .select("id")
      .single();
    if (error || !store) throw error ?? new Error("store not found");

    await admin.from("store_secrets").upsert({
      store_id: store.id,
      ig_access_token: long.access_token,
      ig_token_expires_at: new Date(Date.now() + long.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    });
    return back("ig=connected");
  } catch (err) {
    console.error("instagram connect failed", err);
    return back("ig=failed");
  }
}
