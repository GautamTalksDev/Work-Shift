/**
 * Supabase client factory for the API.
 * Uses anon + JWT for user requests; service role for worker requests.
 */

import type { Database, SupabaseClient } from "@autopilot-mode/database";
import {
  createSupabaseClient,
  createSupabaseClientWithAuth,
  createSupabaseServiceClient,
} from "@autopilot-mode/database";
import { config, isServiceRoleKey } from "../config.js";

let anonClient: SupabaseClient<Database> | null = null;
let serviceClient: SupabaseClient<Database> | null = null;

export function getAnonClient(): SupabaseClient<Database> {
  if (!anonClient) {
    anonClient = createSupabaseClient(config.supabase.url, config.supabase.anonKey);
  }
  return anonClient;
}

export function getServiceClient(): SupabaseClient<Database> {
  if (!serviceClient) {
    const key = config.supabase.serviceRoleKey;
    if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for service client");
    serviceClient = createSupabaseServiceClient(config.supabase.url, key);
  }
  return serviceClient;
}

/**
 * Returns client and auth context from Authorization header.
 * - If Bearer token is the service role key: { client: serviceClient, userId: null }.
 * - Otherwise: creates client with that JWT; verifies user and returns { client, userId }.
 */
export async function getClientForRequest(
  authHeader: string | undefined
): Promise<{
  client: SupabaseClient<Database>;
  userId: string | null;
}> {
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  if (!token) {
    throw new Error("Missing Authorization header");
  }
  if (isServiceRoleKey(token)) {
    return { client: getServiceClient(), userId: null };
  }
  const client = createSupabaseClientWithAuth(
    config.supabase.url,
    config.supabase.anonKey,
    token
  );
  const {
    data: { user },
    error,
  } = await client.auth.getUser(token);
  if (error) {
    throw new Error(`Invalid token: ${error.message}`);
  }
  if (!user?.id) {
    throw new Error("Invalid token: no user");
  }
  return { client, userId: user.id };
}
