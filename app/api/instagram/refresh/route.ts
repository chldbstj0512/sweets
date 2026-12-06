import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { refreshToken } from "@/lib/instagram";

// 하루 한 번(vercel.json 크론) 만료 2주 이내 토큰을 갱신한다
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const admin = createAdminClient();
  const soon = new Date(Date.now() + 14 * 86400 * 1000).toISOString();
  const { data: rows } = await admin
    .from("store_secrets")
    .select("store_id, ig_access_token")
    .not("ig_access_token", "is", null)
    .lt("ig_token_expires_at", soon);

  let refreshed = 0;
  for (const r of rows ?? []) {
    try {
      const t = await refreshToken(r.ig_access_token!);
      await admin
        .from("store_secrets")
        .update({
          ig_access_token: t.access_token,
          ig_token_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("store_id", r.store_id);
      refreshed++;
    } catch (err) {
      console.error("refresh failed", r.store_id, err);
    }
  }
  return Response.json({ refreshed });
}
