"use client";

import { PanelShell } from "@/components/panels/PanelShell";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  aggregateByPriority,
  aggregateByStatus,
  aggregateByDeadline,
  completedThisWeek,
} from "./utils";
import type { Task } from "@/components/panels/tasks/types";
import type { ChartDatum } from "./types";

interface WorkloadPanelProps {
  tasks: Task[];
  loading?: boolean;
  error?: string | null;
  initialClient?: string;
  fullPage?: boolean;
}

const PRIORITY_COLORS = ["#ef6461", "#e8a226", "#6366f1"];
const STATUS_COLORS = ["#7c8091", "#e8a226", "#34d399"];

const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: "#1a1f2c",
    border: "1px solid #252b3b",
    borderRadius: "8px",
    fontSize: "11px",
    color: "#e2dfd9",
  },
};

export function WorkloadPanel({
  tasks,
  loading,
  error,
  initialClient,
  fullPage,
}: WorkloadPanelProps) {
  const filtered = initialClient
    ? tasks.filter((t) => t.client === initialClient)
    : tasks;

  const byPriority = aggregateByPriority(filtered);
  const byStatus = aggregateByStatus(filtered);

  return (
    <PanelShell title="Workload Overview" accent="violet" loading={loading} error={error} fullPage={fullPage}>
      {filtered.length === 0 && !loading && !error ? (
        <p className="text-sm text-muted-foreground">
          No workload data available.
        </p>
      ) : (
        <div className="space-y-5">
          {!initialClient && (
            <ChartSection title="Deadlines">
              <DeadlineTimeline tasks={filtered} />
            </ChartSection>
          )}
          <ChartSection title="By Priority">
            <PriorityDonutChart data={byPriority} fullPage={fullPage} />
          </ChartSection>
          <ChartSection title="By Status">
            <StatusBarChart data={byStatus} height={fullPage ? 320 : 120} />
          </ChartSection>
          <div className="pt-2 border-t border-border/30">
            <p className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider mb-1">
              This Week
            </p>
            <p className="text-sm text-foreground">
              <span className="text-2xl font-bold text-emerald">{completedThisWeek(filtered)}</span>
              {" "}tasks completed
            </p>
          </div>
        </div>
      )}
    </PanelShell>
  );
}

function ChartSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h3 className="text-[11px] font-mono font-medium text-muted-foreground uppercase tracking-wider mb-2">
        {title}
      </h3>
      {children}
    </div>
  );
}

function DeadlineTimeline({ tasks }: { tasks: Task[] }) {
  const groups = aggregateByDeadline(tasks);
  if (groups.length === 0) return <p className="text-xs text-muted-foreground">No upcoming deadlines.</p>;
  const total = groups.reduce((s, g) => s + g.count, 0);
  return (
    <div className="space-y-2">
      {/* Stacked bar */}
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
        {groups.map((g) => (
          <div
            key={g.label}
            style={{ width: `${(g.count / total) * 100}%`, backgroundColor: g.color }}
            title={`${g.label}: ${g.count}`}
            className="rounded-full"
          />
        ))}
      </div>
      {/* Legend */}
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {groups.map((g) => (
          <span key={g.label} className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
            {g.label} <span className="font-semibold text-foreground">{g.count}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function PriorityDonutChart({ data, fullPage }: { data: ChartDatum[]; fullPage?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={fullPage ? 320 : 160}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={fullPage ? 65 : 40}
          outerRadius={fullPage ? 100 : 65}
          paddingAngle={3}
          strokeWidth={0}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={PRIORITY_COLORS[i % PRIORITY_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip {...TOOLTIP_STYLE} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: "11px", color: "#7c8091" }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

function StatusBarChart({ data, height = 120 }: { data: ChartDatum[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 60 }}>
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fontSize: 10, fill: "#7c8091" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={55}
          tick={{ fontSize: 10, fill: "#c5c1ba" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip {...TOOLTIP_STYLE} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={STATUS_COLORS[i % STATUS_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
