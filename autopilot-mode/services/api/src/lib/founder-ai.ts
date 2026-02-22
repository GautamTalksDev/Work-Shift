/**
 * Founder pipeline AI: generate 5 ideas, pick best, produce structured spec.
 * Uses OpenAI or OpenRouter chat completions (fetch).
 */

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL_OPENAI = "gpt-4o-mini";
/** Free on OpenRouter (if 404, try meta-llama/llama-3.2-3b-instruct:free). */
const MODEL_OPENROUTER = "google/gemini-2.5-flash-lite-preview-09-2025";

export interface FounderSpec {
  name: string;
  tagline: string;
  problem: string;
  audience: string;
  features: string[];
  pricing_tier: string;
  launch_copy: string;
}

/** OpenRouter keys start with this; never send them to OpenAI. */
const OPENROUTER_KEY_PREFIX = "sk-or-";

async function chat(
  apiKey: string,
  system: string,
  user: string,
  maxTokens = 800,
  useOpenRouter = false
): Promise<string> {
  const isOpenRouterKey = apiKey.startsWith(OPENROUTER_KEY_PREFIX);
  const useOR = useOpenRouter || isOpenRouterKey;
  const url = useOR ? OPENROUTER_URL : OPENAI_URL;
  const model = useOR ? MODEL_OPENROUTER : MODEL_OPENAI;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: maxTokens,
      temperature: 0.7,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${useOR ? "OpenRouter" : "OpenAI"} error: ${res.status} ${text}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) throw new Error("Model returned empty content");
  return content;
}

/**
 * Step 1: Generate 5 SaaS ideas for the category.
 */
export async function generateSaasIdeas(
  category: string,
  apiKey: string,
  useOpenRouter = false
): Promise<string[]> {
  const system = `You are a startup advisor. Output exactly 5 short SaaS product ideas, one per line. Each line is a single idea (no numbering, no bullets). Ideas should be concrete and launchable.`;
  const user = `Category or theme: ${category}\n\nList 5 SaaS ideas, one per line:`;
  const content = await chat(apiKey, system, user, 400, useOpenRouter);
  const lines = content
    .split("\n")
    .map((l) => l.replace(/^[\d.)\-\*]\s*/, "").trim())
    .filter((l) => l.length > 5);
  return lines.slice(0, 5);
}

/**
 * Step 2: Pick the best idea from the list for the given category.
 */
export async function pickBestIdea(
  ideas: string[],
  category: string,
  apiKey: string,
  useOpenRouter = false
): Promise<string> {
  const list = ideas.map((i, idx) => `${idx + 1}. ${i}`).join("\n");
  const system = `You are a startup advisor. Pick the single best SaaS idea from the list for the given category. Reply with only that one idea, nothing else.`;
  const user = `Category: ${category}\n\nIdeas:\n${list}\n\nBest idea (reply with only the idea text):`;
  return (await chat(apiKey, system, user, 100, useOpenRouter)).trim();
}

/**
 * Step 3: Turn the chosen idea into a structured spec. Parse JSON from model output.
 */
export async function generateStructuredSpec(
  idea: string,
  apiKey: string
): Promise<FounderSpec> {
  const system = `You are a product manager. Output a JSON object only (no markdown, no code fence) with exactly these keys: name, tagline, problem, audience, features, pricing_tier, launch_copy.
- name: short product name (2-4 words)
- tagline: one line
- problem: 1-2 sentences
- audience: who it's for (1 sentence)
- features: array of 4-6 feature strings
- pricing_tier: e.g. "Free + Pro $19/mo" or "Freemium"
- launch_copy: 2-3 sentences for a launch announcement`;
  const user = `SaaS idea: ${idea}\n\nOutput the JSON object only:`;
  const content = await chat(apiKey, system, user, 600);
  const cleaned = content.replace(/^```\w*\n?|\n?```$/g, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("AI did not return valid JSON for spec");
  }
  const o = parsed as Record<string, unknown>;
  const name = typeof o["name"] === "string" ? o["name"] : "Unnamed Project";
  const tagline = typeof o["tagline"] === "string" ? o["tagline"] : "";
  const problem = typeof o["problem"] === "string" ? o["problem"] : "";
  const audience = typeof o["audience"] === "string" ? o["audience"] : "";
  const features = Array.isArray(o["features"])
    ? (o["features"] as unknown[]).map((f) => String(f))
    : [];
  const pricing_tier = typeof o["pricing_tier"] === "string" ? o["pricing_tier"] : "";
  const launch_copy = typeof o["launch_copy"] === "string" ? o["launch_copy"] : "";
  return {
    name,
    tagline,
    problem,
    audience,
    features,
    pricing_tier,
    launch_copy,
  };
}

/**
 * Full pipeline: 5 ideas -> pick best -> structured spec.
 */
export async function runFounderPipeline(
  category: string,
  apiKey: string
): Promise<FounderSpec> {
  const ideas = await generateSaasIdeas(category, apiKey);
  if (ideas.length === 0) throw new Error("No ideas generated");
  const best = await pickBestIdea(ideas, category, apiKey);
  return generateStructuredSpec(best, apiKey);
}
