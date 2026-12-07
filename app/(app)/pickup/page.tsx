import Link from "next/link";
import { requireStore } from "@/lib/store";
import { addDays, formatDayLabel, todayKST, TZ } from "@/lib/time";
import { setReservationStatus } from "../actions";

type Res = {
  id: string;
  customer_name: string | null;
  customer_contact: string | null;
  channel: string | null;
  pickup_at: string | null;
  status: string;
  memo: string | null;
  reservation_items: { menu_id: string | null; menu_name_raw: string; quantity: number }[];
  customers: { ig_handle: string | null } | null;
};

const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const hour = (iso: string) => Number(hm(iso).slice(0, 2));
const items = (r: Res) => r.reservation_items.map((i) => `${i.menu_name_raw} ×${i.quantity}`).join(" · ");
const PAID = ["paid", "picked_up"];

function Chip({ r }: { r: Res }) {
  if (r.status === "picked_up") return <span className="chip bg-[#eee] text-[#555]">픽업 완료</span>;
  if (r.status === "no_show") return <span className="chip bg-[#eee] text-[#555]">노쇼</span>;
  if (r.status === "paid") return <span className="chip bg-[#e3f4ea] text-ok">입금</span>;
  return <span className="chip bg-warn-soft text-warn">미입금</span>;
}

function Card({ r, next }: { r: Res; next?: boolean }) {
  return (
    <div className={`card px-3 py-2.5 ${next ? "border-2 border-plum bg-[#fbf6f9]" : ""}`}>
      <div className="flex items-center gap-1.5">
        <b className="text-sm">
          {r.pickup_at ? hm(r.pickup_at) : "--:--"} {r.customer_name ?? "손님"}
        </b>
        {r.channel && <span className={`chip badge-${r.channel}`}>{r.channel === "instagram" ? "인스타" : r.channel === "naver" ? "네이버" : "카카오"}</span>}
        {r.customers?.ig_handle && <span className="text-[11px] text-muted">{r.customers.ig_handle}</span>}
        <span className="ml-auto">
          <Chip r={r} />
        </span>
      </div>
      <p className="text-xs mt-1">{items(r)}</p>
      {r.status === "confirmed" || r.status === "paid" ? (
        <div className="flex gap-1.5 mt-2">
          {r.status === "confirmed" && <StatusBtn id={r.id} status="paid" label="입금 확인" />}
          <StatusBtn id={r.id} status="picked_up" label="픽업 완료" primary />
          <StatusBtn id={r.id} status="no_show" label="노쇼" />
        </div>
      ) : null}
    </div>
  );
}

function StatusBtn({ id, status, label, primary }: { id: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setReservationStatus} className="flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={`w-full h-9 text-xs ${primary ? "btn" : "btn2"}`}>{label}</button>
    </form>
  );
}

