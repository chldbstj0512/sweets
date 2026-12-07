import Link from "next/link";
import { requireStore } from "@/lib/store";
import { timeAgo } from "@/lib/time";
import { ChannelBadge } from "@/components/channel-badge";
import { AutoRefresh } from "@/components/auto-refresh";
import { quickConfirm } from "../actions";
import { addDays, todayKST, TZ } from "@/lib/time";
import type { Draft } from "@/lib/extract";

type Row = {
  id: string;
  channel: string;
  thread_id: string | null;
  sender_handle: string | null;
  body: string | null;
  received_at: string;
  status: string;
  draft: Draft | null;
};

export default async function InboxPage({ searchParams }: PageProps<"/inbox">) {
  const { channel } = await searchParams;
  const { supabase, store } = await requireStore();

  let q = supabase
    .from("messages")
    .select("id, channel, thread_id, sender_handle, body, received_at, status, draft")
    .eq("store_id", store.id)
    .eq("direction", "in")
    .order("received_at", { ascending: false })
    .limit(200);
  if (typeof channel === "string") q = q.eq("channel", channel);
  const { data } = await q;
  const rows = (data ?? []) as Row[];

  // 같은 손님(스레드)은 가장 최근 메시지 하나로 묶는다
  const seen = new Set<string>();
  const pending: Row[] = [];
  const done: Row[] = [];
  for (const r of rows) {
    const key = `${r.status === "new" || r.status === "drafted" ? "p" : "d"}:${r.thread_id ?? r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (r.status === "new" || r.status === "drafted") pending.push(r);
    else if (done.length < 10) done.push(r);
  }

  const today = todayKST();
  const { data: todays } = await supabase
    .from("reservations")
    .select("customer_name, pickup_at")
    .eq("store_id", store.id)
    .in("status", ["confirmed", "paid"])
    .gte("pickup_at", new Date().toISOString())
    .lt("pickup_at", `${addDays(today, 1)}T00:00:00+09:00`)
    .order("pickup_at");
  const nextP = todays?.[0];
  const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const dayLabel = (d: string | null) => {
    if (!d) return null;
    const dt = new Date(`${d}T12:00:00+09:00`);
    return `${Number(d.slice(5, 7))}/${Number(d.slice(8))}(${new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, weekday: "short" }).format(dt)})`;
  };

  const counts = rows.reduce<Record<string, number>>((acc, r) => {
    if (r.status === "new" || r.status === "drafted") acc[r.channel] = (acc[r.channel] ?? 0) + 1;
    return acc;
  }, {});

  const filters = [
    { key: undefined, label: "전체" },
    { key: "instagram", label: `인스타${counts.instagram ? ` ${counts.instagram}` : ""}` },
    { key: "kakao", label: `카카오${counts.kakao ? ` ${counts.kakao}` : ""}` },
    { key: "naver", label: `네이버${counts.naver ? ` ${counts.naver}` : ""}` },
  ];

  return (
    <main>
      <AutoRefresh />
      {todays && todays.length > 0 && (
        <div className="h-9 bg-ink text-white text-xs flex items-center justify-center gap-1">
          오늘 남은 픽업 <b>{todays.length}건</b>
          {nextP?.pickup_at && (
            <>
              {" "}· 다음 <b>{hm(nextP.pickup_at)} {nextP.customer_name ?? ""}</b>
            </>
          )}
        </div>
      )}
      <header className="px-5 pt-5 flex items-baseline gap-2">
        <span className="wordmark text-[26px]">sweets</span>
        <span className="text-sm text-muted">{store.name}</span>
      </header>
      <div className="px-5 pt-3">
        <h1 className="title text-[26px]">인박스</h1>
        <p className="text-sm text-muted mt-1">
          {pending.length ? `새 주문 ${pending.length}건이 확인을 기다려요` : "확인할 주문이 없어요"}
        </p>
      </div>

      {!store.ig_user_id && (
        <Link href="/settings" className="card mx-4 mt-4 p-4 block border-plum">
          <p className="text-sm font-bold">인스타 계정을 연결해 주세요</p>
          <p className="text-xs text-muted mt-1">연결하면 DM 주문이 여기로 바로 들어와요 →</p>
        </Link>
      )}

      <div className="flex gap-2 px-5 pt-4 overflow-x-auto">
        {filters.map((f) => {
          const active = (channel ?? undefined) === f.key;
          return (
            <Link
              key={f.label}
              href={f.key ? `/inbox?channel=${f.key}` : "/inbox"}
              className={`h-9 px-3.5 rounded-full text-[13px] font-medium flex items-center whitespace-nowrap ${
                active ? "bg-ink text-white" : "bg-white border border-line"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </div>

      <h2 className="label px-5 pt-5">확인 필요 {pending.length}</h2>
      <ul className="px-4 pt-2 grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {pending.map((m) => {
          const d = m.status === "drafted" ? m.draft : null;
          const ready = !!(d?.pickup_date && d.items.length);
          return (
            <li key={m.id} className={`card px-4 py-3.5 ${d ? "border-rose-soft" : ""}`}>
              <div className="flex items-center gap-2">
                <ChannelBadge channel={m.channel} />
                <Link href={`/inbox/${m.id}`} className="text-sm font-bold truncate">
                  {m.sender_handle ?? "손님"}
                </Link>
                <span className="ml-auto text-xs text-muted shrink-0">{timeAgo(m.received_at)}</span>
              </div>
              {d ? (
                <div className="mt-2.5 rounded-xl bg-blush px-3 py-2.5 text-sm leading-relaxed">
                  <p>
                    <b>{d.customer_name ?? "이름 없음"}</b>
                    {d.pickup_date && ` · ${dayLabel(d.pickup_date)} ${d.pickup_time ?? ""}`}
                  </p>
                  {d.items.map((i, k) => (
                    <p key={k}>
                      {i.menu_name} ×{i.quantity}
                    </p>
                  ))}
                  {d.contact && <p className="text-[#555]">{d.contact}</p>}
                  {d.missing.length > 0 && <p className="text-plum text-xs mt-0.5">{d.missing.join(" · ")} 없음</p>}
                </div>
              ) : (
                <p className="mt-2 text-[13px] leading-relaxed text-[#3a3a3a] line-clamp-2">{m.body}</p>
              )}
              {d ? (
                <div className="flex gap-2 mt-2.5">
                  <Link href={`/inbox/${m.id}`} className="flex-1 h-10 btn2 text-[13px] flex items-center justify-center">
                    대화·수정
                  </Link>
                  {ready ? (
                    <form action={quickConfirm} className="flex-[1.6]">
                      <input type="hidden" name="id" value={m.id} />
                      <button className="w-full h-10 btn text-[13px]">확정</button>
                    </form>
                  ) : (
                    <Link href={`/inbox/${m.id}`} className="flex-[1.6] h-10 btn text-[13px] flex items-center justify-center">
                      빈 칸 채우고 확정
                    </Link>
                  )}
                </div>
              ) : (
                <Link href={`/inbox/${m.id}`} className="mt-2 block text-xs text-muted">
                  {m.draft ? "문의 · 대화 보기 →" : "읽는 중…"}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {done.length > 0 && (
        <>
          <h2 className="label px-5 pt-6">처리 완료</h2>
          <ul className="px-4 pt-2 space-y-2">
            {done.map((m) => (
              <li key={m.id}>
                <Link href={`/inbox/${m.id}`} className="card flex items-center gap-2 px-4 py-3">
                  <ChannelBadge channel={m.channel} />
                  <span className="text-[13px] truncate">
                    {m.sender_handle ?? "손님"} · {m.body}
                  </span>
                  <span className="ml-auto text-xs text-muted shrink-0">
                    {m.status === "done" ? "확정" : "넘김"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
