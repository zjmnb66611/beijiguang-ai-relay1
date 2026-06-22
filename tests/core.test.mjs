import assert from "node:assert/strict";
import test from "node:test";
import { createApiKey, sha256 } from "../packages/utils/dist/index.js";
import { estimateCostUsd, ModelProxyService } from "../services/proxy/dist/index.js";

test("API keys expose only a safe prefix while retaining a verifiable hash", () => {
  const key = createApiKey();
  assert.match(key.raw, /^bjg_live_[A-Za-z0-9_-]{32}$/);
  assert.equal(key.hash, sha256(key.raw));
  assert.equal(key.prefix, key.raw.slice(0, 14));
  assert.equal(key.lastFour, key.raw.slice(-4));
});

test("model cost calculation uses per-million token pricing", () => {
  assert.equal(estimateCostUsd("gpt-4.1", 1_000_000, 500_000), 6);
  assert.equal(estimateCostUsd("unknown-model", 10_000, 10_000), 0);
});

test("model router falls back when the first configured provider fails", async () => {
  const originalFetch = globalThis.fetch;
  const originalOpenAiKey = process.env.OPENAI_API_KEY;
  const originalAnthropicKey = process.env.ANTHROPIC_API_KEY;
  process.env.OPENAI_API_KEY = "test-openai";
  process.env.ANTHROPIC_API_KEY = "test-anthropic";
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls += 1;
    if (String(url).includes("openai.com")) return new Response(JSON.stringify({ error: "unavailable" }), { status: 503 });
    return new Response(JSON.stringify({ content: [{ type: "text", text: "fallback" }], usage: { input_tokens: 10, output_tokens: 2 } }), { status: 200 });
  };
  try {
    const result = await new ModelProxyService().chat({ model: "gpt-4.1", messages: [{ role: "user", content: "hello" }] }, ["gpt-4.1", "claude-sonnet-4"]);
    assert.equal(result.provider, "anthropic");
    assert.equal(result.routeSlug, "claude-sonnet-4");
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalOpenAiKey) process.env.OPENAI_API_KEY = originalOpenAiKey; else delete process.env.OPENAI_API_KEY;
    if (originalAnthropicKey) process.env.ANTHROPIC_API_KEY = originalAnthropicKey; else delete process.env.ANTHROPIC_API_KEY;
  }
});
