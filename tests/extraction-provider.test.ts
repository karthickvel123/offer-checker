import test from "node:test";
import assert from "node:assert/strict";
import { extractionProvider, geminiExtractionRequest, normalizeGeminiExtraction } from "../lib/extraction-provider.ts";

const select = (env: Record<string, string | undefined>) => extractionProvider((k) => env[k] ?? "");
test("Gemini takes priority and never borrows another provider credential", () => {
  for (const key of ["", "gemini-test"]) {
    const p = select({ GEMINI_API_KEY: key, GEMINI_MODEL: "gemini-3.1-flash-lite", OPENAI_API_KEY: "other", OPENAI_MODEL: "other", OPENROUTER_API_KEY: "router", OPENROUTER_MODEL: "vendor/model" });
    assert.equal(p.name, "gemini");
    assert.equal(p.key, key);
    assert.equal(p.ready, Boolean(key));
    assert.equal(p.url, "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  }
  assert.equal(select({ GEMINI_API_KEY: "test" }).ready, false);
});
test("Gemini request preserves image, instructions and schema", () => {
  const schema = { type: "object" };
  const p = geminiExtractionRequest("gemini-test", "data:image/png;base64,AAAA", "trusted instructions", schema);
  assert.equal(p.messages[0].content, "trusted instructions");
  assert.deepEqual(p.messages[1].content, [{ type: "text", text: "Extract the offer terms from this poster." }, { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } }]);
  assert.equal(p.response_format.json_schema.schema, schema);
  assert.equal(p.response_format.json_schema.strict, true);
});
test("Gemini rejects truncated, refused, missing and non-text output", () => {
  for (const result of [{}, { choices: [] }, { choices: [{ finish_reason: "length", message: { content: "{}" } }] }, { choices: [{ finish_reason: "stop", message: { content: "{}", refusal: "blocked" } }] }, { choices: [{ finish_reason: "stop", message: { content: [] } }] }]) {
    assert.equal(normalizeGeminiExtraction(result).status, "incomplete");
  }
  const result = normalizeGeminiExtraction({ choices: [{ finish_reason: "stop", message: { content: "{}" } }], usage: { total_tokens: 10 } });
  assert.equal(result.output[0].content[0].text, "{}");
  assert.equal(result.status, "completed");
  assert.deepEqual(result.usage, { total_tokens: 10 });
});
test("OpenRouter sends only its own credential to its fixed endpoint", () => {
  const p = select({ OPENROUTER_API_KEY: "router-test", OPENROUTER_MODEL: "vendor/vision", OPENAI_API_KEY: "direct-test", OPENAI_MODEL: "direct-model" });
  assert.equal(p.url, "https://openrouter.ai/api/v1/responses");
  assert.equal(p.key, "router-test");
  assert.equal(p.model, "vendor/vision");
  assert.equal(p.ready, true);
});
test("Partial or invalid OpenRouter setup never silently falls back to OpenAI", () => {
  for (const patch of [{ OPENROUTER_API_KEY: "router-test" }, { OPENROUTER_MODEL: "vendor/vision" }, { OPENROUTER_API_KEY: "router-test", OPENROUTER_MODEL: "cladue" }]) {
    const p = select({ OPENAI_API_KEY: "direct-test", OPENAI_MODEL: "direct-model", ...patch });
    assert.equal(p.name, "openrouter");
    assert.equal(p.ready, false);
    assert.notEqual(p.key, "direct-test");
  }
});
test("Direct OpenAI configuration remains supported when OpenRouter is empty", () => {
  const p = select({ OPENAI_API_KEY: "direct-test", OPENAI_MODEL: "direct-model", OPENROUTER_API_KEY: " " });
  assert.equal(p.url, "https://api.openai.com/v1/responses");
  assert.equal(p.ready, true);
  assert.equal(select({}).ready, false);
});
