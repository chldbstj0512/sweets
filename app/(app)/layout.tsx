import { Suspense } from "react";
import { TabBar } from "@/components/tab-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md min-h-dvh pb-28">
      {children}
      <Suspense fallback={null}>
        <TabBar />
      </Suspense>
    </div>
  );
}
