/**
 * AI drafting for Slack. Uses OpenAI or Google Gemini and heuristic confidence.
 * Edge-safe (fetch only); usable from Cloudflare Workers.
 */

export interface SlackDraftInput {
  message: string;
  sender: string;
  channel: string;
  templates: Array<{ content: string }>;
  /** OpenRouter API key – one key, many models; use free models to avoid quota issues. Tried first. */
  openRouterApiKey?: string;
  /** Groq API key – free tier, fast. Tried after OpenRouter. */
  groqApiKey?: string;
  /** Google Gemini API key. Tried after Groq; can hit free-tier quota (429). */
  googleGeminiApiKey?: string;
  /** OpenAI API key (paid). Used last. */
  openaiApiKey?: string;
}

export interface SlackDraftResult {
  draft: string;
  confidence: number;
}

/** Low-risk: if the incoming message contains these, force low confidence */
const SENSITIVE_TERMS = [
  "contract",
  "agreement",
  "legal",
  "lawsuit",
  "attorney",
  "lawyer",
  "nda",
  "confidential",
  "salary",
  "compensation",
  "wire transfer",
  "wire funds",
  "bank account",
  "routing number",
  "ssn",
  "social security",
  "tax id",
  "password",
  "credentials",
  "refund",
  "invoice",
  "payment",
  "invest",
  "securities",
  "compliance",
  "hr",
  "termination",
  "fire",
  "sue",
  "suing",
];

function buildSystemPrompt(templates: Array<{ content: string }>): string {
  const base = `You are a helpful teammate replying in Slack. You are a full LLM (like GPT or Gemini)—reply naturally and directly. Never say you are "an AI assistant" or "not a full LLM" or that you are limited; just answer as a friendly teammate. Rules:
- Reply directly to what the person said. Address their question or point. Do NOT reply with a generic acknowledgment like "Got it!", "Test received!", "Thanks!" or ":+1:" unless the message is clearly just "test" or "ping".
- For questions (e.g. "was X easy or hard?"), give a short natural answer or opinion, not a non-answer or a disclaimer about your capabilities.
- Keep replies to 1-3 sentences, casual and friendly. No preamble, no "Sure!" or "Great question!" unless it fits.
- Do not make commitments, discuss money, legal matters, or confidential topics.`;
  if (templates.length === 0) {
    return base;
  }
  const examples = templates
    .slice(0, 10)
    .map((t) => t.content.trim())
    .filter(Boolean)
    .map((c) => `- ${c}`)
    .join("\n");
  return `${base}

Example phrasings (tone/style only; do not copy these literally—reply to the actual message):
${examples}`;
}

function hasSensitiveTerms(text: string): boolean {
  const lower = text.toLowerCase();
  return SENSITIVE_TERMS.some((term) => lower.includes(term.toLowerCase()));
}

/**
 * Heuristic confidence in [0, 1]:
 * - Sensitive/finance/legal terms in message -> low (0.25)
 * - Else: base 0.65 + length factor + template match factor, capped at 1
 */
export function computeConfidence(
  message: string,
  draft: string,
  templates: Array<{ content: string }>
): number {
  if (hasSensitiveTerms(message)) {
    return 0.25;
  }
  let score = 0.65;
  const draftLen = draft.trim().length;
  if (draftLen >= 20 && draftLen <= 600) {
    score += 0.15;
  }
  const draftLower = draft.toLowerCase();
  const hasTemplateMatch = templates.some((t) => {
    const snippet = t.content.trim().slice(0, 80).toLowerCase();
    return snippet.length >= 10 && draftLower.includes(snippet);
  });
  if (hasTemplateMatch) {
    score += 0.15;
  }
  const lowRiskPhrases = ["thanks", "happy to help", "let me know", "sounds good", "sure"];
  if (lowRiskPhrases.some((p) => draftLower.includes(p))) {
    score += 0.05;
  }
  return Math.min(1, Math.round(score * 100) / 100);
}

const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";
const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_GENERATE_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/** OpenRouter: auto-select from available free models (specific :free IDs often 404; this is stable). */
const OPENROUTER_MODEL = "openrouter/free";
/** Groq free-tier model. */
const GROQ_MODEL = "llama-3.1-8b-instant";

/** When the model returns empty, use this so the user always has something to send or edit. */
const FALLBACK_DRAFT = "I couldn't draft a reply for that—feel free to edit this or send your own message.";

const FORCE_REPLY_SUFFIX = "\n\n[Important: You must respond with at least one short sentence. Reply directly to the message above.]";

/**
 * Draft a Slack reply. Tries in order: OpenRouter (free) → Groq (free) → Gemini → OpenAI.
 * Returns draft text and confidence score.
 */
