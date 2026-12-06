"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Draft } from "@/lib/extract";
import { confirmReservation, ignoreMessage, reExtract } from "../../actions";

type Menu = { id: string; name: string; left: number | null };
type Item = { menu_id: string | null; menu_name: string; quantity: number };

export function CardEditor({
  messageId,
  draft,
  menus,
  defaultName,
}: {
  messageId: string;
  draft: Draft | null;
  menus: Menu[];
  defaultName: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState(draft?.customer_name ?? "");
  const [contact, setContact] = useState(draft?.contact ?? "");
  const [date, setDate] = useState(draft?.pickup_date ?? "");
  const [time, setTime] = useState(draft?.pickup_time ?? "");
  const [memo, setMemo] = useState("");
  const [items, setItems] = useState<Item[]>(
    draft?.items.length
      ? draft.items.map((i) => ({ menu_id: i.menu_id, menu_name: i.menu_name, quantity: i.quantity }))
      : [{ menu_id: null, menu_name: "", quantity: 1 }],
  );

  const setItem = (idx: number, patch: Partial<Item>) =>
    setItems((xs) => xs.map((x, i) => (i === idx ? { ...x, ...patch } : x)));

  function pickMenu(idx: number, value: string) {
    const m = menus.find((x) => x.id === value);
    setItem(idx, m ? { menu_id: m.id, menu_name: m.name } : { menu_id: null });
  }

  function confirm() {
    setError(null);
    start(async () => {
      const res = await confirmReservation({
        messageId,
        customerName: name || defaultName,
        contact,
        pickupDate: date,
        pickupTime: time,
        items,
        memo,
      });
      if (res?.error) setError(res.error);
      else router.push("/inbox");
    });
  }

  const field = "w-full h-11 rounded-xl border border-line bg-white px-3 text-[15px] outline-none focus:border-plum";
  const empty = (v: string) => (v ? "" : "bg-warn-soft border-[#f0d58c]");

  return (
    <section aria-label="예약 카드" className="mx-4 mt-5 rounded-[20px] border-[1.5px] border-plum bg-white overflow-hidden">
      <div className="px-4 py-3 bg-plum-soft flex items-center gap-2">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-plum" aria-hidden="true">
          <path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z" />
        </svg>
        <span className="text-[13px] font-bold text-plum">
          {draft ? (draft.is_order ? "AI가 만든 예약 카드 초안" : "주문이 아닌 문의로 보여요") : "예약 카드 직접 만들기"}
        </span>
        <button
          type="button"
          onClick={() => start(() => reExtract(messageId))}
          className="ml-auto text-xs text-plum underline min-h-8"
        >
          다시 읽기
        </button>
      </div>

      <div className="p-4 space-y-3">
        {draft?.summary && <p className="text-xs text-muted">{draft.summary}</p>}

        <label className="block">
          <span className="text-xs text-muted">손님 이름</span>
          <input className={`${field} ${empty(name)}`} value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultName || "이름"} />
        </label>
        <div className="flex gap-2">
          <label className="flex-1">
            <span className="text-xs text-muted">픽업 날짜</span>
            <input type="date" className={`${field} ${empty(date)}`} value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="w-32">
            <span className="text-xs text-muted">시간</span>
            <input type="time" className={`${field} ${empty(time)}`} value={time} onChange={(e) => setTime(e.target.value)} />
          </label>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-xs text-muted">메뉴</legend>
          {items.map((it, idx) => {
            const left = it.menu_id ? menus.find((m) => m.id === it.menu_id)?.left : null;
            return (
              <div key={idx}>
                <div className="flex gap-2">
                  {menus.length > 0 ? (
                    <select
                      aria-label="메뉴 선택"
                      className={`${field} flex-1`}
                      value={it.menu_id ?? ""}
                      onChange={(e) => pickMenu(idx, e.target.value)}
                    >
                      <option value="">{it.menu_name ? `직접 입력: ${it.menu_name}` : "메뉴 선택"}</option>
                      {menus.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      aria-label="메뉴 이름"
                      className={`${field} flex-1`}
                      value={it.menu_name}
                      onChange={(e) => setItem(idx, { menu_name: e.target.value })}
                      placeholder="메뉴 이름"
                    />
                  )}
                  <input
                    aria-label="수량"
                    type="number"
                    min={1}
                    className={`${field} w-20 text-center`}
                    value={it.quantity}
                    onChange={(e) => setItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                  />
                  <button
                    type="button"
                    aria-label="메뉴 빼기"
                    onClick={() => setItems((xs) => xs.filter((_, i) => i !== idx))}
                    className="w-11 h-11 shrink-0 text-muted"
                  >
                    ✕
                  </button>
                </div>
                {left != null && date === draft?.pickup_date && (
                  <p className={`mt-1 text-xs ${left - it.quantity < 0 ? "text-red-700 font-bold" : "text-muted"}`}>
                    이날 남은 수량 {left}개 → 확정하면 {left - it.quantity}개
                  </p>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => setItems((xs) => [...xs, { menu_id: null, menu_name: "", quantity: 1 }])}
            className="text-sm text-plum font-medium min-h-9"
          >
            + 메뉴 추가
          </button>
        </fieldset>

        <label className="block">
          <span className="text-xs text-muted">연락처</span>
          <input
            className={`${field} ${empty(contact)}`}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="메시지에 없음 · 물어보기"
            inputMode="tel"
          />
        </label>
        <label className="block">
          <span className="text-xs text-muted">메모 (레터링, 초 개수 등)</span>
          <input className={field} value={memo} onChange={(e) => setMemo(e.target.value)} />
        </label>

        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={() => start(() => ignoreMessage(messageId))}
            className="flex-1 h-12 rounded-xl border border-[#d8d3c9] bg-white font-medium"
            disabled={pending}
          >
            넘기기
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={pending}
            className="flex-[2.2] h-12 rounded-xl bg-plum text-white font-bold disabled:opacity-60"
          >
            {pending ? "저장 중…" : "예약 확정"}
          </button>
        </div>
      </div>
    </section>
  );
}
