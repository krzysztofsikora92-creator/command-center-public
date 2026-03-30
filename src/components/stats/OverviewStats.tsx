import { getStats } from "./actions";
import { cn } from "@/lib/utils";

function formatTimeAgo(iso: string | null): { label: string; color: string } {
  if (!iso) return { label: "Unknown", color: "bg-muted-foreground/40" };
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  let label: string;
  if (mins < 60) label = `${mins} min ago`;
  else if (hrs < 24) label = `${hrs} hr${hrs > 1 ? "s" : ""} ago`;
  else label = `${Math.floor(hrs/24)}d ago`;
  const color = mins < 45 ? "bg-emerald" : mins < 120 ? "bg-amber" : "bg-coral";
  return { label, color };
}

export async function OverviewStats() {
  let stats;
  try { stats = await getStats(); }
  catch { return null; }

  const { label: syncLabel, color: syncColor } = formatTimeAgo(stats.lastRefresh);

  const dueSoonColor = stats.overdueCount > 0 ? "text-coral" : stats.dueSoonCount > 0 ? "text-amber" : "text-emerald";

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-1">
      {/* Open tasks */}
      <div className="rounded-xl border border-border bg-card px-4 py-3 panel-accent-amber">
        <p className="text-3xl font-bold text-foreground">{stats.openTasks}</p>
        <p className="text-xs text-muted-foreground mt-0.5">Open tasks</p>
        {stats.highPriorityOpen > 0 && (
          <p className="text-[11px] text-amber mt-1 font-medium">{stats.highPriorityOpen} high priority</p>
        )}
      </div>

      {/* Due soon */}
      <div className="rounded-xl border border-border bg-card px-4 py-3 panel-accent-coral">
        <p className={cn("text-3xl font-bold", dueSoonColor)}>{stats.dueSoonCount}</p>
        <p className="text-xs text-muted-foreground mt-0.5">Due today or overdue</p>
        {stats.overdueCount > 0 && (
          <p className="text-[11px] text-coral mt-1 font-medium">{stats.overdueCount} overdue</p>
        )}
      </div>

      {/* Recent meetings */}
      <div className="rounded-xl border border-border bg-card px-4 py-3 panel-accent-emerald">
        <p className={cn("text-3xl font-bold", stats.recentMeetings === 0 ? "text-emerald" : "text-foreground")}>{stats.recentMeetings}</p>
        <p className="text-xs text-muted-foreground mt-0.5">Meetings this week</p>
        {stats.recentMeetings === 0 && (
          <p className="text-[11px] text-emerald mt-1 font-medium">All caught up</p>
        )}
      </div>

      {/* Pipeline health */}
      <div className="rounded-xl border border-border bg-card px-4 py-3 panel-accent-indigo">
        <div className="flex items-center gap-2 mb-0.5">
          <div className={cn("w-2 h-2 rounded-full shrink-0", syncColor)} />
          <p className="text-sm font-semibold text-foreground">{syncLabel}</p>
        </div>
        <p className="text-xs text-muted-foreground">Last data sync</p>
      </div>
    </div>
  );
}
