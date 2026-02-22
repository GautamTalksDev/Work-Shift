"use client";

/**
 * Shared page structure: one H1 (font-display), optional context bar, main content with spacing scale (space-y-8).
 * Use on every dashboard route for consistent mission-control identity.
 */
interface PageShellProps {
  title: string;
  description?: string;
  /** Optional right-side content in header (e.g. Session badge, Live indicator) */
  headerRight?: React.ReactNode;
  /** Optional thin context bar below header (e.g. breadcrumb "Live · Session XYZ") */
  contextBar?: React.ReactNode;
  children: React.ReactNode;
  /** Extra class for the outer wrapper (e.g. for full-width content) */
  className?: string;
}

export function PageShell({
  title,
  description,
  headerRight,
  contextBar,
  children,
  className,
}: PageShellProps) {
  return (
    <div className={`p-6 space-y-8 ${className ?? ""}`}>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-muted-foreground mt-1">{description}</p>
          )}
        </div>
        {headerRight}
      </header>
      {contextBar != null && (
        <div
          className="rounded-lg border border-border/80 bg-card/50 backdrop-blur-sm px-4 py-2.5 text-sm text-muted-foreground flex flex-wrap items-center gap-3"
          role="region"
          aria-label="Page context"
        >
          {contextBar}
        </div>
      )}
      <div className="space-y-8">{children}</div>
    </div>
  );
}
