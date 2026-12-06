// 스위츠는 한국 가게 전용이라 시간은 모두 Asia/Seoul 기준으로 다룬다.
export const TZ = "Asia/Seoul";

export function todayKST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00+09:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

// "2026-12-24" + "15:00" -> ISO (KST)
export function toPickupISO(date: string | null, time: string | null): string | null {
  if (!date) return null;
  return new Date(`${date}T${time ?? "12:00"}:00+09:00`).toISOString();
}

export function formatPickup(iso: string | null): string {
  if (!iso) return "픽업 시간 미정";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ,
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function formatDayLabel(date: string) {
  const d = new Date(`${date}T12:00:00+09:00`);
  return {
    weekday: new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, weekday: "short" }).format(d),
    day: Number(date.slice(8)),
  };
}

export function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "방금";
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}

// 인스타 DM은 손님의 마지막 메시지 후 24시간 안에만 자유롭게 답장할 수 있다.
export function replyWindowLeft(lastInboundISO: string | null): string | null {
  if (!lastInboundISO) return null;
  const left = new Date(lastInboundISO).getTime() + 24 * 3600 * 1000 - Date.now();
  if (left <= 0) return null;
  const h = Math.floor(left / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  return `${h}시간 ${m}분 남음`;
}
