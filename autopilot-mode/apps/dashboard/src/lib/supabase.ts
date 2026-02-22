"use client";

import { createSupabaseClient } from "@autopilot-mode/database";

let client: ReturnType<typeof createSupabaseClient> | null = null;

export function getSupabase(): ReturnType<typeof createSupabaseClient> | null {
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
  const key = process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  if (!url || !key) return null;
  if (!client) {
    client = createSupabaseClient(url, key);
  }
  return client;
}
