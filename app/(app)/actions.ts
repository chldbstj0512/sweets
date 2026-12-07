"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStore } from "@/lib/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendText } from "@/lib/instagram";
import { extractDraft } from "@/lib/extract";
import { toPickupISO } from "@/lib/time";

type ItemInput = { menu_id: string | null; menu_name: string; quantity: number };

// 예약 카드 확정: 예약 + 메뉴 행을 만들고, 같은 손님의 대기 메시지를 처리 완료로 바꾼다
export async function confirmReservation(input: {
  messageId: string;
  customerName: string;
  contact: string;
  pickupDate: string;
  pickupTime: string;
  items: ItemInput[];
  memo?: string;
}) {
  const { supabase, store } = await requireStore();
  const items = input.items.filter((i) => i.menu_name.trim() && i.quantity > 0);
  if (!items.length) return { error: "메뉴를 하나 이상 넣어주세요" };
  if (!input.pickupDate) return { error: "픽업 날짜를 넣어주세요" };

  const { data: msg } = await supabase
    .from("messages")
    .select("id, channel, thread_id, sender_handle")
    .eq("id", input.messageId)
    .single();
  if (!msg) return { error: "메시지를 찾을 수 없어요" };

  // 단골 표시용 손님 기록 (인스타 손님은 IGSID로 묶는다)
  let customerId: string | null = null;
  if (msg.thread_id) {
    const { data: existing } = await supabase
      .from("customers")
      .select("id, order_count")
      .eq("store_id", store.id)
      .eq("ig_user_id", msg.thread_id)
      .maybeSingle();
    if (existing) {
      customerId = existing.id;
      await supabase
        .from("customers")
        .update({
          order_count: existing.order_count + 1,
          name: input.customerName || undefined,
          phone: input.contact || undefined,
        })
        .eq("id", existing.id);
    } else {
      const { data: created } = await supabase
        .from("customers")
        .insert({
          store_id: store.id,
          ig_user_id: msg.thread_id,
          ig_handle: msg.sender_handle,
          name: input.customerName || null,
          phone: input.contact || null,
          order_count: 1,
        })
        .select("id")
        .single();
      customerId = created?.id ?? null;
    }
  }

  const { data: reservation, error } = await supabase
    .from("reservations")
    .insert({
      store_id: store.id,
      message_id: msg.id,
      customer_id: customerId,
      customer_name: input.customerName || msg.sender_handle,
      customer_contact: input.contact || null,
      channel: msg.channel,
      pickup_at: toPickupISO(input.pickupDate, input.pickupTime || null),
      status: "confirmed",
      memo: input.memo || null,
    })
    .select("id")
    .single();
  if (error || !reservation) return { error: "예약 저장에 실패했어요" };

  await supabase.from("reservation_items").insert(
    items.map((i) => ({
      reservation_id: reservation.id,
      menu_id: i.menu_id,
      menu_name_raw: i.menu_name,
      quantity: i.quantity,
    })),
  );

  await supabase
    .from("messages")
    .update({ status: "done", seen_at: new Date().toISOString() })
    .eq("store_id", store.id)
    .eq("thread_id", msg.thread_id)
    .in("status", ["new", "drafted"]);

  // 자동 답장: 확정 안내 + 입금 계좌
  const st = store as typeof store & { auto_confirm?: boolean; confirm_text?: string; bank_account?: string | null };
  if (st.auto_confirm && msg.channel === "instagram" && msg.thread_id) {
    const text = [st.confirm_text, st.bank_account ? `입금 계좌: ${st.bank_account}` : null].filter(Boolean).join("\n");
    await sendIgText(store.id, msg.thread_id, text).catch(() => null);
  }

  revalidatePath("/inbox");
  revalidatePath("/pickup");
  return { ok: true, reservationId: reservation.id };
}

export async function ignoreMessage(messageId: string) {
  const { supabase, store } = await requireStore();
  const { data: msg } = await supabase.from("messages").select("thread_id").eq("id", messageId).single();
  await supabase
    .from("messages")
    .update({ status: "ignored", seen_at: new Date().toISOString() })
    .eq("store_id", store.id)
    .eq("thread_id", msg?.thread_id ?? "")
    .in("status", ["new", "drafted"]);
  revalidatePath("/inbox");
  redirect("/inbox");
}

// 인박스에서 바로 인스타 DM 답장
export async function sendReply(messageId: string, text: string) {
  const body = text.trim();
  if (!body) return { error: "답장을 입력해 주세요" };
  const { supabase, store } = await requireStore();

  // RLS로 내 가게 메시지인지 먼저 확인
  const { data: msg } = await supabase
    .from("messages")
    .select("id, channel, thread_id")
    .eq("id", messageId)
    .single();
  if (!msg || msg.channel !== "instagram" || !msg.thread_id) {
    return { error: "이 메시지에는 스위츠에서 답장할 수 없어요" };
  }

  const admin = createAdminClient();
  const { data: secret } = await admin
    .from("store_secrets")
    .select("ig_access_token")
    .eq("store_id", store.id)
    .maybeSingle();
  if (!secret?.ig_access_token) return { error: "설정에서 인스타 계정을 먼저 연결해 주세요" };

  try {
    const sent = await sendText(secret.ig_access_token, msg.thread_id, body);
    // 웹훅 에코와 중복되지 않도록 같은 message_id로 저장
    await admin.from("messages").upsert(
      {
        store_id: store.id,
        channel: "instagram",
        direction: "out",
        external_id: sent.message_id,
        thread_id: msg.thread_id,
        body,
        status: "done",
      },
      { onConflict: "store_id,external_id", ignoreDuplicates: true },
    );
  } catch (err) {
    const m = err instanceof Error ? err.message : "";
    if (m.includes("outside of allowed window") || m.includes("24")) {
      return { error: "손님 마지막 메시지 후 24시간이 지나 답장할 수 없어요" };
    }
    return { error: `전송 실패: ${m}` };
  }
  revalidatePath(`/inbox/${messageId}`);
  return { ok: true };
}

