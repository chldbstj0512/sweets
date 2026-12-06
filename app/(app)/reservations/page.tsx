import { requireStore } from "@/lib/store";
import { addDays, formatPickup, todayKST } from "@/lib/time";
import { ChannelBadge } from "@/components/channel-badge";
import { DateStrip } from "@/components/date-strip";
import { setReservationStatus } from "../actions";

const STATUS_LABEL: Record<string, string> = {
  confirmed: "확정",
  paid: "입금 확인",
  picked_up: "픽업 완료",
  no_show: "노쇼",
  canceled: "취소",
};
const NEXT: Record<string, { status: string; label: string }[]> = {
  confirmed: [
    { status: "paid", label: "입금 확인" },
    { status: "canceled", label: "취소" },
  ],
  paid: [
    { status: "picked_up", label: "픽업 완료" },
    { status: "no_show", label: "노쇼" },
  ],
  picked_up: [{ status: "paid", label: "되돌리기" }],
  no_show: [{ status: "paid", label: "되돌리기" }],
  canceled: [{ status: "confirmed", label: "되돌리기" }],
};

type Res = {
  id: string;
  customer_name: string | null;
  customer_contact: string | null;
  channel: string | null;
  pickup_at: string | null;
  status: string;
  memo: string | null;
  reservation_items: { menu_name_raw: string; quantity: number }[];
};

export default async function ReservationsPage({ searchParams }: PageProps<"/reservations">) {
  const sp = await searchParams;
  const date = typeof sp.date === "string" ? sp.date : todayKST();
  const { supabase, store } = await requireStore();
  const { data } = await supabase
    .from("reservations")
    .select("id, customer_name, customer_contact, channel, pickup_at, status, memo, reservation_items(menu_name_raw, quantity)")
    .eq("store_id", store.id)
    .gte("pickup_at", `${date}T00:00:00+09:00`)
    .lt("pickup_at", `${addDays(date, 1)}T00:00:00+09:00`)
    .order("pickup_at");
  const rows = (data ?? []) as Res[];
  const active = rows.filter((r) => r.status !== "canceled");

  return (
    <main>
      <div className="px-5 pt-6">
        <h1 className="text-[26px] font-bold tracking-tight">예약</h1>
        <p className="text-sm text-muted mt-1">
          픽업 {active.length}건 · 입금 확인 {rows.filter((r) => r.status === "paid" || r.status === "picked_up").length}건
        </p>
      </div>
      <DateStrip basePath="/reservations" selected={date} />

      {rows.length === 0 ? (
        <p className="px-5 pt-10 text-sm text-muted text-center">이날 잡힌 예약이 없어요</p>
      ) : (
        <ul className="px-4 pt-4 space-y-2.5">
          {rows.map((r) => (
            <li key={r.id} className={`card px-4 py-3.5 ${r.status === "canceled" ? "opacity-50" : ""}`}>
              <div className="flex items-center gap-2">
                {r.channel && <ChannelBadge channel={r.channel} />}
                <span className="font-bold truncate">{r.customer_name ?? "손님"}</span>
                <span className="ml-auto text-xs font-medium text-muted shrink-0">{STATUS_LABEL[r.status]}</span>
              </div>
              <p className="text-sm mt-1.5">{formatPickup(r.pickup_at)}</p>
              <p className="text-sm text-[#3a3a3a] mt-1">
                {r.reservation_items.map((i) => `${i.menu_name_raw} × ${i.quantity}`).join(", ")}
              </p>
              {(r.customer_contact || r.memo) && (
                <p className="text-xs text-muted mt-1">{[r.customer_contact, r.memo].filter(Boolean).join(" · ")}</p>
              )}
              <div className="flex gap-2 mt-3">
                {NEXT[r.status]?.map((n) => (
                  <form key={n.status} action={setReservationStatus} className="flex-1">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={n.status} />
                    <button
                      className={`w-full h-10 rounded-xl text-sm font-medium ${
                        n.status === "paid" || n.status === "picked_up"
                          ? "bg-plum text-white"
                          : "border border-[#d8d3c9] bg-white"
                      }`}
                    >
                      {n.label}
                    </button>
                  </form>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
