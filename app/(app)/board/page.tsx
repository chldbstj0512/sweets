import { requireStore } from "@/lib/store";
import { addDays, todayKST } from "@/lib/time";
import { DateStrip } from "@/components/date-strip";

export default async function BoardPage({ searchParams }: PageProps<"/board">) {
  const sp = await searchParams;
  const date = typeof sp.date === "string" ? sp.date : todayKST();
  const { supabase, store } = await requireStore();

  const [{ data: reservations }, { data: menus }] = await Promise.all([
    supabase
      .from("reservations")
      .select("id, status, reservation_items(menu_id, menu_name_raw, quantity)")
      .eq("store_id", store.id)
      .gte("pickup_at", `${date}T00:00:00+09:00`)
      .lt("pickup_at", `${addDays(date, 1)}T00:00:00+09:00`)
      .not("status", "in", "(canceled,no_show)"),
    supabase.from("menus").select("id, name, daily_limit").eq("store_id", store.id),
  ]);

  // 메뉴별 합계 (등록된 메뉴는 id로, 아니면 손님이 쓴 이름으로)
  const totals = new Map<string, { name: string; qty: number; limit: number | null }>();
  for (const r of reservations ?? []) {
    for (const i of r.reservation_items as { menu_id: string | null; menu_name_raw: string; quantity: number }[]) {
      const menu = i.menu_id ? menus?.find((m) => m.id === i.menu_id) : undefined;
      const key = menu?.id ?? `raw:${i.menu_name_raw}`;
      const cur = totals.get(key) ?? { name: menu?.name ?? i.menu_name_raw, qty: 0, limit: menu?.daily_limit ?? null };
      cur.qty += i.quantity;
      totals.set(key, cur);
    }
  }
  const list = [...totals.values()].sort((a, b) => b.qty - a.qty);
  const paid = (reservations ?? []).filter((r) => r.status === "paid" || r.status === "picked_up").length;

  return (
    <main>
      <div className="px-5 pt-6">
        <h1 className="text-[26px] font-bold tracking-tight">생산 보드</h1>
        <p className="text-sm text-muted mt-1">확정된 예약만 합산돼요</p>
      </div>
      <DateStrip basePath="/board" selected={date} />

      <div className="flex gap-2.5 px-4 pt-4">
        <div className="card flex-1 px-3.5 py-3">
          <div className="text-xs text-muted">픽업 예약</div>
          <div className="text-[22px] font-bold">
            {reservations?.length ?? 0}
            <span className="text-[13px] font-medium"> 건</span>
          </div>
        </div>
        <div className="card flex-1 px-3.5 py-3">
          <div className="text-xs text-muted">입금 확인</div>
          <div className="text-[22px] font-bold">
            {paid}
            <span className="text-[13px] font-medium"> / {reservations?.length ?? 0}</span>
          </div>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="px-5 pt-10 text-sm text-muted text-center">이날 만들 메뉴가 없어요</p>
      ) : (
        <ul className="card mx-4 mt-4 px-4 py-1">
          {list.map((m, idx) => {
            const full = m.limit != null && m.qty >= m.limit;
            const pct = m.limit ? Math.min(100, Math.round((m.qty / m.limit) * 100)) : 100;
            return (
              <li key={m.name} className={`py-3.5 ${idx < list.length - 1 ? "border-b border-[#f0ece4]" : ""}`}>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{m.name}</span>
                  {full && <span className="text-[11px] font-bold text-white bg-ink rounded-md px-1.5 py-0.5">마감</span>}
                  <span className="ml-auto text-sm font-bold">
                    {m.qty}
                    {m.limit != null && <span className="font-normal text-muted"> / {m.limit}</span>}
                  </span>
                </div>
                {m.limit != null && (
                  <>
                    <div className="h-1.5 rounded bg-[#efeae2] mt-2" role="img" aria-label={`${m.limit}개 중 ${m.qty}개 예약`}>
                      <div className={`h-1.5 rounded ${full ? "bg-ink" : "bg-plum"}`} style={{ width: `${pct}%` }} />
                    </div>
                    {!full && <p className="text-xs text-muted mt-1.5">남은 수량 {m.limit - m.qty}개</p>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
