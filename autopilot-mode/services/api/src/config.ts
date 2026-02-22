/**
 * Server config from env.
 * Load .env from this package dir (works regardless of process cwd).
 */
import { config as loadEnv } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, "..", ".env");
const result = loadEnv({ path: envPath });
if (result.error && process.env["SUPABASE_URL"] === undefined) {
  console.warn("[config] Could not load .env from", envPath, result.error.message);
}

function getEnv(key: string): string {
  const value = process.env[key];
  if (value === undefined || value === "") {
    throw new Error(`Missing required env: ${key}`);
  }
  return value;
}

function getEnvOptional(key: string): string | undefined {
  return process.env[key];
}

const supabaseUrl = getEnv("SUPABASE_URL");
const supabaseAnonKey = getEnv("SUPABASE_ANON_KEY");

// Fail fast if Supabase URL looks wrong (so dashboard and API don't silently use different projects)
try {
  const u = new URL(supabaseUrl);
  if (!/^https?:$/.test(u.protocol) || !u.hostname) {
    throw new Error("SUPABASE_URL must be a valid https URL (e.g. https://xxx.supabase.co)");
  }
} catch (e) {
  if (e instanceof TypeError) {
    throw new Error("SUPABASE_URL must be a valid URL (e.g. https://your-project.supabase.co)");
  }
  throw e;
}
if (supabaseAnonKey.length < 20) {
  throw new Error("SUPABASE_ANON_KEY looks invalid (expected long JWT from Supabase API settings)");
}

export const config = {
  supabase: {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    serviceRoleKey: getEnvOptional("SUPABASE_SERVICE_ROLE_KEY"),
  },
  server: {
    host: process.env["HOST"] ?? "0.0.0.0",
    port: Number(process.env["PORT"]) || 4000,
  },
  /** Required for Slack token encryption (64 hex chars = 32 bytes). */
  encryptionKey: getEnvOptional("ENCRYPTION_KEY"),
  /** LLMs: founder pipeline, Slack draft (or use openRouterApiKey). */
  openaiApiKey: getEnvOptional("OPENAI_API_KEY"),
  /** OpenRouter: single key for Claude, GPT, LLaMA, Groq, etc. */
  openRouterApiKey: getEnvOptional("OPENROUTER_API_KEY"),
  googleGeminiApiKey: getEnvOptional("GOOGLE_GEMINI_API_KEY"),
  perplexityApiKey: getEnvOptional("PERPLEXITY_API_KEY"),
  groqApiKey: getEnvOptional("GROQ_API_KEY"),
  elevenLabsApiKey: getEnvOptional("ELEVENLABS_API_KEY"),
  makeComWebhookUrl: getEnvOptional("MAKE_COM_WEBHOOK_URL"),
  makeComApiToken: getEnvOptional("MAKE_COM_API_TOKEN"),
  jiraDomain: getEnvOptional("JIRA_DOMAIN"),
  jiraEmail: getEnvOptional("JIRA_EMAIL"),
  jiraApiToken: getEnvOptional("JIRA_API_TOKEN"),
  githubToken: getEnvOptional("GITHUB_TOKEN"),
  vercelToken: getEnvOptional("VERCEL_TOKEN"),
  vercelDeployHookUrl: getEnvOptional("VERCEL_DEPLOY_HOOK_URL"),
  slackClientId: getEnvOptional("SLACK_CLIENT_ID"),
  slackClientSecret: getEnvOptional("SLACK_CLIENT_SECRET"),
  zoomAccountId: getEnvOptional("ZOOM_ACCOUNT_ID"),
  zoomClientId: getEnvOptional("ZOOM_CLIENT_ID"),
  zoomClientSecret: getEnvOptional("ZOOM_CLIENT_SECRET"),
  googleCalendarClientId: getEnvOptional("GOOGLE_CALENDAR_CLIENT_ID"),
  googleCalendarClientSecret: getEnvOptional("GOOGLE_CALENDAR_CLIENT_SECRET"),
  googleCalendarRefreshToken: getEnvOptional("GOOGLE_CALENDAR_REFRESH_TOKEN"),
  resendApiKey: getEnvOptional("RESEND_API_KEY"),
  mailersendApiKey: getEnvOptional("MAILERSEND_API_KEY"),
  gmailOauthClientId: getEnvOptional("GMAIL_OAUTH_CLIENT_ID"),
  gmailOauthClientSecret: getEnvOptional("GMAIL_OAUTH_CLIENT_SECRET"),
  gmailRefreshToken: getEnvOptional("GMAIL_REFRESH_TOKEN"),
  /** "test" | "live" — default "test" so demo never uses live keys by mistake. */
  stripeMode: (process.env["STRIPE_MODE"] ?? "test").toLowerCase() === "live" ? "live" : "test",
  stripeSecretKey: getEnvOptional("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: getEnvOptional("STRIPE_WEBHOOK_SECRET"),
  lemonsqueezyApiKey: getEnvOptional("LEMONSQUEEZY_API_KEY"),
  lemonsqueezyStoreId: getEnvOptional("LEMONSQUEEZY_STORE_ID"),
  twitterBearerToken: getEnvOptional("TWITTER_BEARER_TOKEN"),
  redditClientId: getEnvOptional("REDDIT_CLIENT_ID"),
  redditClientSecret: getEnvOptional("REDDIT_CLIENT_SECRET"),
  redditRefreshToken: getEnvOptional("REDDIT_REFRESH_TOKEN"),
  canvaApiKey: getEnvOptional("CANVA_API_KEY"),
  unsplashAccessKey: getEnvOptional("UNSPLASH_ACCESS_KEY"),
  v0DevApiKey: getEnvOptional("V0_DEV_API_KEY"),
  builderIoApiKey: getEnvOptional("BUILDER_IO_API_KEY"),
  framerApiKey: getEnvOptional("FRAMER_API_KEY"),
  readmeApiKey: getEnvOptional("README_API_KEY"),
  gitbookApiKey: getEnvOptional("GITBOOK_API_KEY"),
  loomApiKey: getEnvOptional("LOOM_API_KEY"),
  dailyApiKey: getEnvOptional("DAILY_API_KEY"),
  liveblocksSecretKey: getEnvOptional("LIVEBLOCKS_SECRET_KEY"),
  posthogApiKey: getEnvOptional("POSTHOG_API_KEY"),
  posthogHost: getEnvOptional("POSTHOG_HOST"),
  notionApiKey: getEnvOptional("NOTION_API_KEY"),
  ollamaBaseUrl: getEnvOptional("OLLAMA_BASE_URL"),
} as const;

export function isServiceRoleKey(token: string): boolean {
  return config.supabase.serviceRoleKey !== undefined &&
    token === config.supabase.serviceRoleKey;
}
