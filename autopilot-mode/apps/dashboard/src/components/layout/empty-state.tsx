"use client";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description?: string;
  /** Optional icon (e.g. Lucide icon element) */
  icon?: React.ReactNode;
  /** Optional hint (e.g. "Set NEXT_PUBLIC_API_URL in .env") */
  hint?: React.ReactNode;
  /** Optional actions (e.g. primary button) */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Themed empty state: same card shape and border as mission-control content.
 * Reused across Live, Approvals, Corporate, Founder, and list views.
 */
export function EmptyState({
  title,
  description,
  icon,
  hint,
  actions,
  className,
}: EmptyStateProps) {
  return (
    <Card
      className={cn(
        "border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20",
        className
      )}
    >
      <CardContent className="p-8 flex flex-col items-center justify-center text-center">
        {icon && (
          <div className="mb-4 text-muted-foreground [&_svg]:h-10 [&_svg]:w-10">
            {icon}
          </div>
        )}
        <h2 className="font-display text-lg font-medium text-foreground">
          {title}
        </h2>
        {description && (
          <p className="mt-2 text-sm text-muted-foreground max-w-md">
            {description}
          </p>
        )}
        {hint && (
          <div className="mt-4 text-sm text-amber-600 dark:text-amber-400">
            {hint}
          </div>
        )}
        {actions && <div className="mt-6">{actions}</div>}
      </CardContent>
    </Card>
  );
}
