"use client";

import { useState, useTransition } from "react";
import { sendReply } from "../../actions";

export function ReplyBox({
  messageId,
  windowLeft,
  customerName,
}: {
  messageId: string;
  windowLeft: string | null;
  customerName: string | null;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const who = customerName ? `${customerName}님, ` : "";

  // 빠른 답장은 바로 보내지 않고 입력창에 채워서 사장님이 고친 뒤 보내게 한다
  const quick = [
    { label: "예약 확정 안내", text: `${who}예약 확정됐어요! 픽업 시간에 맞춰 준비해 둘게요 :)` },
    { label: "입금 계좌", text: "입금 계좌: [은행] [계좌번호] [예금주]. 입금 확인 후 예약이 확정돼요." },
    { label: "연락처 물어보기", text: "픽업 당일 연락드릴 수 있게 연락처 남겨주시겠어요?" },
  ];

  function send() {
    setError(null);
    start(async () => {
      const res = await sendReply(messageId, text);
      if (res?.error) setError(res.error);
      else setText("");
    });
  }

  const closed = !windowLeft;

  return (
    <div
      className="fixed inset-x-0 bg-ivory border-t border-line"
      style={{ bottom: "calc(max(env(safe-area-inset-bottom), 12px) + 58px)" }}
    >
      <div className="mx-auto max-w-md px-4 py-2.5">
        <div className="flex gap-1.5 overflow-x-auto">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => setText(q.text)}
              className="h-8 px-3 rounded-full border border-line bg-white text-xs font-medium whitespace-nowrap"
            >
              {q.label}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2 mt-2 items-center"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <label htmlFor="reply" className="sr-only">
            답장 입력
          </label>
          <input
            id="reply"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={closed}
            placeholder={closed ? "24시간이 지나 답장할 수 없어요" : "답장 입력 · 인스타 DM으로 보내져요"}
            className="flex-1 min-w-0 h-11 rounded-full border border-[#d8d3c9] bg-white px-4 text-[15px] outline-none focus:border-plum disabled:bg-[#f0ece4]"
          />
          <button
            type="submit"
            aria-label="보내기"
            disabled={pending || closed || !text.trim()}
            className="w-11 h-11 rounded-full bg-plum disabled:bg-[#c9c2b5] flex items-center justify-center shrink-0"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </form>
        <p className={`text-[11px] mt-1.5 ${error ? "text-red-700" : "text-muted"}`} role={error ? "alert" : undefined}>
          {error ?? (windowLeft ? `손님 마지막 메시지 후 24시간 안에 답장할 수 있어요 · ${windowLeft}` : "인스타 정책상 24시간이 지나면 손님이 먼저 메시지를 보내야 답장할 수 있어요")}
        </p>
      </div>
    </div>
  );
}
