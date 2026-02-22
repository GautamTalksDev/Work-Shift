"use client";

import { useState, useRef, useEffect } from "react";
import { Sun, Moon, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme, type Theme } from "@/providers/theme-provider";
import { cn } from "@/lib/utils";

const OPTIONS: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Device", icon: Monitor },
];

interface ThemeToggleProps {
  /** When true, show only the icon (e.g. in collapsed sidebar) */
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentOption = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[2]!;
  const CurrentIcon = currentOption.icon;

  return (
    <div className={cn("relative", compact ? "w-10" : "w-full")} ref={ref}>
      <Button
        variant="ghost"
        size="sm"
        className={cn(
          "gap-2 text-muted-foreground hover:text-foreground",
          compact ? "w-10 justify-center px-0" : "w-full justify-start"
        )}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={compact ? "Toggle theme" : `Theme: ${currentOption.label}`}
        title={compact ? `Theme: ${currentOption.label}` : undefined}
      >
        <CurrentIcon className="h-4 w-4 shrink-0" />
        {!compact && (
          <span className="text-sm">
            {currentOption.value === "system" ? "Device" : currentOption.label}
          </span>
        )}
      </Button>
      {open && (
        <div
          className={cn(
            "absolute bottom-full mb-1 rounded-md border border-border bg-card py-1 shadow-lg z-50",
            compact ? "left-0 min-w-[8rem]" : "left-0 w-full min-w-[8rem]"
          )}
          role="menu"
        >
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isActive = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="menuitem"
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-foreground hover:bg-muted"
                )}
                onClick={() => {
                  setTheme(opt.value);
                  setOpen(false);
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
