"use client";

import { Component, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PanelShellProps {
  title: string;
  accent?: "amber" | "emerald" | "indigo" | "coral" | "violet";
  loading?: boolean;
  error?: string | null;
  actions?: ReactNode;
  children?: ReactNode;
  fullPage?: boolean;
}

export function PanelShell({
  title,
  accent = "amber",
  loading,
  error,
  actions,
  children,
  fullPage,
}: PanelShellProps) {
  return (
    <PanelErrorBoundary title={title}>
      <div
        className={cn(
          "bg-card rounded-xl border border-border flex flex-col",
          fullPage ? "min-h-0" : "h-full",
          `panel-accent-${accent}`,
        )}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          {actions}
        </div>
        <div className={cn("px-4 py-3 flex-1", !fullPage && "overflow-auto")}>
          {loading ? (
            <PanelSkeleton />
          ) : error ? (
            <PanelError message={error} />
          ) : (
            children
          )}
        </div>
      </div>
    </PanelErrorBoundary>
  );
}

function PanelSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="h-3 bg-muted rounded w-3/4" />
      <div className="h-3 bg-muted rounded w-1/2" />
      <div className="h-3 bg-muted rounded w-5/6" />
    </div>
  );
}

function PanelError({ message }: { message: string }) {
  return (
    <div className="text-sm text-destructive">
      <p>{message}</p>
    </div>
  );
}

interface ErrorBoundaryProps {
  title: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class PanelErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-card rounded-xl border border-border h-full panel-accent-coral">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="text-sm font-semibold tracking-tight">
              {this.props.title}
            </h2>
          </div>
          <div className="px-4 py-3">
            <PanelError
              message={`Something went wrong loading ${this.props.title}.`}
            />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
