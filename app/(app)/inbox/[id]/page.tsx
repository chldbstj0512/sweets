import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStore } from "@/lib/store";
import { addDays, replyWindowLeft } from "@/lib/time";
import { ChannelBadge } from "@/components/channel-badge";
import { AutoRefresh } from "@/components/auto-refresh";
import type { Draft } from "@/lib/extract";
import { CardEditor } from "./card-editor";
import { ReplyBox } from "./reply-box";

export default async function MessagePage({ params }: PageProps<"/inbox/[id]">) {
  const { id } = await params;
  const { supabase, store } = await requireStore();

  const { data: msg } = await supabase
    .from("messages")
    .select("id, channel, thread_id, sender_handle, body, received_at, status, draft")
    .eq("id", id)
    .maybeSingle();
  if (!msg) notFound();

  const [{ data: thread }, { data: menus }, { data: reservation }] = await Promise.all([
    supabase
      .from("messages")
      .select("id, direction, body, received_at")
      .eq("store_id", store.id)
      .eq("thread_id", msg.thread_id ?? "")
      .order("received_at", { ascending: true })
      .limit(50),
    supabase.from("menus").select("id, name, daily_limit").eq("store_id", store.id).eq("active", true).order("name"),
    supabase
      .from("reservations")
      .select("id")
      .eq("message_id", msg.id)
      .maybeSingle(),
  ]);

  const draft = msg.draft as Draft | null;

  // 초안의 픽업 날짜에 이미 잡힌 메뉴별 수량 (한정 수량 대비 남은 수량 표시용)
  const used: Record<string, number> = {};
  if (draft?.pickup_date) {
    const { data: rows } = await supabase
      .from("reservation_items")
      .select("menu_id, quantity, reservations!inner(store_id, pickup_at, status)")
      .eq("reservations.store_id", store.id)
      .gte("reservations.pickup_at", `${draft.pickup_date}T00:00:00+09:00`)
      .lt("reservations.pickup_at", `${addDays(draft.pickup_date, 1)}T00:00:00+09:00`)
      .not("reservations.status", "in", "(canceled,no_show)");
    for (const r of rows ?? []) {
      if (r.menu_id) used[r.menu_id] = (used[r.menu_id] ?? 0) + r.quantity;
    }
  }

  const messages = thread?.length ? thread : [{ id: msg.id, direction: "in", body: msg.body, received_at: msg.received_at }];
  const lastInbound = [...messages].reverse().find((m) => m.direction === "in")?.received_at ?? null;

  return (
    <main className="pb-72">
      <AutoRefresh ms={20000} />
      <header className="h-14 px-2 flex items-center gap-1 bg-white border-b border-line sticky top-0 z-10">
        <Link href="/inbox" aria-label="인박스로 돌아가기" className="w-11 h-11 flex items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <ChannelBadge channel={msg.channel} />
        <span className="ml-1.5 font-bold truncate">{msg.sender_handle ?? "손님"}</span>
      </header>

      <section aria-label="대화" className="px-4 pt-4 space-y-2">
        {messages.map((m) =>
          m.direction === "in" ? (
            <div key={m.id} className="max-w-[85%] bg-white border border-line rounded-[4px_16px_16px_16px] px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap">
              {m.body}
            </div>
          ) : (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[80%] bg-plum text-white rounded-[16px_4px_16px_16px] px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap">
                {m.body}
              </div>
            </div>
          ),
        )}
      </section>

      {reservation ? (
        <div className="card mx-4 mt-5 p-4 text-sm">
          이 주문은 예약으로 확정됐어요.{" "}
          <Link href="/reservations" className="text-plum font-bold underline">
            예약 보기
          </Link>
        </div>
      ) : (
        <CardEditor
          messageId={msg.id}
          draft={draft}
          menus={(menus ?? []).map((m) => ({
            id: m.id,
            name: m.name,
            left: m.daily_limit != null ? m.daily_limit - (used[m.id] ?? 0) : null,
          }))}
          defaultName={msg.sender_handle ?? ""}
        />
      )}

      {msg.channel === "instagram" && (
        <ReplyBox
          messageId={msg.id}
          windowLeft={replyWindowLeft(lastInbound)}
          customerName={draft?.customer_name ?? null}
        />
      )}
    </main>
  );
}
