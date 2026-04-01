"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  ArrowUpDown,
  CalendarClock,
  CheckSquare,
  CalendarDays,
  Newspaper,
  BarChart3,
  StickyNote,
} from "lucide-react";
import { cn } from "@/lib/utils";

function formatSyncLabel(iso: string | null | undefined): { label: string; color: string } {
  if (!iso) return { label: "Sync status unknown", color: "bg-muted-foreground/40" };
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  let label: string;
  if (mins < 60) label = `Synced ${mins} min ago`;
  else if (hrs < 24) label = `Synced ${hrs}h ago`;
  else label = `Synced ${Math.floor(hrs/24)}d ago`;
  const color = mins < 45 ? "bg-emerald" : mins < 120 ? "bg-amber" : "bg-coral";
  return { label, color };
}

const views = [
  {
    label: "Overview",
    href: "/dashboard",
    view: undefined,
    icon: LayoutDashboard,
  },
  {
    label: "By Client",
    href: "/dashboard?view=client",
    view: "client",
    icon: Building2,
  },
  {
    label: "By Priority",
    href: "/dashboard?view=priority",
    view: "priority",
    icon: ArrowUpDown,
  },
  {
    label: "Today",
    href: "/dashboard?view=today",
    view: "today",
    icon: CalendarClock,
  },
  {
    label: "Weekly Review",
    href: "/dashboard/weekly-review",
    view: "weekly-review",
    icon: CalendarDays,
  },
] as const;

const panels = [
  { label: "Tasks",     href: "/dashboard/tasks",    icon: CheckSquare },
  { label: "Meetings",  href: "/dashboard/meetings",  icon: CalendarDays },
  { label: "News Feed", href: "/dashboard/news",      icon: Newspaper },
  { label: "Workload",  href: "/dashboard/workload",  icon: BarChart3 },
  { label: "Notes",     href: "/dashboard/notes",     icon: StickyNote },
] as const;

interface DashboardSidebarProps {
  lastRefresh?: string | null;
}

export function DashboardSidebar({ lastRefresh }: DashboardSidebarProps) {
  const searchParams = useSearchParams();
  const currentView = searchParams.get("view");
  const pathname = usePathname();
  const { label: syncLabel, color: syncColor } = formatSyncLabel(lastRefresh);

  return (
    <aside className="w-60 shrink-0 border-r border-sidebar-border bg-sidebar flex flex-col">
      <div className="px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">
              CC
            </span>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-sidebar-foreground tracking-tight">
              Command Center
            </h2>
            <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest">
              Dashboard
            </p>
          </div>
        </div>
      </div>

      <div className="px-3 mb-2">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2">
          Views
        </p>
      </div>

      <nav className="flex flex-col gap-0.5 px-3">
        {views.map(({ label, href, view, icon: Icon }) => {
          const isActive =
            view === "weekly-review"
              ? pathname === "/dashboard/weekly-review"
              : currentView === (view ?? null) && pathname === "/dashboard";
          return (
            <Link
              key={label}
              href={href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent text-primary font-medium"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 mt-5 mb-2">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2">
          Panels
        </p>
      </div>

      <nav className="flex flex-col gap-0.5 px-3 flex-1">
        {panels.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link
              key={label}
              href={href}
              className={cn(
                "flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] transition-colors",
                isActive
                  ? "bg-sidebar-accent text-primary font-medium"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
              )}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className={cn("w-2 h-2 rounded-full shrink-0", syncColor)} />
          <span className="text-[11px] text-muted-foreground font-mono">{syncLabel}</span>
        </div>
      </div>
    </aside>
  );
}