// 메뉴를 새로 등록한 뒤 등에 초안을 다시 뽑을 때
export async function reExtract(messageId: string) {
  const { supabase, store } = await requireStore();
  const { data: msg } = await supabase.from("messages").select("thread_id, body").eq("id", messageId).single();
  if (!msg) return;
  const [{ data: recent }, { data: menus }] = await Promise.all([
    supabase
      .from("messages")
      .select("body")
      .eq("thread_id", msg.thread_id)
      .eq("direction", "in")
      .in("status", ["new", "drafted"])
      .order("received_at", { ascending: true }),
    supabase.from("menus").select("id, name").eq("store_id", store.id).eq("active", true),
  ]);
  const text = (recent ?? []).map((r) => r.body).join("\n") || msg.body || "";
  const draft = await extractDraft(text, menus ?? []);
  await supabase
    .from("messages")
    .update({ draft, status: draft.is_order ? "drafted" : "new" })
    .eq("id", messageId);
  revalidatePath(`/inbox/${messageId}`);
}

const STATUSES = ["confirmed", "paid", "picked_up", "no_show", "canceled"] as const;
export async function setReservationStatus(formData: FormData) {
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!STATUSES.includes(status as (typeof STATUSES)[number])) return;
  const { supabase } = await requireStore();
  await supabase.from("reservations").update({ status }).eq("id", id);
  revalidatePath("/pickup");
}

export async function saveMenu(formData: FormData) {
  const { supabase, store } = await requireStore();
  const id = formData.get("id") ? String(formData.get("id")) : null;
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  const num = (k: string) => {
    const v = String(formData.get(k) ?? "").replace(/[^0-9]/g, "");
    return v ? Number(v) : null;
  };
  const row = { store_id: store.id, name, price: num("price"), daily_limit: num("daily_limit") };
  if (id) await supabase.from("menus").update(row).eq("id", id);
  else await supabase.from("menus").insert(row);
  revalidatePath("/menu");
}

export async function toggleMenu(formData: FormData) {
  const { supabase } = await requireStore();
  await supabase
    .from("menus")
    .update({ active: formData.get("active") === "true" })
    .eq("id", String(formData.get("id")));
  revalidatePath("/menu");
}

export async function saveStoreName(formData: FormData) {
  const { supabase, store } = await requireStore();
  const name = String(formData.get("name") ?? "").trim();
  if (name) await supabase.from("stores").update({ name }).eq("id", store.id);
  revalidatePath("/settings");
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const { supabase, store } = await requireStore();
  await supabase.from("push_subscriptions").upsert(
    { store_id: store.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    { onConflict: "endpoint" },
  );
  return { ok: true };
}

export async function signOut() {
  const { supabase } = await requireStore();
  await supabase.auth.signOut();
  redirect("/login");
}

// 서버 전용: 가게 토큰으로 인스타 DM 보내고 기록
async function sendIgText(storeId: string, threadId: string, body: string) {
  const admin = createAdminClient();
  const { data: secret } = await admin.from("store_secrets").select("ig_access_token").eq("store_id", storeId).maybeSingle();
  if (!secret?.ig_access_token) throw new Error("no token");
  const sent = await sendText(secret.ig_access_token, threadId, body);
  await admin.from("messages").upsert(
    { store_id: storeId, channel: "instagram", direction: "out", external_id: sent.message_id, thread_id: threadId, body, status: "done" },
    { onConflict: "store_id,external_id", ignoreDuplicates: true },
  );
}

// 인박스에서 바로 확정: AI가 뽑은 초안 그대로 예약으로
export async function quickConfirm(formData: FormData) {
  const messageId = String(formData.get("id"));
  const { supabase } = await requireStore();
  const { data: msg } = await supabase.from("messages").select("draft, sender_handle").eq("id", messageId).single();
  const d = msg?.draft as import("@/lib/extract").Draft | null;
  if (!d?.pickup_date || !d.items.length) redirect(`/inbox/${messageId}`);
  await confirmReservation({
    messageId,
    customerName: d!.customer_name ?? msg?.sender_handle ?? "",
    contact: d!.contact ?? "",
    pickupDate: d!.pickup_date!,
    pickupTime: d!.pickup_time ?? "",
    items: d!.items,
  });
}

export async function saveAutoReply(formData: FormData) {
  const { supabase, store } = await requireStore();
  await supabase
    .from("stores")
    .update({
      auto_ack: formData.get("auto_ack") === "on",
      auto_confirm: formData.get("auto_confirm") === "on",
      auto_remind: formData.get("auto_remind") === "on",
      bank_account: String(formData.get("bank_account") ?? "").trim() || null,
      ack_text: String(formData.get("ack_text") ?? "").trim() || undefined,
      confirm_text: String(formData.get("confirm_text") ?? "").trim() || undefined,
    })
    .eq("id", store.id);
  revalidatePath("/settings");
}
