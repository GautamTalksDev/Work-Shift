"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type NoSessionCardProps = {
  message: string;
  showSupabaseHint?: boolean;
  showApiUrlHint?: boolean;
};

export function NoSessionCard({
  message,
  showSupabaseHint,
  showApiUrlHint,
}: NoSessionCardProps) {
  return (
    <Card className="border-border/80 bg-card/80 backdrop-blur-sm overflow-hidden transition-all hover:border-primary/20">
      <CardHeader>
        <CardTitle className="text-base font-display">No session yet</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-muted-foreground">{message}</p>

        {(showSupabaseHint || showApiUrlHint) && (
          <p className="text-sm text-amber-600 dark:text-amber-500">
            {showSupabaseHint && showApiUrlHint
              ? "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and NEXT_PUBLIC_API_URL in .env to load data."
              : showSupabaseHint
                ? "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env to load sessions."
                : "Set NEXT_PUBLIC_API_URL in .env to load data."}
          </p>
        )}

        <div className="rounded-md border bg-muted/40 p-3 text-sm">
          <p className="font-medium text-foreground mb-1">How to create a session</p>
          <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
            <li>
              <strong>API:</strong> Call{" "}
              <code className="rounded bg-muted px-1">POST /v1/sessions/start</code> with your
              Bearer token.
            </li>
            <li>
              <strong>Supabase:</strong> Insert a row into <code className="rounded bg-muted px-1">autopilot_sessions</code> with{" "}
              <code className="rounded bg-muted px-1">user_id</code> = your Supabase user id and{" "}
              <code className="rounded bg-muted px-1">status</code> = &quot;active&quot;.
            </li>
          </ul>
          <p className="mt-2 text-muted-foreground">
            See <code className="rounded bg-muted px-1">docs/SESSION_SETUP.md</code> in the project for details.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
