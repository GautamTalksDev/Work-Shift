"use client";

import { useState } from "react";
import Link from "next/link";
import { HelpCircle, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

type InContextHelpProps = {
  title: string;
  children: React.ReactNode;
  docLink?: string;
  docLabel?: string;
  className?: string;
};

/**
 * Collapsible in-context help: "Why is this empty?" / "How do I connect Slack?" etc.
 * Optionally links to a doc.
 */
export function InContextHelp({
  title,
  children,
  docLink,
  docLabel = "View guide",
  className,
}: InContextHelpProps) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className={cn(
        "rounded-lg border border-border/80 bg-muted/30 overflow-hidden",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium text-foreground hover:bg-muted/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-inset"
        aria-expanded={open}
        aria-controls="in-context-help-content"
        id="in-context-help-toggle"
      >
        <span className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
          {title}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
        )}
      </button>
      {open && (
        <div
          id="in-context-help-content"
          role="region"
          aria-labelledby="in-context-help-toggle"
          className="px-3 pb-3 pt-0 text-sm text-muted-foreground border-t border-border/60"
        >
          {children}
          {docLink && (
            <p className="mt-2">
              <Link
                href={docLink}
                className="text-primary hover:underline font-medium"
                target={docLink.startsWith("http") ? "_blank" : undefined}
                rel={docLink.startsWith("http") ? "noopener noreferrer" : undefined}
              >
                {docLabel} →
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
