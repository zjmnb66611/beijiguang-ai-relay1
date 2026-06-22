import type { ChatMessage, ChatRequest } from "@beijiguang/utils";

export type ProviderName = "openai" | "anthropic" | "google";
export type RoutedResponse = { routeSlug: string; provider: ProviderName; model: string; body: unknown; inputTokens: number; outputTokens: number; costUsd: number; statusCode: number; latencyMs: number };
type Candidate = { slug: string; provider: ProviderName; model: string };

const modelPricingPerMillion: Record<string, { input: number; output: number }> = {
  "gpt-4.1": { input: 2, output: 8 },
  "claude-sonnet-4-20250514": { input: 3, output: 15 },
  "gemini-2.5-pro": { input: 1.25, output: 10 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number) {
  const pricing = modelPricingPerMillion[model];
  if (!pricing) return 0;
  return Number(((inputTokens * pricing.input + outputTokens * pricing.output) / 1_000_000).toFixed(8));
}

const routes: Record<string, Candidate[]> = {
  "auto/best": [{ slug: "gpt-4.1", provider: "openai", model: "gpt-4.1" }, { slug: "claude-sonnet-4", provider: "anthropic", model: "claude-sonnet-4-20250514" }, { slug: "gemini-2.5-pro", provider: "google", model: "gemini-2.5-pro" }],
  "gpt-4.1": [{ slug: "gpt-4.1", provider: "openai", model: "gpt-4.1" }, { slug: "claude-sonnet-4", provider: "anthropic", model: "claude-sonnet-4-20250514" }],
  "claude-sonnet-4": [{ slug: "claude-sonnet-4", provider: "anthropic", model: "claude-sonnet-4-20250514" }, { slug: "gpt-4.1", provider: "openai", model: "gpt-4.1" }],
  "gemini-2.5-pro": [{ slug: "gemini-2.5-pro", provider: "google", model: "gemini-2.5-pro" }, { slug: "gpt-4.1", provider: "openai", model: "gpt-4.1" }],
};

function trimTrailingSlash(url: string) {
  return url.replace(/\/+$/, "");
}

function getProviderBaseUrl(provider: ProviderName) {
  if (provider === "openai") return trimTrailingSlash(process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1");
  if (provider === "anthropic") return trimTrailingSlash(process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com/v1");
  return trimTrailingSlash(process.env.GOOGLE_GENERATIVE_AI_BASE_URL ?? "https://generativelanguage.googleapis.com/v1beta");
}

export class ModelProxyService {
  async chat(request: ChatRequest, enabledModels?: readonly string[]): Promise<RoutedResponse> {
    const enabled = enabledModels ? new Set(enabledModels) : null;
    const candidates = (routes[request.model] ?? [{ slug: request.model, provider: "openai" as const, model: request.model }]).filter((candidate) => !enabled || enabled.has(candidate.slug));
    if (!candidates.length) throw new Error("NO_ENABLED_MODEL_ROUTE");
    const failures: Array<{ provider: ProviderName; message: string }> = [];
    for (const candidate of candidates) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try { return await this.callProvider(candidate.slug, candidate.provider, candidate.model, request.messages); }
        catch (error) {
          failures.push({ provider: candidate.provider, message: error instanceof Error ? error.message : "Unknown provider error" });
          if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 180));
        }
      }
    }
    throw new Error(`MODEL_ROUTING_FAILED:${JSON.stringify(failures)}`);
  }

  private async callProvider(routeSlug: string, provider: ProviderName, model: string, messages: ChatMessage[]): Promise<RoutedResponse> {
    const startedAt = Date.now();
    if (provider === "openai") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error("PROVIDER_NOT_CONFIGURED_OPENAI");
      const response = await fetch(`${getProviderBaseUrl("openai")}/chat/completions`, { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ model, messages }), signal: AbortSignal.timeout(45_000) });
      const body = await response.json() as { usage?: { prompt_tokens?: number; completion_tokens?: number } };
      if (!response.ok) throw new Error(`OPENAI_${response.status}`);
      const inputTokens = body.usage?.prompt_tokens ?? 0;
      const outputTokens = body.usage?.completion_tokens ?? 0;
      return { routeSlug, provider, model, body, inputTokens, outputTokens, costUsd: estimateCostUsd(model, inputTokens, outputTokens), statusCode: response.status, latencyMs: Date.now() - startedAt };
    }
    if (provider === "anthropic") {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) throw new Error("PROVIDER_NOT_CONFIGURED_ANTHROPIC");
      const system = messages.find((message) => message.role === "system")?.content;
      const response = await fetch(`${getProviderBaseUrl("anthropic")}/messages`, { method: "POST", headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" }, body: JSON.stringify({ model, max_tokens: 4096, system, messages: messages.filter((message) => message.role !== "system") }), signal: AbortSignal.timeout(45_000) });
      const body = await response.json() as { usage?: { input_tokens?: number; output_tokens?: number } };
      if (!response.ok) throw new Error(`ANTHROPIC_${response.status}`);
      const inputTokens = body.usage?.input_tokens ?? 0;
      const outputTokens = body.usage?.output_tokens ?? 0;
      return { routeSlug, provider, model, body, inputTokens, outputTokens, costUsd: estimateCostUsd(model, inputTokens, outputTokens), statusCode: response.status, latencyMs: Date.now() - startedAt };
    }
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) throw new Error("PROVIDER_NOT_CONFIGURED_GOOGLE");
    const prompt = messages.map((message) => `${message.role}: ${message.content}`).join("\n");
    const response = await fetch(`${getProviderBaseUrl("google")}/models/${model}:generateContent?key=${apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }), signal: AbortSignal.timeout(45_000) });
    const body = await response.json() as { usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number } };
    if (!response.ok) throw new Error(`GOOGLE_${response.status}`);
    const inputTokens = body.usageMetadata?.promptTokenCount ?? 0;
    const outputTokens = body.usageMetadata?.candidatesTokenCount ?? 0;
    return { routeSlug, provider, model, body, inputTokens, outputTokens, costUsd: estimateCostUsd(model, inputTokens, outputTokens), statusCode: response.status, latencyMs: Date.now() - startedAt };
  }
}

export const modelProxyService = new ModelProxyService();