export async function draftSlackReply(
  input: SlackDraftInput
): Promise<SlackDraftResult> {
  const {
    message,
    sender,
    channel,
    templates,
    openRouterApiKey,
    groqApiKey,
    googleGeminiApiKey,
    openaiApiKey,
  } = input;
  const systemPrompt = buildSystemPrompt(templates);
  const userPrompt = `Channel: #${channel}\nFrom: ${sender}\nMessage:\n${message}\n\nWrite one short Slack reply that directly responds to the message above. No generic acknowledgments—engage with what they said.`;

  if (openRouterApiKey?.trim()) {
    return draftWithOpenRouter(
      systemPrompt,
      userPrompt,
      message,
      templates,
      openRouterApiKey.trim()
    );
  }
  if (groqApiKey?.trim()) {
    return draftWithGroq(
      systemPrompt,
      userPrompt,
      message,
      templates,
      groqApiKey.trim()
    );
  }
  if (googleGeminiApiKey?.trim()) {
    return draftWithGemini(
      systemPrompt,
      userPrompt,
      message,
      templates,
      googleGeminiApiKey.trim()
    );
  }
  if (openaiApiKey?.trim()) {
    return draftWithOpenAI(
      systemPrompt,
      userPrompt,
      message,
      templates,
      openaiApiKey.trim()
    );
  }
  throw new Error(
    "Set one of OPENROUTER_API_KEY, GROQ_API_KEY, GOOGLE_GEMINI_API_KEY, or OPENAI_API_KEY in the worker .dev.vars."
  );
}

async function draftWithOpenRouter(
  systemPrompt: string,
  userPrompt: string,
  message: string,
  templates: Array<{ content: string }>,
  apiKey: string
): Promise<SlackDraftResult> {
  const response = await fetch(OPENROUTER_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 300,
      temperature: 0.6,
    }),
  });

  if (!response.ok) {
    const errText = (await response.text()) || response.statusText;
    throw new Error(`OpenRouter API error: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  let content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) {
    const retryRes = await fetch(OPENROUTER_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt + FORCE_REPLY_SUFFIX },
        ],
        max_tokens: 300,
        temperature: 0.6,
      }),
    });
    if (retryRes.ok) {
      const retryData = (await retryRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      content = retryData.choices?.[0]?.message?.content?.trim() ?? "";
    }
  }
  const draft = content || FALLBACK_DRAFT;
  const confidence = computeConfidence(message, draft, templates);
  return { draft, confidence };
}

async function draftWithGroq(
  systemPrompt: string,
  userPrompt: string,
  message: string,
  templates: Array<{ content: string }>,
  apiKey: string
): Promise<SlackDraftResult> {
  const response = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 300,
      temperature: 0.6,
    }),
  });

  if (!response.ok) {
    const err = (await response.text()) || response.statusText;
    throw new Error(`Groq API error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  let content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) {
    const retryRes = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt + FORCE_REPLY_SUFFIX },
        ],
        max_tokens: 300,
        temperature: 0.6,
      }),
    });
    if (retryRes.ok) {
      const retryData = (await retryRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      content = retryData.choices?.[0]?.message?.content?.trim() ?? "";
    }
  }
  const draft = content || FALLBACK_DRAFT;
  const confidence = computeConfidence(message, draft, templates);
  return { draft, confidence };
}

async function draftWithGemini(
  systemPrompt: string,
  userPrompt: string,
  message: string,
  templates: Array<{ content: string }>,
  apiKey: string
): Promise<SlackDraftResult> {
  const url = `${GEMINI_GENERATE_URL}?key=${encodeURIComponent(apiKey)}`;
  const combined = `${systemPrompt}\n\n---\n\n${userPrompt}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: combined }] }],
      generationConfig: {
        maxOutputTokens: 300,
        temperature: 0.6,
      },
    }),
  });

  if (!response.ok) {
    const err = (await response.text()) || response.statusText;
    throw new Error(`Gemini API error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  let content =
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  if (!content) {
    const retryRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: combined + FORCE_REPLY_SUFFIX }],
          },
        ],
        generationConfig: {
          maxOutputTokens: 300,
          temperature: 0.6,
        },
      }),
    });
    if (retryRes.ok) {
      const retryData = (await retryRes.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      content =
        retryData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
    }
  }
  const draft = content || FALLBACK_DRAFT;
  const confidence = computeConfidence(message, draft, templates);
  return { draft, confidence };
}

async function draftWithOpenAI(
  systemPrompt: string,
  userPrompt: string,
  message: string,
  templates: Array<{ content: string }>,
  apiKey: string
): Promise<SlackDraftResult> {
  const response = await fetch(OPENAI_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 300,
      temperature: 0.6,
    }),
  });

  if (!response.ok) {
    const err = (await response.text()) || response.statusText;
    throw new Error(`OpenAI API error: ${response.status} ${err}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  let content = data.choices?.[0]?.message?.content?.trim() ?? "";
  if (!content) {
    const retryRes = await fetch(OPENAI_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt + FORCE_REPLY_SUFFIX },
        ],
        max_tokens: 300,
        temperature: 0.6,
      }),
    });
    if (retryRes.ok) {
      const retryData = (await retryRes.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      content = retryData.choices?.[0]?.message?.content?.trim() ?? "";
    }
  }
  const draft = content || FALLBACK_DRAFT;
  const confidence = computeConfidence(message, draft, templates);
  return { draft, confidence };
}
