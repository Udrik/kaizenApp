import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-2 px-4 py-8" : "gap-3 rounded-xl border border-dashed border-border-strong px-6 py-14",
        className,
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-soft-fg">
        <Icon className="size-5" />
      </div>
      <div className="max-w-sm space-y-1">
        <p className="text-[15px] font-semibold text-fg">{title}</p>
        {description && <p className="text-sm text-fg-muted">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
