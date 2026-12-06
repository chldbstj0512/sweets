import Link from "next/link";
import { addDays, formatDayLabel, todayKST } from "@/lib/time";

// 오늘부터 7일 날짜 선택 (선택한 날짜는 ?date= 로)
export function DateStrip({ basePath, selected }: { basePath: string; selected: string }) {
  const start = todayKST();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="flex gap-2 px-4 pt-4 overflow-x-auto">
      {days.map((d) => {
        const { weekday, day } = formatDayLabel(d);
        const active = d === selected;
        return (
          <Link
            key={d}
            href={`${basePath}?date=${d}`}
            aria-current={active ? "date" : undefined}
            className={`min-w-12 h-15 py-2 rounded-2xl flex flex-col items-center justify-center ${
              active ? "bg-plum text-white" : "bg-white border border-line"
            }`}
          >
            <span className={`text-[11px] ${active ? "text-plum-soft" : "text-muted"}`}>{weekday}</span>
            <span className="text-base font-bold">{day}</span>
          </Link>
        );
      })}
    </div>
  );
}
