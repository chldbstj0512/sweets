import { Suspense } from "react";
import { TabBar } from "@/components/tab-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-28 md:pb-0 md:pl-[84px]">
      <div className="mx-auto max-w-md md:max-w-none">{children}</div>
      <Suspense fallback={null}>
        <TabBar />
      </Suspense>
    </div>
  );
}