export default async function PickupPage({ searchParams }: PageProps<"/pickup">) {
  const sp = await searchParams;
  const today = todayKST();
  const date = typeof sp.date === "string" ? sp.date : today;
  const view = sp.view === "qty" ? "qty" : "time";
  const { supabase, store } = await requireStore();

  const weekEnd = addDays(today, 7);
  const [{ data }, { data: week }, { data: menus }] = await Promise.all([
    supabase
      .from("reservations")
      .select("id, customer_name, customer_contact, channel, pickup_at, status, memo, reservation_items(menu_id, menu_name_raw, quantity), customers(ig_handle)")
      .eq("store_id", store.id)
      .gte("pickup_at", `${date}T00:00:00+09:00`)
      .lt("pickup_at", `${addDays(date, 1)}T00:00:00+09:00`)
      .neq("status", "canceled")
      .order("pickup_at"),
    supabase
      .from("reservations")
      .select("pickup_at")
      .eq("store_id", store.id)
      .gte("pickup_at", `${today}T00:00:00+09:00`)
      .lt("pickup_at", `${weekEnd}T00:00:00+09:00`)
      .not("status", "in", "(canceled,no_show)"),
    supabase.from("menus").select("id, name, daily_limit").eq("store_id", store.id),
  ]);
  const rows = (data ?? []) as unknown as Res[];
  const perDay: Record<string, number> = {};
  for (const w of week ?? []) {
    if (!w.pickup_at) continue;
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(w.pickup_at));
    perDay[d] = (perDay[d] ?? 0) + 1;
  }

  const now = Date.now();
  const done = rows.filter((r) => r.status === "picked_up" || r.status === "no_show");
  const open = rows.filter((r) => !done.includes(r));
  const unpaid = open.filter((r) => !PAID.includes(r.status));
  const next = date === today ? open.find((r) => r.pickup_at && new Date(r.pickup_at).getTime() >= now - 30 * 60000) : open[0];

  // 메뉴별 수량 (노쇼 제외)
  const qty = new Map<string, { name: string; q: number; limit: number | null }>();
  for (const r of rows.filter((x) => x.status !== "no_show")) {
    for (const i of r.reservation_items) {
      const m = i.menu_id ? menus?.find((x) => x.id === i.menu_id) : undefined;
      const k = m?.id ?? `raw:${i.menu_name_raw}`;
      const cur = qty.get(k) ?? { name: m?.name ?? i.menu_name_raw, q: 0, limit: m?.daily_limit ?? null };
      cur.q += i.quantity;
      qty.set(k, cur);
    }
  }
  const qtyList = [...qty.values()];

  const hours = [...new Set(open.map((r) => (r.pickup_at ? hour(r.pickup_at) : -1)))];
  const nowHour = Number(hm(new Date().toISOString()).slice(0, 2));
  const dLabel = formatDayLabel(date);

  const qtyPanel = (
    <div className="card px-4 py-1">
      {qtyList.length === 0 && <p className="py-4 text-sm text-muted">이날 예약된 메뉴가 없어요</p>}
      {qtyList.map((m) => {
        const full = m.limit != null && m.q >= m.limit;
        return (
          <div key={m.name} className="py-3 border-b border-line last:border-0">
            <div className="flex items-center gap-1.5 text-sm">
              <b>{m.name}</b>
              {full && <span className="chip bg-ink text-white">마감</span>}
              <span className="ml-auto">
                <b>{m.q}</b>
                {m.limit != null && <span className="text-muted"> / {m.limit}</span>}
              </span>
            </div>
            {m.limit != null && (
              <>
                <div className="h-1.5 rounded bg-line mt-1.5">
                  <div className={`h-1.5 rounded ${full ? "bg-ink" : "bg-plum"}`} style={{ width: `${Math.min(100, (m.q / m.limit) * 100)}%` }} />
                </div>
                {!full && <p className="text-xs text-muted mt-1">남은 수량 {m.limit - m.q}개</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );

  const nextCard = next ? (
    <div className="rounded-2xl border-2 border-plum p-4">
      <div className="flex items-center">
        <span className="label text-plum">다음 픽업</span>
        <span className="ml-auto">
          <Chip r={next} />
        </span>
      </div>
      <p className="text-2xl font-bold mt-1">
        {next.pickup_at ? hm(next.pickup_at) : ""} {next.customer_name ?? "손님"}
      </p>
      {next.customers?.ig_handle && <p className="text-sm text-[#3a3a3a]">{next.customers.ig_handle}</p>}
      <p className="text-sm mt-2 leading-relaxed">{items(next)}</p>
      {(next.customer_contact || next.memo) && <p className="text-xs text-muted mt-1.5">{[next.customer_contact, next.memo].filter(Boolean).join(" · ")}</p>}
      <div className="flex gap-2 mt-3">
        <StatusBtn id={next.id} status="no_show" label="노쇼" />
        <div className="flex-[2]">
          <StatusBtn id={next.id} status="picked_up" label="픽업 완료" primary />
        </div>
      </div>
    </div>
  ) : null;

  return (
    <main className="px-4 md:px-6 pt-5 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="title text-[22px] md:text-2xl mr-auto">
          {Number(date.slice(5, 7))}월 {dLabel.day}일 ({dLabel.weekday}) 픽업
        </h1>
        <span className="card px-2.5 py-1 text-xs">전체 <b>{rows.length}</b></span>
        <span className="card px-2.5 py-1 text-xs">완료 <b>{done.length}</b></span>
        <span className="card px-2.5 py-1 text-xs">남음 <b>{open.length}</b></span>
        {unpaid.length > 0 && <span className="rounded-lg bg-warn-soft text-warn px-2.5 py-1 text-xs">미입금 <b>{unpaid.length}</b></span>}
      </div>

      <div className="flex gap-1.5 mt-3 overflow-x-auto">
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
          const l = formatDayLabel(d);
          const active = d === date;
          return (
            <Link key={d} href={`/pickup?date=${d}&view=${view}`} className={`min-w-14 md:min-w-20 h-14 rounded-xl flex flex-col items-center justify-center ${active ? "bg-plum text-white" : "card"}`}>
              <span className={`text-[10px] ${active ? "text-plum-soft" : "text-muted"}`}>{d === today ? "오늘" : `${l.weekday} ${l.day}`}</span>
              <span className="text-sm font-bold">{perDay[d] ?? 0}건</span>
            </Link>
          );
        })}
      </div>

      <div className="md:hidden flex mt-3 bg-line rounded-xl p-1">
        <Link href={`/pickup?date=${date}`} className={`flex-1 h-9 rounded-lg text-sm font-bold flex items-center justify-center ${view === "time" ? "bg-white" : ""}`}>시간대별</Link>
        <Link href={`/pickup?date=${date}&view=qty`} className={`flex-1 h-9 rounded-lg text-sm font-bold flex items-center justify-center ${view === "qty" ? "bg-white" : ""}`}>수량 관리</Link>
      </div>

      <div className="md:grid md:grid-cols-[1fr_320px] md:gap-6 mt-3">
        <section aria-label="시간대별 픽업" className={view === "qty" ? "hidden md:block" : ""}>
          <div className="md:hidden mb-3">{nextCard}</div>
          {done.length > 0 && (
            <details className="mb-2">
              <summary className="cursor-pointer list-none rounded-xl bg-soft px-3 py-2 text-xs text-[#555]">
                픽업 완료 {done.length}건 <span className="float-right">펼치기 ▾</span>
              </summary>
              <div className="grid gap-1.5 mt-1.5 opacity-60">
                {done.map((r) => (
                  <Card key={r.id} r={r} />
                ))}
              </div>
            </details>
          )}
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted">이날 잡힌 픽업이 없어요</p>}
          {hours.map((h) => (
            <div key={h}>
              {date === today && h > nowHour && hours.indexOf(h) === hours.findIndex((x) => x > nowHour) && (
                <div className="flex items-center gap-2 my-2">
                  <span className="text-[11px] font-bold text-white bg-plum rounded-md px-1.5 py-0.5">지금 {hm(new Date().toISOString())}</span>
                  <span className="flex-1 h-0.5 bg-plum" />
                </div>
              )}
              <div className="md:flex md:gap-4 py-2 md:border-t md:border-line">
                <div className={`title text-sm md:text-[15px] md:w-14 md:pt-2 mb-1.5 ${date === today && h < nowHour ? "text-[#9a948a]" : ""}`}>{h >= 0 ? `${h}시` : "시간 미정"}</div>
                <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-3 md:flex-1">
                  {open
                    .filter((r) => (r.pickup_at ? hour(r.pickup_at) : -1) === h)
                    .map((r) => (
                      <Card key={r.id} r={r} next={r.id === next?.id} />
                    ))}
                </div>
              </div>
            </div>
          ))}
        </section>

        <section aria-label="수량 관리" className={view === "qty" ? "md:hidden" : "hidden"}>
          {qtyPanel}
          <p className="text-xs text-muted mt-2">확정된 예약 기준 · 하루 수량은 메뉴에서 바꿀 수 있어요</p>
        </section>

        <aside className="hidden md:flex flex-col gap-3">
          {nextCard}
          <div>
            <p className="label mb-1.5">수량 관리</p>
            {qtyPanel}
          </div>
          {unpaid.length > 0 && (
            <div className="rounded-2xl bg-warn-soft text-warn text-sm p-4 leading-relaxed">
              미입금 {unpaid.length}건 · {unpaid.map((r) => `${r.customer_name ?? "손님"} ${r.pickup_at ? hm(r.pickup_at) : ""}`).join(", ")}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
