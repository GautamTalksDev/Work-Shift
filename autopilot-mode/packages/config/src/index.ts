/**
 * Shared config and env helpers for autopilot-mode monorepo.
 * Consume process.env or validated env in apps/services.
 */

export function getEnv(key: string): string {
  const value = process.env[key];
  if (value === undefined || value === "") {
    throw new Error(`Missing required env: ${key}`);
  }
  return value;
}

export function getEnvOptional(key: string): string | undefined {
  return process.env[key];
}
