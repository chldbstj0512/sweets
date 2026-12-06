import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Instagram API with Instagram Login (페이스북 페이지 없이 인스타 프로페셔널 계정만으로 연동)
const GRAPH = "https://graph.instagram.com";
const VERSION = process.env.IG_API_VERSION || "v23.0";

export const IG_SCOPES = ["instagram_business_basic", "instagram_business_manage_messages"];

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function igRedirectUri() {
  return `${siteUrl()}/api/instagram/callback`;
}

export function igAuthorizeUrl(state: string) {
  const params = new URLSearchParams({
    client_id: process.env.IG_APP_ID!,
    redirect_uri: igRedirectUri(),
    response_type: "code",
    scope: IG_SCOPES.join(","),
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${params}`;
}

// 1) code -> 단기 토큰
export async function exchangeCode(code: string) {
  const body = new URLSearchParams({
    client_id: process.env.IG_APP_ID!,
    client_secret: process.env.IG_APP_SECRET!,
    grant_type: "authorization_code",
    redirect_uri: igRedirectUri(),
    code,
  });
  const res = await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body });
  if (!res.ok) throw new Error(`instagram token exchange failed: ${await res.text()}`);
  return (await res.json()) as { access_token: string; user_id: number | string };
}

// 2) 단기 -> 장기 토큰 (약 60일)
export async function toLongLived(shortToken: string) {
  const params = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: process.env.IG_APP_SECRET!,
    access_token: shortToken,
  });
  const res = await fetch(`${GRAPH}/access_token?${params}`);
  if (!res.ok) throw new Error(`instagram long-lived token failed: ${await res.text()}`);
  return (await res.json()) as { access_token: string; expires_in: number };
}

export async function refreshToken(token: string) {
  const params = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const res = await fetch(`${GRAPH}/refresh_access_token?${params}`);
  if (!res.ok) throw new Error(`instagram token refresh failed: ${await res.text()}`);
  return (await res.json()) as { access_token: string; expires_in: number };
}

// 웹훅의 entry.id와 같은 값(프로페셔널 계정 ID)과 아이디를 가져온다
export async function getMe(token: string) {
  const res = await fetch(`${GRAPH}/${VERSION}/me?fields=user_id,username&access_token=${token}`);
  if (!res.ok) throw new Error(`instagram /me failed: ${await res.text()}`);
  return (await res.json()) as { user_id: string; username: string; id: string };
}

// 이 계정의 DM을 우리 앱 웹훅으로 받도록 구독
export async function subscribeMessages(token: string) {
  const res = await fetch(
    `${GRAPH}/${VERSION}/me/subscribed_apps?subscribed_fields=messages&access_token=${token}`,
    { method: "POST" },
  );
  if (!res.ok) throw new Error(`instagram subscribe failed: ${await res.text()}`);
}

export async function sendText(token: string, recipientId: string, text: string) {
  const res = await fetch(`${GRAPH}/${VERSION}/me/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ recipient: { id: recipientId }, message: { text } }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || "인스타 전송 실패");
  return json as { recipient_id: string; message_id: string };
}

// 손님 아이디(@handle)를 가져온다. 권한이 없으면 null.
export async function getSenderUsername(token: string, igsid: string) {
  try {
    const res = await fetch(`${GRAPH}/${VERSION}/${igsid}?fields=username,name&access_token=${token}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { username?: string; name?: string };
    return json.username ? `@${json.username}` : json.name ?? null;
  } catch {
    return null;
  }
}

// X-Hub-Signature-256 검증: 앱 시크릿으로 원문 body를 HMAC한 값과 비교
export function verifySignature(rawBody: string, header: string | null) {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", process.env.IG_APP_SECRET!).update(rawBody).digest("hex");
  const got = header.slice("sha256=".length);
  if (got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

export type IgWebhook = {
  object: string;
  entry: Array<{
    id: string;
    time: number;
    messaging?: Array<{
      sender: { id: string };
      recipient: { id: string };
      timestamp: number;
      message?: { mid: string; text?: string; is_echo?: boolean; is_deleted?: boolean };
    }>;
  }>;
};
