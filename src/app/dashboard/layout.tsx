import type { ReactNode } from "react";
import { Suspense } from "react";
import { DashboardSidebar } from "@/components/DashboardSidebar";
import { db } from "@/db";
import { systemStatus } from "@/db/schema";
import { eq } from "drizzle-orm";

function getLastRefresh(): string | null {
  try {
    const row = db.select().from(systemStatus).where(eq(systemStatus.key, "last_refresh")).get() as { value: string | null } | undefined;
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const lastRefresh = getLastRefresh();
  return (
    <div className="flex h-full min-h-screen">
      <Suspense fallback={<div className="w-60 shrink-0 border-r border-sidebar-border bg-sidebar" />}>
        <DashboardSidebar lastRefresh={lastRefresh} />
      </Suspense>
      <main className="flex-1 overflow-auto">
        <div className="max-w-[1400px] mx-auto px-6 py-5">{children}</div>
      </main>
    </div>
  );
}
