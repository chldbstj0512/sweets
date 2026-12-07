import { after, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifySignature, getSenderUsername, sendText, type IgWebhook } from "@/lib/instagram";
import { extractDraft } from "@/lib/extract";
import { notifyStore } from "@/lib/push";

// Meta가 웹훅 주소를 등록할 때 한 번 호출하는 검증 요청
export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === process.env.IG_WEBHOOK_VERIFY_TOKEN) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("forbidden", { status: 403 });
}

// 손님이 DM을 보내면 Meta가 여기로 보낸다
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("invalid signature", { status: 401 });
  }

  const payload = JSON.parse(raw) as IgWebhook;
  if (payload.object !== "instagram") return new Response("ok");

  const admin = createAdminClient();
  const toProcess: { storeId: string; messageId: string; senderId: string; text: string }[] = [];

  for (const entry of payload.entry ?? []) {
    const { data: store } = await admin.from("stores").select("id").eq("ig_user_id", entry.id).maybeSingle();
    if (!store) continue;

    for (const ev of entry.messaging ?? []) {
      const msg = ev.message;
      if (!msg?.mid || msg.is_deleted) continue;
      const isEcho = !!msg.is_echo;
      const customerId = isEcho ? ev.recipient.id : ev.sender.id;

      const { data: inserted } = await admin
        .from("messages")
        .upsert(
          {
            store_id: store.id,
            channel: "instagram",
            direction: isEcho ? "out" : "in",
            external_id: msg.mid,
            thread_id: customerId,
            body: msg.text ?? "(사진·첨부)",
            received_at: new Date(ev.timestamp).toISOString(),
            status: isEcho ? "done" : "new",
          },
          { onConflict: "store_id,external_id", ignoreDuplicates: true },
        )
        .select("id")
        .maybeSingle();

      if (inserted && !isEcho && msg.text) {
        toProcess.push({ storeId: store.id, messageId: inserted.id, senderId: customerId, text: msg.text });
      }
    }
  }

  // Meta에는 바로 200을 돌려주고, AI 추출·알림은 응답 뒤에 처리한다
  after(async () => {
    for (const m of toProcess) {
      const admin = createAdminClient();
      const [{ data: secret }, { data: menus }] = await Promise.all([
        admin.from("store_secrets").select("ig_access_token").eq("store_id", m.storeId).maybeSingle(),
        admin.from("menus").select("id, name").eq("store_id", m.storeId).eq("active", true),
      ]);

      const handle = secret?.ig_access_token ? await getSenderUsername(secret.ig_access_token, m.senderId) : null;
      if (handle) {
        await admin.from("messages").update({ sender_handle: handle }).eq("id", m.messageId);
      }

      // 손님이 같은 대화에서 이어 보낸 최근 메시지까지 묶어서 추출한다
      const { data: recent } = await admin
        .from("messages")
        .select("body")
        .eq("store_id", m.storeId)
        .eq("thread_id", m.senderId)
        .eq("direction", "in")
        .gte("received_at", new Date(Date.now() - 6 * 3600 * 1000).toISOString())
        .order("received_at", { ascending: true });
      const text = (recent ?? []).map((r) => r.body).join("\n") || m.text;

      try {
        const draft = await extractDraft(text, menus ?? []);
        await admin
          .from("messages")
          .update({ draft, status: draft.is_order ? "drafted" : "new" })
          .eq("id", m.messageId);
      } catch (err) {
        console.error("extract failed", err);
      }

      // 자동 답장: 새 주문이면 접수 안내 (같은 손님에게 12시간 안에 보낸 답장이 없을 때만)
      try {
        const { data: st } = await admin.from("stores").select("auto_ack, ack_text").eq("id", m.storeId).single();
        const { data: draftRow } = await admin.from("messages").select("draft").eq("id", m.messageId).single();
        const isOrder = (draftRow?.draft as { is_order?: boolean } | null)?.is_order;
        if (st?.auto_ack && isOrder && secret?.ig_access_token) {
          const { count } = await admin
            .from("messages")
            .select("id", { count: "exact", head: true })
            .eq("store_id", m.storeId)
            .eq("thread_id", m.senderId)
            .eq("direction", "out")
            .gte("received_at", new Date(Date.now() - 12 * 3600 * 1000).toISOString());
          if (!count) {
            const sent = await sendText(secret.ig_access_token, m.senderId, st.ack_text);
            await admin.from("messages").upsert(
              { store_id: m.storeId, channel: "instagram", direction: "out", external_id: sent.message_id, thread_id: m.senderId, body: st.ack_text, status: "done" },
              { onConflict: "store_id,external_id", ignoreDuplicates: true },
            );
          }
        }
      } catch (err) {
        console.error("auto ack failed", err);
      }

      await notifyStore(m.storeId, {
        title: `새 인스타 DM ${handle ?? ""}`.trim(),
        body: m.text.slice(0, 80),
        url: `/inbox/${m.messageId}`,
      });
    }
  });

  return new Response("ok");
}
