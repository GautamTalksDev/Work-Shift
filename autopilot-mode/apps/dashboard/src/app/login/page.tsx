"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/providers/auth-provider";

export default function LoginPage() {
  const router = useRouter();
  const { signInWithOtp, signInWithPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"magic" | "password">("magic");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    const { error } = await signInWithOtp(email.trim());
    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: error.message });
      return;
    }
    setMessage({
      type: "success",
      text: "Check your email for the magic link to sign in.",
    });
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    const { error } = await signInWithPassword(email.trim(), password);
    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: error.message });
      return;
    }
    router.push("/live");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background bg-grid-subtle bg-brand-gradient p-4">
      <div className="mb-8 text-center">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          AUTOPILOT
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          Mission control for your workflow
        </p>
      </div>
      <Card className="w-full max-w-md border border-border bg-card shadow-xl shadow-black/5 dark:shadow-black/20">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <p className="text-sm text-muted-foreground">
            Use your email. We can send a magic link or use a password.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-4"
            onSubmit={mode === "magic" ? handleMagicLink : handlePassword}
          >
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
              />
            </div>
            {mode === "password" && (
              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required={mode === "password"}
                  autoComplete="current-password"
                  disabled={loading}
                />
              </div>
            )}
            {message && (
              <div
                role="alert"
                className={
                  message.type === "success"
                    ? "rounded-lg border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
                    : "rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                }
              >
                {message.text}
              </div>
            )}
            <div className="flex flex-col gap-2">
              {mode === "magic" ? (
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Sending…" : "Send magic link"}
                </Button>
              ) : (
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Signing in…" : "Sign in with password"}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => {
                  setMode(mode === "magic" ? "password" : "magic");
                  setMessage(null);
                }}
                disabled={loading}
              >
                {mode === "magic"
                  ? "Use password instead"
                  : "Use magic link instead"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
