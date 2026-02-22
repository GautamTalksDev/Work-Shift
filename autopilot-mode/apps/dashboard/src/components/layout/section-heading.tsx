"use client";

import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

/** Consistent H2 for sections across all dashboard pages (mission-control identity). */
export function SectionHeading({ id, children, className }: SectionHeadingProps) {
  return (
    <h2
      id={id}
      className={cn(
        "font-display text-lg font-medium text-foreground mb-4",
        className
      )}
    >
      {children}
    </h2>
  );
}
