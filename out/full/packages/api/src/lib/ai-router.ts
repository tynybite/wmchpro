/**
 * Multi-Provider AI Router
 *
 * Routes chat completions across xAI, Gemini, Groq, and OpenRouter
 * using the OpenAI-compatible API format. Supports:
 * - Multiple API keys per provider (round-robin rotation)
 * - Automatic failover on rate-limit (429) or server errors (5xx)
 * - Priority-based provider ordering
 * - Zero external dependencies (uses native fetch)
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AIProvider {
  name: string;
  baseUrl: string;
  keys: string[];
  model: string;
  priority: number; // lower = tried first
  /** Index of the last key used — for round-robin rotation */
  _keyIdx: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletionResult {
  reply: string;
  provider: string;
  model: string;
}

// ---------------------------------------------------------------------------
// Provider registry (populated once at import time)
// ---------------------------------------------------------------------------

let providers: AIProvider[] = [];

function splitKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
}

function loadProviders(): AIProvider[] {
  const list: AIProvider[] = [];

  // 1. Gemini (OpenAI-compatible endpoint)
  const geminiKeys = splitKeys(process.env.GEMINI_API_KEYS) || splitKeys(process.env.GEMINI_API_KEY);
  if (geminiKeys.length) {
    list.push({
      name: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      keys: geminiKeys,
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-lite',
      priority: 1,
      _keyIdx: 0,
    });
  }

  // 2. OpenRouter
  const orKeys = splitKeys(process.env.OPENROUTER_API_KEYS);
  if (orKeys.length) {
    list.push({
      name: 'openrouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      keys: orKeys,
      model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
      priority: 2,
      _keyIdx: 0,
    });
  }

  // Sort by priority (lowest first)
  list.sort((a, b) => a.priority - b.priority);

  if (list.length) {
    console.log(`[AI Router] Loaded ${list.length} provider(s): ${list.map(p => `${p.name} (${p.keys.length} key${p.keys.length > 1 ? 's' : ''}, ${p.model})`).join(', ')}`);
  }

  return list;
}

// Load once on module init
providers = loadProviders();

/**
 * Re-read env vars and rebuild providers.
 * Useful if .env is hot-reloaded in development.
 */
export function reloadProviders() {
  providers = loadProviders();
}

// ---------------------------------------------------------------------------
// Core: call one provider
// ---------------------------------------------------------------------------

/** Pick the next API key (round-robin) */
function nextKey(provider: AIProvider): string {
  const key = provider.keys[provider._keyIdx % provider.keys.length];
  provider._keyIdx = (provider._keyIdx + 1) % provider.keys.length;
  return key;
}

async function callProvider(
  provider: AIProvider,
  messages: ChatMessage[],
): Promise<{ ok: true; data: ChatCompletionResult } | { ok: false; retryable: boolean; error: string }> {
  const apiKey = nextKey(provider);
  const url = `${provider.baseUrl}/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
  };

  // OpenRouter wants extra headers
  if (provider.name === 'openrouter') {
    headers['HTTP-Referer'] = process.env.LANDING_URL || 'https://wadeh.in';
    headers['X-Title'] = 'WMCH Pro';
  }

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0.7,
        max_tokens: 1024,
        top_p: 0.9,
      }),
    });

    if (!res.ok) {
      const retryable = res.status === 429 || res.status === 403 || res.status >= 500;
      const errBody = await res.text().catch(() => '');
      console.warn(
        `[AI Router] ${provider.name} returned ${res.status}: ${errBody.slice(0, 200)}`,
      );
      return { ok: false, retryable, error: `${provider.name}: HTTP ${res.status}` };
    }

    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };

    const reply = json.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      return { ok: false, retryable: true, error: `${provider.name}: empty response` };
    }

    return {
      ok: true,
      data: { reply, provider: provider.name, model: provider.model },
    };
  } catch (err: any) {
    console.error(`[AI Router] ${provider.name} fetch error:`, err.message);
    return { ok: false, retryable: true, error: err.message };
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Send a chat completion request, automatically routing across providers.
 *
 * Tries each provider in priority order. If a provider returns a retryable
 * error (rate limit or server error), moves to the next. Non-retryable errors
 * (auth, bad request) also trigger failover to give the user the best chance.
 */
export async function chatCompletion(
  systemPrompt: string,
  userMessages: { role: 'user' | 'assistant'; content: string }[],
): Promise<ChatCompletionResult> {
  if (providers.length === 0) {
    throw new AIRouterError('No AI providers configured. Set XAI_API_KEYS, GEMINI_API_KEYS, GROQ_API_KEYS, or OPENROUTER_API_KEYS.');
  }

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...userMessages,
  ];

  const errors: string[] = [];

  for (const provider of providers) {
    // Try each key in the provider before moving on
    const keysToTry = Math.min(provider.keys.length, 3); // cap retries per provider
    for (let attempt = 0; attempt < keysToTry; attempt++) {
      const result = await callProvider(provider, messages);

      if (result.ok) {
        return result.data;
      }

      errors.push(result.error);

      if (!result.retryable) break; // skip to next provider
    }
  }

  throw new AIRouterError(
    `All AI providers failed. Errors:\n${errors.join('\n')}`,
  );
}

/**
 * Check if any AI providers are configured.
 */
export function hasProviders(): boolean {
  return providers.length > 0;
}

/**
 * Get a summary of configured providers (for health checks / debugging).
 */
export function getProviderSummary(): { name: string; model: string; keyCount: number }[] {
  return providers.map((p) => ({
    name: p.name,
    model: p.model,
    keyCount: p.keys.length,
  }));
}

// ---------------------------------------------------------------------------
// Custom error class
// ---------------------------------------------------------------------------

export class AIRouterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIRouterError';
  }
}
