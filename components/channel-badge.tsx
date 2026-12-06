const LABEL: Record<string, string> = { instagram: "인스타", kakao: "카카오", naver: "네이버" };

export function ChannelBadge({ channel }: { channel: string }) {
  return (
    <span className={`badge-${channel} text-[11px] font-bold rounded-md px-1.5 py-0.5`}>
      {LABEL[channel] ?? channel}
    </span>
  );
}
