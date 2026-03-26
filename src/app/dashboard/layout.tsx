import type { ReactNode } from "react";
import { DashboardSidebar } from "@/components/DashboardSidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full min-h-screen">
      <DashboardSidebar />
      <main className="flex-1 overflow-auto">
        <div className="max-w-[1400px] mx-auto px-6 py-5">{children}</div>
      </main>
    </div>
  );
}
